import {
  detectCodes,
  extractLinks,
  isVerificationLink,
  normalizeText,
  pickPrimary,
} from './otp';
import { parseSender, unixToMs } from './format';
import type {
  DetectedCode,
  MailAttachment,
  MailDetail,
  MailSummary,
  MailboxSession,
} from './types';

/**
 * BILIONMAIL mail engine — talks directly to the public Guerrilla Mail JSON
 * API (https://api.guerrillamail.com/ajax.php). The API sends
 * `Access-Control-Allow-Origin: *` and needs no API key, so it works from a
 * purely static site. It is only ever called through simple GET requests
 * (no custom headers → no CORS preflight).
 */

export const API_BASE = 'https://api.guerrillamail.com/ajax.php';
export const AGENT = 'bilionmail';
const TIMEOUT_MS = 12_000;

export type MailErrorCode = 'network' | 'timeout' | 'rate' | 'server' | 'bad-response' | 'aborted';

export class MailApiError extends Error {
  code: MailErrorCode;
  status?: number;
  constructor(code: MailErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'MailApiError';
    this.code = code;
    this.status = status;
  }
}

export function friendlyError(error: unknown): string {
  if (error instanceof MailApiError) {
    switch (error.code) {
      case 'timeout':
        return 'The mail service is taking too long to answer. Check your connection and try again.';
      case 'network':
        return 'Could not reach the mail service. Check your internet connection and try again.';
      case 'rate':
        return 'The mail service is busy right now. BILIONMAIL will retry automatically in a moment.';
      case 'server':
        return 'The mail service had a hiccup. Please try again.';
      case 'aborted':
        return 'Request cancelled.';
      default:
        return 'Unexpected answer from the mail service. Please try again.';
    }
  }
  if (error instanceof DOMException && error.name === 'AbortError') return 'Request cancelled.';
  return 'Something went wrong. Please try again.';
}

// ---------------------------------------------------------------------------
// Raw API shapes (Guerrilla Mail JSON)
// ---------------------------------------------------------------------------
interface RawAddress {
  email_addr?: string;
  email_timestamp?: number;
  alias?: string;
  sid_token?: string;
  alias_error?: string;
  site?: string;
  auth?: { success?: boolean; error_codes?: unknown[] };
}

interface RawListMessage {
  mail_from?: string;
  mail_timestamp?: number | string;
  mail_read?: number | string;
  mail_date?: string;
  reply_to?: string;
  mail_subject?: string;
  mail_excerpt?: string;
  mail_id?: number | string;
  att?: number | string;
  content_type?: string;
  mail_recipient?: string;
  source_id?: number | string;
  mail_body?: string;
  size?: number | string;
}

interface RawListResponse {
  list?: RawListMessage[];
  count?: string | number;
  email?: string;
  alias?: string;
  ts?: number;
  sid_token?: string;
  auth?: { success?: boolean };
  error_code?: number;
  error_message?: string;
}

export interface ListResult {
  messages: MailSummary[];
  /** Address the server says this session belongs to (authoritative). */
  serverAddress: string;
  /** Server-side email_timestamp (unix seconds) used for the expiry countdown. */
  serverTimestamp: number;
  alias?: string;
  /** True when the server no longer knows this session (address expired). */
  expired: boolean;
}

interface RawFullMessage extends RawListMessage {
  ref_mid?: string;
  mail_recipient?: string;
  attachments?: unknown;
  has_attachments?: boolean;
}

interface RawDeleteResponse {
  deleted_ids?: Array<string | number>;
  auth?: { success?: boolean };
}

// ---------------------------------------------------------------------------
// Low-level request helper
// ---------------------------------------------------------------------------
type Params = Record<string, string | number | undefined | null>;

