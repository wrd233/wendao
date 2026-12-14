import { list, nullable, oneOf, shape, text, unique, type Reader } from './read'
import {
  batchId, decimal, eventId, measure, operationId, personId, remainder, ruleVersion, subject,
} from './values'

const positionFields = {
  at: measure('ms'),
  stage: oneOf(0, 1, 2, 3, 4, 5, 6),
  sequence: measure('sequence'),
  event: eventId,
}
const position = shape(positionFields)
export type Position = ReturnType<typeof position>
export type Stage = Position['stage']

function compareUnsigned(left: string, right: string) {
  if (left.length !== right.length) return left.length < right.length ? -1 : 1
  return left === right ? 0 : left < right ? -1 : 1
}

// Sequence is assigned upstream, not derived from event spelling, array index, or locale.
export function comparePosition(left: Position, right: Position): number {
  return compareUnsigned(left.at.value, right.at.value)
    || left.stage - right.stage
    || compareUnsigned(left.sequence.value, right.sequence.value)
}

export const fact = shape({
  ...positionFields,
  source: operationId,
  kind: oneOf('knowledge', 'asset', 'control', 'checkpoint'),
  cause: nullable(eventId),
  rules: ruleVersion,
  subject,
  actor: personId,
  where: text,
  action: text,
  condition: text,
  effect: text,
  cost: text,
  knownBy: list(personId),
})
export type Fact = ReturnType<typeof fact>

const parseCursor = shape({
  completed: nullable(position),
  rules: ruleVersion,
  random: shape({
    seed: decimal,
    streams: list(shape({ lineage: subject, purpose: text, triggered: measure('draw') }), 1),
  }),
  carries: list(shape({ batch: batchId, remainder })),
})
export type Cursor = ReturnType<typeof parseCursor>

export const cursor: Reader<Cursor> = (raw, path) => {
  const value = parseCursor(raw, path)
  const streams = new Set<string>()
  value.random.streams.forEach(({ lineage, purpose }, i) => {
    unique(streams, JSON.stringify([lineage, purpose]), `${path}.random.streams[${i}]`)
  })
  const batches = new Set<string>()
  value.carries.forEach(({ batch }, i) => unique(batches, batch, `${path}.carries[${i}].batch`))
  return value
}
