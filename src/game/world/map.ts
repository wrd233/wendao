// P1 + U3. Place order is data, not locale collation or the display order in a view.
export type WorldProvince = '雍' | '冀' | '幽' | '梁' | '中' | '青' | '荆' | '扬' | '越'
export type WorldSeason = '春' | '夏' | '秋' | '冬'
export type WorldSpeed = 1 | 2 | 4 | 8 | 12
export type WorldPlace = Readonly<{
  id: string
  name: string
  province: WorldProvince
  kind: '关' | '聚落' | '可居山' | '遗迹' | '作业地' | '特色地' | '塔门'
  vein?: string
  school?: string
  enemy?: string
}>
export type WorldRoad = Readonly<{
  from: string
  to: string
  kind: 'land' | 'path' | 'water'
  baseMs: number
  season?: WorldSeason
}>
type Province = Readonly<{ id: WorldProvince; row: number; col: number; hub: string }>
type Outer = readonly [
  hub: string, specialty: string, school: string, enemy: string | null,
  vein: string | null, second?: string, ford?: string,
]
const outer: Record<Exclude<WorldProvince, '中'>, Outer> = {
  雍: ['雍关', '西山', '万宝', '厚土', 'western_gold', 'sword_grave_rift'],
  冀: ['冀关', '紫台', '星穹', '太玄', 'thunder_ridge', 'cloud_seat'],
  幽: ['幽冥渡', '幽井', '九幽', '幽冥', null, undefined, 'nether_crossroads'],
  梁: ['梁关', '竹坞', '百草', '青木', 'bamboo_glen', 'emerald_abyss'],
  青: ['寒烟渡', '东崖', '青云', '青岚', 'eastern_tide', undefined, 'misty_ford'],
  荆: ['荆关', '红原', '太虚', '赤霄', 'ember_valley', 'vermilion_steppe'],
  扬: ['断潮渡', '远汀', '玄天', '归潮', null, undefined, 'broken_tide'],
  越: ['越关', '玉脊', '不动', null, 'taixuan_apex'],
}
const grid = ['雍', '冀', '幽', '梁', '中', '青', '荆', '扬', '越'] as const
export const PROVINCES: readonly Province[] = Object.freeze(grid.map((id, i) =>
  Object.freeze({ id, row: Math.floor(i / 3), col: i % 3, hub: id === '中' ? '芦津' : outer[id][0] })))

function atlas() {
  const sites: WorldPlace[] = []
  const roads: WorldRoad[] = []
  function link(from: string, to: string, baseMs = 90_000, kind: WorldRoad['kind'] = 'land', season?: WorldSeason) {
    roads.push(Object.freeze({ from, to, kind, baseMs, ...(season && { season }) }))
  }
  for (const { id: province } of PROVINCES) {
    const add = (name: string, kind: WorldPlace['kind'], vein?: string, school?: string, enemy?: string) =>
      sites.push(Object.freeze({ id: name, name, province, kind,
        ...(vein && { vein }), ...(school && { school }), ...(enemy && { enemy }) }))
    if (province === '中') {
      add('仙山', '可居山')
      add('荒泉', '作业地', 'jade_spring')
      add('芦津', '关')
      add('北岸', '聚落')
      add('药坡', '作业地', 'dragon_crown')
      add('旧观', '遗迹', 'nine_horizons')
      add('塔门', '塔门')
      link('仙山', '荒泉', 45_000)
      link('仙山', '芦津')
      // The local shore hop follows P2's same-province table. Crossing a provincial
      // water border is a different edge; a booked cargo passage has its own clock.
      link('芦津', '北岸')
      link('北岸', '药坡')
      link('药坡', '旧观')
      link('旧观', '仙山')
      link('仙山', '塔门')
      continue
    }
    const [hub, special, school, enemy, vein, second, ford] = outer[province]
    const town = province + '州镇', hill = province + '州山', ruin = province + '州遗迹', work = province + '州作业地'
    add(hub, '关', ford)
    add(town, '聚落')
    add(hill, '可居山', undefined, school)
    add(ruin, '遗迹', undefined, undefined, enemy ?? undefined)
    add(work, '作业地', vein ?? undefined)
    add(special, '特色地', second)
    link(hub, town)
    link(town, hill)
    link(town, work)
    link(hill, ruin)
    link(ruin, special)
    link(work, special)
  }
  for (const a of PROVINCES) for (const b of PROVINCES) {
    if ((b.row - a.row === 1 && a.col === b.col) || (b.col - a.col === 1 && a.row === b.row)) {
      const water = (a.id === '幽' && b.id === '青') || (a.id === '中' && b.id === '扬')
      link(a.hub, b.hub, 600_000, water ? 'water' : 'land')
    }
  }
  link('雍关', '芦津', 300_000, 'path', '春')
  link('越关', '芦津', 300_000, 'path', '秋')
  return { sites: Object.freeze(sites), roads: Object.freeze(roads) }
}
const defined = atlas()
export const WORLD_PLACES = defined.sites
export const WORLD_ROADS = defined.roads
const byId = new Map(WORLD_PLACES.map(p => [p.id, p]))
export function worldPlace(id: string): WorldPlace {
  const value = byId.get(id)
  if (!value) throw RangeError('unknown world place: ' + id)
  return value
}

export function worldSpeed(realm: number): WorldSpeed {
  if (!Number.isSafeInteger(realm) || realm < 0 || realm > 11) throw RangeError('unknown realm')
  return realm < 2 ? 1 : realm < 5 ? 2 : realm < 8 ? 4 : realm < 10 ? 8 : 12
}

export type WorldPair = readonly [string, string]
export function joins(pair: WorldPair, from: string, to: string) {
  return (pair[0] === from && pair[1] === to) || (pair[0] === to && pair[1] === from)
}

export function worldCount(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw RangeError('expected a non-negative safe integer')
  return n
}
