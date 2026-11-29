import { Composition } from 'remotion';
import { OrbitMcPromo } from './OrbitMcPromo';
import { OrbitMcPromoVertical } from './OrbitMcPromoVertical';

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="OrbitMcPromo"
        component={OrbitMcPromo}
        durationInFrames={960}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="OrbitMcPromoVertical"
        component={OrbitMcPromoVertical}
        durationInFrames={960}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
