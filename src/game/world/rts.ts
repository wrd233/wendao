// P3. The classic engine owns all ordinary lanes. It mutates ONLY this
// invocation's private battle. Save the frozen input and confirmed tick,
// not closures, manufactured troops or an animation cursor.
import { readWorld, rightsOf, type WorldRecord, type EventId, type ItemId } from '../contracts'
import { SPIRIT_VEINS } from '../../data/sect'
import {
  RTS_MAP_IDS, RTS_MARCH, RTS_WORLD, rtsMap,
  type RtsMapId, type RtsOwner, type RtsRatio, type RtsRoot, type RtsSkill, type RtsReforgeKind,
} from '../../data/sectRts'
import {
  RTS_STEP, createSectRts, dispatchCount, dispatchTroops, stepSectRts, tideBridgeState,
  castCommanderSkill, upgradeNode, reforgeNode, ascendHolyBuilding, castSectSeal, setRally,
  useSovereignCommand, type RtsBattleRules,
} from '../../engine/sectRtsEngine'
import { worldCount, worldSpeed, WORLD_PLACES } from './map'
import { resolveImpact } from './battle'

export type FieldCommand = { readonly afterTick: number } & (
  | { kind: 'move'; to: string }
  | { kind: 'dispatch'; from: readonly string[]; to: string; ratio: RtsRatio }
  | { kind: 'skill'; skill: RtsSkill; target?: number | string }
  | { kind: 'rebuild'; at: string; building: RtsReforgeKind }
  | { kind: 'rally'; from: string; to: string | null }
  | { kind: 'upgrade' | 'holy'; at: string }
  | { kind: 'seal'; at?: string }
  | { kind: 'sovereign' }
)

// A G combat segment has already resolved contact, armour and the equipped
// build. Each id is one actual target hit, not a command to roll it again.
export interface FieldStrike {
  readonly id: string
  readonly frame: number
  readonly target: string
  readonly damage: number
  readonly phase: 'normal' | 'derived' | 'art'
}

export interface FieldInput {
  readonly mapId: RtsMapId
  readonly mode: 'trial' | 'actual'
  readonly root?: RtsRoot
  readonly rules?: RtsBattleRules
  readonly proof?: {
    readonly world: WorldRecord
    readonly arrival: EventId
    readonly equipped: readonly ItemId[]
  }
  readonly body?: {
    readonly id: string
    readonly node: string
    readonly realm: number
    readonly health: number
    readonly shield: number
    readonly reductionPercent?: number
    readonly presentPlace?: string
  }
  readonly occupied?: readonly string[]
  readonly generals?: readonly { node: string; hp: number }[]
  readonly exercise?: readonly { node: string; owner: RtsOwner; troops: number }[]
  readonly strikes?: readonly FieldStrike[]
  readonly commands?: readonly FieldCommand[]
  readonly disconnectedAt?: number
  readonly pausedAt?: number
  readonly entrusted?: boolean
}

const HZ = Math.round(1 / RTS_STEP)
const phases = { normal: 0, derived: 1, art: 2 } as const
const roundHealth = (n: number) => Math.round(n * 1_000_000) / 1_000_000

// Use actual adjacent segments including waypoints, not a straight chord
// across the field. P2 speed affects the body, never the convoy.
export function fieldTravelTicks(mapId: RtsMapId, from: string, to: string, realm: number) {
  const map = rtsMap(mapId)
  if (!map.edges.some(([a, b]) => (a === from && b === to) || (a === to && b === from))) {
    throw new Error('本人须沿相邻边行进')
  }
  const point = (id: string) => map.nodes.find(n => n.id === id) ?? map.waypoints[id]
  const a = point(from), b = point(to)
  const seconds = Math.hypot(a.x - b.x, a.y - b.y) / RTS_MARCH.speed / worldSpeed(realm)
  return Math.max(HZ, Math.ceil(seconds * HZ))
}

