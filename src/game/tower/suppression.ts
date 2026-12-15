import { inspect, type Book } from '../assets'
import { ms, pieces, type Remainder, type Subject } from '../contracts'
import { accumulate, untilWhole, type Quarters } from '../time'
import { consumeLot, receiveLot, TREASURE_OWNER } from './lots'
import { PILL_BATCHES, pillPower } from './supplies'
import type { BattleBuild } from './battle'
import type { TowerDomain } from './floor'
import { canRush, towerFingerprint, type Frontier } from './frontier'
import { routeNature } from './suppression-stock'

export { depositPrizes, inspectStock } from './suppression-stock'

const domains = ['青林', '火狱', '寒潭'] as const
// U1: the fifth-floor scale is a peripheral material, never a bonus
// on top of branches/ore. Local depletion is per area, not per product.
const routes = {
  青林: { 旧鳞: 5, 枝: 5, 青骨: 20 },
  火狱: { 火晶: 35, 矿: 25 },
  寒潭: { 寒髓: 50, 枝: 40 },
} as const
const defaultNames = { 青林: '旧鳞', 火狱: '火晶', 寒潭: '寒髓' } as const
type Product = '旧鳞' | '枝' | '矿' | '青骨' | '火晶' | '寒髓'
const one = pieces(1n)
const period = ms(300_000n)
const hour = ms(3_600_000n)
const capacity = 24
const zero: Remainder = Object.freeze({ unit: 'piece', numerator: '0', denominator: '1' })

export type SuppressionSite = Readonly<{
  name: Product
  openedAt: number | null
  allocation: number
  blocked: string | null
  stock: number
  localUse: number
  progress: number // whole effective seconds displayed, never the source of time
  rounds: number
  delivered: number
  attempted: number
  guard: Remainder // precise local round
  regrowth: Remainder // natural time, unaffected by the personal cap
  work: Remainder // personal shares already earned here, net of completed units
  pending: number // earned whole units awaiting the next 300 s boundary
}>
export type Suppression = Readonly<{
  seconds: number
  split: boolean
  sites: Readonly<Record<TowerDomain, SuppressionSite>>
}>
export type SuppressionAllocation = Readonly<Partial<Record<TowerDomain, number>>>
type Renewal = Readonly<{
  life: number
  fingerprint: string
  throughRound: number
  batches: readonly Subject[]
}>
export type SuppressionProof = Readonly<{
  frontier: Frontier
  build: BattleBuild
  // Explicit authority for paid victories only, never inferred from a victory.
  renewals?: Readonly<Partial<Record<TowerDomain, Renewal>>>
  book?: Book
}>

function blank(domain: TowerDomain): SuppressionSite {
  return { name: defaultNames[domain], openedAt: null, allocation: 0, blocked: '尚未在今世抵达',
    stock: 0, localUse: 0, progress: 0, rounds: 0, delivered: 0, attempted: 0,
    guard: zero, regrowth: zero, work: zero, pending: 0 }
}

export function createSuppression(): Suppression {
  return { seconds: 0, split: false, sites: { 青林: blank('青林'), 火狱: blank('火狱'), 寒潭: blank('寒潭') } }
}

function floorOf(domain: TowerDomain, product: Product): number {
  const table: Partial<Record<Product, number>> = routes[domain]
  if (!table || !Object.hasOwn(table, product)) throw new Error('此地无该产路')
  return table[product]!
}

