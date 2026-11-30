/** Compresses a positive curve past its threshold with the same slope (1) on both sides. */
export function softcap(value: number, threshold: number, exponent: number): number {
  if (value <= threshold) return value;
  const excessRatio = (value - threshold) / threshold;
  return threshold + (threshold / exponent) * Math.expm1(exponent * Math.log1p(excessRatio));
}
import { SOFT_CAPS } from '../data/balance';


export const effectiveToxicity = (value: number) => softcap(value, SOFT_CAPS.toxicity.threshold, SOFT_CAPS.toxicity.exponent);
export const effectiveHeartDemon = (value: number) => softcap(value, SOFT_CAPS.heartDemon.threshold, SOFT_CAPS.heartDemon.exponent);
export const effectiveSweepWave = (value: number) => softcap(value, SOFT_CAPS.sweepWave.threshold, SOFT_CAPS.sweepWave.exponent);
export const effectiveDropRate = (value: number) => softcap(value, SOFT_CAPS.dropRate.threshold, SOFT_CAPS.dropRate.exponent);
export const caveInfusionRate = (value: number) => softcap(value, SOFT_CAPS.caveInfusion.threshold, SOFT_CAPS.caveInfusion.exponent);
