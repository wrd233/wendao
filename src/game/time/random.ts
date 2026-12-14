import { draw, type Cursor, type Subject } from '../contracts'

export type Trigger = (lineage: Subject, purpose: string) => bigint

// The input is a structural key, not a stream index. Fold UTF-16 code units
// into 64 bits, then mix. Version this non-cryptographic sequence with rules.
function sample(key: string) {
  const word = (n: bigint) => BigInt.asUintN(64, n)
  let x = 14695981039346656037n
  for (let i = 0; i < key.length; i++) x = word((x ^ BigInt(key.charCodeAt(i))) * 1099511628211n)
  x = word((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n)
  x = word((x ^ (x >> 27n)) * 0x94d049bb133111ebn)
  return x ^ (x >> 31n)
}

// Only supplied to the event handler, never to prediction or interval math.
// Discarding the entire pending result also discards all local draws.
export function eventRandom(input: Cursor['random']) {
  const streams = input.streams.slice()
  const trigger: Trigger = (lineage, purpose) => {
    const index = streams.findIndex(s => s.lineage === lineage && s.purpose === purpose)
    if (index < 0) throw Error('undeclared random stream')
    const previous = streams[index]
    const count = BigInt(previous.triggered.value) + 1n
    streams[index] = { ...previous, triggered: draw(count) }
    return sample(JSON.stringify([input.seed, lineage, purpose, String(count)]))
  }
  return { trigger, snapshot: () => ({ seed: input.seed, streams: streams.slice() }) }
}