async function request<T>(
  params: Params,
  options: { signal?: AbortSignal; retries?: number } = {},
): Promise<T> {
  const { signal, retries = 0 } = options;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  query.set('agent', AGENT);
  const url = `${API_BASE}?${query.toString()}`;

  let attempt = 0;
  for (;;) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw new MailApiError('aborted', 'Request cancelled.');
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    try {
      const res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });
      if (signal?.aborted) throw new MailApiError('aborted', 'Request cancelled.');
      if (res.status === 429) throw new MailApiError('rate', 'Rate limited', 429);
      if (res.status === 503 || res.status === 502 || res.status === 504) {
        throw new MailApiError('server', `Service unavailable (${res.status})`, res.status);
      }
      if (!res.ok) throw new MailApiError('server', `HTTP ${res.status}`, res.status);
      const text = await res.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        if (text.trim().toLowerCase() === 'true') data = true;
        else if (text.trim().toLowerCase() === 'false') data = false;
        else throw new MailApiError('bad-response', 'Invalid JSON from mail service');
      }
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const err = data as { error_code?: number; error_message?: string; error?: string };
        if (typeof err.error_code === 'number' && err.error_code >= 400) {
          if (err.error_code === 429) throw new MailApiError('rate', err.error_message ?? 'Rate limited', 429);
          throw new MailApiError('server', err.error_message ?? `Mail error ${err.error_code}`, err.error_code);
        }
        if (typeof err.error === 'string' && err.error) {
          throw new MailApiError('server', err.error);
        }
      }
      return data as T;
    } catch (error) {
      const abortedByCaller = signal?.aborted;
      const isTimeout = error instanceof DOMException && error.name === 'AbortError' && !abortedByCaller;
      const mapped: MailApiError =
        error instanceof MailApiError
          ? error
          : abortedByCaller
            ? new MailApiError('aborted', 'Request cancelled.')
            : isTimeout
              ? new MailApiError('timeout', 'Request timed out')
              : new MailApiError('network', error instanceof Error ? error.message : 'Network error');

      const retryable =
        (mapped.code === 'network' || mapped.code === 'server' || mapped.code === 'timeout') &&
        !abortedByCaller &&
        attempt < retries;
      if (retryable) {
        attempt += 1;
        await delay(500 * attempt, signal);
        continue;
      }
      throw mapped;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new MailApiError('aborted', 'Request cancelled.'));
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new MailApiError('aborted', 'Request cancelled.'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// ---------------------------------------------------------------------------
// Session helpers
// ---------------------------------------------------------------------------
function toSession(raw: RawAddress, opts: { custom?: boolean; fallbackSid?: string } = {}): MailboxSession {
  const address = (raw.email_addr ?? '').trim().toLowerCase();
  if (!address || !address.includes('@')) {
    throw new MailApiError('bad-response', 'The mail service did not return an address.');
  }
  const sid = raw.sid_token || opts.fallbackSid || '';
  if (!sid) throw new MailApiError('bad-response', 'The mail service did not return a session.');
  const user = address.split('@')[0] ?? '';
  return {
    provider: 'guerrillamail',
    sid,
    address,
    user,
    alias: raw.alias || undefined,
    timestamp: Number.isFinite(raw.email_timestamp) ? Number(raw.email_timestamp) : 0,
    createdAt: Date.now(),
    custom: opts.custom ?? false,
  };
}

/** Create (or resume, when `sid` is given) a temporary mailbox. */
export async function getAddress(sid?: string, signal?: AbortSignal): Promise<MailboxSession> {
  const raw = await request<RawAddress>(
    { f: 'get_email_address', lang: 'en', sid_token: sid || undefined },
    { signal, retries: 1 },
  );
  return toSession(raw, { custom: false, fallbackSid: sid });
}

/**
 * Change the mailbox username (custom address). The server normalises the
 * username, so the returned `email_addr` is authoritative.
 */
export async function setUsername(
  sid: string,
  username: string,
  signal?: AbortSignal,
): Promise<MailboxSession> {
  const raw = await request<RawAddress>(
    { f: 'set_email_user', email_user: username, lang: 'en', sid_token: sid },
    { signal, retries: 1 },
  );
  if (raw.alias_error) {
    throw new MailApiError('bad-response', 'That address is not allowed. Try a different name.');
  }
  return toSession(raw, { custom: true, fallbackSid: sid });
}

export async function listMessages(sid: string, signal?: AbortSignal): Promise<ListResult> {
  const collected: MailSummary[] = [];
  let serverAddress = '';
  let serverTimestamp = 0;
  let alias: string | undefined;
  let expired = false;
  let hadList = false;

  // The provider pages 20 messages at a time; walk up to 3 pages.
  for (let page = 0; page < 3; page++) {
    const raw = await request<RawListResponse>(
      { f: 'get_email_list', offset: page * 20, sid_token: sid },
      { signal, retries: 1 },
    );
    const list = Array.isArray(raw.list) ? raw.list : null;
    if (list) hadList = true;
    if (page === 0) {
      serverAddress = (raw.email ?? '').trim().toLowerCase();
      serverTimestamp = Number.isFinite(raw.ts) ? Number(raw.ts) : 0;
      alias = raw.alias || undefined;
    }
    if (!list || list.length === 0) break;
    for (const item of list) {
      const summary = toSummary(item);
      if (summary) collected.push(summary);
    }
    if (list.length < 20) break;
  }

  if (!serverAddress && !hadList) expired = true;

  // De-duplicate by id, newest first.
  const byId = new Map<number, MailSummary>();
  for (const m of collected) byId.set(m.id, m);
  const messages = [...byId.values()].sort((a, b) => b.id - a.id);
  return { messages, serverAddress, serverTimestamp, alias, expired };
}

export async function fetchMessage(
  sid: string,
  id: number,
  signal?: AbortSignal,
): Promise<RawFullMessage | null> {
  const raw = await request<RawFullMessage | false>(
    { f: 'fetch_email', email_id: id, sid_token: sid },
    { signal, retries: 1 },
  );
  if (raw === false || !raw || typeof raw !== 'object') return null;
  return raw;
}

export async function deleteMessages(
  sid: string,
  ids: number[],
  signal?: AbortSignal,
): Promise<number[]> {
  if (ids.length === 0) return [];
  const query = new URLSearchParams();
  query.set('f', 'del_email');
  for (const id of ids) query.append('email_ids[]', String(id));
  query.set('sid_token', sid);
  query.set('agent', AGENT);
  // Custom query string (repeated email_ids[] keys).
  const res = await rawGet<RawDeleteResponse>(`${API_BASE}?${query.toString()}`, signal);
  const deleted = Array.isArray(res.deleted_ids) ? res.deleted_ids.map((x) => Number(x)) : [];
  return deleted.filter((n) => Number.isFinite(n));
}

export async function forgetMe(sid: string, signal?: AbortSignal): Promise<boolean> {
  const raw = await request<boolean | Record<string, unknown>>(
    { f: 'forget_me', sid_token: sid },
    { signal, retries: 0 },
  );
  return raw === true || (typeof raw === 'object' && raw !== null);
}

/** Best-effort mark-as-read; failures are ignored (server frequently 500s). */
export async function markRead(sid: string, id: number): Promise<void> {
  try {
    await request<unknown>({ f: 'mark_email_read', email_id: id, read: 'true', sid_token: sid });
  } catch {
    /* non-critical */
  }
}

async function rawGet<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new MailApiError('aborted', 'Request cancelled.');
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (res.status === 429) throw new MailApiError('rate', 'Rate limited', 429);
    if (!res.ok) throw new MailApiError('server', `HTTP ${res.status}`, res.status);
    const data = (await res.json()) as T;
    return data;
  } catch (error) {
    if (error instanceof MailApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw signal?.aborted
        ? new MailApiError('aborted', 'Request cancelled.')
        : new MailApiError('timeout', 'Request timed out');
    }
    throw new MailApiError('network', error instanceof Error ? error.message : 'Network error');
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

// ---------------------------------------------------------------------------
// Mapping raw → domain
// ---------------------------------------------------------------------------
function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function cleanSubject(value: string): string {
  const text = normalizeText(value ?? '').replace(/\s+/g, ' ').trim();
  return text || '(no subject)';
}

export function toSummary(raw: RawListMessage): MailSummary | null {
  const id = asNumber(raw.mail_id, NaN);
  if (!Number.isFinite(id)) return null;
  const sender = parseSender(raw.mail_from ?? '');
  const contentType = (raw.content_type ?? 'text').toLowerCase();
  const preview = normalizeText(raw.mail_body ?? raw.mail_excerpt ?? '');
  return {
    id,
    from: sender.email || raw.mail_from || '',
    fromName: sender.name,
    subject: cleanSubject(raw.mail_subject ?? ''),
    excerpt: normalizeText(raw.mail_excerpt ?? raw.mail_body ?? '').replace(/\s+/g, ' ').slice(0, 180),
    date: raw.mail_date ?? '',
    timestamp: unixToMs(raw.mail_timestamp),
    read: asNumber(raw.mail_read, 0) === 1,
    hasAttachments: asNumber(raw.att, 0) > 0,
    attachmentCount: asNumber(raw.att, 0),
    contentType,
    size: asNumber(raw.size, 0),
    recipient: raw.mail_recipient ?? '',
    previewText: preview.slice(0, 1200),
  };
}

function rawAttachments(raw: RawFullMessage): MailAttachment[] {
  const list = Array.isArray(raw.attachments) ? raw.attachments : [];
  const out: MailAttachment[] = [];
  list.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const a = item as Record<string, unknown>;
    const filename = String(a.filename ?? a.name ?? `attachment-${index + 1}`);
    const url =
      typeof a.url === 'string' && /^https?:\/\//i.test(a.url) ? a.url : undefined;
    out.push({
      id: String(a.id ?? a.cid ?? index),
      filename,
      contentType: String(a.content_type ?? a.contentType ?? 'application/octet-stream'),
      size: asNumber(a.size, 0),
      url,
    });
  });
  return out;
}

