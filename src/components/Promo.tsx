import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronDown,
  Clock3,
  Globe,
  KeyRound,
  Link2,
  ListChecks,
  Lock,
  MousePointerClick,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';

const FEATURES = [
  {
    icon: KeyRound,
    tone: 'violet',
    title: 'Auto OTP capture',
    text: 'Verification codes are pulled out of every email the second it lands — highlighted in the message and saved to your Codes Vault.',
  },
  {
    icon: MousePointerClick,
    tone: 'pink',
    title: 'One-tap copy',
    text: 'Tap the big code — or the address itself — and it is on your clipboard. No selecting, no squinting, no typos.',
  },
  {
    icon: Timer,
    tone: 'amber',
    title: 'Lifetime keep-alive',
    text: 'Temp addresses normally die after an hour. BILIONMAIL quietly extends yours while the tab is open, so long signups never break.',
  },
  {
    icon: Radar,
    tone: 'cyan',
    title: 'Live inbox',
    text: 'Messages, codes and unread counts refresh themselves in real time. You just watch them appear.',
  },
  {
    icon: Link2,
    tone: 'violet',
    title: 'Magic-link fast lane',
    text: 'Verification buttons and links are lifted to the top of the message, so you can confirm an account in one tap.',
  },
  {
    icon: ShieldCheck,
    tone: 'pink',
    title: 'Sanitized HTML',
    text: 'Every email is scrubbed of scripts, trackers, forms and remote tricks before it is rendered. Open anything without fear.',
  },
  {
    icon: Sparkles,
    tone: 'amber',
    title: 'Custom usernames',
    text: 'Pick your own name before the @, save favourites, and switch back to any of them whenever you need an old message.',
  },
  {
    icon: BellRing,
    tone: 'cyan',
    title: 'Chime + notifications',
    text: 'Hear a soft ding the moment mail arrives, and get a desktop notification with the code already in the title.',
  },
  {
    icon: Lock,
    tone: 'violet',
    title: 'No BILIONMAIL account',
    text: 'No account or password is needed to use the client. Mail is delivered by a third-party provider, so use disposable inboxes only for low-risk messages.',
  },
];

const STEPS = [
  {
    n: '01',
    icon: Zap,
    title: 'Create your inbox',
    text: 'One tap spins up a real, working disposable address. Copy it straight onto any signup or login form.',
  },
  {
    n: '02',
    icon: RefreshCw,
    title: 'Watch mail land live',
    text: 'The inbox refreshes itself. The moment a verification email arrives, the OTP is already highlighted and copied to your vault.',
  },
  {
    n: '03',
    icon: KeyRound,
    title: 'Paste the code — done',
    text: 'Tap the code, paste it, you are in. Or use a magic link straight from the message. No email, no clutter, no spam later.',
  },
];

const FAQS = [
  {
    q: 'Is BILIONMAIL really free?',
    a: 'Yes — 100% free, no account, no password, no limits beyond what the underlying mail service allows. There is nothing to buy and nothing to install.',
  },
  {
    q: 'How do the verification codes get detected?',
    a: 'BILIONMAIL scans the subject and body of every email for one-time codes — 4 to 8 digit numbers, spaced codes like “482 913”, prefixed codes like “G-482913”, and alphanumeric codes like “AB12CD”. The strongest candidate is promoted to the top of the message and saved to your Codes Vault.',
  },
  {
    q: 'How long does an address last?',
    a: 'The mail provider keeps an unused address alive for about one hour. BILIONMAIL’s keep-alive automatically extends your address while the tab is open. When an inbox expires, hit “New inbox” to get a fresh one instantly.',
  },
  {
    q: 'Will the sites I sign up on accept this address?',
    a: 'Most sites, apps and games accept disposable addresses for verification. A few services block known temp-mail domains — if one does, tap “Rename” to claim a different username or try again later.',
  },
  {
    q: 'Can I choose my own email name?',
    a: 'Absolutely. Hit “Rename” and type any name you like before the @. Up to 32 characters: letters, numbers, dots, dashes and underscores. Favourites are remembered on this device.',
  },
  {
    q: 'Is this safe for private accounts?',
    a: 'Use it for signups, trials, verifications and anything you do not want tied to your real inbox. Treat disposable mail as public-ish: never use it for banking, passwords or anything you would not want a stranger to read.',
  },
];

