import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Award, Check, Crown, Gift, Layers, Moon, Orbit, Package, Palette,
  Plus, RotateCw, Sparkles, Sun, Type, UploadCloud, Wand2, ZoomIn, ZoomOut,
} from 'lucide-react';
import type { DB, FrameMotion, GradientStyle, ListingKind, MotionSpeed, User } from '../data/types';
import { createListing, equipListing, hasAura, updateBadgeListing } from '../data/market';
import { awardBadgeToUser, canAwardBadges, canCreateBadges, isAdminUser, isWorkerUser } from '../data/admin';
import { CHAT_FONTS, MESSAGE_EFFECTS } from '../config';
import { buildBannerFlowCss, buildGradientCss, frameMotionClass, frameSpeedDuration, GRADIENT_PRESETS } from '../lib/gradient';
import { useI18n } from '../i18n';
import { Avatar } from './Avatar';
import { Modal } from './Modal';
import { tell } from './Toast';
import { AppError } from '../data/errors';
import { VECTOR_BADGES, VectorBadge, VerifiedBadge } from './VectorAssets';

const THEME_PRESETS = [
  { name: 'Astral Indigo', dark: true, bg: '#0d1019', panel: '#141826', raised: '#1d2336', line: '#2e3754', accent: '#7c6cff' },
  { name: 'Volcanic Night', dark: true, bg: '#110d12', panel: '#19141b', raised: '#241c27', line: '#3b2e40', accent: '#ff5b2e' },
  { name: 'Cyber Mint', dark: true, bg: '#0a1412', panel: '#101f1c', raised: '#182d29', line: '#284741', accent: '#2fd39f' },
  { name: 'Nordic Frost', dark: true, bg: '#0c131d', panel: '#121c2b', raised: '#1b283d', line: '#2b3e5c', accent: '#38bdf8' },
  { name: 'Warm Paper', dark: false, bg: '#f6f3ec', panel: '#ece7dd', raised: '#ffffff', line: '#d8d1c5', accent: '#e8532a' },
];

const BADGE_PALETTES = [
  { background: '#6d28d9', foreground: '#ffffff', border: '#c4b5fd' },
  { background: '#0369a1', foreground: '#f0f9ff', border: '#7dd3fc' },
  { background: '#15803d', foreground: '#f0fdf4', border: '#86efac' },
  { background: '#b45309', foreground: '#fffbeb', border: '#fcd34d' },
  { background: '#be123c', foreground: '#fff1f2', border: '#fda4af' },
  { background: '#1e293b', foreground: '#f8fafc', border: '#94a3b8' },
];

type StudioLayer = 'frame' | 'theme' | 'badge' | 'typography' | 'stickers' | 'bundle';

