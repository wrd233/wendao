import { available, draw, ms, pieces, readWorld, sequence, version, type EventId, type ItemId, type Subject, type WorldId } from '../contracts'
import { inspect, propose, type Action, type Book, type Material, type Request, type Verdict } from '../assets'
import { BASE_SUPPLY, checkCount, REALMS, type Growth, type StoneLock, type SupplyPlan } from './parameters'

const stone = { name: '灵石', nature: '通货', unit: 'piece' } as const
const relic = { name: '护器', nature: '法宝', unit: 'piece' } as const
const talisman = { name: '护符', nature: '镜关', unit: 'piece' } as const
const care = (name: '调养丹' | '调养供给') => ({ name, nature: '当世调养', unit: 'piece' } as const)
const dew = (r: number) => ({ name: '凝露', nature: r < 0 ? '开局润养' : '同阶:r' + r, unit: 'piece' } as const)
const site = '随身'

export function emptyBook(id: WorldId): Book {
  const world = readWorld({
    schema: 1, world: id, version: version(0n), receipts: [], assets: [],
    cursor: { completed: null, rules: 'rule:G11-D1', carries: [],
      random: { seed: '17', streams: [{ lineage: 'batch:G11', purpose: '成长', triggered: draw(0n) }] } },
  })
  return { world, history: [] }
}

function move(g: Growth, subject: Subject, n: number, action: Action,
  reason: string, verdict: Verdict = { permitted: true }): Growth {
  const { world } = g.book
  const last = world.cursor.completed
  const at = BigInt(g.epochMs) + BigInt(g.elapsedMs)
  const same = last?.at.value === String(at)
  const key = 'G11-修炼-' + world.version.value
  const request: Request = {
    world: world.world, actor: g.actor, operation: `op:${key}`, seen: world.version,
    authority: { kind: 'direct', basis: '已确认的修炼安排' }, rules: world.cursor.rules,
    position: { at: ms(at), stage: same && last.stage > 3 ? 5 : 3,
      sequence: sequence(same ? BigInt(last.sequence.value) + 1n : 0n), event: `event:${key}` },
    subject, quantity: pieces(BigInt(checkCount(n, 1))), action, reason,
  }
  const result = propose(g.book, request, verdict)
  if (result.kind !== 'proposed') throw Error(result.kind === 'rejected' ? result.reason : '重复修炼回执')
  return { ...g, book: result.preview }
}

function receive(g: Growth, n: number, material: Material, source: string,
  subject: Subject = `batch:G11-${g.book.world.version.value}`): Growth {
  if (!source.trim()) throw Error('缺入库依据')
  const title = { kind: 'sole', owner: g.actor } as const
  const action = { kind: 'receive', material, site, title, source } as const
  return move(g, subject, n, action, source, { permitted: true, source: {
    id: source, subject, material, site, title, quantity: pieces(BigInt(checkCount(n, 1))),
  } })
}

// Index candidate stock by G04 structured legs, never a subject-name guess.
// All writes pass through propose (which also rechecks provenance); for a
// non-consuming guard, inspect instead verifies the exact G04 history.
function stock(g: Growth, material: Material) {
  const ids = new Set<Subject>()
  for (const movement of g.book.history) for (const leg of movement.legs) {
    const lot = leg.after
    if (lot && lot.site === site && lot.material.name === material.name
      && lot.material.nature === material.nature && lot.material.unit === material.unit) ids.add(leg.subject)
    else ids.delete(leg.subject)
  }
  return g.book.world.assets.flatMap(asset => {
    if (!ids.has(asset.subject) || asset.holder !== g.actor || asset.state !== 'stock'
      || asset.title.kind !== 'sole' || asset.title.owner !== g.actor || !asset.users.includes(g.actor)
      || asset.quantity.unit !== material.unit) return []
    const free = checkCount(Number(available(asset).value))
    return free ? [{ subject: asset.subject, free }] : []
  })
}

const count = (g: Growth, material: Material) =>
  stock(g, material).reduce((total, item) => checkCount(total + item.free), 0)

