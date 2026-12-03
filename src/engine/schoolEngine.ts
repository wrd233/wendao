import { daoDeals } from './daoLadderEngine';
import { MAX_SCHOOL_RANK, SCHOOL_RANK_DUELS, schoolMinRealm, SCHOOLS, type SchoolId, type SchoolRankDuel } from '../data/schools';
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

export function nextSchoolGate({ activeSchoolId, schoolRank }: Pick<GameState, 'activeSchoolId' | 'schoolRank'>): SchoolRankDuel | null {
  if (!activeSchoolId || schoolRank >= MAX_SCHOOL_RANK) return null;
  return SCHOOL_RANK_DUELS[activeSchoolId].find((gate) => gate.nextRank === schoolRank + 1) ?? null;
}

export function schoolDuelStatus(state: Pick<GameState, 'activeSchoolId' | 'schoolRank' | 'realmIndex' | 'claimedSchoolTrials'>) {
  const gate = nextSchoolGate(state);
  if (!gate || !state.activeSchoolId) return { gate: null, unlocked: false, missingRealm: null as number | null, missingTrialLabel: null as string | null };
  const missingRealm = state.realmIndex < gate.requirement.minRealm ? gate.requirement.minRealm : null;
  const trialIdx = gate.requirement.trialIndex;
  const requiredTrial = trialIdx !== null ? SCHOOLS[state.activeSchoolId].trials[trialIdx] : null;
  const missingTrialLabel = requiredTrial && !state.claimedSchoolTrials.includes(requiredTrial.id) ? requiredTrial.label : null;
  return { gate, unlocked: missingRealm === null && missingTrialLabel === null, missingRealm, missingTrialLabel };
}

export function nextSchoolDuel(state: Pick<GameState, 'activeSchoolId' | 'schoolRank'> & Partial<Pick<GameState, 'realmIndex' | 'claimedSchoolTrials'>>) {
  const gate = nextSchoolGate(state);
  if (!gate || !state.activeSchoolId) return null;
  if (state.realmIndex !== undefined && state.realmIndex < gate.requirement.minRealm) return null;
  if (state.claimedSchoolTrials !== undefined && gate.requirement.trialIndex !== null) {
    const trial = SCHOOLS[state.activeSchoolId].trials[gate.requirement.trialIndex];
    if (trial && !state.claimedSchoolTrials.includes(trial.id)) return null;
  }
  return gate;
}

export function promoteSchoolRank(state: GameState, gateId?: string): Partial<GameState> | null {
  const gate = nextSchoolDuel(state);
  if (!gate || (gateId !== undefined && gate.id !== gateId)) return null;
  const schoolRank = gate.nextRank;
  const activeId = state.activeSchoolId!;
  const grandmasterCleared = gate.isGrandmaster && !state.schoolGrandmasterCleared.includes(activeId)
    ? [...state.schoolGrandmasterCleared, activeId] : state.schoolGrandmasterCleared;
  return {
    schoolRank,
    schoolGrandmasterCleared: grandmasterCleared,
    immortalSeekTokens: state.immortalSeekTokens + gate.tokens,
    ...talentPointGrant(state, gate.talentPoints),
    ...(activeId === 'wanbao' && { bazaar: repriceSchoolBazaar(state, schoolRank) }),
  };
}

export function schoolTrialProgress(state: GameState, cave = evaluateGameCave(state)) {
  if (!state.activeSchoolId) return [];
  const trials = SCHOOLS[state.activeSchoolId].trials;
  return trials.map((trial, index) => {
    const current = trial.read(state, cave);
    const trades = trial.id === 'wanbao_catalogue' ? daoDeals(state) + (state.daoEvidence.craftedCurios ?? 0) : null;
    const claimed = state.claimedSchoolTrials.includes(trial.id);
    const claimable = !claimed && (current >= trial.target || (trades !== null && trades >= 2)) &&
      (index === 0 || state.claimedSchoolTrials.includes(trials[index - 1].id));
    return { ...trial, current, trades, claimed, claimable };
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
    schoolGrandmasterCleared: state.schoolGrandmasterCleared ?? [],
    lifeStartTreasureDraws: state.gacha.totalDraws,
    caveLeylines: permanentCaveLeylines(state, base.caveLeylines),
    bazaar: { ...base.bazaar, blueprints: state.bazaar.blueprints,
      freeRerolls: base.bazaar.freeRerolls + (state.earnedSchoolSeals.includes('wanbao') ? 2 : 0) },
  };
}

export function schoolCombatPerks(state: Pick<GameState, 'activeSchoolId' | 'schoolRank' | 'schoolGrandmasterCleared'>) {
  const id = state.activeSchoolId;
  const rank = state.schoolRank;
  const gm = new Set(state.schoolGrandmasterCleared ?? []);
  const has = (school: SchoolId, minRank: number) => (id === school && rank >= minRank) || (minRank === 6 && gm.has(school));
  return {
    qingyunDodgeBlade: has('qingyun', 2),
    qingyunParryBlades: has('qingyun', 3) || gm.has('qingyun'),
    qingyunCounterBonus: has('qingyun', 4) ? .25 : 0,
    qingyunReflectPierce: has('qingyun', 5) ? .30 : 0,
    qingyunPoiseBonus: gm.has('qingyun') || has('qingyun', 6) ? .30 : 0,
    baicaoSkillHeal: has('baicao', 2) ? .08 : 0,
    baicaoParryHeal: has('baicao', 4) ? .12 : 0,
    baicaoRevive: has('baicao', 5) || gm.has('baicao'),
    xuantianFieldExtend: has('xuantian', 2) ? 1.5 : 0,
    xuantianTurretRage: has('xuantian', 3) ? 25 : 0,
    xuantianFieldPoise: gm.has('xuantian') || has('xuantian', 6) ? 2 : has('xuantian', 4) ? 1.5 : 1,
    xuantianStartShield: has('xuantian', 5) ? .15 : 0,
    wanbaoDodgeParryHeal: has('wanbao', 2) ? .08 : 0,
    wanbaoStartShield: has('wanbao', 3) || gm.has('wanbao') ? .18 : 0,
    wanbaoCritDrop: has('wanbao', 5) || gm.has('wanbao'),
    jiuyouLeech: has('jiuyou', 2) ? .02 : 0,
    jiuyouParryVenom: has('jiuyou', 4),
    jiuyouLowHpBoost: has('jiuyou', 5) || gm.has('jiuyou'),
    jingangSkillShock: has('jingang', 3),
    jingangParryShield: has('jingang', 4) ? .15 : 0,
    jingangDodgePoise: has('jingang', 6) || gm.has('jingang'),
    taixuParryThunder: has('taixu', 2),
    taixuSkillThunder: has('taixu', 4) || gm.has('taixu'),
    taixuThunderPoise: has('taixu', 5) ? 1.45 : 1,
    xingqiongDodgeRage: has('xingqiong', 2) ? 15 : 0,
    xingqiongParryRage: has('xingqiong', 3) ? 20 : 0,
    xingqiongUltFreeze: has('xingqiong', 5) || gm.has('xingqiong'),
  };
}

export type SchoolCombatPerks = ReturnType<typeof schoolCombatPerks>;