const TICKER = [
  'INSTANT INBOX',
  'AUTO OTP',
  'ONE-TAP COPY',
  'MAGIC LINKS',
  'LIVE REFRESH',
  'CUSTOM ADDRESS',
  'NO SIGNUP',
  'NO SPAM',
  'NO ACCOUNT NEEDED',
];

const TONES = ['violet', 'pink', 'amber', 'cyan'] as const;

export function Promo() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      <section className="section" id="features" aria-labelledby="features-title">
        <div className="section-head">
          <span className="section-kicker">
            <Sparkles size={14} /> WHY BILIONMAIL
          </span>
          <h2 id="features-title" className="section-title">
            Everything Temp Mail does — <span className="grad-text">plus the good stuff.</span>
          </h2>
          <p className="section-sub">
            A disposable inbox is table stakes. BILIONMAIL turns it into a verification machine: codes found, links
            surfaced, inbox kept alive, all wrapped in glass.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, tone, title, text }, i) => (
            <article className={`card feature-card glass tone-${tone}`} key={title} style={{ '--i': i } as React.CSSProperties}>
              <span className="feature-icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" id="how" aria-labelledby="how-title">
        <div className="section-head">
          <span className="section-kicker">
            <ListChecks size={14} /> HOW IT WORKS
          </span>
          <h2 id="how-title" className="section-title">
            Inbox to logged in — <span className="grad-text">in three taps.</span>
          </h2>
        </div>
        <div className="steps">
          {STEPS.map(({ n, icon: Icon, title, text }, i) => (
            <article className={`card step-card glass tone-${TONES[i % TONES.length]}`} key={n}>
              <div className="step-top">
                <span className="step-num">{n}</span>
                <span className="step-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="compare-title">
        <div className="section-head">
          <span className="section-kicker">
            <Clock3 size={14} /> THE DIFFERENCE
          </span>
          <h2 id="compare-title" className="section-title">
            Why people are <span className="grad-text">switching.</span>
          </h2>
        </div>
        <div className="card compare-card glass">
          <div className="compare-row compare-head">
            <span>Feature</span>
            <span className="compare-us">BILIONMAIL</span>
            <span>Typical temp mail</span>
          </div>
          {[
            ['Verification code detection', 'Automatic — top of every email + vault', 'You hunt for it yourself'],
            ['Copying a code', 'One tap, big glowing button', 'Select the text manually'],
            ['Magic / verification links', 'Lifted to the top, one tap to open', 'Buried in the email HTML'],
            ['Inbox lifetime', 'Auto-extended while open', 'Expires in ~1 hour, silently'],
            ['Custom address name', 'Yes — pick, save and switch names', 'Random only'],
            ['Email HTML safety', 'Scripts & trackers stripped', 'Often raw HTML'],
            ['Design', 'Glass cards, neon gradients, live status', '1998 table layouts'],
          ].map(([feature, us, them]) => (
            <div className="compare-row" key={feature}>
              <span className="compare-feature">{feature}</span>
              <span className="compare-cell compare-yes">
                <Check size={15} /> {us}
              </span>
              <span className="compare-cell compare-no">{them}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="faq" aria-labelledby="faq-title">
        <div className="section-head">
          <span className="section-kicker">
            <Globe size={14} /> FAQ
          </span>
          <h2 id="faq-title" className="section-title">
            Questions, <span className="grad-text">answered.</span>
          </h2>
        </div>
        <div className="faq-list">
          {FAQS.map((item, i) => {
            const open = openFaq === i;
            return (
              <div className={`faq-item glass${open ? ' is-open' : ''}`} key={item.q}>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? null : i)}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={18} className={open ? 'flip' : ''} />
                </button>
                {open && <p className="faq-a">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="section cta-band" aria-labelledby="cta-final-title">
        <div className="card cta-final glass">
          <div className="cta-final-glow" aria-hidden="true" />
          <h2 id="cta-final-title">
            Ready for a cleaner inbox? <span className="grad-text">Go BILION.</span>
          </h2>
          <p>One tap. Any address. Codes captured, links surfaced, spam left behind.</p>
          <a href="#top" className="btn btn-primary btn-lg">
            <Zap size={18} strokeWidth={2.6} /> Get my temp inbox <ArrowRight size={18} />
          </a>
        </div>
      </section>
    </>
  );
}

export { TICKER };