function validateField(input: FieldInput) {
  const { mapId, mode, body, rules, exercise, occupied } = input
  if (!RTS_MAP_IDS.includes(mapId) || !['trial', 'actual'].includes(mode)) throw new Error('战场不存在')
  if (mode === 'actual' && (exercise || !rules || rules.mode === 'drill' || mapId.startsWith('drill_'))) {
    throw new Error('演武条件不可转正')
  }
  if (!body) {
    if (input.strikes?.length) throw new Error('本人未到场')
    return
  }
  const sameActor = (id?: string) => id !== undefined && id.replace(/^person:/, '') === body.id.replace(/^person:/, '')
  if (!body.id.trim() || occupied?.some(sameActor) || sameActor(rules?.builds.player.commanderName) ||
    sameActor(rules?.builds.player.deputy?.name)) throw new Error('一身不得兼将或分赴两处')
  const place = WORLD_PLACES.find(p => p.vein === mapId)
  if (mode === 'actual' && (place ? body.presentPlace !== place.id : body.presentPlace !== mapId)) {
    throw new Error('本人未到战场')
  }
  if (mode === 'actual') {
    // The G05 host owns person/gear locks. Confirm its frozen G02 receipt;
    // a story, a notice or an earlier visit is not a current deployment.
    if (!input.proof || body.node !== 'home') throw new Error('缺本人到场凭据')
    const world = readWorld(input.proof.world)
    const orders = world.receipts.flatMap(r => r.result.facts).filter(f =>
      f.kind === 'control' && f.actor === body.id && /^(G16:join:|G16:leave:)/.test(f.action))
    const entry = orders.at(-1)
    if (!entry || entry.event !== input.proof.arrival || entry.action !== 'G16:join:' + mapId ||
      entry.where !== body.presentPlace || !entry.knownBy.includes(entry.actor)) throw new Error('到场凭据不符')
    const gear = input.proof.equipped
    if (gear.length > 5 || new Set(gear).size !== gear.length || gear.some(subject => {
      const rights = rightsOf(world.assets, subject, entry.actor)
      return !subject.startsWith('item:') || !rights.holder || !rights.use
    })) throw new Error('实装重号或无使用权')
  }
  if (!SPIRIT_VEINS.some(v => v.id === mapId)) throw new Error('本人入局换算需有脉防')
  if (!worldCount(body.health) || worldCount(body.shield) * 5 > body.health * 3 ||
    worldCount(body.reductionPercent ?? 0) > 48) throw new Error('无效护持')
  worldSpeed(body.realm)
}

