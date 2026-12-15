import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MailApiError,
  deleteMessages,
  fetchMessage,
  forgetMe,
  friendlyError,
  getAddress,
  listMessages,
  markRead,
  previewCode,
  setUsername,
  toDetail,
} from '../lib/guerrillamail';
import {
  clearVault,
  loadPrefs,
  loadReadIds,
  loadSavedNames,
  loadSession,
  loadVault,
  pushSavedName,
  savePrefs,
  saveReadIds,
  saveSession,
  saveVault,
} from '../lib/storage';
import { isProviderNotice, mergeVault, vaultEntryFromDetail, vaultEntryFromSummary } from './mailboxModel';
import type { MailDetail, MailSummary, MailboxSession, Prefs, VaultCode } from '../lib/types';
import { playChime } from '../lib/sound';

export type Phase = 'boot' | 'idle' | 'creating' | 'ready' | 'expired';

export interface MailboxApi {
  phase: Phase;
  session: MailboxSession | null;
  messages: MailSummary[];
  loadingList: boolean;
  listError: string | null;
  /** ms epoch of the last successful list refresh. */
  lastSync: number;
  /** ms epoch estimate of when the provider may expire the address. */
  expiresAt: number;
  /** ms epoch when the inbox was last kept alive. */
  keepAliveAt: number;
  readIds: Set<number>;
  openId: number | null;
  detail: MailDetail | null;
  loadingDetail: boolean;
  detailError: string | null;
  prefs: Prefs;
  vault: VaultCode[];
  savedNames: string[];
  createInbox: () => Promise<MailboxSession | null>;
  claimUsername: (raw: string) => Promise<MailboxSession | null>;
  refresh: (opts?: { manual?: boolean }) => Promise<void>;
  openMessage: (id: number) => Promise<void>;
  closeMessage: () => void;
  deleteMessage: (id: number) => Promise<void>;
  removeVaultCode: (id: string) => void;
  clearVaultCodes: () => void;
  updatePrefs: (patch: Partial<Prefs>) => void;
  newInbox: () => Promise<MailboxSession | null>;
}

/** Guerrilla Mail keeps an untouched address alive for about an hour. */
const LIFETIME_MS = 60 * 60 * 1000;
const KEEPALIVE_INTERVAL_MS = 4 * 60 * 1000;
const EXPIRED_MESSAGE = 'This address expired. Create a fresh inbox to keep going.';

