import type { CSSProperties } from 'react';
import type { User } from '../data/types';
import { db } from '../data/db';
import { BANNER_GRADIENTS } from '../config';
import { buildBannerFlowCss, frameMotionClass, frameSpeedDuration } from './gradient';

export function bannerStyleFor(user: User, overrideBanner?: string): CSSProperties {
  const banner = overrideBanner !== undefined ? overrideBanner : user.banner;
  if (banner?.startsWith('frame:')) {
    const frame = db.get().listings[banner.slice(6)]?.frame;
    if (frame) {
      const animated = (frame.motion ?? (frame.spin ? 'spin' : 'none')) !== 'none';
      return {
        backgroundImage: buildBannerFlowCss(frame),
        backgroundSize: animated ? '200% 100%' : undefined,
        '--frame-speed': frameSpeedDuration(frame.speed),
      } as CSSProperties;
    }
  }
  if (banner?.startsWith('grad:')) {
    const found = BANNER_GRADIENTS.find((gradient) => gradient.id === banner);
    if (found) return { background: found.css };
  }
  if (banner && (banner.startsWith('data:image/') || /^https?:\/\//i.test(banner))) {
    return {
      backgroundImage: `url(${banner})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center center',
      backgroundRepeat: 'no-repeat',
    };
  }
  if (user.frame) {
    const frame = db.get().listings[user.frame]?.frame;
    if (frame) {
      const animated = (frame.motion ?? (frame.spin ? 'spin' : 'none')) !== 'none';
      return {
        backgroundImage: buildBannerFlowCss(frame),
        backgroundSize: animated ? '200% 100%' : undefined,
        '--frame-speed': frameSpeedDuration(frame.speed),
      } as CSSProperties;
    }
  }
  return { '--cover-hue': user.hue } as CSSProperties;
}

export function bannerMotionClassFor(user: User, overrideBanner?: string): string {
  const banner = overrideBanner !== undefined ? overrideBanner : user.banner;
  if (banner && !banner.startsWith('frame:')) return '';
  const frameId = banner?.startsWith('frame:') ? banner.slice(6) : user.frame;
  const frame = frameId ? db.get().listings[frameId]?.frame : undefined;
  const motion = frameMotionClass(frame);
  return motion ? `banner-animated ${motion}` : '';
}