export function replayField(input: FieldInput, untilTick: number) {
  validateField(input)
  const { mapId, body } = input
  const stopped = input.entrusted ? untilTick : input.disconnectedAt ?? untilTick
  const end = Math.min(worldCount(untilTick), worldCount(stopped), worldCount(input.pausedAt ?? untilTick))
  const battle = createSectRts(mapId, input.root ?? 'earth', undefined, 0, null,
    input.rules ? structuredClone(input.rules) : undefined)
  const defense = SPIRIT_VEINS.find(v => v.id === mapId)?.defense ?? 0
  const nodes = battle.nodes
  const checkNode = (id: string) => {
    if (!Object.hasOwn(nodes, id)) throw new Error('战场无此据点')
    return nodes[id]
  }
  if (body) checkNode(body.node)
  const front = new Set<string>()
  for (const row of input.exercise ?? []) {
    if (front.has(row.node) || ![...battle.activeSides, 'neutral'].includes(row.owner)) throw new Error('演阵据点冲突')
    front.add(row.node)
    const node = checkNode(row.node)
    node.troops = worldCount(row.troops)
    node.owner = row.owner
  }

  const groups = new Map<string, { owner: RtsOwner; stamp: number; carry: number; generalHp: number }>()
  function groupAt(id: string) {
    const node = checkNode(id)
    let record = groups.get(id)
    if (!record || record.owner !== node.owner || record.stamp !== node.lastCaptureTime) {
      record = { owner: node.owner, stamp: node.lastCaptureTime, carry: 0, generalHp: 0 }
      groups.set(id, record)
    }
    if (node.troops < 1) record.carry = 0
    return record
  }
  for (const general of input.generals ?? []) {
    const group = groupAt(general.node)
    if (group.generalHp || group.owner === 'player' || group.owner === 'neutral' || !worldCount(general.hp)) {
      throw new Error('对将须在敌点且不重复')
    }
    group.generalHp = general.hp
  }

  // 600 units per second: 120 Hz individual hits at multiples of 5,
  // 50 Hz strategy steps at multiples of 12. Never round each to 20 ms first.
  const attacks = [...(input.strikes ?? [])].sort((a, b) =>
    a.frame - b.frame || phases[a.phase] - phases[b.phase])
  const ids = new Set<string>()
  for (const strike of attacks) {
    if (!strike.id || ids.has(strike.id) || !worldCount(strike.frame) || !Object.hasOwn(phases, strike.phase)) {
      throw new Error('重复或无效实伤')
    }
    checkNode(strike.target)
    ids.add(strike.id)
  }
  const orders = [...(input.commands ?? [])].sort((a, b) => a.afterTick - b.afterTick)
  for (const order of orders) worldCount(order.afterTick)
  const rejections: string[] = []
  const dispatches: { tick: number; from: string; to: string; sent: number; left: number }[] = []
  const strikes: (ReturnType<typeof resolveImpact> & { id: string; frame: number; target: string })[] = []
  const counters: { node: string; tick: number; raw: number; absorbed: number; lost: number }[] = []
  const flags: { node: string; tick: number }[] = []
  let at: string | null = body?.node ?? null
  let moving: { to: string; arrive: number } | null = null
  let health = body?.health ?? 0
  let shield = body?.shield ?? 0
  let lastHit = 0, nextCommand = 0, tick = 0
  let counterAt: number | null = null
  let clearSince: number | null = null

  function contact(now: number) {
    const node = at && Object.hasOwn(nodes, at) ? nodes[at] : null
    if (!node || node.owner === 'neutral' || node.owner === 'player' || groupAt(node.id).generalHp > 0) {
      counterAt = null
      clearSince = null
      return null
    }
    if (node.troops >= 1) {
      counterAt ??= now + 1200
      clearSince = null
    } else {
      counterAt = null
      clearSince ??= now
    }
    return node
  }

  function issue(order: FieldCommand) {
    if (order.kind === 'move') {
      if (!body || !at || !battle.routeGraph.neighbors[at]?.some(n => n.to === order.to) ||
        tideBridgeState(battle, order.to) === 'closed') return false
      const arrive = tick + fieldTravelTicks(mapId, at, order.to, body.realm)
      at = null
      clearSince = counterAt = null
      return { to: order.to, arrive }
    }
    if (order.kind === 'dispatch') {
      if (![.25, .5, .75, 1].includes(order.ratio) || new Set(order.from).size !== order.from.length ||
        !order.from.length) return false
      checkNode(order.to)
      const ordersAtOnce = order.from.map(id => {
        const node = checkNode(id)
        return { tick, from: id, to: order.to, sent: dispatchCount(node, order.ratio), before: Math.floor(node.troops) }
      })
      let any = false
      for (const { before, ...sent } of ordersAtOnce) {
        if (!sent.sent || !dispatchTroops(battle, sent.from, sent.to, order.ratio)) {
          rejections.push(sent.from + ':不可调动')
          continue
        }
        dispatches.push({ ...sent, left: before - sent.sent })
        any = true
      }
      return any
    }
    switch (order.kind) {
      case 'skill': return castCommanderSkill(battle, order.skill, order.target)
      case 'upgrade': return upgradeNode(battle, checkNode(order.at).id)
      case 'rebuild': return reforgeNode(battle, checkNode(order.at).id, order.building)
      case 'holy': return ascendHolyBuilding(battle, checkNode(order.at).id)
      case 'rally': return setRally(battle, checkNode(order.from).id, order.to === null ? null : checkNode(order.to).id)
      case 'seal': return castSectSeal(battle, order.at)
      case 'sovereign': return useSovereignCommand(battle)
    }
  }

  function impact(strike: FieldStrike) {
    const { id, frame, target, damage } = strike
    const node = checkNode(target)
    if (at !== target || node.owner === 'player' || node.owner === 'neutral') {
      rejections.push(id + ':不在场')
      return
    }
    const team = groupAt(target)
    const result = resolveImpact({ defense, troops: Math.floor(node.troops), ...team }, damage)
    node.troops -= result.lost
    team.generalHp = result.next.generalHp
    team.carry = result.carry
    if (result.lost) battle.losses.push({ side: node.owner, troops: result.lost, at: frame / 120 })
    strikes.push({ id, frame, target, ...result })
    contact(frame * 5)
  }

  function respond(now: number) {
    const node = contact(now)
    if (!node || counterAt === null || counterAt > now || !body) return
    const raw = defense * Math.floor(node.troops) / 10
    const afterProtection = roundHealth(raw * (100 - (body.reductionPercent ?? 0)) / 100)
    const absorbed = Math.min(shield, afterProtection)
    const lost = Math.min(health, roundHealth(afterProtection - absorbed))
    shield = roundHealth(shield - absorbed)
    health = roundHealth(health - lost)
    counters.push({ node: node.id, tick, raw, absorbed, lost })
    counterAt += 1200
    if (!health) {
      at = null
      contact(now)
    }
  }

  contact(0)
  while (tick < end && !battle.result) {
    tick++
    const now = tick * 12
    // G events strictly inside an interval resolve at their actual instant.
    while (lastHit < attacks.length && attacks[lastHit].frame * 5 < now) {
      const moment = attacks[lastHit].frame * 5
      if (counterAt !== null && counterAt < moment) respond(counterAt)
      impact(attacks[lastHit++])
    }
    if (counterAt !== null && counterAt < now) respond(counterAt)
    if (moving && moving.arrive === tick) {
      at = moving.to
      moving = null
      contact(now)
    }
    while (nextCommand < orders.length && orders[nextCommand].afterTick === tick - 1) {
      const order = orders[nextCommand++]
      const verdict = issue(order)
      if (!verdict) rejections.push(order.kind + ':未执行')
      else if (typeof verdict === 'object') moving = verdict
    }
    while (lastHit < attacks.length && attacks[lastHit].frame * 5 === now) impact(attacks[lastHit++])
    respond(now)
    const site = contact(now)
    if (site && clearSince !== null && now - clearSince >= 1800) {
      site.previousOwner = site.owner
      site.previousLevel = site.level
      site.owner = 'player'
      site.lastCaptureTime = tick / HZ
      site.rallyTo = null
      site.reforge = site.holyRite = null
      battle.orders = battle.orders.filter(o => o.from !== site.id)
      flags.push({ node: site.id, tick })
      clearSince = null
    }
    // Ordinary reinforcement, including a friendly arrival on an emptied
    // point, still goes through the actual node resolver and its side rules.
    stepSectRts(battle, RTS_STEP)
    contact(now)
  }
  return {
    ...RTS_WORLD, mapId, stepMs: RTS_STEP * 1000, duration: battle.duration, tick,
    result: battle.result, faith: battle.sides.player.faith,
    nodes: Object.fromEntries(Object.values(nodes).map(n => [n.id, { troops: n.troops, owner: n.owner }])),
    body: body ? { node: at, moving, health, shield, withdrawn: !health } : null,
    strikes, counters, flags, rejections, dispatches, trial: input.mode === 'trial', rewards: [] as string[],
  }
}

export function fieldAtlas() {
  return RTS_MAP_IDS.map(mapId => ({
    mapId, duration: rtsMap(mapId).duration, nodes: rtsMap(mapId).nodes.length,
    edges: rtsMap(mapId).edges.length,
  }))
}
