import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { DB, Listing, User } from '../data/types';
import { createListing, equipListing, updateBadgeListing } from '../data/market';
import { useI18n } from '../i18n';
import { AppError } from '../data/errors';
import { Icon } from './Icons';
import { Avatar } from './Avatar';
import { tell } from './Toast';

const palettes = [
  { background: '#7c3aed', foreground: '#ffffff', border: '#c4b5fd' },
  { background: '#075985', foreground: '#f0f9ff', border: '#7dd3fc' },
  { background: '#166534', foreground: '#f0fdf4', border: '#86efac' },
  { background: '#b45309', foreground: '#fffbeb', border: '#fcd34d' },
  { background: '#be123c', foreground: '#fff1f2', border: '#fda4af' },
  { background: '#334155', foreground: '#f8fafc', border: '#cbd5e1' },
];

export function BadgeStudioPage({ db, user, initialBadgeId, onBack }: { db: DB; user: User; initialBadgeId?: string; onBack: () => void }) {
  const { t } = useI18n();
  const badges = useMemo(() => Object.values(db.listings).filter((item) => !item.removed && item.kind === 'badge' && (item.sellerId === user.id || user.inventory.includes(item.id))), [db.listings, user.id, user.inventory]);
  const [selectedId, setSelectedId] = useState(initialBadgeId ?? '');
  const selected = badges.find((item) => item.id === selectedId) ?? null;
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [price, setPrice] = useState('90');
  const [label, setLabel] = useState('');
  const [background, setBackground] = useState(palettes[0].background);
  const [foreground, setForeground] = useState(palettes[0].foreground);
  const [border, setBorder] = useState(palettes[0].border);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selected) {
      setName(''); setAbout(''); setPrice('90'); setLabel('');
      setBackground(palettes[0].background); setForeground(palettes[0].foreground); setBorder(palettes[0].border);
      return;
    }
    setName(selected.name); setAbout(selected.about); setPrice(String(selected.price)); setLabel(selected.badge?.label ?? selected.name);
    setBackground(selected.badge?.background ?? palettes[0].background); setForeground(selected.badge?.foreground ?? palettes[0].foreground); setBorder(selected.badge?.border ?? palettes[0].border);
  }, [selectedId, selected]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    const design = { label: label.trim(), background, foreground, border };
    try {
      if (selected && selected.sellerId === user.id) {
        await updateBadgeListing(user.id, selected.id, { name, about, price: Number(price), badge: design });
        tell(t('badgeDesignSaved'), 'good');
      } else {
        const created = await createListing({ userId: user.id, kind: 'badge', name, about, price: Number(price), badge: design });
        setSelectedId(created.id);
        tell(t('badgeDesignCreated'), 'good');
      }
    } catch (cause) {
      setError(cause instanceof AppError ? t(cause.key) : t('err.generic'));
    } finally {
      setBusy(false);
    }
  };

  const wear = () => {
    if (!selected) return;
    try { equipListing(user.id, selected.id); tell(t(user.badge === selected.id ? 'badgeRemoved' : 'badgeEquipped'), 'good'); }
    catch (cause) { tell(cause instanceof AppError ? t(cause.key) : t('err.generic'), 'bad'); }
  };

  return <main className="page-content badge-studio-page">
    <div className="badge-studio-top"><button type="button" className="btn btn-outline" onClick={onBack}><Icon name="back" size={16} />{t('backToShop')}</button><span className="eyebrow">{t('badgeStudio')}</span></div>
    <header className="badge-studio-heading"><div><span className="eyebrow">{t('badgeStudio')}</span><h1>{t('badgeStudioTitle')}</h1><p>{t('badgeStudioSub')}</p></div><span className="badge-studio-mark" aria-hidden="true">✦</span></header>
    <div className="badge-studio-layout">
      <form className="badge-studio-editor" onSubmit={save}>
        <div className="badge-studio-section-head"><span>01</span><div><h2>{t('badgeSelect')}</h2><p>{t('badgeSelectHelp')}</p></div></div>
        <div className="badge-studio-choice-row">
          <button type="button" className={`badge-studio-choice ${!selectedId ? 'active' : ''}`} onClick={() => setSelectedId('')}><span className="badge-choice-plus">＋</span><span>{t('badgeNew')}</span></button>
          {badges.map((item) => <button type="button" key={item.id} className={`badge-studio-choice ${selectedId === item.id ? 'active' : ''}`} onClick={() => setSelectedId(item.id)}><span className="badge-choice-mini" style={{ '--badge-bg': item.badge?.background, '--badge-fg': item.badge?.foreground, '--badge-border': item.badge?.border } as React.CSSProperties}>✦</span><span>{item.badge?.label ?? item.name}</span></button>)}
        </div>

        <div className="badge-studio-section-head"><span>02</span><div><h2>{t('badgeAppearance')}</h2><p>{t('badgeAppearanceSub')}</p></div></div>
        <label className="field-label">{t('badgeLabel')}<input className="field-input" value={label} onChange={(event) => setLabel(event.target.value)} maxLength={16} placeholder={t('badgeLabelPlaceholder')} /></label>
        <div className="badge-studio-colors"><label className="color-pick-tile"><input type="color" value={background} onChange={(event) => setBackground(event.target.value)} /><span>{t('badgeBackground')}</span></label><label className="color-pick-tile"><input type="color" value={foreground} onChange={(event) => setForeground(event.target.value)} /><span>{t('badgeText')}</span></label><label className="color-pick-tile"><input type="color" value={border} onChange={(event) => setBorder(event.target.value)} /><span>{t('badgeOutline')}</span></label></div>
        <div className="field-label">{t('badgePresets')}<div className="badge-palette-row">{palettes.map((palette) => <button key={palette.background} type="button" aria-label={palette.background} className="badge-palette-swatch" style={{ '--badge-bg': palette.background, '--badge-fg': palette.foreground, '--badge-border': palette.border } as React.CSSProperties} onClick={() => { setBackground(palette.background); setForeground(palette.foreground); setBorder(palette.border); }}><span>✦</span></button>)}</div></div>

        <div className="badge-studio-section-head"><span>03</span><div><h2>{t('badgeShopDetails')}</h2><p>{t('badgeShopDetailsSub')}</p></div></div>
        <label className="field-label">{t('listingName')}<input className="field-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder={t('badgeListingNamePlaceholder')} /></label>
        <label className="field-label">{t('listingAbout')}<textarea className="field-input field-textarea" value={about} onChange={(event) => setAbout(event.target.value)} maxLength={160} placeholder={t('badgeListingAboutPlaceholder')} /></label>
        <label className="field-label">{t('listingPrice')}<input className="field-input" type="number" min={10} max={9999} step={1} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <button className="btn btn-primary badge-studio-save" type="submit" disabled={busy}>{busy ? t('loading') : <><Icon name="check" size={16} />{t(selected && selected.sellerId === user.id ? 'badgeSave' : 'badgeCreate')}</>}</button>
      </form>

      <aside className="badge-studio-preview-column">
        <section className="badge-studio-preview-card"><span className="eyebrow">{t('badgeLivePreview')}</span><div className="badge-studio-preview-stage"><div className="badge-studio-avatar"><Avatar user={{ ...user, badge: undefined }} size="xl" /><span className="badge-studio-live-badge" style={{ '--badge-bg': background, '--badge-fg': foreground, '--badge-border': border } as React.CSSProperties}><span>✦</span>{label.trim() || t('badgeLabelPlaceholder')}</span></div><div className="badge-studio-preview-meta"><b>{name.trim() || t('badgeListingNamePlaceholder')}</b><span>{about.trim() || t('badgeListingAboutPlaceholder')}</span></div></div>{selected && <button type="button" className={`btn badge-studio-wear ${user.badge === selected.id ? 'btn-secondary' : 'btn-outline'}`} onClick={wear}><Icon name={user.badge === selected.id ? 'check' : 'spark'} size={15} />{t(user.badge === selected.id ? 'badgeRemoved' : 'badgeWear')}</button>}</section>
        <section className="badge-studio-collection"><div className="badge-studio-section-head"><span><Icon name="grid" size={15} /></span><div><h2>{t('badgeCollection')}</h2><p>{badges.length} {t('badgeCollectionCount')}</p></div></div>{badges.length ? badges.map((item) => <button key={item.id} className={`badge-collection-row ${selectedId === item.id ? 'active' : ''}`} onClick={() => setSelectedId(item.id)}><span className="badge-choice-mini" style={{ '--badge-bg': item.badge?.background, '--badge-fg': item.badge?.foreground, '--badge-border': item.badge?.border } as React.CSSProperties}>✦</span><span><b>{item.badge?.label ?? item.name}</b><small>{item.name}</small></span>{user.badge === item.id && <Icon name="check" size={16} />}</button>) : <p className="badge-collection-empty">{t('badgeCollectionEmpty')}</p>}</section>
      </aside>
    </div>
  </main>;
}
