import { propose, reconcile, type Book, type Movement, type Request } from '../../game/assets'
import { comparePosition, ms, sequence, type Millis, type Position } from '../../game/contracts'
import { ensure, equal } from '../storage'

// G08's encounter offsets are not elapsed time on the farm. At a shared
// millisecond append in document order, never reorder a previous commitment.
export function appendAt(point: Position, at: Millis, previous: Position | null): Position {
  const { stage, sequence: serial, event } = point
  const next = { at, stage, sequence: serial, event }
  if (!previous || comparePosition(previous, next) < 0) return next
  ensure(previous.at.value === at.value, 'r2:clock-regression')
  return { at, stage: previous.stage, sequence: sequence(BigInt(previous.sequence.value) + 1n), event }
}

// Every G04 submovement is re-proposed against the SAME book, not spliced
// balances. This expansion has one version per movement, not per G05 parent.
// Only the root publishes assets. Split children keep their own event IDs.
export function enter(book: Book, moves: readonly Movement[], when?: Millis) {
  let current = book
  for (const { request, verdict, legs } of moves) {
    const { world } = current
    const position = appendAt(request.position, when ?? request.position.at, world.cursor.completed)
    const child = (p: Position) => appendAt({ ...p, stage: position.stage }, position.at, position)
    let action = request.action
    if (action.kind === 'finish') {
      const { product } = action
      action = { ...action, product: { ...product, position: child(product.position) } }
    } else if ('split' in action && action.split) {
      const { split } = action
      action = { ...action, split: { ...split, position: child(split.position) } }
    }
    const combined: Request = { ...request, seen: world.version, rules: world.cursor.rules, position, action }
    const result = propose(current, combined, verdict)
    ensure(result.kind === 'proposed', 'r2:invalid-movement:' + request.operation)
    ensure(equal(result.movement.legs, legs), 'r2:wrong-legs:' + request.operation)
    current = result.preview
  }
  ensure(reconcile(current).ok, 'r2:unbalanced')
  return current
}

export function openLedger(gift: Book, empty: Book['world']) {
  return enter({ world: empty, history: [] }, gift.history, ms(0n))
}