function supply(domain: TowerDomain, proof: SuppressionProof, site: SuppressionSite) {
  const { frontier, build, book, renewals } = proof
  const floor = floorOf(domain, site.name)
  if (frontier.cleared < floor) return `今世须先过第${floor}层`
  if (canRush(frontier, floor, build)) return []
  const key = towerFingerprint(floor, build)
  const paid = frontier.wins.find(w => w.floor === floor && w.life <= frontier.life && w.life > 0 &&
    w.consumed && w.spentPills.length && w.ticks > 0 && w.fingerprint === key)
  if (!paid || !frontier.met.includes(floor)) return `第${floor}层须以当前构筑再证真胜`
  const permit = renewals?.[domain]
  if (!book || !permit || permit.life !== frontier.life || permit.fingerprint !== key ||
      !Number.isSafeInteger(permit.throughRound) || permit.throughRound <= site.rounds) return '须另许下一轮实耗'
  if (permit.batches.length !== paid.spentPills.length || new Set(permit.batches).size !== permit.batches.length) {
    return '供给须逐项对应胜局实耗'
  }
  const required = new Set(paid.spentPills)
  for (const id of permit.batches) {
    const pill = PILL_BATCHES.find(p => p.subject === id)
    if (!pill || !required.delete(pill.name) ||
      !build.pills?.some(p => p.name === pill.name && p.u === pillPower(pill.grade))) return '供给与胜局药效不同'
    if (domains.some(d => d !== domain && renewals?.[d]?.batches.includes(id))) return '一批丹不能许给两处'
    const current = inspect(book, id, TREASURE_OWNER)
    if (!current.owner || !current.holder || !current.use || !current.dispose ||
      current.lot?.asset.title.kind !== 'sole' || current.lot.placement.kind !== 'stock' ||
      current.lot.material.name !== pill.name || current.lot.material.nature !== pill.grade ||
      current.free?.unit !== 'piece' || current.free.value === '0') return '下一轮供给已断，进度留在原地'
  }
  return permit.batches
}

export function suppressionPermission(domain: TowerDomain, proof: SuppressionProof,
  site: SuppressionSite = blank(domain)): string | null {
  const result = supply(domain, proof, site)
  return typeof result === 'string' ? result : null
}

// The caller authorizes exact subjects for a bounded count of rounds. Reusing
// this proof cannot reset its limit. Every advance checks the *current* G04 book.
export function authorizeSuppression(state: Suppression, book: Book, proof: SuppressionProof,
  domain: TowerDomain, batches: readonly Subject[], rounds: number): SuppressionProof {
  const site = state.sites[domain]
  if (!Number.isSafeInteger(rounds) || rounds < 1 || !Number.isSafeInteger(site.rounds + rounds)) {
    throw new RangeError('授权轮数须为安全正整数')
  }
  const grant: Renewal = { life: proof.frontier.life, throughRound: site.rounds + rounds, batches: [...batches],
    fingerprint: towerFingerprint(floorOf(domain, site.name), proof.build) }
  const next = { ...proof, book, renewals: { ...proof.renewals, [domain]: grant } }
  const check = supply(domain, next, site)
  if (typeof check === 'string') throw new Error(check)
  if (!check.length) throw new Error('无耗同态胜，不得另扣供给')
  return next
}

function validateSplit(data: SuppressionAllocation, split: boolean) {
  const values = Object.values(data)
  if (Object.keys(data).some(k => !Object.hasOwn(routes, k)) ||
      values.some(n => !Number.isSafeInteger(n) || n < 0) || values.reduce((a, b) => a + b, 0) > 12) {
    throw new RangeError('各地只许整数份，常驻每小时共十二份')
  }
  if (values.filter(n => n > 0).length > (split ? 2 : 1)) {
    throw new Error(split ? '同一支队至多两地' : '须在两个不同域各实守一轮')
  }
}

function canSplit(sites: Suppression['sites']) {
  return domains.filter(d => sites[d].rounds > 0).length >= 2
}

export function refreshSuppression(state: Suppression, proof: SuppressionProof): Suppression {
  const sites = { ...state.sites }
  const split = canSplit(sites)
  validateSplit({ 青林: sites.青林.allocation, 火狱: sites.火狱.allocation, 寒潭: sites.寒潭.allocation }, split)
  for (const d of domains) {
    const site = sites[d]
    const blocked = suppressionPermission(d, proof, site)
    // The place starts regenerating as soon as *any* local route can be
    // held. That does not make the selected core product legal any sooner.
    const opened = !blocked || site.openedAt === null && (Object.keys(routes[d]) as Product[])
      .some(name => name !== site.name && !suppressionPermission(d, proof, { ...site, name }))
    sites[d] = { ...site, blocked, openedAt: site.openedAt ?? (opened ? state.seconds : null) }
  }
  return { ...state, split, sites }
}

