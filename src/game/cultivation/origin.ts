import type { EventId, ItemId } from '../contracts'
import type { Quarters } from '../time'
import { checkCount, type Growth } from './parameters'
import { consumeCare, holdBroken } from './supplies'

const yearMs = 12n * 30n * 120_000n
const period = 2 * 3_600_000 * 4  // 1/4 ms work ticks
const life = [90, 90, 150, 150, 300, 600, 1200, 1200, 2400, 4800, 9600, null] as const

export type Origin = Readonly<{
  debt: number; work: number; bornAt: number; startingAge: number; extension: number; yearsSpent: number
  careRemaining: number; wounds: readonly { channel: string; remaining: number; medicated: boolean }[]
  events: readonly EventId[]
}>

export type LifeExtension = Readonly<{
  medicine?: readonly number[]; practice?: readonly number[]; body?: readonly number[]
}>

// Verified circumstances from the owning event, not names typed by a player.
export type OriginRisk = Readonly<{ event: EventId } & (
  | { kind: '护物'; item: ItemId; signed: boolean; expected: '毁' | '损' }
  | { kind: '借命'; occasion: '危急救援' | '自选极题' | '公共关' | '九劫' }
  | { kind: '借脉'; channel: string; understood: boolean; optional: boolean; blocked: boolean }
)>

export function newOrigin(bornAt: number, previous?: Origin, startingAge = 18): Origin {
  const debt = checkCount(previous?.debt ?? 0)
  const work = checkCount(previous?.work ?? 0)
  if (debt > 120 || work >= period || (!debt && work)) throw Error('本源账无效')
  return { bornAt, debt, work, startingAge: checkCount(startingAge), extension: 0,
    yearsSpent: 0, careRemaining: 0, events: [], wounds: [] }
}

export function originView(g: Growth, extensions: LifeExtension = {}) {
  const { bornAt, startingAge, extension, yearsSpent, debt, work } = g.origin
  const age = startingAge + Number(BigInt(checkCount(g.elapsedMs - bornAt)) / yearMs)
  const base = life[g.r]
  const bonus = (group: readonly number[] = []) =>
    group.reduce((best, n) => Math.min((base ?? 0) / 5, Math.max(best, checkCount(n))), 0)
  const limit = base === null ? null : base - yearsSpent + bonus(extensions.medicine)
    + bonus(extensions.practice) + bonus(extensions.body)
  return {
    age, limit, available: Math.max(0, 100 + extension - debt), nextBody: Math.max(0, 100 - debt),
    recoveryQuarters: debt * period - work, pastLimit: limit !== null && age >= limit,
  }
}

export function setBodyExtension(g: Growth, extension: number): Growth {
  if (checkCount(extension) > 20) throw Error('体法扩源上限二十')
  return { ...g, origin: { ...g.origin, extension } }
}

export function quoteOrigin(g: Growth, risk: OriginRisk, extra: LifeExtension = {}) {
  const { available, age, limit, pastLimit } = originView(g, extra)
  if (!/^event:\S+$/u.test(risk.event) || g.origin.events.includes(risk.event)) throw Error('本次知险已结或无依据')
  let cost: number
  let years = 0
  switch (risk.kind) {
    case '护物':
      if (!risk.signed || risk.expected !== '毁') throw Error('非已签险局中将毁的原物')
      holdBroken(g, risk.item, risk.event) // verify actual unencumbered item, without committing
      cost = 30
      break
    case '借命':
      if (!['危急救援', '自选极题'].includes(risk.occasion)) throw Error('不可借命代过必经之关')
      cost = pastLimit ? 50 : 40
      years = pastLimit ? 0 : 10
      if (limit !== null && !pastLimit && (limit - age < years ||
        (limit - age === years && BigInt(g.elapsedMs - g.origin.bornAt) % yearMs))) throw Error('余寿不足十年')
      break
    case '借脉':
      if (!risk.channel.trim() || !risk.understood || !risk.optional || !risk.blocked
        || g.origin.wounds.some(w => w.channel === risk.channel)) throw Error('此路不准额外借脉')
      cost = 20
      break
    default: throw Error('未知险局')
  }
  return { cost, years, affordable: available >= cost, remaining: available - cost }
}

export function spendOrigin(g: Growth, risk: OriginRisk, extra: LifeExtension = {}): Growth {
  const { cost, years, affordable } = quoteOrigin(g, risk, extra)
  if (!affordable) throw Error('本源不足')
  const { origin } = g
  const wounds = risk.kind === '借脉'
    ? [...origin.wounds, { channel: risk.channel, remaining: 2 * period, medicated: false }] : origin.wounds
  const physical = risk.kind === '护物' ? holdBroken(g, risk.item, risk.event) : g
  return { ...physical, origin: { ...origin, debt: origin.debt + cost, yearsSpent: origin.yearsSpent + years,
    events: [...origin.events, risk.event], wounds } }
}

export function startOriginCare(g: Growth): Growth {
  if (!g.origin.debt || g.origin.careRemaining) throw Error('未亏损或本段已许调养')
  return { ...consumeCare(g, '调养供给'), origin: { ...g.origin, careRemaining: period } }
}

export function easeWound(g: Growth, channel: string): Growth {
  const wound = g.origin.wounds.find(w => w.channel === channel)
  if (!wound || wound.medicated) throw Error('此伤未在或已用一份调养丹')
  const wounds = g.origin.wounds.flatMap(w => {
    if (w !== wound) return [w]
    return w.remaining <= period ? [] : [{ ...w, remaining: w.remaining - period, medicated: true }]
  })
  return { ...consumeCare(g, '调养丹'), origin: { ...g.origin, wounds } }
}

// Only actual ordinary personal work restores origin; E2's additional multiplier
// never enters this balance. No banking healing while debt-free.
export function recoverOrigin(origin: Origin, durationMs: number, speed: Quarters): Origin {
  if (!origin.debt && !origin.wounds.length) return origin
  const elapsed = durationMs * speed
  const earned = origin.work + elapsed
  const care = origin.careRemaining > 0 && elapsed >= origin.careRemaining ? 1 : 0
  const debt = Math.max(0, origin.debt - Math.floor(earned / period) - care)
  const careRemaining = debt ? Math.max(0, origin.careRemaining - elapsed) : 0
  const wounds = origin.wounds.flatMap(w => w.remaining > elapsed
    ? [{ ...w, remaining: w.remaining - elapsed }] : [])
  return { ...origin, debt, careRemaining, work: debt ? earned % period : 0, wounds }
}
