import { type Cursor, type Fact, type Millis, type Proposal } from '../contracts'
import { positionOf, type Scheduled } from './agenda'
import { accrue, applyParticipation, nextThreshold, workRate } from './attention'
import { checkedMillis } from './clock'
import { inspect, proposalFor, type Draft, type View } from './draft'
import type { Quarters } from './exact'
import { eventRandom, type Trigger } from './random'

export interface Delta<S> {
  readonly state: S
  readonly carries?: Cursor['carries']
}

export interface Reaction<S> extends Delta<S> {
  readonly detail: Pick<Fact, 'kind' | 'subject' | 'where' | 'condition' | 'effect' | 'cost' | 'knownBy'>
  readonly schedule?: readonly Scheduled[]
}

export interface Domain<S> {
  /** Predict the next earlier discontinuity: depletion, completion or changed conditions. */
  boundary?(view: View<S>): Scheduled | null
  /** Pure [through, to) integrator. Personal rates are NOT for existing commitments. */
  elapse?(view: View<S>, to: Millis, personalRate: Quarters): Delta<S>
  react(view: View<S>, event: Scheduled, trigger: Trigger): Reaction<S>
}

export type Checkpoint<S> = { readonly target: Millis; readonly draft: Draft<S> }
export type Advance<S> = { readonly jumps: number; readonly next: Millis | null } & (
  | { readonly kind: 'paused'; readonly stop: 'budget'; readonly checkpoint: Checkpoint<S> }
  | { readonly kind: 'ready'; readonly stop: 'target'; readonly draft: Draft<S>; readonly proposal: Proposal | null }
)

function earliest(...times: (Millis | null | undefined)[]) {
  let first: Millis | null = null
  for (const time of times) if (time && (!first || checkedMillis(time) < checkedMillis(first))) first = time
  return first
}

export function advance<S>(input: Draft<S>, target: Millis, domain: Domain<S>, budget = 10_000): Advance<S> {
  if (!Number.isSafeInteger(budget) || budget < 1) throw Error('expected a positive jump budget')
  if (checkedMillis(target) < checkedMillis(input.through)) throw Error('cannot reverse time')
  const { past, agenda } = inspect(input)
  const facts = [...input.facts]
  const passiveEventIds = [...(input.passiveEventIds ?? [])]
  let view: View<S> = {
    state: input.state, through: input.through, cursor: input.cursor, attention: input.attention,
  }
  let jumps = 0

  function settle(event: Scheduled) {
    const { participation, cause } = event
    if (cause && !past.has(cause)) throw Error('unknown prior cause: ' + cause)
    if (participation) {
      const attention = applyParticipation(view.attention, view.through, participation)
      if (participation.kind === 'passive') {
        passiveEventIds.push(event.event)
        return // host observation, no business fact or draw
      }
      view = { ...view, attention }
    }
    const { cursor } = view
    const random = eventRandom(cursor.random)
    const { detail, state, carries = cursor.carries, schedule } = domain.react(view, event, random.trigger)
    const point = positionOf(event)
    const fact: Fact = {
      ...detail, ...point, cause: cause ?? null, rules: cursor.rules, source: input.command.operation,
      actor: input.command.actor, action: event.action,
    }
    facts.push(fact)
    past.set(event.event, fact)
    view = { ...view, state, cursor: { ...cursor, completed: point, carries, random: random.snapshot() } }
    for (const item of schedule ?? []) agenda.follow(event, item)
  }

  // Bound a jump by the first observable interaction or rate change, not a
  // frame count. A time point, including its finite cascade, is indivisible.
  for (;;) {
    const { through, attention, cursor } = view
    const predicted = domain.boundary?.(view)
    if (predicted && (predicted.stage > 2 || predicted.participation
      || checkedMillis(predicted.at) <= checkedMillis(through))) throw Error('invalid domain boundary')
    const next = earliest(agenda.first()?.at, predicted?.at, nextThreshold(attention, through))
    if (through.value === target.value || jumps === budget) {
      const draft = { ...input, ...view, facts, passiveEventIds, pending: agenda.remaining() }
      inspect(draft)
      return through.value === target.value
        ? { kind: 'ready', stop: 'target', draft, proposal: proposalFor(draft), next, jumps }
        : { kind: 'paused', stop: 'budget', checkpoint: { target, draft }, next, jumps }
    }
    const to = next && checkedMillis(next) < checkedMillis(target) ? next : target
    if (predicted && predicted.at.value === to.value) agenda.add(predicted)
    const delta = domain.elapse?.(view, to, workRate(attention, through))
    view = {
      through: to, attention: accrue(attention, through, to),
      state: delta ? delta.state : view.state,
      cursor: { ...cursor, carries: delta?.carries ?? cursor.carries },
    }
    while (agenda.first()?.at.value === to.value) {
      const event = agenda.take()
      if (event) settle(event)
    }
    jumps++
  }
}

export function resume<S>({ draft, target }: Checkpoint<S>, domain: Domain<S>, budget?: number): Advance<S> {
  return advance(draft, target, domain, budget)
}
