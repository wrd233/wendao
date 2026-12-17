import { memo, use, useState } from 'react';
import { SceneUnavailable } from '../layout/SceneUi';
import type { WorldScrollProps } from './WorldScroll';

// Let the mountain's idle planner warm just this gate. The first visit
// requests the painting, projection and style together, never the practice arena.
type Scroll = typeof import('./WorldScroll');
let pending: Promise<Scroll | null> | undefined;

export function WorldMapStage(props: WorldScrollProps) {
  const [, retry] = useState(0);
  const scene = use(pending ??= import('./WorldScroll').catch(() => null));
  return scene ? <scene.WorldScroll {...props} />
    : <SceneUnavailable retry={() => { pending = undefined; retry(n => n + 1); }} />;
}

export default memo(WorldMapStage);
