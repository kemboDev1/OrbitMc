import { db } from './db';
import { AppError } from './errors';
import { saveCosmetics } from './cosmetics';
import { adminRemoteDeleteUser, adminRemoteGiftListing, adminRemoteGrantAura, adminRemoteGrantSparks, adminRemoteSetHubLocked, adminRemoteSetListingActive, adminRemoteSetRole, mentorRemoteAwardBadge } from './cloud';
import type { AcademyRole, AuraTier, DB, ID, Listing, User } from './types';

export function normalizeAcademyRole(user?: Pick<User, 'role' | 'isAdmin'> | null): AcademyRole {
  if (!user) return 'student';
  if (user.isAdmin || user.role === 'admin') return 'admin';
  if (user.role === 'mentor' || user.role === 'mod') return 'mentor';
  if (user.role === 'worker') return 'worker';
  return 'student';
}

export function isAdminUser(user?: User | null): boolean {
  if (!user) return false;
  if (user.isAdmin || user.role === 'admin') return true;
  if (!user.serverBacked && user.id === 'demo_explorer') return true;
  return false;
}

export function isMentorUser(user?: User | null): boolean {
  return normalizeAcademyRole(user) === 'mentor';
}

export function isWorkerUser(user?: User | null): boolean {
  return normalizeAcademyRole(user) === 'worker';
}

export function canCreateBadges(user?: User | null): boolean {
  if (!user) return false;
  if (!user.serverBacked) return true;
  const role = normalizeAcademyRole(user);
  return role === 'admin' || role === 'mentor' || role === 'worker';
}

export function canAwardBadges(user?: User | null): boolean {
  if (!user) return false;
  const role = normalizeAcademyRole(user);
  return role === 'admin' || role === 'mentor';
}

export function canUseSocialFeatures(user?: User | null): boolean {
  if (!user) return false;
  return !isWorkerUser(user);
}

export function toggleSelfAdminPreview(userId: ID): boolean {
  let next = false;
  db.transaction((d) => {
    const user = d.users[userId];
    if (!user || user.serverBacked) throw new AppError('err.notMember');
    next = !user.isAdmin;
    user.isAdmin = next;
    user.role = next ? 'admin' : 'student';
    saveCosmetics(userId, { isAdmin: next, role: user.role });
  });
  return next;
}

export async function adminGrantAura(actorId: ID, targetUserId: ID, tier: AuraTier | null, expiresAt?: number | null): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  if (!isAdminUser(actor) || !target) throw new AppError('err.notMember');
  const now = Date.now();
  const expiration = tier === null ? null : expiresAt === undefined ? now + 30 * 86_400_000 : expiresAt;
  if (expiration !== null && (!Number.isFinite(expiration) || expiration <= now)) throw new AppError('err.badText');
  if (actor.serverBacked && target.serverBacked) {
    await adminRemoteGrantAura(targetUserId, tier, expiration);
  }
  db.transaction((d) => {
    const target = d.users[targetUserId];
    if (!target) throw new AppError('err.notMember');
    if (tier === null) {
      target.aura = null;
    } else {
      target.aura = {
        tier,
        cycle: 'month',
        since: now,
        renews: expiration,
      };
    }
    saveCosmetics(targetUserId, { aura: target.aura });
  });
}

export async function adminAdjustSparks(actorId: ID, targetUserId: ID, delta: number): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  if (!isAdminUser(actor) || !target || !Number.isFinite(delta)) throw new AppError('err.notMember');
  const cleanDelta = Math.round(delta);
  if (actor.serverBacked && target.serverBacked) {
    const nextBalance = await adminRemoteGrantSparks(targetUserId, cleanDelta);
    db.transaction((d) => {
      if (d.users[targetUserId]) d.users[targetUserId].sparks = nextBalance;
    });
    return;
  }
  db.transaction((d) => {
    const u = d.users[targetUserId];
    if (!u) throw new AppError('err.notMember');
    u.sparks = Math.max(0, Math.min(99_999, u.sparks + cleanDelta));
  });
}