export function equippedRelics(g: Growth): readonly string[] {
  return stock(g, relic).filter(({ subject }) => {
    if (!subject.startsWith('item:')) return false
    const claim = inspect(g.book, subject, g.actor)
    return claim.owner && claim.holder && claim.use && claim.lot?.site === site
  }).map(item => item.subject)
}

export function holdBroken(g: Growth, item: ItemId, event: EventId): Growth {
  if (!item.startsWith('item:')) throw Error('只可护一件真物')
  return move(g, item, 1, { kind: 'reserve', demand: '残器待修:' + event, use: 'consume' }, '险局留残，修复前封存')
}

export function grantRelic(g: Growth, id: string): Growth {
  if (!id.trim()) throw Error('护器须有实物编号')
  const subject = (id.startsWith('item:') ? id : 'item:' + id) as Subject
  return receive(g, 1, relic, '初器凭据:' + subject, subject)
}
export const grantTalisman = (g: Growth, n: number, source: string) => receive(g, n, talisman, source)
export const grantStones = (g: Growth, n: number, source: string) => receive(g, n, stone, source)
export function issueDew(g: Growth, initial = false) {
  return receive(g, initial ? 3 : 1, dew(initial ? -1 : g.r),
    (initial ? '开局润养:' : '余气结露:') + g.book.world.version.value)
}

function useOne(g: Growth, material: Material, reason: string) {
  const item = stock(g, material)[0]
  if (!item) throw Error('无可用' + material.name)
  return move(g, item.subject, 1, { kind: 'consume', demand: reason + ':' + g.book.world.version.value }, reason)
}
export const useTalisman = (g: Growth) => useOne(g, talisman, '中段护持')
// One externally issued care portion covers one two-hour paid course.
// Its acquisition price belongs to the producer; no free parallel recovery.
export const grantCare = (g: Growth, name: '调养丹' | '调养供给', n: number, source: string) =>
  receive(g, n, care(name), source)
export const consumeCare = (g: Growth, name: '调养丹' | '调养供给') => useOne(g, care(name), name)
export const consumeDew = (g: Growth) => useOne(g, dew(g.r), '同阶补气')
export const nourish = (g: Growth) => useOne(g, dew(-1), '润养')

export function inventory(g: Growth) {
  return {
    stoneCount: count(g, stone), lockedStones: g.batch?.locks.reduce((sum, lock) => sum + lock.count, 0) ?? 0,
    talismans: count(g, talisman), dewCount: count(g, dew(g.r)), starterDew: count(g, dew(-1)),
    fuelRemainder: g.fragments / STONE_UNITS,
  }
}

// Stone work is denominated in 1/(32 * hourMs) stone: basic B/4 over
// eight points, refined 3B/4 over twelve. Maximum per batch < 2^53.
export const STONE_UNITS = 32 * 3_600_000

export function externalPoints(g: Growth, paid: number) {
  const { environment, medicine, borrowed } = g.supply
  const cap = REALMS[g.r].external
  const landscape = environment + (environment && g.opened.includes('足太阴') ? 2 : 0)
    + (g.cycle === '聚灵' && g.opened.includes('任督大周天') ? 4 : 0)
  const free = Math.min(cap, landscape)
  const drug = Math.min(cap - free, medicine)
  const fuel = Math.min(cap - free - drug, paid)
  const extra = Math.min(cap - free - drug - fuel, borrowed)
  return { free, drug, fuel, extra, external: free + drug + fuel + extra }
}

function price(g: Growth, points: number) {
  return REALMS[g.r].stones * points * (g.supply.fuel === '精炼' ? 2 : 1)
}

