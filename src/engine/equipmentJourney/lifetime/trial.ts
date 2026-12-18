import type { GameState } from '../../../types/game';
import { ARENA_LIMIT, cleanArenaInput, createArena, inkResult, queueInput, stepArena, type RecordedInput } from '../../towerInk';
import { relicTrail } from '../../towerInk/lifetime';
import { inkMedicine, makeHordeSetup, openInkFloor, type InkSetup, type TowerPlan } from '../../towerFusion';
import { trialBattleFacts24 } from './battleFacts';
import { readLifetime } from '../../natalCraft/lifetime/core';
import { isFloor, isTowerPlan } from '../../towerInkState';

/** An archival replay, deliberately no methods to launch, consume or settle in the real world. */
export interface OriginalTrialInput23 {
  floor: number;
  plan: TowerPlan;
  tape?: readonly RecordedInput[];
}
function roster(setup: InkSetup) {
  return createArena(setup).enemies.map(({ id, role, name, x, y, maxHp, spawnTick, wave }) => ({ id, role, name, x, y, maxHp, spawnTick, wave }));
}
export function trialOpening23(state: GameState, ctx: OriginalTrialInput23) {
  return makeHordeSetup(state, ctx.plan, ctx.floor);
}
export function originalOpeningKey23(state: GameState, setup: InkSetup) {
  const book = readLifetime(state);
  // Identical physical response is possible, but the identity doing it may not be the same.
  return JSON.stringify([setup, medicine(state, setup.floor), state.reincarnationCount, state.ascensionCount,
    Object.entries(book.slots).sort(([a], [b]) => a.localeCompare(b)), book.contract]);
}

// A preserved pill and a consumed pill can have the same name and potency.
function medicine(state: GameState, floor: number) {
  const { used, spent } = inkMedicine(state, floor);
  return { used, spent };
}
const entry = (setup: InkSetup, state: GameState) => JSON.stringify([setup.floor, setup.form, setup.stance, setup.auto,
  setup.enemy, medicine(state, setup.floor), roster(setup)]);

function play(setup: InkSetup, tape: readonly RecordedInput[]) {
  const arena = createArena(setup);
  let cursor = 0;
  while (arena.status === 'running') {
    const next = arena.tick + 1;
    while (tape[cursor]?.tick === next) queueInput(arena, tape[cursor++].input);
    stepArena(arena);
  }
  return { result: inkResult(arena), inputsUsed: cursor, unusedInputs: tape.length - cursor,
    facts: trialBattleFacts24(arena), hits: arena.log, relicEvents: relicTrail(arena), tape: tape.slice(0, cursor) };
}

export type OriginalTrialReason23 = 'invalid-scenario' | 'floor-locked' | 'different-opponent-or-supplies' | 'invalid-tape';
export function compareOriginalTrial23(before: GameState, after: GameState, ctx: OriginalTrialInput23) {
  const blocked = (reason: OriginalTrialReason23) => ({ ok: false, reason } as const);
  if (!isFloor(ctx.floor) || !isTowerPlan(ctx.plan)) return blocked('invalid-scenario');
  if (!openInkFloor(before, ctx.floor) || !openInkFloor(after, ctx.floor)) return blocked('floor-locked');
  const tape = ctx.tape ?? [];
  if (!Array.isArray(tape) || tape.length > 8000) return blocked('invalid-tape');
  let previous = 1;
  for (const input of tape) {
    if (!input || !Number.isSafeInteger(input.tick) || input.tick < previous || input.tick > ARENA_LIMIT)
      return blocked('invalid-tape');
    // Validate even the suffix after either terminal tick. Do not let impossible commands
    // acquire a signed-looking unused tail merely because neither combatant lives that long.
    try { cleanArenaInput(input.input); } catch { return blocked('invalid-tape'); }
    previous = input.tick;
  }
  const a = trialOpening23(before, ctx), b = trialOpening23(after, ctx);
  if (entry(a, before) !== entry(b, after)) return blocked('different-opponent-or-supplies');
  try {
    const keyBefore = originalOpeningKey23(before, a), keyAfter = originalOpeningKey23(after, b);
    const previousFight = play(a, tape), candidateFight = play(b, tape);
    return { ok: true, opening: { before: a, after: b }, keys: { before: keyBefore, after: keyAfter },
      encounter: { enemy: a.enemy, roster: roster(a), floor: a.floor, pills: a.pills, medicine: medicine(before, a.floor), plan: { ...ctx.plan } },
      before: previousFight, after: candidateFight, matchesSubmittedTape: previousFight.unusedInputs === 0 && candidateFight.unusedInputs === 0 } as const;
  } catch {
    return blocked('invalid-tape');
  }
}
