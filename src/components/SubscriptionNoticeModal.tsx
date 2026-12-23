import { Crown, Sparkles, X } from 'lucide-react';
import type { User } from '../data/types';
import { hasAura } from '../data/market';
import { useI18n } from '../i18n';
import { fmtDate } from '../lib/util';

const DISMISS_KEY = (userId: string) => `orbitmc:sub-expired-dismissed:${userId}`;

export function SubscriptionNoticeModal({
  user,
  onClose,
  onRenew,
}: {
  user: User;
  onClose: () => void;
  onRenew: () => void;
}) {
  const { t, lang } = useI18n();
  const sub = user.aura;
  if (!sub || hasAura(user.id) || sub.renews === null) return null;

  const expiredAt = Math.abs(sub.renews);
  const dismissedStamp = (() => {
    try { return Number(localStorage.getItem(DISMISS_KEY(user.id)) ?? 0); }
    catch { return 0; }
  })();
  if (dismissedStamp >= expiredAt) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY(user.id), String(expiredAt)); } catch { /* ignore */ }
    onClose();
  };

  const tierName = sub.tier === 'nova' ? t('auraNova') : sub.tier === 'flare' ? t('auraFlare') : t('auraEmber');

  return (
    <div className="modal-backdrop sub-expiry-backdrop" role="dialog" aria-modal="true" aria-label={t('subExpiredTitle')}>
      <div className="sub-expiry-frame">
        <button type="button" className="icon-btn sub-expiry-close" onClick={dismiss} aria-label={t('closeLabel')}>
          <X size={18} />
        </button>
        <div className="sub-expiry-icon"><Crown size={28} /></div>
        <span className="eyebrow">ORBIT+ SUBSCRIPTION</span>
        <h2>{t('subExpiredTitle')}</h2>
        <p className="sub-expiry-body">
          {t('subExpiredBody', { plan: tierName, date: fmtDate(expiredAt, lang) })}
        </p>
        <div className="sub-expiry-actions">
          <button type="button" className="btn btn-primary" onClick={() => { dismiss(); onRenew(); }}>
            <Sparkles size={15} />
            <span>{t('subRenewNow')}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={dismiss}>
            {t('subContinueFree')}
          </button>
        </div>
      </div>
    </div>
  );
}
