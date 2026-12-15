import type { MailboxSession, Prefs, VaultCode, PersistedAccount } from './types';

const KEYS = {
  session: 'bilionmail.session.v1',
  prefs: 'bilionmail.prefs.v1',
  read: 'bilionmail.read.v1',
  names: 'bilionmail.names.v1',
  vault: 'bilionmail.vault.v1',
} as const;

export const DEFAULT_PREFS: Prefs = {
  autoRefresh: true,
  intervalSec: 10,
  sound: true,
  notify: true,
  keepAlive: true,
};

export const REFRESH_OPTIONS = [5, 10, 20, 30] as const;

function storageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

function readJson<T>(key: string): T | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / private mode — ignore */
  }
}

function removeKey(key: string): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function loadSession(): MailboxSession | null {
  const s = readJson<Partial<MailboxSession>>(KEYS.session);
  if (!s || typeof s.sid !== 'string' || typeof s.address !== 'string') return null;
  if (!s.sid || !s.address.includes('@')) return null;
  const user = s.address.split('@')[0] ?? '';
  return {
    provider: 'guerrillamail',
    sid: s.sid,
    address: s.address,
    user: typeof s.user === 'string' && s.user ? s.user : user,
    alias: typeof s.alias === 'string' ? s.alias : undefined,
    timestamp: typeof s.timestamp === 'number' ? s.timestamp : 0,
    createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now(),
    custom: Boolean(s.custom),
  };
}

export function saveSession(session: MailboxSession): void {
  writeJson(KEYS.session, session);
}

export function clearSession(): void {
  removeKey(KEYS.session);
}

export function loadPrefs(): Prefs {
  const p = readJson<Partial<Prefs>>(KEYS.prefs);
  if (!p) return { ...DEFAULT_PREFS };
  return {
    autoRefresh: typeof p.autoRefresh === 'boolean' ? p.autoRefresh : DEFAULT_PREFS.autoRefresh,
    intervalSec:
      typeof p.intervalSec === 'number' && p.intervalSec >= 3 && p.intervalSec <= 120
        ? p.intervalSec
        : DEFAULT_PREFS.intervalSec,
    sound: typeof p.sound === 'boolean' ? p.sound : DEFAULT_PREFS.sound,
    notify: typeof p.notify === 'boolean' ? p.notify : DEFAULT_PREFS.notify,
    keepAlive: typeof p.keepAlive === 'boolean' ? p.keepAlive : DEFAULT_PREFS.keepAlive,
  };
}

export function savePrefs(prefs: Prefs): void {
  writeJson(KEYS.prefs, prefs);
}

export function loadReadIds(address: string): number[] {
  const map = readJson<Record<string, number[]>>(KEYS.read);
  const ids = map && Array.isArray(map[address]) ? map[address] : [];
  return ids.filter((n) => typeof n === 'number').slice(-500);
}

export function saveReadIds(address: string, ids: number[]): void {
  const map = readJson<Record<string, number[]>>(KEYS.read) ?? {};
  map[address] = [...new Set(ids)].slice(-500);
  // Keep the map small: only the 10 most recent addresses are tracked.
  const entries = Object.entries(map);
  if (entries.length > 10) {
    const trimmed = Object.fromEntries(entries.slice(-10));
    writeJson(KEYS.read, trimmed);
    return;
  }
  writeJson(KEYS.read, map);
}

export function loadSavedNames(): string[] {
  const names = readJson<string[]>(KEYS.names);
  if (!Array.isArray(names)) return [];
  return names.filter((n) => typeof n === 'string' && n.length > 0).slice(0, 12);
}

export function pushSavedName(name: string): string[] {
  const current = loadSavedNames();
  const next = [name, ...current.filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, 12);
  writeJson(KEYS.names, next);
  return next;
}

export function loadVault(address: string): VaultCode[] {
  const acc = readJson<PersistedAccount>(KEYS.vault);
  if (!acc || acc.address !== address || !Array.isArray(acc.items)) return [];
  return acc.items.filter(
    (i) => i && typeof i.id === 'string' && typeof i.code === 'string' && typeof i.messageId === 'number',
  );
}

export function saveVault(address: string, items: VaultCode[]): void {
  writeJson(KEYS.vault, { address, items: items.slice(0, 60) } satisfies PersistedAccount);
}

export function clearVault(): void {
  removeKey(KEYS.vault);
}
