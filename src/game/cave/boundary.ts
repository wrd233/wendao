import { grid, type CaveBoard } from './grid'
import { integer } from './work'

// K4 spatial quote only. It never clones a placed building into a second
// inventory. The actual move requires custody, consent and a G05 transaction.
export function relocationQuote(board: CaveBoard, ids: string[], move: boolean) {
  grid(board)
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('缺件或重复迁入')
  const cells = ids.reduce((count, id) => {
    const p = board.pieces.find(q => q.id === id)
    if (!p) throw Error('原地无实物')
    return count + p.width * p.height
  }, 0)
  return { cells, stones: cells * (move ? 20 : 12), branches: move ? cells * 2 : 0, workSeconds: move ? cells * 120 : 0 }
}

export type Boundary = {
  id: string; generation: number; absorbed: string[]
  // Live channels are identities, not permanently multiplied production.
  channels: string[]
}

export function boundaryCapacity(core: Boundary) {
  const limit = 2 + integer(core.generation, '代数', 1, 5)
  if (!core.id || new Set([core.id, ...core.absorbed, ...core.channels]).size !==
    1 + core.absorbed.length + core.channels.length) throw Error('洞天成环或复用')
  if (core.channels.length > limit) throw Error('通道超额')
  return { limit, goodsPerChannelHour: 12, streamsPerChannel: 2 }
}

type Isolation = { independent: boolean; outages: { seconds: number; stored: boolean }[] }
export function nextBoundary(core: Boundary, proof: Boundary | Isolation, specialist = false) {
  boundaryCapacity(core)
  const n = integer(core.generation + 1, '升代', 2, 5)
  const absorbed = [...core.absorbed]
  let channels = [...core.channels]
  if ('generation' in proof) {
    boundaryCapacity(proof)
    if (proof.generation !== n - 1 || !channels.includes(proof.id) ||
        proof.channels.includes(core.id) || proof.absorbed.includes(core.id)) throw Error('必须实嵌同代独立核')
    absorbed.push(proof.id, ...proof.absorbed)
    channels = channels.filter(id => id !== proof.id)
  } else if (!proof.independent || proof.outages.filter(o => o.stored && integer(o.seconds, '供断实证') >= 60).length < 3) {
    throw Error('缺三次独立供断实证')
  }
  const next = { ...core, generation: n, absorbed, channels }
  boundaryCapacity(next)
  // The host checks both the actual ten-cell ring and specialist evidence.
  const price = (base: number) => Math.ceil(base * n * (specialist ? 3 : 4) / 4)
  return { next, stones: price(180), ore: price(8), workSeconds: price(600) }
}

// One stone = 300000 cell-ms at twice speed (12 per hour). Keeping fuel
// in these ticks makes depletion identical before and after a checkpoint.
// Occupant limits are checked before entry. Later personal movement, consent
// revocation and assignment of flows are external interruption boundaries.
export function roomClock(input: {
  rate: '半速' | '原速' | '倍速'; cells: number; elapsedMs: number
  freeStreams: number; fuelTicks: number; consent: boolean; remainingLifeMs: number
}) {
  const { rate, consent } = input
  if (!consent) throw Error('未获入室同意')
  const cells = integer(input.cells, '格数', 1, 36)
  const ms = integer(input.elapsedMs, '时长')
  const fuel = integer(input.fuelTicks, '燃料')
  const streams = integer(input.freeStreams, '可供')
  const life = integer(input.remainingLifeMs, '寿限')
  const requested = rate === '倍速' ? ms : 0
  const fast = streams < cells ? 0 : Math.min(requested, Math.floor(fuel / cells))
  const normal = rate === '半速' ? 0 : ms - fast
  const workHalfMs = integer(rate === '半速' ? ms : fast * 4 + normal * 2, '室内工量')
  const occupantHalfMs = Math.min(workHalfMs, 2 * life)
  return {
    fast, normal, workHalfMs, occupantHalfMs, exited: occupantHalfMs < workHalfMs,
    fuelTicks: fuel - fast * cells, fellBack: fast < requested,
    streamsInUse: fast === 0 ? 0 : cells,
  }
}
