/** 方案 I 的无量纲系数。域上限与移交窗口由 grandTowerContract 提供。 */
export const COMBAT_BUDGET_RULES = {
  version: 'V15.I',
  primaryMax: .6,
  primaryByTier: [0, 0, 0, .12, .22, .32, .44, .60],
  outputWeights: { primary: .20, weapon: .32, permanent: .48 },
  conditionalShare: .12,
  half: { weapon: .8, permanent: 2.6, condition: 1.1, survival: 1.5 },
} as const
