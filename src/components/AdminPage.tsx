import { Award, Check, Palette, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import type { AcademyRole, AuraTier, DB, Hub, Listing, User } from '../data/types';
import {
  adminAdjustSparks,
  adminDeleteUser,
  adminGiftListing,
  adminGrantAura,
  adminSetListingRemoved,
  adminSetHubLocked,
  adminSetUserRole,
  adminToggleHubPublic,
  adminToggleListingFeatured,
  adminToggleSuspended,
  getWorkspaceStats,
  isAdminUser,
  normalizeAcademyRole,
} from '../data/admin';
import { db as dbApi } from '../data/db';
import { resetContactState } from '../data/chatControls';
import { hasAura } from '../data/market';
import { AppError } from '../data/errors';
import { useI18n } from '../i18n';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { tell } from './Toast';
import { buildGradientCss } from '../lib/gradient';
import { VectorBadge, VerifiedBadge } from './VectorAssets';

type AdminTab = 'overview' | 'users' | 'hubs' | 'shop' | 'system';

function dateTimeLocal(value: number): string {
  const localTime = new Date(value - new Date(value).getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 16);
}

function AdminGiftArtwork({ listing }: { listing: Listing }) {
  if (listing.kind === 'theme') {
    return <span className="admin-gift-art admin-gift-art-theme" style={{
      '--gift-bg': listing.theme?.bg ?? '#202338',
      '--gift-panel': listing.theme?.panel ?? '#30344d',
      '--gift-raised': listing.theme?.raised ?? '#454b69',
      '--gift-accent': listing.theme?.accent ?? '#8f7dff',
    } as CSSProperties}><span className="admin-gift-theme-window"><i /><i /><i /><b /><em /><em /></span></span>;
  }
  if (listing.kind === 'frame') {
    return <span className="admin-gift-art admin-gift-art-frame"><span style={{ '--gift-frame': buildGradientCss(listing.frame) } as CSSProperties} /></span>;
  }
  if (listing.kind === 'badge') {
    return <span className="admin-gift-art admin-gift-art-badge" style={{
      '--gift-badge-bg': listing.badge?.background ?? '#6555c7',
      '--gift-badge-fg': listing.badge?.foreground ?? '#fff',
      '--gift-badge-border': listing.badge?.border ?? '#b7aaff',
    } as CSSProperties}><Award size={20} strokeWidth={1.8} /></span>;
  }
  if (listing.kind === 'stickers') {
    return <span className="admin-gift-art admin-gift-art-stickers">
      {listing.stickers?.slice(0, 3).map((sticker) => <VectorBadge key={sticker} id={sticker} size="sm" />)}
      {!listing.stickers?.length && <Sparkles size={20} />}
    </span>;
  }
  return <span className="admin-gift-art admin-gift-art-bundle"><Palette size={20} /><Sparkles size={14} /></span>;
}

function AdminAuraControl({ actorId, target }: { actorId: string; target: User }) {
  const { t } = useI18n();
  const [tier, setTier] = useState<AuraTier | ''>(target.aura?.tier ?? '');
  const [expiresAt, setExpiresAt] = useState(() => dateTimeLocal(target.aura?.renews ? Math.abs(target.aura.renews) : Date.now() + 30 * 86_400_000));
  const [noExpiry, setNoExpiry] = useState(target.aura?.tier != null && target.aura.renews === null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTier(target.aura?.tier ?? '');
    setExpiresAt(dateTimeLocal(target.aura?.renews ? Math.abs(target.aura.renews) : Date.now() + 30 * 86_400_000));
    setNoExpiry(target.aura?.tier != null && target.aura.renews === null);
  }, [target.aura?.tier, target.aura?.renews]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const expiry = tier && !noExpiry ? new Date(expiresAt).getTime() : null;
    if (expiry !== null && (!Number.isFinite(expiry) || expiry <= Date.now())) {
      tell(t('adminExpiryFuture'), 'bad');
      return;
    }
    setBusy(true);
    try {
      await adminGrantAura(actorId, target.id, tier || null, expiry);
      tell(t('adminPlanUpdated'), 'good');
    } catch (error) {
      tell(error instanceof AppError ? t(error.key) : t('err.generic'), 'bad');
    } finally {
      setBusy(false);
    }
  };

  return <form className="admin-aura-controls" onSubmit={(event) => void save(event)}>
    <select className="sort-select" aria-label={t('adminGrantPlan')} value={tier} onChange={(event) => setTier(event.target.value as AuraTier | '')}>
      <option value="">{t('auraFree')}</option>
      <option value="ember">{t('auraEmber')}</option>
      <option value="flare">{t('auraFlare')}</option>
      <option value="nova">{t('auraNova')}</option>
    </select>
    <input className="field-input admin-expiry-input" aria-label={t('adminPlanExpiry')} type="datetime-local" value={expiresAt} min={dateTimeLocal(Date.now() + 60_000)} disabled={!tier || noExpiry} onChange={(event) => setExpiresAt(event.target.value)} />
    <label className="admin-no-expiry"><input type="checkbox" checked={noExpiry} disabled={!tier} onChange={(event) => setNoExpiry(event.target.checked)} />{t('noExpiry')}</label>
    <button className="btn btn-outline btn-small" type="submit" disabled={busy}>{busy ? t('loading') : t('save')}</button>
  </form>;
}

