import { useId } from 'react';

export function BrandMark({ large = false, className = '' }: { large?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const gradient = `orbit-mark-${id}`;
  return (
    <span className={`brand-mark ${large ? 'brand-mark-large' : ''} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none">
        <defs>
          <linearGradient id={gradient} x1="10" y1="7" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ff7956" />
            <stop offset=".52" stopColor="#ffb86b" />
            <stop offset="1" stopColor="#927cff" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="20" fill="#191b2c" />
        <rect x="1" y="1" width="62" height="62" rx="19" stroke="#ffffff" strokeOpacity=".12" strokeWidth="2" />
        <path d="M49 18a22 22 0 1 0 3 25" stroke={`url(#${gradient})`} strokeWidth="7" strokeLinecap="round" />
        <path d="M43 23c1.1 4.5 3.5 6.9 8 8-4.5 1.1-6.9 3.5-8 8-1.1-4.5-3.5-6.9-8-8 4.5-1.1 6.9-3.5 8-8Z" fill="#fff9f0" />
        <circle cx="50" cy="17" r="4" fill="#68d8df" stroke="#191b2c" strokeWidth="2" />
      </svg>
    </span>
  );
}
