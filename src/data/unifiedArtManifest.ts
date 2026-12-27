import { palette } from '../assets/unified/palette'
import type { ItemKind } from '../engine/itemCatalog'

export type UnifiedCategory = keyof typeof palette
export type UnifiedId<C extends UnifiedCategory> = C extends UnifiedCategory ? keyof (typeof palette)[C] & string : never
export interface UnifiedAsset<C extends UnifiedCategory = UnifiedCategory> {
  readonly category: C
  readonly id: UnifiedId<C>
  readonly src: string
  readonly width: number
  readonly height: number
  readonly aspectRatio: number
  readonly dominantColor: string
}

function registry<C extends UnifiedCategory>(category: C) {
  const entries = Object.entries(palette[category]).map(([id, dominantColor]) => {
    const large = category === 'sword' || id === 'relic_wooden_sword' || id === 'taiji_pool'
    const width = large || id === 'sword_corridor' ? 512 : 256
    const height = large || id === 'thunder_hall' ? 512 : 256
    return [id, {
      category, id, src: '/art/unified/' + category + '/' + id + '.webp',
      width, height, aspectRatio: width / height, dominantColor,
    }]
  })
  return Object.fromEntries(entries) as {
    readonly [K in UnifiedId<C>]: UnifiedAsset<C> & { readonly id: K }
  }
}

export const UNIFIED_BUILDING_ART = registry('building')
export const UNIFIED_HERB_STAGE_ART = registry('stage')
export const UNIFIED_TILE_ART = registry('tile')
export const UNIFIED_RELIC_ART = registry('relic')
export const UNIFIED_SWORD_STARS = registry('sword')
export const UNIFIED_TECHNIQUE_ART = registry('technique')
export const UNIFIED_RESOURCE_ART = registry('resource')
export const UNIFIED_DAO_EMBLEMS = registry('dao')
export const UNIFIED_REALM_BADGES = registry('realm')
export const UNIFIED_TOWER_BADGES = registry('tower')
export const UNIFIED_TITLE_BADGES = registry('title')
export const UNIFIED_SPIRIT_FIRE_ART = registry('spirit-fire')
export const UNIFIED_HUD_ICONS = registry('hud')
export const UNIFIED_RARITY_FRAMES = registry('rarity')
export const UNIFIED_REFINING_VFX = registry('refining')

export const UNIFIED_ITEM_ART = {
  herb: registry('herb'), seed: registry('seed'), pill: registry('pill'),
  'star-core': registry('star-core'), curio: registry('curio'),
  'spirit-fire': UNIFIED_SPIRIT_FIRE_ART, resource: UNIFIED_RESOURCE_ART,
  relic: UNIFIED_RELIC_ART, technique: UNIFIED_TECHNIQUE_ART,
} satisfies Partial<Record<ItemKind, object>>

export const UNIFIED_ART = {
  ...UNIFIED_ITEM_ART,
  building: UNIFIED_BUILDING_ART, stage: UNIFIED_HERB_STAGE_ART, tile: UNIFIED_TILE_ART,
  sword: UNIFIED_SWORD_STARS, dao: UNIFIED_DAO_EMBLEMS, realm: UNIFIED_REALM_BADGES,
  tower: UNIFIED_TOWER_BADGES, title: UNIFIED_TITLE_BADGES, hud: UNIFIED_HUD_ICONS, rarity: UNIFIED_RARITY_FRAMES,
  refining: UNIFIED_REFINING_VFX,
} satisfies Record<UnifiedCategory, object>

type Asset = { [C in UnifiedCategory]: UnifiedAsset<C> }[UnifiedCategory]
const defaults = {
  herb: 'green_spirit_grass', seed: 'green_spirit_grass', pill: 'qi_gathering_pill',
  'star-core': 'constellation_core', curio: 'bronze_mirror', 'spirit-fire': 'lotus',
  resource: 'spiritStones', relic: 'relic_wooden_sword', technique: 'tech_qingyun_sword',
  building: 'herb_plot', stage: '0', tile: 'empty_plot', sword: '1',
  dao: 'cave_world', realm: 'qi_1', tower: 'verdant', title: 'tribulation', hud: 'info',
  rarity: 'common', refining: 'silver',
} satisfies { [C in UnifiedCategory]: UnifiedId<C> }

export function resolveUnifiedAsset<C extends UnifiedCategory>(category: C, id: string | number): UnifiedAsset<C>
export function resolveUnifiedAsset(category: string, id: string | number): Asset
export function resolveUnifiedAsset(category: string, id: string | number): Asset {
  if (!Object.hasOwn(UNIFIED_ART, category)) return UNIFIED_HUD_ICONS.info
  const key = category as UnifiedCategory
  const table: Readonly<Record<string, Asset>> = UNIFIED_ART[key]
  if (key === 'rarity' && id === 'immortal') return UNIFIED_RARITY_FRAMES.mythic
  if (key === 'stage' && String(id) === '4') return UNIFIED_HERB_STAGE_ART[3]
  return table[Object.hasOwn(table, id) ? id : defaults[key]]
}

export function resolveUnifiedItemArt(kind: string, id: string): Asset {
  if (kind === 'blueprint') return resolveBuildingArt(id)
  if (kind === 'scroll' || kind === 'codex') return UNIFIED_HUD_ICONS.story
  if (kind === 'offer') return UNIFIED_HUD_ICONS.chest_full
  return Object.hasOwn(UNIFIED_ITEM_ART, kind) ? resolveUnifiedAsset(kind, id) : UNIFIED_HUD_ICONS.info
}

export function resolveBuildingArt(buildingId: string, stage?: number): Asset {
  if (buildingId === 'herb_plot' && stage !== undefined && stage >= 0 && Number.isFinite(stage))
    return resolveUnifiedAsset('stage', Math.min(3, Math.floor(stage)))
  if (Object.hasOwn(UNIFIED_TILE_ART, buildingId)) return resolveUnifiedAsset('tile', buildingId)
  if (!Object.hasOwn(UNIFIED_BUILDING_ART, buildingId)) return UNIFIED_TILE_ART.empty_plot
  return resolveUnifiedAsset('building', buildingId)
}

export function getUnifiedArtStats() {
  const byCategory = Object.fromEntries(
    Object.entries(UNIFIED_ART).map(([key, group]) => [key, Object.keys(group).length]),
  ) as Record<UnifiedCategory, number>
  return { total: Object.values(byCategory).reduce((sum, count) => sum + count, 0), byCategory }
}
