import { useEffect, useMemo, useState } from 'react';
import { AtSign, Check, Lock, Shuffle, Sparkles, X } from 'lucide-react';
import {
  isValidUsername,
  sanitizeUsernameInput,
  splitAddress,
  truncate,
} from '../lib/format';

interface UsernamePanelProps {
  address: string;
  savedNames: string[];
  busy: boolean;
  onClaim: (username: string) => Promise<boolean>;
  onClose: () => void;
}

const SUFFIXES = ['77', '007', '254', '265', '420', 'vibes', 'x', 'zm', 'mw', 'pro'];

export function UsernamePanel({ address, savedNames, busy, onClaim, onClose }: UsernamePanelProps) {
  const { domain } = splitAddress(address);
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setValue('');
    setTouched(false);
  }, [address]);

  const clean = sanitizeUsernameInput(value);
  const valid = isValidUsername(clean);
  const error = touched && clean.length > 0 && !valid ? 'Use letters, numbers, dots, dashes or underscores (2–32 chars).' : '';
  const suggestions = useMemo(() => {
    const rnd = Math.random().toString(36).slice(2, 6);
    const base = ['bilion', 'temp', 'ghost', 'flash', 'vibe'][Math.floor(Math.random() * 5)];
    const list: string[] = [];
    list.push(`${base}${SUFFIXES[Math.floor(Math.random() * SUFFIXES.length)]}`);
    list.push(`${base}.${rnd}`);
    list.push(`the${base}${Math.floor(10 + Math.random() * 89)}`);
    return [...new Set(list)].slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const submit = async () => {
    setTouched(true);
    if (!valid || working || busy) return;
    setWorking(true);
    try {
      const ok = await onClaim(clean.toLowerCase());
      if (ok) onClose();
    } finally {
      setWorking(false);
    }
  };

  const disabled = working || busy;

  return (
    <div className="username-panel">
      <div className="panel-head">
        <span className="panel-title">
          <AtSign size={16} /> Claim a custom address
        </span>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Close" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <p className="panel-sub">
        Pick the name people see before <span className="mono">@{domain || '…'}</span>. You can change it anytime —
        messages sent to the old name stay reachable by switching back.
      </p>

      <div className="claim-row">
        <div className={`claim-input${error ? ' has-error' : ''}`}>
          <input
            type="text"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="yourname"
            value={value}
            maxLength={32}
            aria-label="Custom username"
            aria-invalid={Boolean(error)}
            onChange={(e) => setValue(sanitizeUsernameInput(e.target.value))}
            onBlur={() => setTouched(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit();
            }}
          />
          <span className="claim-domain mono">@{domain || 'domain'}</span>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void submit()} disabled={!valid || disabled}>
          {disabled ? <span className="spinner" aria-hidden="true" /> : <Check size={16} />} Claim
        </button>
      </div>
      {error && <p className="claim-error">{error}</p>}

      <div className="chips-row">
        <span className="chips-label">
          <Sparkles size={13} /> Ideas
        </span>
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className="chip"
            onClick={() => {
              setValue(s);
              setTouched(true);
            }}
          >
            {s}
          </button>
        ))}
        <button
          type="button"
          className="chip chip-accent"
          onClick={() => {
            setValue(suggestions[Math.floor(Math.random() * suggestions.length)]);
            setTouched(true);
          }}
        >
          <Shuffle size={13} /> Shuffle
        </button>
      </div>

      {savedNames.length > 0 && (
        <div className="chips-row">
          <span className="chips-label">
            <Lock size={13} /> Yours
          </span>
          {savedNames.slice(0, 6).map((n) => (
            <button
              key={n}
              type="button"
              className="chip chip-user"
              title={`Switch to ${n}@${domain}`}
              onClick={() => {
                setValue(n);
                setTouched(true);
              }}
            >
              {truncate(n, 18)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
