import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  HeartPulse,
  Inbox,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Timer,
  WifiOff,
  Zap,
} from 'lucide-react';
import { copyText } from '../lib/clipboard';
import { formatCountdown, formatDuration, relativeTime, splitAddress } from '../lib/format';
import { playTick } from '../lib/sound';
import type { MailboxSession, Prefs } from '../lib/types';
import type { Phase } from '../hooks/useMailbox';
import { QRPanel } from './QRPanel';
import { UsernamePanel } from './UsernamePanel';

interface InboxCardProps {
  phase: Phase;
  session: MailboxSession | null;
  prefs: Prefs;
  lastSync: number;
  expiresAt: number;
  keepAliveAt: number;
  loadingList: boolean;
  listError: string | null;
  inboxCount: number;
  unreadCount: number;
  savedNames: string[];
  busyClaim: boolean;
  onCreate: () => void;
  onRefresh: () => void;
  onNewInbox: () => void;
  onClaim: (username: string) => Promise<boolean>;
  onToast: (kind: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const INITIAL_SKELETON = (
  <div className="skel-address" aria-hidden="true">
    <span className="skel skel-line skel-w70" />
    <span className="skel skel-line skel-w50" />
  </div>
);

export function InboxCard({
  phase,
  session,
  prefs,
  lastSync,
  expiresAt,
  keepAliveAt,
  loadingList,
  listError,
  inboxCount,
  unreadCount,
  savedNames,
  busyClaim,
  onCreate,
  onRefresh,
  onNewInbox,
  onClaim,
  onToast,
}: InboxCardProps) {
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  // Close transient panels when the address changes.
  useEffect(() => {
    setQrOpen(false);
    setClaimOpen(false);
  }, [session?.address]);

  const parts = useMemo(() => (session ? splitAddress(session.address) : { user: '', domain: '' }), [session]);
  const remainingSec = expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0;
  const expiryTone = remainingSec > 20 * 60 ? 'ok' : remainingSec > 5 * 60 ? 'warn' : 'danger';
  const sinceSync = lastSync ? relativeTime(lastSync, now) : '';

  const handleCopy = async () => {
    if (!session) return;
    const ok = await copyText(session.address);
    if (!ok) {
      onToast('error', 'Copy failed', 'Long-press the address to copy it manually.');
      return;
    }
    playTick();
    setCopied(true);
    onToast('success', 'Address copied', session.address);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  if (phase === 'boot') {
    return (
      <section className="card card-inbox glass" aria-label="Your temp inbox">
        <div className="card-head">
          <span className="card-kicker">
            <Inbox size={15} /> YOUR TEMP INBOX
          </span>
        </div>
        {INITIAL_SKELETON}
        <div className="skel-actions">
          <span className="skel skel-pill" />
          <span className="skel skel-pill" />
          <span className="skel skel-pill" />
        </div>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="card card-inbox card-cta glass" id="inbox" aria-label="Create a temp inbox">
        <div className="cta-glow" aria-hidden="true" />
        <span className="cta-kicker">
          <Sparkles size={15} /> FREE · NO SIGNUP · NO PASSWORD
        </span>
        <h1 className="cta-title">
          Temp inbox.
          <br />
          <span className="grad-text">Instant codes.</span>
        </h1>
        <p className="cta-sub">
          Generate a disposable address in one tap. When a site emails you a verification code, BILIONMAIL catches it
          and puts it one tap away.
        </p>
        <div className="cta-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onCreate} disabled={phase === 'creating'}>
            {phase === 'creating' ? (
              <>
                <span className="spinner" aria-hidden="true" /> Creating inbox…
              </>
            ) : (
              <>
                <Zap size={18} strokeWidth={2.6} /> Create my temp inbox <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
        <ul className="cta-points">
          <li>
            <Check size={15} /> Auto OTP capture
          </li>
          <li>
            <Check size={15} /> One-tap copy
          </li>
          <li>
            <Check size={15} /> No app install
          </li>
        </ul>
      </section>
    );
  }

  const expired = phase === 'expired';

  return (
    <section className="card card-inbox glass" id="inbox" aria-label="Your temp inbox">
      <div className="card-head">
        <span className="card-kicker">
          <Inbox size={15} /> YOUR TEMP INBOX
        </span>
        <span className={`status-pill${expired ? ' is-danger' : listError ? ' is-warn' : ' is-live'}`}>
          {expired || listError ? <WifiOff size={13} /> : <span className="pulse-dot" aria-hidden="true" />}
          {expired ? 'Expired' : listError ? 'Reconnecting' : 'Live'}
        </span>
      </div>

      {phase === 'creating' && (
        <div className="creating-overlay" role="status">
          <span className="spinner spinner-lg" aria-hidden="true" />
          <span>Spinning up a fresh inbox…</span>
        </div>
      )}

      <div className="addr-block" onClick={() => void handleCopy()}>
        <span className="addr-user">{parts.user}</span>
        <span className="addr-at">@</span>
        <span className="addr-domain">{parts.domain}</span>
        <span className="addr-copied-hint" aria-hidden="true">
          Tap to copy
        </span>
      </div>

      <div className="addr-actions">
        <button type="button" className={`btn btn-primary addr-copy${copied ? ' is-copied' : ''}`} onClick={() => void handleCopy()}>
          {copied ? <Check size={18} strokeWidth={2.8} /> : <Copy size={17} />}
          {copied ? 'Copied!' : 'Copy address'}
        </button>
        <button
          type="button"
          className={`btn btn-ghost addr-icon${qrOpen ? ' is-active' : ''}`}
          aria-label="Show QR code"
          aria-pressed={qrOpen}
          onClick={() => {
            setQrOpen((v) => !v);
            setClaimOpen(false);
          }}
        >
          <QrCode size={18} />
        </button>
        <button
          type="button"
          className={`btn btn-ghost addr-rename${claimOpen ? ' is-active' : ''}`}
          aria-pressed={claimOpen}
          onClick={() => {
            setClaimOpen((v) => !v);
            setQrOpen(false);
          }}
        >
          <SquarePen size={16} /> Rename
        </button>
        <button type="button" className="btn btn-ghost addr-new" onClick={onNewInbox} disabled={phase === 'creating'}>
          <RefreshCw size={16} className={phase === 'creating' ? 'spin' : ''} /> New
        </button>
      </div>

      {qrOpen && <QRPanel address={session.address} open={qrOpen} onClose={() => setQrOpen(false)} />}
      {claimOpen && (
        <UsernamePanel
          address={session.address}
          savedNames={savedNames}
          busy={busyClaim || phase === 'creating'}
          onClaim={onClaim}
          onClose={() => setClaimOpen(false)}
        />
      )}

      <div className="meta-row">
        <span className="meta-chip" title="Messages are picked up automatically">
          <span className={`sync-dot${loadingList ? ' is-spinning' : ''}`} aria-hidden="true" />
          {prefs.autoRefresh ? `Auto-sync ${prefs.intervalSec}s` : 'Auto-sync paused'}
        </span>
        <button
          type="button"
          className="meta-chip meta-btn"
          onClick={onRefresh}
          disabled={loadingList || expired}
          title="Refresh inbox now"
        >
          <RefreshCw size={13} className={loadingList ? 'spin' : ''} />
          {lastSync ? `Synced ${sinceSync}` : 'Syncing…'}
        </button>
        <span className={`meta-chip meta-expiry tone-${expiryTone}`} title="Guerrilla Mail keeps an idle address for about 1 hour; BILIONMAIL auto-extends it while this tab is open.">
          <Timer size={13} />
          {remainingSec > 0 ? formatCountdown(remainingSec) : 'expired'}
        </span>
        {prefs.keepAlive && keepAliveAt > 0 && (
          <span className="meta-chip meta-keep" title="Keep-alive extends your address automatically">
            <HeartPulse size={13} /> Extended
          </span>
        )}
      </div>

      {listError && (
        <div className="alert alert-warn" role="alert">
          <ShieldCheck size={16} />
          <div className="alert-body">
            <strong>{expired ? 'Address expired' : 'Connection trouble'}</strong>
            <span>{listError}</span>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={expired ? onNewInbox : onRefresh}>
            {expired ? 'Fresh inbox' : 'Retry'}
          </button>
        </div>
      )}

      <div className="inbox-stats">
        <div className="stat">
          <strong>{inboxCount}</strong>
          <span>{inboxCount === 1 ? 'message' : 'messages'}</span>
        </div>
        <div className="stat">
          <strong>{unreadCount}</strong>
          <span>unread</span>
        </div>
        <div className="stat">
          <strong>{prefs.keepAlive ? formatDuration(Math.max(0, remainingSec)) : '—'}</strong>
          <span>time left</span>
        </div>
      </div>
    </section>
  );
}