export function useMailbox(): MailboxApi {
  const [phase, setPhase] = useState<Phase>('boot');
  const [session, setSession] = useState<MailboxSession | null>(null);
  const [messages, setMessages] = useState<MailSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState(0);
  const [keepAliveAt, setKeepAliveAt] = useState(0);
  const [readIdsList, setReadIdsList] = useState<number[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<MailDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [vault, setVault] = useState<VaultCode[]>([]);
  const [savedNames, setSavedNames] = useState<string[]>(() => loadSavedNames());

  // Refs mirror state for timers/callbacks so they never read stale values.
  const sessionRef = useRef<MailboxSession | null>(null);
  const messagesRef = useRef<MailSummary[]>([]);
  const prefsRef = useRef(prefs);
  const phaseRef = useRef<Phase>('boot');
  const openIdRef = useRef<number | null>(null);
  const knownIdsRef = useRef<Set<number>>(new Set());
  const initializedInboxRef = useRef(false);
  const listBusyRef = useRef(false);
  const detailAbortRef = useRef<AbortController | null>(null);
  const listAbortRef = useRef<AbortController | null>(null);
  const keepAliveBusyRef = useRef(false);
  const keepAliveAtRef = useRef(0);
  /** Increments whenever the inbox identity changes; stale responses are dropped. */
  const genRef = useRef(0);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    openIdRef.current = openId;
  }, [openId]);
  useEffect(() => {
    keepAliveAtRef.current = keepAliveAt;
  }, [keepAliveAt]);

  const setSessionBoth = useCallback((next: MailboxSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const setMessagesBoth = useCallback((next: MailSummary[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const notifyNewMail = useCallback((added: MailSummary[]) => {
    if (added.length === 0) return;
    if (prefsRef.current.sound) playChime();
    if (
      prefsRef.current.notify &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        const first = added[0];
        const code = previewCode(first);
        const body = code
          ? `Code ${code.display} · ${first.fromName || first.from}`
          : `${first.fromName || first.from}: ${first.subject}`;
        const n = new Notification(
          added.length > 1 ? `${added.length} new emails in BILIONMAIL` : 'New email in BILIONMAIL',
          { body, tag: 'bilionmail-mail', icon: '/icon-192.png', badge: '/favicon-48.png' },
        );
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {
        /* notification failures are non-fatal */
      }
    }
  }, []);

  const appendToVault = useCallback((address: string, incoming: VaultCode[]) => {
    if (incoming.length === 0) return;
    setVault((prev) => {
      const next = mergeVault(prev, incoming);
      if (next !== prev) saveVault(address, next);
      return next;
    });
  }, []);

  // -------------------------------------------------------------------------
  // Refresh the message list
  // -------------------------------------------------------------------------
  const refresh = useCallback(
    async (opts: { manual?: boolean } = {}) => {
      const s = sessionRef.current;
      if (!s || listBusyRef.current) return;
      if (phaseRef.current === 'creating') return;
      const gen = genRef.current;
      listBusyRef.current = true;
      setLoadingList(true);
      listAbortRef.current?.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;
      try {
        const result = await listMessages(s.sid, controller.signal);
        if (sessionRef.current?.sid !== s.sid || genRef.current !== gen) return;

        if (result.expired) {
          setPhase('expired');
          setListError(EXPIRED_MESSAGE);
          return;
        }

        // The server is authoritative for the address + creation timestamp.
        let liveSession = s;
        if (result.serverAddress && result.serverAddress !== s.address) {
          liveSession = {
            ...s,
            address: result.serverAddress,
            user: result.serverAddress.split('@')[0] ?? s.user,
            alias: result.alias ?? s.alias,
          };
        }
        if (result.serverTimestamp && result.serverTimestamp > s.timestamp) {
          liveSession = { ...liveSession, timestamp: result.serverTimestamp };
        }
        if (liveSession !== s) {
          setSessionBoth(liveSession);
          saveSession(liveSession);
        }

        // Hide the provider's own "Welcome" notice — it is not user mail.
        const visible = result.messages.filter((m) => !isProviderNotice(m));
        const known = knownIdsRef.current;
        const firstLoad = !initializedInboxRef.current;
        const added = visible.filter((m) => !known.has(m.id));
        const liveIds = new Set(visible.map((m) => m.id));
        knownIdsRef.current = liveIds;

        setMessagesBoth(visible);
        setLastSync(Date.now());
        setListError(null);
        if (!keepAliveAtRef.current) {
          keepAliveAtRef.current = Date.now();
          setKeepAliveAt(Date.now());
        }
        if (firstLoad) initializedInboxRef.current = true;
        else if (added.length > 0) notifyNewMail(added);

        // Auto-capture OTP codes straight from list previews (no extra calls).
        if (visible.length > 0) {
          const captured: VaultCode[] = [];
          for (const m of visible) {
            const code = previewCode(m);
            if (code) captured.push(vaultEntryFromSummary(m, code, m.timestamp || Date.now()));
          }
          appendToVault(liveSession.address, captured);
        }

        // If the currently-open message was re-delivered, re-read it silently.
        const currentOpen = openIdRef.current;
        if (currentOpen != null && added.some((m) => m.id === currentOpen)) {
          void (async () => {
            try {
              const raw = await fetchMessage(liveSession.sid, currentOpen);
              if (!raw || genRef.current !== gen || openIdRef.current !== currentOpen) return;
              const d = toDetail(raw);
              if (d) setDetail(d);
            } catch {
              /* silent refresh failure */
            }
          })();
        }
      } catch (error) {
        if (error instanceof MailApiError && error.code === 'aborted') return;
        setListError(friendlyError(error));
        if (opts.manual) throw error;
      } finally {
        listBusyRef.current = false;
        setLoadingList(false);
      }
    },
    [appendToVault, notifyNewMail, setMessagesBoth, setSessionBoth],
  );

  // -------------------------------------------------------------------------
  // Create a brand-new inbox
  // -------------------------------------------------------------------------
  const createInbox = useCallback(async (): Promise<MailboxSession | null> => {
    genRef.current += 1;
    setPhase('creating');
    setListError(null);
    setDetailError(null);
    try {
      const next = await getAddress();
      knownIdsRef.current = new Set();
      initializedInboxRef.current = false;
      listAbortRef.current?.abort();
      detailAbortRef.current?.abort();
      setSessionBoth(next);
      saveSession(next);
      setMessagesBoth([]);
      setOpenId(null);
      openIdRef.current = null;
      setDetail(null);
      setLoadingDetail(false);
      setLastSync(0);
      keepAliveAtRef.current = Date.now();
      setKeepAliveAt(Date.now());
      setReadIdsList(loadReadIds(next.address));
      setVault(loadVault(next.address));
      setPhase('ready');
      return next;
    } catch (error) {
      setPhase('idle');
      setListError(friendlyError(error));
      return null;
    }
  }, [setMessagesBoth, setSessionBoth]);

  // -------------------------------------------------------------------------
  // Claim a custom username on the current session
  // -------------------------------------------------------------------------
  const claimUsername = useCallback(
    async (raw: string): Promise<MailboxSession | null> => {
      let current = sessionRef.current;
      if (!current) {
        current = await createInbox();
        if (!current) return null;
        // createInbox() already started polling; claim on the fresh session.
      }
      const username = raw.trim().toLowerCase();
      // Bump the generation so any in-flight list response is dropped.
      genRef.current += 1;
      const gen = genRef.current;
      const updated = await setUsername(current.sid, username);
      if (genRef.current !== gen) return null;
      const next: MailboxSession = {
        ...current,
        address: updated.address,
        user: updated.user,
        alias: updated.alias ?? current.alias,
        timestamp: updated.timestamp || current.timestamp,
        custom: true,
      };
      knownIdsRef.current = new Set();
      initializedInboxRef.current = false;
      setSessionBoth(next);
      saveSession(next);
      setMessagesBoth([]);
      setOpenId(null);
      openIdRef.current = null;
      setDetail(null);
      setReadIdsList(loadReadIds(next.address));
      setVault(loadVault(next.address));
      setSavedNames(pushSavedName(next.user));
      setPhase('ready');
      listBusyRef.current = false;
      await refresh({ manual: false }).catch(() => undefined);
      return next;
    },
    [createInbox, refresh, setMessagesBoth, setSessionBoth],
  );

  // -------------------------------------------------------------------------
  // Open / close / delete messages
  // -------------------------------------------------------------------------
  const markAsReadLocal = useCallback((address: string, id: number) => {
    setReadIdsList((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-500);
      saveReadIds(address, next);
      return next;
    });
  }, []);

  const openMessage = useCallback(
    async (id: number) => {
      const s = sessionRef.current;
      if (!s) return;
      const gen = genRef.current;
      setOpenId(id);
      openIdRef.current = id;
      setDetail(null);
      setDetailError(null);
      setLoadingDetail(true);
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      try {
        const raw = await fetchMessage(s.sid, id, controller.signal);
        if (sessionRef.current?.sid !== s.sid || openIdRef.current !== id || genRef.current !== gen) return;
        if (!raw) {
          setDetailError('This message is no longer available. It may have been deleted or expired.');
          return;
        }
        const d = toDetail(raw);
        if (!d) {
          setDetailError('This message could not be read.');
          return;
        }
        setDetail(d);
        markAsReadLocal(s.address, id);
        void markRead(s.sid, id);
        if (d.codes.length > 0) {
          appendToVault(
            s.address,
            d.codes.map((c) => vaultEntryFromDetail(d, c, d.timestamp || Date.now())),
          );
        }
      } catch (error) {
        if (error instanceof MailApiError && error.code === 'aborted') return;
        setDetail(null);
        setDetailError(friendlyError(error));
      } finally {
        if (openIdRef.current === id) setLoadingDetail(false);
      }
    },
    [appendToVault, markAsReadLocal],
  );

  const closeMessage = useCallback(() => {
    detailAbortRef.current?.abort();
    setOpenId(null);
    openIdRef.current = null;
    setDetail(null);
    setDetailError(null);
    setLoadingDetail(false);
  }, []);

  const deleteMessage = useCallback(
    async (id: number) => {
      const s = sessionRef.current;
      if (!s) return;
      const previous = messagesRef.current;
      setMessagesBoth(previous.filter((m) => m.id !== id));
      knownIdsRef.current.delete(id);
      if (openIdRef.current === id) closeMessage();
      try {
        await deleteMessages(s.sid, [id]);
      } catch (error) {
        setMessagesBoth(previous);
        knownIdsRef.current.add(id);
        throw error;
      }
    },
    [closeMessage, setMessagesBoth],
  );

  const removeVaultCode = useCallback((id: string) => {
    const s = sessionRef.current;
    setVault((prev) => {
      const next = prev.filter((v) => v.id !== id);
      if (s) saveVault(s.address, next);
      return next;
    });
  }, []);

  const clearVaultCodes = useCallback(() => {
    setVault([]);
    clearVault();
  }, []);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  const newInbox = useCallback(async (): Promise<MailboxSession | null> => {
    const current = sessionRef.current;
    if (current) void forgetMe(current.sid).catch(() => undefined);
    return createInbox();
  }, [createInbox]);

  // -------------------------------------------------------------------------
  // Boot: restore a saved session or show the welcome state
  // -------------------------------------------------------------------------
  useEffect(() => {
    const saved = loadSession();
    if (saved) {
      setSessionBoth(saved);
      setReadIdsList(loadReadIds(saved.address));
      setVault(loadVault(saved.address));
      initializedInboxRef.current = false;
      keepAliveAtRef.current = Date.now();
      setKeepAliveAt(Date.now());
      setPhase('ready');
    } else {
      setPhase('idle');
    }
  }, [setSessionBoth]);

  // Poll the list while ready.
  useEffect(() => {
    if (phase !== 'ready' || !session) return;
    void refresh({ manual: false }).catch(() => undefined);
    const intervalMs = Math.max(4, prefs.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      if (!prefsRef.current.autoRefresh) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refresh({ manual: false }).catch(() => undefined);
    }, intervalMs);
    return () => window.clearInterval(timer);
    // Re-arm when interval/autoRefresh change, the session changes, or phase flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, session?.sid, prefs.intervalSec, prefs.autoRefresh]);

  // Refresh immediately when the tab becomes visible again.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (phaseRef.current !== 'ready') return;
      if (!prefsRef.current.autoRefresh) return;
      void refresh({ manual: false }).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  // Keep-alive: re-issue get_email_address with the same sid so the provider
  // keeps the address (and its messages) alive instead of expiring it.
  useEffect(() => {
    if (phase !== 'ready' || !session || !prefs.keepAlive) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const s = sessionRef.current;
      if (!s || keepAliveBusyRef.current) return;
      if (Date.now() - keepAliveAtRef.current < KEEPALIVE_INTERVAL_MS) return;
      keepAliveBusyRef.current = true;
      const gen = genRef.current;
      void (async () => {
        try {
          const fresh = await getAddress(s.sid);
          if (sessionRef.current?.sid !== s.sid || genRef.current !== gen) return;
          // If the provider hands us a *different* address, the old session
          // expired — tell the user instead of silently swapping addresses.
          if (fresh.address && fresh.address !== s.address) {
            setPhase('expired');
            setListError(EXPIRED_MESSAGE);
            return;
          }
          keepAliveAtRef.current = Date.now();
          setKeepAliveAt(Date.now());
        } catch {
          /* try again next tick */
        } finally {
          keepAliveBusyRef.current = false;
        }
      })();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [phase, session, prefs.keepAlive]);

  // Abort in-flight requests on unmount.
  useEffect(
    () => () => {
      listAbortRef.current?.abort();
      detailAbortRef.current?.abort();
    },
    [],
  );

  const readIds = useMemo(() => new Set(readIdsList), [readIdsList]);

  const expiresAt = useMemo(() => {
    if (!session) return 0;
    const base = Math.max((session.timestamp || 0) * 1000, keepAliveAt || 0, session.createdAt || 0);
    return base + LIFETIME_MS;
  }, [session, keepAliveAt]);

  return {
    phase,
    session,
    messages,
    loadingList,
    listError,
    lastSync,
    expiresAt,
    keepAliveAt,
    readIds,
    openId,
    detail,
    loadingDetail,
    detailError,
    prefs,
    vault,
    savedNames,
    createInbox,
    claimUsername,
    refresh,
    openMessage,
    closeMessage,
    deleteMessage,
    removeVaultCode,
    clearVaultCodes,
    updatePrefs,
    newInbox,
  };
}
