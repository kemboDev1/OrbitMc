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
  borderRadius: 24,
  boxShadow: '0 32px 90px rgba(0, 0, 0, 0.55)',
  backdropFilter: 'blur(20px)',
};

const SceneBadge: React.FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: '10px 20px',
      borderRadius: 999,
      border: '1px solid rgba(255, 91, 46, 0.45)',
      background: 'rgba(255, 91, 46, 0.12)',
      color: '#ffab8e',
      fontFamily: MONO,
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
    }}
  >
    <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ff5b2e', boxShadow: '0 0 14px #ff5b2e' }} />
    {label}
  </div>
);

const Scene1Hook: React.FC = () => {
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
        padding: 80,
      }}
    >
      {/* Orbital background rings */}
      {[360, 540, 740].map((size, idx) => (
        <div
          key={size}
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: '50%',
            border: `1px solid rgba(255, 255, 255, ${0.14 - idx * 0.035})`,
            transform: `scale(${logoPop}) rotate(${frame * (idx % 2 === 0 ? 0.6 : -0.4)}deg)`,
          }}
        />
      ))}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 28,
          zIndex: 2,
        }}
      >
        <div
          style={{
            transform: `scale(${logoPop}) translateY(${interpolate(logoPop, [0, 1], [40, 0])}px)`,
            filter: 'drop-shadow(0 20px 55px rgba(255, 91, 46, 0.4))',
          }}
        >
          <PromoLogo size={156} spinDeg={frame * 2.5} />
        </div>

        <div
          style={{
            transform: `translateY(${interpolate(titlePop, [0, 1], [35, 0])}px)`,
            opacity: titlePop,
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: '0.26em', color: '#8f96b2', marginBottom: 14 }}>
            ORBITMC PLATFORM
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 82,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.035em',
              color: '#f7f5f0',
              maxWidth: 1220,
            }}
          >
            Instant Flow. Living Communities.{' '}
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
            color: '#a8afc7',
            opacity: subPop,
            transform: `translateY(${interpolate(subPop, [0, 1], [20, 0])}px)`,
          }}
        >
          Full-Stack Messaging, Community Hubs, Creator Shop &amp; Monetization SaaS
        </p>
      </div>
    </AbsoluteFill>
  );
};

