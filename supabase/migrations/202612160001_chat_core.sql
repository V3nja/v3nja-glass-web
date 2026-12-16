create extension if not exists pgcrypto with schema extensions;

create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 48),
  invite_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_room_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.chat_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_room_time_idx
  on public.chat_messages (room_id, created_at desc);
create index if not exists chat_room_members_user_idx
  on public.chat_room_members (user_id, joined_at desc);

create or replace function public.is_chat_room_member(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_room_members m
    where m.room_id = p_room_id and m.user_id = p_user_id
  );
$$;

revoke all on function public.is_chat_room_member(uuid, uuid) from public;
grant execute on function public.is_chat_room_member(uuid, uuid) to authenticated;

create or replace function public.create_chat_room(
  p_name text,
  p_invite_code text,
  p_display_name text
)
returns table(room_id uuid, room_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_room_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_display text := btrim(coalesce(p_display_name, ''));
  v_code text := coalesce(p_invite_code, '');
begin
  if v_user_id is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 48 then raise exception 'Room name must be 2–48 characters.'; end if;
  if char_length(v_display) < 1 or char_length(v_display) > 40 then raise exception 'Display name must be 1–40 characters.'; end if;
  if char_length(v_code) < 32 or char_length(v_code) > 128 then raise exception 'Invalid invite code.'; end if;

  insert into public.chat_profiles (user_id, display_name)
  values (v_user_id, v_display)
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();

  insert into public.chat_rooms (name, invite_hash, created_by)
  values (v_name, encode(extensions.digest(v_code, 'sha256'), 'hex'), v_user_id)
  returning id into v_room_id;

  insert into public.chat_room_members (room_id, user_id) values (v_room_id, v_user_id);
  return query select v_room_id, v_name;
end;
$$;

create or replace function public.join_chat_room(
  p_invite_code text,
  p_display_name text
)
returns table(room_id uuid, room_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_display text := btrim(coalesce(p_display_name, ''));
  v_code text := coalesce(p_invite_code, '');
  v_room public.chat_rooms%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if char_length(v_display) < 1 or char_length(v_display) > 40 then raise exception 'Display name must be 1–40 characters.'; end if;
  if char_length(v_code) < 32 or char_length(v_code) > 128 then raise exception 'That invite code is not valid.'; end if;

  select * into v_room
  from public.chat_rooms r
  where r.invite_hash = encode(extensions.digest(v_code, 'sha256'), 'hex');

  if v_room.id is null then raise exception 'That invite code was not found.' using errcode = 'P0002'; end if;

  insert into public.chat_profiles (user_id, display_name)
  values (v_user_id, v_display)
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();

  insert into public.chat_room_members (room_id, user_id)
  values (v_room.id, v_user_id)
  on conflict (room_id, user_id) do nothing;

  return query select v_room.id, v_room.name;
end;
$$;

revoke all on function public.create_chat_room(text, text, text) from public;
revoke all on function public.join_chat_room(text, text) from public;
grant execute on function public.create_chat_room(text, text, text) to authenticated;
grant execute on function public.join_chat_room(text, text) to authenticated;

alter table public.chat_rooms enable row level security;
alter table public.chat_room_members enable row level security;
alter table public.chat_profiles enable row level security;
alter table public.chat_messages enable row level security;

grant select on public.chat_rooms to authenticated;
grant select on public.chat_room_members to authenticated;
grant select, insert, update on public.chat_profiles to authenticated;
grant select, insert on public.chat_messages to authenticated;
grant usage, select on sequence public.chat_messages_id_seq to authenticated;

create policy "members can read their rooms" on public.chat_rooms
  for select to authenticated using (public.is_chat_room_member(id, auth.uid()));

create policy "room members can see room membership" on public.chat_room_members
  for select to authenticated using (public.is_chat_room_member(room_id, auth.uid()));

create policy "members can see profiles in shared rooms" on public.chat_profiles
  for select to authenticated using (
    user_id = auth.uid() or exists (
      select 1 from public.chat_room_members mine
      join public.chat_room_members theirs on theirs.room_id = mine.room_id
      where mine.user_id = auth.uid() and theirs.user_id = chat_profiles.user_id
    )
  );

create policy "users can create their profile" on public.chat_profiles
  for insert to authenticated with check (user_id = auth.uid());

create policy "users can update their profile" on public.chat_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members can read messages" on public.chat_messages
  for select to authenticated using (public.is_chat_room_member(room_id, auth.uid()));

create policy "members can send as themselves" on public.chat_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and public.is_chat_room_member(room_id, auth.uid()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;
