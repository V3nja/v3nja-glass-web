import type { DetectedCode } from './types';

/**
 * OTP / verification-code detection.
 *
 * Pure string logic (no DOM) so it can be unit-tested in node and reused for
 * message previews, full bodies and the codes vault.
 */

const KEYWORD_SRC =
  '(?:verification\\s+code|confirmation\\s+code|security\\s+code|login\\s+code|' +
  'sign[\\s-]?in\\s+code|access\\s+code|auth(?:entication)?\\s+code|activation\\s+code|' +
  'one[\\s-]?time\\s+(?:password|code|pin)|\\botp\\b|passcode|pin\\s+code|\\bpin\\b|' +
  '\\b2fa\\b|\\bmfa\\b|\\bcode\\b|verification\\s+pin|verify\\s+code)';

/**
 * Keyword, optional "is"/separator, up to a few non-alphanumerics, an optional
 * single-letter prefix ("G-482913"), then a grouped digit run.
 */
const LABELED_NUMERIC = new RegExp(
  `${KEYWORD_SRC}(?:\\s*(?:is\\b|[:=#-]))?[^A-Za-z0-9]{0,24}(?:[A-Za-z][-\\u2013\\u2014:.#]?\\s?)?` +
    '([0-9](?:[ \\u00a0-]?[0-9]){3,7})(?![0-9])',
  'gi',
);

/** Keyword followed by an alphanumeric token containing digits. */
const LABELED_ALNUM = new RegExp(
  `${KEYWORD_SRC}(?:\\s*(?:is\\b|[:=#-]))?[^A-Za-z0-9]{0,24}([A-Z0-9]{4,10})(?![A-Za-z0-9])`,
  'gi',
);

/** Any standalone 4-8 digit number (digits optionally separated by space/hyphen). */
const GENERIC_NUMERIC = /(?<![0-9A-Za-z])([0-9](?:[ \u00a0-]?[0-9]){3,7})(?![0-9A-Za-z])/g;

