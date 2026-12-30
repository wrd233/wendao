export const SOFT_CAPS = {
  toxicity: { threshold: 600, exponent: .55 },
  heartDemon: { threshold: 240, exponent: .55 },
  sectFormation: { threshold: 2800, exponent: .62 },
  sweepWave: { threshold: 45, exponent: .65 },
  dropRate: { threshold: 3.5, exponent: .55 },
  caveInfusion: { threshold: 45, exponent: .65 },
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

export const COFFER_PERIOD_SEC = 7200;
export const RUSH_PERIODS = 4;
export const RUSH_STAGES = 11;
export const OFFLINE_BASE_HOURS = 24;
export const OFFLINE_EXTENSION_HOURS = 4;

export const OFFLINE_ECONOMY = {
  referenceSeconds: 28_800,
  sweepSeconds: 240,
  farmSeconds: 15,
  sweepShare: .75,
  farmShare: .25,
  sideShare: .18,
  bazaarPriceScale: [1, 1.2, 1.7, 2.4, 4.5, 6.5, 9, 12, 17, 23, 31, 40],
  spiritRate: [.12, .28, .24, .32, .55, .8, 1.12, 1.55, 2.35, 3.4, 4.8, 7.2],
} as const;

export const SINK_CURVES = {
  leyline: { base: 24, growth: 1.42, threshold: 16, exponent: .52, realm: 2, level: 'leylineLevel', currency: 'spiritStones' },
  swordVault: { base: 48, growth: 1.29, threshold: 18, exponent: .55, realm: 3, level: 'swordVaultLevel', currency: 'relicEssence' },
  starDust: { base: 3, growth: 1.42, threshold: 12, exponent: .50, realm: 5, level: 'starDustLevel', currency: 'starDust' },
} as const;

export const RETREAT_INTENTS = {
  breakthrough: { name: '蓄势破境', realm: 0, qi: 1.25, conversion: 1.30, hint: '闭关聚灵 +25%' },
  treasure: { name: '拓印寻宝', realm: 0, sweep: 1.35, essence: 1.25, hint: '扫荡 +35% · 蓄破阵剑意' },
  alchemy: { name: '丹草奇遇', realm: 4, mutation: 1.35, furnace: 1.30, travel: 1.25, hint: '异变 +35% · 文火 +30%' },
} as const;
