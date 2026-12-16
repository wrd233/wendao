import type { Act, ScrollId, Witness } from '../../engine/exploration';
import type { InkEncounter, Play } from './score';

export { scrolls } from './scrolls';
export { inscription, type Inscription } from './inscriptions';
export type { InkEncounter } from './score';

// Only the reader's chosen scroll brings its score into the room.
const plays: Record<ScrollId, () => Promise<{ default: Play }>> = {
  pool: () => import('./pool'),
  tomb: () => import('./tomb'),
  kiln: () => import('./kiln'),
  ferry: () => import('./ferry'),
  star: () => import('./star'),
};

export async function loadScene(id: ScrollId, act: Act, witness: Witness): Promise<InkEncounter> {
  const { default: play } = await plays[id]();
  return play(act, witness);
}
