import * as React from 'react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, Heart, Layers, Lock, ShoppingBag, Sparkles } from 'lucide-react';
import type { DB, Listing, ListingKind, User } from '../data/types';
import { buyListing, claimDaily, createListing, equipListing, getAura, giftListing, hasAura, removeListing, toggleFavoriteListing } from '../data/market';
import { useI18n } from '../i18n';
import { AppError } from '../data/errors';
import { AURA, LIMITS, STUDIO_URL } from '../config';
import { buildBannerFlowCss, buildGradientCss, frameMotionClass, frameSpeedDuration, GRADIENT_PRESETS } from '../lib/gradient';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { tell } from './Toast';
import { useChatControls } from '../data/chatControls';
import { VECTOR_BADGES, VectorBadge } from './VectorAssets';
import { BadgeStudioPage } from './BadgeStudioPage';

const hues = ['#ff5b2e', '#e7aa56', '#e95f87', '#8f7dff', '#3aa8ff', '#37d39b', '#d2bd85', '#314c6b'];

const themePresets = [
  { name: 'Cosmic', dark: true, bg: '#0c0e17', panel: '#131624', raised: '#1b2033', line: '#2a314c', accent: '#8f7dff' },
  { name: 'Ember', dark: true, bg: '#120d0e', panel: '#1b1315', raised: '#271b1e', line: '#3e2b2f', accent: '#ff5b2e' },
  { name: 'Emerald', dark: true, bg: '#0c1512', panel: '#13201b', raised: '#1b2d26', line: '#2b453b', accent: '#37d39b' },
  { name: 'Paper', dark: false, bg: '#f4f2ec', panel: '#fbf9f4', raised: '#e9e6dc', line: '#d4d1c7', accent: '#f25632' },
];

type Kind = 'all' | ListingKind | 'favorites' | 'owned' | 'made';
const SHOP_PAGE_SIZE = 12;
const EMPTY_FAVORITES: string[] = [];

function dailyCollected(user: User): boolean {
  if (!user.lastDaily) return false;
  return user.serverBacked
    ? new Date(user.lastDaily).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)
    : new Date(user.lastDaily).toDateString() === new Date().toDateString();
}

