import { ASCENSION_RITE } from '../data/ascension';
import { MORTAL_GRAND_CAP } from '../data/grandTowerContract';
import { startAscension, completeAscension } from './ascensionEngine';
import type { AscensionTrial } from '../types/longLife';
import { grandMinorStage } from '../data/grandTower';
import { nextGrandRealm, realmForState } from '../data/realms';
import { breakthroughReserve } from './progressionEngine';
import { grandLootBox, readDemonPool } from './heartDemonEngine';
import { Math_ceil, Math_floor, Math_max, Math_min, Object_keys } from '../data/natalCraft/builtinRules';
import { K_ascensionResult, K_ascensionTrial, K_bestTowerWave, K_breakthroughReq, K_caveGrid, K_controlledVeins, K_damage, K_discoveredCodex, K_equippedRelics, K_every, K_filter, K_firstClearedVeins, K_guard, K_includes, K_lastHit, K_length, K_lightning, K_pocketCores, K_realmIndex, K_realmSubStage, K_refiningResult, K_refiningTrial, K_relicCharges, K_relicInscriptions, K_relicSpiritExp, K_remainingSec, K_sectRts, K_spirit, K_spiritStones, K_strikeTimeLeft, K_targetRealmIndex, K_totalQiPerSec, K_tribulation, K_tribulationResult, K_unlockedMeridians, K_unlockedTalents, V_breakthrough, V_inscription, V_relic, V_spirit, V_stones } from '../data/natalCraft/compactKeys';
import {startRite23} from './natalCraft/lifetime/rites';
import { isGreaterPass, subStageCost } from '../data/heartDemon';
import { REALMS } from '../data/realms';
import { createStarterCaveGrid, evaluateGameCave } from './caveGrid';
import { verifiedActiveLaws } from './lawEngine';
import { highestPocketGeneration, installedPocketIds } from './pocketCosmosEngine';
import type { LightningState } from '../types/longLife';
import type { GameState, SystemId, TribulationState } from '../types/game';
import { activeRelicInscription, phantomStage } from './phantomEngine';

export const TRIBULATION_GUARD_WINDOW = 0.78;

export interface BreakthroughGate {
  id: string;
  label: string;
  system: SystemId;
  current: number;
  required: number;
  unit?: string;
  binary?: true;
}

export function breakthroughGates(state: GameState, caveQiPerSec?: number): BreakthroughGate[] {
  const current = REALMS[state[K_realmIndex]];
  if (!current || !REALMS[state[K_realmIndex] + 1]) return [];
  if (state.grandTowerScale === 600 ? isGrandMinorPass(state) : isGreaterPass(state[K_realmIndex]) && state[K_realmSubStage] < 2) {
    return [{ id: 'qi', label: '灵气', system: 'meridian', current: state.qi, required: subStageCost(state) }];
  }
  return greaterBreakthroughGates(state, caveQiPerSec);
}

export function greaterBreakthroughGates(state: GameState, caveQiPerSec?: number): BreakthroughGate[] {
  const req = realmForState(state)[K_breakthroughReq];
  const installed = req.minPocketGeneration ? installedPocketIds(state[K_caveGrid]) : null;
  const make = (id: string, label: string, system: SystemId, current: number, required = 0, unit?: string) =>
    ({ id, label, system, current, required, unit });
  const gates: BreakthroughGate[] = [
    make('qi', '灵气', 'meridian', state.qi, req.qi),
    make(V_spirit, '神识', 'meridian', state[K_spirit], req.spiritMin),
    make('tower', '锁妖塔', 'combat', state[K_bestTowerWave], req.minTowerWave, state.grandTowerScale === 600 ? '关' : '层'),
    make('cave', '洞府聚灵', 'cave', req.minCaveQi ? caveQiPerSec ?? evaluateGameCave(state)[K_totalQiPerSec] : 0, req.minCaveQi, '每秒'),
    make('codex', '万象仙录', 'codex', state[K_discoveredCodex][K_length], req.minCodexCount, '条'),
    make('faith', '宗门香火', 'sect', state.sect.faith, req.minFaith),
    make('veins', '占领灵脉', 'sect', state.sect[K_controlledVeins][K_filter]((id) => state[K_sectRts][K_firstClearedVeins][K_includes](id))[K_length], req.minControlledVeins, '处'),
    make(V_inscription, '天劫淬铭', 'refining', Object_keys(state[K_relicInscriptions])[K_filter]((id) => activeRelicInscription(state, id))[K_length], req.minInscribedRelics, '件'),
    make('pocket', '掌中洞天', 'cave', highestPocketGeneration({ [K_pocketCores]: state[K_pocketCores][K_filter]((core) => installed?.has(core.id)) }), req.minPocketGeneration, '代'),
    make('laws', '装配真法', 'laws', verifiedActiveLaws(state)[K_length], req.minEquippedLaws, '道'),
    make(V_stones, '灵石', 'combat', state[K_spiritStones], req[K_spiritStones]),
  ];
  if (req.requireSmallCycle) {
    gates.splice(1, 0, {
      ...make('cycle', '打通小周天', 'meridian', Number(state[K_unlockedMeridians][K_includes]('small_cycle')), 1),
      binary: true,
    });
  }
  return gates[K_filter]((gate) => gate.required > 0);
}

