import { ExternalLink, Heart, ShieldCheck, Smartphone } from 'lucide-react';
import { LogoLockup } from './Logo';

const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <LogoLockup />
          <p>
            Instant disposable email that catches your verification codes and puts them one tap away. Free, private,
            zero signup.
          </p>
          <span className="footer-badge">
            <Heart size={13} /> A BIL!ON VIBEZ product
          </span>
          <a className="footer-bigboy" href="https://v3njamusic.web.app/artist" target="_blank" rel="noopener noreferrer">
            <img src="/bigboy-logo.png" alt="BIGBOY WRLD logo" />
            <span><strong>Powered by BIGBOY WRLD</strong><small>Developed by V3NJA · Official creator profile</small></span>
            <ExternalLink size={14} />
          </a>
          <nav className="creator-socials" aria-label="V3NJA official social and music links">
            <a href="https://instagram.com/v3nja2.0" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href="https://tiktok.com/@v3nja2.0" target="_blank" rel="noopener noreferrer">TikTok</a>
            <a href="https://www.youtube.com/@v3nja2.0" target="_blank" rel="noopener noreferrer">YouTube</a>
            <a href="https://www.youtube.com/@V3njaVEVO" target="_blank" rel="noopener noreferrer">VEVO</a>
            <a href="https://open.spotify.com/artist/6zgDU5JdcA45fG9cbUlE81" target="_blank" rel="noopener noreferrer">Spotify</a>
            <a href="https://music.apple.com/us/artist/v3nja/1710031719" target="_blank" rel="noopener noreferrer">Apple Music</a>
            <a href="https://audiomack.com/v3nja_skotny" target="_blank" rel="noopener noreferrer">Audiomack</a>
            <a href="https://soundcloud.com/v3nja-music" target="_blank" rel="noopener noreferrer">SoundCloud</a>
            <a href="https://x.com/V3nja_Skotny" target="_blank" rel="noopener noreferrer">X</a>
            <a href="https://www.facebook.com/profile.php?id=100084396202188" target="_blank" rel="noopener noreferrer">Facebook</a>
          </nav>
        </div>

        <div className="footer-col">
          <h4>Product</h4>
          <a href="#inbox">Temp inbox</a>
          <a href="#codes">Codes vault</a>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="/chat">BILION CHAT</a>
          <a href="#faq">FAQ</a>
        </div>

        <div className="footer-col">
          <h4>Built for</h4>
          <span>
            <Smartphone size={13} /> Android &amp; iOS signups
          </span>
          <span>
            <ShieldCheck size={13} /> Trials &amp; verifications
          </span>
          <span>Newsletter signups</span>
          <span>App testing &amp; QA</span>
        </div>

        <div className="footer-col">
          <h4>Good to know</h4>
          <p className="footer-note">
            Mail is delivered by the public <strong>Guerrilla Mail</strong> network. BILIONMAIL is an independent,
            lightweight client and is not affiliated with Guerrilla Mail. The provider handles delivery; avoid using disposable mail for sensitive or long-term accounts.
          </p>
          <a href="https://www.guerrillamail.com/" target="_blank" rel="noopener noreferrer" className="footer-ext">
            guerrillamail.com <ExternalLink size={13} />
          </a>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {YEAR} BILIONMAIL · BIL!ON VIBEZ</span>
        <span>Made for the WRLD · No BILIONMAIL account or ad analytics</span>
      </div>
    </footer>
  );
}