// Pure forecast. Only openFuel below creates G04 locks.
export function fuelQuote(g: Growth) {
  const { fuel, partial } = g.supply
  if (g.batch) return { points: g.batch.points, duration: g.batch.endsAt - g.elapsedMs,
    required: g.batch.locks.reduce((n, a) => n + a.count, 0) }
  const none = { points: 0, duration: 0, required: 0 }
  if (fuel === '静修') return none
  const points = externalPoints(g, fuel === '精炼' ? 12 : 8).fuel
  if (!points) return none
  const rate = price(g, points)
  const lots = stock(g, stone)
  const balance = lots.reduce((sum, { free }) => sum + BigInt(free), 0n)
  const funds = balance * BigInt(STONE_UNITS) + BigInt(g.fragments)
  const duration = Number(funds / BigInt(rate) < 900_000n ? funds / BigInt(rate) : 900_000n)
  if (!duration || (!partial && duration < 900_000)) return none
  const required = Math.max(0, Math.ceil((rate * duration - g.fragments) / STONE_UNITS))
  return { points, duration, required }
}

export function openFuel(g: Growth): Growth {
  if (g.batch) return g
  const plan = fuelQuote(g)
  const { duration, points } = plan
  if (!duration) return g
  let required = plan.required
  const lots = stock(g, stone)
  const locks: StoneLock[] = []
  for (const { subject, free } of lots) {
    if (!required) break
    const n = Math.min(free, required)
    const demand = '燃石一刻:' + g.book.world.version.value
    g = move(g, subject, n, { kind: 'reserve', demand, use: 'consume' }, '先留一批上限')
    const operation = g.book.history.at(-1)!.request.operation
    locks.push({ subject, operation, count: n, demand })
    required -= n
  }
  if (required) throw Error('整石预留不足')
  return { ...g, batch: { points, endsAt: checkCount(g.elapsedMs + duration), burnt: 0, locks } }
}

export function closeFuel(g: Growth): Growth {
  if (!g.batch) return g
  const { locks, burnt } = g.batch
  let payment = Math.max(0, Math.ceil((burnt - g.fragments) / STONE_UNITS))
  const fragments = checkCount(g.fragments + payment * STONE_UNITS - burnt)
  for (const { subject, operation, demand, count: held } of locks) {
    const n = Math.min(held, payment)
    if (n === held) {
      g = move(g, subject, n, { kind: 'consume', demand, lock: operation }, '燃石实耗')
    } else {
      // G04 locks are indivisible. Release then debit in this one pure candidate.
      g = move(g, subject, held, { kind: 'release', lock: operation }, '未燃部分解留')
      if (n) g = move(g, subject, n, { kind: 'consume', demand }, '中断前实耗')
    }
    payment -= n
  }
  if (payment || fragments >= STONE_UNITS) throw Error('燃石超留')
  return { ...g, batch: null, fragments }
}

export function burn(g: Growth, elapsed: number, fuelPoints: number): Growth {
  if (!g.batch) return g
  const burnt = checkCount(g.batch.burnt + elapsed * price(g, fuelPoints))
  const after = { ...g, batch: { ...g.batch, burnt } }
  return g.elapsedMs >= g.batch.endsAt ? closeFuel(after) : after
}

export function setSupply(g: Growth, patch: Partial<SupplyPlan>): Growth {
  const next = { ...g.supply, ...patch }
  if (Object.keys(next).some(key => !Object.hasOwn(BASE_SUPPLY, key))
    || ![0, 4, 8, 12].includes(next.environment) || ![0, 4, 8, 12].includes(next.practice)
    || !['静修', '普通', '精炼'].includes(next.fuel) || typeof next.partial !== 'boolean'
    || checkCount(next.guidance) > 10) throw Error('供给或经法参数无效')
  for (const n of [next.medicine, next.borrowed, next.mindBonus, next.capacityBonus, next.meridianRank]) {
    checkCount(n)
  }
  if (next.fuel !== g.supply.fuel) g = closeFuel(g)
  const cap = Math.floor(REALMS[g.r].mindCap * (100 + Math.min(60,
    next.capacityBonus + (g.opened.includes('维脉') ? 10 : 0))) / 100)
  return g.mind >= cap
    ? { ...g, supply: next, mind: cap, mindCarry: { ...g.mindCarry, numerator: '0' } }
    : { ...g, supply: next }
}
