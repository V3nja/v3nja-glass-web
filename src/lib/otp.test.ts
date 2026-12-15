import { describe, expect, it } from 'vitest';
import {
  detectCodes,
  extractCodes,
  extractLinks,
  formatCode,
  isVerificationLink,
  normalizeText,
  pickPrimary,
} from './otp';

describe('formatCode', () => {
  it('groups 6-digit codes as 3+3', () => {
    expect(formatCode('482913')).toBe('482 913');
  });
  it('leaves short and alphanumeric codes alone (upper-cased)', () => {
    expect(formatCode('4821')).toBe('4821');
    expect(formatCode('ab12cd')).toBe('AB12CD');
  });
});

describe('normalizeText', () => {
  it('strips html tags and decodes entities', () => {
    const html = '<p>Your&nbsp;code&nbsp;is&nbsp;<b>482&nbsp;913</b></p><style>x{}</style>';
    expect(normalizeText(html)).toContain('482 913');
    expect(normalizeText(html)).not.toContain('<');
    expect(normalizeText(html)).not.toContain('x{}');
  });
});

describe('extractCodes', () => {
  it('finds a labelled 6-digit code', () => {
    const codes = extractCodes('Your verification code is 482913. It expires in 10 minutes.');
    expect(codes[0]?.code).toBe('482913');
    expect(codes[0]?.display).toBe('482 913');
    expect(codes[0]?.kind).toBe('numeric');
    expect(codes[0]?.confidence).toBeGreaterThan(0.8);
  });

  it('finds spaced codes', () => {
    const codes = extractCodes('Login code: 482 913');
    expect(codes[0]?.code).toBe('482913');
  });

  it('finds prefixed Google-style codes', () => {
    const codes = extractCodes('G-482913 is your Google verification code.');
    expect(codes[0]?.code).toBe('482913');
  });

  it('finds codes placed before the keyword', () => {
    const codes = extractCodes('482913 is your Instagram code. Do not share it.');
    expect(codes[0]?.code).toBe('482913');
  });

  it('finds alphanumeric codes', () => {
    const codes = extractCodes('Your sign-in code is AB12CD. Valid for 15 minutes.');
    expect(codes[0]?.code).toBe('AB12CD');
    expect(codes[0]?.kind).toBe('alphanumeric');
  });

  it('finds 4-digit 2FA codes', () => {
    const codes = extractCodes('Use one-time password 8842 to finish signing in.');
    expect(codes[0]?.code).toBe('8842');
  });

  it('ignores years and currency amounts', () => {
    const codes = extractCodes('Invoice for 2026. Total $4829.00. Thank you!');
    expect(codes.some((c) => c.code === '2026')).toBe(false);
    expect(codes.some((c) => c.code === '4829')).toBe(false);
  });

  it('ignores trivial repeated digits', () => {
    const codes = extractCodes('Your code is 000000.');
    expect(codes).toHaveLength(0);
  });

  it('handles HTML bodies', () => {
    const codes = extractCodes('<div>Your code is <span>9182</span></div>');
    expect(codes[0]?.code).toBe('9182');
  });

  it('prefers 6-digit code over generic numbers', () => {
    const codes = extractCodes('Order 12345 shipped. Your verification code is 651204');
    expect(codes[0]?.code).toBe('651204');
  });

  it('returns nothing for ordinary text', () => {
    expect(extractCodes('Hello there, how are you doing today?')).toEqual([]);
  });
});

describe('detectCodes', () => {
  it('merges subject and body and boosts the primary', () => {
    const codes = detectCodes({
      subject: 'Your code is 417 280',
      body: 'Use 417280 to verify your account. Reference 998877 is not a code.',
    });
    expect(codes[0]?.code).toBe('417280');
    expect(codes[0]?.confidence).toBeGreaterThan(0.85);
    expect(pickPrimary(codes)?.code).toBe('417280');
  });

  it('supports alphanumeric in subject', () => {
    const codes = detectCodes({ subject: 'Confirmation code: K7M2QP', body: '' });
    expect(codes[0]?.code).toBe('K7M2QP');
  });
});

describe('extractLinks', () => {
  it('extracts and prioritises verification links', () => {
    const links = extractLinks(
      '<a href="https://example.com/logo.png">img</a> See https://example.com/home and https://example.com/verify?token=abc123 .',
    );
    expect(links[0]).toBe('https://example.com/verify?token=abc123');
    expect(links).toContain('https://example.com/home');
    expect(links.some((l) => l.endsWith('.png'))).toBe(false);
    expect(isVerificationLink(links[0])).toBe(true);
  });
});