export function AdminPage({ db, user, onOpenHub }: { db: DB; user: User; onOpenHub: (hub: Hub) => void }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [query, setQuery] = useState('');
  const [deleteUserTarget, setDeleteUserTarget] = useState<User | null>(null);
  const [giftTarget, setGiftTarget] = useState<User | null>(null);
  const [giftListingId, setGiftListingId] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [sparkAmount, setSparkAmount] = useState('500');
  const [browserQuota, setBrowserQuota] = useState<number | null>(null);
  useEffect(() => {
    void navigator.storage?.estimate?.().then((estimate) => setBrowserQuota(estimate.quota ?? null)).catch(() => setBrowserQuota(null));
  }, []);

  const stats = useMemo(() => getWorkspaceStats(db), [db]);
  const users = useMemo(
    () => Object.values(db.users)
      .filter((u) => u.id !== 'orbit-studio' && !u.bot)
      .filter((u) => `${u.name} ${u.username}`.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => Number(!!b.isAdmin) - Number(!!a.isAdmin) || Number(b.presence === 'online') - Number(a.presence === 'online')),
    [db.users, query],
  );
  const hubs = useMemo(
    () => Object.values(db.hubs)
      .filter((h) => `${h.name} ${h.about} ${h.groupCode ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => b.createdAt - a.createdAt),
    [db.hubs, query],
  );
  const listings = useMemo(
    () => Object.values(db.listings)
      .filter((l) => `${l.name} ${l.about}`.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.sales - a.sales),
    [db.listings, query],
  );
  const giftListings = useMemo(
    () => Object.values(db.listings)
      .filter((item) => !item.removed && (!user.serverBacked || (item.remote && giftTarget?.serverBacked)))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [db.listings, giftTarget?.serverBacked, user.serverBacked],
  );

  if (!isAdminUser(user)) {
    return <div className="page-content admin-page"><div className="inline-empty"><Icon name="shield" size={28} /><p>{t('err.notMember')}</p></div></div>;
  }

  const bytes = dbApi.bytes();
  const storageText = bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
  const storageLimit = dbApi.usesIndexedDB() ? browserQuota : 1_800_000;
  const storageLimitText = storageLimit ? `${(storageLimit / 1_000_000).toFixed(1)} MB` : t('storageExpanded');

  const runCheck = () => {
    const brokenRooms = Object.values(db.hubs).filter((h) => h.rooms.length === 0).length;
    if (brokenRooms === 0) tell(t('adminHealthOk'), 'good');
    else tell(`${brokenRooms} hub(s) missing rooms`, 'bad');
  };

  return <div className="page-content admin-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow">{t('adminEyebrow')}</div>
        <h1>{t('adminTitle')}</h1>
        <p>{t('adminSub')}</p>
      </div>
      <div className="admin-head-badge"><Icon name="shield" size={16} /><span>{user.name}</span></div>
    </div>

    <div className="admin-tabs-bar">
      <div className="market-tabs">
        {([
          { id: 'overview', label: t('adminOverview') },
          { id: 'users', label: `${t('adminUsers')} (${stats.totalUsers})` },
          { id: 'hubs', label: `${t('adminHubs')} (${stats.totalHubs})` },
          { id: 'shop', label: `${t('adminShop')} (${listings.length})` },
          { id: 'system', label: t('adminSystem') },
        ] as { id: AdminTab; label: string }[]).map((item) => (
          <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}</button>
        ))}
      </div>
      {tab !== 'overview' && tab !== 'system' && (
        <label className="market-search"><Icon name="search" size={15} /><input placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      )}
    </div>

    {tab === 'overview' && <>
      <div className="admin-kpi-grid">
        <article className="admin-kpi-card"><span className="kpi-icon"><Icon name="people" size={18} /></span><b>{stats.totalUsers}</b><small>{t('adminTotalUsers')} · {stats.onlineUsers} {t('onlineNow')}</small></article>
        <article className="admin-kpi-card"><span className="kpi-icon"><Icon name="grid" size={18} /></span><b>{stats.totalHubs}</b><small>{t('adminTotalHubs')} · {stats.totalRooms} {t('rooms').toLowerCase()}</small></article>
        <article className="admin-kpi-card"><span className="kpi-icon"><Icon name="chat" size={18} /></span><b>{stats.totalMessages}</b><small>{t('adminTotalMessages')}</small></article>
        <article className="admin-kpi-card"><span className="kpi-icon"><Icon name="spark" size={18} /></span><b>{stats.totalVolume.toLocaleString(lang)}</b><small>{t('adminShopVolume')} · {stats.totalSales} sales</small></article>
      </div>

      <div className="admin-overview-panels">
        <section className="admin-panel-card">
          <div className="admin-card-head"><h3>{t('adminUsers')}</h3><button className="text-action" onClick={() => setTab('users')}>{t('allItems')}</button></div>
          <div className="admin-mini-list">
            {users.slice(0, 5).map((u) => (
              <div className="admin-mini-row" key={u.id}>
                <Avatar user={u} size="xs" showStatus />
                <div><b>{u.name}</b><small>@{u.username} · {u.sparks} {t('sparks')}</small></div>
                {(() => {
                  const role = normalizeAcademyRole(u);
                  return (
                    <span className={`role-chip ${role}`}>
                      {t(role === 'admin' ? 'roleAdmin' : role === 'mentor' ? 'roleMentor' : role === 'worker' ? 'roleWorker' : 'roleStudent')}
                    </span>
                  );
                })()}
                {hasAura(u.id) && <span className="aura-pill">{u.aura?.tier.toUpperCase()}</span>}
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel-card">
          <div className="admin-card-head"><h3>{t('adminShop')}</h3><button className="text-action" onClick={() => setTab('shop')}>{t('allItems')}</button></div>
          <div className="admin-mini-list">
            {listings.slice(0, 5).map((l) => (
              <div className="admin-mini-row" key={l.id}>
                <span className="admin-kind-dot">{l.kind === 'theme' ? <Palette size={14} /> : l.kind === 'frame' ? <Sparkles size={14} /> : <Award size={14} />}</span>
                <div><b>{l.name}</b><small>{l.price} {t('sparks')} · {l.sales} sales</small></div>
                {l.featured && <span className="aura-pill">{t('featuredBadge')}</span>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>}

    {tab === 'users' && <div className="admin-table-list">
      {users.map((u) => {
        const activeAura = hasAura(u.id) ? u.aura?.tier : null;
        return (
          <div className={`admin-row ${u.suspended ? 'is-suspended' : ''}`} key={u.id}>
            <div className="admin-row-main">
              <Avatar user={u} size="sm" showStatus />
              <div className="admin-row-copy">
                <div className="admin-row-title">
                  <b>{u.name}<VerifiedBadge user={u} size={13} /></b>
                  <small>@{u.username}</small>
                  {(() => {
                    const role = normalizeAcademyRole(u);
                    return (
                      <span className={`role-chip ${role}`}>
                        {t(role === 'admin' ? 'roleAdmin' : role === 'mentor' ? 'roleMentor' : role === 'worker' ? 'roleWorker' : 'roleStudent')}
                      </span>
                    );
                  })()}
                  {activeAura && <span className="aura-pill">ORBIT+ {activeAura.toUpperCase()}</span>}
                  {u.suspended && <span className="danger-pill">{t('adminSuspend')}</span>}
                </div>
                <small>{u.sparks.toLocaleString(lang)} {t('sparks')} · {u.inventory.length} items</small>
              </div>
            </div>
            <div className="admin-row-actions">
              <AdminAuraControl actorId={user.id} target={u} />
              <div className="admin-spark-grant">
                <input
                  type="number"
                  className="field-input admin-spark-input"
                  aria-label={t('customAmount')}
                  value={sparkAmount}
                  onChange={(e) => setSparkAmount(e.target.value)}
                  min={-99999}
                  max={99999}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => {
                    const n = parseInt(sparkAmount, 10);
                    if (!Number.isFinite(n) || n === 0) return;
                    void Promise.resolve(adminAdjustSparks(user.id, u.id, n))
                      .then(() => tell(`${n > 0 ? `+${n}` : n} ${t('sparks')}`, 'good'))
                      .catch(() => tell(t('err.generic'), 'bad'));
                  }}
                >
                  {t('grantBtn')}
                </button>
              </div>
              {u.id !== user.id && <>
                <button type="button" className="btn btn-outline btn-small" onClick={() => { setGiftTarget(u); setGiftListingId(Object.values(db.listings).find((item) => !item.removed && (!user.serverBacked || (item.remote && u.serverBacked)))?.id ?? ''); }}><Icon name="gift" size={14} />{t('adminGift')}</button>
                <select
                  className="sort-select"
                  aria-label="Role"
                  value={normalizeAcademyRole(u)}
                  onChange={(e) => {
                    const next = e.target.value as AcademyRole;
                    void Promise.resolve(adminSetUserRole(user.id, u.id, next))
                      .then(() => tell(t('memberRoleUpdated'), 'good'))
                      .catch(() => tell(t('err.generic'), 'bad'));
                  }}
                >
                  <option value="student">{t('roleStudent')}</option>
                  <option value="mentor">{t('roleMentor')}</option>
                  <option value="worker">{t('roleWorker')}</option>
                  <option value="admin">{t('roleAdmin')}</option>
                </select>
                <button className={`btn btn-small ${u.suspended ? 'btn-outline' : 'btn-danger-outline'}`} onClick={() => { adminToggleSuspended(user.id, u.id); tell(t('presenceUpdated'), 'good'); }}>{u.suspended ? t('adminUnsuspend') : t('adminSuspend')}</button>
                <button type="button" className="icon-btn danger-ghost" title={t('deleteAccount')} aria-label={t('deleteAccount')} onClick={() => setDeleteUserTarget(u)}><Trash2 size={14} /></button>
              </>}
            </div>
          </div>
        );
      })}
    </div>}

    {tab === 'hubs' && <div className="admin-table-list">
      {hubs.map((h) => (
        <div className="admin-row" key={h.id}>
          <div className="admin-row-main">
            <span className="hub-side-symbol" style={{ '--hub-hue': h.hue } as React.CSSProperties}>{h.emoji}</span>
            <div className="admin-row-copy">
              <div className="admin-row-title"><b>{h.name}</b><span className="aura-pill">{h.public ? t('publicHub') : t('privateHub')}</span>{h.adminLocked && <span className="danger-pill">{t('hubLocked')}</span>}</div>
              <small>{Object.keys(h.members).length} {t('members').toLowerCase()} · {h.rooms.length} {t('rooms').toLowerCase()} · {db.users[h.ownerId]?.name ?? 'OrbitMc'}</small>
            </div>
          </div>
          <div className="admin-row-actions">
            {h.members[user.id] && <button className="btn btn-outline btn-small" onClick={() => onOpenHub(h)}>{t('viewHub')}</button>}
            {!h.remote && <button className="btn btn-ghost btn-small" onClick={() => { adminToggleHubPublic(user.id, h.id); tell(t('hubUpdated'), 'good'); }}>{h.public ? t('adminMakePrivate') : t('adminMakePublic')}</button>}
            <button className={`btn btn-small ${h.adminLocked ? 'btn-outline' : 'btn-danger-outline'}`} onClick={() => {
              void adminSetHubLocked(user.id, h.id, !h.adminLocked)
                .then(() => tell(t(h.adminLocked ? 'hubUnlocked' : 'hubLocked'), 'good'))
                .catch(() => tell(t('err.generic'), 'bad'));
            }}>{t(h.adminLocked ? 'unlockHub' : 'lockHub')}</button>
          </div>
        </div>
      ))}
      {hubs.length === 0 && <p className="subtle-empty">{t('noPublicHubs')}</p>}
    </div>}

    {tab === 'shop' && <div className="admin-table-list">
      {listings.map((l) => (
        <div className={`admin-row ${l.removed ? 'is-suspended' : ''}`} key={l.id}>
          <div className="admin-row-main">
            <span className="admin-kind-dot">{l.kind === 'theme' ? <Palette size={14} /> : l.kind === 'frame' ? <Sparkles size={14} /> : <Award size={14} />}</span>
            <div className="admin-row-copy">
              <div className="admin-row-title">
                <b>{l.name}</b>
                <span className="aura-pill">{t(l.kind)}</span>
                {l.featured && <span className="aura-pill">{t('featuredBadge')}</span>}
                {l.removed && <span className="danger-pill">{t('removeListing')}</span>}
              </div>
              <small>{l.price} {t('sparks')} · {l.sales} sales · {db.users[l.sellerId]?.name ?? 'Orbit Studio'}</small>
            </div>
          </div>
          <div className="admin-row-actions">
            {!l.remote && <button className="btn btn-outline btn-small" onClick={() => { adminToggleListingFeatured(user.id, l.id); tell(t('presenceUpdated'), 'good'); }}>{l.featured ? t('adminUnfeature') : t('adminFeature')}</button>}
            <button className={`btn btn-small ${l.removed ? 'btn-primary' : 'btn-danger-outline'}`} onClick={() => {
              void adminSetListingRemoved(user.id, l.id, !l.removed)
                .then(() => tell(t(l.removed ? 'assetRestored' : 'assetDisabled'), 'good'))
                .catch(() => tell(t('err.generic'), 'bad'));
            }}>{t(l.removed ? 'adminRestore' : 'disableAsset')}</button>
          </div>
        </div>
      ))}
    </div>}

    {tab === 'system' && <div className="admin-system-grid">
      <section className="admin-panel-card">
        <h3>{t('storage')}</h3>
        <p className="admin-system-stat">{storageText} / {storageLimitText}</p>
        <div className="admin-storage-bar"><span style={{ width: `${storageLimit ? Math.min(100, Math.round((bytes / storageLimit) * 100)) : Math.min(100, Math.round((bytes / 1_800_000) * 100))}%` }} /></div>
        <small>{t(dbApi.usesIndexedDB() ? 'storageExpandedHelp' : 'storageFallbackHelp')}</small>
        <div className="admin-system-actions">
          <button className="btn btn-primary btn-small" onClick={runCheck}><Icon name="shield" size={14} />{t('adminHealthCheck')}</button>
          <button className="btn btn-outline btn-small" onClick={() => {
            const blob = new Blob([dbApi.exportJSON(user)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = `orbitmc-admin-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 800);
            tell(t('exportDone'), 'good');
          }}><Icon name="download" size={14} />{t('exportData')}</button>
        </div>
      </section>
      <section className="admin-panel-card">
        <h3>Orbit+ &amp; Sync</h3>
        <p>{user.serverBacked ? t('hubsLiveNotice') : t('demoModeBadge')}</p>
        <p className="admin-sync-pill"><Icon name="check" size={14} />{t('adminHealthOk')} · {stats.auraUsers} Orbit+ active</p>
      </section>
    </div>}

    <Modal open={!!deleteUserTarget} onClose={() => setDeleteUserTarget(null)} title={t('deleteAccount')} subtitle={deleteUserTarget ? t('deleteAccountConfirm', { name: deleteUserTarget.username }) : ''} size="sm">
      <div className="modal-actions">
        <button className="btn btn-secondary" onClick={() => setDeleteUserTarget(null)}>{t('cancel')}</button>
        <button className="btn btn-danger" onClick={() => {
          if (!deleteUserTarget) return;
          const deletedId = deleteUserTarget.id;
          void Promise.resolve(adminDeleteUser(user.id, deletedId))
            .then(() => { resetContactState(user.id, deletedId); setDeleteUserTarget(null); tell(t('contactNameReset'), 'good'); })
            .catch(() => tell(t('err.generic'), 'bad'));
        }}>{t('delete')}</button>
      </div>
    </Modal>

    <Modal open={!!giftTarget} onClose={() => setGiftTarget(null)} title={t('adminGift')} subtitle={giftTarget ? `${giftTarget.name} · @${giftTarget.username}` : ''} size="sm">
      <div className="stack-form">
        <div className="field-label"><span>{t('adminGiftChoose')}</span>
          {giftListings.length ? <div className="admin-gift-choices" role="group" aria-label={t('adminGiftChoose')}>
            {giftListings.map((item) => {
              const name = lang === 'uz' ? item.nameUz ?? item.name : lang === 'ru' ? item.nameRu ?? item.name : item.name;
              const selected = giftListingId === item.id;
              return <button type="button" className={`admin-gift-choice ${selected ? 'selected' : ''}`} key={item.id} onClick={() => setGiftListingId(item.id)} aria-pressed={selected}>
                <AdminGiftArtwork listing={item} />
                <span className="admin-gift-choice-copy"><b>{name}</b><small>{t(item.kind)}</small></span>
                {selected && <Check size={16} aria-hidden="true" />}
              </button>;
            })}
          </div> : <div className="inline-empty"><p>{t('noResults')}</p></div>}
        </div>
        <p className="subtle-empty">{t('adminGiftHint')}</p>
        <label className="field-label">
          <span>{t('giftMessageLabel')}</span>
          <textarea className="field-input field-textarea" rows={2} maxLength={240} value={giftNote} onChange={(e) => setGiftNote(e.target.value)} placeholder={t('giftMessagePlaceholder')} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setGiftTarget(null)}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={!giftTarget || !giftListings.some((item) => item.id === giftListingId)} onClick={() => {
            if (!giftTarget || !giftListingId) return;
            void adminGiftListing(user.id, giftTarget.id, giftListingId, giftNote)
              .then(() => { setGiftTarget(null); setGiftNote(''); tell(t('giftSent'), 'good'); })
              .catch((e) => tell(e instanceof AppError ? t(e.key) : t('err.generic'), 'bad'));
          }}><Icon name="gift" size={14} />{t('adminGiftSend')}</button>
        </div>
      </div>
    </Modal>
  </div>;
}
