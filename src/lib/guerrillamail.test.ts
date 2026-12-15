import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_BASE,
  MailApiError,
  deleteMessages,
  fetchMessage,
  forgetMe,
  friendlyError,
  getAddress,
  listMessages,
  previewCode,
  setUsername,
  toDetail,
  toSummary,
} from './guerrillamail';

type Handler = (url: URL) => { status?: number; body: unknown };

function mockFetch(handler: Handler) {
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const { status = 200, body } = handler(url);
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('guerrillamail engine', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a mailbox and normalises the session', async () => {
    const fetchMock = mockFetch(() => ({
      body: {
        email_addr: 'abc123@guerrillamailblock.com',
        email_timestamp: 1_800_000_000,
        alias: 'abc+xyz',
        sid_token: 'sid-1',
      },
    }));
    const session = await getAddress();
    expect(session.address).toBe('abc123@guerrillamailblock.com');
    expect(session.user).toBe('abc123');
    expect(session.sid).toBe('sid-1');
    expect(session.custom).toBe(false);
    const called = new URL(String(fetchMock.mock.calls[0][0]));
    expect(called.origin + called.pathname).toBe(API_BASE);
    expect(called.searchParams.get('f')).toBe('get_email_address');
    expect(called.searchParams.get('agent')).toBe('bilionmail');
  });

  it('claims a custom username with set_email_user', async () => {
    const fetchMock = mockFetch(() => ({
      body: {
        email_addr: 'bilionboss@guerrillamailblock.com',
        email_timestamp: 1_800_000_100,
        sid_token: 'sid-1',
        alias_error: '',
      },
    }));
    const session = await setUsername('sid-1', 'bilionboss');
    expect(session.address).toBe('bilionboss@guerrillamailblock.com');
    expect(session.custom).toBe(true);
    const called = new URL(String(fetchMock.mock.calls[0][0]));
    expect(called.searchParams.get('f')).toBe('set_email_user');
    expect(called.searchParams.get('email_user')).toBe('bilionboss');
  });

  it('rejects an alias error', async () => {
    mockFetch(() => ({
      body: { email_addr: '', sid_token: 'sid-1', alias_error: 'invalid' },
    }));
    await expect(setUsername('sid-1', 'x')).rejects.toBeInstanceOf(MailApiError);
  });

  it('lists and maps messages newest-first', async () => {
    mockFetch(() => ({
      body: {
        list: [
          {
            mail_id: 2,
            mail_from: 'Google <no-reply@accounts.google.com>',
            mail_subject: 'G-482913 is your Google verification code',
            mail_excerpt: 'G-482913 is your Google verification code',
            mail_body: 'G-482913 is your Google verification code. Never share it.',
            mail_timestamp: 1_800_000_500,
            mail_date: '12:00:00',
            mail_read: 0,
            att: 0,
            content_type: 'text',
            size: 1024,
          },
          {
            mail_id: 1,
            mail_from: 'no-reply@guerrillamail.com',
            mail_subject: 'Welcome to Guerrilla Mail',
            mail_excerpt: 'Dear Random User',
            mail_body: 'Dear Random User, welcome!',
            mail_timestamp: 0,
            mail_date: '11:59:00',
            mail_read: 1,
            att: 0,
          },
        ],
        count: '0',
      },
    }));
    const { messages, serverAddress } = await listMessages('sid-1');
    expect(serverAddress).toBe('');
    expect(messages.map((m) => m.id)).toEqual([2, 1]);
    expect(messages[0].fromName).toBe('Google');
    expect(messages[0].from).toBe('no-reply@accounts.google.com');
    expect(messages[0].timestamp).toBe(1_800_000_500_000);
    expect(messages[1].timestamp).toBe(0);
    expect(messages[1].read).toBe(true);
    expect(previewCode(messages[0])?.code).toBe('482913');
  });

  it('fetches a full message and detects codes, links and html', async () => {
    mockFetch(() => ({
      body: {
        mail_id: 7,
        mail_from: 'Discord <noreply@discord.com>',
        mail_subject: 'Your Discord verification code',
        mail_body: '<html><body><p>Your code is <b>815 204</b></p><a href="https://discord.com/verify?token=zz">Verify</a></body></html>',
        mail_timestamp: 1_800_000_700,
        mail_date: '12:10:00',
        mail_read: 0,
        att: 0,
        content_type: 'html',
        ref_mid: '7:abcdef',
      },
    }));
    const raw = await fetchMessage('sid-1', 7);
    expect(raw).not.toBeNull();
    const detail = toDetail(raw!);
    expect(detail?.isHtml).toBe(true);
    expect(detail?.code?.code).toBe('815204');
    expect(detail?.links[0]).toContain('/verify');
    expect(detail?.refId).toBe('7:abcdef');
  });

  it('returns null for a deleted / unknown message', async () => {
    mockFetch(() => ({ body: false }));
    const raw = await fetchMessage('sid-1', 424242);
    expect(raw).toBeNull();
  });

  it('deletes messages with repeated email_ids[] params', async () => {
    const fetchMock = mockFetch(() => ({ body: { deleted_ids: ['4', '5'] } }));
    const deleted = await deleteMessages('sid-9', [4, 5]);
    expect(deleted).toEqual([4, 5]);
    const called = new URL(String(fetchMock.mock.calls[0][0]));
    expect(called.searchParams.get('f')).toBe('del_email');
    expect(called.searchParams.getAll('email_ids[]')).toEqual(['4', '5']);
  });

  it('forgets a session', async () => {
    mockFetch(() => ({ body: true }));
    await expect(forgetMe('sid-1')).resolves.toBe(true);
  });

  it('maps HTTP errors to friendly messages', async () => {
    mockFetch(() => ({ status: 429, body: { error: 'slow down' } }));
    const error = await listMessages('sid-1').catch((e) => e);
    expect(error).toBeInstanceOf(MailApiError);
    expect((error as MailApiError).code).toBe('rate');
    expect(friendlyError(error)).toContain('busy');
  });

  it('rejects malformed payloads', async () => {
    mockFetch(() => ({ body: { email_addr: 'not-an-email', sid_token: 'x' } }));
    await expect(getAddress()).rejects.toBeInstanceOf(MailApiError);
  });

  it('maps empty lists safely and flags expired sessions', async () => {
    mockFetch(() => ({ body: { stats: {} } }));
    const res = await listMessages('sid-1');
    expect(res.messages).toEqual([]);
    expect(res.expired).toBe(true);
  });

  it('reports the server address and timestamp from a live list', async () => {
    mockFetch(() => ({
      body: { list: [], email: 'me@guerrillamailblock.com', ts: 1_800_000_000, alias: 'a+b', count: '0' },
    }));
    const res = await listMessages('sid-1');
    expect(res.expired).toBe(false);
    expect(res.serverAddress).toBe('me@guerrillamailblock.com');
    expect(res.serverTimestamp).toBe(1_800_000_000);
    expect(res.alias).toBe('a+b');
  });

  it('toSummary returns null without an id', () => {
    expect(toSummary({ mail_from: 'x@y.z' })).toBeNull();
  });
});
