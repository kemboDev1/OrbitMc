import { Composition } from 'remotion';
import { OrbitMcPromo } from './OrbitMcPromo';

export const RemotionRoot = () => {
  return (
    <Composition
      id="OrbitMcPromo"
      component={OrbitMcPromo}
      durationInFrames={960}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};
