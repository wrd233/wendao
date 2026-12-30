import { activeTechniqueCombos } from '../../data/gearDepth';
import { equippedAffixes } from '../gearDepthEngine';
import type { GameState } from '../../types/game';
import { schoolRankScale } from '../../data/schools';
import { hasTalent } from '../talentEngine';

export function combatStyle(state: GameState) {
  const knows = (id: string) => hasTalent(state, id);
  const temple = state.activeSchoolId === 'jingang' ? schoolRankScale(state.schoolRank) : 0;
  const storm = state.activeSchoolId === 'taixu' ? schoolRankScale(state.schoolRank) : 0;
  const combos = activeTechniqueCombos(state.equippedTechniques).map(({ id }) => id);
  const affixes = equippedAffixes(state);
  const combat = (key: string) => affixes.reduce((total, { rule, value }) => total + ('combat' in rule && rule.combat === key ? value : 0), 0);
  return {
    affixPierce: Math.min(.85, combat('pierce')),
    affixWind: Math.min(.55, combat('wind')),
    affixHunter: combat('hunter'),
    earthStars: combos.includes('earth_stars'),
    thunderCombo: combos.includes('thunder_fire'),
    duskPoison: combos.includes('venom_field'),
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
    rageRate: 1 + (combos.includes('still_mind') ? .4 : 0) + .3 * Number(knows('thunder_flow')) + .18 * storm,
    openingStrike: knows('spirit_strike') ? 2 + Math.log1p(state.spirit / 250) : 1,
  };
}
