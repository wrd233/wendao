import type { WorldBossId } from './playerLoopContract';
import { bossSpriteAsset, type EnemyArchetypeId, type TowerBossId } from './towerEcology';
import type { ArenaEnemy } from '../engine/towerInk/types';

export interface WorldBossArtSpec {
  bossSpriteId: TowerBossId;
  visualScale: number;
  auraColor: string;
  accentColor: string;
  glowColor: string;
  arenaBackdrop: string;
}

export const WORLD_BOSS_ART: Record<WorldBossId, WorldBossArtSpec> = {
  red_furnace_lord: {
    bossSpriteId: 'bone_furnace',
    visualScale: 2.25,
    auraColor: '#e05336',
    accentColor: '#f7c462',
    glowColor: 'rgba(224, 83, 54, 0.36)',
    arenaBackdrop: 'radial-gradient(ellipse at 50% 35%, rgba(217, 87, 59, 0.28), rgba(18, 10, 8, 0.94) 72%)',
  },
  nether_bone_emperor: {
    bossSpriteId: 'tribulation_corpse',
    visualScale: 2.25,
    auraColor: '#8d5ce6',
    accentColor: '#66e3c4',
    glowColor: 'rgba(141, 92, 230, 0.34)',
    arenaBackdrop: 'radial-gradient(ellipse at 50% 35%, rgba(124, 77, 214, 0.28), rgba(14, 11, 22, 0.94) 72%)',
  },
  vermilion_phoenix: {
    bossSpriteId: 'glaze_crow',
    visualScale: 2.3,
    auraColor: '#f05a38',
    accentColor: '#ffe07a',
    glowColor: 'rgba(240, 90, 56, 0.36)',
    arenaBackdrop: 'radial-gradient(ellipse at 50% 35%, rgba(235, 92, 52, 0.3), rgba(22, 11, 9, 0.94) 72%)',
  },
  abyss_kun: {
    bossSpriteId: 'star_devourer',
    visualScale: 2.38,
    auraColor: '#3f96e8',
    accentColor: '#9ee6ff',
    glowColor: 'rgba(63, 150, 232, 0.34)',
    arenaBackdrop: 'radial-gradient(ellipse at 50% 35%, rgba(45, 116, 204, 0.3), rgba(9, 15, 26, 0.94) 72%)',
  },
  chaos_sovereign: {
    bossSpriteId: 'abyss_lord',
    visualScale: 2.45,
    auraColor: '#b85cf2',
    accentColor: '#f7c96e',
    glowColor: 'rgba(184, 92, 242, 0.36)',
    arenaBackdrop: 'radial-gradient(ellipse at 50% 35%, rgba(152, 66, 214, 0.3), rgba(18, 10, 24, 0.94) 72%)',
  },
};

export function worldBossPortraitAsset(bossId: WorldBossId, enraged = false): string {
  const spec = WORLD_BOSS_ART[bossId];
  return bossSpriteAsset(spec.bossSpriteId, enraged);
}

export interface RaidMobVisualSpec {
  archetype: EnemyArchetypeId;
  visualScale: number;
  accent: string;
}

export function raidMobVisual(raidKind: NonNullable<ArenaEnemy['raidKind']>): RaidMobVisualSpec | null {
  switch (raidKind) {
    case 'furnace':
      return { archetype: 'bomber_spider', visualScale: 0.9, accent: '#ff8a5b' };
    case 'bone':
      return { archetype: 'wolf_stalker', visualScale: 0.88, accent: '#7ce8c8' };
    case 'gold':
      return { archetype: 'shaman_lantern', visualScale: 1.18, accent: '#ffd86b' };
    case 'pillar':
      return { archetype: 'laser_obelisk', visualScale: 1.48, accent: '#ff7048' };
    case 'spirit':
      return { archetype: 'archer_spirit', visualScale: 0.86, accent: '#ffb266' };
    case 'calf':
      return { archetype: 'swarm_mite', visualScale: 0.92, accent: '#8ad8ff' };
    default:
      return null;
  }
}
