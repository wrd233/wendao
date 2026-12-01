import type { GameState } from '../../types/game';
import { schoolRankScale } from '../../data/schools';
import { hasTalent } from '../talentEngine';

export function combatStyle(state: GameState) {
  const knows = (id: string) => hasTalent(state, id);
  const temple = state.activeSchoolId === 'jingang' ? schoolRankScale(state.schoolRank) : 0;
  const storm = state.activeSchoolId === 'taixu' ? schoolRankScale(state.schoolRank) : 0;
  return {
    heavySword: knows('sword_great'),
    extraSwords: knows('sword_many') ? 3 : 0,
    plague: knows('alchemy_plague'),
    jadeBody: (knows('body_root') ? .1 : 0) + (knows('body_indestructible') ? .4 : 0) + (knows('fusion_body') ? .2 : 0) + .22 * temple,
    guard: .08 * Number(knows('body_guard')) + .1 * temple,
    rebound: knows('body_reflect') ? 2.5 : temple ? 1.15 * temple : 0,
    frenzy: knows('body_rage'),
    leech: knows('body_recover') || knows('body_rage') || knows('fusion_alchemy'),
    thunderChains: knows('thunder_chain') ? 2 : knows('thunder_eye') ? 1 : 0,
    stormChance: .18 * storm,
    rageRate: 1 + .3 * Number(knows('thunder_flow')) + .18 * storm,
    openingStrike: knows('spirit_strike') ? 2 + Math.log1p(state.spirit / 250) : 1,
  };
}
