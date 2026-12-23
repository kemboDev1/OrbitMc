import { AURA, FREE, LIMITS } from '../config';
import { uid } from '../lib/util';
import { db } from './db';
import { AppError } from './errors';
import type { AuraTier, BadgeData, Listing, ListingKind, ThemeData, FrameData, User } from './types';
import { claimRemoteDaily, createRemoteListing, purchaseRemoteListing, removeRemoteListing, toggleRemoteMarketFavorite, updateRemoteBadgeListing, updateRemoteProfile } from './cloud';
import { saveCosmetics } from './cosmetics';
import { canCreateBadges, isAdminUser, isWorkerUser } from './admin';

export function getAura(user: User) {
  const sub = user.aura;
  return sub && (sub.renews === null || Math.abs(sub.renews) > Date.now()) ? sub : null;
}

export function claimDaily(userId: string): number | Promise<number> {
  const current = db.get().users[userId];
  if (!current) throw new AppError('err.notMember');
  if (current.serverBacked) return claimRemoteDaily(userId);
  const day = new Date().toDateString();
  if (new Date(current.lastDaily).toDateString() === day) throw new AppError('dailyDone');
  const activeAura = getAura(current);
  const count = activeAura ? AURA[activeAura.tier].stipend : FREE.daily;
  db.transaction((d) => {
    const user = d.users[userId];
    user.sparks = Math.min(99_999, user.sparks + count);
    user.lastDaily = Date.now();
  });
  return count;
}

export function buyListing(userId: string, listingId: string): void | Promise<void> {
  const remoteUser = db.get().users[userId]?.serverBacked;
  const remoteListing = db.get().listings[listingId]?.remote;
  if (remoteUser && remoteListing) {
    return purchaseRemoteListing(userId, listingId);
  }
  if (remoteUser && !remoteListing) {
    const item = db.get().listings[listingId];
    if (!item || item.kind !== 'stickers') throw new AppError('shopNotReady');
  }
  db.transaction((d) => {
    const user = d.users[userId];
    const listing = d.listings[listingId];
    if (!user || !listing || listing.removed) throw new AppError('err.notMember');
    if (user.inventory.includes(listing.id)) throw new AppError('alreadyOwned');
    if (listing.auraOnly && !getAura(user)) throw new AppError('auraLimit');
    if (user.sparks < listing.price) throw new AppError('notEnough');
    user.sparks -= listing.price;
    user.inventory.push(listing.id);
    listing.sales += 1;
    const seller = d.users[listing.sellerId];
    if (seller && seller.id !== user.id) {
      const sellerAura = getAura(seller);
      const fee = sellerAura ? AURA[sellerAura.tier].fee : FREE.fee;
      seller.sparks = Math.min(99_999, seller.sparks + Math.floor(listing.price * (1 - fee)));
    }
  });
}

export function equipListing(userId: string, listingId: string): void {
  db.transaction((d) => {
    const user = d.users[userId];
    if (!user || (!user.inventory.includes(listingId) && d.listings[listingId]?.sellerId !== userId)) {
      throw new AppError('err.notMember');
    }
    const item = d.listings[listingId];
    if (!item) throw new AppError('err.notMember');
    if (item.kind === 'theme') user.theme = user.theme === listingId ? null : listingId;
    if (item.kind === 'stickers') user.stickerPack = user.stickerPack === listingId ? null : listingId;
    if (item.kind === 'badge') user.badge = user.badge === listingId ? null : listingId;
    if (item.kind === 'frame') {
      if (item.auraOnly && !getAura(user)) throw new AppError('auraLimit');
      const nextFrame = user.frame === listingId ? null : listingId;
      user.frame = nextFrame;
      if (!user.banner || user.banner.startsWith('grad:') || user.banner.startsWith('frame:')) {
        user.banner = nextFrame ? `frame:${nextFrame}` : 'grad:cosmic';
      }
    }
    if (item.kind === 'bundle') {
      const togglingOff = user.theme === listingId && user.frame === listingId;
      user.theme = togglingOff ? null : (item.theme ? listingId : user.theme);
      user.frame = togglingOff ? null : (item.frame ? listingId : user.frame);
      if (item.badge) user.badge = togglingOff ? null : listingId;
      if (item.stickers?.length) user.stickerPack = togglingOff ? null : listingId;
      if (!user.banner || user.banner.startsWith('grad:') || user.banner.startsWith('frame:')) {
        user.banner = togglingOff ? 'grad:cosmic' : (item.frame ? `frame:${listingId}` : user.banner);
      }
    }
    saveCosmetics(userId, {
      theme: user.theme,
      frame: user.frame,
      banner: user.banner,
      stickerPack: user.stickerPack ?? null,
      badge: user.badge ?? null,
    });
    if (user.serverBacked) {
      void updateRemoteProfile(userId, {
        equippedTheme: user.theme,
        equippedFrame: user.frame,
        equippedStickers: user.stickerPack ?? null,
        equippedBadge: user.badge ?? null,
        banner: user.banner ?? null,
      }).catch(() => undefined);
    }
  });
}

