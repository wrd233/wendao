import { UNIFIED_RARITY_FRAMES } from '../../data/unifiedArtManifest';

export type FrameRank = keyof typeof UNIFIED_RARITY_FRAMES | 'immortal';

export function RarityFrame({ rank = 'common' }: { rank?: FrameRank }) {
  const frame = UNIFIED_RARITY_FRAMES[rank === 'immortal' ? 'mythic' : rank];
  return <span aria-hidden="true" className="rarity-frame" data-frame={frame.id}
    style={{ borderImageSource: `url("${frame.src}")` }} />;
}