/** Turn a full raw message into the analysed domain model (codes, links…). */
export function toDetail(raw: RawFullMessage): MailDetail | null {
  const summary = toSummary(raw);
  if (!summary) return null;
  const body = raw.mail_body ?? '';
  const looksHtml = /<\/?[a-z][\s\S]*?>/i.test(body);
  const contentType = (raw.content_type ?? '').toLowerCase();
  const isHtml = contentType.includes('html') || (contentType !== 'text' && looksHtml);

  const plainText = normalizeText(body);
  const codes: DetectedCode[] = detectCodes({
    subject: raw.mail_subject ?? '',
    body: plainText,
  });
  const links = extractLinks(body);
  const attachments = rawAttachments(raw);
  if (attachments.length === 0 && summary.attachmentCount > 0) {
    // The provider reports attachments exist but did not inline them.
  }
  return {
    ...summary,
    hasAttachments: summary.hasAttachments || attachments.length > 0,
    attachmentCount: Math.max(summary.attachmentCount, attachments.length),
    body,
    isHtml,
    links,
    codes,
    code: pickPrimary(codes),
    attachments,
    refId: typeof raw.ref_mid === 'string' ? raw.ref_mid : undefined,
  };
}

/** Quick code detection straight from a list summary (no extra request). */
export function previewCode(summary: MailSummary): DetectedCode | null {
  const codes = detectCodes({ subject: summary.subject, body: summary.previewText });
  return pickPrimary(codes);
}

export { isVerificationLink };