export function meetsBreakthroughRequirements(state: GameState, gates = breakthroughGates(state)): boolean {
  return !!REALMS[state[K_realmIndex] + 1] && !state[K_tribulation] && !state[K_tribulationResult] &&
    !state[K_refiningTrial] && !state[K_refiningResult] && !state[K_ascensionTrial] && !state[K_ascensionResult] &&
    gates[K_every]((gate) => gate.current >= gate.required);
}

export function strikeDuration(strike: number): number {
  return [1.85, 1.65, 1.45][Math_floor(strike / 3)] ?? 1.45;
}

type GrandTrial = TribulationState & { demonRite?: .12 | .25 };
export function startTribulation(state: GameState, useDemonRite = false): GrandTrial {
  const gauge = state.heartDemonGauge ?? 0;
  const rite = useDemonRite && state.grandTowerScale === 600 && gauge >= 30 &&
    nextGrandRealm(state).realmIndex !== state.realmIndex && isGreaterPass(state.realmIndex);
  const relicCharges = state[K_equippedRelics][K_length] > 0
    ? Math_min(3, state[K_equippedRelics][K_length] + Number(state[K_equippedRelics].some((id) => phantomStage(state, id) === 4 && (state[K_relicSpiritExp][id] ?? 0) >= 100)))
    : 0;
  return {
    [K_targetRealmIndex]: state[K_realmIndex] + 1,
    ...(rite && { demonRite: gauge >= 70 ? .25 : .12 }),
    ...startRite23(state,V_breakthrough,String(state[K_realmIndex]+1)),
    strike: 0,
    [K_strikeTimeLeft]: strikeDuration(0),
    hp: 100,
    [K_relicCharges]: relicCharges,
    [K_guard]: null,
    insight: 0, lateGuards: 0,
    [K_lastHit]: null,
  };
}

export function spiritGuardCost(targetRealmIndex: number, state?: Pick<GameState, 'unlockedTalents'>): number {
  return Math_ceil((4 + targetRealmIndex * 3) * (state && state[K_unlockedTalents][K_includes]('thunder_ward') ? .65 : 1));
}

export function advanceLightning<T extends LightningState>(trial: T, lightning: readonly number[], seconds: number, strain: number) {
  const timeLeft = trial[K_strikeTimeLeft] - seconds;
  if (timeLeft > 0) {
    return { trial: { ...trial, [K_strikeTimeLeft]: timeLeft }, outcome: 'waiting', [K_remainingSec]: 0 } as const;
  }

  const risk = (trial as LightningState & Pick<GrandTrial, 'demonRite'>).demonRite;
  const pressure = risk === .25 ? 1.40 : risk === .12 ? 1.20 : 1;
  const attack = ((lightning[trial.strike] ?? 0) + strain) * pressure;
  const absorbed = trial[K_guard] === V_relic ? attack : trial[K_guard] === 'law' ? Math_ceil(attack * .9) :
    trial[K_guard] === V_spirit ? Math_ceil(attack * 0.68) : 0;
  const hp = Math_max(0, trial.hp - attack + absorbed);
  const strike = trial.strike + 1;
  const next = {
    ...trial,
    hp,
    strike,
    [K_strikeTimeLeft]: strikeDuration(strike),
    [K_guard]: null,
    lateGuards: (trial.lateGuards ?? 0) + Number(trial.strike >= lightning[K_length] - 3 && !!trial[K_guard]),
    insight: trial.insight + (trial[K_guard] === V_relic || trial[K_guard] === 'law' ? 3 : trial[K_guard] === V_spirit ? 2 : 0),
    [K_lastHit]: { [K_damage]: attack - absorbed, absorbed },
  };
  const outcome = hp <= 0 ? 'failed' : strike >= lightning[K_length] ? 'success' : 'struck';
  return { trial: next, outcome, [K_remainingSec]: -timeLeft } as const;
}

