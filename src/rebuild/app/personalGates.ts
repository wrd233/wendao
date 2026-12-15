import { boundaryCapacity, roomClock } from '../../game/cave'
import {
  aspectCandidates, attemptGate, attemptMirror, equippedRelics, growthView, isOrdinaryTarget,
  openMeridian, recordGateProof, setCycle, setOutlet, setPattern, setRoute, useDew, deepen,
  type GatePlan, type GateProof, type Growth, type MirrorChoice,
} from '../../game/cultivation'
import type { OperationId } from '../../game/contracts'
import type { Rebirth } from '../../game/rebirth'
import type { Personal } from './personal'

export type Spring = Readonly<{
  site: string; arrival: number; divert: number; regrowth: boolean; flowingAt: number | null
}>
export type Inner = Readonly<{ id: string; stored: number; outside: number; law: string | null }>
export type Aid = 'self' | 'amulet' | 'mind'

export function defense(g: Growth, aid: Aid): GatePlan {
  if (aid === 'self') return {}
  if (aid === 'amulet') {
    const item = equippedRelics(g)[0]
    if (!item) throw Error('囊中没有可动用的护器')
    return { guards: [{ id: item, hit: 9 }] }
  }
  // The final seven beams use 238 mind on the last ordinary D2 gate.
  const count = g.r === 9 ? 7 : g.r === 8 ? 6 : g.r === 7 ? 4 : 1
  return { mind: Array.from({ length: count }, (_, i) => 9 - i) }
}

const gates = { 5: '入世', 7: '立界', 8: '初境', 9: '入法' } as const
export function requiredProof(self: Rebirth) {
  const kind = gates[self.growth.r as keyof typeof gates]
  return kind && !self.gates.proofs.some(p => p.kind === kind) ? kind : null
}

function personalGate(p: Personal, plan: GatePlan) {
  const { growth, gates } = p.self
  if (!isOrdinaryTarget(growth.r + 1)) throw Error('这里不是普通九雷')
  const after = attemptGate(growth, gates, plan)
  const { thunder } = after
  const note = after.success
    ? '九雷已过，余 ' + thunder!.remaining + '，实付 ' + thunder!.mindSpent + ' 识。'
    : after.mirror?.detail ?? '雷势未退，剩余识已解留。'
  return { ...p, self: { ...p.self, growth: after.growth, gates: after.gates }, note }
}

// D3: credit a real, resident side branch only after elapsed travel and a
// completed flow. Subsequent lives can mend a different tributary, not undo it.
export function settleSpring(p: Personal, now: number): Personal {
  const s = p.spring
  if (!s || s.regrowth || s.flowingAt === null || now < s.flowingAt) return p
  const up = 5 - s.divert
  const down = 1 + s.divert
  if (up < 3 || down < 3) return { ...p, spring: { ...s, flowingAt: null }, note: '上泽与下湾都要三股，再调一次。' }
  const spring = { ...s, regrowth: true }
  return { ...p, spring, savedSprings: [...p.savedSprings, s.site], note: '荒泉下湾已生新芽。回修行处见证水路。' }
}