export async function adminGiftListing(actorId: ID, targetUserId: ID, listingId: ID, giftNote?: string): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  const listing = state.listings[listingId];
  const cleanNote = giftNote?.trim().slice(0, 240) || undefined;
  if (!isAdminUser(actor) || !target || !listing || actorId === targetUserId || listing.removed) throw new AppError('err.notMember');
  if (actor.serverBacked && target.serverBacked && listing.remote) {
    await adminRemoteGiftListing(targetUserId, listingId, cleanNote);
    return;
  }
  db.transaction((d) => {
    const recipient = d.users[targetUserId];
    const item = d.listings[listingId] as Listing | undefined;
    if (!recipient || !item || recipient.inventory.includes(listingId) || item.removed) throw new AppError('alreadyOwned');
    recipient.inventory.push(listingId);
    recipient.giftsReceived = [...(recipient.giftsReceived ?? []), listingId].slice(-200);
    recipient.giftsReceivedCount = (recipient.giftsReceivedCount ?? 0) + 1;
    recipient.giftRecords = [{ listingId, listingName: item.name, listingKind: item.kind, giftNote: cleanNote ?? null, fromId: actorId, fromUsername: actor.username, fromName: actor.name, at: Date.now() }, ...(recipient.giftRecords ?? [])].slice(0, 60);
  });
}

export function adminToggleSuspended(actorId: ID, targetUserId: ID): boolean {
  let suspended = false;
  db.transaction((d) => {
    const actor = d.users[actorId];
    const target = d.users[targetUserId];
    if (!isAdminUser(actor) || !target || target.id === actorId) throw new AppError('err.notMember');
    suspended = !target.suspended;
    target.suspended = suspended;
  });
  return suspended;
}

export async function awardBadgeToUser(actorId: ID, targetUserId: ID, listingId: ID, giftNote?: string): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  const listing = state.listings[listingId];
  const cleanNote = giftNote?.trim().slice(0, 240) || undefined;
  if (!canAwardBadges(actor) || !target || !listing || listing.kind !== 'badge' || listing.removed || actorId === targetUserId) {
    throw new AppError('err.notMember');
  }
  if (!isAdminUser(actor) && listing.sellerId !== actorId) {
    throw new AppError('err.notMember');
  }
  if (actor.serverBacked && target.serverBacked && listing.remote) {
    await mentorRemoteAwardBadge(targetUserId, listingId, cleanNote);
    return;
  }
  db.transaction((d) => {
    const recipient = d.users[targetUserId];
    const item = d.listings[listingId] as Listing | undefined;
    if (!recipient || !item || item.removed || recipient.inventory.includes(listingId)) throw new AppError('alreadyOwned');
    recipient.inventory.push(listingId);
    recipient.giftsReceived = [...(recipient.giftsReceived ?? []), listingId].slice(-200);
    recipient.giftsReceivedCount = (recipient.giftsReceivedCount ?? 0) + 1;
    recipient.giftRecords = [{ listingId, listingName: item.name, listingKind: item.kind, giftNote: cleanNote ?? null, fromId: actorId, fromUsername: actor.username, fromName: actor.name, at: Date.now() }, ...(recipient.giftRecords ?? [])].slice(0, 60);
  });
}

export async function adminSetUserRole(actorId: ID, targetUserId: ID, role: AcademyRole | 'member' | 'mod'): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  if (!isAdminUser(actor) || !target || target.id === actorId) throw new AppError('err.notMember');
  const normalized: AcademyRole = role === 'member' ? 'student' : role === 'mod' ? 'mentor' : role;
  if (actor.serverBacked && target.serverBacked) {
    await adminRemoteSetRole(targetUserId, normalized);
  }
  db.transaction((d) => {
    const u = d.users[targetUserId];
    if (!u) throw new AppError('err.notMember');
    u.role = normalized;
    u.isAdmin = normalized === 'admin';
    saveCosmetics(targetUserId, { role: normalized, isAdmin: u.isAdmin });
  });
}

export async function adminDeleteUser(actorId: ID, targetUserId: ID): Promise<void> {
  const state = db.get();
  const actor = state.users[actorId];
  const target = state.users[targetUserId];
  if (!isAdminUser(actor) || !target || target.id === actorId) throw new AppError('err.notMember');
  if (actor.serverBacked && target.serverBacked) {
    await adminRemoteDeleteUser(targetUserId);
  }
  db.transaction((d) => {
    delete d.users[targetUserId];
    delete d.dms[targetUserId];
    delete d.reads[targetUserId];
    for (const ch of Object.keys(d.msgs)) {
      if (ch.startsWith('dm:') && ch.split(':').includes(targetUserId)) delete d.msgs[ch];
    }
    for (const hub of Object.values(d.hubs)) {
      delete hub.members[targetUserId];
    }
  });
}

