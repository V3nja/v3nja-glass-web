import { describe, expect, it } from 'vitest';
import { isProviderNotice, isUnread, mergeVault, vaultEntryFromDetail, vaultEntryFromSummary } from './mailboxModel';
import type { MailDetail, MailSummary, VaultCode } from '../lib/types';

const summary: MailSummary = {
  id: 10,
  from: 'no-reply@accounts.google.com',
  fromName: 'Google',
  subject: 'G-482913 is your Google verification code',
  excerpt: 'G-482913 is your Google verification code',
  date: '12:00:00',
  timestamp: 1_800_000_000_000,
  read: false,
  hasAttachments: false,
  attachmentCount: 0,
  contentType: 'text',
  size: 900,
  recipient: 'me',
  previewText: 'G-482913 is your Google verification code',
};

const detail: MailDetail = {
  ...summary,
  body: 'G-482913 is your Google verification code.',
  isHtml: false,
  links: [],
  codes: [
    {
      code: '482913',
      display: '482 913',
      kind: 'numeric',
      confidence: 0.9,
      reason: 'labelled code',
      source: 'subject',
    },
  ],
  code: {
    code: '482913',
    display: '482 913',
    kind: 'numeric',
    confidence: 0.9,
    reason: 'labelled code',
    source: 'subject',
  },
  attachments: [],
};

describe('mailbox model helpers', () => {
  it('builds vault entries from summaries and details', () => {
    const code = detail.code!;
    const a = vaultEntryFromSummary(summary, code, 1000);
    const b = vaultEntryFromDetail(detail, code, 2000);
    expect(a.id).toBe('10:482913');
    expect(a.source).toBe('subject');
    expect(b.messageId).toBe(10);
    expect(b.at).toBe(2000);
  });

  it('merges vaults without duplicates, newest first', () => {
    const base: VaultCode[] = [
      { id: '1:111111', code: '111111', display: '111 111', subject: 'a', from: 'x', messageId: 1, at: 100, source: 'body' },
      { id: '2:222222', code: '222222', display: '222 222', subject: 'b', from: 'y', messageId: 2, at: 300, source: 'body' },
    ];
    const incoming: VaultCode[] = [
      { id: '2:222222', code: '222222', display: '222 222', subject: 'b', from: 'y', messageId: 2, at: 300, source: 'body' },
      { id: '3:333333', code: '333333', display: '333 333', subject: 'c', from: 'z', messageId: 3, at: 500, source: 'subject' },
    ];
    const merged = mergeVault(base, incoming);
    expect(merged.map((v) => v.id)).toEqual(['3:333333', '2:222222', '1:111111']);
    expect(mergeVault(base, [])).toBe(base);
  });

  it('caps the vault size', () => {
    const many: VaultCode[] = Array.from({ length: 80 }, (_, i) => ({
      id: `${i}:${100000 + i}`,
      code: String(100000 + i),
      display: 'x',
      subject: 's',
      from: 'f',
      messageId: i,
      at: i,
      source: 'body',
    }));
    expect(mergeVault([], many, 60)).toHaveLength(60);
  });

  it('flags the provider welcome notice as noise', () => {
    expect(isProviderNotice(summary)).toBe(false);
    expect(isProviderNotice({ ...summary, from: 'no-reply@guerrillamail.com' })).toBe(true);
    expect(isProviderNotice({ ...summary, from: 'no-reply@guerrillamailblock.com' })).toBe(true);
    expect(isProviderNotice({ ...summary, from: 'notguerrillamail.com@acme.com' })).toBe(false);
  });

  it('computes unread state', () => {
    expect(isUnread(summary, new Set())).toBe(true);
    expect(isUnread(summary, new Set([10]))).toBe(false);
    expect(isUnread({ ...summary, read: true }, new Set())).toBe(false);
  });
});
