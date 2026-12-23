import { db } from './db';
import type { AcademyRole, BadgeData, CreditTransaction, FrameData, Hub, Message, Presence, Role, Room, ThemeData, User } from './types';
import { requireSupabase } from '../lib/supabase';
import { AppError } from './errors';
import { replaceRemoteBlocks, setRemoteBlocked } from './chatControls';
import { getCosmetics, saveCosmetics } from './cosmetics';
import type { Listing, ListingKind } from './types';

interface ProfileRow {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  hue: number;
  avatar: string | null;
  banner?: string | null;
  profile_stroke?: string | null;
  profile_tags?: string[] | null;
  profile_template?: 'clean' | 'halo' | 'frame' | null;
  hide_gift_senders?: boolean | null;
  chat_font?: 'sans' | 'display' | 'mono' | 'serif' | null;
  message_effect?: 'none' | 'glow' | 'aurora' | 'ember' | null;
  aura_tier?: 'ember' | 'flare' | 'nova' | null;
  aura_cycle?: 'month' | 'year' | null;
  aura_renews_at?: string | null;
  equipped_frame?: string | null;
  equipped_theme?: string | null;
  equipped_stickers?: string | null;
  equipped_badge?: string | null;
  role?: AcademyRole | 'member' | 'mod' | null;
  presence: Presence;
  status_text: string;
  created_at: string;
}

export interface DirectMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  image: string | null;
  audio?: string | null;
  video?: string | null;
  video_round?: boolean | null;
  poll?: Message['poll'] | null;
  sticker: string | null;
  reply_to: string | null;
  edited_at: string | null;
  pinned: boolean;
  reactions: Record<string, string[]>;
  created_at: string;
}

interface HubMessageRow {
  id: string; room_id: string; sender_id: string; body: string; image: string | null; audio?: string | null; video?: string | null; video_round?: boolean | null; poll?: Message['poll'] | null; sticker: string | null;
  reply_to: string | null; edited_at: string | null; pinned: boolean; reactions: Record<string, string[]>; created_at: string;
}

interface RemoteHubRow {
  id: string; name: string; about: string; emoji: string; hue: number; ownerId: string; public: boolean;
  invite: string; createdAt: number; groupCode?: string | null; members: Record<string, Role>; rooms: Room[]; adminLocked?: boolean; remote: true;
}

function conversationId(a: string, b: string): string {
  return `dm:${[a, b].sort().join(':')}`;
}

function blockTableMissing(error: { code?: string } | null): boolean {
  return error?.code === '42P01' || error?.code === 'PGRST205';
}

type MarketRow = {
  id: string; seller_id: string | null; seller_name: string; kind: ListingKind; name: string; about: string;
  price: number; design: Record<string, unknown>; sales: number; active: boolean; featured?: boolean; created_at: string;
};

type MarketSnapshot = {
  listings: MarketRow[];
  wallet: { sparks: number; daily_claimed_on: string | null };
  purchases: { listing_id: string; gifted_by: string | null }[];
  gift_totals: Record<string, number>;
  credit_history?: { amount: number | null; source: string; device_label: string | null; created_at: string }[];
};

type MarketFavoriteSnapshot = {
  favorites: string[];
  counts: Record<string, number>;
};

function coarseDeviceLabel(): string {
  const ua = navigator.userAgent;
  const platform = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Boshqa qurilma';
  const browser = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Chrome';
  if (platform === 'Windows' && browser === 'Safari') return 'Boshqa qurilma';
  if (platform === 'Android' && browser === 'Safari') return 'Android · Chrome';
  return `${platform} · ${browser}`;
}

function mapMarketListing(row: MarketRow, previous?: Listing, favoriteCount = previous?.favoriteCount ?? 0): Listing {
  const design = row.design ?? {};
  return {
    ...previous,
    id: row.id,
    kind: row.kind,
    name: row.name,
    nameUz: typeof design.nameUz === 'string' ? design.nameUz : previous?.nameUz,
    nameRu: typeof design.nameRu === 'string' ? design.nameRu : previous?.nameRu,
    about: row.about,
    aboutUz: typeof design.aboutUz === 'string' ? design.aboutUz : previous?.aboutUz,
    aboutRu: typeof design.aboutRu === 'string' ? design.aboutRu : previous?.aboutRu,
    price: row.price,
    sellerId: row.seller_id ?? 'orbit-studio',
    sales: row.sales,
    favoriteCount,
    createdAt: new Date(row.created_at).getTime(),
    auraOnly: design.auraOnly === true,
    featured: row.featured === true || previous?.featured === true,
    removed: !row.active,
    stickers: row.kind === 'stickers' && Array.isArray(design.stickers)
      ? design.stickers as string[]
      : row.kind === 'bundle' && Array.isArray(design.stickers)
        ? design.stickers as string[]
        : previous?.stickers,
    theme: row.kind === 'theme' ? design as unknown as ThemeData : row.kind === 'bundle' && design.theme ? design.theme as unknown as ThemeData : undefined,
    frame: row.kind === 'frame' ? design as unknown as FrameData : row.kind === 'bundle' && design.frame ? design.frame as unknown as FrameData : undefined,
    badge: row.kind === 'badge' ? design as unknown as BadgeData : row.kind === 'bundle' && design.badge ? design.badge as unknown as BadgeData : undefined,
    remote: true,
  };
}

function mapMarketError(error: { code?: string } | null, fallback = 'shopUnavailable'): AppError {
  if (error?.code === '23505') return new AppError('alreadyOwned');
  if (error?.code === 'P0001') return new AppError('notEnough');
  if (error?.code === '54000') return new AppError('listingLimit');
  if (error?.code === 'PGRST202' || error?.code === 'PGRST205') return new AppError('shopNotReady');
  return new AppError(fallback);
}

