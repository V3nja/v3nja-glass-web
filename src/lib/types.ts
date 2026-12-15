export type ProviderId = 'guerrillamail';

export interface MailboxSession {
  provider: ProviderId;
  /** Guerrilla Mail session token (acts as the key to this inbox). */
  sid: string;
  /** Full address, e.g. bilion77@guerrillamailblock.com */
  address: string;
  /** Local part of the address. */
  user: string;
  alias?: string;
  /** Unix seconds from Guerrilla `email_timestamp` (last set / keep-alive). */
  timestamp: number;
  /** Local creation time (ms epoch). */
  createdAt: number;
  /** True when the user chose the username. */
  custom: boolean;
}

export interface DetectedCode {
  /** Raw code, e.g. "482913" */
  code: string;
  /** Pretty display, e.g. "482 913" */
  display: string;
  kind: 'numeric' | 'alphanumeric';
  /** 0..1 */
  confidence: number;
  reason: string;
  source: 'subject' | 'body';
}

export interface MailSummary {
  id: number;
  from: string;
  fromName: string;
  subject: string;
  excerpt: string;
  /** Display date string supplied by the API (HH:MM:SS). */
  date: string;
  /** Unix seconds (0 when unknown). */
  timestamp: number;
  /** API read flag (best effort). */
  read: boolean;
  hasAttachments: boolean;
  attachmentCount: number;
  contentType: string;
  size: number;
  recipient: string;
  /** Body preview included in list responses (lightweight). */
  previewText: string;
}

export interface MailAttachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  url?: string;
}

export interface MailDetail extends MailSummary {
  body: string;
  isHtml: boolean;
  links: string[];
  codes: DetectedCode[];
  code: DetectedCode | null;
  attachments: MailAttachment[];
  refId?: string;
}

export interface VaultCode {
  /** Unique key: `${messageId}:${code}` */
  id: string;
  code: string;
  display: string;
  subject: string;
  from: string;
  messageId: number;
  at: number;
  source: 'subject' | 'body';
}

export interface Prefs {
  autoRefresh: boolean;
  intervalSec: number;
  sound: boolean;
  notify: boolean;
  /** Automatically extends the address lifetime before it expires. */
  keepAlive: boolean;
}

export interface PersistedAccount {
  address: string;
  items: VaultCode[];
}
