import { POCKET_YIELD, SOFT_CAPS } from '../data/balance';

export const hyperbolic = (value: number, half: number) => value / (value + half);

export function addUpToCap(current: number, earned: number, cap: number): number {
  return current + Math.max(0, Math.min(earned, cap - current));
}

/** Compresses a positive curve past its threshold with the same slope (1) on both sides. */
export function softcap(value: number, threshold: number, exponent: number): number {
  if (value <= threshold) return value;
  const excessRatio = (value - threshold) / threshold;
  return threshold + (threshold / exponent) * Math.expm1(exponent * Math.log1p(excessRatio));
}
export const effectiveToxicity = (value: number, threshold: number = SOFT_CAPS.toxicity.threshold) =>
  softcap(value, threshold, SOFT_CAPS.toxicity.exponent);
export const effectiveHeartDemon = (value: number, threshold: number = SOFT_CAPS.heartDemon.threshold) => softcap(value, threshold, SOFT_CAPS.heartDemon.exponent);
export const effectiveSweepWave = (value: number) => softcap(value, SOFT_CAPS.sweepWave.threshold, SOFT_CAPS.sweepWave.exponent);
export const effectiveDropRate = (value: number) => softcap(value, SOFT_CAPS.dropRate.threshold, SOFT_CAPS.dropRate.exponent);
export const caveInfusionRate = (value: number) => softcap(value, SOFT_CAPS.caveInfusion.threshold, SOFT_CAPS.caveInfusion.exponent);

export function pocketYield(value: number, resource: 'pocketQi' | 'pocketSpirit' | 'pocketWarming', yieldRate = POCKET_YIELD) {
  const { threshold, exponent } = SOFT_CAPS[resource];
  return softcap(Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, value)) * yieldRate, threshold, exponent);
}
