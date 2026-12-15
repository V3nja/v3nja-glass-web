import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatCountdown,
  formatDuration,
  initialsFrom,
  isValidUsername,
  parseSender,
  relativeTime,
  sanitizeUsernameInput,
  splitAddress,
  truncate,
  unixToMs,
} from './format';
import { buildEml, safeFilename } from './download';

describe('format helpers', () => {
  it('formats relative time', () => {
    const now = 1_000_000_000;
    expect(relativeTime(now - 2000, now)).toBe('just now');
    expect(relativeTime(now - 30_000, now)).toBe('30s ago');
    expect(relativeTime(now - 5 * 60_000, now)).toBe('5m ago');
    expect(relativeTime(now - 3 * 3600_000, now)).toBe('3h ago');
  });

  it('formats countdowns and durations', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(59)).toBe('00:59');
    expect(formatCountdown(3599)).toBe('59:59');
    expect(formatCountdown(3661)).toBe('1:01:01');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(125)).toBe('2m 05s');
    expect(formatDuration(3600)).toBe('1h 00m');
  });

  it('formats bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('parses senders', () => {
    expect(parseSender('Acme <no-reply@acme.com>')).toEqual({ name: 'Acme', email: 'no-reply@acme.com' });
    expect(parseSender('"Acme, Inc." <hi@acme.com>').email).toBe('hi@acme.com');
    expect(parseSender('no-reply@acme.com').name).toBe('No Reply');
    expect(parseSender('').email).toBe('');
  });

  it('builds initials', () => {
    expect(initialsFrom('V3NJA Music')).toBe('VM');
    expect(initialsFrom('security@google.com')).toBe('SE');
    expect(initialsFrom('')).toBe('?');
  });

  it('validates and sanitises usernames', () => {
    expect(isValidUsername('bilion77')).toBe(true);
    expect(isValidUsername('a')).toBe(false);
    expect(isValidUsername('bad name')).toBe(false);
    expect(isValidUsername('bad!name')).toBe(false);
    expect(isValidUsername('.hidden')).toBe(false);
    expect(sanitizeUsernameInput('  Bil!ion Mail@2026 ')).toBe('BilionMail2026');
  });

  it('splits addresses', () => {
    expect(splitAddress('me@guerrillamailblock.com')).toEqual({
      user: 'me',
      domain: 'guerrillamailblock.com',
    });
    expect(splitAddress('broken')).toEqual({ user: 'broken', domain: '' });
  });

  it('normalises timestamps', () => {
    expect(unixToMs(0)).toBe(0);
    expect(unixToMs(1_700_000_000)).toBe(1_700_000_000_000);
    expect(unixToMs(1_700_000_000_000)).toBe(1_700_000_000_000);
  });

  it('truncates cleanly', () => {
    expect(truncate('hello world', 8)).toBe('hello w…');
    expect(truncate('short', 20)).toBe('short');
  });
});

describe('eml download helpers', () => {
  it('builds an eml with headers and body', () => {
    const eml = buildEml({ from: 'a@b.c', to: 'x@y.z', subject: 'Hi', body: 'Body text' });
    expect(eml).toContain('From: a@b.c');
    expect(eml).toContain('Subject: Hi');
    expect(eml).toContain('Body text');
  });
  it('sanitises filenames', () => {
    expect(safeFilename('Your code: 123 456!')).toBe('Your-code-123-456');
  });
});
