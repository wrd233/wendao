import { MAX_SCHOOL_RANK, SCHOOL_RANK_DUELS, schoolMinRealm, SCHOOLS, type SchoolId } from '../data/schools';
import type { AttributeId, SixAttributes } from '../types/attributes';
import type { GameState } from '../types/game';
import { computeSixAttributes } from './attributeEngine';
import { evaluateGameCave, permanentCaveLeylines } from './caveGrid';
import { repriceSchoolBazaar } from './bazaarEngine';
import { talentPointGrant } from './talentEngine';

export function schoolAdmission(state: GameState, id: SchoolId, cave = evaluateGameCave(state), attributes: SixAttributes = computeSixAttributes(state, cave)) {
  const school = SCHOOLS[id];
  const gates = Object.entries(school.requirements).map(([key, required]) => ({
    id: key as AttributeId | 'formations' | 'buildings', required, current: attributes[key as AttributeId].value,
  }));
  if (school.caveRequirement) {
    gates.push({ id: 'formations', required: school.caveRequirement.formations, current: cave.formations.length },
      { id: 'buildings', required: school.caveRequirement.buildings, current: cave.cells.flat().filter((cell) => cell.effectiveLevel > 0).length });
  }
  return { gates, eligible: state.realmIndex >= schoolMinRealm(school) && !state.activeSchoolId && gates.every(({ current, required }) => current >= required) };
}

export function joinSchool(state: GameState, id: SchoolId) {
  if (state.activeSchoolId || !state.unlockedSystems.includes('school') || !Object.hasOwn(SCHOOLS, id) || !schoolAdmission(state, id).eligible) return null;
  return { activeSchoolId: id, schoolRank: SCHOOLS[id].minRealm ? 0 as const : 1 as const };
}

export function nextSchoolDuel({ activeSchoolId, schoolRank }: Pick<GameState, 'activeSchoolId' | 'schoolRank'>) {
  if (!activeSchoolId || schoolRank >= MAX_SCHOOL_RANK) return null;
  return SCHOOL_RANK_DUELS[activeSchoolId].find((gate) => gate.nextRank === schoolRank + 1) ?? null;
}

export function promoteSchoolRank(state: GameState, gateId?: string): Partial<GameState> | null {
  const gate = nextSchoolDuel(state);
  if (!gate || (gateId !== undefined && gate.id !== gateId)) return null;
  const schoolRank = gate.nextRank;
  return {
    schoolRank,
    immortalSeekTokens: state.immortalSeekTokens + gate.tokens,
    ...talentPointGrant(state, gate.talentPoints),
    ...(state.activeSchoolId === 'wanbao' && { bazaar: repriceSchoolBazaar(state, schoolRank) }),
  };
}

export function schoolTrialProgress(state: GameState, cave = evaluateGameCave(state)) {
  if (!state.activeSchoolId) return [];
  const trials = SCHOOLS[state.activeSchoolId].trials;
  return trials.map((trial, index) => {
    const current = trial.read(state, cave);
    const claimed = state.claimedSchoolTrials.includes(trial.id);
    const claimable = !claimed && current >= trial.target &&
      (index === 0 || state.claimedSchoolTrials.includes(trials[index - 1].id));
    return { ...trial, current, claimed, claimable };
  });
}

export function claimSchoolTrial(state: GameState, trialId: string, random = Math.random) {
  if (!state.activeSchoolId || !schoolTrialProgress(state).some((trial) => trial.id === trialId && trial.claimable)) return null;
  const id = state.activeSchoolId;
  const claimedSchoolTrials = [...state.claimedSchoolTrials, trialId];
  const seal = claimedSchoolTrials.length === SCHOOLS[id].trials.length && !state.earnedSchoolSeals.includes(id);
  const earnedSchoolSeals = seal ? [...state.earnedSchoolSeals, id] : state.earnedSchoolSeals;
  return {
    claimedSchoolTrials,
    earnedSchoolSeals,
    caveLeylines: seal && id === 'xuantian' ? permanentCaveLeylines({ ...state, earnedSchoolSeals }, state.caveLeylines, random) : state.caveLeylines,
    ...talentPointGrant(state, 1),
  };
}

export function schoolLegacy(state: GameState, base: GameState) {
  return {
    earnedSchoolSeals: state.earnedSchoolSeals,
    lifeStartTreasureDraws: state.gacha.totalDraws,
    caveLeylines: permanentCaveLeylines(state, base.caveLeylines),
    bazaar: { ...base.bazaar, blueprints: state.bazaar.blueprints,
      freeRerolls: base.bazaar.freeRerolls + (state.earnedSchoolSeals.includes('wanbao') ? 2 : 0) },
  };
}
