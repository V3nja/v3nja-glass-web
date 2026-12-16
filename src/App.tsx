import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyRound, ShieldCheck, Smartphone, Sparkles, Zap } from 'lucide-react';
import { Background } from './components/Background';
import { CodesVault } from './components/CodesVault';
import { Footer } from './components/Footer';
import { InboxCard } from './components/InboxCard';
import { BrandMark } from './components/Logo';
import { Marquee } from './components/Marquee';
import { MessageList } from './components/MessageList';
import { MessageReader } from './components/MessageReader';
import { Nav } from './components/Nav';
import { PhoneNumbersCard } from './components/PhoneNumbersCard';
import { Promo, TICKER } from './components/Promo';
import { SettingsCard } from './components/SettingsCard';
import { Toasts } from './components/Toasts';
import { useMailbox } from './hooks/useMailbox';
import { useToasts } from './hooks/useToasts';
import { copyText } from './lib/clipboard';
import { friendlyError } from './lib/guerrillamail';
import { playTick, primeAudio } from './lib/sound';
import type { VaultCode } from './lib/types';

type NotifPerm = NotificationPermission | 'unsupported';

function readNotifPermission(): NotifPerm {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export function App() {
  const mailbox = useMailbox();
  const { toasts, push, dismiss } = useToasts();
  const [busyClaim, setBusyClaim] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotifPerm>(() => readNotifPermission());
  const rootRef = useRef<HTMLDivElement | null>(null);

  const toast = useCallback(
    (kind: 'success' | 'error' | 'info', title: string, message?: string) => {
      push({ kind, title, message });
    },
    [push],
  );

  // Prime WebAudio on the first interaction (mobile autoplay policies).
  useEffect(() => {
    const unlock = () => primeAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Scroll to top when a new inbox is created from anywhere on the page.
  const focusInbox = useCallback(() => {
    try {
      rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      /* ignore */
    }
  }, []);

  const handleCreate = useCallback(async () => {
    const s = await mailbox.createInbox();
    if (s) {
      toast('success', 'Inbox created', s.address);
      focusInbox();
    } else {
      toast('error', 'Could not create an inbox', 'Check your connection and try again.');
    }
  }, [focusInbox, mailbox, toast]);

  const handleNewInbox = useCallback(async () => {
    const s = await mailbox.newInbox();
    if (s) {
      toast('success', 'Fresh inbox ready', s.address);
      focusInbox();
    } else {
      toast('error', 'Could not create an inbox', 'Check your connection and try again.');
    }
  }, [focusInbox, mailbox, toast]);

  const handleClaim = useCallback(
    async (username: string): Promise<boolean> => {
      setBusyClaim(true);
      try {
        const s = await mailbox.claimUsername(username);
        if (s) {
          toast('success', 'Address claimed', s.address);
          return true;
        }
        toast('error', 'Could not claim that name', 'Try another username.');
        return false;
      } catch (error) {
        toast('error', 'Could not claim that name', friendlyError(error));
        return false;
      } finally {
        setBusyClaim(false);
      }
    },
    [mailbox, toast],
  );

  const handleRefresh = useCallback(async () => {
    try {
      await mailbox.refresh({ manual: true });
      toast('success', 'Inbox refreshed');
    } catch (error) {
      toast('error', 'Refresh failed', friendlyError(error));
    }
  }, [mailbox, toast]);

  const handleCopyAddress = useCallback(async () => {
    if (!mailbox.session) {
      await handleCreate();
      return;
    }
    const ok = await copyText(mailbox.session.address);
    if (ok) {
      playTick();
      toast('success', 'Address copied', mailbox.session.address);
    } else {
      toast('error', 'Copy failed', 'Long-press the address to copy it manually.');
    }
  }, [handleCreate, mailbox.session, toast]);

  const handleCopyCode = useCallback(
    async (code: string) => {
      const ok = await copyText(code);
      if (ok) {
        playTick();
        toast('success', 'Code copied', code);
      } else {
        toast('error', 'Copy failed', 'Select the code and copy it manually.');
      }
    },
    [toast],
  );

  const handleVaultCopy = useCallback(
    async (item: VaultCode) => {
      const ok = await copyText(item.code);
      if (ok) {
        playTick();
        toast('success', 'Code copied', item.display);
      } else {
        toast('error', 'Copy failed');
      }
    },
    [toast],
  );

  const handleDelete = useCallback(
    async (id: number) => {
      try {
        await mailbox.deleteMessage(id);
        toast('info', 'Message deleted');
      } catch (error) {
        toast('error', 'Could not delete message', friendlyError(error));
      }
    },
    [mailbox, toast],
  );

  const handleRequestNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        mailbox.updatePrefs({ notify: true });
        toast('success', 'Notifications on', 'You will be pinged when new mail lands.');
      } else if (result === 'denied') {
        toast('info', 'Notifications blocked', 'You can re-enable them in browser site settings.');
      }
    } catch {
      toast('error', 'Could not request notifications');
    }
  }, [mailbox, toast]);

  const openSummary = useMemo(
    () => mailbox.messages.find((m) => m.id === mailbox.openId) ?? null,
    [mailbox.messages, mailbox.openId],
  );

  const unreadCount = useMemo(
    () =>
      mailbox.messages.filter((m) => !mailbox.readIds.has(m.id) && !m.read).length,
    [mailbox.messages, mailbox.readIds],
  );

  const hasInbox = Boolean(mailbox.session);
  const readerVisible = mailbox.openId !== null && hasInbox;

  return (
    <div className="app">
      <Background />
      <Nav onNewInbox={() => void handleNewInbox()} creating={mailbox.phase === 'creating'} hasInbox={hasInbox} />

      <main id="top" className="page">
        {/* HERO */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="hero-kicker">
              <BrandMark size={22} />
              <span>TEMP EMAIL · AUTO CODE DETECTION · NO SIGNUP</span>
            </span>
            <h1 id="hero-title">
              Temp inbox. <span className="grad-text">Instant codes.</span>
            </h1>
            <p className="hero-sub">
              Get a disposable email inbox, watch new mail arrive, and copy detected codes in one tap. Email is live
              today; US SMS numbers are not available yet.
            </p>
            <div className="hero-cta">
              <a href="#inbox" className="btn btn-primary btn-lg">
                <Zap size={18} strokeWidth={2.6} /> {hasInbox ? 'Open my inbox' : 'Get my temp inbox'}
              </a>
              <a href="#features" className="btn btn-ghost btn-lg">
                <Sparkles size={18} /> See what’s inside
              </a>
            </div>
            <ul className="hero-badges">
              <li>
                <ShieldCheck size={15} /> No account required
              </li>
              <li>
                <KeyRound size={15} /> Email code detection
              </li>
              <li>
                <Smartphone size={15} /> US SMS coming soon
              </li>
            </ul>
          </div>

          <div className="hero-cards" aria-hidden="true">
            <div className="hero-card hero-card-a glass">
              <span className="hero-card-kicker">INBOX · LIVE</span>
              <span className="hero-card-line" />
              <div className="hero-card-otp">
                <span className="hero-card-otp-label">Verification code</span>
                <span className="hero-card-otp-digits">482 913</span>
              </div>
              <span className="hero-card-chip">Copied ✓</span>
            </div>
            <div className="hero-card hero-card-b glass">
              <span className="hero-card-kicker">NEW MAIL</span>
              <div className="hero-card-row">
                <span className="hero-card-avatar" />
                <div>
                  <span className="hero-card-line w60" />
                  <span className="hero-card-line w40" />
                </div>
              </div>
              <span className="hero-card-line w80" />
              <span className="hero-card-line w50" />
            </div>
            <div className="hero-card hero-card-c glass">
              <span className="hero-card-kicker">MAGIC LINK</span>
              <span className="hero-card-pill">Verify account →</span>
            </div>
          </div>
        </section>

        <div className="hero-marquee">
          <Marquee items={TICKER} />
        </div>

        {/* WORKSPACE */}
        <section className="workspace" aria-label="BILIONMAIL workspace">
          <div className="workspace-main" ref={rootRef}>
            <InboxCard
              phase={mailbox.phase}
              session={mailbox.session}
              prefs={mailbox.prefs}
              lastSync={mailbox.lastSync}
              expiresAt={mailbox.expiresAt}
              keepAliveAt={mailbox.keepAliveAt}
              loadingList={mailbox.loadingList}
              listError={mailbox.listError}
              inboxCount={mailbox.messages.length}
              unreadCount={unreadCount}
              savedNames={mailbox.savedNames}
              busyClaim={busyClaim}
              onCreate={() => void handleCreate()}
              onRefresh={() => void handleRefresh()}
              onNewInbox={() => void handleNewInbox()}
              onClaim={handleClaim}
              onToast={toast}
            />
            {readerVisible ? (
              <MessageReader
                summary={openSummary}
                detail={mailbox.detail}
                loading={mailbox.loadingDetail}
                error={mailbox.detailError}
                onClose={mailbox.closeMessage}
                onDelete={() => {
                  if (mailbox.openId != null) void handleDelete(mailbox.openId);
                }}
                onToast={toast}
              />
            ) : (
              <MessageList
                phase={mailbox.phase}
                messages={mailbox.messages}
                readIds={mailbox.readIds}
                openId={mailbox.openId}
                loadingList={mailbox.loadingList}
                lastSync={mailbox.lastSync}
                prefs={mailbox.prefs}
                totalCount={mailbox.messages.length}
                unreadCount={unreadCount}
                onOpen={(id) => void mailbox.openMessage(id)}
                onDelete={(id) => void handleDelete(id)}
                onRefresh={() => void handleRefresh()}
                onCopyCode={(code) => void handleCopyCode(code)}
                onCopyAddress={() => void handleCopyAddress()}
              />
            )}
          </div>

          <aside className="workspace-side" aria-label="Codes and settings">
            <CodesVault
              vault={mailbox.vault}
              hasInbox={hasInbox}
              onCopy={(item) => void handleVaultCopy(item)}
              onRemove={mailbox.removeVaultCode}
              onClear={() => {
                mailbox.clearVaultCodes();
                toast('info', 'Codes vault cleared');
              }}
            />
            <SettingsCard
              prefs={mailbox.prefs}
              onChange={mailbox.updatePrefs}
              onRequestNotifications={() => void handleRequestNotifications()}
              notificationPermission={notifPerm}
            />
            <PhoneNumbersCard />
          </aside>
        </section>

        <Promo />
      </main>

      <Footer />
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
