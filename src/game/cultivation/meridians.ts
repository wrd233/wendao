import { carry, checkCount, least, REALMS, ticks, whole,
  type CircuitPlan, type Cycle, type Growth, type Pattern, type Route } from './parameters'
import { externalPoints, fuelQuote } from './supplies'

export const SMALL_CIRCUIT = Object.freeze(['灵海', '涌泉', '剑骨', '锋芒', '印堂', '泥丸'])
const paths: readonly Pattern[] = ['气', '剑', '识']
const guide = [0, 2, 4, 6, 7, 8, 9, 10, 11, 12, 13]

type Node = Readonly<{ cost: number; min: number; parents: readonly string[] }>
const node = (cost: number, min: number, ...parents: string[]): Node => ({ cost, min, parents })
export const MERIDIANS: Readonly<Record<string, Node>> = Object.freeze({
  灵海: node(15, 1), 涌泉: node(15, 1, '灵海'),
  剑骨: node(15, 1), 锋芒: node(15, 1, '剑骨'),
  印堂: node(15, 1), 泥丸: node(15, 1, '印堂'),
  命门: node(600, 2),
  手太阴: node(600, 2), 手阳明: node(760, 2, '手太阴'),
  足太阴: node(950, 2), 足阳明: node(1_100, 2, '足太阴'),
  少阴: node(1_450, 2, '手阳明', '足阳明'), 厥阴: node(1_800, 2, '少阴'),
  冲带: node(4_600, 4), 跷脉: node(6_200, 4, '冲带'), 维脉: node(7_800, 4, '冲带'),
  任督大周天: node(9_500, 4, '跷脉', '维脉'),
})

export const hasCircuit = (g: Growth) => SMALL_CIRCUIT.every(name => g.opened.includes(name))
export const missingCost = (g: Growth) => 15 * SMALL_CIRCUIT.filter(name => !g.opened.includes(name)).length
export const lockedMind = (g: Growth) => Math.min(g.mind, g.guard)

export function spendQi(g: Growth, n: number): Growth {
  if (checkCount(n, 1) > g.qi - g.lockedQi) throw Error('可动气不足，不得取回已凝小重')
  const stored = ticks(g.foundation, g.foundationCarry)
  const refill = least(stored, ticks(n))
  const free = ticks(g.qi - n, g.qiCarry) + refill
  const rest = stored - refill
  return { ...g, qi: whole(free), qiCarry: carry(free), foundation: whole(rest), foundationCarry: carry(rest) }
}

export function reserveMind(g: Growth, target = REALMS[g.r].mindGate): Growth {
  if (checkCount(target) > REALMS[g.r].mindGate) throw Error('护识不得超过本关门槛')
  return { ...g, guard: target }
}
export function spendMind(g: Growth, n: number): Growth {
  const available = g.mind - lockedMind(g)
  if (checkCount(n, 1) > available) throw Error('可用识还差 ' + (n - available))
  return { ...g, mind: g.mind - n }
}
export function spendGateMind(g: Growth, n: number): Growth {
  if (checkCount(n) > g.mind) throw Error('本关实识不足')
  return { ...g, mind: g.mind - n }
}
export function deduce(g: Growth): Growth {
  return { ...spendMind(g, 100), insight: checkCount(g.insight + 1) }
}

export function openMeridian(g: Growth, name: string): Growth {
  if (!Object.hasOwn(MERIDIANS, name)) throw Error('未知穴位')
  const item = MERIDIANS[name]
  if (g.opened.includes(name)) throw Error('已经贯通')
  if (g.r < item.min && !(item.min === 4 && g.r >= 2 && g.supply.meridianRank >= 2)) {
    throw Error('境界或脉道未足')
  }
  if (item.parents.some(parent => !g.opened.includes(parent))) throw Error('前置穴位未通')
  const i = SMALL_CIRCUIT.indexOf(name)
  const firstPath = g.firstPath ?? (i >= 0 && i % 2 === 1 ? paths[Math.floor(i / 2)] : null)
  return { ...spendQi(g, item.cost), opened: [...g.opened, name], firstPath }
}

export function followCircuit(g: Growth): Growth {
  if (g.r !== 1 || g.circuitPlan === '亲引') return g
  const index = paths.indexOf(g.circuitPlan as Pattern)
  const order = index < 0
    ? [0, 2, 4, 1, 3, 5]
    : [0, 1, 2, 3, 4, 5].map(i => (2 * index + i) % 6)
  for (const i of order) {
    if (g.qi - g.lockedQi < 15) break
    if (!g.opened.includes(SMALL_CIRCUIT[i])) g = openMeridian(g, SMALL_CIRCUIT[i])
  }
  return g
}
export function setCircuitPlan(g: Growth, plan: CircuitPlan): Growth {
  if (!['亲引', '均引', ...paths].includes(plan)) throw Error('未知冲穴安排')
  return followCircuit({ ...g, circuitPlan: plan })
}

