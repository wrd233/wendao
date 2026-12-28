import { grandDomainIndex, grandMinorStage, grandRealmForce, grandRealmSpec, GRAND_MINOR_FORCE, type GrandProgress } from './grandTower';
import { GRAND_ABYSS_BAND_SIZE, MORTAL_GRAND_CAP } from './grandTowerContract';
import { ABYSS_BAND_SIZE, ABYSS_START } from './abyss';
import { getRealmByIndex } from './realms';
import type { DuelStyle } from '../engine/combat/DuelEngine';
import type { DuelArenaTheme, DuelOpponent } from '../engine/combat/duelPatterns';
import type { GameState } from '../types/game';
import type { DaoPressureTier } from './karmaRealms';

export const REALM_FORCE = [1, 1, 2, 2, 4.5, 10.5, 25, 25, 62, 150, 360, 900] as const;
const SUB_STAGE_NAMES = ['初期', '中期', '圆满'] as const;
const SUB_STAGE_TIERS = ['一重', '二重', '极境'] as const;

export function realmStageDisplay(name: string, stage: GameState['realmSubStage']) {
  if (name.endsWith('初期')) return { name: name.replace(/初期$/, SUB_STAGE_NAMES[stage]) };
  return { name, badge: name.endsWith('圆满') ? SUB_STAGE_TIERS[stage] : SUB_STAGE_NAMES[stage] };
}

export const IMMORTAL_RANKS = [
  ['地仙', '承地镇渊', '磐石仙尊', 'stone', ['golden_reflect', 'quake_slam', 'expanding_rings', 'vortex_pull']],
  ['天仙', '凌霄御风', '御风仙尊', 'sword', ['blink_slash', 'orbit_blades', 'sword_rain', 'spiral_barrage']],
  ['金仙', '不朽金身', '不灭仙尊', 'stone', ['golden_reflect', 'safe_eye', 'quake_slam', 'mirror_clones']],
  ['太乙真仙', '万法归一', '归墟仙尊', 'void', ['vortex_pull', 'star_beams', 'toxic_tide', 'turret_summon']],
  ['大罗金仙', '自在诸天', '紫微仙尊', 'astral', ['star_beams', 'safe_eye', 'sword_rain', 'mirror_clones']],
] as const satisfies readonly (readonly [string, string, string, DuelArenaTheme, DuelOpponent['patterns']])[];

export const immortalRankName = (rank: number) => IMMORTAL_RANKS[rank - 1]?.[0] ?? '太初真仙';
export const rankGateWave = (rank: number, state?: Pick<GameState, 'grandTowerScale'>) => state?.grandTowerScale === 600
  ? MORTAL_GRAND_CAP + rank * GRAND_ABYSS_BAND_SIZE : ABYSS_START - 1 + rank * ABYSS_BAND_SIZE;
export const realmForce = (index: number, state?: GrandProgress) => state?.grandTowerScale === 600 ? grandRealmForce(grandDomainIndex(state)) : REALM_FORCE[index] ?? 1;
export const realmMartialTraining = (index: number) => 1.105 ** (10.8 * Math.min(9, Math.max(0, index - 1)) + 7 * Math.max(0, index - 10));
export const isGreaterPass = (index: number) => realmForce(index + 1) > realmForce(index);
export function subStageGains(index: number, stage: GameState['realmSubStage'], state?: GrandProgress) {
  if (state?.grandTowerScale === 600) {
    const d = grandDomainIndex(state);
    // Carry the preceding full minor tier across the reset, including the loss of early edge speed.
    const speed = d === 0 ? 1.25 : d === 1 ? 1.125 : 1;
    return { martial: grandRealmForce(d) * GRAND_MINOR_FORCE[3] ** d * 1.25 / speed *
      GRAND_MINOR_FORCE[grandMinorStage(state)], breath: 1 };
  }
  const early = index === 1;
  return {
    martial: realmMartialTraining(index) * (1 + (early ? .18 : .08) * stage),
    breath: early ? 1 + .20 * stage : 1,
  };
}

export function subStageCost(state: GrandProgress) {
  if (state.grandTowerScale === 600) return !state.realmIndex ? 360 :
    grandRealmSpec(grandDomainIndex(state)).stages[grandMinorStage(state)].target;
  const qi = getRealmByIndex(state.realmIndex).breakthroughReq.qi;
  if (state.realmIndex === 1) return Math.ceil(qi * (state.realmSubStage === 0 ? .20 : .50));
  return Math.ceil(qi * (state.realmSubStage === 0 ? .14 : .27));
}

type PatternSet = DuelOpponent['patterns'];
const mirrors = {
  sword: { arenaTheme: 'sword', patterns: ['blink_slash', 'orbit_blades', 'sword_rain', 'spiral_barrage'] },
  poison: { arenaTheme: 'venom', patterns: ['hazard_zones', 'toxic_tide', 'vortex_pull', 'mirror_clones'] },
  formation: { arenaTheme: 'five_elements', patterns: ['turret_summon', 'cross_grid', 'safe_eye', 'star_beams'] },
  thunder: { arenaTheme: 'thunder', patterns: ['cross_grid', 'thunder_pillars', 'quake_slam', 'spiral_barrage'] },
  body: { arenaTheme: 'stone', patterns: ['golden_reflect', 'expanding_rings', 'quake_slam', 'blink_slash'] },
} as const satisfies Record<DuelStyle, Pick<DuelOpponent, 'arenaTheme' | 'patterns'>>;

export function scalingChallenger(id: string, name: string, title: string, might: number, patterns: PatternSet): DuelOpponent & { title: string } {
  return { id, name, title, maxHp: Math.round(680 * might ** .86), damage: Math.round(28 * might ** .24),
    speed: 110, preferredRange: 175, forceAwakening: id.startsWith('mirror-') || id.startsWith('immortal-'), patterns: [...patterns],
    openingLine: '此关，唯胜者可过。', awakeningLine: '且试我真正的手段。' };
}
export function heartDemonChallenger(realm: number, style: DuelStyle, state?: GrandProgress) {
  const daoPressureTier: DaoPressureTier = 0;
  const { patterns, arenaTheme } = mirrors[style];
  const force = realmForce(realm, state);
  const opponent = scalingChallenger(`mirror-${realm}`, '守境心魔', getRealmByIndex(realm + 1).name, force, patterns);
  return { ...opponent, maxHp: Math.round(1450 * force ** .64), damage: Math.round(24 * force ** .16),
    arenaTheme, daoPressureTier };
}

export function immortalRankChallenger(rank: number) {
  const entry = IMMORTAL_RANKS[rank - 1];
  if (!entry) return null;
  const [, title, keeper, arenaTheme, patterns] = entry;
  return { ...scalingChallenger(`immortal-${rank}`, keeper, title, 2500 * 2.3 ** (rank - 1), patterns), maxHp: Math.round(135_000 * 1.32 ** (rank - 1)), damage: 30 + 7 * rank, arenaTheme };
}
