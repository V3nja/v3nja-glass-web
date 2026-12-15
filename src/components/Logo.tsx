import { useId } from 'react';

interface MarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/** Inline BILIONMAIL brand mark (envelope + lightning bolt on a glass tile). */
export function BrandMark({ size = 40, className, title }: MarkProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const p = `bl${id}`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={`${p}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset="0.52" stopColor="#5B3DF5" />
          <stop offset="1" stopColor="#FF3D9A" />
        </linearGradient>
        <radialGradient id={`${p}-glow`} cx="0.22" cy="0.12" r="0.85">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${p}-ember`} cx="0.86" cy="0.9" r="0.62">
          <stop offset="0" stopColor="#FFB224" stopOpacity="0.65" />
          <stop offset="1" stopColor="#FFB224" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${p}-env`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#F1ECFF" />
          <stop offset="1" stopColor="#DCD2FF" />
        </linearGradient>
        <linearGradient id={`${p}-flap`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B5CF6" />
          <stop offset="0.55" stopColor="#6C47FF" />
          <stop offset="1" stopColor="#4A2BD6" />
        </linearGradient>
        <linearGradient id={`${p}-bolt`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE95C" />
          <stop offset="0.55" stopColor="#FFB224" />
          <stop offset="1" stopColor="#FF6A00" />
        </linearGradient>
        <filter id={`${p}-shadow`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#1B0B4A" floodOpacity="0.42" />
        </filter>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${p}-bg)`} />
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${p}-glow)`} />
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${p}-ember)`} />
      <rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="108"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.24"
        strokeWidth="6"
      />
      <g transform="translate(256 256) scale(1.04) translate(-256 -258)">
        <g filter={`url(#${p}-shadow)`}>
          <rect x="134" y="158" width="244" height="196" rx="34" fill={`url(#${p}-env)`} />
        </g>
        <path
          d="M 144 188 Q 144 166 166 166 L 356 166 Q 378 166 378 188 L 378 188 L 276 250 Q 256 266 236 250 Z"
          fill={`url(#${p}-flap)`}
        />
        <path
          d="M 162 188 L 250 238"
          stroke="#ffffff"
          strokeOpacity="0.35"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
        <g transform="translate(256 262) scale(6.4) translate(-12 -12)">
          <path
            d="M13 2 L3 14 h7 l-1 8 L21 9 h-7 z"
            fill={`url(#${p}-bolt)`}
            stroke="#ffffff"
            strokeOpacity="0.85"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}

interface LockupProps {
  compact?: boolean;
}

/** Logo + wordmark used in the navbar / footer. */
export function LogoLockup({ compact = false }: LockupProps) {
  return (
    <span className={`logo-lockup${compact ? ' is-compact' : ''}`}>
      <BrandMark size={compact ? 34 : 40} className="logo-mark" />
      <span className="logo-word" aria-label="BILIONMAIL">
        <span className="logo-word-top">BILION</span>
        <span className="logo-word-bottom">MAIL</span>
      </span>
    </span>
  );
}
