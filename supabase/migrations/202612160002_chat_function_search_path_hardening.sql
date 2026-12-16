create or replace function public.is_chat_room_member(p_room_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.chat_room_members m where m.room_id = p_room_id and m.user_id = p_user_id); $$;

create or replace function public.create_chat_room(p_name text, p_invite_code text, p_display_name text)
returns table(room_id uuid, room_name text) language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_room_id uuid; v_name text := btrim(coalesce(p_name, '')); v_display text := btrim(coalesce(p_display_name, '')); v_code text := coalesce(p_invite_code, '');
begin
  if v_user_id is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 48 then raise exception 'Room name must be 2–48 characters.'; end if;
  if char_length(v_display) < 1 or char_length(v_display) > 40 then raise exception 'Display name must be 1–40 characters.'; end if;
  if char_length(v_code) < 32 or char_length(v_code) > 128 then raise exception 'Invalid invite code.'; end if;
  insert into public.chat_profiles (user_id, display_name) values (v_user_id, v_display) on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();
  insert into public.chat_rooms (name, invite_hash, created_by) values (v_name, encode(extensions.digest(v_code, 'sha256'), 'hex'), v_user_id) returning id into v_room_id;
  insert into public.chat_room_members (room_id, user_id) values (v_room_id, v_user_id);
  return query select v_room_id, v_name;
end;
$$;

create or replace function public.join_chat_room(p_invite_code text, p_display_name text)
returns table(room_id uuid, room_name text) language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_display text := btrim(coalesce(p_display_name, '')); v_code text := coalesce(p_invite_code, ''); v_room public.chat_rooms%rowtype;
begin
  if v_user_id is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if char_length(v_display) < 1 or char_length(v_display) > 40 then raise exception 'Display name must be 1–40 characters.'; end if;
  if char_length(v_code) < 32 or char_length(v_code) > 128 then raise exception 'That invite code is not valid.'; end if;
  select * into v_room from public.chat_rooms r where r.invite_hash = encode(extensions.digest(v_code, 'sha256'), 'hex');
  if v_room.id is null then raise exception 'That invite code was not found.' using errcode = 'P0002'; end if;
  insert into public.chat_profiles (user_id, display_name) values (v_user_id, v_display) on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();
  insert into public.chat_room_members (room_id, user_id) values (v_room.id, v_user_id) on conflict (room_id, user_id) do nothing;
  return query select v_room.id, v_room.name;
end;
$$;