const Scene2Messaging: React.FC = () => {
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
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '70px 100px',
        gap: 60,
        opacity: fadeOut,
      }}
    >
      {/* Left Narrative */}
      <div
        style={{
          width: 620,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          opacity: enter,
          transform: `translateX(${interpolate(enter, [0, 1], [-50, 0])}px)`,
        }}
      >
        <SceneBadge label="01 / Real-Time Chat" />
        <h2 style={{ margin: 0, fontSize: 64, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em', color: '#fff' }}>
          Voice Notes, Rich Media &amp; Verified Tiers
        </h2>
        <p style={{ margin: 0, fontSize: 26, lineHeight: 1.55, color: '#9fa6be' }}>
          Crisp audio messages stored on CDN, interactive YouTube embeds, reactions, replies &amp; 3-tier Admin / Mod / Max badges.
        </p>
        <div style={{ display: 'flex', gap: 14, marginTop: 8 }}>
          {[
            { name: 'Admin', bg: 'linear-gradient(135deg,#f59e0b,#ef4444)' },
            { name: 'Moderator', bg: 'linear-gradient(135deg,#10b981,#06b6d4)' },
            { name: 'Nova Max', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)' },
          ].map((b) => (
            <div
              key={b.name}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 16px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff',
                fontSize: 19,
                fontWeight: 600,
              }}
            >
              <span style={{ width: 18, height: 18, borderRadius: '50%', background: b.bg, display: 'inline-block' }} />
              {b.name}
            </div>
          ))}
        </div>
      </div>

      {/* Right Interactive Chat Mockup */}
      <div
        style={{
          ...cardStyle,
          width: 960,
          height: 720,
          padding: 32,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          transform: `perspective(1200px) rotateY(${interpolate(enter, [0, 1], [14, -4])}deg) scale(${interpolate(enter, [0, 1], [0.92, 1])})`,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 18, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 46, height: 46, borderRadius: '50%', background: 'linear-gradient(135deg,#ff5b2e,#8f7dff)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 20 }}>
              K
            </div>
            <div>
              <div style={{ color: '#fff', fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                KEMBO
                <span style={{ fontSize: 13, padding: '3px 9px', borderRadius: 99, background: 'rgba(139,92,246,0.22)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.5)' }}>NOVA MAX</span>
              </div>
              <div style={{ color: '#46cf91', fontSize: 16 }}>● Online</div>
            </div>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 15, color: '#8f96b2' }}>END-TO-END SYNC</span>
        </div>

        {/* Message 1: Text + Reactions */}
        <div style={{ opacity: msg1, transform: `translateY(${interpolate(msg1, [0, 1], [24, 0])}px)`, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
          <div style={{ padding: '16px 22px', borderRadius: '6px 20px 20px 20px', background: 'rgba(255,255,255,0.07)', color: '#f3f4f6', fontSize: 22 }}>
            Welcome to <b>OrbitMc</b>! Voice messages, YouTube embeds &amp; Shop frames sync everywhere. 🚀
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <span style={{ padding: '6px 12px', borderRadius: 99, background: 'rgba(255,91,46,0.18)', border: '1px solid rgba(255,91,46,0.45)', color: '#ffb59e', fontSize: 17 }}>🔥 18</span>
            <span style={{ padding: '6px 12px', borderRadius: 99, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#d1d5db', fontSize: 17 }}>✨ 12</span>
          </div>
        </div>

        {/* Message 2: Animated Voice Waveform */}
        <div style={{ opacity: msg2, transform: `translateY(${interpolate(msg2, [0, 1], [24, 0])}px)`, alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 16, padding: '16px 22px', borderRadius: '20px 6px 20px 20px', background: 'linear-gradient(135deg, rgba(255,91,46,0.22), rgba(143,125,255,0.18))', border: '1px solid rgba(255,91,46,0.4)' }}>
          <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#ff5b2e', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 18 }}>▶</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 34 }}>
            {Array.from({ length: 24 }).map((_, idx) => {
              const h = 10 + Math.abs(Math.sin(frame * 0.22 + idx * 0.55)) * 24;
              return <span key={idx} style={{ width: 4, height: h, borderRadius: 4, background: idx < ((frame - 46) % 24) ? '#ffbe6b' : 'rgba(255,255,255,0.35)' }} />;
            })}
          </div>
          <span style={{ fontFamily: MONO, fontSize: 17, color: '#fff' }}>0:09</span>
        </div>

        {/* Message 3: YouTube Embed Card */}
        <div style={{ opacity: msg3, transform: `translateY(${interpolate(msg3, [0, 1], [26, 0])}px)`, width: 470, borderRadius: 16, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.14)', borderLeft: '4px solid #ff3b30', background: 'rgba(12,14,22,0.95)' }}>
          <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', fontSize: 16, fontWeight: 600 }}>
            <span>▶ YouTube Preview Card</span>
            <span style={{ color: '#ff5b2e' }}>HD</span>
          </div>
          <div style={{ height: 150, background: 'linear-gradient(125deg, #1b1536, #bc4e4e)', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ff0000', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 26, boxShadow: '0 10px 30px rgba(0,0,0,0.6)' }}>▶</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Scene3Hubs: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 110 } });
  // Smoothly collapse Rooms panel between frames 65..95
  const collapseProgress = interpolate(frame, [65, 95], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const pollFill = interpolate(frame, [25, 110], [0, 78], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [155, 179], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '70px 100px',
        gap: 60,
        opacity: fadeOut,
      }}
    >
      {/* Left Interactive Hub Mockup */}
      <div
        style={{
          ...cardStyle,
          width: 1020,
          height: 700,
          overflow: 'hidden',
          display: 'flex',
          transform: `perspective(1200px) rotateY(${interpolate(enter, [0, 1], [-12, 4])}deg)`,
          opacity: enter,
        }}
      >
        {/* Collapsible Rooms Sidebar */}
        <div
          style={{
            width: 280 * collapseProgress,
            opacity: collapseProgress,
            overflow: 'hidden',
            background: 'rgba(13, 15, 24, 0.95)',
            borderRight: collapseProgress > 0.05 ? '1px solid rgba(255,255,255,0.1)' : 'none',
            padding: collapseProgress > 0.2 ? '26px 18px' : '26px 0px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            flexShrink: 0,
          }}
        >
          <div style={{ color: '#fff', fontSize: 22, fontWeight: 800, whiteSpace: 'nowrap' }}>🚀 Orbit Builders</div>
          <div style={{ fontFamily: MONO, fontSize: 13, color: '#64748b', letterSpacing: '0.12em', marginTop: 10 }}>ROOMS</div>
          {['# announcements', '# general', '# tasks'].map((r, i) => (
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

        {/* Main Room Stage */}
        <div style={{ flex: 1, padding: 34, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div>
              <div style={{ color: '#fff', fontSize: 26, fontWeight: 800 }}># general</div>
              <div style={{ color: '#94a3b8', fontSize: 16 }}>Team chat, broadcasts &amp; live polls</div>
            </div>
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                background: collapseProgress > 0.5 ? 'rgba(255,91,46,0.2)' : 'rgba(55,211,155,0.2)',
                border: `1px solid ${collapseProgress > 0.5 ? '#ff5b2e' : '#37d39b'}`,
                color: '#fff',
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              {collapseProgress > 0.5 ? 'Hide Rooms' : 'Rooms Hidden ✓'}
            </div>
          </div>

          {/* Live Poll Card */}
          <div style={{ padding: 26, borderRadius: 18, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ color: '#ffbe6b', fontFamily: MONO, fontSize: 15, fontWeight: 700 }}>LIVE POLL</div>
            <div style={{ color: '#fff', fontSize: 28, fontWeight: 700 }}>Ready to launch the new SaaS drop?</div>
            <div style={{ position: 'relative', height: 56, borderRadius: 12, background: 'rgba(255,255,255,0.06)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pollFill}%`, background: 'linear-gradient(90deg, rgba(255,91,46,0.5), rgba(143,125,255,0.45))' }} />
              <span style={{ position: 'relative', color: '#fff', fontSize: 21, fontWeight: 700 }}>✓ Yes — Ship Worldwide</span>
              <span style={{ position: 'relative', fontFamily: MONO, color: '#fff', fontSize: 20, fontWeight: 700 }}>{Math.round(pollFill)}%</span>
            </div>
            <div style={{ position: 'relative', height: 56, borderRadius: 12, background: 'rgba(255,255,255,0.04)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(0, 100 - pollFill) * 0.45}%`, background: 'rgba(255,255,255,0.08)' }} />
              <span style={{ position: 'relative', color: '#cbd5e1', fontSize: 21 }}>Add more Hub templates</span>
              <span style={{ position: 'relative', fontFamily: MONO, color: '#94a3b8', fontSize: 20 }}>{Math.max(0, 100 - Math.round(pollFill))}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Narrative */}
      <div style={{ width: 580, display: 'flex', flexDirection: 'column', gap: 22, opacity: enter }}>
        <SceneBadge label="02 / Community Hubs" />
        <h2 style={{ margin: 0, fontSize: 64, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em', color: '#fff' }}>
          Distraction-Free Rooms &amp; Polls
        </h2>
        <p style={{ margin: 0, fontSize: 26, lineHeight: 1.55, color: '#9fa6be' }}>
          Create public or invite-only Hubs, manage owner/mod roles, run announcements, and collapse the Rooms sidebar in one click.
        </p>
      </div>
    </AbsoluteFill>
  );
};

const Scene4ShopXP: React.FC = () => {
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
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 100px',
        gap: 44,
        opacity: fadeOut,
      }}
    >
      <div style={{ textAlign: 'center', opacity: enter, transform: `translateY(${interpolate(enter, [0, 1], [30, 0])}px)` }}>
        <SceneBadge label="03 / Creator Shop &amp; OrbitXP" />
        <h2 style={{ margin: '18px 0 8px', fontSize: 64, fontWeight: 800, letterSpacing: '-0.03em', color: '#fff' }}>
          Animated Gradients, Frames &amp; Milestone Gifts
        </h2>
      </div>

      {/* 3 Spinning Avatar Ring Cards */}
      <div style={{ display: 'flex', gap: 36, opacity: enter }}>
        {frames.map((item, i) => (
          <div
            key={item.name}
            style={{
              ...cardStyle,
              width: 340,
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
              transform: `translateY(${interpolate(enter, [0, 1], [40 + i * 20, 0])}px)`,
            }}
          >
            <div style={{ position: 'relative', width: 146, height: 146, display: 'grid', placeItems: 'center' }}>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: `conic-gradient(from ${frame * 5}deg, ${item.colors})`,
                  boxShadow: '0 0 36px rgba(143, 125, 255, 0.35)',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: 124,
                  height: 124,
                  borderRadius: '50%',
                  background: '#131624',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  fontSize: 44,
                  fontWeight: 800,
                }}
              >
                {item.name[0]}
              </div>
            </div>
            <div style={{ color: '#fff', fontSize: 25, fontWeight: 700 }}>{item.name}</div>
            <div style={{ fontFamily: MONO, fontSize: 18, color: '#ffbe6b', padding: '6px 14px', borderRadius: 99, background: 'rgba(255,190,107,0.14)' }}>
              {item.price}
            </div>
          </div>
        ))}
      </div>

      {/* Flowing Profile Banner + OrbitXP Bar */}
      <div style={{ ...cardStyle, width: 1092, overflow: 'hidden', opacity: enter }}>
        <div
          style={{
            height: 76,
            backgroundImage: 'linear-gradient(90deg, #111216, #ffffff, #111216, #ffffff, #111216)',
            backgroundSize: '200% 100%',
            backgroundPosition: `${bannerPos}% 50%`,
          }}
        />
        <div style={{ padding: '22px 34px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 36 }}>
          <div>
            <div style={{ color: '#ffbe6b', fontSize: 22, fontWeight: 800 }}>🏆 OrbitXP · Lv.7 (Luminary)</div>
            <div style={{ color: '#94a3b8', fontSize: 18, marginTop: 4 }}>Automatic Bonus Gifts unlocked at 50 XP &amp; 100 XP!</div>
          </div>
          <div style={{ flex: 1, maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, color: '#fff', fontSize: 18, marginBottom: 8 }}>
              <span>1,506 XP</span>
              <span style={{ color: '#46cf91' }}>✓ 50 XP · ✓ 100 XP</span>
            </div>
            <div style={{ height: 12, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div style={{ width: `${xpPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#ff5b2e,#ffbe6b,#8f7dff)' }} />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Scene5MonetizeCTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 110 } });
  const ctaPop = spring({ frame: frame - 35, fps, config: { damping: 14, stiffness: 120 } });

  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 100px',
        gap: 38,
      }}
    >
      <div style={{ textAlign: 'center', opacity: enter }}>
        <SceneBadge label="04 / Ready to Monetize" />
        <h2 style={{ margin: '18px 0 10px', fontSize: 66, fontWeight: 800, letterSpacing: '-0.03em', color: '#fff' }}>
          Orbit+ Subscriptions &amp; Credits Checkout
        </h2>
        <p style={{ margin: 0, fontSize: 26, color: '#9fa6be' }}>
          Server-verified Supabase Edge Functions · White-Label Config · Multi-Language (EN / RU / UZ)
        </p>
      </div>

      {/* Pricing Cards Row */}
      <div style={{ display: 'flex', gap: 28, opacity: enter, transform: `scale(${interpolate(enter, [0, 1], [0.92, 1])})` }}>
        {[
          { tier: 'Core', price: '$2.99', note: '10 Hubs · 200 Daily Credits', accent: '#e69854' },
          { tier: 'Plus', price: '$5.99', note: '25 Hubs · 500 Daily Credits', accent: '#ff5b2e', featured: true },
          { tier: 'Complete', price: '$9.99', note: '100 Hubs · Zero Shop Fees', accent: '#9d8cff' },
        ].map((p) => (
          <div
            key={p.tier}
            style={{
              ...cardStyle,
              width: 340,
              padding: '28px 26px',
              borderColor: p.featured ? '#ff5b2e' : 'rgba(255,255,255,0.12)',
              boxShadow: p.featured ? '0 24px 70px rgba(255,91,46,0.28)' : cardStyle.boxShadow,
            }}
          >
            <div style={{ fontFamily: MONO, fontSize: 16, color: p.accent, fontWeight: 700, textTransform: 'uppercase' }}>{p.tier}</div>
            <div style={{ fontSize: 48, fontWeight: 800, color: '#fff', margin: '10px 0 6px' }}>
              {p.price}<span style={{ fontSize: 20, color: '#94a3b8', fontWeight: 500 }}> /mo</span>
            </div>
            <div style={{ fontSize: 19, color: '#cbd5e1' }}>{p.note}</div>
          </div>
        ))}
      </div>

      {/* Payment Rails & Platform Footer */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          opacity: ctaPop,
          transform: `translateY(${interpolate(ctaPop, [0, 1], [25, 0])}px)`,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
          {['Stripe', 'LemonSqueezy', 'Click', 'Payme', 'Supabase Storage', 'PWA + Electron', 'EN · RU · UZ'].map((tag) => (
            <span
              key={tag}
              style={{
                padding: '10px 20px',
                borderRadius: 99,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#f1f5f9',
                fontSize: 19,
                fontWeight: 600,
              }}
            >
              {tag}
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 10 }}>
          <PromoLogo size={64} spinDeg={frame * 2} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 32, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>OrbitMc</div>
            <div style={{ fontFamily: MONO, fontSize: 18, color: '#ffbe6b' }}>orbitmc.vercel.app</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const OrbitMcPromo: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        fontFamily: FONT,
        backgroundColor: '#090b12',
        backgroundImage: `radial-gradient(circle at ${50 + Math.sin(frame * 0.03) * 14}% ${35 + Math.cos(frame * 0.02) * 10}%, rgba(255, 91, 46, 0.22), transparent 52%), radial-gradient(circle at 80% 80%, rgba(143, 125, 255, 0.18), transparent 50%)`,
        overflow: 'hidden',
      }}
    >
      <Audio src={staticFile('bgm.wav')} volume={0.85} />
      <Sequence from={0} durationInFrames={150}>
        <Scene1Hook />
      </Sequence>
      <Sequence from={150} durationInFrames={210}>
        <Scene2Messaging />
      </Sequence>
      <Sequence from={360} durationInFrames={180}>
        <Scene3Hubs />
      </Sequence>
      <Sequence from={540} durationInFrames={210}>
        <Scene4ShopXP />
      </Sequence>
      <Sequence from={750} durationInFrames={210}>
        <Scene5MonetizeCTA />
      </Sequence>
    </AbsoluteFill>
  );
};
