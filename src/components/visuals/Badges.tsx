import { REALMS } from '../../data/realms';
import { getTowerSegment } from '../../data/roguelike';
import { UNIFIED_REALM_BADGES, UNIFIED_TITLE_BADGES, UNIFIED_TOWER_BADGES, type UnifiedAsset } from '../../data/unifiedArtManifest';

function Medal({ asset, size }: { asset: UnifiedAsset; size: number }) {
  return <img className="craft-medal" alt="" aria-hidden="true" width={size} height={size}
    src={asset.src} />;
}

export function RealmBadge({ index, size = 32 }: { index: number; size?: number }) {
  const id = REALMS[index].id as keyof typeof UNIFIED_REALM_BADGES;
  return <Medal asset={UNIFIED_REALM_BADGES[id]} size={size} />;
}

export function TowerBadge({ floor, size = 32 }: { floor: number; size?: number }) {
  return <Medal asset={UNIFIED_TOWER_BADGES[getTowerSegment(floor).biome]} size={size} />;
}

export function TitleBadge({ title, size = 32 }: { title: keyof typeof UNIFIED_TITLE_BADGES; size?: number }) {
  return <Medal asset={UNIFIED_TITLE_BADGES[title]} size={size} />;
}