const URL_RE = /https?:\/\/[^\s<>"'`)\]]+/gi;

const NEGATIVE_BEFORE_WORD =
  /(promo|discount|coupon|voucher|zip|postal|area|country|error|status|exit|return|referral|invite|tracking|order|invoice|receipt|ticket|reference|account|card|phone|telephone|fax|price|total|amount|balance|quantity|qty|size|weight|model|serial|sku|product|version|build|port|room|suite|floor|gate|seat|flight|plate|lot)\s*$/i;

const NEGATIVE_BEFORE =
  /(?:order|invoice|receipt|ticket|reference|ref|zip|postal|phone|tel|call|fax|price|total|amount|balance|account|card|since|est\.?|year|©|\(c\)|v)\s*(?:no\.?|number|#|id)?\s*[:#]?\s*$/i;

const CURRENCY_BEFORE = /[$€£¥₹₦₵]\s*$/;
const CURRENCY_AFTER = /^\s*(?:usd|eur|gbp|mwk|zar|r\b|%)/i;

const KEYWORD_BEFORE_END = new RegExp(`${KEYWORD_SRC}[^A-Za-z0-9]{0,24}$`, 'i');
const KEYWORD_AFTER_START = new RegExp(
  `^[^A-Za-z0-9]{0,24}(?:is\\s+(?:your|the)\\s+)?(?:[A-Za-z]+\\s+){0,2}${KEYWORD_SRC}`,
  'i',
);

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&copy;': '©',
  '&mdash;': '—',
  '&ndash;': '–',
};

/** Decode a handful of common entities and strip tags / zero-width chars. */
export function normalizeText(input: string): string {
  if (!input) return '';
  let text = input;
  if (/<\/?[a-z][\s\S]*?>/i.test(text)) {
    text = text
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ');
  }
  for (const [entity, char] of Object.entries(HTML_ENTITIES)) {
    text = text.split(entity).join(char);
  }
  text = text.replace(/&#(\d{2,5});/g, (_, dec: string) => {
    const cp = Number(dec);
    return Number.isFinite(cp) && cp > 31 && cp < 65536 ? String.fromCodePoint(cp) : ' ';
  });
  return text
    .replace(/[\u200b-\u200d\ufeff\u2060]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Pretty-format a code for display (groups of digits). */
export function formatCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (!/^\d+$/.test(code)) return code;
  switch (code.length) {
    case 5:
      return `${code.slice(0, 2)} ${code.slice(2)}`;
    case 6:
      return `${code.slice(0, 3)} ${code.slice(3)}`;
    case 7:
      return `${code.slice(0, 3)} ${code.slice(3)}`;
    case 8:
      return `${code.slice(0, 4)} ${code.slice(4)}`;
    default:
      return code;
  }
}

function digitsOf(value: string): string {
  return value.replace(/\D/g, '');
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isTrivial(code: string): boolean {
  if (!code) return true;
  if (/^(\d)\1+$/.test(code)) return true; // 000000, 1111...
  if (code.length < 4) return true;
  return false;
}

interface Candidate {
  code: string;
  kind: 'numeric' | 'alphanumeric';
  score: number;
  reason: string;
  index: number;
  source: 'subject' | 'body';
}

function collect(text: string, source: 'subject' | 'body'): Candidate[] {
  const out: Candidate[] = [];
  if (!text) return out;

  // 1) Keyword-labeled numeric codes.
  LABELED_NUMERIC.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LABELED_NUMERIC.exec(text))) {
    const raw = m[1];
    const code = digitsOf(raw);
    if (code.length < 4 || code.length > 8 || isTrivial(code)) continue;
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    let score = 0.7;
    if (code.length === 6) score += 0.16;
    else if (code.length === 4) score += 0.06;
    else if (code.length === 8) score += 0.1;
    if (/[ -]/.test(raw)) score += 0.04;
    // "PIN"/"code" is a broad keyword; downgrade clearly non-auth contexts.
    if (/pin$/i.test(before) && /(sim|bank|card|atm|debit|credit|window|login)/i.test(before)) score += 0.02;
    out.push({
      code,
      kind: 'numeric',
      score: clamp(score, 0.05, 0.99),
      reason: 'labelled code',
      index: m.index,
      source,
    });
  }

  // 2) Keyword-labeled alphanumeric codes (e.g. "Code: AB12CD").
  LABELED_ALNUM.lastIndex = 0;
  while ((m = LABELED_ALNUM.exec(text))) {
    const raw = m[1].toUpperCase();
    if (!/[0-9]/.test(raw) || !/[A-Z]/.test(raw)) continue;
    if (raw.length < 4 || raw.length > 10) continue;
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    let score = 0.58;
    if (raw.length === 6) score += 0.12;
    if (NEGATIVE_BEFORE_WORD.test(before)) score -= 0.3;
    out.push({
      code: raw,
      kind: 'alphanumeric',
      score: clamp(score, 0.05, 0.99),
      reason: 'labelled alphanumeric code',
      index: m.index,
      source,
    });
  }

  // 3) Generic numeric candidates.
  GENERIC_NUMERIC.lastIndex = 0;
  while ((m = GENERIC_NUMERIC.exec(text))) {
    const raw = m[1];
    const code = digitsOf(raw);
    if (code.length < 4 || code.length > 8 || isTrivial(code)) continue;
    const idx = m.index;
    const before = text.slice(Math.max(0, idx - 40), idx);
    const after = text.slice(idx + raw.length, idx + raw.length + 36);

    let score = 0.3;
    if (code.length === 6) score += 0.14;
    else if (code.length === 8) score += 0.08;
    if (/[ -]/.test(raw)) score += 0.03;

    // Negative context.
    if (/^(?:19|20)\d\d$/.test(code)) score -= 0.16; // years
    if (NEGATIVE_BEFORE.test(before)) score -= 0.16;
    if (NEGATIVE_BEFORE_WORD.test(before)) score -= 0.14;
    if (CURRENCY_BEFORE.test(before) || CURRENCY_AFTER.test(after)) score -= 0.22;
    if (code === '123456' || code === '654321') score -= 0.05; // common test values
    // Adjacent to a keyword before or after the number → strong signal.
    if (KEYWORD_BEFORE_END.test(text.slice(Math.max(0, idx - 32), idx))) score += 0.2;
    if (KEYWORD_AFTER_START.test(after)) score += 0.22;

    out.push({
      code,
      kind: 'numeric',
      score: clamp(score, 0.05, 0.99),
      reason: 'standalone number',
      index: idx,
      source,
    });
  }

  return out;
}

