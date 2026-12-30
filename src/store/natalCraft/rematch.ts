import type { InkResult, InkSetup, TowerPlan } from '../../engine/towerFusion';
import type { GameState } from '../../types/game';

export interface RematchAuthority24 extends GameState {
  saveEpoch: number;
  saveStatus: string;
  beginInk(plan: TowerPlan, floor: number, entry?: 'chosen'): InkSetup | null;
  launchInk(setup: InkSetup): boolean;
  leaveInk(setup: InkSetup): void;
  settleInk(setup: InkSetup, result: InkResult, practicedGear?: string): boolean;
}

export function canIssueRematch24(s: GameState): s is RematchAuthority24 {
  return 'beginInk' in s && typeof s.beginInk === 'function' &&
    'launchInk' in s && typeof s.launchInk === 'function' &&
    'leaveInk' in s && typeof s.leaveInk === 'function' &&
    'settleInk' in s && typeof s.settleInk === 'function' &&
    'saveEpoch' in s && Number.isSafeInteger(s.saveEpoch) && 'saveStatus' in s;
}
export interface ExpectedFight24 {
  result: InkResult;
  unusedInputs: number;
}

/** Match only after the existing real Store has accepted an engine-verified result. */
export function matchVerifiedFight24(expected: ExpectedFight24, actual: InkResult) {
  // The arena normalizes legal input (including JS field order and signed zero).
  if (JSON.stringify(actual.tape ?? []) !== JSON.stringify(expected.result.tape ?? [])) return 'different-input' as const;
  if (JSON.stringify(actual) !== JSON.stringify(expected.result)) return 'different-result' as const;
  return expected.unusedInputs > 0 ? 'matched-prefix' as const : 'matched' as const;
}