export async function syncRemoteMarket(userId: string): Promise<void> {
  const client = requireSupabase();
  const [marketResponse, favoritesResponse] = await Promise.all([
    client.rpc('get_market_snapshot'),
    client.rpc('get_market_favorite_snapshot'),
  ]);
  const { data, error } = marketResponse;
  if (error) {
    if (error.code === 'PGRST202' || error.code === 'PGRST205') return;
    throw mapMarketError(error, 'err.backendUnavailable');
  }
  if (favoritesResponse.error) throw mapMarketError(favoritesResponse.error, 'err.backendUnavailable');
  const snapshot = data as unknown as MarketSnapshot;
  const favoriteSnapshot = favoritesResponse.data as unknown as MarketFavoriteSnapshot;
  if (!snapshot || !Array.isArray(snapshot.listings) || !snapshot.wallet || !Array.isArray(snapshot.purchases) || !snapshot.gift_totals) {
    throw new AppError('err.backendUnavailable');
  }
  if (!favoriteSnapshot || !Array.isArray(favoriteSnapshot.favorites) ||
      !favoriteSnapshot.favorites.every((id) => typeof id === 'string') ||
      !favoriteSnapshot.counts || typeof favoriteSnapshot.counts !== 'object' || Array.isArray(favoriteSnapshot.counts) ||
      !Object.values(favoriteSnapshot.counts).every((count) => Number.isInteger(count) && count >= 0)) {
    throw new AppError('err.backendUnavailable');
  }
  db.transaction((state) => {
    for (const row of snapshot.listings) {
      state.listings[row.id] = mapMarketListing(row, state.listings[row.id], favoriteSnapshot.counts[row.id] ?? 0);
    }
    for (const person of Object.values(state.users)) {
      if (person.serverBacked) person.giftsReceivedCount = Math.max(0, Number(snapshot.gift_totals[person.id] ?? 0));
    }
    const user = state.users[userId];
    if (user?.serverBacked) {
      user.sparks = Math.max(0, Math.min(99_999, snapshot.wallet.sparks));
      user.lastDaily = snapshot.wallet.daily_claimed_on ? Date.parse(`${snapshot.wallet.daily_claimed_on}T12:00:00Z`) : 0;
      user.inventory = [...new Set(snapshot.purchases.map((purchase) => purchase.listing_id))];
      user.giftsReceived = [...new Set(snapshot.purchases.filter((purchase) => !!purchase.gifted_by).map((purchase) => purchase.listing_id))].slice(-200);
      user.favorites = [...favoriteSnapshot.favorites];
      user.creditHistory = (snapshot.credit_history ?? []).map((item): CreditTransaction => ({ amount: typeof item.amount === 'number' ? item.amount : null, source: item.source, deviceLabel: item.device_label, createdAt: Date.parse(item.created_at) }));
    }
  });
  if (db.get().users[userId]?.serverBacked) saveCosmetics(userId, { favorites: favoriteSnapshot.favorites });
}

export async function toggleRemoteMarketFavorite(userId: string, listingId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('toggle_market_favorite', { target_listing_id: listingId });
  if (error || typeof data !== 'boolean') throw mapMarketError(error);
  await syncRemoteMarket(userId);
}

export async function createRemoteListing(input: { userId: string; kind: ListingKind; name: string; about: string; price: number; design: Record<string, unknown> }): Promise<Listing> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_market_listing', {
    item_kind: input.kind, item_name: input.name, item_about: input.about, item_price: input.price, item_design: input.design,
  });
  if (error || typeof data !== 'string') throw mapMarketError(error);
  await syncRemoteMarket(input.userId);
  const listing = db.get().listings[data];
  if (!listing) throw new AppError('err.backendUnavailable');
  return listing;
}

export async function updateRemoteBadgeListing(userId: string, listingId: string, input: { name: string; about: string; price: number; badge: BadgeData }): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('update_market_badge', {
    item_id: listingId, item_name: input.name, item_about: input.about, item_price: input.price, item_design: input.badge,
  });
  if (error) throw mapMarketError(error);
  await syncRemoteMarket(userId);
}

export async function purchaseRemoteListing(userId: string, listingId: string, giftTo?: string, giftNote?: string): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { item_id: listingId, gift_to: giftTo ?? null, device_label: coarseDeviceLabel() };
  const cleanNote = giftNote?.trim().slice(0, 240);
  if (giftTo && cleanNote) payload.gift_note = cleanNote;
  const { error } = await client.rpc('purchase_market_listing', payload);
  if (error) throw mapMarketError(error);
  await syncRemoteMarket(userId);
}

export async function claimRemoteDaily(userId: string): Promise<number> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('claim_daily_market_sparks');
  if (error) {
    if (error.code === '23505') {
      try {
        await syncRemoteMarket(userId);
      } catch (syncError) {
        console.error('Could not refresh market after duplicate daily claim', syncError);
        db.transaction((state) => {
          const user = state.users[userId];
          if (user) user.lastDaily = Date.parse(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`);
        });
      }
      throw new AppError('dailyDone');
    }
    throw mapMarketError(error);
  }
  const reward = typeof data === 'number' ? data : 0;
  try {
    await syncRemoteMarket(userId);
  } catch (syncError) {
    console.error('Could not refresh market after successful daily claim', syncError);
    db.transaction((state) => {
      const user = state.users[userId];
      if (user) {
        user.sparks = Math.min(99_999, user.sparks + reward);
        user.lastDaily = Date.parse(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`);
      }
    });
  }
  return reward;
}

export async function removeRemoteListing(userId: string, listingId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('remove_market_listing', { listing_id: listingId });
  if (error) throw mapMarketError(error);
  await syncRemoteMarket(userId);
}

