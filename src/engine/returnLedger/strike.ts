import { advanceRefining } from '../refiningEngine';

/** Decimal millisecond boundaries can straddle one another by an IEEE-754
 * rounding bit (1.85 - .5 - .5 - .85). Only snap that final rounding residue;
 * preserve genuine partial strikes in the original paid trial and use the
 * existing lightning/inscription resolver. No other clock receives this time. */
export function advancePaidRefining(...[state, dt]: Parameters<typeof advanceRefining>) {
  const step = advanceRefining(state, dt);
  const left = step.nextState.refiningTrial?.strikeTimeLeft;
  return left !== undefined && left > 0 && left < 1e-12
    ? advanceRefining({ ...state, ...step.nextState }, left) : step;
}