export function giftListing(fromId: string, toId: string, listingId: string, giftNote?: string): void | Promise<void> {
  const remoteUser = db.get().users[fromId]?.serverBacked;
  const remoteListing = db.get().listings[listingId]?.remote;
  const cleanNote = giftNote?.trim().slice(0, 240) || undefined;
  if (remoteUser) {
    if (!remoteListing) throw new AppError('shopNotReady');
    return purchaseRemoteListing(fromId, listingId, toId, cleanNote);
  }
  db.transaction((d) => {
    const from = d.users[fromId];
    const to = d.users[toId];
    const item = d.listings[listingId];
    if (!from || !to || !item || fromId === toId || item.removed) throw new AppError('err.notMember');
    if (to.inventory.includes(listingId)) throw new AppError('alreadyOwned');
    if (item.auraOnly && !getAura(to)) throw new AppError('auraLimit');
    if (from.sparks < item.price) throw new AppError('notEnough');
    from.sparks -= item.price;
    to.inventory.push(listingId);
    to.giftsReceived = [...(to.giftsReceived ?? []), listingId].slice(-200);
    to.giftRecords = [
      {
        listingId,
        listingName: item.name,
        listingKind: item.kind,
        giftNote: cleanNote ?? null,
        fromId: from.id,
        fromUsername: from.username,
        fromName: from.name,
        at: Date.now(),
      },
      ...(to.giftRecords ?? []),
    ].slice(0, 60);
    to.giftsReceivedCount = (to.giftsReceivedCount ?? 0) + 1;
    item.sales += 1;
    const seller = d.users[item.sellerId];
    if (seller && seller.id !== from.id) {
      const sellerAura = getAura(seller);
      const fee = sellerAura ? AURA[sellerAura.tier].fee : FREE.fee;
      seller.sparks = Math.min(99_999, seller.sparks + Math.floor(item.price * (1 - fee)));
    }
  });
}