function toUser(row: ProfileRow, previous?: User): User {
  const saved = getCosmetics(row.id);
  const rawStroke = row.profile_stroke ?? undefined;
  const effectiveStroke = rawStroke && (rawStroke.toLowerCase() !== '#ff5b2e' || saved?.profileStrokeCustom === true)
    ? rawStroke
    : (saved?.profileStrokeCustom ? saved?.profileStroke : undefined);
  return {
    ...previous,
    id: row.id,
    username: row.username,
    name: row.display_name,
    bio: row.bio,
    hue: row.hue,
    avatar: row.avatar ?? undefined,
    banner: row.banner ?? saved?.banner ?? previous?.banner,
    profileStroke: effectiveStroke,
    profileTags: row.profile_tags ?? previous?.profileTags ?? saved?.profileTags,
    profileTemplate: row.profile_template ?? previous?.profileTemplate ?? saved?.profileTemplate,
    hideGiftSenders: row.hide_gift_senders ?? previous?.hideGiftSenders ?? saved?.hideGiftSenders,
    birthday: previous?.birthday ?? saved?.birthday,
    birthdayVisible: previous?.birthdayVisible ?? saved?.birthdayVisible,
    giftRecords: previous?.giftRecords,
    chatFont: row.chat_font ?? previous?.chatFont ?? saved?.chatFont,
    messageEffect: row.message_effect ?? previous?.messageEffect ?? saved?.messageEffect,
    presence: row.presence,
    statusText: row.status_text,
    createdAt: new Date(row.created_at).getTime(),
    serverBacked: true,
    bot: undefined,
    auth: undefined,
    isAdmin: row.role === 'admin',
    role: row.role === 'member' ? 'student' : row.role === 'mod' ? 'mentor' : (row.role ?? 'student'),
    favorites: previous?.favorites ?? saved?.favorites ?? [],
    xpMilestonesClaimed: previous?.xpMilestonesClaimed ?? saved?.xpMilestonesClaimed ?? [],
    aura: row.aura_tier
      ? {
        tier: row.aura_tier,
        cycle: row.aura_cycle ?? 'month',
        since: new Date(row.created_at).getTime(),
        renews: row.aura_renews_at ? new Date(row.aura_renews_at).getTime() : null,
      }
      : null,
    sparks: previous?.sparks ?? 300,
    inventory: previous?.inventory ?? [],
    frame: row.equipped_frame ?? saved?.frame ?? previous?.frame ?? null,
    theme: row.equipped_theme ?? saved?.theme ?? previous?.theme ?? null,
    stickerPack: row.equipped_stickers ?? saved?.stickerPack ?? previous?.stickerPack ?? null,
    badge: row.equipped_badge ?? saved?.badge ?? previous?.badge ?? null,
    accent: saved?.accent ?? previous?.accent ?? null,
    ring: previous?.ring ?? false,
    lastDaily: previous?.lastDaily ?? 0,
    lastStipend: previous?.lastStipend ?? 0,
  };
}

function toMessage(row: DirectMessageRow): Message {
  return {
    id: row.id,
    ch: conversationId(row.sender_id, row.recipient_id),
    by: row.sender_id,
    text: row.body,
    ts: new Date(row.created_at).getTime(),
    remoteCreatedAt: row.created_at,
    image: row.image ?? undefined,
    audio: row.audio ?? undefined,
    video: row.video ?? undefined,
    videoRound: row.video_round || undefined,
    poll: row.poll ?? undefined,
    sticker: row.sticker ?? undefined,
    reply: row.reply_to ?? undefined,
    edited: row.edited_at ? new Date(row.edited_at).getTime() : undefined,
    pinned: row.pinned || undefined,
    reactions: row.reactions ?? {},
  };
}

function cacheRemoteDirectMessage(row: DirectMessageRow): void {
  const message = toMessage(row);
  db.transaction((state) => {
    const messages = state.msgs[message.ch] ?? (state.msgs[message.ch] = []);
    const existing = messages.findIndex((item) => item.id === message.id);
    if (existing >= 0) messages[existing] = message;
    else messages.push(message);
    messages.sort((a, b) => (a.remoteCreatedAt ?? '').localeCompare(b.remoteCreatedAt ?? '') || a.id.localeCompare(b.id));
    for (const participant of [row.sender_id, row.recipient_id]) {
      state.dms[participant] ??= [];
      if (!state.dms[participant].includes(message.ch)) state.dms[participant].unshift(message.ch);
    }
  });
}

function removeCachedDirectMessage(messageId: string): void {
  db.transaction((state) => {
    for (const channelId of Object.keys(state.msgs)) {
      if (channelId.startsWith('dm:')) state.msgs[channelId] = state.msgs[channelId].filter((message) => message.id !== messageId);
    }
  });
}

function removeCachedHubMessage(messageId: string, roomId?: string): void {
  db.transaction((state) => {
    const channelIds = roomId ? [roomId] : Object.keys(state.msgs).filter((channelId) => !channelId.startsWith('dm:'));
    for (const channelId of channelIds) {
      state.msgs[channelId] = (state.msgs[channelId] ?? []).filter((message) => message.id !== messageId);
    }
  });
}

function toHubMessage(row: HubMessageRow): Message {
  return {
    id: row.id, ch: row.room_id, by: row.sender_id, text: row.body,
    ts: new Date(row.created_at).getTime(), remoteCreatedAt: row.created_at,
    image: row.image ?? undefined, audio: row.audio ?? undefined, video: row.video ?? undefined, videoRound: row.video_round || undefined, poll: row.poll ?? undefined, sticker: row.sticker ?? undefined, reply: row.reply_to ?? undefined,
    edited: row.edited_at ? new Date(row.edited_at).getTime() : undefined,
    pinned: row.pinned || undefined, reactions: row.reactions ?? {},
  };
}

function mapHubError(error: { code?: string } | null, fallback = 'hubUnavailable'): AppError {
  if (error?.code === '54000') return new AppError('createHubLimit');
  if (error?.code === 'PGRST202' || error?.code === 'PGRST205') return new AppError('hubNotReady');
  if (error?.code === 'P0002') return new AppError(fallback === 'hubUnavailable' ? 'err.notMember' : fallback);
  return new AppError(fallback);
}

export async function syncRemoteHubs(userId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_hub_snapshot');
  if (error) {
    if (error.code === 'PGRST202' || error.code === 'PGRST205') return;
    throw mapHubError(error, 'err.backendUnavailable');
  }
  const rows = data as unknown as RemoteHubRow[];
  if (!Array.isArray(rows)) throw new AppError('err.backendUnavailable');
  const remoteHubs = rows.filter((hub) => hub && typeof hub.id === 'string' && hub.members && Array.isArray(hub.rooms)) as Hub[];
  db.transaction((state) => {
    const oldRemote = Object.values(state.hubs).filter((hub) => hub.remote);
    const activeRoomIds = new Set(remoteHubs.flatMap((hub) => hub.rooms.map((room) => room.id)));
    for (const hub of oldRemote) for (const room of hub.rooms) if (!activeRoomIds.has(room.id)) delete state.msgs[room.id];
    const localHubs = Object.fromEntries(Object.entries(state.hubs).filter(([, hub]) => !hub.remote));
    state.hubs = { ...localHubs, ...Object.fromEntries(remoteHubs.map((hub) => [hub.id, { ...hub, remote: true as const }])) };
    for (const hub of remoteHubs) for (const room of hub.rooms) state.msgs[room.id] ??= [];
    if (!state.users[userId]?.serverBacked) return;
  });
}

