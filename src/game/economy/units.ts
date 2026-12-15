// M2–M3: locally quoted whole stones, pieces, weight units and seconds only.
// Never round a fractional input or silently cross the safe integer boundary.
export function whole(n: number, name = 'quantity', minimum = 0) {
  if (!Number.isSafeInteger(n) || n < minimum) throw RangeError(name + ': invalid whole amount')
  return n
}

export function identity(id: string) {
  if (typeof id !== 'string' || !id.trim()) throw RangeError('missing identity')
  return id
}

export function ordered(a: string, b: string) {
  return a === b ? 0 : a < b ? -1 : 1
}

export function unique(ids: readonly string[]) {
  if (new Set(ids.map(identity)).size !== ids.length) throw RangeError('duplicate identity')
}
