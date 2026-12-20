// These are code identities, not new displayed catalogue names, currencies or omen/rite evidence.
// Typically one origin trait; a twin node occupies the single trait socket, not a stacked second roll.
export const stocks = {
  relic_wooden_sword: ['stout','swift','storm-knot','twin'],
  relic_silk_sword: ['linger','reach'],
  relic_iron_cleaver: ['anvil','lunge'],
  relic_water_mirror: ['near','far'],
  relic_venom_gourd: ['still','spray'],
  relic_earth_seal: ['pin','field'],
  relic_jiuxiao_armor: ['near','far'],
} as const
export type Stock = keyof typeof stocks
export const isStock = (k:string):k is Stock => Object.hasOwn(stocks,k)
export const ore:Record<Stock,string> = {relic_wooden_sword:'green_spirit_grass',relic_silk_sword:'corrosive_vine',
  relic_iron_cleaver:'crimson_ginseng',relic_water_mirror:'jade_dew_orchid',relic_venom_gourd:'corrosive_vine',relic_earth_seal:'scorpion_grass',relic_jiuxiao_armor:'crimson_ginseng'}
// Existing stock is used as the binding/tempering medium; iron is not secretly paid in an imaginary ore.
export const matrix:Record<Stock,string> = {relic_wooden_sword:'bamboo',relic_silk_sword:'silk',
  relic_iron_cleaver:'iron',relic_water_mirror:'mirror',relic_venom_gourd:'gourd',relic_earth_seal:'earth',relic_jiuxiao_armor:'iron'}
