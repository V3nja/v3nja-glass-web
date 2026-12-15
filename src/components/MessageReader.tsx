import { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  Eye,
  FileDown,
  KeyRound,
  Link2,
  LoaderCircle,
  MailOpen,
  Paperclip,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { buildEml, downloadTextFile, safeFilename } from '../lib/download';
import {
  formatBytes,
  hueFromString,
  initialsFrom,
  parseSender,
  relativeTime,
  unixToMs,
} from '../lib/format';
import { highlightCodesInHtml, splitByCodes } from '../lib/highlight';
import { isVerificationLink } from '../lib/otp';
import { sanitizeEmailHtml } from '../lib/sanitize';
import type { MailDetail, MailSummary } from '../lib/types';
import { useCopyFeedback } from '../hooks/useCopyFeedback';

interface MessageReaderProps {
  summary: MailSummary | null;
  detail: MailDetail | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onDelete: () => void;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function SenderBlock({ name, email }: { name: string; email: string }) {
  const hue = hueFromString(email || name);
  const initials = initialsFrom(email || name);
  return (
    <span
      className="reader-avatar"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 85% 58%), hsl(${(hue + 55) % 360} 90% 46%))`,
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function MessageReader({
  summary,
  detail,
  loading,
  error,
  onClose,
  onDelete,
  onToast,
}: MessageReaderProps) {
  const { copiedKey, markCopied } = useCopyFeedback();
  const [showHtml, setShowHtml] = useState(true);
  const [showAllCodes, setShowAllCodes] = useState(false);

  // Reset view preferences whenever a different message loads.
  useEffect(() => {
    setShowHtml(true);
    setShowAllCodes(false);
  }, [detail?.id]);

  const sender = useMemo(() => parseSender(detail?.from || summary?.from || ''), [detail?.from, summary?.from]);
  const codes = detail?.codes ?? [];
  const primary = detail?.code ?? null;
  const links = detail?.links ?? [];
  const verifyLinks = links.filter(isVerificationLink);
  const otherLinks = links.filter((l) => !isVerificationLink(l));
  const timestamp = detail?.timestamp || summary?.timestamp || 0;
  const codesKey = codes.map((c) => c.code).join(',');

  const safeHtml = useMemo(() => {
    if (!detail || !detail.isHtml) return '';
    const clean = sanitizeEmailHtml(detail.body);
    const withMarks = codesKey ? highlightCodesInHtml(clean, codesKey.split(',')) : clean;
    // Final pass: the highlight step re-serialises, so sanitize once more.
    return DOMPurify.sanitize(withMarks, {
      ADD_ATTR: ['target', 'rel', 'referrerpolicy', 'loading', 'decoding', 'data-verify-link'],
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'meta', 'link', 'base', 'svg'],
    });
  }, [detail, codesKey]);

  const plainSegments = useMemo(() => {
    if (!detail) return [];
    return splitByCodes(detail.body || '', codesKey ? codesKey.split(',') : []);
  }, [detail, codesKey]);

  if (!summary && !detail && !loading) return null;

  const copy = async (value: string, key: string, label: string) => {
    const ok = await copyText(value);
    if (ok) {
      markCopied(key);
      onToast('success', label, value.length > 60 ? `${value.slice(0, 60)}…` : value);
    } else {
      onToast('error', 'Copy failed', 'Select the text and copy it manually.');
    }
  };

  const downloadEml = () => {
    if (!detail) return;
    const eml = buildEml({
      from: detail.from,
      to: detail.recipient ? `${detail.recipient}@bilionmail` : 'me@bilionmail',
      subject: detail.subject,
      date: detail.timestamp ? new Date(detail.timestamp).toISOString() : undefined,
      body: detail.body,
    });
    downloadTextFile(`${safeFilename(detail.subject)}.eml`, eml, 'message/rfc822');
    onToast('success', 'Saved as .eml', `${safeFilename(detail.subject)}.eml`);
  };

  return (
    <aside className="card card-reader glass" aria-label="Message reader">
      <div className="reader-top">
        <button type="button" className="btn btn-ghost btn-sm reader-back" onClick={onClose}>
          <ArrowLeft size={16} /> Inbox
        </button>
        <div className="reader-top-actions">
          {detail && (
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              title="Download .eml"
              aria-label="Download message as .eml"
              onClick={downloadEml}
            >
              <FileDown size={16} />
            </button>
          )}
          {summary && (
            <>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                title="Copy message as text"
                aria-label="Copy message as text"
                onClick={() => {
                  if (!detail) {
                    onToast('info', 'Still loading', 'Give the message a second to load.');
                    return;
                  }
                  const text = `From: ${detail.from}\nSubject: ${detail.subject}\n\n${detail.body}`;
                  void copy(text, 'all', 'Message copied');
                }}
              >
                <Copy size={16} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-sm icon-btn-danger"
                title="Delete message"
                aria-label="Delete message"
                onClick={onDelete}
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      {loading && (
        <div className="reader-state">
          <LoaderCircle size={26} className="spin" />
          <p>Opening message…</p>
        </div>
      )}

      {!loading && error && (
        <div className="reader-state reader-error">
          <span className="reader-state-icon">
            <TriangleAlert size={24} />
          </span>
          <h3>Couldn’t open this message</h3>
          <p>{error}</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <ArrowLeft size={15} /> Back to inbox
          </button>
        </div>
      )}

      {!loading && !error && !detail && summary && (
        <div className="reader-state">
          <MailOpen size={26} />
          <p>Preparing message…</p>
        </div>
      )}

      {!loading && detail && (
        <>
          <header className="reader-head">
            <SenderBlock name={detail.fromName || sender.name} email={detail.from || sender.email} />
            <div className="reader-from">
              <strong>{detail.fromName || sender.name || detail.from}</strong>
              <span className="mono">{detail.from || sender.email}</span>
            </div>
            <div className="reader-meta">
              <span>
                <Clock size={13} />
                {timestamp ? relativeTime(timestamp) : detail.date || 'now'}
              </span>
              {detail.size > 0 && <span>{formatBytes(detail.size)}</span>}
            </div>
          </header>

          <h2 className="reader-subject">{detail.subject}</h2>

          {primary && (
            <div className="otp-hero">
              <div className="otp-hero-glow" aria-hidden="true" />
              <span className="otp-hero-label">
                <Sparkles size={14} /> VERIFICATION CODE DETECTED
              </span>
              <button
                type="button"
                className="otp-hero-code"
                onClick={() => void copy(primary.code, 'primary', 'Code copied')}
                title="Tap to copy this code"
                aria-label={`Copy code ${primary.display}`}
              >
                <span className="otp-hero-digits" aria-hidden="true">
                  {primary.display.split('').map((ch, i) =>
                    ch === ' ' ? (
                      <span key={i} className="otp-gap">
                        &nbsp;
                      </span>
                    ) : (
                      <span key={i} className="otp-digit">
                        {ch}
                      </span>
                    ),
                  )}
                </span>
                <span className={`btn btn-primary otp-hero-btn${copiedKey === 'primary' ? ' is-copied' : ''}`}>
                  {copiedKey === 'primary' ? <Check size={17} strokeWidth={2.8} /> : <Copy size={16} />}
                  {copiedKey === 'primary' ? 'Copied!' : 'Copy code'}
                </span>
              </button>
              <div className="otp-hero-foot">
                <span className="mono">{primary.code}</span>
                <span className="otp-conf">
                  {Math.round(primary.confidence * 100)}% confident · {primary.source}
                </span>
                {codes.length > 1 && (
                  <button type="button" className="link-btn" onClick={() => setShowAllCodes((v) => !v)}>
                    {showAllCodes ? 'Hide' : `+${codes.length - 1} more`}
                    <ChevronDown size={14} className={showAllCodes ? 'flip' : ''} />
                  </button>
                )}
              </div>
              {(showAllCodes || codes.length > 1) && codes.length > 1 && (
                <div className={`otp-other${showAllCodes ? ' is-open' : ''}`}>
                  {codes.slice(1).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      className={`code-chip${copiedKey === `chip-${c.code}` ? ' is-copied' : ''}`}
                      onClick={() => void copy(c.code, `chip-${c.code}`, 'Code copied')}
                    >
                      <KeyRound size={13} />
                      <span className="mono">{c.display}</span>
                      {copiedKey === `chip-${c.code}` ? <Check size={13} /> : <Copy size={12} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {verifyLinks.length > 0 && (
            <div className="verify-links">
              <span className="verify-label">
                <Link2 size={14} /> VERIFICATION LINKS
              </span>
              {verifyLinks.slice(0, 4).map((url) => (
                <div className="verify-link" key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="verify-link-open">
                    <span className="verify-url">{url.replace(/^https?:\/\//, '').slice(0, 52)}</span>
                    <ArrowUpRight size={15} />
                  </a>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm"
                    title="Copy link"
                    aria-label="Copy verification link"
                    onClick={() => void copy(url, `link-${url}`, 'Link copied')}
                  >
                    {copiedKey === `link-${url}` ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </div>
              ))}
            </div>
          )}

          {detail.hasAttachments && (
            <div className="attachments">
              <span className="verify-label">
                <Paperclip size={14} /> ATTACHMENTS {detail.attachmentCount > 0 ? `(${detail.attachmentCount})` : ''}
              </span>
              {detail.attachments.length > 0 ? (
                detail.attachments.map((a) => (
                  <div className="attachment" key={a.id}>
                    <span className="attachment-name">{a.filename}</span>
                    <span className="attachment-meta">
                      {a.contentType} {a.size > 0 ? `· ${formatBytes(a.size)}` : ''}
                    </span>
                    {a.url && (
                      <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-ghost btn-xs">
                        Download <ArrowUpRight size={13} />
                      </a>
                    )}
                  </div>
                ))
              ) : (
                <p className="attachment-sorry">
                  This provider does not inline attachment contents through its API — the original sender’s app may show
                  them.
                </p>
              )}
            </div>
          )}

          <div className="reader-body-tools">
            <span className="verify-label">
              <MailOpen size={14} /> MESSAGE
            </span>
            {detail.isHtml && (
              <button type="button" className="link-btn" onClick={() => setShowHtml((v) => !v)}>
                <Code2 size={14} /> {showHtml ? 'View plain text' : 'View formatted'}
              </button>
            )}
          </div>

          {detail.isHtml && showHtml ? (
            <div className="reader-body html-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />
          ) : (
            <div className="reader-body plain-body">
              {plainSegments.map((seg, i) =>
                seg.match ? (
                  <button
                    key={i}
                    type="button"
                    className="otp-inline"
                    title="Tap to copy code"
                    onClick={() => void copy(seg.text.replace(/[\s\u00a0-]/g, ''), `inline-${i}`, 'Code copied')}
                  >
                    {seg.text}
                  </button>
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </div>
          )}

          {otherLinks.length > 0 && (
            <details className="more-links">
              <summary>
                <Eye size={14} /> {otherLinks.length} more {otherLinks.length === 1 ? 'link' : 'links'} in this email
              </summary>
              <ul>
                {otherLinks.map((url) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer">
                      {url.length > 70 ? `${url.slice(0, 70)}…` : url}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <footer className="reader-foot">
            <span className="reader-safe">
              <ShieldCheck size={14} /> HTML sanitized · scripts, trackers and forms stripped
            </span>
            <span className="reader-date">
              {detail.timestamp ? `Received ${new Date(unixToMs(detail.timestamp)).toLocaleString()}` : detail.date}
            </span>
          </footer>
        </>
      )}
    </aside>
  );
}
