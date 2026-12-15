import type { DetectedCode, MailDetail, MailSummary, VaultCode } from '../lib/types';

/** Build a vault entry from a full message + detected code. */
export function vaultEntryFromDetail(detail: MailDetail, code: DetectedCode, at: number): VaultCode {
  return {
    id: `${detail.id}:${code.code}`,
    code: code.code,
    display: code.display,
    subject: detail.subject,
    from: detail.from,
    messageId: detail.id,
    at,
    source: code.source,
  };
}

/** Build a vault entry from a list summary preview (no extra request). */
export function vaultEntryFromSummary(
  summary: MailSummary,
  code: DetectedCode,
  at: number,
): VaultCode {
  return {
    id: `${summary.id}:${code.code}`,
    code: code.code,
    display: code.display,
    subject: summary.subject,
    from: summary.from,
    messageId: summary.id,
    at,
    source: code.source,
  };
}

/** Merge new codes into the vault (dedupe by id, newest first, capped). */
export function mergeVault(current: VaultCode[], incoming: VaultCode[], cap = 60): VaultCode[] {
  if (incoming.length === 0) return current;
  const byId = new Map<string, VaultCode>();
  for (const item of incoming) byId.set(item.id, item);
  for (const item of current) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  return [...byId.values()]
    .sort((a, b) => (b.at !== a.at ? b.at - a.at : b.messageId - a.messageId))
    .slice(0, cap);
}

/** Message read state: API flag OR locally-remembered id. */
export function isUnread(message: MailSummary, readIds: Set<number>): boolean {
  return !message.read && !readIds.has(message.id);
}

/**
 * Guerrilla Mail drops a "Welcome to Guerrilla Mail" notice into every fresh
 * inbox. It is provider noise, not user mail, so the UI hides it.
 */
const PROVIDER_DOMAINS = ['guerrillamail.com', 'guerrillamailblock.com'];

export function isProviderNotice(message: MailSummary): boolean {
  const from = (message.from || '').toLowerCase();
  const at = from.lastIndexOf('@');
  if (at < 0) return false;
  const domain = from.slice(at + 1).replace(/>$/, '');
  return PROVIDER_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}