export function advanceTribulation(trial: GrandTrial, seconds: number, strain: number) {
  const lightning = REALMS[trial[K_targetRealmIndex]]?.[K_tribulation]?.[K_lightning] ?? [];
  const result = advanceLightning(trial, lightning, seconds, strain);
  return { ...result, trial: { ...result.trial, [K_strikeTimeLeft]: Math_max(0, result.trial[K_strikeTimeLeft] - result[K_remainingSec]) } };
}

export function lightningGuard<T extends LightningState>(trial: T, guard: 'spirit' | 'relic', spirit: number, cost: number, window = TRIBULATION_GUARD_WINDOW) {
  if (trial[K_guard] || trial[K_strikeTimeLeft] > window ||
    (guard === V_spirit ? spirit < cost : trial[K_relicCharges] <= 0)) return null;
  return {
    trial: { ...trial, [K_guard]: guard, [K_relicCharges]: trial[K_relicCharges] - Number(guard === V_relic) },
    [K_spirit]: spirit - (guard === V_spirit ? cost : 0),
  };
}

export function gradeGoldenCore(state: GameState, hasCycle: boolean, insight: number, lateGuards = 0, hp = 0): number {
  const cave = evaluateGameCave(state);
  const used = new Set<string>();
  let pairs = 0;
  for (const { from, to, kind } of cave.relations) {
    if (kind !== 'generate' || state[K_caveGrid][from.row][from.col].buildingId !== 'spirit_spring' ||
      state[K_caveGrid][to.row][to.col].buildingId !== 'herb_plot') continue;
    const source = from.row + ':' + from.col;
    const target = to.row + ':' + to.col;
    if (used.has(source) || used.has(target)) continue;
    used.add(source);
    used.add(target);
    pairs++;
  }
  const score = Math_min(4, Math_floor(insight / 5)) + 2 * Number(hasCycle) +
    Number(pairs >= 3 || new Set(cave.formations.map(({ id }) => id)).size >= 3) +
    Number(lateGuards >= 2 && hp >= 35) + Number(state.goldenCoreCombatProof);
  return Math_min(9, 10 - score);
}

export function isGrandMinorPass(s: GameState) {
  return s.grandTowerScale === 600 && s.realmIndex > 0 && s.realmIndex < 11 && grandMinorStage(s) < 3;
}

export function grandCultivationGoal(state: GameState) {
  const gates = breakthroughGates(state);
  const minor = isGrandMinorPass(state);
  return { gates, minor, requiresAscension: !minor && state.realmIndex === 10,
    ready: !state.realmCelebration && !state.pendingDestinyChoices.length && meetsBreakthroughRequirements(state, gates) };
}

// Commit on success only. Snapshot the risk at launch, so later gauge changes
// can neither reduce lightning pressure nor upgrade a low-risk receipt.
function demonRiteSuccessPatch(state: GameState, trial: GrandTrial): Partial<GameState> {
  const grade = trial.demonRite;
  const realm = trial.targetRealmIndex;
  if (state.grandTowerScale !== 600 || !grade || trial.hp <= 0 || realm !== state.realmIndex + 1 ||
      !isGreaterPass(state.realmIndex) || nextGrandRealm(state).realmIndex !== realm) return {};
  const bolts = realm === 11 ? ASCENSION_RITE.lightning : REALMS[realm].tribulation?.lightning;
  if (!bolts || trial.strike !== bolts.length) return {};
  const earned = state.demonTribulationBoxRealms ?? [];
  const patch: Partial<GameState> = { heartDemonGauge: 0,
    demonTribulationBonus: Math.max(state.demonTribulationBonus ?? 0, grade) };
  if (!earned.includes(realm)) {
    const pool = readDemonPool(state);
    const id = ['rite',state.reincarnationCount,realm].join('-');
    const box = grandLootBox(state, 'tribulation_box', state.bestTowerWave, id);
    patch.demonTribulationBoxRealms = [...earned, realm];
    patch.heartDemonPool = { ...pool, pendingBoxes: [...pool.pendingBoxes, box] };
  }
  return patch;
}

