import { verifyDaoClue } from './daoLadderEngine';
import { singularityActive } from '../data/singularities';
import { starExtensionsUnlocked } from './progressionUnlocks';
import { CONSTELLATIONS, CONSTELLATION_MAP, CONSTELLATION_POINT_COST, type ConstellationId } from '../data/constellations';
import { STAR_CORES, STAR_CORE_MAP, STAR_CORE_REALMS, type StarCoreId } from '../data/starCores';
import { IMMORTAL_REALM_INDEX } from '../data/realms';
import { hasKarmaClear } from '../data/karmaRealms';
import { STAR_PALACES, TALENT_MAP, TALENT_POINT_LIMIT, type TalentBranch } from '../data/talents';
import type { GameState } from '../types/game';

export interface TalentPreset {
  name: string;
  talentRanks: Record<string, number>;
  activeConstellations: ConstellationId[];
  starCoreSockets: (StarCoreId | null)[];
}

export const TALENT_PRESET_LIMIT = 3;
export const emptyStarCoreSockets = (): (StarCoreId | null)[] => STAR_CORE_REALMS.map(() => null);

export function starRank(state: Pick<GameState, 'talentRanks'>, id: string) {
  return state.talentRanks[id] ?? 0;
}

export function palaceInvestment(state: Pick<GameState, 'talentRanks' | 'unlockedTalents'>, palace: TalentBranch) {
  return state.unlockedTalents.reduce((ranks, id) => ranks + (TALENT_MAP[id]?.branch === palace ? starRank(state, id) : 0), 0);
}

export function chosenStarPalaces(state: Pick<GameState, 'unlockedTalents'>) {
  return STAR_PALACES.filter((palace) => state.unlockedTalents.some((id) => TALENT_MAP[id].exclusiveGroup === palace));
}

export function starCoreForClue(state: GameState) {
  const palaces = chosenStarPalaces(state);
  const ranked = STAR_CORES.flatMap((core) => 'palace' in core ? [{ id: core.id, palace: core.palace }] : [])
    .sort((a, b) => Number(palaces.includes(b.palace)) - Number(palaces.includes(a.palace)) ||
      palaceInvestment(state, b.palace) - palaceInvestment(state, a.palace));
  return ranked.find(({ id }) => !state.ownedStarCores.includes(id))?.id ?? ranked[0].id;
}

export function constellationAffinity(state: GameState): Record<ConstellationId, number> {
  return Object.fromEntries(CONSTELLATIONS.map(({ id, palaces }) =>
    [id, palaces.reduce((sum, palace) => sum + palaceInvestment(state, palace), 0)])) as Record<ConstellationId, number>;
}

export const constellationSlots = (state: Pick<GameState, 'realmIndex' | 'ascensionCount' | 'clearedKarmaRealms'>) =>
  3 + Number(state.realmIndex === IMMORTAL_REALM_INDEX && state.ascensionCount > 0) + Number(hasKarmaClear(state, 'astral_palace'));

export const talentPointLimit = (state: Pick<GameState, 'clearedKarmaRealms'>) =>
  TALENT_POINT_LIMIT + 12 * Number(hasKarmaClear(state, 'astral_palace'));

export const hasConstellation = (state: Pick<GameState, 'activeConstellations' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, id: ConstellationId) =>
  starExtensionsUnlocked(state) && state.activeConstellations.includes(id);

export function lightConstellation(state: GameState, id: ConstellationId) {
  if (!starExtensionsUnlocked(state) || !Object.hasOwn(CONSTELLATION_MAP, id) || state.litConstellations.includes(id) ||
      state.talentPoints < CONSTELLATION_POINT_COST || constellationAffinity(state)[id] < CONSTELLATION_MAP[id].affinity) return null;
  const litConstellations = [...state.litConstellations, id];
  const bonus = Number(litConstellations.length % 3 === 0 && state.talentPointsEarned < talentPointLimit(state));
  return { talentPoints: state.talentPoints - CONSTELLATION_POINT_COST + bonus,
    talentPointsEarned: state.talentPointsEarned + bonus, litConstellations };
}

export function setConstellationActive(state: GameState, id: ConstellationId, active: boolean) {
  if (!active) return { activeConstellations: state.activeConstellations.filter((star) => star !== id) };
  if (!starExtensionsUnlocked(state) || !state.litConstellations.includes(id) || state.activeConstellations.includes(id) ||
      state.activeConstellations.length >= constellationSlots(state)) return null;
  return { activeConstellations: [...state.activeConstellations, id] };
}

export const hasStarCore = (state: Pick<GameState, 'starCoreSockets' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, id: StarCoreId) =>
  starExtensionsUnlocked(state) && state.starCoreSockets.some((core, index) => core === id && state.realmIndex >= STAR_CORE_REALMS[index]);

export function grantStarCore(state: Pick<GameState, 'ownedStarCores'>, id: StarCoreId) {
  return state.ownedStarCores.includes(id) ? state.ownedStarCores : [...state.ownedStarCores, id];
}

export function socketStarCore(state: GameState, index: number, id: StarCoreId | null) {
  if (!starExtensionsUnlocked(state) || STAR_CORE_REALMS[index] === undefined || state.realmIndex < STAR_CORE_REALMS[index] ||
      (id && (!Object.hasOwn(STAR_CORE_MAP, id) || !state.ownedStarCores.includes(id)))) return null;
  const starCoreSockets = state.starCoreSockets.map((core, slot) => slot === index ? id : id === core ? null : core);
  const clue = id && state.daoClues.find(({ dao, verified, starCoreId }) =>
    dao === 'talent_sovereign' && !verified &&
      (starCoreId === id || !starCoreId && state.carriedProofId !== 'talent_sovereign'));
  return { starCoreSockets, ...(clue ? verifyDaoClue(state, 'talent_sovereign', clue.source) : {}) };
}

export function palaceAmplification(state: GameState, palace: TalentBranch) {
  return STAR_CORES.some((core) => 'palace' in core && core.palace === palace && hasStarCore(state, core.id)) ? 1.25 : 1;
}

export function constellationCombat(state: GameState, overflowCrit: number, formationCount: number) {
  const active = (id: ConstellationId) => hasConstellation(state, id);
  const pace = (hasStarCore(state, 'constellation_core') ? 1.45 : 1) * (singularityActive(state, 'talent_sovereign') ? 2 : 1);
  return {
    swordRainInterval: active('pojun') ? 8 / pace : 0,
    freezeInterval: active('taiyin') ? 14 / pace : 0,
    shieldInterval: active('xuanwu') ? 12 / pace : 0,
    quickDash: active('taiyin') ? .25 : 0,
    shieldFraction: active('xuanwu') ? .18 : 0,
    leech: active('tanlang') ? Math.min(.12, overflowCrit * .25) : 0,
    lightning: active('qinglong'),
    burn: active('zhuque') ? (state.spiritFire ? .27 : .18) : 0,
    firstStrike: active('baihu') ? 1.65 : 1,
    redCrit: active('baihu'),
    swordRhythm: active('qisha'),
    ultimatePower: active('ziwei'),
    formationPower: formationCount > 0 && active('tianfu'),
  };
}