export function createListing(input: {
  userId: string; kind: ListingKind; name: string; about: string; price: number;
  stickers?: string[]; theme?: ThemeData; frame?: FrameData; badge?: BadgeData; auraOnly?: boolean;
}): Listing | Promise<Listing> {
  const name = input.name.trim().slice(0, LIMITS.hubName);
  const about = input.about.trim().slice(0, LIMITS.hubAbout);
  const person = db.get().users[input.userId];
  if (!name) throw new AppError('err.listingName');
  if (about.length < 3) throw new AppError('err.listingAbout');
  if (!Number.isInteger(input.price) || input.price < 10 || input.price > 9999) throw new AppError('err.listingPrice');
  if (!person) throw new AppError('err.notMember');
  if (input.kind === 'badge' && !canCreateBadges(person)) throw new AppError('err.badgeRoleRequired');
  const maxListings = isAdminUser(person) || isWorkerUser(person) ? 50 : LIMITS.listings;
  const userListings = Object.values(db.get().listings).filter((x) => x.sellerId === input.userId && !x.removed).length;
  if (userListings >= maxListings) throw new AppError('listingLimit');
  if (input.kind === 'stickers' && (!input.stickers || input.stickers.length < 6 || input.stickers.length > 12)) throw new AppError('err.stickerCount');
  if (input.kind === 'theme' && (!input.theme || !/^#[\da-f]{6}$/i.test(input.theme.accent))) throw new AppError('err.badText');
  if (input.kind === 'frame') {
    if (!input.frame?.colors.every((x) => /^#[\da-f]{6}$/i.test(x))) throw new AppError('err.badText');
    if (input.frame.spin && !getAura(person)) throw new AppError('auraLimit');
  }
  if (input.kind === 'badge' && (!input.badge || !/^[\p{L}\p{N} _.-]{2,16}$/u.test(input.badge.label.trim()) || !/^#[\da-f]{6}$/i.test(input.badge.background) || !/^#[\da-f]{6}$/i.test(input.badge.foreground) || !/^#[\da-f]{6}$/i.test(input.badge.border))) throw new AppError('err.badText');
  if (person.serverBacked) {
    return createRemoteListing({
      userId: input.userId, kind: input.kind, name, about, price: input.price,
      design: input.kind === 'theme'
        ? { ...input.theme! }
        : input.kind === 'frame'
          ? { ...input.frame!, auraOnly: input.auraOnly === true }
          : input.kind === 'badge'
            ? { ...input.badge! }
            : input.kind === 'bundle'
              ? {
                ...(input.theme ? { theme: input.theme } : {}),
                ...(input.frame ? { frame: input.frame } : {}),
                ...(input.badge ? { badge: input.badge } : {}),
                ...(input.stickers?.length ? { stickers: input.stickers } : {}),
                auraOnly: input.auraOnly === true,
              }
              : { stickers: input.stickers!, auraOnly: input.auraOnly === true },
    });
  }
  const listing: Listing = {
    id: `l_${uid(16)}`, kind: input.kind, name, about, price: input.price,
    sellerId: input.userId, sales: 0, createdAt: Date.now(), auraOnly: input.auraOnly,
    stickers: input.stickers, theme: input.theme, frame: input.frame, badge: input.badge,
  };
  db.transaction((d) => {
    d.listings[listing.id] = listing;
    const creator = d.users[input.userId];
    if (creator && !creator.inventory.includes(listing.id)) {
      creator.inventory.push(listing.id);
    }
  });
  return listing;
}

export function updateBadgeListing(userId: string, listingId: string, input: { name: string; about: string; price: number; badge: BadgeData }): void | Promise<void> {
  const name = input.name.trim().slice(0, LIMITS.hubName);
  const about = input.about.trim().slice(0, LIMITS.hubAbout);
  const actor = db.get().users[userId];
  const listing = db.get().listings[listingId];
  if (!listing || listing.kind !== 'badge' || (listing.sellerId !== userId && !isAdminUser(actor))) throw new AppError('err.notMember');
  if (!name) throw new AppError('err.listingName');
  if (about.length < 3) throw new AppError('err.listingAbout');
  if (!Number.isInteger(input.price) || input.price < 10 || input.price > 9999) throw new AppError('err.listingPrice');
  if (!/^[\p{L}\p{N} _.-]{2,16}$/u.test(input.badge.label.trim()) || !/^#[\da-f]{6}$/i.test(input.badge.background) || !/^#[\da-f]{6}$/i.test(input.badge.foreground) || !/^#[\da-f]{6}$/i.test(input.badge.border)) throw new AppError('err.badText');
  if (listing.remote) return updateRemoteBadgeListing(userId, listingId, { name, about, price: input.price, badge: input.badge });
  db.transaction((d) => {
    const current = d.listings[listingId];
    const currentActor = d.users[userId];
    if (!current || (current.sellerId !== userId && !isAdminUser(currentActor)) || current.kind !== 'badge') throw new AppError('err.notMember');
    current.name = name;
    current.about = about;
    current.price = input.price;
    current.badge = input.badge;
  });
}

export function removeListing(userId: string, listingId: string): void | Promise<void> {
  if (db.get().users[userId]?.serverBacked && db.get().listings[listingId]?.remote) {
    return removeRemoteListing(userId, listingId);
  }
  db.transaction((d) => {
    const l = d.listings[listingId];
    const actor = d.users[userId];
    if (!l || (l.sellerId !== userId && !actor?.isAdmin)) throw new AppError('err.notMember');
    l.removed = true;
    for (const user of Object.values(d.users)) {
      user.inventory = user.inventory.filter((id) => id !== listingId);
      user.giftsReceived = user.giftsReceived?.filter((id) => id !== listingId);
      if (user.theme === listingId) user.theme = null;
      if (user.frame === listingId) user.frame = null;
      if (user.stickerPack === listingId) user.stickerPack = null;
      if (user.badge === listingId) user.badge = null;
    }
  });
}

export function subscribeAura(userId: string, tier: AuraTier, cycle: 'month' | 'year'): void {
  db.transaction((d) => {
    const current = d.users[userId];
    if (!current) throw new AppError('err.notMember');
    const days = cycle === 'month' ? 30 : 365;
    current.aura = { tier, cycle, since: Date.now(), renews: Date.now() + days * 86_400_000 };
    saveCosmetics(userId, { aura: current.aura });
  });
}

export function cancelAura(userId: string): void {
  db.transaction((d) => {
    const user = d.users[userId];
    if (!user?.aura || user.aura.renews === null) return;
    user.aura.renews = -Math.abs(user.aura.renews); // negative expiry means no renewal; retain perks until its absolute date
    saveCosmetics(userId, { aura: user.aura });
  });
}

export function hasAura(userId: string): boolean {
  const user = db.get().users[userId];
  return !!user && !!getAura(user);
}

export function computeOrbitXP(user: User): { xp: number; level: number; rank: string; nextLevelXp: number; progressPct: number } {
  const giftCount = user.giftsReceivedCount ?? user.giftRecords?.length ?? user.giftsReceived?.length ?? 0;
  const tierBonus = getAura(user)?.tier === 'nova' ? 600 : getAura(user)?.tier === 'flare' ? 350 : getAura(user) ? 180 : 0;
  const xp = Math.max(20, user.inventory.length * 65 + giftCount * 160 + (user.profileTags?.length ?? 0) * 20 + tierBonus + Math.round(user.sparks / 5));
  const level = Math.max(1, Math.floor(xp / 250) + 1);
  const currentFloor = (level - 1) * 250;
  const nextLevelXp = level * 250;
  const progressPct = Math.min(100, Math.max(6, Math.round(((xp - currentFloor) / 250) * 100)));
  const rank = level >= 12 ? 'Celestial' : level >= 7 ? 'Luminary' : level >= 4 ? 'Vanguard' : 'Explorer';
  return { xp, level, rank, nextLevelXp, progressPct };
}

export function getListingFavoriteCount(listingId: string): number {
  const state = db.get();
  const listing = state.listings[listingId];
  if (listing?.remote) return Math.max(0, listing.favoriteCount ?? 0);
  return Object.values(state.users).filter((user) => user.favorites?.includes(listingId)).length;
}

export function toggleFavoriteListing(userId: string, listingId: string): boolean | Promise<void> {
  const state = db.get();
  if (state.users[userId]?.serverBacked && state.listings[listingId]?.remote) {
    return toggleRemoteMarketFavorite(userId, listingId);
  }
  let favored = false;
  db.transaction((d) => {
    const user = d.users[userId];
    if (!user) return;
    const current = user.favorites ?? [];
    if (current.includes(listingId)) {
      user.favorites = current.filter((id) => id !== listingId);
      favored = false;
    } else {
      user.favorites = [...current, listingId].slice(-100);
      favored = true;
    }
    saveCosmetics(userId, { favorites: user.favorites });
  });
  return favored;
}

export function checkAndAwardXpMilestones(userId: string): number[] {
  const awarded: number[] = [];
  db.transaction((d) => {
    const user = d.users[userId];
    if (!user || user.bot) return;
    const { xp } = computeOrbitXP(user);
    const claimed = new Set(user.xpMilestonesClaimed ?? []);
    const milestones = [
      { threshold: 50, giftId: 'xp_milestone_50', name: 'OrbitXP 50 Milestone Gift', bonusSparks: 25 },
      { threshold: 100, giftId: 'xp_milestone_100', name: 'OrbitXP 100 Milestone Gift', bonusSparks: 50 },
    ];
    for (const m of milestones) {
      if (xp >= m.threshold && !claimed.has(m.threshold)) {
        claimed.add(m.threshold);
        awarded.push(m.threshold);
        user.sparks = Math.min(99_999, user.sparks + m.bonusSparks);
        user.giftsReceived = [...new Set([...(user.giftsReceived ?? []), m.giftId])];
        user.giftsReceivedCount = (user.giftsReceivedCount ?? 0) + 1;
        user.giftRecords = [
          {
            listingId: m.giftId,
            listingName: m.name,
            listingKind: 'stickers' as const,
            fromId: 'orbit-studio',
            fromUsername: 'orbitstudio',
            fromName: 'OrbitMc',
            at: Date.now(),
          },
          ...(user.giftRecords ?? []),
        ].slice(0, 60);
      }
    }
    if (awarded.length > 0) {
      user.xpMilestonesClaimed = [...claimed];
      saveCosmetics(userId, { xpMilestonesClaimed: user.xpMilestonesClaimed });
    }
  });
  return awarded;
}
