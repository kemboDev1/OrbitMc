import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { PromoLogo } from './PromoLogo';

const FONT = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

const cardStyle: React.CSSProperties = {
  background: 'rgba(19, 22, 34, 0.92)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: 28,
  boxShadow: '0 28px 80px rgba(0, 0, 0, 0.58)',
  backdropFilter: 'blur(20px)',
};

const StoryBadge: React.FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: '10px 22px',
      borderRadius: 999,
      border: '1px solid rgba(255, 91, 46, 0.45)',
      background: 'rgba(255, 91, 46, 0.12)',
      color: '#ffab8e',
      fontFamily: MONO,
      fontSize: 19,
      fontWeight: 700,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
    }}
  >
    <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ff5b2e', boxShadow: '0 0 14px #ff5b2e' }} />
    {label}
  </div>
);

const StoryScene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const titlePop = spring({ frame: frame - 14, fps, config: { damping: 16, stiffness: 110 } });
  const subPop = spring({ frame: frame - 28, fps, config: { damping: 16, stiffness: 100 } });
  const exitOpacity = interpolate(frame, [125, 149], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        opacity: exitOpacity,
        padding: '140px 64px',
      }}
    >
      {[420, 640, 860].map((size, idx) => (
        <div
          key={size}
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: '50%',
            border: `1px solid rgba(255, 255, 255, ${0.15 - idx * 0.035})`,
            transform: `scale(${logoPop}) rotate(${frame * (idx % 2 === 0 ? 0.6 : -0.4)}deg)`,
          }}
        />
      ))}

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 34, zIndex: 2 }}>
        <div
          style={{
            transform: `scale(${logoPop}) translateY(${interpolate(logoPop, [0, 1], [40, 0])}px)`,
            filter: 'drop-shadow(0 24px 60px rgba(255, 91, 46, 0.45))',
          }}
        >
          <PromoLogo size={172} spinDeg={frame * 2.5} />
        </div>

        <div style={{ transform: `translateY(${interpolate(titlePop, [0, 1], [35, 0])}px)`, opacity: titlePop }}>
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: '0.28em', color: '#8f96b2', marginBottom: 18 }}>
            ORBITMC PLATFORM
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.035em',
              color: '#f7f5f0',
            }}
          >
            Instant Flow.
            <br />
            Living Communities.
            <br />
            <span
              style={{
                background: 'linear-gradient(90deg, #ff5b2e, #ffbe6b, #9d8cff, #56ccf2)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Crafted to Connect.
            </span>
          </h1>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: 30,
            lineHeight: 1.45,
            color: '#a8afc7',
            maxWidth: 820,
            opacity: subPop,
            transform: `translateY(${interpolate(subPop, [0, 1], [20, 0])}px)`,
          }}
        >
          Messaging, Community Hubs, Creator Shop &amp; Global Payments in 12+ Languages
        </p>
      </div>
    </AbsoluteFill>
  );
};

