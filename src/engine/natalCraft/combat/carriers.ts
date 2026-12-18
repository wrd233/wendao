import { K_capacity, K_relic_earth_seal, K_relic_iron_cleaver, K_relic_silk_sword, K_relic_venom_gourd, K_relic_water_mirror, K_relic_wooden_sword, K_triggers, V_filament } from '../../../data/natalCraft/compactKeys';
// Read-only carrier geometry shared by the live duel and the workshop. No inventory or reward code.
export const CARRIERS = {
  [K_relic_wooden_sword]: { body: 'bamboo', [K_capacity]: 6, [K_triggers]: ['outward', 'return', 'ward'], reach: .95, cd: 104 },
  [K_relic_iron_cleaver]: { body: 'iron', [K_capacity]: 7, [K_triggers]: ['impact'], reach: 1.55, cd: 128 },
  [K_relic_silk_sword]: { body: V_filament, [K_capacity]: 6, [K_triggers]: ['outward', 'return', 'ward'], reach: .72, cd: 89 },
  [K_relic_water_mirror]: { body: 'mirror', [K_capacity]: 4, [K_triggers]: ['reflection'], reach: .88, cd: 139 },
  [K_relic_venom_gourd]: { body: 'vessel', [K_capacity]: 7, [K_triggers]: ['reservoir'], reach: 2.15, cd: 146 },
  [K_relic_earth_seal]: { body: 'seal', [K_capacity]: 6, [K_triggers]: ['ward', 'impact'], reach: 1.44, cd: 123 },
  relic_jiuxiao_armor: {body:'robe',[K_capacity]:5,[K_triggers]:['rebound'],reach:1.42,cd:161},
} as const

export type Species = keyof typeof CARRIERS
