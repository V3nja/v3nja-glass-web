// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

type FetchHandler = (url: URL) => unknown;

function mockApi(handler: FetchHandler) {
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const body = handler(url);
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

let container: HTMLDivElement;
let root: Root;

async function flush(ms = 20) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function mount() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<App />);
  });
  await flush();
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  mockApi((url) => {
    const f = url.searchParams.get('f');
    if (f === 'get_email_address') {
      return { email_addr: 'tester99@guerrillamailblock.com', email_timestamp: 1_800_000_000, sid_token: 'sid-1', alias: 't+1' };
    }
    if (f === 'get_email_list') {
      return {
        list: [
          {
            mail_id: 2,
            mail_from: 'Google <no-reply@accounts.google.com>',
            mail_subject: 'G-482913 is your Google verification code',
            mail_excerpt: 'G-482913 is your Google verification code',
            mail_body: 'G-482913 is your Google verification code. Do not share it.',
            mail_timestamp: 1_800_000_400,
            mail_date: '12:00:00',
            mail_read: 0,
            att: 0,
            content_type: 'text',
            size: 900,
          },
        ],
        email: 'tester99@guerrillamailblock.com',
        ts: 1_800_000_000,
        count: '0',
      };
    }
    if (f === 'fetch_email') {
      return {
        mail_id: 2,
        mail_from: 'Google <no-reply@accounts.google.com>',
        mail_subject: 'G-482913 is your Google verification code',
        mail_body: '<p>G-482913 is your Google verification code.</p><a href="https://accounts.google.com/verify?token=abc">Verify</a>',
        mail_timestamp: 1_800_000_400,
        mail_date: '12:00:00',
        mail_read: 0,
        att: 0,
        content_type: 'html',
      };
    }
    if (f === 'set_email_user') {
      const user = url.searchParams.get('email_user') ?? 'x';
      return { email_addr: `${user}@guerrillamailblock.com`, email_timestamp: 1_800_000_100, sid_token: 'sid-1', alias_error: '' };
    }
    if (f === 'del_email') return { deleted_ids: ['2'] };
    return { auth: { success: true } };
  });
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  container?.remove();
  vi.unstubAllGlobals();
});

describe('App smoke', () => {
  it('renders the landing hero and CTA', async () => {
    await mount();
    expect(container.textContent).toContain('BILIONMAIL');
    expect(container.textContent).toContain('Temp inbox.');
    expect(container.textContent).toContain('Create my temp inbox');
    expect(container.textContent).toContain('CODES VAULT');
    expect(container.textContent).toContain('US SMS NUMBERS');
    expect(container.textContent).toContain('Phone inboxes are not live yet.');
  });

  it('creates an inbox, lists mail and surfaces the detected code', async () => {
    await mount();
    const cta = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Create my temp inbox'),
    ) as HTMLButtonElement | undefined;
    expect(cta).toBeTruthy();
    await act(async () => {
      cta!.click();
    });
    await flush(60);

    expect(container.textContent).toContain('tester99');
    expect(container.textContent).toContain('guerrillamailblock.com');
    // list mail arrived and the preview code is shown in the list + vault
    const text = container.textContent ?? '';
    expect(text).toContain('Google verification code');
    expect(text).toContain('482 913');
    expect(text).toContain('Live');
  });

  it('opens a message and shows the OTP hero + verification link', async () => {
    await mount();
    const cta = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Create my temp inbox'),
    ) as HTMLButtonElement | undefined;
    await act(async () => {
      cta!.click();
    });
    await flush(60);

    const item = container.querySelector('.msg-main') as HTMLButtonElement | null;
    expect(item).toBeTruthy();
    await act(async () => {
      item!.click();
    });
    await flush(60);

    const text = container.textContent ?? '';
    expect(text).toContain('VERIFICATION CODE DETECTED');
    expect(text).toContain('Copy code');
    expect(text).toContain('VERIFICATION LINKS');
    // sanitized html should not contain script tags
    expect(container.querySelector('.reader-body script')).toBeNull();
  });

  it('claims a custom username', async () => {
    await mount();
    const cta = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Create my temp inbox'),
    ) as HTMLButtonElement | undefined;
    await act(async () => {
      cta!.click();
    });
    await flush(60);

    const rename = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Rename'),
    ) as HTMLButtonElement;
    await act(async () => {
      rename.click();
    });
    const input = container.querySelector('.claim-input input') as HTMLInputElement;
    expect(input).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, 'bilionboss');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const claimBtn = [...container.querySelectorAll('.username-panel button')].find((b) =>
      b.textContent?.includes('Claim'),
    ) as HTMLButtonElement;
    await act(async () => {
      claimBtn.click();
    });
    await flush(60);
    expect(container.textContent).toContain('bilionboss');
  });
});
