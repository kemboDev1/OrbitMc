import { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';
import { prefs } from '../lib/prefs';
import { useI18n } from '../i18n';

const NEW_YEAR_2027_MS = Date.parse('2027-01-01T00:00:00');

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  wobble: number;
}

export function WinterSnowCanvas() {
  const pref = prefs.use();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!pref.winterMode || pref.calm) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = Math.min(48, Math.max(20, Math.floor(w / 32)));
    const flakes: Flake[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.4,
      vy: 0.35 + Math.random() * 0.9,
      vx: (Math.random() - 0.5) * 0.35,
      alpha: 0.25 + Math.random() * 0.45,
      wobble: Math.random() * Math.PI * 2,
    }));

    let raf = 0;
    const isLight = () => document.documentElement.dataset.theme === 'light';
    const render = () => {
      if (document.hidden) {
        raf = window.requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      const rgb = isLight() ? '120,145,205' : '232,242,255';
      for (const f of flakes) {
        f.wobble += 0.012;
        f.x += f.vx + Math.sin(f.wobble) * 0.22;
        f.y += f.vy;
        if (f.y > h + 6) {
          f.y = -6;
          f.x = Math.random() * w;
        }
        if (f.x > w + 6) f.x = -6;
        if (f.x < -6) f.x = w + 6;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb},${f.alpha})`;
        ctx.fill();
      }
      raf = window.requestAnimationFrame(render);
    };
    raf = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [pref.winterMode, pref.calm]);

  if (!pref.winterMode || pref.calm) return null;
  return <canvas ref={canvasRef} className="winter-snow-canvas" aria-hidden="true" />;
}

export function NewYear2027Widget({ compact = false }: { compact?: boolean }) {
  const pref = prefs.use();
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!pref.winterMode) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pref.winterMode]);

  if (!pref.winterMode) return null;

  const diff = Math.max(0, NEW_YEAR_2027_MS - now);
  const arrived = diff === 0;
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);

  return (
    <div className={`winter-countdown-card ${compact ? 'is-compact' : ''}`} role="status" aria-live="off">
      <span className="winter-countdown-icon" aria-hidden="true"><Snowflake size={14} /></span>
      <div className="winter-countdown-copy">
        <b>{arrived ? t('happyNewYear2027') : t('newYear2027Title')}</b>
        {!arrived && (
          <small>
            {days}d · {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </small>
        )}
      </div>
      <button
        type="button"
        className="winter-countdown-toggle"
        title={t('winterHide')}
        aria-label={t('winterHide')}
        onClick={() => prefs.set({ winterMode: false })}
      >
        ×
      </button>
    </div>
  );
}