export function BazaarPage({ db, user }: { db: DB; user: User }) {
  const { t, lang } = useI18n();
  const chatControls = useChatControls(user.id);
  const [kind, setKind] = useState<Kind>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'featured' | 'latest' | 'popular' | 'low' | 'high'>('featured');
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [badgeStudioOpen, setBadgeStudioOpen] = useState(false);
  const [badgeStudioInitialId, setBadgeStudioInitialId] = useState<string | undefined>();
  const [bagOpen, setBagOpen] = useState(false);
  const [giftItem, setGiftItem] = useState<Listing | null>(null);
  const [removeItem, setRemoveItem] = useState<Listing | null>(null);
  const [removing, setRemoving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(SHOP_PAGE_SIZE);

  useEffect(() => {
    const openCreator = () => setCreatorOpen(true);
    window.addEventListener('sado:market-create', openCreator);
    return () => window.removeEventListener('sado:market-create', openCreator);
  }, []);

  const aura = getAura(user);
  const hasCollectedDaily = dailyCollected(user);
  const all = useMemo(() => Object.values(db.listings).filter((l) => !l.removed), [db.listings]);
  const favIds = user.favorites ?? EMPTY_FAVORITES;
  const myListings = useMemo(() => all.filter((l) => l.sellerId === user.id), [all, user.id]);
  const favorites = useMemo(() => all.filter((l) => favIds.includes(l.id)), [all, favIds]);
  const owned = useMemo(
    () => all.filter((l) => user.inventory.includes(l.id) || l.sellerId === user.id),
    [all, user.inventory, user.id],
  );
  const favoriteCounts = useMemo(() => {
    if (user.serverBacked) return null;
    const counts = new Map<string, number>();
    for (const person of Object.values(db.users)) {
      for (const listingId of person.favorites ?? []) {
        counts.set(listingId, (counts.get(listingId) ?? 0) + 1);
      }
    }
    return counts;
  }, [db.users, user.serverBacked]);
  const filtered = useMemo(() => {
    let items = all.filter((l) => !l.auraOnly || aura || l.sellerId === user.id);
    if (kind !== 'all' && kind !== 'owned' && kind !== 'made' && kind !== 'favorites') items = items.filter((l) => l.kind === kind);
    if (kind === 'favorites') items = favorites;
    if (kind === 'owned') items = owned;
    if (kind === 'made') items = myListings;
    const q = query.trim().toLowerCase();
    if (q) items = items.filter((l) => `${l.name} ${l.about} ${db.users[l.sellerId]?.name ?? ''}`.toLowerCase().includes(q));
    const list = [...items];
    if (sort === 'featured') list.sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.sales - a.sales);
    if (sort === 'latest') list.sort((a, b) => b.createdAt - a.createdAt);
    if (sort === 'popular') list.sort((a, b) => b.sales - a.sales);
    if (sort === 'low') list.sort((a, b) => a.price - b.price);
    if (sort === 'high') list.sort((a, b) => b.price - a.price);
    return list;
  }, [all, kind, query, sort, aura, favorites, owned, myListings, db.users]);

  useEffect(() => {
    setVisibleCount(SHOP_PAGE_SIZE);
  }, [kind, query, sort]);

  const visibleListings = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );

  const report = (e: unknown) => tell(e instanceof AppError ? t(e.key) : t('err.generic'), 'bad');
  const buy = async (l: Listing) => { try { await buyListing(user.id, l.id); tell(t('bought'), 'good'); } catch (e) { report(e); } };
  const useItem = (l: Listing) => {
    try {
      equipListing(user.id, l.id);
      tell(l.kind === 'stickers' ? t('stickerPackEquipped') : t('equipped'), 'good');
    } catch (e) { report(e); }
  };
  const daily = async () => { try { const n = await claimDaily(user.id); tell(t('dailyEarned', { count: n }), 'good'); } catch (e) { report(e); } };
  const remove = async () => {
    if (!removeItem || removing) return;
    setRemoving(true);
    try { await removeListing(user.id, removeItem.id); tell(t('listingRemoved'), 'good'); setRemoveItem(null); }
    catch (e) { report(e); }
    finally { setRemoving(false); }
  };
  const gift = async (recipientId: string) => {
    if (!giftItem) return;
    try { await giftListing(user.id, recipientId, giftItem.id); tell(t('giftSent'), 'good'); setGiftItem(null); }
    catch (e) { report(e); }
  };
  const toggleFavorite = async (listing: Listing) => {
    try { await toggleFavoriteListing(user.id, listing.id); }
    catch (e) { report(e); }
  };

  if (badgeStudioOpen) return <BadgeStudioPage db={db} user={user} initialBadgeId={badgeStudioInitialId} onBack={() => setBadgeStudioOpen(false)} />;

  const studioHref = `${STUDIO_URL}?tier=${aura?.tier ?? 'none'}&user=${encodeURIComponent(user.username)}`;

  return <div className="page-content market-page">
    <div className="market-heading">
      <div className="market-copy"><div className="eyebrow">{t('marketEyebrow')}</div><h1>{t('marketTitle')}</h1><p>{t('marketSub')}</p></div>
      <div className="market-wallet">
        <button className="spark-wallet wallet-history-trigger" type="button" onClick={() => setHistoryOpen(true)} aria-label={t('creditHistory')}><Icon name="spark" size={17} /><span><b>{user.sparks.toLocaleString(lang)}</b><small>{t('yourSparks')} · {t('creditHistory')}</small></span></button>
        <button className="btn btn-outline btn-small" onClick={() => window.dispatchEvent(new CustomEvent('orbit:nav', { detail: 'aura' }))}><Icon name="plus" size={14} />{t('buyCredits')}</button>
        <button className="btn btn-outline btn-small" onClick={() => void daily()} disabled={hasCollectedDaily}>{hasCollectedDaily ? t('dailyDone') : t('dailyClaim', { count: aura ? AURA[aura.tier].stipend : 25 })}</button>
        <button className="btn btn-outline btn-small" onClick={() => { setBadgeStudioInitialId(undefined); setBadgeStudioOpen(true); }}><Icon name="spark" size={15} />{t('badgeStudio')}</button>
        <button className="btn btn-primary btn-small" onClick={() => setCreatorOpen(true)}><Icon name="plus" size={15} />{t('makeListing')}</button>
      </div>
    </div>
    <p className="local-feature-note">{t(user.serverBacked ? 'marketLiveNotice' : 'marketLocalNotice')}</p>

    <div className="studio-platform-card">
      <div className="studio-platform-copy">
        <span className="pill-mini"><Sparkles size={11} /> ORBIT+ STUDIO</span>
        <h3>{t('studioPlatform')}</h3>
        <p>{t('studioPlatformSub')}</p>
      </div>
      {aura ? (
        STUDIO_URL ? (
          <a className="btn btn-primary" href={studioHref} target="_blank" rel="noopener noreferrer">
            <span>{t('openStudioPlatform')}</span>
            <ExternalLink size={15} />
          </a>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => window.dispatchEvent(new CustomEvent('orbit:nav', { detail: 'studio' }))}>
            <Sparkles size={15} />
            <span>{t('openStudioPlatform')}</span>
          </button>
        )
      ) : (
        <button type="button" className="btn btn-outline" onClick={() => { tell(t('studioSubRequired'), 'info'); window.dispatchEvent(new CustomEvent('orbit:nav', { detail: 'aura' })); }}>
          <Lock size={14} />
          <span>{t('aura')}</span>
        </button>
      )}
    </div>

    <div className="market-tools">
      <div className="market-tabs">{(['all', 'favorites', 'bundle', 'theme', 'frame', 'stickers', 'badge', 'owned', 'made'] as Kind[]).map((k) => <button type="button" key={k} aria-pressed={kind === k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)}><span className="market-tab-icon" aria-hidden="true">{k === 'all' ? <Icon name="grid" size={14} /> : k === 'favorites' ? <Heart size={14} /> : k === 'bundle' ? <Layers size={14} /> : k === 'theme' ? <Icon name="palette" size={14} /> : k === 'frame' ? <Icon name="image" size={14} /> : k === 'stickers' ? <Icon name="smile" size={14} /> : k === 'badge' ? <Icon name="shield" size={14} /> : k === 'owned' ? <ShoppingBag size={14} /> : <Icon name="spark" size={14} />}</span><span>{k === 'all' ? t('allItems') : k === 'favorites' ? `${t('favorites')} (${favorites.length})` : k === 'owned' ? t('bag') : k === 'made' ? t('yourShop') : k === 'bundle' ? t('bundles') : t(k === 'theme' ? 'themes' : k === 'frame' ? 'frames' : k === 'stickers' ? 'stickers' : 'badge')}</span></button>)}</div>
      <div className="market-filters">
        <label className="market-search"><Icon name="search" size={16} /><input aria-label={t('searchMarket')} placeholder={t('searchMarket')} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <select className="sort-select" aria-label={t('filters')} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="featured">{t('featured')}</option><option value="latest">{t('latest')}</option><option value="popular">{t('popular')}</option><option value="low">{t('priceLow')}</option><option value="high">{t('priceHigh')}</option></select>
        <button className="icon-btn bag-button" title={t('bag')} aria-label={t('bag')} onClick={() => setBagOpen(true)}><Icon name="grid" size={17} />{owned.length > 0 && <span className="bag-count">{owned.length}</span>}</button>
      </div>
    </div>
    {kind === 'all' && !query && <div className="market-banner"><div className="market-banner-copy"><span className="banner-kicker">{t('marketBannerKicker')}</span><h2>{t('marketBannerTitle')}</h2><p>{t('marketBannerText')}</p><div className="banner-cta-row"><button className="btn btn-primary" onClick={() => setCreatorOpen(true)}><Icon name="palette" size={15} />{t('makeListing')}</button><button className="btn btn-outline" onClick={() => { setBadgeStudioInitialId(undefined); setBadgeStudioOpen(true); }}><Icon name="spark" size={15} />{t('badgeStudio')}</button></div></div><div className="banner-badge-stage" aria-hidden="true"><span className="banner-badge-glow"/><span className="banner-badge-orbit"/><span className="banner-badge-chip"><Sparkles size={40} strokeWidth={1.7} /></span><span className="banner-badge-dot banner-badge-dot-one"/><span className="banner-badge-dot banner-badge-dot-two"/></div></div>}
    <div className="market-section-title"><h2>{kind === 'owned' ? t('bag') : kind === 'made' ? t('yourShop') : sort === 'featured' ? t('featured') : t(sort === 'latest' ? 'latest' : sort === 'popular' ? 'popular' : 'allItems')}</h2><span>{filtered.length.toLocaleString(lang)} {t('allItems').toLowerCase()}</span></div>
    {filtered.length ? <div className="product-grid">{visibleListings.map((l, index) => {
      const seller = db.users[l.sellerId];
      const listingName = lang === 'uz' ? l.nameUz ?? l.name : lang === 'ru' ? l.nameRu ?? l.name : l.name;
      const listingAbout = lang === 'uz' ? l.aboutUz ?? l.about : lang === 'ru' ? l.aboutRu ?? l.about : l.about;
      const isOwned = user.inventory.includes(l.id) || l.sellerId === user.id;
      const isInUse = user.theme === l.id || user.frame === l.id || user.stickerPack === l.id || user.badge === l.id;
      const favoriteCount = user.serverBacked
        ? Math.max(0, l.favoriteCount ?? 0)
        : favoriteCounts?.get(l.id) ?? 0;
      return <article className="product-card" key={l.id} style={{
        '--product-order': index,
        '--product-hue': l.theme?.accent ?? l.frame?.colors[0] ?? l.badge?.background ?? (l.kind === 'stickers' ? '#252236' : '#f1ded6'),
      } as React.CSSProperties}>
        {(l.featured || l.auraOnly || isOwned) && (
          <div className="product-card-flags">
            <div className="product-card-flag-group">
              {l.featured && <span className="product-featured-tag"><Icon name="spark" size={10} /> {t('featuredBadge')}</span>}
              {l.auraOnly && <span className="product-aura-tag"><Icon name="spark" size={11} /> ORBIT+</span>}
            </div>
            {isOwned && <span className="product-owned"><Icon name={isInUse ? 'check' : 'spark'} size={12} />{isInUse ? t('equipped') : t('bag')}</span>}
          </div>
        )}
        <button className={`product-art art-${l.kind} art-${l.id.replace(/[^a-z0-9]/gi, '-')}`} onClick={() => isOwned ? useItem(l) : buy(l)} aria-label={`${listingName}, ${l.price} ${t('sparks')}`}>
          {l.kind === 'stickers' ? (
            <div className="sticker-preview vector-pack-preview">
              {l.stickers?.slice(0, 6).map((x, i) => <span className={`sticker-pos sticker-pos-${i + 1}`} key={`${x}${i}`}><VectorBadge id={x} size="md" /></span>)}
            </div>
          ) : l.kind === 'bundle' ? (
            <div className="bundle-preview">
              {l.theme && <div className="theme-preview bundle-theme" style={{ '--preview-bg': l.theme.bg, '--preview-panel': l.theme.panel, '--preview-raised': l.theme.raised, '--preview-line': l.theme.line, '--preview-accent': l.theme.accent } as React.CSSProperties}><span className="preview-window"><i /><i /><i /><b /><em /><em /><strong /></span></div>}
              {l.frame && <div className="frame-preview-clean bundle-frame"><span className={`frame-halo-ring ${frameMotionClass(l.frame)}`} style={{ '--frame-a': l.frame.colors[0], '--frame-b': l.frame.colors[1] ?? l.frame.colors[0], '--frame-grad': buildGradientCss(l.frame), '--frame-speed': frameSpeedDuration(l.frame.speed) } as React.CSSProperties} /><span className="frame-face-clean">{user.name.slice(0, 1).toUpperCase()}</span></div>}
            </div>
          ) : l.kind === 'badge' ? (
            <span className="shop-badge-preview" style={{ '--badge-bg': l.badge?.background, '--badge-fg': l.badge?.foreground, '--badge-border': l.badge?.border } as React.CSSProperties}><span className="shop-badge-star">✦</span>{l.badge?.label ?? listingName}</span>
          ) : l.kind === 'theme' ? (
            <div className="theme-preview" style={{ '--preview-bg': l.theme?.bg, '--preview-panel': l.theme?.panel, '--preview-raised': l.theme?.raised, '--preview-line': l.theme?.line, '--preview-accent': l.theme?.accent } as React.CSSProperties}><span className="preview-window"><i /><i /><i /><b /><em /><em /><strong /></span><span className="theme-name-preview">{listingName}</span></div>
          ) : (
            <div className="frame-preview-clean">
              <span className={`frame-halo-ring ${frameMotionClass(l.frame)}`} style={{ '--frame-a': l.frame?.colors[0], '--frame-b': l.frame?.colors[1] ?? l.frame?.colors[0], '--frame-grad': buildGradientCss(l.frame), '--frame-speed': frameSpeedDuration(l.frame?.speed) } as React.CSSProperties} />
              <span className="frame-face-clean" style={{ backgroundImage: user.avatar ? `url(${user.avatar})` : undefined }}>{user.avatar ? '' : user.name.slice(0, 1).toUpperCase()}</span>
            </div>
          )}
        </button>
        <div className="product-meta">
          <div className="product-title-line"><h3 title={listingName}>{listingName}</h3><span className="product-price"><Icon name="spark" size={13} />{l.price}</span></div>
          <p>{listingAbout}</p>
          <div className="product-foot">
            <span className="seller"><Avatar user={seller} size="xs" />{seller?.name ?? t('you')}</span>
            <span className="product-foot-stats">
              <span className="product-sales" title={t('marketSalesCount', { count: l.sales.toLocaleString(lang) })} aria-label={t('marketSalesCount', { count: l.sales.toLocaleString(lang) })}>{l.sales.toLocaleString(lang)} <ShoppingBag size={12} aria-hidden="true" /></span>
              <span className="product-favorites" title={t('marketFavoritesCount', { count: favoriteCount.toLocaleString(lang) })} aria-label={t('marketFavoritesCount', { count: favoriteCount.toLocaleString(lang) })}>{favoriteCount.toLocaleString(lang)} <Heart size={12} aria-hidden="true" /></span>
            </span>
          </div>
          <div className="product-actions">
            {isOwned ? <button className={`btn ${isInUse ? 'btn-secondary' : 'btn-outline'} btn-small`} onClick={() => useItem(l)}>{isInUse ? t('equipped') : t('equip')}</button> : <button className="btn btn-primary btn-small" onClick={() => buy(l)}><Icon name="spark" size={14} />{l.price} {t('sparks')}</button>}
            <button type="button" className={`icon-btn fav-action ${favIds.includes(l.id) ? 'is-fav' : ''}`} title={t('favorites')} aria-label={t('favorites')} onClick={() => void toggleFavorite(l)}><Heart size={15} fill={favIds.includes(l.id) ? 'currentColor' : 'none'} /></button>
            <button type="button" className="icon-btn gift-action" title={t('sendGift')} aria-label={t('sendGift')} onClick={() => setGiftItem(l)}><Icon name="gift" size={15} /></button>
            {l.sellerId === user.id && l.kind === 'badge' && <button className="icon-btn" title={t('editBadge')} aria-label={t('editBadge')} onClick={() => { setBadgeStudioInitialId(l.id); setBadgeStudioOpen(true); }}><Icon name="palette" size={14} /></button>}
            {l.sellerId === user.id && <button className="icon-btn danger-ghost" title={t('removeListing')} aria-label={t('removeListing')} onClick={() => setRemoveItem(l)}><Icon name="trash" size={14} /></button>}
          </div>
        </div>
      </article>;
    })}</div> : <div className="inline-empty market-empty"><div className="empty-mark"><Icon name="market" size={20} /></div><p>{kind === 'owned' ? t('bagEmpty') : t('noResults')}</p>{kind === 'made' && <button className="btn btn-secondary btn-small" onClick={() => setCreatorOpen(true)}>{t('makeListing')}</button>}</div>}
    {visibleCount < filtered.length && (
      <div className="market-load-more">
        <button type="button" className="btn btn-outline" onClick={() => setVisibleCount((count) => Math.min(count + SHOP_PAGE_SIZE, filtered.length))}>
          {t('loadMore')}
          <span>{visibleCount.toLocaleString(lang)} / {filtered.length.toLocaleString(lang)}</span>
        </button>
      </div>
    )}

    <div className="market-maker-callout"><div><span className="eyebrow">{t('makerTitle')}</span><h2>{t('creatorTitle')}</h2><p>{t('marketSub')}</p></div><button className="btn btn-primary" onClick={() => setCreatorOpen(true)}><Icon name="plus" size={16} />{t('makeListing')}</button></div>

    <CreatorModal open={creatorOpen} onClose={() => setCreatorOpen(false)} user={user} />
    <BagModal open={bagOpen} onClose={() => setBagOpen(false)} items={owned} user={user} onUse={useItem} />
    <GiftModal open={!!giftItem} onClose={() => setGiftItem(null)} listing={giftItem} balance={user.sparks} shared={!!user.serverBacked} people={Object.values(db.users).filter((person) => person.id !== user.id && person.id !== 'orbit-studio' && !person.bot && !chatControls.blocked.includes(person.id))} onGift={gift} />
    <Modal open={!!removeItem} onClose={() => !removing && setRemoveItem(null)} title={t('removeListingConfirmV2')} subtitle={removeItem?.name} size="sm">
      <div className="remove-listing-confirm"><span className="remove-confirm-icon"><Icon name="trash" size={19} /></span><p>{t('removeListingSubV2')}</p><p className="field-hint">{t('removeListingRefund')}</p></div>
      <div className="modal-actions"><button className="btn btn-secondary" onClick={() => setRemoveItem(null)} disabled={removing}>{t('cancel')}</button><button className="btn btn-danger" onClick={() => void remove()} disabled={removing}>{removing ? t('loading') : t('removeListing')}</button></div>
    </Modal>
    <CreditHistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} user={user} />
  </div>;
}

