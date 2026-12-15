import { piece, type CavePiece, type Element, type Role } from './grid'
import { integer } from './work'

// K2 preserves the physical vocabulary, not the old output multipliers.
// A pattern is not a licence or an item: the caller supplies the identity
// and must separately establish the right to construct this type.
type Pattern = [string, Role, Element, Element?, number?, number?]
const patterns = {
  spirit_spring: ['玄阴灵泉', '泉', '水'], herb_plot: ['青木灵田', '田', '木'],
  pill_furnace_node: ['赤炎丹台', '炉', '火'], meditation_mat: ['厚土蒲团', '普通', '土'],
  sword_pool: ['庚金剑池', '剑', '金'], wind_bell_pavilion: ['听风剑阁', '剑', '金'],
  thunder_pavilion: ['引雷阁', '雷阁', '火'], celestial_observatory: ['观星台', '普通', '土'],
  treasure_basin: ['聚宝铜盆', '普通', '金'], soul_stele: ['镇魂古碑', '普通', '土'],
  aura_monolith: ['传功道石', '光环', '土'], bane_banner: ['聚煞魔幡', '幡', '火'],
  jade_temper_pool: ['灵韵温玉池', '普通', '水'], taiyin_pool: ['太阴瑶池', '普通', '水', '木'],
  bagua_furnace: ['兜率八卦炉', '炉', '火', '土'], sword_tomb: ['太古剑冢', '剑', '金', '火'],
  sword_corridor: ['剑魄长廊', '剑', '金', '土', 2, 1],
  thunder_hall: ['九霄引雷殿', '雷阁', '火', '木', 1, 2],
  taiji_pool: ['太极造化池', '普通', '水', '土', 2, 2],
} satisfies Record<string, Pattern>

export type BuildingType = keyof typeof patterns

export function buildingPlan(key: BuildingType, id: string, x: number, y: number, level = 1) {
  const [name, role, element, second, width = 1, height = 1]: Pattern = patterns[key]
  const structure: CavePiece = piece(id, name, x, y, role, element, {
    width, height, level: integer(level, '营造等级', 1, 10),
    ...(second ? { second } : {}), ...(key === 'taiji_pool' ? { all: true } : {}),
  })
  const cells = width * height
  const basic = ['spirit_spring', 'herb_plot', 'pill_furnace_node', 'meditation_mat', 'sword_pool', 'treasure_basin'].includes(key)
  const bill = cells > 1 ? { 石: cells * 180, 矿: cells * 6, 枝: 0 }
    : basic ? { 石: 24, 矿: 0, 枝: 2 } : { 石: 96, 矿: 4, 枝: 4 }
  return {
    structure, workSeconds: cells * 120,
    levelBill: { 石: level * bill.石, 矿: level * bill.矿, 枝: level * bill.枝 },
  }
}
