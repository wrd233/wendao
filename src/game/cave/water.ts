import { covers, type CaveBoard, type Route } from './grid'
import { readShapes, type FormationName } from './formations'
import { forecast, integer } from './work'

type Match = ReturnType<typeof readShapes>
export type Delivery = Route & { delivered: number; reason: string }

function distribute(board: CaveBoard, { contacts, shapes }: Match) {
  const { source } = board
  integer(source.supply, '泉流', 0, 6)
  const spring = contacts.find(({ p }) => p.id === source.spring)?.p
  const fresh = source.spring === null || (spring?.role === '泉' && covers(spring, source)) ? source.supply : 0
  // stored is the predecessor's already-debited balance, never this
  // interval's projected return flow. No node adds supply while allocating.
  const supply = integer(fresh + integer(board.stored, '上段实储'), '可供')
  const contracted = Math.min(supply, integer(board.reserved, '预留'))
  let left = supply - contracted
  const water = { steady: 0, field: 0, warm: 0, stone: 0, formation: 0, unused: 0 }
  const deliveries: Delivery[] = []
  const routes = board.routes.map(route => {
    integer(route.priority, '优先')
    integer(route.count, '股数', 0, 2)
    if (!Object.hasOwn(water, route.use) || String(route.use) === 'unused') throw Error('未知水路')
    return route
  }).sort((a, b) => a.priority - b.priority) // stable: original sequence breaks ties
  for (const route of routes) {
    const { use, target, count, name } = route
    const terminal = contacts.find(({ p }) => p.id === target)
    const shape = shapes.find(s => s.name === name && s.hub === target)
    const onHearth = terminal?.p.role === '炉' && covers(terminal.p, board.hearth)
    const attached = onHearth && terminal.near.some(q => q.role === '古木')
    const valid = use === 'formation' ? Boolean(shape)
      : use === 'field' ? terminal?.p.role === '田'
      : use === 'warm' ? attached
      : use === 'steady' ? target === 'self' : target === 'basin'
    const previous = deliveries.filter(d => d.use === use && d.target === target &&
      (use !== 'formation' || d.name === name)).reduce((n, d) => n + d.delivered, 0)
    const need = use === 'formation' && shape ? shape.need : 2
    const available = Math.min(left, need - previous, count)
    const delivered = valid && (use === 'field' || available === need) ? available : 0
    deliveries.push({ ...route, delivered, reason: !valid ? '失去接点'
      : delivered === count ? '已达' : previous >= need ? '已满' : '不足' })
    water[use] += delivered
    left -= delivered
  }
  water.unused = left
  return {
    fresh, contracted, shortfall: board.reserved - contracted, deliveries, water,
    remainingStored: Math.min(board.stored, left),
  }
}

export function inspectCave(board: CaveBoard) {
  const read = readShapes(board)
  const flow = distribute(board, read)
  const { water, deliveries } = flow
  const shapes = read.shapes.map(shape => ({ ...shape, active: deliveries.some(d =>
    d.use === 'formation' && d.name === shape.name && d.target === shape.hub && d.delivered >= shape.need) }))
  const powered = shapes.filter(s => s.active)
  const has = (id: string, name: FormationName) => powered.some(shape => shape.name === name &&
    (name === '水木生息' ? id !== shape.hub && shape.members.includes(id) : shape.members.includes(id)))
  const redirects = new Map<string, string>()
  for (const { from, to } of board.redirects) {
    const loss = read.contacts.find(c => c.p.id === from)?.counters.length
    const target = read.contacts.find(c => c.p.id === to)
    if (!loss || !target || !['堤', '锻', '聚煞'].includes(target.p.role) || from === to ||
      redirects.has(from)) throw Error('改导须有一份未抵消的实克及有效受端')
    redirects.set(from, to)
  }
  const rates = read.contacts.map(({ p, feeders, counters }) => {
    const delivered = (use: Route['use']) => deliveries.filter(d => d.target === p.id && d.use === use)
      .reduce((n, d) => n + d.delivered, 0)
    // The old tree's only path to this furnace is a live warm-water
    // channel. Never count the same source once as +50 and again as +25.
    const generating = feeders.find(q => p.role !== '炉' || q.role !== '古木')
    const countered = counters.length > 0 && !redirects.has(p.id)
    const redirected = [...redirects.values()].filter(id => id === p.id).length
    const terrain = p.role === '田' && covers(p, board.slope) ? 250 : 0
    const level = Math.min(9, p.level - 1) * 40
    const bonus = (has(p.id, '水木生息') ? 200 : 0) + (has(p.id, '四象聚灵') ? 150 : 0)
      + (has(p.id, '五行大周天') ? (board.reversed && board.reverseMedal ? 800 : 400) : 0)
      + (has(p.id, '天枢九宫') ? 250 : 0)
    const net = 1000 + terrain + level + bonus + delivered('field') * 125 + delivered('warm') * 250
      + (generating ? 250 : 0) - (countered ? 250 : 0) + redirected * 250
    return {
      id: p.id, speed: Math.min(2500, Math.max(500, net)), generating: generating?.id ?? null,
      counter: countered ? counters[0].id : null, redirected, formationBonus: bonus,
      crit: p.role === '剑' && has(p.id, '两仪剑') ? 6 : 0,
      samadhi: powered.some(s => s.name === '三昧真火' && s.hub === p.id),
      wasteBonus: has(p.id, '逆行聚煞') ? 50 : 0,
    }
  })
  const speedFor = (id: string) => rates.find(r => r.id === id)?.speed
  const field = speedFor('field')
  const furnace = speedFor('furnace')
  // The demo has one named field/furnace. Other layouts can inspect each
  // anchor individually. A missing workstation has no promised output.
  return {
    ...flow, shapes, rates, active: [...new Set<string>(powered.map(s => s.name))],
    external: water.steady * 4, stonePerHour: water.stone * 6,
    ...(field && furnace ? forecast(field, furnace) : {
      cropSeconds: 0, furnaceSeconds: 0, firstPillSeconds: 0, perHour: 0,
      eightMinutes: 0, fourHoursGrass: 0, fourHoursPills: 0,
    }),
  }
}
