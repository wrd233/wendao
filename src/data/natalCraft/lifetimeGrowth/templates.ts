import { Object_hasOwn } from '../builtinRules';
import { K_relic_earth_seal, K_relic_iron_cleaver, K_relic_silk_sword, K_relic_venom_gourd, K_relic_water_mirror, K_relic_wooden_sword } from '../compactKeys';
// These are code identities, not new displayed catalogue names, currencies or omen/rite evidence.
// Typically one origin trait; a twin node occupies the single trait socket, not a stacked second roll.
export const stocks = {
  [K_relic_wooden_sword]: ['stout','swift','storm-knot','twin'],
  [K_relic_silk_sword]: ['linger','reach'],
  [K_relic_iron_cleaver]: ['anvil','lunge'],
  [K_relic_water_mirror]: ['near','far'],
  [K_relic_venom_gourd]: ['still','spray'],
  [K_relic_earth_seal]: ['pin','field'],
} as const
export type Stock = keyof typeof stocks
export const isStock = (k:string):k is Stock => Object_hasOwn(stocks,k)
export const ore:Record<Stock,string> = {[K_relic_wooden_sword]:'green_spirit_grass',[K_relic_silk_sword]:'corrosive_vine',
  [K_relic_iron_cleaver]:'crimson_ginseng',[K_relic_water_mirror]:'jade_dew_orchid',[K_relic_venom_gourd]:'corrosive_vine',[K_relic_earth_seal]:'scorpion_grass'}
// Existing stock is used as the binding/tempering medium; iron is not secretly paid in an imaginary ore.
export const matrix:Record<Stock,string> = {[K_relic_wooden_sword]:'bamboo',[K_relic_silk_sword]:'silk',
  [K_relic_iron_cleaver]:'iron',[K_relic_water_mirror]:'mirror',[K_relic_venom_gourd]:'gourd',[K_relic_earth_seal]:'earth'}
