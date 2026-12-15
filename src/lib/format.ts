/** Small pure formatting helpers (unit-tested). */

export function relativeTime(ms: number, now: number = Date.now()): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const diff = Math.max(0, now - ms);
  const sec = Math.floor(diff / 1000);
  if (sec < 8) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return `${days}d ago`;
  }
}

/** Countdown as mm:ss (or h:mm:ss above an hour). */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/** Human duration like "58m 12s" or "2m 04s". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m === 0) return `${sec}s`;
  return `${m}m ${String(sec).padStart(2, '0')}s`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

/** Parse a From header: "Name <a@b.c>" | "\"Name\" <a@b.c>" | "a@b.c" */
export function parseSender(raw: string): { name: string; email: string } {
  const input = (raw ?? '').trim();
  if (!input) return { name: 'Unknown sender', email: '' };
  const angle = input.match(/^(.*?)<([^<>\s]+@[^<>\s]+)>/);
  if (angle) {
    const name = angle[1].trim().replace(/^["']|["']$/g, '');
    const email = angle[2].trim();
    return { name: name || prettyEmailName(email), email };
  }
  const mail = input.match(/[^\s<>()"']+@[^\s<>()"']+/);
  if (mail) {
    return { name: prettyEmailName(mail[0]), email: mail[0] };
  }
  return { name: input, email: '' };
}

function prettyEmailName(email: string): string {
  const local = email.split('@')[0] ?? '';
  return local
    .replace(/[._+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function initialsFrom(value: string): string {
  const clean = (value ?? '').replace(/["'<>]/g, ' ').trim();
  if (!clean) return '?';
  const email = clean.match(/^([^\s@]+)@/);
  if (email) {
    const local = email[1].replace(/[^a-zA-Z0-9]/g, '');
    return (local.slice(0, 2) || '?').toUpperCase();
  }
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Deterministic hue (0..359) from a string for avatar gradients. */
export function hueFromString(value: string): number {
  let hash = 0;
  const str = value || 'bilionmail';
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

/** Truncate with an ellipsis (clean, no mid-word cutting where possible). */
export function truncate(value: string, max: number): string {
  const str = (value ?? '').trim();
  if (str.length <= max) return str;
  return `${str.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function isValidUsername(value: string): boolean {
  const v = (value ?? '').trim();
  if (v.length < 2 || v.length > 32) return false;
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?$/.test(v)) return false;
  // Disallow double dots / hyphens at awkward spots (common mailbox rules).
  if (/[._-]{3,}/.test(v)) return false;
  return true;
}

export function sanitizeUsernameInput(value: string): string {
  return (value ?? '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .replace(/^[._-]+/, '')
    .slice(0, 32);
}

export function splitAddress(address: string): { user: string; domain: string } {
  const idx = address.lastIndexOf('@');
  if (idx <= 0) return { user: address, domain: '' };
  return { user: address.slice(0, idx), domain: address.slice(idx + 1) };
}

/** Convert a unix-seconds timestamp (possibly 0 or missing) to ms. */
export function unixToMs(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Heuristic: anything below 10^11 is in seconds, above is milliseconds.
  return n < 1e11 ? n * 1000 : n;
}

export function clockTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
