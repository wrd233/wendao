import { ABYSS_BAND_SIZE, ABYSS_START } from './abyss';
import { getRealmByIndex } from './realms';
import type { DuelStyle } from '../engine/combat/DuelEngine';
import type { DuelOpponent } from '../engine/combat/duelPatterns';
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
  ['地仙', '承地镇渊', '磐石仙尊'],
  ['天仙', '凌霄御风', '御风仙尊'],
  ['金仙', '不朽金身', '不灭仙尊'],
  ['太乙真仙', '万法归一', '归墟仙尊'],
  ['大罗金仙', '自在诸天', '紫微仙尊'],
] as const;

export const immortalRankName = (rank: number) => IMMORTAL_RANKS[rank - 1]?.[0] ?? '太初真仙';
export const rankGateWave = (rank: number) => ABYSS_START - 1 + rank * ABYSS_BAND_SIZE;
export const realmForce = (index: number) => REALM_FORCE[index] ?? 1;
export const isGreaterPass = (index: number) => realmForce(index + 1) > realmForce(index);
export const subStageCost = (state: Pick<GameState, 'realmIndex' | 'realmSubStage'>) =>
  Math.ceil(getRealmByIndex(state.realmIndex).breakthroughReq.qi * (state.realmSubStage === 0 ? .14 : .27));

type PatternSet = DuelOpponent['patterns'];
const mirrors: Record<DuelStyle, PatternSet> = {
  sword: ['blink_slash', 'spiral_barrage', 'cross_grid'],
  poison: ['hazard_zones', 'spiral_barrage', 'blink_slash'],
  formation: ['turret_summon', 'cross_grid', 'hazard_zones'],
  thunder: ['cross_grid', 'spiral_barrage', 'blink_slash'],
  body: ['golden_reflect', 'blink_slash', 'cross_grid'],
};

export function scalingChallenger(id: string, name: string, title: string, might: number, patterns: PatternSet): DuelOpponent & { title: string } {
  return { id, name, title, maxHp: Math.round(680 * might ** .86), damage: Math.round(28 * might ** .24),
    speed: 110, preferredRange: 175, forceAwakening: id.startsWith('mirror-') || id.startsWith('immortal-'), patterns: [...patterns],
    openingLine: '此关，唯胜者可过。', awakeningLine: '且试我真正的手段。' };
}
export function heartDemonChallenger(realm: number, style: DuelStyle) {
  const daoPressureTier: DaoPressureTier = realm === 5 ? 1 : realm >= 6 ? 2 : 0;
  return { ...scalingChallenger(`mirror-${realm}`, '守境心魔', getRealmByIndex(realm + 1).name, realmForce(realm),
    mirrors[style]), daoPressureTier };
}

export function immortalRankChallenger(rank: number) {
  const entry = IMMORTAL_RANKS[rank - 1];
  if (!entry) return null;
  const patterns = Object.values(mirrors)[rank - 1];
  return scalingChallenger(`immortal-${rank}`, entry[2], entry[1], 2500 * 2.3 ** (rank - 1), patterns);
}