export async function adminRemoteSetListingActive(listingId: string, active: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_listing_active', { target_listing_id: listingId, next_active: active });
  if (error) throw new AppError('err.notMember');
}

export async function adminRemoteSetHubLocked(userId: string, hubId: string, locked: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_hub_locked', { target_hub_id: hubId, next_locked: locked });
  if (error) throw new AppError('err.notMember');
  await syncRemoteHubs(userId);
}

export async function adminRemoteGiftListing(targetUserId: string, listingId: string, giftNote?: string): Promise<void> {
  const payload: Record<string, unknown> = { target_user_id: targetUserId, target_listing_id: listingId };
  const cleanNote = giftNote?.trim().slice(0, 240);
  if (cleanNote) payload.gift_note = cleanNote;
  const { error } = await requireSupabase().rpc('admin_gift_shop_listing', payload);
  if (error) throw mapMarketError(error, 'err.notMember');
}

export async function updateRemoteHubGroupCode(userId: string, hubId: string, groupCode: string | null): Promise<void> {
  const { error } = await requireSupabase().rpc('set_hub_group_code', { target_hub_id: hubId, next_group_code: groupCode });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function clearRemoteHubRoomHistory(roomId: string): Promise<number> {
  const { data, error } = await requireSupabase().rpc('clear_hub_room_history', { target_room_id: roomId });
  if (error) throw mapHubError(error, 'err.notMember');
  const deletedCount = Number(data ?? 0);
  db.transaction((state) => { state.msgs[roomId] = []; });
  return Number.isFinite(deletedCount) ? deletedCount : 0;
}

export async function syncRemoteHubMessages(userId: string, roomId?: string): Promise<void> {
  const client = requireSupabase();
  const rooms = Object.values(db.get().hubs).filter((hub) => hub.remote && hub.members[userId]).flatMap((hub) => hub.rooms.map((room) => room.id));
  const targetRooms = roomId ? rooms.includes(roomId) ? [roomId] : [] : rooms;
  if (!targetRooms.length) return;
  let query = client.from('hub_messages').select('*').in('room_id', targetRooms);
  const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(roomId ? 200 : 2000);
  if (error) throw new AppError('err.backendUnavailable');
  const grouped = (data as HubMessageRow[]).map(toHubMessage).reduce<Record<string, Message[]>>((groups, message) => {
    (groups[message.ch] ??= []).push(message);
    return groups;
  }, {});
  db.transaction((state) => {
    for (const id of targetRooms) {
      const previous = state.msgs[id] ?? [];
      const merged = new Map(previous.map((message) => [message.id, message]));
      for (const message of grouped[id] ?? []) merged.set(message.id, message);
      state.msgs[id] = [...merged.values()].sort((a, b) => {
        const aTime = a.remoteCreatedAt ?? new Date(a.ts).toISOString();
        const bTime = b.remoteCreatedAt ?? new Date(b.ts).toISOString();
        return aTime.localeCompare(bTime) || a.id.localeCompare(b.id);
      });
    }
  });
}

export async function createRemoteHub(input: { userId: string; name: string; about: string; emoji: string; hue: number; isPublic: boolean; groupCode?: string | null }): Promise<Hub> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_hub', {
    hub_name: input.name, hub_about: input.about, hub_emoji: input.emoji, hub_hue: input.hue, hub_is_public: input.isPublic,
  });
  if (error || typeof data !== 'string') throw mapHubError(error);
  if (input.groupCode) {
    const { error: codeError } = await client.rpc('set_hub_group_code', { target_hub_id: data, next_group_code: input.groupCode });
    if (codeError) throw mapHubError(codeError, 'err.hubGroupCode');
  }
  await syncRemoteHubs(input.userId);
  const hub = db.get().hubs[data];
  if (!hub) throw new AppError('err.backendUnavailable');
  return hub;
}

export async function joinRemoteHub(userId: string, hubId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('join_public_hub', { target_hub_id: hubId });
  if (error) throw mapHubError(error);
  await syncRemoteHubs(userId);
}

export async function joinRemoteInvite(userId: string, invite: string): Promise<Hub | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('join_hub_by_invite', { invite_token: invite });
  if (error) throw mapHubError(error, 'err.inviteInvalid');
  if (typeof data !== 'string') throw new AppError('err.inviteInvalid');
  await syncRemoteHubs(userId);
  return db.get().hubs[data] ?? null;
}

