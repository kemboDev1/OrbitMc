import { createStore } from '../lib/store';
import type { AcademyRole, AuraSub, ID } from './types';

export interface UserCosmetics {
  theme: ID | null;
  frame: ID | null;
  stickerPack: ID | null;
  badge?: ID | null;
  accent: string | null;
  aura: AuraSub | null;
  isAdmin?: boolean;
  role?: AcademyRole | 'member' | 'mod';
  favorites?: ID[];
  xpMilestonesClaimed?: number[];
  chatFont?: 'sans' | 'display' | 'mono' | 'serif';
  messageEffect?: 'none' | 'glow' | 'aurora' | 'ember';
  banner?: string;
  profileStroke?: string;
  profileStrokeCustom?: boolean;
  profileTags?: string[];
  profileTemplate?: 'clean' | 'halo' | 'frame';
  birthday?: string;
  birthdayVisible?: boolean;
  hideGiftSenders?: boolean;
}

type CosmeticsMap = Record<ID, UserCosmetics>;

const store = createStore<CosmeticsMap>({}, 'orbitmc:cosmetics', (v) => typeof v === 'object' && v !== null && !Array.isArray(v));

export function getCosmetics(userId: ID): UserCosmetics | undefined {
  return store.get()[userId];
}

export function saveCosmetics(userId: ID, patch: Partial<UserCosmetics>): void {
  store.set((prev) => {
    const cur = prev[userId] ?? { theme: null, frame: null, stickerPack: null, accent: null, aura: null };
    return { ...prev, [userId]: { ...cur, ...patch } };
  });
}