function certify(p: Personal, action: string, operation: OperationId, time: number): Personal {
  const { growth: g, gates: book } = p.self
  const witness = { actor: g.actor, mode: '实事', event: `event:r10:亲历:${operation}` } as const
  const wanted = requiredProof(p.self)
  if (!wanted) throw Error('本关已有所证，或尚无此题')
  const record = (proof: GateProof, note: string, inner = p.inner): Personal => ({
    ...p, inner, note, self: { ...p.self, gates: recordGateProof(g, book, proof) },
  })
  if (wanted === '入世') {
    const s = p.spring
    if (!s && action === '寻泉') {
      return { ...p, spring: { site: '荒泉第' + (1 + p.savedSprings.length) + '支', arrival: time + 45_000,
        divert: 0, flowingAt: null, regrowth: false }, note: '往山外荒泉步行四十五秒，到了再挪石。' }
    }
    if (!s || time < s.arrival) throw Error('荒泉尚在路上')
    if (!s.regrowth && s.flowingAt === null && ['挪一股', '挪两股'].includes(action)) {
      return { ...p, spring: { ...s, divert: action === '挪两股' ? 2 : 1, flowingAt: time + 1_000 },
        note: '挪石已定，过一轮流水后再看下湾。' }
    }
    if (!s.regrowth || action !== '验泉') throw Error('两岸尚未同生')
    return record({ ...witness, kind: '入世', site: s.site, divert: s.divert, cycles: 1, regrowth: s.regrowth },
      '上泽、下湾各得三股，护住这一支荒泉。')
  }
  if (wanted === '立界' && action === '封界') {
    const id = '一尺空界:' + g.actor
    const capacity = boundaryCapacity({ id, generation: 1, absorbed: [], channels: ['引', '回'] })
    const inside = 2 * capacity.streamsPerChannel
    const outside = 6 - inside
    const run = roomClock({ rate: '原速', cells: 1, elapsedMs: 1000, freeStreams: 0,
      fuelTicks: 0, consent: true, remainingLifeMs: 1000 })
    const afterClose = inside - run.workHalfMs / 2000
    return record({ ...witness, kind: '立界', boundary: id, inside, outside, afterClose },
      '四股入内，两股留外。收门续一息，界中尚存三股。', { id, stored: afterClose, outside, law: null })
  }
  const interior = p.inner
  if (!interior) throw Error('须有当世真实边界')
  const { id, stored, outside } = interior
  if (wanted === '初境' && action === '复现') {
    const sample = (subject: string, flow: number) => {
      const left = Math.floor(flow / 2)
      return { subject, left, right: flow - left }
    }
    const law = '同相归一'
    const samples = [sample('引气入石', stored - 1), sample('回流试石', outside)] as const
    return record({ ...witness, kind: '初境', boundary: id, law, samples },
      '引气入石、换石回流，两处一比一。', { ...interior, law })
  }
  if (wanted === '入法' && action === '两脉' && interior.law) {
    const loss = Math.abs(stored - outside)
    const need = 2 * outside
    return record({ ...witness, kind: '入法', boundary: id, law: interior.law, left: stored,
      right: outside, loss, need }, '两脉合供，损一余四。收法后仅凭单脉不够。')
  }
  throw Error('当前境界不能这样立证')
}

export function actCultivation(p: Personal, action: string, operation: OperationId, time: number): Personal {
  const { growth: g, gates } = p.self
  const apply = (growth: Growth, note: string) => ({ ...p, self: { ...p.self, growth }, note })
  if (action.startsWith('贯通:')) {
    const name = action.slice(3)
    const next = openMeridian(g, name)
    return apply(next, name + '已通，实付 ' + (g.qi + g.foundation - next.qi - next.foundation) + ' 气。')
  }
  for (const route of ['聚气', '运剑', '凝神'] as const) {
    if (action === '导流:' + route) return apply(setRoute(g, route), '导流改作' + route + '。')
  }
  for (const cycle of ['剑脉', '聚灵', '霸体', '雷神'] as const) {
    if (action === '周天:' + cycle) return apply(setCycle(g, cycle), '改行' + cycle + '周天。')
  }
  for (const pattern of ['气', '剑', '识'] as const) {
    if (action === '刻纹:' + pattern) return apply(setPattern(g, pattern), '经脉灵纹改作' + pattern + '。')
  }
  if (action === '深纹') return apply(deepen(g), '本身灵纹已深一层。')
  if (action === '凝露' || action === '淬体') return apply(setOutlet(g, action), '底蕴满后，余气用于' + action + '。')
  if (action === '用露') return apply(useDew(g), '已从同阶实账取一滴凝露。')
  for (const ward of ['self', 'amulet', 'mind'] as const) {
    if (action === '九雷:' + ward) return personalGate(p, defense(g, ward))
  }
  for (const option of ['中留', '即用', '后留', '偏用', '分用'] satisfies MirrorChoice[]) {
    if (action === '问心:' + option) {
      const after = attemptMirror(g, gates, option)
      return { ...p, self: { ...p.self, growth: after.growth, gates: after.gates }, note: after.mirror!.detail }
    }
  }
  for (const aspect of aspectCandidates(gates)) {
    if (action === '凝丹:' + aspect && g.r === 3 && gates.mirrored.includes(4)) {
      return personalGate(p, { aspect })
    }
  }
  if (growthView(g).atGate && requiredProof(p.self)) return certify(p, action, operation, time)
  throw Error('这一步与当前修为不合')
}
