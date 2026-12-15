import type { BattleBuild } from './battle'

const regions = [
  { name: '青林', full: '青冥妖林', start: 1, end: 20, top: 245, king: '青岚狼母', hp: 1070,
    foes: ['山狼', '木盾卒', '飞鼠'], sample: '青骨', sign: '林叶先合再分，等枝间露白再出手。' },
  { name: '火狱', full: '赤焰火狱', start: 21, end: 35, top: 343, king: '烬衣侯', hp: 1180,
    foes: ['焰雀', '炉卫', '吐炭童'], sample: '火晶', sign: '地裂先冒烟，火舌散开时露出破绽。' },
  { name: '寒潭', full: '玄冰寒潭', start: 36, end: 50, top: 480, king: '玄冥妖尊', hp: 1370,
    foes: ['冰獭', '蚌卫', '雪翎'], sample: '寒髓', sign: '寒潭每六息结两次冰，冰开时让剑回来。' },
] as const

export type TowerDomain = typeof regions[number]['name']

// U2: authored half-squads from encounters.csv (seed 812). Each row is four
// group floors, then an independent boss. Repeat the roles once in battle.
const positions = [
  ['溪径', '追挡射', '同至'], ['合围', '追追挡', '同至'], ['浮桥', '追射射', '后至'], ['林隙', '挡挡射', '分流'],
  ['四散', '追射射', '分流'], ['合围', '挡挡射', '分流'], ['堆叠', '追追挡', '分流'], ['浮桥', '追挡射', '同至'],
  ['堆叠', '追追挡', '后至'], ['合围', '追挡挡', '后至'], ['林隙', '追射射', '后至'], ['溪径', '追追挡', '后至'],
  ['四散', '追挡挡', '分流'], ['堆叠', '追挡射', '后至'], ['合围', '追追挡', '后至'], ['四散', '追挡射', '后至'],
  ['林隙', '挡挡射', '同至'], ['四散', '追挡射', '同至'], ['溪径', '追射射', '分流'], ['林隙', '追射射', '同至'],
  ['合围', '追挡射', '后至'], ['堆叠', '追挡射', '分流'], ['溪径', '挡挡射', '分流'], ['合围', '挡挡射', '同至'],
  ['浮桥', '追追挡', '后至'], ['堆叠', '挡挡射', '分流'], ['浮桥', '追射射', '同至'], ['堆叠', '追挡射', '同至'],
  ['溪径', '追挡挡', '后至'], ['林隙', '追追挡', '同至'], ['堆叠', '追射射', '分流'], ['林隙', '追挡射', '分流'],
  ['堆叠', '追射射', '后至'], ['四散', '挡挡射', '同至'], ['溪径', '追射射', '后至'], ['合围', '追挡挡', '分流'],
  ['溪径', '追挡射', '分流'], ['四散', '追追挡', '分流'], ['浮桥', '追射射', '分流'], ['四散', '追射射', '后至'],
] as const

export const LAST_TOWER_FLOOR = 50

export function towerFloor(floor: number) {
  if (!Number.isInteger(floor) || floor < 1 || floor > LAST_TOWER_FLOOR) {
    throw new RangeError('塔域只开放 1–50 层')
  }
  const zone = regions.findIndex(r => floor <= r.end)
  const region = regions[zone]
  const local = floor - region.start + 1
  const depth = region.end - region.start + 1
  const previous = regions[zone - 1] ?? { end: 5, top: 146 }
  const gap = floor - previous.end
  const rawPressure = floor < 5 ? 96 + 10 * floor :
    previous.top + Math.floor((region.top - previous.top) * gap / (region.end - previous.end))
  const relief = zone === 0 ? 100 : local <= 3 ? 75 : local <= 5 ? 87 : 100
  const pressure = Math.floor(rawPressure * relief / 100)
  const boss = floor % 5 === 0
  const finale = floor === region.end
  const hpPercent = finale ? region.hp : floor === 5 ? 760 :
    boss ? (floor % 10 ? 1140 : 1270) : 360 + ((floor * 13) % 5) * 60
  const enemy = finale ? region.king : floor === 5 ? '玄鳞妖蟒' : boss ? '巡王' : '群'
  const [formation, roles, tempo] = boss ? ['独镇', '王', '右中'] as const :
    positions[floor - 1 - Math.floor(floor / 5)]
  const squad = boss ? [enemy === '巡王' ? region.foes[(floor / 5) % 3] + '首' : enemy] :
    [...roles].map(role => region.foes['追挡射'.indexOf(role)])
  const phase = boss ? (floor === 5 ? '吐息' : '相位' + (zone + 1)) :
    local === depth - 1 ? '预示' : local * 3 > depth * 2 ? '变势' : local * 3 > depth ? '显形' : '初见'
  const sign = floor === 5 ? '玄鳞盘身后会直线吐息，半血后当心扫尾。' : region.sign
  // G12 explicitly adds 玄鳞 to the I2 first-visit gates. Retain the
  // source flag separately so the reference vector stays untouched.
  const modelGate = floor === 50
  return Object.freeze({
    floor, domain: region.name, region: region.full, rawPressure, pressure, hpPercent, enemy,
    squad: Object.freeze(squad), formation, roles, tempo, phase, boss, sign,
    sample: finale ? region.sample : '', modelGate, gate: modelGate || floor === 5,
    roadSeconds: boss ? 60 : 30,
  })
}

export type TowerFloor = ReturnType<typeof towerFloor>

export function estimateFloor(n: number, build: Pick<BattleBuild, 'attack' | 'body'>) {
  const { pressure } = towerFloor(n)
  // G4: body is T, not displayed health (=10T). Never decide the outcome here.
  if (![build.attack, build.body].every(value => Number.isSafeInteger(value) && value > 0)) {
    throw new RangeError('估阻需要有效的普攻与体力')
  }
  const force = Math.min(build.attack, build.body)
  return {
    ratio: force / pressure,
    advice: force * 100 < pressure * 115 ? '尚无把握' : '可试一战',
  } as const
}

export type TowerPrize = Readonly<{ id: string; floor: number; name: string; quantity: number }>

// I3: IDs are relative to the G04 book's world, stable across lives/builds.
export function towerPrizes(floor: number): readonly TowerPrize[] {
  const site = towerFloor(floor)
  const items: TowerPrize[] = []
  function add(key: string, name: string, quantity: number) {
    items.push(Object.freeze({ id: `g12-f${floor}-${key}`, floor, name, quantity }))
  }
  if (floor === 5) add('scale', '旧鳞', 1)
  if (site.boss) add('token', '寻宝令', 1)
  if (site.sample) {
    add('sample', site.sample, 3)
    add('map', site.domain + '见闻图', 1)
  }
  return Object.freeze(items)
}