export function adminToggleUserRole(actorId: ID, targetUserId: ID): boolean {
  let nextAdmin = false;
  db.transaction((d) => {
    const actor = d.users[actorId];
    const target = d.users[targetUserId];
    if (!isAdminUser(actor) || !target || target.id === actorId) throw new AppError('err.notMember');
    nextAdmin = !target.isAdmin;
    target.isAdmin = nextAdmin;
    saveCosmetics(targetUserId, { isAdmin: nextAdmin });
  });
  return nextAdmin;
}

export function adminToggleListingFeatured(actorId: ID, listingId: ID): boolean {
  let featured = false;
  db.transaction((d) => {
    const actor = d.users[actorId];
    const listing = d.listings[listingId];
    if (!isAdminUser(actor) || !listing) throw new AppError('err.notMember');
    featured = !listing.featured;
    listing.featured = featured;
  });
  return featured;
}

export async function adminSetListingRemoved(actorId: ID, listingId: ID, removed: boolean): Promise<void> {
  const before = db.get();
  const actor = before.users[actorId];
  const listing = before.listings[listingId];
  if (!isAdminUser(actor) || !listing) throw new AppError('err.notMember');
  if (actor.serverBacked && listing.remote) await adminRemoteSetListingActive(listingId, !removed);
  db.transaction((d) => {
    const actor = d.users[actorId];
    const listing = d.listings[listingId];
    if (!isAdminUser(actor) || !listing) throw new AppError('err.notMember');
    listing.removed = removed;
  });
}

export async function adminSetHubLocked(actorId: ID, hubId: ID, locked: boolean): Promise<void> {
  const before = db.get();
  const actor = before.users[actorId];
  const hub = before.hubs[hubId];
  if (!isAdminUser(actor) || !hub) throw new AppError('err.notMember');
  if (actor.serverBacked && hub.remote) await adminRemoteSetHubLocked(actorId, hubId, locked);
  db.transaction((d) => {
    if (!d.hubs[hubId]) throw new AppError('err.notMember');
    d.hubs[hubId].adminLocked = locked;
  });
}

export function adminToggleHubPublic(actorId: ID, hubId: ID): boolean {
  let nextPublic = false;
  db.transaction((d) => {
    const actor = d.users[actorId];
    const hub = d.hubs[hubId];
    if (!isAdminUser(actor) || !hub) throw new AppError('err.notMember');
    nextPublic = !hub.public;
    hub.public = nextPublic;
  });
  return nextPublic;
}

export function adminDeleteHub(actorId: ID, hubId: ID): void {
  db.transaction((d) => {
    const actor = d.users[actorId];
    const hub = d.hubs[hubId];
    if (!isAdminUser(actor) || !hub) throw new AppError('err.notMember');
    for (const room of hub.rooms) delete d.msgs[room.id];
    delete d.hubs[hubId];
  });
}

export function getWorkspaceStats(data: DB) {
  const users = Object.values(data.users).filter((u) => u.id !== 'orbit-studio' && !u.bot);
  const onlineUsers = users.filter((u) => u.presence === 'online').length;
  const auraUsers = users.filter((u) => !!u.aura && (u.aura.renews === null || Math.abs(u.aura.renews) > Date.now())).length;
  const hubs = Object.values(data.hubs);
  const rooms = hubs.reduce((sum, h) => sum + h.rooms.length, 0);
  const messages = Object.values(data.msgs).reduce((sum, list) => sum + list.length, 0);
  const listings = Object.values(data.listings);
  const activeListings = listings.filter((l) => !l.removed);
  const totalSales = listings.reduce((sum, l) => sum + l.sales, 0);
  const totalVolume = listings.reduce((sum, l) => sum + l.sales * l.price, 0);
  return {
    totalUsers: users.length,
    onlineUsers,
    auraUsers,
    totalHubs: hubs.length,
    publicHubs: hubs.filter((h) => h.public).length,
    totalRooms: rooms,
    totalMessages: messages,
    activeListings: activeListings.length,
    removedListings: listings.length - activeListings.length,
    totalSales,
    totalVolume,
  };
}
