import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Clipboard,
  DoorOpen,
  Hash,
  Link2,
  LogOut,
  MessageCircle,
  Plus,
  Radio,
  ShieldCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { chatClient } from './client';
import './chat.css';

type Room = { id: string; name: string; created_at: string };
type ChatMessage = { id: number; room_id: string; sender_id: string; body: string; created_at: string };
type Profile = { user_id: string; display_name: string };
type ChatMessageView = ChatMessage & { display_name: string };
type Mode = 'signin' | 'signup';
type RoomPanel = 'closed' | 'create' | 'join';

function getError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return 'Something went wrong. Please try again.';
}

function makeInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function profileName(user: User | null): string {
  const metadata = user?.user_metadata?.display_name;
  if (typeof metadata === 'string' && metadata.trim()) return metadata.trim();
  return user?.email?.split('@')[0] || 'Friend';
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.valueOf())
    ? ''
    : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatDay(timestamp: string): string {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' }).format(date);
}

export function ChatApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoomId, setActiveRoomId] = useState('');
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [roomPanel, setRoomPanel] = useState<RoomPanel>('closed');
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [composer, setComposer] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const messageEndRef = useRef<HTMLDivElement | null>(null);
  const activeRoom = useMemo(() => rooms.find((room) => room.id === activeRoomId) ?? null, [rooms, activeRoomId]);

  useEffect(() => {
    document.title = 'BILION CHAT — your people, together';
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const oldDescription = description?.content;
    if (description) description.content = 'Private invite-only chat rooms for family and teams. Message over Wi-Fi or cellular internet without SMS.';
    if (!chatClient) {
      setAuthLoading(false);
      return () => {
        if (description && oldDescription !== undefined) description.content = oldDescription;
      };
    }
    let alive = true;
    void chatClient.auth.getSession().then(({ data }) => {
      if (alive) {
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      }
    });
    const { data: { subscription } } = chatClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
      setError('');
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
      if (description && oldDescription !== undefined) description.content = oldDescription;
    };
  }, []);

  const refreshRooms = useCallback(async () => {
    if (!chatClient || !user) return;
    setLoadingRooms(true);
    const { data, error: queryError } = await chatClient
      .from('chat_rooms')
      .select('id, name, created_at')
      .order('created_at', { ascending: false });
    setLoadingRooms(false);
    if (queryError) {
      setError(queryError.message);
      return;
    }
    const nextRooms = (data ?? []) as Room[];
    setRooms(nextRooms);
    setActiveRoomId((current) => nextRooms.some((room) => room.id === current) ? current : nextRooms[0]?.id ?? '');
  }, [user]);

  useEffect(() => {
    if (user) void refreshRooms();
    else {
      setRooms([]);
      setActiveRoomId('');
      setMessages([]);
    }
  }, [user, refreshRooms]);

  useEffect(() => {
    const client = chatClient;
    if (!client || !user || !activeRoomId) {
      setMessages([]);
      setMemberCount(0);
      return;
    }
    let alive = true;
    setMessages([]);
    setLoadingMessages(true);

    const loadRoom = async () => {
      const [messageResult, memberResult] = await Promise.all([
        client.from('chat_messages')
          .select('id, room_id, sender_id, body, created_at')
          .eq('room_id', activeRoomId)
          .order('created_at', { ascending: true })
          .limit(200),
        client.from('chat_room_members').select('user_id').eq('room_id', activeRoomId),
      ]);
      if (!alive) return;
      if (messageResult.error) setError(messageResult.error.message);
      if (memberResult.error) setError(memberResult.error.message);
      const memberIds = (memberResult.data ?? []).map((member) => member.user_id as string);
      setMemberCount(memberIds.length);
      const profileResult = memberIds.length
        ? await client.from('chat_profiles').select('user_id, display_name').in('user_id', memberIds)
        : { data: [], error: null };
      if (!alive) return;
      if (profileResult.error) setError(profileResult.error.message);
      const names = new Map(((profileResult.data ?? []) as Profile[]).map((profile) => [profile.user_id, profile.display_name]));
      setMessages(((messageResult.data ?? []) as ChatMessage[]).map((message) => ({
        ...message,
        display_name: names.get(message.sender_id) ?? 'Member',
      })));
      setLoadingMessages(false);
    };
    void loadRoom();

    const channel = client.channel(`chat-room-${activeRoomId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${activeRoomId}`,
      }, async (payload) => {
        const incoming = payload.new as ChatMessage;
        const { data: profile } = await client
          .from('chat_profiles').select('display_name').eq('user_id', incoming.sender_id).maybeSingle();
        if (!alive) return;
        setMessages((current) => current.some((item) => item.id === incoming.id)
          ? current
          : [...current, { ...incoming, display_name: profile?.display_name ?? 'Member' }]);
      })
      .subscribe();

    return () => {
      alive = false;
      void client.removeChannel(channel);
    };
  }, [activeRoomId, user]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, activeRoomId]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const handleAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chatClient) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await chatClient.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: Capacitor.isNativePlatform()
              ? 'https://bilionmail.vercel.app/chat'
              : `${window.location.origin}/chat`,
          },
        });
        if (authError) throw authError;
        if (!data.session) setNotice('Check your email to confirm your account, then come back and sign in. No SMS is sent.');
        else setNotice('Your account is ready. Create a room or join one with an invite code.');
      } else {
        const { error: authError } = await chatClient.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (authError) {
      setError(getError(authError));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!chatClient) return;
    setBusy(true);
    const { error: signOutError } = await chatClient.auth.signOut();
    if (signOutError) setError(signOutError.message);
    setBusy(false);
  };

  const handleCreateRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chatClient || !user) return;
    setError('');
    setBusy(true);
    const inviteCode = makeInviteCode();
    try {
      const { data, error: rpcError } = await chatClient.rpc('create_chat_room', {
        p_name: roomName.trim(), p_invite_code: inviteCode, p_display_name: profileName(user),
      });
      if (rpcError) throw rpcError;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.room_id) throw new Error('Room created but no room ID was returned. Refresh and try again.');
      window.localStorage.setItem(`bilionchat_invite_${result.room_id}`, inviteCode);
      setRoomName('');
      setRoomPanel('closed');
      setActiveRoomId(result.room_id);
      await refreshRooms();
      setActiveRoomId(result.room_id);
      setNotice('Room created. Share the invite code with your family or teammates.');
    } catch (roomError) {
      setError(getError(roomError));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chatClient || !user) return;
    setError('');
    setBusy(true);
    try {
      const { data, error: rpcError } = await chatClient.rpc('join_chat_room', {
        p_invite_code: joinCode.trim(), p_display_name: profileName(user),
      });
      if (rpcError) throw rpcError;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.room_id) throw new Error('That invite code could not be used.');
      setJoinCode('');
      setRoomPanel('closed');
      setActiveRoomId(result.room_id);
      await refreshRooms();
      setActiveRoomId(result.room_id);
      setNotice(`You joined ${result.room_name}.`);
    } catch (roomError) {
      setError(getError(roomError));
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async () => {
    const body = composer.trim();
    if (!chatClient || !user || !activeRoom || !body || busy) return;
    setError('');
    setComposer('');
    setBusy(true);
    const { data, error: sendError } = await chatClient
      .from('chat_messages')
      .insert({ room_id: activeRoom.id, sender_id: user.id, body })
      .select('id, room_id, sender_id, body, created_at')
      .single();
    setBusy(false);
    if (sendError) {
      setComposer(body);
      setError(sendError.message);
      return;
    }
    if (data) {
      setMessages((current) => current.some((item) => item.id === data.id)
        ? current
        : [...current, { ...(data as ChatMessage), display_name: profileName(user) }]);
    }
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const copyInvite = async () => {
    if (!activeRoom) return;
    const code = window.localStorage.getItem(`bilionchat_invite_${activeRoom.id}`);
    if (!code) {
      setNotice('Only the person who created this room has the invite code. Ask them to share it with you.');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setNotice('Invite code copied. Send it only to people you want in this room.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard access was blocked. You can share the code from the device where you created this room.');
    }
  };

  const groupedMessages = useMemo(() => {
    const rows: Array<{ type: 'day'; label: string } | { type: 'message'; message: ChatMessageView }> = [];
    let currentDay = '';
    for (const message of messages) {
      const day = formatDay(message.created_at);
      if (day !== currentDay) {
        rows.push({ type: 'day', label: day });
        currentDay = day;
      }
      rows.push({ type: 'message', message });
    }
    return rows;
  }, [messages]);

  return (
    <div className="chat-app">
      <div className="chat-orb chat-orb-one" aria-hidden="true" />
      <div className="chat-orb chat-orb-two" aria-hidden="true" />
      <header className="chat-topbar">
        <a className="chat-brand" href="/" aria-label="Back to BILIONMAIL">
          <span className="chat-brand-icon"><MessageCircle size={20} fill="currentColor" /></span>
          <span><strong>BILION</strong><b>CHAT</b></span>
        </a>
        <div className="chat-topbar-right">
          <span className="chat-network"><span /> NO SMS · LIVE CHAT</span>
          {user && <button className="chat-account" onClick={() => void handleSignOut()} disabled={busy}>
            <span className="chat-account-avatar">{profileName(user).slice(0, 1).toUpperCase()}</span>
            <span className="chat-account-email">{user.email}</span>
            <LogOut size={15} />
          </button>}
          <a className="chat-back" href="/"><ArrowLeft size={15} /> Mail</a>
        </div>
      </header>

      {!chatClient ? (
        <main className="chat-config-state">
          <div className="chat-auth-card">
            <span className="chat-eyebrow"><Radio size={14} /> CONFIGURATION NEEDED</span>
            <h1>Almost connected.</h1>
            <p>Set the Supabase URL and publishable key to enable secure, real-time rooms.</p>
            <code>VITE_SUPABASE_URL<br />VITE_SUPABASE_PUBLISHABLE_KEY</code>
          </div>
        </main>
      ) : authLoading ? (
        <main className="chat-loading"><span className="chat-spinner" /> Connecting your chat…</main>
      ) : !user ? (
        <main className="chat-welcome">
          <section className="chat-welcome-copy">
            <span className="chat-eyebrow"><Users size={14} /> PRIVATE ROOMS FOR YOUR CIRCLE</span>
            <h1>Your people.<br /><span>All together.</span></h1>
            <p>Make a private room for family, friends or your team. Share one invite code, then talk in real time—no phone number needed.</p>
            <div className="chat-benefits">
              <div><Wifi size={17} /><span><strong>Wi-Fi or cellular</strong><small>Uses internet, never SMS</small></span></div>
              <div><Link2 size={17} /><span><strong>Invite-only rooms</strong><small>Only code holders can join</small></span></div>
              <div><ShieldCheck size={17} /><span><strong>Member-only access</strong><small>Room access is enforced by database policies</small></span></div>
            </div>
            <p className="chat-data-note">Cellular data charges may apply when you’re not on Wi-Fi. This app can’t provide free internet access.</p>
          </section>
          <section className="chat-auth-card">
            <span className="chat-eyebrow"><MessageCircle size={14} /> START YOUR CHAT</span>
            <h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
            <p className="chat-form-sub">Email sign-in only. No SMS verification.</p>
            <div className="chat-mode-switch" role="tablist" aria-label="Account action">
              <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); setNotice(''); }}>Create account</button>
              <button type="button" className={mode === 'signin' ? 'active' : ''} onClick={() => { setMode('signin'); setError(''); setNotice(''); }}>Sign in</button>
            </div>
            <form className="chat-auth-form" onSubmit={(event) => void handleAuth(event)}>
              {mode === 'signup' && <label>Display name<input required maxLength={40} autoComplete="nickname" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" /></label>}
              <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
              <label>Password<input required minLength={8} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
              <button type="submit" className="chat-primary-button" disabled={busy}>
                {busy ? <span className="chat-spinner small" /> : <>{mode === 'signup' ? 'Create account' : 'Sign in'} <ArrowUp size={16} /></>}
              </button>
            </form>
            {error && <p className="chat-alert error" role="alert">{error}</p>}
            {notice && <p className="chat-alert success" role="status">{notice}</p>}
            <p className="chat-small-print">Use an email you control. Don’t share your password or room invite code publicly.</p>
          </section>
        </main>
      ) : (
        <main className="chat-workspace">
          <aside className="chat-sidebar">
            <div className="chat-sidebar-heading">
              <div><span className="chat-eyebrow"><Hash size={13} /> YOUR SPACES</span><h2>Rooms</h2></div>
              <button className="chat-icon-button" aria-label="Create a room" title="Create a room" onClick={() => { setRoomPanel(roomPanel === 'create' ? 'closed' : 'create'); setError(''); }}><Plus size={19} /></button>
            </div>
            <div className="chat-room-actions">
              <button onClick={() => { setRoomPanel(roomPanel === 'create' ? 'closed' : 'create'); setError(''); }}><Plus size={15} /> New room</button>
              <button onClick={() => { setRoomPanel(roomPanel === 'join' ? 'closed' : 'join'); setError(''); }}><Link2 size={14} /> Join by code</button>
            </div>
            {roomPanel !== 'closed' && <div className="chat-room-form-card">
              <button className="chat-form-close" aria-label="Close" onClick={() => setRoomPanel('closed')}><X size={15} /></button>
              <h3>{roomPanel === 'create' ? 'Create a private room' : 'Join a room'}</h3>
              <p>{roomPanel === 'create' ? 'Give it a name, then share its one-time secret invite code.' : 'Paste the invite code shared by a room member.'}</p>
              {roomPanel === 'create' ? <form onSubmit={(event) => void handleCreateRoom(event)}>
                <input required minLength={2} maxLength={48} value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="Family, Project team…" />
                <button className="chat-primary-button" disabled={busy}>{busy ? 'Creating…' : 'Create room'}</button>
              </form> : <form onSubmit={(event) => void handleJoinRoom(event)}>
                <input required minLength={32} maxLength={128} autoComplete="off" value={joinCode} onChange={(event) => setJoinCode(event.target.value)} placeholder="Paste invite code" />
                <button className="chat-primary-button" disabled={busy}>{busy ? 'Joining…' : 'Join room'}</button>
              </form>}
            </div>}
            <div className="chat-room-list">
              {loadingRooms ? <div className="chat-room-empty"><span className="chat-spinner small" /> Loading rooms…</div>
                : rooms.map((room) => <button key={room.id} className={`chat-room-item${room.id === activeRoomId ? ' active' : ''}`} onClick={() => setActiveRoomId(room.id)}>
                  <span className="chat-room-hash">#</span><span className="chat-room-name">{room.name}</span><span className="chat-room-arrow">›</span>
                </button>)}
              {!loadingRooms && rooms.length === 0 && roomPanel === 'closed' && <div className="chat-room-empty">No rooms yet.<br />Create one or join with an invite code.</div>}
            </div>
            <div className="chat-sidebar-foot"><ShieldCheck size={14} /> Private to room members</div>
          </aside>

          <section className="chat-conversation">
            {activeRoom ? <>
              <header className="chat-room-header">
                <div className="chat-room-title"><span className="chat-room-title-hash">#</span><div><h1>{activeRoom.name}</h1><p><Users size={13} /> {memberCount} {memberCount === 1 ? 'member' : 'members'}</p></div></div>
                <button className="chat-invite-button" onClick={() => void copyInvite()}><Clipboard size={15} /> {copied ? 'Copied' : 'Invite'} {copied && <Check size={14} />}</button>
              </header>
              <div className="chat-message-scroll">
                {loadingMessages && <div className="chat-message-state"><span className="chat-spinner small" /> Loading messages…</div>}
                {!loadingMessages && messages.length === 0 && <div className="chat-empty-chat"><div><MessageCircle size={22} /></div><h2>First message, fresh start.</h2><p>Say hello to your room. Invite your people with the button above.</p></div>}
                {groupedMessages.map((row, index) => row.type === 'day'
                  ? <div key={`day-${index}`} className="chat-day-divider"><span>{row.label}</span></div>
                  : <article key={row.message.id} className={`chat-message${row.message.sender_id === user.id ? ' own' : ''}`}>
                      <div className="chat-message-avatar">{row.message.display_name.slice(0, 1).toUpperCase()}</div>
                      <div className="chat-message-content">
                        <div className="chat-message-meta"><strong>{row.message.sender_id === user.id ? 'You' : row.message.display_name}</strong><time>{formatTime(row.message.created_at)}</time></div>
                        <p>{row.message.body}</p>
                      </div>
                    </article>)}
                <div ref={messageEndRef} />
              </div>
              <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}>
                <textarea value={composer} onChange={(event) => setComposer(event.target.value)} onKeyDown={handleComposerKey} maxLength={2000} rows={1} placeholder={`Message #${activeRoom.name}`} aria-label="Message" />
                <button type="submit" disabled={!composer.trim() || busy} aria-label="Send message"><ArrowUp size={19} /></button>
                <span className="chat-composer-hint">Enter to send · Shift+Enter for a new line</span>
              </form>
            </> : <div className="chat-no-room"><div className="chat-empty-orb"><MessageCircle size={27} /></div><span className="chat-eyebrow">YOUR PRIVATE CHAT</span><h1>Make room for a conversation.</h1><p>Create a room for family or your team, or join an existing space with an invite code.</p><div className="chat-no-room-actions"><button className="chat-primary-button" onClick={() => setRoomPanel('create')}><Plus size={16} /> Create a room</button><button className="chat-secondary-button" onClick={() => setRoomPanel('join')}><DoorOpen size={16} /> Join a room</button></div></div>}
          </section>
        </main>
      )}

      {user && error && <div className="chat-toast error" role="alert"><span>{error}</span><button aria-label="Dismiss" onClick={() => setError('')}><X size={15} /></button></div>}
      {user && notice && <div className="chat-toast success" role="status"><span>{notice}</span><button aria-label="Dismiss" onClick={() => setNotice('')}><X size={15} /></button></div>}
      <footer className="chat-footer"><a href="/" className="chat-footer-back"><ArrowLeft size={14} /> BILIONMAIL</a><a className="chat-creator-link" href="https://v3njamusic.web.app/" target="_blank" rel="noopener noreferrer">Powered by BIGBOY WRLD · V3NJA</a><span>Internet chat · no SMS · cellular data may apply</span><span>Messages are not end-to-end encrypted.</span></footer>
    </div>
  );
}
