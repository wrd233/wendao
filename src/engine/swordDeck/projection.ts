import { resolveAction } from './battle';
import type { TurnTrace } from './flow';
import { turnEnergy } from './pack';
import { trialEnergy } from './trials';
import type { Battle } from './types';

/** Standard opening energy. Banked energy, refunds and potions can exceed it. */
export function energyLimit(b: Battle): number {
  if (b.turn !== 1) return turnEnergy(b);
  if (b.mode === 'trial' && b.trial) return trialEnergy(b.trial) ?? turnEnergy(b);
  return turnEnergy(b) + Number(b.relics.includes('flint'));
}

/** If the player ends the turn now. A stopped charge is not a shield block. */
export interface GuardProjection {
  incoming: number;
  blocked: number;
  /** Additional shield needed, including odd shield values against a piercing attack. */
  missingShield: number;
  fullyBlocked: boolean;
  /** Actual HP lost to the strike alone, capped at the HP still available. */
  damageTaken: number;
  emberDamage: number;
  endInterrupts: boolean;
  endBreaks: boolean;
  endHp: number;
  endResult: Battle['result'];
}

export interface CardProjection extends GuardProjection {
  /** Exactly the state that playing the card would produce, including a forced end. */
  next: Battle;
  /** The moment after the slip, before a forced end clears shields or resets poise. */
  immediate: NonNullable<TurnTrace['beforeEnd']>;
  autoEnded: boolean;
  enemyHpLoss: number;
  stanceLoss: number;
  shieldGain: number;
  breaks: boolean;
  interrupts: boolean;
}

function guardSummary(settled: Battle, trace: TurnTrace): GuardProjection {
  const start = trace.beforeEnd?.stats ?? settled.stats;
  // No strike on victory, an early loss to embers, or a lethal riposte.
  const strike = trace.strike ?? { incoming: 0, blocked: 0, missingShield: 0, damageTaken: 0 };
  return {
    ...strike,
    fullyBlocked: strike.incoming > 0 && strike.blocked === strike.incoming,
    emberDamage: settled.stats.taken - start.taken - strike.damageTaken,
    endInterrupts: settled.stats.interrupts > start.interrupts,
    endBreaks: settled.stats.breaks > start.breaks,
    endHp: settled.hp,
    endResult: settled.result,
  };
}

export function projectGuard(b: Battle): GuardProjection {
  const trace: TurnTrace = {};
  // resolveAction already detaches every mutable collection. No state escapes here.
  return guardSummary(resolveAction(b, { type: 'end' }, trace), trace);
}

export function projectCard(b: Battle, uid: number): CardProjection | null {
  // Unlike a committed step, the preview exposes its hypothetical state to the UI.
  // Detach even immutable card identities and the current intent from the real run.
  const isolated = structuredClone(b);
  const trace: TurnTrace = {};
  const next = resolveAction(isolated, { type: 'play', uid }, trace);
  if (next === isolated) return null;
  const immediate = trace.beforeEnd ?? next;
  return {
    ...(trace.beforeEnd ? guardSummary(next, trace) : projectGuard(next)),
    next, immediate, autoEnded: !!trace.beforeEnd,
    enemyHpLoss: b.enemy.hp - immediate.enemy.hp,
    stanceLoss: b.enemy.poise - immediate.enemy.poise,
    shieldGain: immediate.block - b.block,
    breaks: immediate.stats.breaks > b.stats.breaks,
    interrupts: immediate.stats.interrupts > b.stats.interrupts,
  };
}
