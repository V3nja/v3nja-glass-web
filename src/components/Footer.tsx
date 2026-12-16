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
          <a className="footer-bigboy" href="https://v3njamusic.web.app/" target="_blank" rel="noopener noreferrer">
            <img src="/bigboy-logo.png" alt="BIGBOY WRLD logo" />
            <span><strong>Powered by BIGBOY WRLD</strong><small>Developed by V3NJA · Creator links &amp; socials</small></span>
            <ExternalLink size={14} />
          </a>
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
