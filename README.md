# OrbitMc

**OrbitMc is a configurable white-label community and messaging platform for IT academies, learning centres and training teams.** It brings cohorts, mentors and members into one branded workspace with Direct Messaging, Discord-style Hubs and Rooms, voice messages, community recognition, moderation tools and creator features.

The current commercial deployment model is a **dedicated instance per organization**, configured through [`src/brand.config.ts`](src/brand.config.ts) and deployed with a separate frontend and Supabase project. A shared multi-tenant service is a future architecture track, not a production offer today.

Built with **React 19 + TypeScript + Vite + Supabase + Electron**; supports English, Russian and Uzbek.

## Core Highlights

- **Direct Messages & Hubs:** Replies, inline edit/delete, pin/unpin, reactions, rich formatting (`**bold**`, `` `code` ``, `||spoiler||`), polls, YouTube card embeds, voice recordings, per-contact display nicknames, and collapsible Hub Rooms panel.
- **Account Security:** Login history with device/browser and sign-in activity, per-device sign-out (realtime, with reconnect fallback), and password changes with current-password verification.
- **Supabase Storage Media Pipeline:** Authenticated CDN uploads (`uploads` bucket) for voice messages, images, GIFs, avatars, and profile banners — with automatic local fallback in Demo mode.
- **Monetization Ready:** Server-verified **Orbit+** subscriptions (`ember`, `flare`, `nova`) and **Orbit Credits** top-up packs backed by `billing_orders`, `create-checkout`, and `billing-webhook` Supabase Edge Functions (Stripe, LemonSqueezy, Click, Payme).
- **Creator Asset Shop & Profile Flex:** Build custom color themes, animated conic/linear/radial avatar rings (`spin`, `shimmer`, `pulse`), and sticker/vector packs; gift items; earn OrbitXP & automatic 50/100 XP milestone rewards.
- **White-Label & Multi-Platform:** Rebrand in minutes via [`src/brand.config.ts`](src/brand.config.ts). Ships as Web app, installable PWA, and Electron desktop app.

## Quick Start

Requirements: **Node.js 22.12+** and npm.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Apply all migrations in `supabase/migrations/` in filename order, then see [docs/BUYER_SETUP.md](docs/BUYER_SETUP.md) for Custom SMTP, Edge Function secrets, Stripe/Click/Payme webhook setup, and Vercel deployment.

## Verification Scripts

```bash
npm run typecheck
npm test
npm run build
```

## Project Map

```text
src/
  brand.config.ts         Central white-label branding, pricing & payment rails
  components/             UI views (ChatScreen, BazaarPage, AuraPage, AdminPage, SettingsPage)
  data/                   Domain logic, billing client, Supabase sync, cosmetics & chat controls
  i18n/                   English, Russian and Uzbek translations
  lib/                    Supabase client, Storage uploads, image compression, theme & PWA
supabase/
  migrations/             Ordered PostgreSQL & Storage RLS migrations
  functions/              create-checkout & billing-webhook Edge Functions
docs/
  BUYER_SETUP.md          Turnkey commercial deployment guide
```
