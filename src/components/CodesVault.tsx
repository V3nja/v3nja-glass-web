import { Check, Copy, KeyRound, ListChecks, Trash2, X } from 'lucide-react';
import { relativeTime, truncate } from '../lib/format';
import { isVerificationLink } from '../lib/otp';
import type { VaultCode } from '../lib/types';
import { useCopyFeedback } from '../hooks/useCopyFeedback';

interface CodesVaultProps {
  vault: VaultCode[];
  hasInbox: boolean;
  onCopy: (code: VaultCode) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function CodesVault({ vault, hasInbox, onCopy, onRemove, onClear }: CodesVaultProps) {
  const { copiedKey, markCopied } = useCopyFeedback();

  return (
    <section className="card card-vault glass" id="codes" aria-label="Detected verification codes">
      <div className="card-head">
        <span className="card-kicker">
          <KeyRound size={15} /> CODES VAULT
          {vault.length > 0 && <span className="count-pill">{vault.length}</span>}
        </span>
        {vault.length > 0 && (
          <button type="button" className="link-btn link-danger" onClick={onClear}>
            <Trash2 size={13} /> Clear
          </button>
        )}
      </div>

      {vault.length === 0 ? (
        <div className="vault-empty">
          <span className="vault-empty-icon" aria-hidden="true">
            <ListChecks size={24} />
          </span>
          <p>
            {hasInbox
              ? 'Codes found in your emails are saved here automatically. Copy one in a tap — even after the message is gone.'
              : 'Every OTP that lands in your temp inbox is captured here, ready to copy.'}
          </p>
        </div>
      ) : (
        <ul className="vault-list">
          {vault.slice(0, 8).map((item) => {
            const copied = copiedKey === item.id;
            return (
              <li key={item.id} className="vault-item">
                <button
                  type="button"
                  className={`vault-code${copied ? ' is-copied' : ''}`}
                  title="Copy code"
                  aria-label={`Copy code ${item.display}`}
                  onClick={() => {
                    onCopy(item);
                    markCopied(item.id);
                  }}
                >
                  <span className="mono vault-digits">{item.display}</span>
                  {copied ? <Check size={15} strokeWidth={2.8} /> : <Copy size={14} />}
                </button>
                <div className="vault-info">
                  <span className="vault-subject">{truncate(item.subject, 42)}</span>
                  <span className="vault-meta">
                    {truncate(item.from.replace(/^.*</, '').replace(/>$/, ''), 26)} ·{' '}
                    {item.at ? relativeTime(item.at) : 'recent'}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm vault-remove"
                  aria-label="Remove code from vault"
                  title="Remove"
                  onClick={() => onRemove(item.id)}
                >
                  <X size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {vault.length > 8 && (
        <p className="vault-more">
          Showing the 8 newest of {vault.length} saved codes. Older codes stay saved on this device.
        </p>
      )}
    </section>
  );
}

export { isVerificationLink };
