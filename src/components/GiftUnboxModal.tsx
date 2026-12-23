import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Award, Gift, Palette, Sparkles, X } from 'lucide-react';
import type { GiftRecord, Listing } from '../data/types';
import { useI18n } from '../i18n';
import { buildGradientCss } from '../lib/gradient';
import { VectorBadge } from './VectorAssets';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  life: number;
  shape: 'rect' | 'circle' | 'star';
}

const CONFETTI_COLORS = ['#ff5b2e', '#fbbf24', '#8b5cf6', '#38bdf8', '#10b981', '#f472b6', '#ffffff'];

export function GiftUnboxModal({
  open,
  onClose,
  gift,
  listing,
  onEquip,
  hideSender = false,
}: {
  open: boolean;
  onClose: () => void;
  gift: GiftRecord | null;
  listing?: Listing | null;
  onEquip?: (listing: Listing) => void;
  hideSender?: boolean;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<'wrapped' | 'opening' | 'opened'>('wrapped');

  useEffect(() => {
    if (open) setStage('wrapped');
  }, [open, gift?.listingId, gift?.at]);

  useEffect(() => {
    if (!open || stage === 'wrapped') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    const particles: Particle[] = [];
    const burst = (count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 3 + Math.random() * 8.5;
        particles.push({
          x: w / 2,
          y: h * 0.48,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: 4 + Math.random() * 6,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.25,
          life: 1,
          shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'star' : 'rect',
        });
      }
    };

    burst(85);
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.985;
        p.rotation += p.vr;
        p.life -= 0.012;
        if (p.life <= 0 || p.y > h + 20) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            const a = (s * Math.PI * 2) / 5 - Math.PI / 2;
            const b = a + Math.PI / 5;
            ctx.lineTo(Math.cos(a) * p.size * 0.65, Math.sin(a) * p.size * 0.65);
            ctx.lineTo(Math.cos(b) * p.size * 0.28, Math.sin(b) * p.size * 0.28);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
        }
        ctx.restore();
      }
      if (particles.length > 0) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, stage]);

  if (!open || !gift) return null;

  const title = gift.listingName ?? listing?.name ?? t('giftsShowcase');
  const senderLabel = hideSender
    ? t('giftSenderHidden')
    : gift.fromUsername
      ? `@${gift.fromUsername}`
      : gift.fromName ?? t('giftSenderHidden');

  const handleOpen = () => {
    if (stage !== 'wrapped') return;
    setStage('opening');
    window.setTimeout(() => setStage('opened'), 480);
  };

  return (
    <div className="gift-unbox-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <canvas ref={canvasRef} className="gift-unbox-canvas" aria-hidden="true" />
      <div className={`gift-unbox-card stage-${stage}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gift-unbox-close" onClick={onClose} aria-label={t('closeLabel')}>
          <X size={18} />
        </button>

        <div className="gift-unbox-stage">
          {stage !== 'opened' ? (
            <button type="button" className={`gift-box-btn ${stage === 'opening' ? 'is-shaking' : ''}`} onClick={handleOpen} aria-label={t('giftOpenAction')}>
              <span className="gift-box-lid">
                <span className="gift-bow-left" />
                <span className="gift-bow-right" />
                <span className="gift-ribbon-top" />
              </span>
              <span className="gift-box-body">
                <span className="gift-ribbon-v" />
                <span className="gift-ribbon-h" />
                <Gift size={32} strokeWidth={1.8} />
              </span>
            </button>
          ) : (
            <div className="gift-revealed-art">
              <span className="gift-reveal-glow" aria-hidden="true" />
              {listing?.kind === 'badge' ? (
                <span className="shop-badge-preview is-large" style={{ '--badge-bg': listing.badge?.background, '--badge-fg': listing.badge?.foreground, '--badge-border': listing.badge?.border } as CSSProperties}>
                  <Award size={18} />
                  {listing.badge?.label ?? title}
                </span>
              ) : listing?.kind === 'frame' ? (
                <div className="frame-preview-clean">
                  <span className="frame-halo-ring avatar-frame-spin" style={{ '--frame-grad': buildGradientCss(listing.frame), '--frame-a': listing.frame?.colors[0], '--frame-b': listing.frame?.colors[1] ?? listing.frame?.colors[0] } as CSSProperties} />
                  <span className="frame-face-clean"><Sparkles size={22} /></span>
                </div>
              ) : listing?.kind === 'theme' ? (
                <span className="gift-theme-swatch" style={{ '--preview-bg': listing.theme?.bg, '--preview-panel': listing.theme?.panel, '--preview-accent': listing.theme?.accent } as CSSProperties}>
                  <Palette size={28} />
                </span>
              ) : listing?.stickers?.[0] ? (
                <VectorBadge id={listing.stickers[0]} size="lg" />
              ) : (
                <span className="gift-generic-orb"><Gift size={34} /></span>
              )}
            </div>
          )}
        </div>

        <div className="gift-unbox-copy">
          <span className="eyebrow">{stage === 'opened' ? t('giftOpenedKicker') : t('giftWrappedKicker')}</span>
          <h2>{stage === 'opened' ? title : t('giftTapToOpen')}</h2>
          <p className="gift-unbox-sender">{t('giftFrom', { name: senderLabel.replace(/^@/, '') })}</p>
          {stage === 'opened' && gift.giftNote && (
            <blockquote className="gift-note-card">
              <Sparkles size={13} aria-hidden="true" />
              <span>{gift.giftNote}</span>
            </blockquote>
          )}
        </div>

        <div className="gift-unbox-actions">
          {stage === 'wrapped' ? (
            <button type="button" className="btn btn-primary btn-full" onClick={handleOpen}>
              <Gift size={16} />
              <span>{t('giftOpenAction')}</span>
            </button>
          ) : (
            <>
              {listing && onEquip && (
                <button type="button" className="btn btn-primary" onClick={() => { onEquip(listing); onClose(); }}>
                  <Sparkles size={15} />
                  <span>{t('equip')}</span>
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('closeLabel')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
