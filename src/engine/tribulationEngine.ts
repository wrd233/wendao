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
  const current = REALMS[state.realmIndex];
  if (!current || !REALMS[state.realmIndex + 1]) return [];
  if (isGreaterPass(state.realmIndex) && state.realmSubStage < 2) {
    return [{ id: 'qi', label: '灵气', system: 'meridian', current: state.qi, required: subStageCost(state) }];
  }
  return greaterBreakthroughGates(state, caveQiPerSec);
}

export function greaterBreakthroughGates(state: GameState, caveQiPerSec?: number): BreakthroughGate[] {
  const req = REALMS[state.realmIndex].breakthroughReq;
  const installed = req.minPocketGeneration ? installedPocketIds(state.caveGrid) : null;
  const make = (id: string, label: string, system: SystemId, current: number, required = 0, unit?: string) =>
    ({ id, label, system, current, required, unit });
  const gates: BreakthroughGate[] = [
    make('qi', '灵气', 'meridian', state.qi, req.qi),
    make('spirit', '神识', 'meridian', state.spirit, req.spiritMin),
    make('tower', '锁妖塔', 'combat', state.bestTowerWave, req.minTowerWave, '层'),
    make('cave', '洞府聚灵', 'cave', req.minCaveQi ? caveQiPerSec ?? evaluateGameCave(state).totalQiPerSec : 0, req.minCaveQi, '每秒'),
    make('codex', '万象仙录', 'codex', state.discoveredCodex.length, req.minCodexCount, '条'),
    make('faith', '宗门香火', 'sect', state.sect.faith, req.minFaith),
    make('veins', '占领灵脉', 'sect', state.sect.controlledVeins.filter((id) => state.sectRts.firstClearedVeins.includes(id)).length, req.minControlledVeins, '处'),
    make('inscription', '天劫淬铭', 'refining', Object.keys(state.relicInscriptions).filter((id) => activeRelicInscription(state, id)).length, req.minInscribedRelics, '件'),
    make('pocket', '掌中洞天', 'cave', highestPocketGeneration({ pocketCores: state.pocketCores.filter((core) => installed?.has(core.id)) }), req.minPocketGeneration, '代'),
    make('laws', '装配真法', 'laws', verifiedActiveLaws(state).length, req.minEquippedLaws, '道'),
    make('stones', '灵石', 'combat', state.spiritStones, req.spiritStones),
  ];
  if (req.requireSmallCycle) {
    gates.splice(1, 0, {
      ...make('cycle', '打通小周天', 'meridian', Number(state.unlockedMeridians.includes('small_cycle')), 1),
      binary: true,
    });
  }
  return gates.filter((gate) => gate.required > 0);
}

export function meetsBreakthroughRequirements(state: GameState, gates = breakthroughGates(state)): boolean {
  return !!REALMS[state.realmIndex + 1] && !state.tribulation && !state.tribulationResult &&
    !state.refiningTrial && !state.refiningResult && !state.ascensionTrial && !state.ascensionResult &&
    gates.every((gate) => gate.current >= gate.required);
}

export function strikeDuration(strike: number): number {
  return [1.85, 1.65, 1.45][Math.floor(strike / 3)] ?? 1.45;
}

export function startTribulation(state: GameState): TribulationState {
  const relicCharges = state.equippedRelics.length > 0
    ? Math.min(3, state.equippedRelics.length + Number(state.equippedRelics.some((id) => phantomStage(state, id) === 4 && (state.relicSpiritExp[id] ?? 0) >= 100)))
    : 0;
  return {
    targetRealmIndex: state.realmIndex + 1,
    strike: 0,
    strikeTimeLeft: strikeDuration(0),
    hp: 100,
    relicCharges,
    guard: null,
    insight: 0, lateGuards: 0,
    lastHit: null,
  };
}

export function spiritGuardCost(targetRealmIndex: number, state?: Pick<GameState, 'unlockedTalents'>): number {
  return Math.ceil((4 + targetRealmIndex * 3) * (state && state.unlockedTalents.includes('thunder_ward') ? .65 : 1));
}

export function advanceLightning<T extends LightningState>(trial: T, lightning: readonly number[], seconds: number, strain: number) {
  const timeLeft = trial.strikeTimeLeft - seconds;
  if (timeLeft > 0) {
    return { trial: { ...trial, strikeTimeLeft: timeLeft }, outcome: 'waiting', remainingSec: 0 } as const;
  }

  const attack = (lightning[trial.strike] ?? 0) + strain;
  const absorbed = trial.guard === 'relic' ? attack : trial.guard === 'law' ? Math.ceil(attack * .9) :
    trial.guard === 'spirit' ? Math.ceil(attack * 0.68) : 0;
  const hp = Math.max(0, trial.hp - attack + absorbed);
  const strike = trial.strike + 1;
  const next = {
    ...trial,
    hp,
    strike,
    strikeTimeLeft: strikeDuration(strike),
    guard: null,
    lateGuards: (trial.lateGuards ?? 0) + Number(trial.strike >= lightning.length - 3 && !!trial.guard),
    insight: trial.insight + (trial.guard === 'relic' || trial.guard === 'law' ? 3 : trial.guard === 'spirit' ? 2 : 0),
    lastHit: { damage: attack - absorbed, absorbed },
  };
  const outcome = hp <= 0 ? 'failed' : strike >= lightning.length ? 'success' : 'struck';
  return { trial: next, outcome, remainingSec: -timeLeft } as const;
}

export function advanceTribulation(trial: TribulationState, seconds: number, strain: number) {
  const lightning = REALMS[trial.targetRealmIndex]?.tribulation?.lightning ?? [];
  const result = advanceLightning(trial, lightning, seconds, strain);
  return { ...result, trial: { ...result.trial, strikeTimeLeft: Math.max(0, result.trial.strikeTimeLeft - result.remainingSec) } };
}

export function lightningGuard<T extends LightningState>(trial: T, guard: 'spirit' | 'relic', spirit: number, cost: number, window = TRIBULATION_GUARD_WINDOW) {
  if (trial.guard || trial.strikeTimeLeft > window ||
    (guard === 'spirit' ? spirit < cost : trial.relicCharges <= 0)) return null;
  return {
    trial: { ...trial, guard, relicCharges: trial.relicCharges - Number(guard === 'relic') },
    spirit: spirit - (guard === 'spirit' ? cost : 0),
  };
}

export function gradeGoldenCore(state: GameState, hasCycle: boolean, insight: number, lateGuards = 0, hp = 0): number {
  const cave = evaluateGameCave(state);
  const used = new Set<string>();
  let pairs = 0;
  for (const { from, to, kind } of cave.relations) {
    if (kind !== 'generate' || state.caveGrid[from.row][from.col].buildingId !== 'spirit_spring' ||
      state.caveGrid[to.row][to.col].buildingId !== 'herb_plot') continue;
    const source = from.row + ':' + from.col;
    const target = to.row + ':' + to.col;
    if (used.has(source) || used.has(target)) continue;
    used.add(source);
    used.add(target);
    pairs++;
  }
  const score = Math.min(4, Math.floor(insight / 5)) + 2 * Number(hasCycle) +
    Number(pairs >= 3 || new Set(cave.formations.map(({ id }) => id)).size >= 3) +
    Number(lateGuards >= 2 && hp >= 35) + Number(state.goldenCoreCombatProof);
  return Math.min(9, 10 - score);
}