function CreditHistoryModal({ open, onClose, user }: { open: boolean; onClose: () => void; user: User }) {
  const { t, lang } = useI18n();
  const sourceLabels: Record<string, string> = { purchase: 'creditSourcePurchase', creator_sale: 'creditSourceSale', daily_reward: 'creditSourceDaily', top_up: 'creditSourceTopUp', admin_grant: 'creditSourceGrant', refund: 'creditSourceRefund', seller_reversal: 'creditSourceAdjustment' };
  const rows = user.creditHistory ?? [];
  return <Modal open={open} onClose={onClose} title={t('creditHistory')} subtitle={t('creditHistorySub')} size="md">
    {!user.serverBacked && <p className="field-hint">{t('creditHistoryLocal')}</p>}
    {rows.length ? <div className="credit-history-list">{rows.map((item, index) => <article className="credit-history-row" key={`${item.createdAt}-${index}`}>
      <span className={`credit-history-amount ${item.amount === null ? '' : item.amount > 0 ? 'is-positive' : 'is-negative'}`}>{item.amount === null ? '—' : `${item.amount > 0 ? '+' : ''}${item.amount.toLocaleString(lang)}`}</span>
      <span className="credit-history-copy"><b>{t(sourceLabels[item.source] ?? 'creditSourceOther')}</b><small>{item.createdAt ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(item.createdAt) : t('creditDateUnknown')}</small></span>
      <span className="credit-history-device">{item.deviceLabel ?? t('creditDeviceUnknown')}</span>
    </article>)}</div> : <div className="inline-empty"><p>{t('creditHistoryEmpty')}</p></div>}
  </Modal>;
}