function dedupeAndRank(candidates: Candidate[], minScore = 0.3): DetectedCode[] {
  const best = new Map<string, Candidate>();
  for (const c of candidates) {
    const prev = best.get(c.code);
    if (!prev || c.score > prev.score) best.set(c.code, c);
  }
  return [...best.values()]
    .filter((c) => c.score >= minScore)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aIsSix = a.kind === 'numeric' && a.code.length === 6 ? 1 : 0;
      const bIsSix = b.kind === 'numeric' && b.code.length === 6 ? 1 : 0;
      if (bIsSix !== aIsSix) return bIsSix - aIsSix;
      return a.index - b.index;
    })
    .slice(0, 8)
    .map((c) => ({
      code: c.code,
      display: formatCode(c.code),
      kind: c.kind,
      confidence: Math.round(c.score * 100) / 100,
      reason: c.reason,
      source: c.source,
    }));
}

/** Extract ranked codes from a single block of text. */
export function extractCodes(text: string): DetectedCode[] {
  const normalized = normalizeText(text);
  return dedupeAndRank(collect(normalized, 'body'));
}

/** Detect codes across subject + body; subject hits get a small boost. */
export function detectCodes(input: { subject?: string; body?: string }): DetectedCode[] {
  const subject = normalizeText(input.subject ?? '');
  const body = normalizeText(input.body ?? '');
  const subjectCandidates = collect(subject, 'subject').map((c) => ({
    ...c,
    score: clamp(c.score + 0.05, 0.05, 0.99),
  }));
  const bodyCandidates = collect(body || subject, 'body');
  const merged = [...subjectCandidates, ...bodyCandidates];
  // Slight boost when the same code appears in both subject and body.
  const counts = new Map<string, number>();
  for (const c of merged) counts.set(c.code, (counts.get(c.code) ?? 0) + 1);
  for (const c of merged) {
    if ((counts.get(c.code) ?? 0) > 1) c.score = clamp(c.score + 0.04, 0.05, 0.99);
  }
  return dedupeAndRank(merged);
}

/** Primary (highest-confidence) code or null. */
export function pickPrimary(codes: DetectedCode[]): DetectedCode | null {
  return codes.length > 0 ? codes[0] : null;
}

const VERIFY_HINT =
  /(verify|confirm|activat|validat|magic|auth|signin|sign-in|login|reset|invite|accept|unsubscribe|token=|code=|otp)/i;

/** Extract http(s) links, verification links first. */
export function extractLinks(text: string): string[] {
  if (!text) return [];
  // Scan the raw text (so href="..." attributes are seen) with entities decoded.
  const raw = text
    .replace(/&amp;/gi, '&')
    .replace(/&#x2f;/gi, '/')
    .replace(/&#47;/g, '/')
    .replace(/&#58;/g, ':');
  const found: string[] = [];
  URL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = URL_RE.exec(raw))) {
    const url = m[0].replace(/[.,;:!?)\]]+$/g, '');
    if (url.length < 10) continue;
    if (/\.(png|jpe?g|gif|webp|svg|ico)(\?|$)/i.test(url)) continue;
    if (!found.includes(url)) found.push(url);
    if (found.length >= 12) break;
  }
  return found
    .map((url, i) => ({ url, i, p: VERIFY_HINT.test(url) ? 1 : 0 }))
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.url);
}

/** True when a URL is a verification / magic link worth surfacing. */
export function isVerificationLink(url: string): boolean {
  return VERIFY_HINT.test(url);
}
