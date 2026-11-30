export const SOFT_CAPS = {
  toxicity: { threshold: 600, exponent: .55 },
  heartDemon: { threshold: 240, exponent: .55 },
  sectFormation: { threshold: 2800, exponent: .62 },
  sweepWave: { threshold: 45, exponent: .65 },
  dropRate: { threshold: 3.5, exponent: .55 },
  caveInfusion: { threshold: 18, exponent: .5 },
} as const;

export const OFFLINE_BASE_HOURS = 12;
export const OFFLINE_MAX_HOURS = 24;
export const OFFLINE_EXTENSION_HOURS = 4;
export const OFFLINE_OVERFLOW_EFFICIENCY = .35;
