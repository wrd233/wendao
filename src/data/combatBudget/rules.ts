/** Only optional power changes here. Domain limits, realms, weapon curves and prices stay in their source tables. */
export const COMBAT_BUDGET_RULES = {
  version: '14G2.1',
  // Part of the existing B ceiling set aside for cumulative main-weapon growth above this domain.
  mainReserve: 0.16,
  // Maximum additive X for a favourable multi-target or armour response, never a final hit multiplier.
  encounterPoolCap: 0.16,
} as const
