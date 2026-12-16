import { useEffect, useState } from 'react';
import { Menu, Plus, X } from 'lucide-react';
import { LogoLockup } from './Logo';

interface NavProps {
  onNewInbox: () => void;
  creating: boolean;
  hasInbox: boolean;
}

const LINKS = [
  { href: '#inbox', label: 'Inbox' },
  { href: '#codes', label: 'Codes' },
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '/chat', label: 'BILION CHAT' },
  { href: '#faq', label: 'FAQ' },
];

export function Nav({ onNewInbox, creating, hasInbox }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
      <div className="nav-inner">
        <a href="#top" className="nav-brand" aria-label="BILIONMAIL home" onClick={() => setOpen(false)}>
          <LogoLockup compact />
        </a>

        <nav className="nav-links" aria-label="Primary">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="nav-link">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm nav-cta"
            onClick={() => {
              setOpen(false);
              onNewInbox();
            }}
            disabled={creating}
          >
            {creating ? <span className="spinner" aria-hidden="true" /> : <Plus size={16} strokeWidth={2.6} />}
            <span>{hasInbox ? 'New inbox' : 'Get inbox'}</span>
          </button>
          <button
            type="button"
            className="icon-btn nav-burger"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="nav-mobile glass-card">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="nav-mobile-link" onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
