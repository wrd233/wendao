export const SOFT_CAPS = {
  toxicity: { threshold: 600, exponent: .55 },
  heartDemon: { threshold: 240, exponent: .55 },
  sectFormation: { threshold: 2800, exponent: .62 },
  sweepWave: { threshold: 45, exponent: .65 },
  dropRate: { threshold: 3.5, exponent: .55 },
  caveInfusion: { threshold: 18, exponent: .5 },
  pocketQi: { threshold: 440, exponent: .42 },
  pocketSpirit: { threshold: 18, exponent: .46 },
  pocketWarming: { threshold: .2, exponent: .48 },
  pocketGeneration: { threshold: 8, exponent: .55 },
  abyssDepth: { threshold: 16, exponent: .54 },
  towerPressure: { threshold: 50, exponent: .6 },
  towerSeals: { threshold: 8, exponent: .55 },
  immortalRank: { threshold: 30, exponent: .54 },
  ascensionCount: { threshold: 8, exponent: .6 },
} as const;

export const RELIC_POOL_EXP_PER_SEC = .045;
export const POCKET_MIN_QI_PER_SEC = 330;
export const POCKET_CORE_LIMIT = 3;
export const POCKET_YIELD = .92;

export const OFFLINE_BASE_HOURS = 12;
export const OFFLINE_MAX_HOURS = 24;
export const OFFLINE_EXTENSION_HOURS = 4;
export const OFFLINE_OVERFLOW_EFFICIENCY = .35;
