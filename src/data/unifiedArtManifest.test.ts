import { describe, expect, it, vi } from 'vitest'
import { CAVE_BUILDINGS, POCKET_CORE_BUILDING } from './buildings'
import { HERBS } from './herbs'
import { PILLS } from './pills'
import { STAR_CORES } from './starCores'
import { CURIOS } from './curios'
import { SPIRIT_FIRES } from './alchemyDepth'
import { DAO_IDS } from './daoLadder'
import { REALMS } from './realms'
import { TOWER_BIOMES } from './towerBestiary'
import { RELICS, TECHNIQUES } from './natalCraft/catalog/relicsAndTechniques'
import { REFINING_TIERS } from './natalCraft/catalog/refining'
import { ITEM_RESOURCES, listItemCatalog } from '../engine/itemCatalog'
import {
  UNIFIED_ART, UNIFIED_ITEM_ART, getUnifiedArtStats, resolveBuildingArt,
  resolveUnifiedAsset, resolveUnifiedItemArt, type UnifiedCategory,
} from './unifiedArtManifest'

const ids = (rows: readonly { id: string }[]) => rows.map(x => x.id)
const expected = {
  building: [...ids(CAVE_BUILDINGS), POCKET_CORE_BUILDING],
  herb: ids(HERBS), seed: ids(HERBS), pill: ids(PILLS), relic: ids(RELICS),
  technique: ids(TECHNIQUES), curio: ids(CURIOS), 'star-core': ids(STAR_CORES),
  'spirit-fire': Object.keys(SPIRIT_FIRES), dao: DAO_IDS, realm: ids(REALMS),
  resource: Object.keys(ITEM_RESOURCES), tower: Object.keys(TOWER_BIOMES),
  refining: ids(REFINING_TIERS), stage: ['0','1','2','3'], sword: ['1','2','3','4','5'],
  title: ['tribulation','true_immortal','golden_immortal'], tile: ['empty_plot','leyline_plot','generating_arrow'],
  rarity: ['common','rare','epic','legendary','mythic'],
  hud: 'power chest_empty chest_full bag armory tower map story mail settings back lock info gentle fierce golden'.split(' '),
} satisfies Record<UnifiedCategory, readonly string[]>

describe('统一绘本资产', () => {
  for (const category of Object.keys(expected) as UnifiedCategory[]) {
    it(category + ' 精确覆盖全部 ID，不借兜底补齐', () => {
      expect(Object.keys(UNIFIED_ART[category]).sort()).toEqual([...expected[category]].sort())
      for (const id of expected[category]) {
        const art = resolveUnifiedAsset(category, id)
        expect(art).toMatchObject({ category, id, src: '/art/unified/' + category + '/' + id + '.webp' })
        expect(art.aspectRatio).toBe(art.width / art.height)
        expect(art.dominantColor).toMatch(/^#[0-9a-f]{6}$/)
      }
    })
  }

  it('实装物品使用同一张图，种子不与灵草冲突', () => {
    for (const {kind, id} of listItemCatalog()) {
      if (Object.hasOwn(UNIFIED_ITEM_ART, kind))
        expect(resolveUnifiedItemArt(kind, id)).toMatchObject({ category: kind, id })
    }
    expect(resolveUnifiedItemArt('seed', HERBS[0].id)).not.toBe(resolveUnifiedItemArt('herb', HERBS[0].id))
    expect(getUnifiedArtStats().total).toBe(Object.values(expected).flat().length)
  })

  it('按实际行列占格，未播种和成熟期取正确形态', () => {
    for (const b of CAVE_BUILDINGS) {
      const shape = b.footprint ?? { rows: 1, cols: 1 }
      expect(resolveBuildingArt(b.id).aspectRatio).toBe(shape.cols / shape.rows)
    }
    expect(resolveBuildingArt('herb_plot', -1)).toBe(UNIFIED_ART.building.herb_plot)
    for (const stage of [0,1,2,3,4])
      expect(resolveBuildingArt('herb_plot', stage).id).toBe(String(Math.min(3, stage)))
    expect(resolveBuildingArt('sword_pool', 4)).toBe(UNIFIED_ART.building.sword_pool)
  })

  it('未知 ID 按类别回退，拒绝原型链上的键', () => {
    expect(resolveUnifiedAsset('rarity', 'immortal')).toBe(UNIFIED_ART.rarity.mythic)
    expect(resolveUnifiedAsset('resource', 'constructor')).toBe(UNIFIED_ART.resource.spiritStones)
    expect(resolveUnifiedItemArt('__proto__', 'foo')).toBe(UNIFIED_ART.hud.info)
    expect(resolveUnifiedAsset('toString', 'foo')).toBe(UNIFIED_ART.hud.info)
    expect(resolveBuildingArt('unknown')).toBe(UNIFIED_ART.tile.empty_plot)
  })
})

it('磁盘路径、WebP 尺寸、透明通道与预算逐项匹配，没有孤儿图', async () => {
  const { auditFiles } = await vi.importActual<{
    auditFiles: (art: typeof UNIFIED_ART) => number[]
  }>('../../scripts/audit-unified-art.mjs')
  expect(auditFiles(UNIFIED_ART)).toHaveLength(getUnifiedArtStats().total)
})
