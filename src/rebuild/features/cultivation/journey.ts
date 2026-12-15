import {
  REALMS, SMALL_CIRCUIT, aspectCandidates, attendGrowth, attemptGate, equippedRelics, grantRelic, growthView,
  newGateBook, newGrowth, openMeridian, previewGate, train, type GatePlan, type Growth,
} from '../../../game/cultivation'
import {
  FATES, advanceRebirth, chooseRebirthFate, circleRebirthFates, confirmRebirth,
  newRebirth, previewRebirth, rerollRebirthFate, specifyRebirthFate, type Rebirth,
} from '../../../game/rebirth'
import type { WorldId } from '../../../game/contracts'

export const jade = 'item:山月玉'
export const wards = { self: '自守', amulet: '护器', mind: '护识' } as const
export type Ward = keyof typeof wards
export type Carry = 'leave' | 'stones' | 'jade'
export type Journey = Readonly<{ self: Rebirth; note: string; miss: boolean }>

export function beginJourney(world: WorldId): Journey {
  // Only this isolated demonstration supplies the jade. It has an actual G04
  // origin, not a guard count kept in React; the old owner loses it on transfer.
  const initial = grantRelic(newGrowth({ world }), jade)
  return { self: newRebirth(initial, newGateBook(), 17), note: '山中初醒，身边有一枚护身玉。', miss: false }
}

export function openedCount(growth: Growth) {
  return SMALL_CIRCUIT.filter(name => growth.opened.includes(name)).length
}

export function phaseOf({ growth, fate, road }: Rebirth) {
  if (fate && !fate.chosen) return 'fate'
  if (road) return road.status === 'recovered' ? 'restored' : 'route'
  if (growth.r === 5) return 'rebirth'
  if (growth.r === 1 && openedCount(growth) < SMALL_CIRCUIT.length) return 'points'
  if (!growthView(growth).atGate) return 'breath'
  return growth.r === 1 ? 'storm' : 'mirror'
}

export function realm(g: Growth) {
  const suffix = g.r === 1 || g.r === 3 ? ['一重', '二重', '极境']
    : g.r >= 4 ? ['初期', '中期', '圆满'] : null
  return REALMS[g.r].name + (suffix ? ' · ' + suffix[g.s] : '')
}

// B1 / D1, isolated, unaccelerated route. Inputs are durations, never balances,
// rewards, target ranks or assumed gate results. Small gates settle inside train.
export function breathDuration(g: Growth) {
  switch (g.r) {
    case 0: return 146_667
    case 1: return 800_000
    case 2: return 59_040_000
    case 4: return 79_200_000
    default: throw new Error('此处要亲自作出选择。')
  }
}

function defense(g: Growth, ward: Ward): GatePlan {
  if (ward === 'mind') return { mind: [9] }
  if (ward === 'amulet') {
    const id = equippedRelics(g).find(id => id === jade)
    if (!id) throw new Error('护身玉已不在手。')
    return { guards: [{ id, hit: 9 }] }
  }
  return {}
}

export function readStorm(self: Rebirth, ward: Ward) {
  const { growth, gates } = self
  const result = previewGate(growth, gates, defense(growth, ward))
  if (!result.thunder) throw new Error('尚未入雷。')
  return result.thunder
}

export function readMirror(self: Rebirth) {
  return previewGate(self.growth, self.gates, self.growth.r === 3
    ? { mirror: '中留', aspect: '混元' } : { mirror: '分用' })
}

export function readTurning(self: Rebirth, carry: Carry, startEarly: boolean) {
  const plan = carry === 'stones' ? { carryStones: previewRebirth(self).maxStones }
    : carry === 'jade' ? { carryItem: jade } as const : {}
  return previewRebirth(self, { ...plan, startEarly })
}

export function turningAction(carry: Carry, early: boolean) {
  return '兵解:' + carry + (early ? ':先修' : ':待选')
}

function write(self: Rebirth, note: string, miss = false): Journey {
  return { self, note, miss }
}