export function setRoute(g: Growth, route: Route | null): Growth {
  if (g.r < 2 || (route !== null && !['聚气', '运剑', '凝神'].includes(route))) throw Error('筑基起可选导流')
  return { ...g, route }
}

export function setCycle(g: Growth, cycle: Cycle): Growth {
  if (!['剑脉', '聚灵', '霸体', '雷神'].includes(cycle)) throw Error('未知行气路线')
  return { ...g, cycle } // A preset, inert before 任督大周天. Event-local uses belong to combat.
}

function canEngrave(g: Growth) {
  return g.r >= 4 && hasCircuit(g) && (g.opened.includes('手阳明') || g.opened.includes('足阳明'))
}

export function setPattern(g: Growth, pattern: Pattern): Growth {
  if (!paths.includes(pattern) || !canEngrave(g)) throw Error('灵纹须有金丹、小周天和一条完整正经')
  return { ...g, pattern }
}

export function deepen(g: Growth): Growth {
  if (!canEngrave(g) || g.depth >= 20) throw Error('不可再加深')
  const n = g.depth + 1
  return { ...spendMind(spendQi(g, 2_400 * n * n), 27 + 18 * n), depth: n }
}

export function meridianBenefits(g: Growth) {
  const opened = (name: string) => g.opened.includes(name)
  const cycle = opened('任督大周天') ? g.cycle : null
  const route = g.r >= 2 ? g.route : null
  const principal = Math.min(g.depth, 10) + Math.max(0, g.depth - 10) / 2
  const points = (key: Pattern) => key === g.pattern ? principal : principal / 4
  return {
    cycle, route, qiPattern: points('气'), swordPattern: points('剑'), mindPattern: points('识'),
    mindBonus: (opened('手太阴') ? 8 : 0) + (cycle === '聚灵' ? 12 : 0) + (route === '凝神' ? 20 : 0)
      + points('识'),
    capacityBonus: opened('维脉') ? 10 : 0,
    lifeBonus: (opened('命门') ? 5 : 0) + (opened('足阳明') ? 5 : 0) + (cycle === '霸体' ? 10 : 0),
    attackSpeed: opened('手阳明') ? 5 : 0, conversion: opened('少阴') ? 6 : 0,
    relativeDrop: opened('厥阴') ? 5 : 0, shield: opened('冲带') ? 6 : 0,
    returnSpeed: opened('跷脉') ? 8 : 0,
    firstStrike: route === '运剑' ? 6 : 0, returnAdvanceMs: route === '运剑' ? 250 : 0,
    returnDelayMs: cycle === '剑脉' ? 350 : route === '运剑' ? 250 : 0,
    penetration: cycle === '剑脉' ? 6 : 0, earlyStop: cycle === '霸体', relay: cycle === '雷神',
    skillRecovery: cycle === '雷神' ? 8 : 0, fireAdvanceMs: route === '凝神' ? 5_000 : 0,
  }
}

export function rates(g: Growth) {
  const realm = REALMS[g.r]
  const effect = meridianBenefits(g)
  const internal = g.r < 2 ? 0 : Math.min(32, (effect.route === '聚气' ? 8 : 0)
    + g.supply.practice + guide[g.supply.guidance] + effect.qiPattern)
  const ext = externalPoints(g, fuelQuote(g).points)
  const mindBonus = hasCircuit(g) ? Math.min(80, effect.mindBonus + g.supply.mindBonus) : 0
  const mindCap = Math.floor(realm.mindCap * (100 + Math.min(60, effect.capacityBonus + g.supply.capacityBonus)) / 100)
  const rate100 = g.r === 1 && !hasCircuit(g) ? REALMS[0].rate100 : realm.rate100
  // Percentage points are exact multiples of 1/8; multiply before division.
  const qiRateMicro = checkCount(rate100 * (100 + internal + ext.external) * 100)
  const mindRateMicro = checkCount(realm.mind100 * (100 + mindBonus) * 100)
  return { internal, ...ext, mindCap, qiRateMicro, mindRateMicro,
    qiRate10000: qiRateMicro / 100, mindRate10000: mindRateMicro / 100 }
}