function CreatorModal({ open, onClose, user }: { open: boolean; onClose: () => void; user: User }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<ListingKind>('theme');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [price, setPrice] = useState('90');
  const [darkTheme, setDarkTheme] = useState(true);
  const [bgColor, setBgColor] = useState('#0c0e17');
  const [panelColor, setPanelColor] = useState('#131624');
  const [raisedColor, setRaisedColor] = useState('#1b2033');
  const [lineColor, setLineColor] = useState('#2a314c');
  const [accent, setAccent] = useState('#8f7dff');
  const [secondColor, setSecondColor] = useState('#ff5b2e');
  const [thirdColor, setThirdColor] = useState('#3aa8ff');
  const [useThirdColor, setUseThirdColor] = useState(false);
  const [gradientAngle, setGradientAngle] = useState(135);
  const [gradientStyle, setGradientStyle] = useState<'linear' | 'conic' | 'radial'>('linear');
  const [frameMotion, setFrameMotion] = useState<'none' | 'spin' | 'pulse' | 'shimmer'>('pulse');
  const [motionSpeed, setMotionSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [auraExclusive, setAuraExclusive] = useState(false);
  const [stickers, setStickers] = useState<string[]>(VECTOR_BADGES.slice(0, 6).map((b) => b.id));
      const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const frameColors = useThirdColor ? [accent, secondColor, thirdColor] : [accent, secondColor];
  const spinFrame = frameMotion !== 'none';
  const draftFrame = {
    colors: frameColors,
    spin: spinFrame,
    angle: gradientAngle,
    style: gradientStyle,
    motion: frameMotion,
    speed: motionSpeed,
  };

  const applyPreset = (preset: typeof themePresets[number]) => {
    setDarkTheme(preset.dark);
    setBgColor(preset.bg);
    setPanelColor(preset.panel);
    setRaisedColor(preset.raised);
    setLineColor(preset.line);
    setAccent(preset.accent);
  };

  const toggleSticker = (badgeId: string) => {
    setStickers((prev) => {
      if (prev.includes(badgeId)) return prev.length > 1 ? prev.filter((x) => x !== badgeId) : prev;
      if (prev.length >= 12) return prev;
      return [...prev, badgeId];
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (busy) return;
    setBusy(true);
    try {
      const theme = kind === 'theme' ? { dark: darkTheme, bg: bgColor, panel: panelColor, raised: raisedColor, line: lineColor, accent } : undefined;
      const frame = kind === 'frame' ? draftFrame : undefined;
      await createListing({
        userId: user.id,
        kind,
        name,
        about,
        price: Number(price),
        theme,
        frame,
        stickers: kind === 'stickers' ? stickers : undefined,
        auraOnly: kind === 'frame' ? (spinFrame || auraExclusive) : auraExclusive,
      });
      tell(t('listingCreated'), 'good');
      onClose();
      setName('');
      setAbout('');
    } catch (err) { setError(err instanceof AppError ? t(err.key) : t('err.generic')); }
    finally { setBusy(false); }
  };

  const themePreviewStyle = {
    '--preview-bg': bgColor,
    '--preview-panel': panelColor,
    '--preview-raised': raisedColor,
    '--preview-line': lineColor,
    '--preview-accent': accent,
  } as React.CSSProperties;

  return <Modal open={open} onClose={onClose} title={t('makeListing')} subtitle={t('creatorTitle')} size="md"><form className="stack-form creator-form" onSubmit={submit}>
    <div className="field-label">{t('listingKind')}
      <div className="creator-kinds">
        {(['theme', 'frame', 'stickers'] as ListingKind[]).map((k) => (
          <button type="button" aria-pressed={kind === k} className={`creator-kind ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)} key={k}>
            <Icon name={k === 'theme' ? 'palette' : k === 'frame' ? 'spark' : 'grid'} size={18} />
            <small>{t(k === 'theme' ? 'creatorTheme' : k === 'frame' ? 'creatorFrame' : 'creatorSticker')}</small>
          </button>
        ))}
      </div>
    </div>

    {kind === 'theme' && <>
      <div className="field-label">{t('creatorPreset')}
        <div className="preset-row">
          {themePresets.map((p) => (
            <button key={p.name} type="button" className="preset-chip" onClick={() => applyPreset(p)}>
              <span className="preset-dot" style={{ background: p.accent, borderColor: p.bg }} />{p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field-label">{t('themeTone')}
        <div className="segmented-choice">
          <button type="button" aria-pressed={!darkTheme} className={!darkTheme ? 'selected' : ''} onClick={() => { setDarkTheme(false); setBgColor('#f4f2ec'); setPanelColor('#fbf9f4'); setRaisedColor('#e9e6dc'); setLineColor('#d4d1c7'); }}>{t('light')}</button>
          <button type="button" aria-pressed={darkTheme} className={darkTheme ? 'selected' : ''} onClick={() => { setDarkTheme(true); setBgColor('#0c0e17'); setPanelColor('#131624'); setRaisedColor('#1b2033'); setLineColor('#2a314c'); }}>{t('dark')}</button>
        </div>
      </div>
      <div className="field-label">{t('creatorCustomColors')}
        <div className="custom-color-grid">
          <label className="color-pick-tile"><input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} /><span>{t('themeBgColor')}</span></label>
          <label className="color-pick-tile"><input type="color" value={panelColor} onChange={(e) => setPanelColor(e.target.value)} /><span>{t('themePanelColor')}</span></label>
          <label className="color-pick-tile"><input type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} /><span>{t('themeLineColor')}</span></label>
          <label className="color-pick-tile"><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} /><span>{t('themeAccentColor')}</span></label>
        </div>
      </div>
    </>}

    {kind !== 'stickers' && <div className="field-label">{t('chooseColor')}
      <div className="color-swatches">{hues.map((h) => <button type="button" key={h} title={h} aria-label={`${t('chooseColor')} ${h}`} aria-pressed={accent === h} className={accent === h ? 'selected' : ''} style={{ '--swatch': h } as React.CSSProperties} onClick={() => setAccent(h)} />)}</div>
    </div>}

    {kind === 'frame' && <>
      <div className="field-label">{t('creatorPreset')}
        <div className="preset-row">
          {GRADIENT_PRESETS.map((p) => (
            <button key={p.name} type="button" className="preset-chip" onClick={() => {
              setAccent(p.colors[0]);
              setSecondColor(p.colors[1]);
              if (p.colors[2]) { setThirdColor(p.colors[2]); setUseThirdColor(true); } else setUseThirdColor(false);
              setGradientAngle(p.angle);
              setGradientStyle(p.style);
              setFrameMotion(p.motion);
            }}>
              <span className="preset-dot" style={{ background: `linear-gradient(135deg, ${p.colors.join(', ')})` }} />{p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="custom-color-grid">
        <label className="color-pick-tile"><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} /><span>Color 1</span></label>
        <label className="color-pick-tile"><input type="color" value={secondColor} onChange={(e) => setSecondColor(e.target.value)} /><span>Color 2</span></label>
        {useThirdColor ? (
          <label className="color-pick-tile"><input type="color" value={thirdColor} onChange={(e) => setThirdColor(e.target.value)} /><span>Color 3</span></label>
        ) : (
          <button type="button" className="color-pick-tile add-stop-btn" onClick={() => setUseThirdColor(true)}>+ Color 3</button>
        )}
        {useThirdColor && (
          <button type="button" className="color-pick-tile" onClick={() => setUseThirdColor(false)}>2 Stops</button>
        )}
      </div>

      <div className="field-label">{t('gradientTypeLabel')}
        <div className="segmented-choice">
          {(['linear', 'conic', 'radial'] as const).map((st) => (
            <button key={st} type="button" className={gradientStyle === st ? 'selected' : ''} onClick={() => setGradientStyle(st)}>{st.toUpperCase()}</button>
          ))}
        </div>
      </div>

      <div className="field-label">
        <span className="range-head"><span>{t('gradientAngleLabel')}</span><b>{gradientAngle}°</b></span>
        <div className="angle-control-row">
          <input type="range" min={0} max={360} step={5} value={gradientAngle} onChange={(e) => setGradientAngle(Number(e.target.value))} />
          <button type="button" className="btn btn-outline btn-small" onClick={() => setGradientAngle((a) => (a + 45) % 360)}>+45°</button>
        </div>
      </div>

      <div className="field-label">{t('frameMotionLabel')}
        <div className="segmented-choice">
          {(['none', 'pulse', 'spin', 'shimmer'] as const).map((m) => (
            <button key={m} type="button" className={frameMotion === m ? 'selected' : ''} onClick={() => setFrameMotion(m)}>{m.toUpperCase()}</button>
          ))}
        </div>
      </div>

      {frameMotion !== 'none' && (
        <div className="field-label">{t('motionSpeedLabel')}
          <div className="segmented-choice">
            {(['slow', 'normal', 'fast'] as const).map((sp) => (
              <button key={sp} type="button" className={motionSpeed === sp ? 'selected' : ''} onClick={() => setMotionSpeed(sp)}>{sp.toUpperCase()}</button>
            ))}
          </div>
        </div>
      )}
    </>}

    {kind === 'stickers' && <div className="field-label">{t('addStickers')} ({stickers.length}/12)
      <p className="field-hint">{t('stickerPickerHint')}</p>
      <div className="sticker-picker-grid">
        {VECTOR_BADGES.map((badge) => (
          <button key={badge.id} type="button" title={badge.label} className={`sticker-pick-btn ${stickers.includes(badge.id) ? 'picked' : ''}`} onClick={() => toggleSticker(badge.id)}>
            <VectorBadge id={badge.id} size="md" />
          </button>
        ))}
      </div>
    </div>}

    <div className="creator-live-preview">
      <span className="creator-live-label">{t('assetPreview')}</span>
      <div className="creator-preview-stage">
        {kind === 'theme' ? (
          <div className="theme-preview" style={themePreviewStyle}><div className="preview-window"><i /><i /><i /><b /><em /><em /><strong /></div><span className="theme-name-preview">{name.trim() || t('creatorTheme')}</span></div>
        ) : kind === 'frame' ? (
          <div className="creator-frame-banner-preview">
            <div className={`creator-mini-banner banner-animated ${frameMotionClass(draftFrame)}`} style={{ backgroundImage: buildBannerFlowCss(draftFrame), backgroundSize: frameMotion !== 'none' ? '200% 100%' : undefined, '--frame-speed': frameSpeedDuration(motionSpeed) } as React.CSSProperties} />
            <div className="frame-preview-clean"><span className={`frame-halo-ring ${frameMotionClass(draftFrame)}`} style={{ '--frame-a': accent, '--frame-b': secondColor, '--frame-grad': buildGradientCss(draftFrame), '--frame-speed': frameSpeedDuration(motionSpeed) } as React.CSSProperties} /><span className="frame-face-clean" style={{ backgroundImage: user.avatar ? `url(${user.avatar})` : undefined }}>{user.avatar ? '' : user.name.slice(0, 1).toUpperCase()}</span></div>
          </div>
        ) : (
          <div className="sticker-preview vector-pack-preview">{stickers.slice(0, 6).map((x, i) => <span className={`sticker-pos sticker-pos-${i + 1}`} key={`${x}${i}`}><VectorBadge id={x} size="md" /></span>)}</div>
        )}
      </div>
    </div>

    <label className="field-label">{t('listingName')}<input className="field-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.hubName} placeholder={t('listingName')} /></label>
    <label className="field-label">{t('listingAbout')}<textarea className="field-input field-textarea" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={LIMITS.hubAbout} placeholder={t('listingAbout')} /></label>
    <label className="field-label">{t('listingPrice')}<span className="input-prefix-wrap"><span className="input-prefix">✳</span><input className="field-input prefix-field" type="number" min="10" max="9999" step="1" value={price} onChange={(e) => setPrice(e.target.value)} /></span></label>
    <label className="creator-motion"><input type="checkbox" checked={auraExclusive} onChange={(e) => setAuraExclusive(e.target.checked)} />{t('auraExclusiveToggle')}</label>
    {kind === 'frame' && spinFrame && !hasAura(user.id) && <div className="inline-note"><Icon name="spark" size={15} />{t('AuraRequirement')}</div>}
    {error && <div className="inline-error" role="alert"><Icon name="info" size={15} />{error}</div>}
    <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>{t('cancel')}</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t('loading') : <><Icon name="arrowUpRight" size={15} />{t('listingSubmit')}</>}</button></div>
  </form></Modal>;
}

function BagModal({ open, onClose, items, user, onUse }: { open: boolean; onClose: () => void; items: Listing[]; user: User; onUse: (l: Listing) => void }) {
  const { t } = useI18n();
  return <Modal open={open} onClose={onClose} title={t('bag')} subtitle={`${items.length} · ${t('yourSparks')}: ${user.sparks}`} size="md">{items.length ? <div className="bag-list">{items.map((l) => { const equipped = user.frame === l.id || user.theme === l.id || user.stickerPack === l.id || user.badge === l.id; return <div className="bag-row" key={l.id}><span className={`bag-thumb thumb-${l.kind}`} style={{ '--product-hue': l.theme?.accent ?? l.frame?.colors[0] ?? l.badge?.background ?? '#ffb987' } as React.CSSProperties}>{l.kind === 'stickers' && l.stickers?.[0] ? <VectorBadge id={l.stickers[0]} size="sm" /> : <Icon name={l.kind === 'theme' ? 'palette' : l.kind === 'badge' ? 'shield' : 'spark'} size={15} />}</span><div className="bag-copy"><b>{l.name}</b><small>{t(l.kind)}</small></div><button className={`btn btn-small ${equipped ? 'btn-secondary' : 'btn-outline'}`} onClick={() => onUse(l)}>{equipped ? t('equipped') : t('equip')}</button></div>; })}</div> : <div className="inline-empty"><div className="empty-mark"><Icon name="grid" size={20} /></div><p>{t('bagEmpty')}</p></div>}</Modal>;
}

function GiftModal({ open, onClose, listing, balance, shared, people, onGift }: { open: boolean; onClose: () => void; listing: Listing | null; balance: number; shared: boolean; people: User[]; onGift: (recipientId: string) => void }) {
  const { t } = useI18n();
  return <Modal open={open && !!listing} onClose={onClose} title={t('sendGift')} subtitle={listing ? `${listing.name} · ${listing.price} ${t('sparks')}` : undefined} size="sm">
    <p className="gift-local-note">{t(shared ? 'giftSharedNotice' : 'giftLocalOnly')}</p>
    {people.length ? <div className="gift-people">{people.map((person) => <button className="gift-person" key={person.id} onClick={() => onGift(person.id)}><Avatar user={person} size="sm" showStatus /><span><b>{person.name}</b><small>@{person.username}</small></span><span className="gift-send-price"><Icon name="spark" size={12} />{listing?.price}</span></button>)}</div> : <div className="inline-empty"><p>{t('noPeople')}</p></div>}
    <div className="gift-modal-footer"><span>{t('yourSparks')}: {balance.toLocaleString()}</span><button className="btn btn-secondary btn-small" onClick={onClose}>{t('cancel')}</button></div>
  </Modal>;
}