export function StudioView({ user, db, onBackToShop }: { user: User; db: DB; onBackToShop: () => void }) {
  const { t } = useI18n();
  const isPro = hasAura(user.id);
  const isAdmin = isAdminUser(user);
  const isWorker = isWorkerUser(user);
  const canUseStudio = isPro || isAdmin || isWorker || canCreateBadges(user);
  const canAward = canAwardBadges(user);

  const [activeLayer, setActiveLayer] = useState<StudioLayer>(isAdmin || isWorker ? 'badge' : 'frame');
  const [canvasDark, setCanvasDark] = useState(true);
  const [zoom, setZoom] = useState(100);

  // Common metadata
  const [editingBadgeId, setEditingBadgeId] = useState<string | null>(null);
  const [name, setName] = useState('Nova Obsidian');
  const [about, setAbout] = useState('Crafted in Orbit Studio Workbench.');
  const [priceInput, setPriceInput] = useState('120');

  // Bundle toggles
  const [includeTheme, setIncludeTheme] = useState(true);
  const [includeFrame, setIncludeFrame] = useState(true);
  const [includeBadge, setIncludeBadge] = useState(true);
  const [includeStickers, setIncludeStickers] = useState(true);

  // Theme state
  const [dark, setDark] = useState(true);
  const [bg, setBg] = useState('#0d1019');
  const [panel, setPanel] = useState('#141826');
  const [raised, setRaised] = useState('#1d2336');
  const [line, setLine] = useState('#2e3754');
  const [accent, setAccent] = useState('#7c6cff');

  // Frame state
  const [frameA, setFrameA] = useState('#ff5b2e');
  const [frameB, setFrameB] = useState('#8b5cf6');
  const [frameC, setFrameC] = useState('#38bdf8');
  const [useThird, setUseThird] = useState(true);
  const [angle, setAngle] = useState(135);
  const [gradStyle, setGradStyle] = useState<GradientStyle>('conic');
  const [motion, setMotion] = useState<FrameMotion>('spin');
  const [speed, setSpeed] = useState<MotionSpeed>('normal');

  // Badge state
  const [badgeLabel, setBadgeLabel] = useState('MENTOR');
  const [badgeBg, setBadgeBg] = useState(BADGE_PALETTES[0].background);
  const [badgeFg, setBadgeFg] = useState(BADGE_PALETTES[0].foreground);
  const [badgeBorder, setBadgeBorder] = useState(BADGE_PALETTES[0].border);

  // Typography / Discord-Telegram Preview Flex
  const [previewFont, setPreviewFont] = useState<'sans' | 'display' | 'mono' | 'serif'>(user.chatFont ?? 'sans');
  const [previewEffect, setPreviewEffect] = useState<'none' | 'glow' | 'aurora' | 'ember'>(user.messageEffect ?? 'glow');
  const [previewMessage, setPreviewMessage] = useState('Welcome to the academy sprint 🚀');

  // Stickers state
  const [stickers, setStickers] = useState<string[]>(VECTOR_BADGES.slice(0, 6).map((b) => b.id));
  const [busy, setBusy] = useState(false);

  // Award badge modal
  const [awardOpen, setAwardOpen] = useState(false);
  const [awardQuery, setAwardQuery] = useState('');
  const [awardNote, setAwardNote] = useState('');
  const [awardBusy, setAwardBusy] = useState(false);

  const myBadges = useMemo(
    () => Object.values(db.listings).filter((l) => !l.removed && l.kind === 'badge' && (isAdmin || l.sellerId === user.id || user.inventory.includes(l.id))),
    [db.listings, isAdmin, user.id, user.inventory],
  );
  const recipients = useMemo(
    () => Object.values(db.users)
      .filter((p) => p.id !== user.id && p.id !== 'orbit-studio' && !p.bot && !isWorkerUser(p))
      .filter((p) => `${p.name} ${p.username}`.toLowerCase().includes(awardQuery.trim().toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [db.users, user.id, awardQuery],
  );

  const frameDraft = {
    colors: useThird ? [frameA, frameB, frameC] : [frameA, frameB],
    spin: motion !== 'none',
    angle,
    style: gradStyle,
    motion,
    speed,
  };

  const publishKind: ListingKind =
    activeLayer === 'bundle' ? 'bundle'
      : activeLayer === 'badge' ? 'badge'
        : activeLayer === 'theme' ? 'theme'
          : activeLayer === 'stickers' ? 'stickers'
            : 'frame';

  const loadExistingBadge = (badgeId: string | null) => {
    setEditingBadgeId(badgeId);
    setActiveLayer('badge');
    if (!badgeId) {
      setName('Academy Badge');
      setAbout('Official recognition badge created in Orbit Studio.');
      setPriceInput('90');
      setBadgeLabel('MENTOR');
      setBadgeBg(BADGE_PALETTES[0].background);
      setBadgeFg(BADGE_PALETTES[0].foreground);
      setBadgeBorder(BADGE_PALETTES[0].border);
      return;
    }
    const item = db.listings[badgeId];
    if (!item) return;
    setName(item.name);
    setAbout(item.about);
    setPriceInput(String(item.price));
    setBadgeLabel(item.badge?.label ?? item.name.slice(0, 12));
    setBadgeBg(item.badge?.background ?? BADGE_PALETTES[0].background);
    setBadgeFg(item.badge?.foreground ?? BADGE_PALETTES[0].foreground);
    setBadgeBorder(item.badge?.border ?? BADGE_PALETTES[0].border);
  };

  const publish = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!canUseStudio || busy) return;
    const parsedPrice = Math.max(10, Math.min(9999, parseInt(priceInput, 10) || 120));
    setPriceInput(String(parsedPrice));
    setBusy(true);
    try {
      if (publishKind === 'badge' && editingBadgeId) {
        await updateBadgeListing(user.id, editingBadgeId, {
          name: name.trim(),
          about: about.trim(),
          price: parsedPrice,
          badge: { label: badgeLabel.trim(), background: badgeBg, foreground: badgeFg, border: badgeBorder },
        });
        tell(t('badgeDesignSaved'), 'good');
      } else {
        const created = await createListing({
          userId: user.id,
          kind: publishKind,
          name: name.trim(),
          about: about.trim(),
          price: parsedPrice,
          theme: (publishKind === 'theme' || (publishKind === 'bundle' && includeTheme)) ? { dark, bg, panel, raised, line, accent } : undefined,
          frame: (publishKind === 'frame' || (publishKind === 'bundle' && includeFrame)) ? frameDraft : undefined,
          badge: (publishKind === 'badge' || (publishKind === 'bundle' && includeBadge)) ? { label: badgeLabel.trim(), background: badgeBg, foreground: badgeFg, border: badgeBorder } : undefined,
          stickers: (publishKind === 'stickers' || (publishKind === 'bundle' && includeStickers)) ? stickers : undefined,
        });
        if (publishKind === 'badge') {
          setEditingBadgeId(created.id);
          tell(t('badgeDesignCreated'), 'good');
        } else {
          tell(t('listingCreated'), 'good');
          onBackToShop();
        }
      }
    } catch (err) {
      tell(err instanceof AppError ? t(err.key) : t('err.generic'), 'bad');
    } finally {
      setBusy(false);
    }
  };

  const awardNow = async (recipientId: string) => {
    if (!editingBadgeId || awardBusy) return;
    setAwardBusy(true);
    try {
      await awardBadgeToUser(user.id, recipientId, editingBadgeId, awardNote);
      tell(t('badgeAwarded'), 'good');
      setAwardNote('');
      setAwardOpen(false);
    } catch (err) {
      tell(err instanceof AppError ? t(err.key) : t('err.generic'), 'bad');
    } finally {
      setAwardBusy(false);
    }
  };

  if (!canUseStudio) {
    return (
      <div className="page-content">
        <div className="inline-empty" style={{ minHeight: 340 }}>
          <div className="empty-mark"><Crown size={24} /></div>
          <h2>{t('studioPlatform')}</h2>
          <p>{t('studioSubRequired')}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.dispatchEvent(new CustomEvent('orbit:nav', { detail: 'aura' }))}>
            <Crown size={15} /> {t('aura')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="figma-studio">
      {/* Top Studio Toolbar */}
      <header className="figma-toolbar">
        <div className="figma-toolbar-left">
          <button type="button" className="btn btn-ghost btn-small" onClick={onBackToShop}>
            <Orbit size={15} /> {t('bazaar')}
          </button>
          <span className="figma-divider" />
          <div className="figma-file-title">
            <strong>Orbit Studio</strong>
            <small>{editingBadgeId && activeLayer === 'badge' ? `Editing: ${name}` : `New ${activeLayer}`}</small>
          </div>
        </div>

        <div className="figma-tool-tabs" role="tablist" aria-label="Studio tools">
          {([
            { id: 'frame', label: t('frames'), Icon: Crown },
            { id: 'badge', label: t('badge'), Icon: Award },
            { id: 'theme', label: t('themes'), Icon: Palette },
            { id: 'typography', label: 'Text', Icon: Type },
            { id: 'stickers', label: t('stickers'), Icon: Sparkles },
            { id: 'bundle', label: t('bundle'), Icon: Package },
          ] as const).map(({ id, label, Icon: TabIcon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeLayer === id}
              className={activeLayer === id ? 'active' : ''}
              onClick={() => setActiveLayer(id)}
            >
              <TabIcon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="figma-toolbar-right">
          <button type="button" className="icon-btn" title="Toggle canvas theme" onClick={() => setCanvasDark((v) => !v)}>
            {canvasDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <div className="figma-zoom-pill">
            <button type="button" onClick={() => setZoom((z) => Math.max(75, z - 10))} aria-label="Zoom out"><ZoomOut size={13} /></button>
            <span>{zoom}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(130, z + 10))} aria-label="Zoom in"><ZoomIn size={13} /></button>
          </div>
          {activeLayer === 'badge' && editingBadgeId && canAward && (
            <button type="button" className="btn btn-outline btn-small" onClick={() => setAwardOpen(true)}>
              <Gift size={14} /> <span>{t('awardBadgeBtn')}</span>
            </button>
          )}
          <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void publish()}>
            <UploadCloud size={14} />
            <span>{busy ? t('loading') : editingBadgeId && activeLayer === 'badge' ? t('badgeSave') : t('listingSubmit')}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Figma Layout */}
      <div className="figma-workspace">
        {/* Left: Layers & Badges */}
        <aside className="figma-left-panel">
          <div className="figma-panel-section">
            <div className="figma-panel-head"><Layers size={13} /> <span>Layers</span></div>
            <div className="figma-layer-list">
              {([
                { id: 'frame', title: 'Avatar Frame & Banner', meta: gradStyle },
                { id: 'badge', title: 'Profile Badge', meta: badgeLabel || 'Badge' },
                { id: 'theme', title: 'Card & App Theme', meta: dark ? 'Dark' : 'Light' },
                { id: 'typography', title: 'Font & Message Glow', meta: previewFont },
                { id: 'stickers', title: 'Vector Asset Pack', meta: `${stickers.length} items` },
                { id: 'bundle', title: 'All-in-One Bundle', meta: 'Sell all together' },
              ] as const).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  className={`figma-layer-item ${activeLayer === layer.id ? 'active' : ''}`}
                  onClick={() => setActiveLayer(layer.id)}
                >
                  <b>{layer.title}</b>
                  <small>{layer.meta}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="figma-panel-section">
            <div className="figma-panel-head">
              <span><Award size={13} /> {t('badgeCollection')}</span>
              <button type="button" className="figma-mini-add" title={t('badgeNew')} onClick={() => loadExistingBadge(null)}>
                <Plus size={13} />
              </button>
            </div>
            <div className="figma-badge-list">
              {myBadges.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`figma-badge-item ${editingBadgeId === item.id && activeLayer === 'badge' ? 'active' : ''}`}
                  onClick={() => loadExistingBadge(item.id)}
                >
                  <span className="badge-choice-mini" style={{ '--badge-bg': item.badge?.background, '--badge-fg': item.badge?.foreground, '--badge-border': item.badge?.border } as CSSProperties}>✦</span>
                  <span>
                    <b>{item.badge?.label ?? item.name}</b>
                    <small>{item.name}</small>
                  </span>
                  {user.badge === item.id && <Check size={13} />}
                </button>
              ))}
              {myBadges.length === 0 && <p className="figma-empty-hint">{t('badgeCollectionEmpty')}</p>}
            </div>
          </div>
        </aside>

        {/* Center: Live Dot-Grid Canvas */}
        <section className={`figma-canvas ${canvasDark ? 'is-dark' : 'is-light'}`}>
          <div className="figma-artboard" style={{ transform: `scale(${zoom / 100})` }}>
            <div
              className="figma-profile-board"
              style={{
                '--board-bg': activeLayer === 'theme' ? bg : canvasDark ? '#111420' : '#ffffff',
                '--board-panel': activeLayer === 'theme' ? panel : canvasDark ? '#171b2b' : '#f4f2ec',
                '--board-line': activeLayer === 'theme' ? line : canvasDark ? '#2a324d' : '#ded8cc',
                '--board-accent': activeLayer === 'theme' ? accent : '#7c6cff',
                '--board-ink': (activeLayer === 'theme' ? dark : canvasDark) ? '#f1f5f9' : '#1e293b',
              } as CSSProperties}
            >
              {/* Banner */}
              <div
                className={`figma-board-banner banner-animated ${frameMotionClass(frameDraft)}`}
                style={{
                  backgroundImage: buildBannerFlowCss(frameDraft),
                  backgroundSize: motion !== 'none' ? '200% 100%' : undefined,
                  '--frame-speed': frameSpeedDuration(speed),
                } as CSSProperties}
                onClick={() => setActiveLayer('frame')}
              />

              {/* Profile Header */}
              <div className="figma-board-head">
                <button type="button" className="figma-board-avatar-hit" onClick={() => setActiveLayer('frame')}>
                  <div className="frame-preview-clean">
                    <span
                      className={`frame-halo-ring ${frameMotionClass(frameDraft)}`}
                      style={{
                        '--frame-a': frameA,
                        '--frame-b': frameB,
                        '--frame-grad': buildGradientCss(frameDraft),
                        '--frame-speed': frameSpeedDuration(speed),
                      } as CSSProperties}
                    />
                    <span className="frame-face-clean" style={{ backgroundImage: user.avatar ? `url(${user.avatar})` : undefined }}>
                      {user.avatar ? '' : user.name.slice(0, 1).toUpperCase()}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  className="shop-badge-preview"
                  style={{ '--badge-bg': badgeBg, '--badge-fg': badgeFg, '--badge-border': badgeBorder } as CSSProperties}
                  onClick={() => setActiveLayer('badge')}
                >
                  <span className="shop-badge-star">✦</span>
                  {badgeLabel.trim() || 'BADGE'}
                </button>
              </div>

              <div className="figma-board-identity" onClick={() => setActiveLayer('typography')}>
                <strong className={`font-${previewFont}`}>
                  {user.name} <VerifiedBadge user={user} size={14} />
                </strong>
                <small>@{user.username} · {name || 'Untitled Asset'}</small>
              </div>

              {/* Chat Bubble Live Preview */}
              <div className="figma-board-chat" onClick={() => setActiveLayer('typography')}>
                <div className={`figma-chat-bubble message-text font-${previewFont} ${previewEffect === 'none' ? '' : `effect-${previewEffect}`}`}>
                  {previewMessage}
                </div>
              </div>

              {/* Vector Stickers Strip */}
              {(activeLayer === 'stickers' || (activeLayer === 'bundle' && includeStickers)) && (
                <div className="figma-board-stickers">
                  {stickers.slice(0, 6).map((id, idx) => (
                    <VectorBadge key={`${id}-${idx}`} id={id} size="md" />
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="figma-canvas-caption">
            <Wand2 size={12} /> Click any element on the canvas to inspect &amp; customize
          </div>
        </section>

        {/* Right: Inspector */}
        <aside className="figma-right-panel">
          <form className="figma-inspector" onSubmit={(e) => void publish(e)}>
            <div className="figma-panel-section">
              <div className="figma-panel-head"><span>Asset Metadata</span></div>
              <label className="field-label">{t('listingName')}
                <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
              </label>
              <label className="field-label">{t('listingAbout')}
                <textarea className="field-input field-textarea" rows={2} value={about} onChange={(e) => setAbout(e.target.value)} maxLength={160} />
              </label>
              <label className="field-label">{t('listingPrice')}
                <input
                  className="field-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="10 - 9999"
                  value={priceInput}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 4);
                    setPriceInput(clean);
                  }}
                />
              </label>
            </div>

            {activeLayer === 'bundle' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>All-in-One Bundle</span></div>
                <p className="figma-empty-hint">Design every piece in the tabs above, then sell them all together as one bundle listing.</p>
                <div className="figma-bundle-checks">
                  <label className="creator-motion"><input type="checkbox" checked={includeFrame} onChange={(e) => setIncludeFrame(e.target.checked)} /><span>{t('frames')}</span></label>
                  <label className="creator-motion"><input type="checkbox" checked={includeBadge} onChange={(e) => setIncludeBadge(e.target.checked)} /><span>{t('badge')} ({badgeLabel || 'BADGE'})</span></label>
                  <label className="creator-motion"><input type="checkbox" checked={includeTheme} onChange={(e) => setIncludeTheme(e.target.checked)} /><span>{t('themes')}</span></label>
                  <label className="creator-motion"><input type="checkbox" checked={includeStickers} onChange={(e) => setIncludeStickers(e.target.checked)} /><span>{t('stickers')} ({stickers.length})</span></label>
                </div>
                <div className="figma-bundle-shortcuts">
                  <button type="button" className="btn btn-outline btn-small" onClick={() => setActiveLayer('frame')}>{t('frames')}</button>
                  <button type="button" className="btn btn-outline btn-small" onClick={() => setActiveLayer('badge')}>{t('badge')}</button>
                  <button type="button" className="btn btn-outline btn-small" onClick={() => setActiveLayer('theme')}>{t('themes')}</button>
                  <button type="button" className="btn btn-outline btn-small" onClick={() => setActiveLayer('stickers')}>{t('stickers')}</button>
                </div>
              </div>
            )}

            {activeLayer === 'frame' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>Frame &amp; Banner</span></div>
                <div className="preset-row">
                  {GRADIENT_PRESETS.map((p) => (
                    <button key={p.name} type="button" className="preset-chip" onClick={() => {
                      setFrameA(p.colors[0]);
                      setFrameB(p.colors[1]);
                      if (p.colors[2]) { setFrameC(p.colors[2]); setUseThird(true); } else setUseThird(false);
                      setAngle(p.angle); setGradStyle(p.style); setMotion(p.motion);
                    }}>
                      <span className="preset-dot" style={{ background: `linear-gradient(135deg, ${p.colors.join(', ')})` }} />
                      {p.name}
                    </button>
                  ))}
                </div>
                <div className="custom-color-grid">
                  <label className="color-pick-tile"><input type="color" value={frameA} onChange={(e) => setFrameA(e.target.value)} />A</label>
                  <label className="color-pick-tile"><input type="color" value={frameB} onChange={(e) => setFrameB(e.target.value)} />B</label>
                  {useThird ? (
                    <label className="color-pick-tile"><input type="color" value={frameC} onChange={(e) => setFrameC(e.target.value)} />C</label>
                  ) : (
                    <button type="button" className="color-pick-tile" onClick={() => setUseThird(true)}>+ Stop</button>
                  )}
                  {useThird && <button type="button" className="color-pick-tile" onClick={() => setUseThird(false)}>2</button>}
                </div>
                <div className="segmented-choice">
                  {(['linear', 'conic', 'radial'] as const).map((st) => (
                    <button key={st} type="button" className={gradStyle === st ? 'selected' : ''} onClick={() => setGradStyle(st)}>{st.toUpperCase()}</button>
                  ))}
                </div>
                <div className="angle-control-row">
                  <input type="range" min={0} max={360} step={5} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
                  <button type="button" className="btn btn-outline btn-small" onClick={() => setAngle((a) => (a + 45) % 360)}><RotateCw size={12} /> {angle}°</button>
                </div>
                <div className="segmented-choice">
                  {(['none', 'pulse', 'spin', 'shimmer'] as const).map((m) => (
                    <button key={m} type="button" className={motion === m ? 'selected' : ''} onClick={() => setMotion(m)}>{m.toUpperCase()}</button>
                  ))}
                </div>
                {motion !== 'none' && (
                  <div className="segmented-choice">
                    {(['slow', 'normal', 'fast'] as const).map((sp) => (
                      <button key={sp} type="button" className={speed === sp ? 'selected' : ''} onClick={() => setSpeed(sp)}>{sp.toUpperCase()}</button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeLayer === 'badge' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>Badge Design</span></div>
                <label className="field-label">{t('badgeLabel')}
                  <input className="field-input" value={badgeLabel} maxLength={16} onChange={(e) => setBadgeLabel(e.target.value)} placeholder="MENTOR" />
                </label>
                <div className="badge-studio-colors">
                  <label className="color-pick-tile"><input type="color" value={badgeBg} onChange={(e) => setBadgeBg(e.target.value)} /><span>BG</span></label>
                  <label className="color-pick-tile"><input type="color" value={badgeFg} onChange={(e) => setBadgeFg(e.target.value)} /><span>Text</span></label>
                  <label className="color-pick-tile"><input type="color" value={badgeBorder} onChange={(e) => setBadgeBorder(e.target.value)} /><span>Line</span></label>
                </div>
                <div className="badge-palette-row">
                  {BADGE_PALETTES.map((p) => (
                    <button
                      key={p.background}
                      type="button"
                      className="badge-palette-swatch"
                      style={{ '--badge-bg': p.background, '--badge-fg': p.foreground, '--badge-border': p.border } as CSSProperties}
                      onClick={() => { setBadgeBg(p.background); setBadgeFg(p.foreground); setBadgeBorder(p.border); }}
                    ><span>✦</span></button>
                  ))}
                </div>
                {editingBadgeId && (
                  <button
                    type="button"
                    className="btn btn-outline btn-small btn-full"
                    onClick={() => {
                      try {
                        equipListing(user.id, editingBadgeId);
                        tell(t(user.badge === editingBadgeId ? 'badgeRemoved' : 'badgeEquipped'), 'good');
                      } catch (err) { tell(err instanceof AppError ? t(err.key) : t('err.generic'), 'bad'); }
                    }}
                  >
                    <Sparkles size={13} /> {t(user.badge === editingBadgeId ? 'badgeRemoved' : 'badgeWear')}
                  </button>
                )}
              </div>
            )}

            {activeLayer === 'theme' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>Theme Tokens</span></div>
                <div className="preset-row">
                  {THEME_PRESETS.map((p) => (
                    <button key={p.name} type="button" className="preset-chip" onClick={() => {
                      setDark(p.dark); setBg(p.bg); setPanel(p.panel); setRaised(p.raised); setLine(p.line); setAccent(p.accent);
                    }}>
                      <span className="preset-dot" style={{ background: p.accent }} /> {p.name}
                    </button>
                  ))}
                </div>
                <div className="custom-color-grid">
                  <label className="color-pick-tile"><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />Canvas</label>
                  <label className="color-pick-tile"><input type="color" value={panel} onChange={(e) => setPanel(e.target.value)} />Panel</label>
                  <label className="color-pick-tile"><input type="color" value={raised} onChange={(e) => setRaised(e.target.value)} />Card</label>
                  <label className="color-pick-tile"><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />Accent</label>
                </div>
              </div>
            )}

            {activeLayer === 'typography' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>Typography &amp; Glow</span></div>
                <label className="field-label">{t('chatFontLabel')}
                  <div className="figma-font-grid">
                    {CHAT_FONTS.map((f) => (
                      <button key={f} type="button" className={`figma-font-btn font-${f} ${previewFont === f ? 'active' : ''}`} onClick={() => setPreviewFont(f)}>
                        Aa · {f}
                      </button>
                    ))}
                  </div>
                </label>
                <label className="field-label">{t('messageEffectLabel')}
                  <div className="segmented-choice">
                    {MESSAGE_EFFECTS.map((ef) => (
                      <button key={ef} type="button" className={previewEffect === ef ? 'selected' : ''} onClick={() => setPreviewEffect(ef)}>{ef.toUpperCase()}</button>
                    ))}
                  </div>
                </label>
                <label className="field-label">Preview text
                  <input className="field-input" value={previewMessage} onChange={(e) => setPreviewMessage(e.target.value)} maxLength={120} />
                </label>
              </div>
            )}

            {activeLayer === 'stickers' && (
              <div className="figma-panel-section">
                <div className="figma-panel-head"><span>Sticker Pack ({stickers.length}/12)</span></div>
                <div className="sticker-picker-grid">
                  {VECTOR_BADGES.map((b) => {
                    const picked = stickers.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`sticker-pick-btn ${picked ? 'picked' : ''}`}
                        onClick={() => setStickers((prev) => prev.includes(b.id) ? (prev.length > 6 ? prev.filter((x) => x !== b.id) : prev) : (prev.length < 12 ? [...prev, b.id] : prev))}
                      >
                        <VectorBadge id={b.id} size="md" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </form>
        </aside>
      </div>

      {/* Award Badge Modal with Gift Note */}
      <Modal open={awardOpen} onClose={() => !awardBusy && setAwardOpen(false)} title={t('awardBadgeTitle')} subtitle={editingBadgeId ? `${badgeLabel} · ${name}` : ''} size="sm">
        <div className="new-chat-list">
          <label className="field-label">
            <span>{t('giftMessageLabel')}</span>
            <textarea className="field-input field-textarea" rows={2} maxLength={240} value={awardNote} onChange={(e) => setAwardNote(e.target.value)} placeholder={t('giftMessagePlaceholder')} />
          </label>
          <label className="mini-search"><input autoFocus placeholder={t('search')} value={awardQuery} onChange={(e) => setAwardQuery(e.target.value)} /></label>
          {recipients.map((person) => (
            <button key={person.id} type="button" className="new-chat-contact" disabled={awardBusy || person.inventory.includes(editingBadgeId ?? '')} onClick={() => void awardNow(person.id)}>
              <Avatar user={person} size="sm" showStatus />
              <span><b>{person.name}</b><small>@{person.username}{person.inventory.includes(editingBadgeId ?? '') ? ` · ${t('alreadyOwned')}` : ''}</small></span>
              <Gift size={15} />
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
