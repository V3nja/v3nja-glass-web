import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Copy,
  Inbox,
  KeyRound,
  LoaderCircle,
  Paperclip,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { parseSender, hueFromString, initialsFrom, relativeTime, truncate } from '../lib/format';
import { previewCode } from '../lib/guerrillamail';
import { isUnread } from '../hooks/mailboxModel';
import type { MailSummary, Prefs } from '../lib/types';
import type { Phase } from '../hooks/useMailbox';

interface MessageListProps {
  phase: Phase;
  messages: MailSummary[];
  readIds: Set<number>;
  openId: number | null;
  loadingList: boolean;
  lastSync: number;
  prefs: Prefs;
  totalCount: number;
  unreadCount: number;
  onOpen: (id: number) => void;
  onDelete: (id: number) => void;
  onRefresh: () => void;
  onCopyCode: (code: string) => void;
  onCopyAddress: () => void;
}

type Filter = 'all' | 'unread' | 'codes';

function SenderAvatar({ name, email }: { name: string; email: string }) {
  const hue = hueFromString(email || name);
  const label = initialsFrom(email || name);
  const initial = (name || email || '?').trim().charAt(0).toUpperCase();
  return (
    <span
      className="avatar"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 85% 58%), hsl(${(hue + 55) % 360} 90% 46%))`,
      }}
      aria-hidden="true"
    >
      {label.length <= 2 && /^[A-Z0-9]+$/.test(label) && email ? initial : label}
    </span>
  );
}

export function MessageList({
  phase,
  messages,
  readIds,
  openId,
  loadingList,
  lastSync,
  prefs,
  totalCount,
  unreadCount,
  onOpen,
  onDelete,
  onRefresh,
  onCopyCode,
  onCopyAddress,
}: MessageListProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [now] = useState(() => Date.now());

  const decorated = useMemo(
    () =>
      messages.map((m) => ({
        message: m,
        code: previewCode(m),
        unread: isUnread(m, readIds),
      })),
    [messages, readIds],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return decorated.filter(({ message, code }) => {
      if (filter === 'unread' && !isUnread(message, readIds)) return false;
      if (filter === 'codes' && !code) return false;
      if (!q) return true;
      return (
        message.from.toLowerCase().includes(q) ||
        message.fromName.toLowerCase().includes(q) ||
        message.subject.toLowerCase().includes(q) ||
        message.excerpt.toLowerCase().includes(q) ||
        (code ? code.code.includes(q.replace(/\s+/g, '')) : false)
      );
    });
  }, [decorated, filter, query, readIds]);

  if (phase === 'idle' || phase === 'boot') {
    return (
      <section className="card card-list glass" id="messages" aria-label="Inbox messages">
        <ListHeader
          total={0}
          unread={0}
          loading={false}
          lastSync={0}
          prefs={prefs}
          onRefresh={onRefresh}
          disabled
        />
        <div className="empty empty-welcome">
          <span className="empty-orb" aria-hidden="true">
            <Inbox size={34} />
          </span>
          <h3>Your inbox is waiting</h3>
          <p>Create a temp address and every verification email lands right here — codes already pulled out.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCopyAddress}>
            <Copy size={15} /> Copy my address
          </button>
        </div>
      </section>
    );
  }

  if (messages.length === 0) {
    return (
      <section className="card card-list glass" id="messages" aria-label="Inbox messages">
        <ListHeader
          total={0}
          unread={0}
          loading={loadingList}
          lastSync={lastSync}
          prefs={prefs}
          onRefresh={onRefresh}
          disabled={phase !== 'ready'}
        />
        <div className="empty">
          <span className="radar" aria-hidden="true">
            <span className="radar-sweep" />
            <span className="radar-dot" />
          </span>
          <h3>Listening for mail…</h3>
          <p>
            Paste your BILIONMAIL address on any signup or login form. New mail appears here automatically
            {prefs.autoRefresh ? ` (every ${prefs.intervalSec}s)` : ''} — with the OTP already highlighted.
          </p>
          <div className="empty-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCopyAddress}>
              <Copy size={15} /> Copy address
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh} disabled={loadingList}>
              <RefreshCw size={15} className={loadingList ? 'spin' : ''} /> Check now
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card card-list glass" id="messages" aria-label="Inbox messages">
      <ListHeader
        total={totalCount}
        unread={unreadCount}
        loading={loadingList}
        lastSync={lastSync}
        prefs={prefs}
        onRefresh={onRefresh}
        disabled={phase !== 'ready'}
      />

      <div className="list-tools">
        <label className="search-box">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search sender, subject or code…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search messages"
          />
        </label>
        <div className="filter-tabs" role="tablist" aria-label="Filter messages">
          {(
            [
              ['all', 'All'],
              ['unread', 'Unread'],
              ['codes', 'Codes'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`filter-tab${filter === key ? ' is-active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty empty-small">
          <span className="empty-orb" aria-hidden="true">
            <Search size={26} />
          </span>
          <h3>No matches</h3>
          <p>
            {filter === 'unread'
              ? 'You are all caught up — no unread messages.'
              : filter === 'codes'
                ? 'No verification codes found in these messages yet.'
                : 'Nothing matches that search. Try a sender name or the code digits.'}
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="msg-list">
          {filtered.map(({ message, code, unread }) => {
            const sender = parseSender(message.from);
            const active = openId === message.id;
            return (
              <li
                key={message.id}
                className={`msg-item${unread ? ' is-unread' : ''}${active ? ' is-active' : ''}`}
              >
                <button
                  type="button"
                  className="msg-main"
                  onClick={() => onOpen(message.id)}
                  aria-label={`Open message from ${sender.name}: ${message.subject}`}
                  aria-current={active ? 'true' : undefined}
                >
                  <SenderAvatar name={message.fromName || sender.name} email={message.from || sender.email} />
                  <span className="msg-texts">
                    <span className="msg-top">
                      <span className="msg-from">
                        {truncate(message.fromName || sender.name || message.from, 28)}
                      </span>
                      <span className="msg-when">
                        {message.timestamp ? relativeTime(message.timestamp, now) : message.date || ''}
                      </span>
                    </span>
                    <span className="msg-subject">
                      {unread && <span className="unread-dot" aria-label="Unread" />}
                      {truncate(message.subject, 72)}
                    </span>
                    <span className="msg-excerpt">{truncate(message.excerpt, 110)}</span>
                    {code && (
                      <span className="msg-badges">
                        <span className="code-badge" onClick={(e) => { e.stopPropagation(); onCopyCode(code.code); }}>
                          <KeyRound size={13} /> {code.display}
                          <Copy size={12} />
                        </span>
                      </span>
                    )}
                  </span>
                  {message.hasAttachments && (
                    <span className="msg-clip" title="Has attachments">
                      <Paperclip size={15} />
                    </span>
                  )}
                </button>
                <div className="msg-side">
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm msg-del"
                    aria-label={`Delete message from ${sender.name}`}
                    title="Delete"
                    onClick={() => onDelete(message.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                  <ArrowUpRight size={16} className="msg-open-hint" aria-hidden="true" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface ListHeaderProps {
  total: number;
  unread: number;
  loading: boolean;
  lastSync: number;
  prefs: Prefs;
  onRefresh: () => void;
  disabled: boolean;
}

function ListHeader({ total, unread, loading, lastSync, prefs, onRefresh, disabled }: ListHeaderProps) {
  return (
    <div className="card-head card-head-list">
      <span className="card-kicker">
        <Inbox size={15} /> INBOX
        {total > 0 && (
          <span className="count-pill">
            {total}
            {unread > 0 && <em>· {unread} new</em>}
          </span>
        )}
      </span>
      <div className="list-head-actions">
        <span className="head-sync">
          {loading ? <LoaderCircle size={13} className="spin" /> : prefs.autoRefresh ? `auto ${prefs.intervalSec}s` : 'manual'}
        </span>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={onRefresh}
          disabled={disabled || loading}
          aria-label="Refresh inbox"
          title={lastSync ? 'Refresh inbox' : 'Check for mail'}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
        </button>
      </div>
    </div>
  );
}
