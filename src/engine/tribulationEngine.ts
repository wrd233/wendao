import { Math_ceil, Math_floor, Math_max, Math_min, Object_keys } from '../data/natalCraft/builtinRules';
import { K_ascensionResult, K_ascensionTrial, K_bestTowerWave, K_breakthroughReq, K_caveGrid, K_controlledVeins, K_damage, K_discoveredCodex, K_equippedRelics, K_every, K_filter, K_firstClearedVeins, K_guard, K_includes, K_lastHit, K_length, K_lightning, K_pocketCores, K_realmIndex, K_realmSubStage, K_refiningResult, K_refiningTrial, K_relicCharges, K_relicInscriptions, K_relicSpiritExp, K_remainingSec, K_sectRts, K_spirit, K_spiritStones, K_strikeTimeLeft, K_targetRealmIndex, K_totalQiPerSec, K_tribulation, K_tribulationResult, K_unlockedMeridians, K_unlockedTalents, V_breakthrough, V_inscription, V_relic, V_spirit, V_stones } from '../data/natalCraft/compactKeys';
import {startRite23} from './natalCraft/lifetime/rites';
import { isGreaterPass, subStageCost } from '../data/heartDemon';
import { REALMS } from '../data/realms';
import { evaluateGameCave } from './caveGrid';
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
  if (isGreaterPass(state[K_realmIndex]) && state[K_realmSubStage] < 2) {
    return [{ id: 'qi', label: '灵气', system: 'meridian', current: state.qi, required: subStageCost(state) }];
  }
  return greaterBreakthroughGates(state, caveQiPerSec);
}

export function greaterBreakthroughGates(state: GameState, caveQiPerSec?: number): BreakthroughGate[] {
  const req = REALMS[state[K_realmIndex]][K_breakthroughReq];
  const installed = req.minPocketGeneration ? installedPocketIds(state[K_caveGrid]) : null;
  const make = (id: string, label: string, system: SystemId, current: number, required = 0, unit?: string) =>
    ({ id, label, system, current, required, unit });
  const gates: BreakthroughGate[] = [
    make('qi', '灵气', 'meridian', state.qi, req.qi),
    make(V_spirit, '神识', 'meridian', state[K_spirit], req.spiritMin),
    make('tower', '锁妖塔', 'combat', state[K_bestTowerWave], req.minTowerWave, '层'),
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

export function startTribulation(state: GameState): TribulationState {
  const relicCharges = state[K_equippedRelics][K_length] > 0
    ? Math_min(3, state[K_equippedRelics][K_length] + Number(state[K_equippedRelics].some((id) => phantomStage(state, id) === 4 && (state[K_relicSpiritExp][id] ?? 0) >= 100)))
    : 0;
  return {
    [K_targetRealmIndex]: state[K_realmIndex] + 1,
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

  const attack = (lightning[trial.strike] ?? 0) + strain;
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

export function advanceTribulation(trial: TribulationState, seconds: number, strain: number) {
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
