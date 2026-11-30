import { REALMS } from '../data/realms';
import { evaluateGameCave } from './caveGrid';
import type { LightningState } from '../types/longLife';
import type { GameState, TribulationState } from '../types/game';

export const TRIBULATION_GUARD_WINDOW = 0.78;

export function meetsBreakthroughRequirements(state: GameState): boolean {
  const current = REALMS[state.realmIndex];
  if (!current || !REALMS[state.realmIndex + 1] || state.tribulation || state.refiningTrial) return false;
  const req = current.breakthroughReq;
  return state.qi >= req.qi &&
    state.spirit >= req.spiritMin &&
    state.bestTowerWave >= (req.minTowerWave ?? 0) &&
    state.discoveredCodex.length >= (req.minCodexCount ?? 0) &&
    state.sect.faith >= (req.minFaith ?? 0) &&
    state.sect.controlledVeins.length >= (req.minControlledVeins ?? 0) &&
    Object.keys(state.relicInscriptions).length >= (req.minInscribedRelics ?? 0) &&
    (!req.minCaveQi || evaluateGameCave(state).totalQiPerSec >= req.minCaveQi) &&
    state.spiritStones >= (req.spiritStones ?? 0) &&
    (!req.requireSmallCycle || state.unlockedMeridians.includes('small_cycle'));
}

export function strikeDuration(strike: number): number {
  return [1.85, 1.65, 1.45][Math.floor(strike / 3)] ?? 1.45;
}

export function startTribulation(state: GameState): TribulationState {
  const relicCharges = state.equippedRelics.length > 0
    ? Math.min(3, state.equippedRelics.length + Number(state.equippedRelics.some((id) => (state.relicSpiritExp[id] ?? 0) >= 100)))
    : 0;
  return {
    targetRealmIndex: state.realmIndex + 1,
    strike: 0,
    strikeTimeLeft: strikeDuration(0),
    hp: 100,
    relicCharges,
    guard: null,
    insight: 0,
    lastHit: null,
  };
}

export function spiritGuardCost(targetRealmIndex: number): number {
  return 4 + targetRealmIndex * 3;
}

export function advanceLightning<T extends LightningState>(trial: T, lightning: readonly number[], seconds: number, strain: number) {
  const timeLeft = trial.strikeTimeLeft - seconds;
  if (timeLeft > 0) {
    return { trial: { ...trial, strikeTimeLeft: timeLeft }, outcome: 'waiting', remainingSec: 0 } as const;
  }

  const attack = (lightning[trial.strike] ?? 0) + strain;
  const absorbed = trial.guard === 'relic' ? attack : trial.guard === 'spirit' ? Math.ceil(attack * 0.68) : 0;
  const hp = Math.max(0, trial.hp - attack + absorbed);
  const strike = trial.strike + 1;
  const next = {
    ...trial,
    hp,
    strike,
    strikeTimeLeft: strikeDuration(strike),
    guard: null,
    insight: trial.insight + (trial.guard === 'relic' ? 3 : trial.guard === 'spirit' ? 2 : 0),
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

export function lightningGuard<T extends LightningState>(trial: T, guard: 'spirit' | 'relic', spirit: number, cost: number) {
  if (trial.guard || trial.strikeTimeLeft > TRIBULATION_GUARD_WINDOW ||
    (guard === 'spirit' ? spirit < cost : trial.relicCharges <= 0)) return null;
  return {
    trial: { ...trial, guard, relicCharges: trial.relicCharges - Number(guard === 'relic') },
    spirit: spirit - (guard === 'spirit' ? cost : 0),
  };
}

export function gradeGoldenCore(state: GameState, hasCycle: boolean, insight: number): number {
  const score = Number(hasCycle) * 3 + Number(state.bestTowerWave >= 12) * 2 +
    Number(state.discoveredCodex.length >= 6) * 2 + Number(state.spirit >= 220) +
    Math.min(3, Math.floor(insight / 4));
  return Math.max(1, 9 - score);
}