export async function leaveRemoteHub(userId: string, hubId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('leave_hub', { target_hub_id: hubId });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function addRemoteHubRoom(userId: string, hubId: string, name: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('add_hub_room', { target_hub_id: hubId, room_name: name });
  if (error || typeof data !== 'string') throw mapHubError(error, 'err.roomName');
  await syncRemoteHubs(userId);
  return data;
}

export async function removeRemoteHubRoom(userId: string, hubId: string, roomId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('remove_hub_room', { target_hub_id: hubId, target_room_id: roomId });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function updateRemoteHubDetails(userId: string, hubId: string, input: { name: string; about: string; emoji: string; hue: number; isPublic: boolean }): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('update_hub_details', {
    target_hub_id: hubId,
    next_name: input.name,
    next_about: input.about,
    next_emoji: input.emoji,
    next_hue: input.hue,
    next_public: input.isPublic,
  });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function updateRemoteHubRoomSettings(userId: string, hubId: string, roomId: string, input: { topic: string; kind: 'text' | 'broadcast' }): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('update_hub_room_settings', {
    target_hub_id: hubId,
    target_room_id: roomId,
    next_topic: input.topic,
    next_kind: input.kind,
  });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function setRemoteHubMemberRole(userId: string, hubId: string, targetUserId: string, role: 'mod' | 'member'): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('set_hub_member_role', {
    target_hub_id: hubId,
    target_user_id: targetUserId,
    next_role: role,
  });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

export async function removeRemoteHubMember(userId: string, hubId: string, targetUserId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('remove_hub_member', {
    target_hub_id: hubId,
    target_user_id: targetUserId,
  });
  if (error) throw mapHubError(error, 'err.notMember');
  await syncRemoteHubs(userId);
}

/** The API query fetches newest-first; render and persist conversation history oldest-first. */
export function chronologicalRemoteHistory(rows: DirectMessageRow[]): Message[] {
  return [...rows].reverse().map(toMessage);
}

const OLDER_HISTORY_PAGE_SIZE = 60;

export async function fetchOlderRemoteMessages(channel: string, userId: string, before: Message): Promise<boolean> {
  const recipientId = remoteConversation(channel, userId);
  if (!Number.isFinite(before.ts) || !/^[\da-f-]{36}$/i.test(before.id)) throw new AppError('err.notMember');
  const cursor = before.remoteCreatedAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(before.remoteCreatedAt) && Number.isFinite(Date.parse(before.remoteCreatedAt))
    ? before.remoteCreatedAt
    : new Date(before.ts).toISOString();
  const client = requireSupabase();
  const { data, error } = await client.from('direct_messages').select('*')
    .or(`and(sender_id.eq.${userId},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${userId})`)
    .or(`created_at.lt.${cursor},and(created_at.eq.${cursor},id.lt.${before.id})`)
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .limit(OLDER_HISTORY_PAGE_SIZE);
  if (error) throw new AppError('err.backendUnavailable');
  const older = chronologicalRemoteHistory(data as DirectMessageRow[]);
  db.transaction((state) => {
    const merged = new Map((state.msgs[channel] ?? []).map((message) => [message.id, message]));
    for (const message of older) if (!merged.has(message.id)) merged.set(message.id, message);
    state.msgs[channel] = [...merged.values()].sort((a, b) => {
      const aTime = a.remoteCreatedAt ?? new Date(a.ts).toISOString();
      const bTime = b.remoteCreatedAt ?? new Date(b.ts).toISOString();
      return aTime.localeCompare(bTime) || a.id.localeCompare(b.id);
    });
  });
  return (data as DirectMessageRow[]).length === OLDER_HISTORY_PAGE_SIZE;
}

export async function fetchOlderRemoteHubMessages(channel: string, userId: string, before: Message): Promise<boolean> {
  const hub = Object.values(db.get().hubs).find((item) => item.remote && item.members[userId] && item.rooms.some((room) => room.id === channel));
  if (!hub || !Number.isFinite(before.ts) || !/^[\da-f-]{36}$/i.test(before.id)) throw new AppError('err.notMember');
  const cursor = before.remoteCreatedAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(before.remoteCreatedAt) && Number.isFinite(Date.parse(before.remoteCreatedAt))
    ? before.remoteCreatedAt : new Date(before.ts).toISOString();
  const client = requireSupabase();
  const { data, error } = await client.from('hub_messages').select('*').eq('room_id', channel)
    .or(`created_at.lt.${cursor},and(created_at.eq.${cursor},id.lt.${before.id})`)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(OLDER_HISTORY_PAGE_SIZE);
  if (error) throw new AppError('err.backendUnavailable');
  const older = (data as HubMessageRow[]).map(toHubMessage);
  db.transaction((state) => {
    const merged = new Map((state.msgs[channel] ?? []).map((message) => [message.id, message]));
    for (const message of older) if (!merged.has(message.id)) merged.set(message.id, message);
    state.msgs[channel] = [...merged.values()].sort((a, b) => {
      const aTime = a.remoteCreatedAt ?? new Date(a.ts).toISOString();
      const bTime = b.remoteCreatedAt ?? new Date(b.ts).toISOString();
      return aTime.localeCompare(bTime) || a.id.localeCompare(b.id);
    });
  });
  return older.length === OLDER_HISTORY_PAGE_SIZE;
}

export async function fetchProfile(userId: string): Promise<User> {
  const client = requireSupabase();
  const { data, error } = await client.from('profiles').select('*').eq('id', userId).single();
  if (error) {
    console.error('Profile fetch failed', { code: error.code, message: error.message });
    throw new AppError(error.code === 'PGRST116' ? 'err.profileMissing' : 'err.backendUnavailable');
  }
  return toUser(data as ProfileRow, db.get().users[userId]);
}

export async function syncRemoteWorkspace(userId: string): Promise<void> {
  const client = requireSupabase();
  let profilesResult;
  let messagesResult;
  let blocksResult;
  for (let attempt = 0; attempt < 3; attempt++) {
    [profilesResult, messagesResult, blocksResult] = await Promise.all([
      client.from('profiles').select('*').order('username'),
      client.from('direct_messages')
        .select('*')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(2000),
      client.from('user_blocks').select('blocked_id').eq('blocker_id', userId),
    ]);
    const failures: { error: { code?: string; message?: string }; status: number }[] = [];
    if (profilesResult.error) failures.push({ error: profilesResult.error, status: profilesResult.status });
    if (messagesResult.error) failures.push({ error: messagesResult.error, status: messagesResult.status });
    if (blocksResult.error && !blockTableMissing(blocksResult.error)) failures.push({ error: blocksResult.error, status: blocksResult.status });
    if (!failures.length) break;
    const transient = failures.some(({ error, status }) => status === 0 || status >= 500 || /fetch|network|timeout/i.test(error.message ?? ''));
    if (!transient || attempt === 2) {
      console.error('Workspace sync failed', failures.map(({ error, status }) => ({ code: error.code, status, message: error.message })));
      throw new AppError('err.backendUnavailable');
    }
    await new Promise((resolve) => window.setTimeout(resolve, 300 * (attempt + 1)));
  }
  if (!profilesResult || !messagesResult || !blocksResult) throw new AppError('err.backendUnavailable');

  const remoteUsers = (profilesResult.data as ProfileRow[]).map((row) => toUser(row, db.get().users[row.id]));
  const dedupedRemote = new Map<string, User>();
  const seenUsernames = new Map<string, string>();
  for (const candidate of remoteUsers) {
    const uname = candidate.username.toLowerCase();
    const existingId = seenUsernames.get(uname);
    if (existingId && existingId !== candidate.id) {
      if (candidate.id === userId) {
        dedupedRemote.delete(existingId);
        seenUsernames.set(uname, candidate.id);
        dedupedRemote.set(candidate.id, candidate);
      }
      continue;
    }
    seenUsernames.set(uname, candidate.id);
    dedupedRemote.set(candidate.id, candidate);
  }
  const messages = chronologicalRemoteHistory(messagesResult.data as DirectMessageRow[]);
  const remoteChannels = new Set(messages.map((message) => message.ch));
  const groupedMessages = messages.reduce<Record<string, Message[]>>((groups, message) => {
    (groups[message.ch] ??= []).push(message);
    return groups;
  }, {});

  db.transaction((data) => {
    const studioUser = data.users['orbit-studio'];
    data.users = {
      ...(studioUser ? { 'orbit-studio': studioUser } : {}),
      ...Object.fromEntries(dedupedRemote.entries()),
    };

    for (const channel of Object.keys(data.msgs)) {
      if (channel.startsWith('dm:')) delete data.msgs[channel];
    }
    for (const channel of Object.keys(data.dms)) {
      data.dms[channel] = data.dms[channel].filter((id) => !id.startsWith('dm:'));
    }
    data.msgs = { ...data.msgs, ...groupedMessages };
    for (const channel of remoteChannels) {
      const [prefix, left, right] = channel.split(':');
      if (prefix !== 'dm' || !left || !right) continue;
      for (const participant of [left, right]) {
        data.dms[participant] ??= [];
        if (!data.dms[participant].includes(channel)) data.dms[participant].unshift(channel);
      }
    }
  });
  replaceRemoteBlocks(userId, (blocksResult.data as { blocked_id: string }[] | null ?? []).map((row) => row.blocked_id));
  await syncRemoteMarket(userId);
  await syncRemoteHubs(userId);
  await syncRemoteHubMessages(userId);
}

export function subscribeRemoteWorkspace(userId: string, onError: (error: Error) => void): () => void {
  const client = requireSupabase();
  let marketTimer: number | null = null;
  let hubsTimer: number | null = null;
  let roomTimers = new Map<string, number>();

  const scheduleMarketSync = () => {
    if (marketTimer !== null) return;
    marketTimer = window.setTimeout(() => {
      marketTimer = null;
      void syncRemoteMarket(userId).catch((error: unknown) => onError(error instanceof Error ? error : new Error('Shop sync failed')));
    }, 250);
  };

  const scheduleHubsSync = () => {
    if (hubsTimer !== null) return;
    hubsTimer = window.setTimeout(() => {
      hubsTimer = null;
      void syncRemoteHubs(userId).then(() => syncRemoteHubMessages(userId)).catch((error: unknown) => onError(error instanceof Error ? error : new Error('Community sync failed')));
    }, 250);
  };

  const scheduleRoomSync = (roomId: string) => {
    if (roomTimers.has(roomId)) return;
    const timer = window.setTimeout(() => {
      roomTimers.delete(roomId);
      void syncRemoteHubMessages(userId, roomId).catch((error: unknown) => onError(error instanceof Error ? error : new Error('Room message sync failed')));
    }, 180);
    roomTimers.set(roomId, timer);
  };

  const channel = client.channel(`workspace:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, (payload) => {
      if (payload.eventType === 'DELETE') {
        const row = payload.old as Partial<ProfileRow>;
        if (typeof row.id === 'string') db.transaction((state) => { delete state.users[row.id!]; });
        return;
      }
      const row = payload.new as ProfileRow;
      if (!row || typeof row.id !== 'string' || typeof row.username !== 'string' || typeof row.display_name !== 'string') return;
      db.transaction((state) => { state.users[row.id] = toUser(row, state.users[row.id]); });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages' }, (payload) => {
      if (payload.eventType === 'DELETE') {
        const row = payload.old as Partial<DirectMessageRow>;
        if (typeof row.id === 'string') removeCachedDirectMessage(row.id);
        return;
      }
      const row = payload.new as DirectMessageRow;
      if (!row || typeof row.id !== 'string' || typeof row.sender_id !== 'string' || typeof row.recipient_id !== 'string') return;
      cacheRemoteDirectMessage(row);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'market_listings' }, scheduleMarketSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'market_wallets', filter: `user_id=eq.${userId}` }, scheduleMarketSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hubs' }, scheduleHubsSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hub_rooms' }, scheduleHubsSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hub_members' }, scheduleHubsSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hub_messages' }, (payload) => {
      if (payload.eventType === 'DELETE') {
        const row = payload.old as { id?: string; room_id?: string };
        if (typeof row.id === 'string') removeCachedHubMessage(row.id, row.room_id);
        return;
      }
      const row = payload.new as { room_id?: string };
      if (row?.room_id) scheduleRoomSync(row.room_id);
    })
    .subscribe((status, error) => {
      if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && error) onError(error);
    });
  return () => {
    if (marketTimer !== null) window.clearTimeout(marketTimer);
    if (hubsTimer !== null) window.clearTimeout(hubsTimer);
    roomTimers.forEach((timer) => window.clearTimeout(timer));
    roomTimers.clear();
    void client.removeChannel(channel);
  };
}

export async function updateRemoteProfile(userId: string, values: { name?: string; bio?: string; avatar?: string | null; banner?: string | null; profileStroke?: string | null; profileTags?: string[]; profileTemplate?: 'clean' | 'halo' | 'frame'; hideGiftSenders?: boolean; chatFont?: 'sans' | 'display' | 'mono' | 'serif'; messageEffect?: 'none' | 'glow' | 'aurora' | 'ember'; equippedFrame?: string | null; equippedTheme?: string | null; equippedStickers?: string | null; equippedBadge?: string | null; presence?: Presence; statusText?: string }) {
  const client = requireSupabase();
  const update: Record<string, unknown> = {};
  if (values.name !== undefined) update.display_name = values.name;
  if (values.bio !== undefined) update.bio = values.bio;
  if (values.avatar !== undefined) update.avatar = values.avatar;
  if (values.banner !== undefined) update.banner = values.banner;
  if (values.profileStroke !== undefined) update.profile_stroke = values.profileStroke;
  if (values.profileTags !== undefined) update.profile_tags = values.profileTags;
  if (values.profileTemplate !== undefined) update.profile_template = values.profileTemplate;
  if (values.hideGiftSenders !== undefined) update.hide_gift_senders = values.hideGiftSenders;
  if (values.chatFont !== undefined) update.chat_font = values.chatFont;
  if (values.messageEffect !== undefined) update.message_effect = values.messageEffect;
  if (values.equippedFrame !== undefined) update.equipped_frame = values.equippedFrame;
  if (values.equippedTheme !== undefined) update.equipped_theme = values.equippedTheme;
  if (values.equippedStickers !== undefined) update.equipped_stickers = values.equippedStickers;
  if (values.equippedBadge !== undefined) update.equipped_badge = values.equippedBadge;
  if (values.presence !== undefined) update.presence = values.presence;
  if (values.statusText !== undefined) update.status_text = values.statusText;
  const { data, error } = await client.from('profiles').update(update).eq('id', userId).select('*').single();
  if (error || !data) {
    console.error('[updateRemoteProfile]', error);
    throw new AppError('err.profileUpdateFailed');
  }
  const row = data as ProfileRow;
  db.transaction((state) => { state.users[userId] = toUser(row, state.users[userId]); });
}

export async function setRemoteBirthday(userId: string, birthDate?: string, visible?: boolean): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('set_my_birthday', {
    next_birth_date: birthDate === undefined ? null : (birthDate || ''),
    next_visible: visible === undefined ? null : visible,
  });
  if (error && error.code !== 'PGRST202') {
    console.error('[setRemoteBirthday]', error);
    throw new AppError('err.profileUpdateFailed');
  }
  db.transaction((state) => {
    const u = state.users[userId];
    if (!u) return;
    if (birthDate !== undefined) u.birthday = birthDate || undefined;
    if (visible !== undefined) u.birthdayVisible = visible;
  });
}

export async function fetchPublicProfileDetails(targetUserId: string): Promise<{
  birthday?: string;
  birthdayVisible?: boolean;
  hideGiftSenders?: boolean;
  gifts: { listingId: string; listingName: string; listingKind: ListingKind; giftNote?: string | null; fromId: string | null; fromUsername: string | null; fromName: string | null; at: number }[];
} | null> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_public_profile_details', { target_user_id: targetUserId });
  if (error || !data || typeof data !== 'object') return null;
  const payload = data as {
    birth_date?: string | null;
    birthday_visible?: boolean;
    hide_gift_senders?: boolean;
    gifts?: { listing_id: string; listing_name: string; listing_kind: ListingKind; gift_note?: string | null; from_id: string | null; from_username: string | null; from_name: string | null; created_at: string }[];
  };
  const gifts = (payload.gifts ?? []).map((g) => ({
    listingId: g.listing_id,
    listingName: g.listing_name,
    listingKind: g.listing_kind,
    giftNote: g.gift_note ?? null,
    fromId: g.from_id,
    fromUsername: g.from_username,
    fromName: g.from_name,
    at: new Date(g.created_at).getTime(),
  }));
  db.transaction((state) => {
    const u = state.users[targetUserId];
    if (!u) return;
    if (payload.birth_date) u.birthday = payload.birth_date;
    u.birthdayVisible = payload.birthday_visible;
    u.hideGiftSenders = payload.hide_gift_senders;
    u.giftRecords = gifts;
    u.giftsReceived = gifts.map((g) => g.listingId);
    u.giftsReceivedCount = Math.max(u.giftsReceivedCount ?? 0, gifts.length);
  });
  return {
    birthday: payload.birth_date ?? undefined,
    birthdayVisible: payload.birthday_visible,
    hideGiftSenders: payload.hide_gift_senders,
    gifts,
  };
}

export async function adminRemoteGrantSparks(targetUserId: string, amount: number): Promise<number> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_grant_sparks', { target_user_id: targetUserId, amount });
  if (error || typeof data !== 'number') throw new AppError('err.notMember');
  return data;
}

export async function adminRemoteGrantAura(targetUserId: string, tier: 'ember' | 'flare' | 'nova' | null, expiresAt: number | null): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_set_user_aura', {
    target_user_id: targetUserId,
    next_tier: tier,
    expires_at: expiresAt === null ? null : new Date(expiresAt).toISOString(),
  });
  if (error) throw new AppError('err.notMember');
}

export async function adminRemoteSetRole(targetUserId: string, role: AcademyRole | 'member' | 'mod'): Promise<void> {
  const client = requireSupabase();
  const normalized: AcademyRole = role === 'member' ? 'student' : role === 'mod' ? 'mentor' : role;
  const { error } = await client.rpc('admin_set_user_role', { target_user_id: targetUserId, next_role: normalized });
  if (error) throw new AppError('err.notMember');
}

export async function mentorRemoteAwardBadge(targetUserId: string, listingId: string, giftNote?: string): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { target_user_id: targetUserId, target_listing_id: listingId };
  const cleanNote = giftNote?.trim().slice(0, 240);
  if (cleanNote) payload.gift_note = cleanNote;
  const { error } = await client.rpc('mentor_award_badge', payload);
  if (error) throw mapMarketError(error, 'err.notMember');
}

export async function adminRemoteDeleteUser(targetUserId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_delete_user', { target_user_id: targetUserId });
  if (error) throw new AppError('err.notMember');
}

export async function updateRemoteBlock(userId: string, otherId: string, blocked: boolean): Promise<void> {
  if (userId === otherId) throw new AppError('err.notMember');
  const client = requireSupabase();
  const result = blocked
    ? await client.from('user_blocks').insert({ blocker_id: userId, blocked_id: otherId })
    : await client.from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', otherId);
  if (result.error) throw new AppError('err.blockUpdateFailed');
  setRemoteBlocked(userId, otherId, blocked);
}

export async function syncRemoteBlocks(userId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.from('user_blocks').select('blocked_id').eq('blocker_id', userId);
  if (error && !blockTableMissing(error)) throw new AppError('err.backendUnavailable');
  replaceRemoteBlocks(userId, (data as { blocked_id: string }[] | null ?? []).map((row) => row.blocked_id));
}

function remoteConversation(channel: string, userId: string): string {
  const [prefix, left, right, ...extra] = channel.split(':');
  if (prefix !== 'dm' || !left || !right || extra.length || ![left, right].includes(userId) || left === right) {
    throw new AppError('err.notMember');
  }
  return left === userId ? right : left;
}

export async function insertRemoteMessage(input: {
  channel: string;
  userId: string;
  text: string;
  reply?: string;
  sticker?: string;
  image?: string;
  audio?: string;
  video?: string;
  videoRound?: boolean;
  poll?: Message['poll'];
}): Promise<Message> {
  const recipientId = remoteConversation(input.channel, input.userId);
  const client = requireSupabase();
  const rowPayload: Record<string, unknown> = {
    sender_id: input.userId,
    recipient_id: recipientId,
    body: input.text,
    image: input.image ?? null,
    sticker: input.sticker ?? null,
    reply_to: input.reply ?? null,
  };
  if (input.audio) rowPayload.audio = input.audio;
  if (input.video) rowPayload.video = input.video;
  if (input.videoRound) rowPayload.video_round = true;
  if (input.poll) rowPayload.poll = input.poll;
  const { data, error } = await client.from('direct_messages').insert(rowPayload).select('*').single();
  if (error) throw new AppError(error.code === '42501' ? 'err.messageRestricted' : 'err.messageSendFailed');
  const message = toMessage(data as DirectMessageRow);
  db.transaction((state) => {
    state.msgs[input.channel] ??= [];
    if (!state.msgs[input.channel].some((item) => item.id === message.id)) state.msgs[input.channel].push(message);
    for (const id of [input.userId, recipientId]) {
      state.dms[id] ??= [];
      if (!state.dms[id].includes(input.channel)) state.dms[id].unshift(input.channel);
    }
  });
  return message;
}

export async function insertRemoteHubMessage(input: { channel: string; userId: string; text: string; reply?: string; sticker?: string; image?: string; audio?: string; video?: string; videoRound?: boolean; poll?: Message['poll'] }): Promise<Message> {
  const hub = Object.values(db.get().hubs).find((item) => item.remote && item.members[input.userId] && item.rooms.some((room) => room.id === input.channel));
  if (!hub) throw new AppError('err.notMember');
  const client = requireSupabase();
  const { data, error } = await client.rpc('send_hub_message', {
    target_room_id: input.channel, message_body: input.text, message_image: input.image ?? null,
    message_sticker: input.sticker ?? null, reply_id: input.reply ?? null,
    message_audio: input.audio ?? null,
    message_video: input.video ?? null, message_video_round: input.videoRound ?? false,
    message_poll: input.poll ?? null,
  });
  if (error || !data) throw mapHubError(error, error?.code === '42501' ? 'err.notMember' : 'err.messageSendFailed');
  const message = toHubMessage(data as HubMessageRow);
  db.transaction((state) => {
    state.msgs[input.channel] ??= [];
    if (!state.msgs[input.channel].some((item) => item.id === message.id)) state.msgs[input.channel].push(message);
  });
  return message;
}

export async function voteRemotePoll(channel: string, messageId: string, optionId: string): Promise<void> {
  const client = requireSupabase();
  const dm = channel.startsWith('dm:');
  const { error } = await client.rpc(dm ? 'vote_direct_message_poll' : 'vote_hub_message_poll', dm
    ? { message_id: messageId, option_id: optionId }
    : { message_id: messageId, option_id: optionId, target_room_id: channel });
  if (error) throw new AppError('err.messageUpdateFailed');
  const row = db.get().msgs[channel]?.find((item) => item.id === messageId);
  if (row?.poll) {
    const refreshed = await (dm
      ? client.from('direct_messages').select('poll').eq('id', messageId).single()
      : client.from('hub_messages').select('poll').eq('id', messageId).single());
    if (!refreshed.error && refreshed.data?.poll) {
      db.transaction((state) => {
        const message = state.msgs[channel]?.find((item) => item.id === messageId);
        if (message) message.poll = refreshed.data.poll as Message['poll'];
      });
    }
  }
}

async function mutateRemoteHubMessage(
  rpc: 'edit_hub_message' | 'delete_hub_message' | 'toggle_hub_message_pin' | 'toggle_hub_message_reaction',
  channel: string,
  messageId: string,
  userId: string,
  value?: string,
): Promise<void> {
  if (!Object.values(db.get().hubs).some((hub) => hub.remote && hub.members[userId] && hub.rooms.some((room) => room.id === channel))) throw new AppError('err.notMember');
  const client = requireSupabase();
  const args = rpc === 'edit_hub_message'
    ? { message_id: messageId, new_body: value }
    : rpc === 'toggle_hub_message_reaction'
      ? { message_id: messageId, emoji: value }
      : { message_id: messageId };
  const { error } = await client.rpc(rpc, args);
  if (error) throw new AppError('err.messageUpdateFailed');
  if (rpc === 'delete_hub_message') {
    removeCachedHubMessage(messageId, channel);
    return;
  }
  await syncRemoteHubMessages(userId, channel);
}

export const editRemoteHubMessage = (channel: string, messageId: string, userId: string, text: string) =>
  mutateRemoteHubMessage('edit_hub_message', channel, messageId, userId, text);
export const deleteRemoteHubMessage = (channel: string, messageId: string, userId: string) =>
  mutateRemoteHubMessage('delete_hub_message', channel, messageId, userId);
export const pinRemoteHubMessage = (channel: string, messageId: string, userId: string) =>
  mutateRemoteHubMessage('toggle_hub_message_pin', channel, messageId, userId);
export const toggleRemoteHubReaction = (channel: string, messageId: string, userId: string, emoji: string) =>
  mutateRemoteHubMessage('toggle_hub_message_reaction', channel, messageId, userId, emoji);

async function mutateRemoteMessage(
  rpc: 'edit_direct_message' | 'delete_direct_message' | 'toggle_direct_message_pin' | 'toggle_direct_message_reaction',
  channel: string,
  messageId: string,
  userId: string,
  value?: string,
): Promise<void> {
  remoteConversation(channel, userId);
  const client = requireSupabase();
  const args = rpc === 'edit_direct_message'
    ? { message_id: messageId, new_body: value }
    : rpc === 'toggle_direct_message_reaction'
      ? { message_id: messageId, emoji: value }
      : { message_id: messageId };
  const { error } = await client.rpc(rpc, args);
  if (error) throw new AppError('err.messageUpdateFailed');
  if (rpc === 'delete_direct_message') {
    removeCachedDirectMessage(messageId);
    return;
  }
  const { data } = await client.from('direct_messages').select('*').eq('id', messageId).single();
  if (data) cacheRemoteDirectMessage(data as DirectMessageRow);
}

export function editRemoteMessage(channel: string, messageId: string, userId: string, text: string): Promise<void> {
  return mutateRemoteMessage('edit_direct_message', channel, messageId, userId, text);
}

export function deleteRemoteMessage(channel: string, messageId: string, userId: string): Promise<void> {
  return mutateRemoteMessage('delete_direct_message', channel, messageId, userId);
}

export function pinRemoteMessage(channel: string, messageId: string, userId: string): Promise<void> {
  return mutateRemoteMessage('toggle_direct_message_pin', channel, messageId, userId);
}

export function toggleRemoteReaction(channel: string, messageId: string, userId: string, emoji: string): Promise<void> {
  return mutateRemoteMessage('toggle_direct_message_reaction', channel, messageId, userId, emoji);
}
