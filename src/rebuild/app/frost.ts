import { FrostBattle, simulateFrost, type FrostReport, type SwordStyle } from '../../game/combat'
import { ms, pieces, readCommand, sequence, type Command, type Fact, type OperationId } from '../../game/contracts'
import { shen, sword } from '../../game/relationships'
import type { Snapshot } from '../runtime'
import { ensure, equal } from '../storage'

export type Mark = { style: SwordStyle; step: number }
export type Trial = { mark: Mark; win: OperationId | null }
export const bookmark = 'item:r2-frost-bookmark'
const original = simulateFrost()
const late = simulateFrost({ style: '迟归' })
export const firstTrial: Trial = { mark: { style: original.options.style, step: original.events.length }, win: null }

export function reports({ mark, win }: Trial) {
  return { mark: { ...mark }, reports: { original, late: win ? late : null } }
}

// All fractional readings are decimal text. A tick and an event count are
// both required: hits can share a tick. Only the first win has a source.
function record(run: FrostReport, source: OperationId | null) {
  const decimal = (n: number | null) => n === null ? null : String(n)
  return {
    source, style: run.options.style, options: { ...run.options }, tick: run.tick, outcome: run.outcome,
    foeHp: String(run.foeHp), selfHp: String(run.selfHp),
    events: run.events.map(e => ({
      tick: e.tick, move: e.move, contact: e.contact, amount: String(e.amount), foeHp: String(e.foeHp),
      selfHp: String(e.selfHp), ward: String(e.ward), poise: String(e.poise), weakUntil: decimal(e.weakUntil),
    })),
  }
}

export function archive({ mark, win }: Trial) {
  return { mark, reports: { original: record(original, null), late: win ? record(late, win) : null } }
}

export function validMark(style: string, step: number): style is SwordStyle {
  return (style === '照水' || style === '迟归') && Number.isSafeInteger(step) && step >= 0 &&
    !Object.is(step, -0) && step <= (style === '照水' ? original : late).events.length
}

export function frostOrder(s: Snapshot, { style, step }: Mark, operation: OperationId) {
  ensure(validMark(style, step), 'r2:invalid-step')
  return readCommand({
    world: s.world.world, seen: s.world.version, operation, actor: shen,
    authority: { kind: 'direct', basis: '本人查阅旧战试影' },
    input: { action: style, subject: bookmark, at: s.world.cursor.completed?.at ?? ms(0n), quantity: pieces(BigInt(step)) },
  })
}

export function readMark(s: Snapshot, c: Command): Mark | null {
  const style = c.input.action
  const step = Number(c.input.quantity?.value)
  return validMark(style, step) && equal(c, frostOrder(s, { style, step }, c.operation)) ? { style, step } : null
}

export function play(s: Snapshot, c: Command, prior: Trial) {
  const mark = readMark(s, c)
  ensure(mark, 'r2:invalid-mark')
  const state = new FrostBattle({ style: mark.style }).stepHit(mark.step)
  ensure(state.events.length === mark.step && !state.rewards.length, 'r2:invalid-trial')
  const win = prior.win ?? (state.outcome === '胜' ? c.operation : null)
  const fact: Fact = {
    at: c.input.at, stage: 6, sequence: sequence(0n), event: `event:r2:${c.operation}`,
    kind: 'checkpoint', source: c.operation, rules: 'rule:r2-frost-1', actor: shen, subject: bookmark,
    cause: s.world.assets.find(a => a.subject === sword)?.custody ?? null, where: '寒潭旧战', knownBy: [shen],
    action: '记下试影', condition: mark.style, effect: `第${mark.step}击 · ${state.outcome} · 不发真赏`, cost: '无',
  }
  return { next: { mark, win }, fact }
}
