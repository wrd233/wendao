import { draw, ms, rightsOf, sequence, version, type Cursor } from '../contracts'
import { advance, begin } from '../time'
import { receive } from './ascensionBook'
import type { Ascension } from './ascension'
import { talentEffects } from './abyss'

// Static acquisition thresholds only; no runtime dependency on the classic catalogue.
const treasures = [
  [65, '开天太初剑'], [75, '周天星宿盘'], [90, '开霄雷鼓'],
  [105, '无垢净瓶'], [116, '太虚万化壶'], [131, '归墟霞绫'],
] as const
const hour = 3_600_000
const lineage = 'batch:G15-仙藏'
const purpose = '实守寻宝'
export type Watch = Readonly<{
  throughMs: number; deepMs: number; daoMicros: number; cursor: Cursor
}>

export function newWatch(seed: string): Watch {
  return { throughMs: 0, deepMs: 0, daoMicros: 0, cursor: {
    rules: 'rule:G15-实守', carries: [], completed: null,
    random: { seed, streams: [{ lineage, purpose, triggered: draw(0n) }] },
  } }
}

function eligible(s: Ascension) {
  // Ownership, not having seen a prototype, excludes it from the next draw.
  const own = new Set(s.book.history.flatMap(m => m.legs.flatMap(l =>
    l.after && l.after.material.nature === '上界真器' &&
    rightsOf(s.book.world.assets, l.subject, s.actor).owner ? [l.after.material.name] : [])))
  return treasures.filter(([threshold, name]) => threshold <= 100 + s.floor && !own.has(name))
}

/** Trusted cumulative effective guard time supplied by the time domain,
 * never a wall clock, an editable amount in the demo or time spent on menus.
 * Process all complete hours and retain exact fractional divination and
 * post-75 material credit. Empty pools consume no G03 random trigger. */
export function settleAbyssWatch(s: Ascension, throughMs: number): Ascension {
  if (s.plane !== '上界' || !s.read || !s.floor || s.pending.length) throw Error('尚未在深渊实守')
  const old = s.watch
  if (!Number.isSafeInteger(throughMs) || throughMs < old.throughMs) throw Error('实守时长不得回拨')
  if (old.throughMs === throughMs) return s
  const dt = throughMs - old.throughMs
  const deepMs = old.deepMs + (s.floor > 75 && s.rank === 5 ? dt : 0)
  const extra = Math.floor(deepMs / (6 * hour)) - Math.floor(old.deepMs / (6 * hour))
  const micro = BigInt(old.daoMicros) + 2n * BigInt(dt) * BigInt(s.talents.推演) // 7.2/h = 2 micro/ms
  const dao = Number(BigInt(s.dao) + micro / 1000000n)
  if (!Number.isSafeInteger(dao)) throw Error('道韵越界')
  let { book } = s
  let cursor = old.cursor
  const pool = eligible(s)
  const chance = talentEffects(s.talents, 11).treasurePercent
  const end = Math.floor(throughMs / hour)
  for (let h = Math.floor(old.throughMs / hour) + 1; h <= end && pool.length; h++) {
    const at = ms(BigInt(h) * BigInt(hour))
    const seen = version(BigInt(h - 1))
    const world = s.book.world.world
    const draft = begin({
      anchor: { schema: 1, world, version: seen, receipts: [], assets: [], cursor: { ...cursor, completed: null } },
      command: { actor: s.actor, world, operation: `op:仙藏-${h}`, seen,
        input: { subject: lineage, at, action: purpose, quantity: null },
        authority: { kind: 'natural', basis: '已结一小时实守' } },
      events: [{ at, stage: 1, sequence: sequence(0n), event: `event:仙藏-${h}`, action: purpose }],
      state: false,
    })
    const roll = advance(draft, at, {
      react(_view, _event, trigger) {
        const won = trigger(lineage, purpose) * 100n < BigInt(chance) * (1n << 64n)
        return { state: won, detail: { kind: 'control', subject: lineage, where: '深渊',
          condition: '旧号' + (100 + s.floor), effect: won ? pool[0][1] : '未得', cost: '实守', knownBy: [s.actor] } }
      },
    })
    if (roll.kind !== 'ready') throw Error('实守尚未结清')
    cursor = roll.draft.cursor
    if (roll.draft.state) {
      const [, name] = pool.shift()!
      book = receive(book, s.actor, `item:仙藏-${h}`, 1,
        { name, nature: '上界真器', unit: 'piece' }, '实守-' + h)
    }
  }
  return { ...s, book, materials: s.materials + extra, dao,
    watch: { throughMs, deepMs, daoMicros: Number(micro % 1000000n), cursor } }
}