function cross(self: Rebirth, plan: GatePlan): Journey {
  const result = attemptGate(self.growth, self.gates, plan)
  const { growth, gates, thunder, mirror } = result
  const after = { ...self, growth, gates }
  if (!result.success) return write(after, mirror?.detail ?? '雷未过，下次自首击再来。', true)
  if (!thunder) throw new Error('缺少承雷记录。')
  const cost = thunder.mindSpent ? '，实付 ' + thunder.mindSpent + ' 识' : ''
  const aspect = plan.aspect ? '，凝成' + plan.aspect + '相' : ''
  return write(after, '九雷散尽，道基余 ' + thunder.remaining + cost + aspect + '。')
}

function restore(self: Rebirth, short: boolean) {
  const road = self.road
  if (!road || road.status !== 'running') throw new Error('熟路尚未启程，或已到止境。')
  // This scene deliberately demonstrates the pure, first, r5.0 road. Stop
  // exactly on its boundary, not an arbitrary 2h jump that also trains r5.
  const end = advanceRebirth(self, 2 * 3_600_000).road?.recoveredAtMs
  if (end == null) throw new Error('纯自身熟路未达止境，请核对原授意。')
  const until = end - road.elapsedMs
  const next = advanceRebirth(self, short ? Math.min(240_000, until) : until)
  return write(next, next.road?.status === 'recovered'
    ? '旧路已尽。此后每一重，都要自己走。' : '循旧法，已行至' + realm(next.growth) + '。')
}

// Only named choices enter a command. No serialized growth, proof, price,
// random seed, authority, or target balance can come from a button.
export function act(self: Rebirth, action: string): Journey {
  const { growth, gates, fate } = self
  const phase = phaseOf(self)
  if (phase === 'breath' && action === '吐纳') {
    const next = train(attendGrowth(growth), breathDuration(growth))
    return write({ ...self, growth: next }, growth.r === 0
      ? '跨过第一道小关。余气正够走完六穴。' : '气息已满，再往前一步，要由你定。')
  }
  if (phase === 'points') {
    const node = SMALL_CIRCUIT.find(name => action === '冲穴:' + name)
    if (node) {
      const next = openMeridian(growth, node)
      return write({ ...self, growth: next }, openedCount(next) === SMALL_CIRCUIT.length
        ? '三脉合于百会，吐纳由每秒 1.5 气升至 2.25 气。' : node + '已通，用去 15 气。')
    }
  }
  if (phase === 'storm') {
    for (const key of Object.keys(wards) as Ward[]) {
      if (action === '筑基:' + key) return cross(self, defense(growth, key))
    }
  }
  if (phase === 'mirror') {
    if (action === '试镜') return cross(self, growth.r === 3
      ? { mirror: '即用', aspect: '混元' } : { mirror: '偏用' })
    if (growth.r === 3) {
      const aspect = aspectCandidates(gates).find(name => action === '凝丹:' + name)
      if (aspect) return cross(self, { mirror: '中留', aspect })
    }
    if (growth.r === 4 && action === '分用') return cross(self, { mirror: '分用' })
  }
  if (phase === 'rebirth') {
    for (const carry of ['leave', 'stones', 'jade'] as const) {
      for (const early of [false, true]) {
        if (action !== turningAction(carry, early)) continue
        const preview = readTurning(self, carry, early)
        const next = confirmRebirth(self, preview)
        return write(next, '此世封卷，结得 ' + preview.gain + ' 道果。' + (early ? '旧路已启。' : '静候择命。'))
      }
    }
  }
  if (phase === 'fate' && fate) {
    const seat = fate.seats.find(item => action === '择命:' + item.fate)
    if (seat) return write(chooseRebirthFate(self, seat.fate), '今世取「' + seat.fate + '」。')
    const chosen = FATES.find(item => action === '指定:' + item)
    if (chosen) return write(specifyRebirthFate(self, chosen), '今世指定「' + chosen + '」。')
    for (const retain of [undefined, 0, 1, 2]) {
      if (action === '重推:' + (retain ?? '全')) {
        return write(rerollRebirthFate(self, retain), '已付五果重推。重开此卷不会换签。')
      }
    }
    for (const a of FATES) for (const b of FATES) {
      if (a !== b && action === '圈定:' + a + ':' + b) {
        return write(circleRebirthFates(self, [a, b]), '已圈定' + a + '、' + b + '，尚未择命。')
      }
    }
  }
  if (phase === 'route' || phase === 'fate') {
    if (action === '再行四分') return restore(self, true)
    if (action === '复境') return restore(self, false)
  }
  throw new Error('此步与当前境况不合。')
}