function crossDomain(state: GameState): Partial<GameState> {
  const next = nextGrandRealm(state);
  return { ...breakthroughReserve(state), ...next, minorSubStage: 0, realmSubStage: 0,
    ...(next.realmIndex === 2 && !state.caveGrid.flat().some(cell => cell.buildingId) && {
      caveGrid: createStarterCaveGrid(state.caveGrid.length, state.lastSavedAt),
    }),
    ...(next.realmIndex !== state.realmIndex && {
      unlockedSystems: [...new Set([...state.unlockedSystems, ...REALMS[next.realmIndex].unlocksSystems])],
      realmCelebration: { before: state.realmIndex, after: next.realmIndex },
    }) };
}

// Pure action for integration. Ascension has its own nine-heavens ritual.
export function beginGrandBreakthroughPatch(state: GameState, useDemonRite = false): Partial<GameState> | null {
  if (state.grandTowerScale !== 600) return null;
  const goal = grandCultivationGoal(state);
  if (!goal.ready) return null;
  if (goal.minor) {
    const next = (grandMinorStage(state) + 1) as 1|2|3;
    return { qi: state.qi - subStageCost(state), minorSubStage: next, realmSubStage: next === 3 ? 2 : 1 };
  }
  const next = nextGrandRealm(state);
  const spiritStones = state.spiritStones - (realmForState(state).breakthroughReq.spiritStones ?? 0);
  if (goal.requiresAscension) {
    const trial = startAscension(state);
    if (!trial) return null;
    const { demonRite } = startTribulation(state, useDemonRite);
    const ascensionTrial = { ...trial, ...(demonRite && { demonRite }) };
    return { spiritStones, ascensionTrial };
  }
  if (next.realmIndex !== state.realmIndex && REALMS[next.realmIndex].tribulation) {
    return { spiritStones, tribulation: startTribulation(state, useDemonRite) };
  }
  return { ...crossDomain(state), spiritStones };
}

export function advanceGrandTribulationPatch(state: GameState, seconds: number, strain = 0): Partial<GameState> | null {
  if (state.grandTowerScale !== 600 || !state.tribulation) return null;
  const { trial, outcome } = advanceTribulation(state.tribulation, seconds, strain);
  if (outcome === 'waiting' || outcome === 'struck') return { tribulation: trial };
  const success = outcome === 'success';
  const targetRealmIndex = trial.targetRealmIndex;
  const result = { targetRealmIndex, success, foundationGain: success ? trial.insight : 0 };
  return { tribulation: null, tribulationResult: result, ...(success && {
    ...crossDomain(state), ...demonRiteSuccessPatch(state, trial),
    tribulationFoundation: state.tribulationFoundation + result.foundationGain,
    ...(targetRealmIndex === 4 && { goldenCoreGrade: gradeGoldenCore(state,
      state.unlockedMeridians.includes('small_cycle'), trial.insight, trial.lateGuards, trial.hp) }),
  }) };
}

// Keep epoch inheritance and the nine-heavens victory receipt from the
// existing ascension engine. Change only the stage coordinates and life fields.
export function completeGrandAscension(state: GameState, trial: AscensionTrial & { demonRite?: .12 | .25 },
  base: GameState): GameState | null {
  if (state.grandTowerScale !== 600) return null;
  const next = completeAscension(state, trial, base);
  if (!next) return null;
  return { ...next, grandTowerScale: 600, domainSegment: 0, minorSubStage: 0, realmSubStage: 0,
    bestTowerWave: MORTAL_GRAND_CAP, imprintedSweepWave: MORTAL_GRAND_CAP,
    towerPeakWave: Math.max(MORTAL_GRAND_CAP, state.towerPeakWave),
    heartDemonFrontier: Math.max(MORTAL_GRAND_CAP, state.heartDemonFrontier ?? 0),
    heartDemonPool: state.heartDemonPool, heartDemonGauge: state.heartDemonGauge,
    demonTribulationBonus: state.demonTribulationBonus, demonTribulationBoxRealms: state.demonTribulationBoxRealms,
    idleClock: state.idleClock, idleChestBank: state.idleChestBank, chainPushBest: state.chainPushBest, demonSlayCount: state.demonSlayCount,
    daoClarityUntil: state.daoClarityUntil, legacyMigrationFloorCap: state.legacyMigrationFloorCap,
    ...demonRiteSuccessPatch(state, { ...trial, targetRealmIndex: 11 }) };
}