export function assignSuppression(state: Suppression, allocation: SuppressionAllocation,
  proof: SuppressionProof): Suppression {
  const fresh = refreshSuppression(state, proof)
  validateSplit(allocation, fresh.split)
  const sites = { ...fresh.sites }
  for (const d of domains) {
    const amount = allocation[d] ?? 0
    if (amount && sites[d].blocked) throw new Error(sites[d].blocked!)
    sites[d] = { ...sites[d], allocation: amount }
  }
  return { ...fresh, sites }
}

export function selectSuppressionProduct(state: Suppression, domain: TowerDomain, name: Product,
  proof: SuppressionProof): Suppression {
  const current = state.sites[domain]
  if (current.guard.numerator !== '0') throw new Error('请先守完本轮再更换出产')
  const selected = { ...current, name }
  const reason = suppressionPermission(domain, proof, selected)
  if (reason) throw new Error(reason)
  return refreshSuppression({ ...state, sites: { ...state.sites, [domain]: selected } }, proof)
}

// Local industry can consume a stock before our next guard round. Its input
// is never treated as a player receipt, and a depleted round creates no IOU.
export function useLocalStock(state: Suppression, domain: TowerDomain, units: number): Suppression {
  const site = state.sites[domain]
  if (!Number.isSafeInteger(units) || units < 1 || units > site.stock) throw new RangeError('不可透支地方存量')
  const after = { ...site, stock: site.stock - units, localUse: site.localUse + units }
  return { ...state, sites: { ...state.sites, [domain]: after } }
}

// The caller splits spans when access, gear, G03 rate or supplies change.
// Default 4/4: seconds are fully effective. Local ecology keeps its wall rate.
// Jump directly to each next observable guard boundary, never count frames.
export function advanceSuppression(state: Suppression, initial: Book, seconds: number,
  proof: SuppressionProof, rate: Quarters = 4): { state: Suppression; book: Book } {
  if (!Number.isSafeInteger(seconds) || seconds < 0 || !Number.isSafeInteger((state.seconds + seconds) * 1000) ||
      ![0, 1, 2, 4].includes(rate)) throw new RangeError('须传入有效秒数和 G03 采力档位')
  let book = initial
  const sites = { ...refreshSuppression(state, { ...proof, book }).sites }
  let remaining = BigInt(seconds) * 1000n
  while (remaining > 0n) {
    let step = remaining
    for (const d of domains) {
      const site = sites[d]
      if (!site.allocation || site.blocked || !rate) continue
      const until = untilWhole(site.guard, one, period, rate)!
      if (BigInt(until.value) < step) step = BigInt(until.value)
    }
    const delta = ms(step)
    for (const d of domains) {
      const site = sites[d]
      if (site.openedAt === null) continue
      const natural = accumulate(site.regrowth, delta, one, period)
      const stock = Math.min(capacity, site.stock + Number(natural.whole.value))
      const grown = { ...site, stock, regrowth: stock === capacity ? zero : natural.remainder }
      sites[d] = grown
      if (!site.allocation || site.blocked || !rate) continue
      const clock = accumulate(site.guard, delta, one, period, rate)
      const labor = accumulate(site.work, delta, pieces(BigInt(site.allocation)), hour, rate)
      const guard = clock.remainder
      const earned = site.pending + Number(labor.whole.value)
      const progress = Number(BigInt(guard.numerator) * 300n / BigInt(guard.denominator))
      const accrued = { ...grown, guard, progress, work: labor.remainder, pending: earned }
      sites[d] = accrued
      if (clock.whole.value === '0') continue

      const rounds = site.rounds + 1
      const debit = supply(d, { ...proof, book }, site)
      if (typeof debit === 'string') throw new Error(debit)
      for (const id of debit) book = consumeLot(book, id, 1, `${d} · 第${rounds}轮续守实耗`)
      const collected = Math.min(stock, earned)
      if (collected) {
        book = receiveLot(book, `batch:G12-镇妖-${d}-${rounds}`, site.name, routeNature, collected,
          '行囊', `${d} · 第${rounds}轮 · ${site.name}`)
      }
      const done = { ...accrued, stock: stock - collected, rounds, pending: 0,
        delivered: site.delivered + collected, attempted: site.attempted + earned }
      sites[d] = { ...done, blocked: suppressionPermission(d, { ...proof, book }, done) }
    }
    remaining -= step
  }
  return { state: { seconds: state.seconds + seconds, split: canSplit(sites), sites }, book }
}