const StoryScene2Messaging: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const msg1 = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 120 } });
  const msg2 = spring({ frame: frame - 46, fps, config: { damping: 14, stiffness: 120 } });
  const msg3 = spring({ frame: frame - 78, fps, config: { damping: 14, stiffness: 120 } });
  const fadeOut = interpolate(frame, [185, 209], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '130px 64px',
        gap: 44,
        opacity: fadeOut,
      }}
    >
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, opacity: enter }}>
        <StoryBadge label="01 / Real-Time Chat" />
        <h2 style={{ margin: 0, fontSize: 60, fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.03em', color: '#fff' }}>
          Voice Notes, Rich Media &amp; Badges
        </h2>
        <p style={{ margin: 0, fontSize: 26, lineHeight: 1.45, color: '#9fa6be', maxWidth: 860 }}>
          HD audio messages, interactive YouTube embeds, reactions &amp; verified tiers.
        </p>
      </div>

      <div
        style={{
          ...cardStyle,
          width: '100%',
          maxWidth: 920,
          padding: 36,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          transform: `translateY(${interpolate(enter, [0, 1], [40, 0])}px) scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
          opacity: enter,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 20, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'linear-gradient(135deg,#ff5b2e,#8f7dff)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 22 }}>
              K
            </div>
            <div>
              <div style={{ color: '#fff', fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
                KEMBO
                <span style={{ fontSize: 14, padding: '4px 10px', borderRadius: 99, background: 'rgba(139,92,246,0.22)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.5)' }}>NOVA MAX</span>
              </div>
              <div style={{ color: '#46cf91', fontSize: 17 }}>● Online</div>
            </div>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 15, color: '#8f96b2' }}>CLOUD SYNC</span>
        </div>

        <div style={{ opacity: msg1, transform: `translateY(${interpolate(msg1, [0, 1], [24, 0])}px)`, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ padding: '18px 24px', borderRadius: '8px 22px 22px 22px', background: 'rgba(255,255,255,0.07)', color: '#f3f4f6', fontSize: 24, lineHeight: 1.4 }}>
            Welcome to <b>OrbitMc</b>! Voice messages, YouTube embeds &amp; animated frames sync across every device. 🚀
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ padding: '6px 14px', borderRadius: 99, background: 'rgba(255,91,46,0.18)', border: '1px solid rgba(255,91,46,0.45)', color: '#ffb59e', fontSize: 18 }}>🔥 18</span>
            <span style={{ padding: '6px 14px', borderRadius: 99, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#d1d5db', fontSize: 18 }}>✨ 12</span>
          </div>
        </div>

        <div style={{ opacity: msg2, transform: `translateY(${interpolate(msg2, [0, 1], [24, 0])}px)`, alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 18, padding: '18px 24px', borderRadius: '22px 8px 22px 22px', background: 'linear-gradient(135deg, rgba(255,91,46,0.22), rgba(143,125,255,0.18))', border: '1px solid rgba(255,91,46,0.4)' }}>
          <div style={{ width: 46, height: 46, borderRadius: '50%', background: '#ff5b2e', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 20 }}>▶</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 38 }}>
            {Array.from({ length: 22 }).map((_, idx) => {
              const h = 12 + Math.abs(Math.sin(frame * 0.22 + idx * 0.55)) * 26;
              return <span key={idx} style={{ width: 5, height: h, borderRadius: 4, background: idx < ((frame - 46) % 22) ? '#ffbe6b' : 'rgba(255,255,255,0.35)' }} />;
            })}
          </div>
          <span style={{ fontFamily: MONO, fontSize: 19, color: '#fff' }}>0:09</span>
        </div>

        <div style={{ opacity: msg3, transform: `translateY(${interpolate(msg3, [0, 1], [26, 0])}px)`, borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.14)', borderLeft: '5px solid #ff3b30', background: 'rgba(12,14,22,0.95)' }}>
          <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', fontSize: 18, fontWeight: 600 }}>
            <span>▶ YouTube Preview Card</span>
            <span style={{ color: '#ff5b2e' }}>HD</span>
          </div>
          <div style={{ height: 180, background: 'linear-gradient(125deg, #1b1536, #bc4e4e)', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#ff0000', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 28, boxShadow: '0 10px 30px rgba(0,0,0,0.6)' }}>▶</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const StoryScene3Hubs: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 110 } });
  const collapseProgress = interpolate(frame, [65, 95], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const pollFill = interpolate(frame, [25, 110], [0, 81], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [155, 179], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '130px 64px',
        gap: 44,
        opacity: fadeOut,
      }}
    >
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, opacity: enter }}>
        <StoryBadge label="02 / Community Hubs" />
        <h2 style={{ margin: 0, fontSize: 60, fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.03em', color: '#fff' }}>
          Distraction-Free Rooms &amp; Polls
        </h2>
        <p style={{ margin: 0, fontSize: 26, lineHeight: 1.45, color: '#9fa6be', maxWidth: 860 }}>
          Public or invite-only Hubs, live polls, broadcasts &amp; collapsible Rooms sidebar.
        </p>
      </div>

      <div
        style={{
          ...cardStyle,
          width: '100%',
          maxWidth: 920,
          height: 680,
          overflow: 'hidden',
          display: 'flex',
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
        }}
      >
        <div
          style={{
            width: 260 * collapseProgress,
            opacity: collapseProgress,
            overflow: 'hidden',
            background: 'rgba(13, 15, 24, 0.95)',
            borderRight: collapseProgress > 0.05 ? '1px solid rgba(255,255,255,0.1)' : 'none',
            padding: collapseProgress > 0.2 ? '28px 18px' : '28px 0px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            flexShrink: 0,
          }}
        >
          <div style={{ color: '#fff', fontSize: 22, fontWeight: 800, whiteSpace: 'nowrap' }}>🚀 Orbit Hub</div>
          <div style={{ fontFamily: MONO, fontSize: 14, color: '#64748b', letterSpacing: '0.12em', marginTop: 10 }}>ROOMS</div>
          {['# announcements', '# general', '# ideas'].map((r, i) => (
            <div
              key={r}
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: i === 1 ? 'rgba(255,91,46,0.18)' : 'transparent',
                color: i === 1 ? '#fff' : '#94a3b8',
                fontSize: 20,
                fontWeight: i === 1 ? 700 : 500,
                whiteSpace: 'nowrap',
              }}
            >
              {r}
            </div>
          ))}
        </div>

        <div style={{ flex: 1, padding: 34, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 18, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div>
              <div style={{ color: '#fff', fontSize: 28, fontWeight: 800 }}># general</div>
              <div style={{ color: '#94a3b8', fontSize: 18 }}>Broadcasts, threads &amp; polls</div>
            </div>
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                background: collapseProgress > 0.5 ? 'rgba(255,91,46,0.2)' : 'rgba(55,211,155,0.2)',
                border: `1px solid ${collapseProgress > 0.5 ? '#ff5b2e' : '#37d39b'}`,
                color: '#fff',
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              {collapseProgress > 0.5 ? 'Hide Rooms' : 'Hidden ✓'}
            </div>
          </div>

          <div style={{ padding: 28, borderRadius: 20, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ color: '#ffbe6b', fontFamily: MONO, fontSize: 16, fontWeight: 700 }}>LIVE POLL</div>
            <div style={{ color: '#fff', fontSize: 30, fontWeight: 700 }}>Ready to launch globally?</div>
            <div style={{ position: 'relative', height: 64, borderRadius: 14, background: 'rgba(255,255,255,0.06)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pollFill}%`, background: 'linear-gradient(90deg, rgba(255,91,46,0.55), rgba(143,125,255,0.45))' }} />
              <span style={{ position: 'relative', color: '#fff', fontSize: 22, fontWeight: 700 }}>✓ Yes — Ship Worldwide</span>
              <span style={{ position: 'relative', fontFamily: MONO, color: '#fff', fontSize: 22, fontWeight: 700 }}>{Math.round(pollFill)}%</span>
            </div>
            <div style={{ position: 'relative', height: 64, borderRadius: 14, background: 'rgba(255,255,255,0.04)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(0, 100 - pollFill) * 0.45}%`, background: 'rgba(255,255,255,0.08)' }} />
              <span style={{ position: 'relative', color: '#cbd5e1', fontSize: 22 }}>Add custom room presets</span>
              <span style={{ position: 'relative', fontFamily: MONO, color: '#94a3b8', fontSize: 22 }}>{Math.max(0, 100 - Math.round(pollFill))}%</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            {['Owner Roles', 'Invite Codes', 'Pinned Threads'].map((pill) => (
              <span key={pill} style={{ padding: '10px 18px', borderRadius: 99, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#cbd5e1', fontSize: 18, fontWeight: 600 }}>
                {pill}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const StoryScene4ShopXP: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const xpPct = interpolate(frame, [20, 130], [28, 92], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bannerPos = (frame * 2.2) % 200;
  const fadeOut = interpolate(frame, [185, 209], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const frames = [
    { name: 'Noir BMW', colors: '#111216, #9ca3af, #ffffff, #111216', price: '350 Cr' },
    { name: 'Cyber Prism', colors: '#00f5d4, #3aa8ff, #8f7dff, #00f5d4', price: '420 Cr' },
    { name: 'Solar Gold', colors: '#ff5b2e, #ffb84d, #ffe08a, #ff5b2e', price: '280 Cr' },
  ];

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '130px 60px',
        gap: 44,
        opacity: fadeOut,
      }}
    >
      <div style={{ textAlign: 'center', opacity: enter, transform: `translateY(${interpolate(enter, [0, 1], [30, 0])}px)` }}>
        <StoryBadge label="03 / Creator Shop & OrbitXP" />
        <h2 style={{ margin: '18px 0 8px', fontSize: 60, fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.03em', color: '#fff' }}>
          Animated Frames, Banners &amp; Gifts
        </h2>
      </div>

      <div style={{ display: 'flex', gap: 22, opacity: enter, width: '100%', justifyContent: 'center' }}>
        {frames.map((item, i) => (
          <div
            key={item.name}
            style={{
              ...cardStyle,
              width: 292,
              padding: '26px 18px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
              transform: `translateY(${interpolate(enter, [0, 1], [40 + i * 20, 0])}px)`,
            }}
          >
            <div style={{ position: 'relative', width: 132, height: 132, display: 'grid', placeItems: 'center' }}>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: `conic-gradient(from ${frame * 5}deg, ${item.colors})`,
                  boxShadow: '0 0 32px rgba(143, 125, 255, 0.35)',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: 112,
                  height: 112,
                  borderRadius: '50%',
                  background: '#131624',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  fontSize: 40,
                  fontWeight: 800,
                }}
              >
                {item.name[0]}
              </div>
            </div>
            <div style={{ color: '#fff', fontSize: 22, fontWeight: 700, textAlign: 'center' }}>{item.name}</div>
            <div style={{ fontFamily: MONO, fontSize: 17, color: '#ffbe6b', padding: '6px 14px', borderRadius: 99, background: 'rgba(255,190,107,0.14)' }}>
              {item.price}
            </div>
          </div>
        ))}
      </div>

      <div style={{ ...cardStyle, width: '100%', maxWidth: 920, overflow: 'hidden', opacity: enter }}>
        <div
          style={{
            height: 82,
            backgroundImage: 'linear-gradient(90deg, #111216, #ffffff, #111216, #ffffff, #111216)',
            backgroundSize: '200% 100%',
            backgroundPosition: `${bannerPos}% 50%`,
          }}
        />
        <div style={{ padding: '26px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ color: '#ffbe6b', fontSize: 24, fontWeight: 800 }}>🏆 OrbitXP · Lv.7 (Luminary)</div>
            <span style={{ fontFamily: MONO, color: '#46cf91', fontSize: 18 }}>✓ 50 XP · ✓ 100 XP Gifts</span>
          </div>
          <div style={{ height: 14, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ width: `${xpPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#ff5b2e,#ffbe6b,#8f7dff)' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 18 }}>
            <span>1,506 OrbitXP collected</span>
            <span style={{ fontFamily: MONO, color: '#fff' }}>Auto-Milestone Unlocks</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const StoryScene5MonetizeCTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const ctaPop = spring({ frame: frame - 35, fps, config: { damping: 14, stiffness: 120 } });

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '130px 60px',
        gap: 36,
      }}
    >
      <div style={{ textAlign: 'center', opacity: enter }}>
        <StoryBadge label="04 / Global Ready" />
        <h2 style={{ margin: '18px 0 10px', fontSize: 60, fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.03em', color: '#fff' }}>
          Orbit+ &amp; Global Payments
        </h2>
        <p style={{ margin: 0, fontSize: 25, color: '#9fa6be' }}>
          Visa · UnionPay · Stripe · Click · Payme · 12 Languages
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: '100%', maxWidth: 880, opacity: enter, transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})` }}>
        {[
          { tier: 'Core', price: '$2.99', note: '10 Hubs · 200 Daily Credits', accent: '#e69854' },
          { tier: 'Plus', price: '$5.99', note: '25 Hubs · 500 Daily Credits', accent: '#ff5b2e', featured: true },
          { tier: 'Complete', price: '$9.99', note: '100 Hubs · Zero Shop Fees', accent: '#9d8cff' },
        ].map((p) => (
          <div
            key={p.tier}
            style={{
              ...cardStyle,
              padding: '24px 30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderColor: p.featured ? '#ff5b2e' : 'rgba(255,255,255,0.12)',
              boxShadow: p.featured ? '0 20px 60px rgba(255,91,46,0.28)' : cardStyle.boxShadow,
            }}
          >
            <div>
              <div style={{ fontFamily: MONO, fontSize: 17, color: p.accent, fontWeight: 700, textTransform: 'uppercase' }}>{p.tier}</div>
              <div style={{ fontSize: 21, color: '#cbd5e1', marginTop: 6 }}>{p.note}</div>
            </div>
            <div style={{ fontSize: 44, fontWeight: 800, color: '#fff' }}>
              {p.price}<span style={{ fontSize: 19, color: '#94a3b8', fontWeight: 500 }}> /mo</span>
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
          opacity: ctaPop,
          transform: `translateY(${interpolate(ctaPop, [0, 1], [25, 0])}px)`,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', maxWidth: 880 }}>
          {['Visa', 'UnionPay', 'Stripe', 'LemonSqueezy', 'Click', 'Payme', '12+ Languages'].map((tag) => (
            <span
              key={tag}
              style={{
                padding: '10px 20px',
                borderRadius: 99,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.16)',
                color: '#f1f5f9',
                fontSize: 20,
                fontWeight: 600,
              }}
            >
              {tag}
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 8 }}>
          <PromoLogo size={72} spinDeg={frame * 2} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 36, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>OrbitMc</div>
            <div style={{ fontFamily: MONO, fontSize: 21, color: '#ffbe6b' }}>orbitmc.vercel.app</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const OrbitMcPromoVertical: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT,
        backgroundColor: '#090b12',
        backgroundImage: `radial-gradient(circle at ${50 + Math.sin(frame * 0.03) * 14}% ${35 + Math.cos(frame * 0.02) * 10}%, rgba(255, 91, 46, 0.24), transparent 52%), radial-gradient(circle at 80% 80%, rgba(143, 125, 255, 0.2), transparent 50%)`,
        overflow: 'hidden',
      }}
    >
      <Audio src={staticFile('bgm.wav')} volume={0.85} />
      <Sequence from={0} durationInFrames={150}>
        <StoryScene1Hook />
      </Sequence>
      <Sequence from={150} durationInFrames={210}>
        <StoryScene2Messaging />
      </Sequence>
      <Sequence from={360} durationInFrames={180}>
        <StoryScene3Hubs />
      </Sequence>
      <Sequence from={540} durationInFrames={210}>
        <StoryScene4ShopXP />
      </Sequence>
      <Sequence from={750} durationInFrames={210}>
        <StoryScene5MonetizeCTA />
      </Sequence>
    </AbsoluteFill>
  );
};
