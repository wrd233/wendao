import type { Remainder } from '../contracts'
import { idle, integer, work } from './work'

export const cropWork = {
  青草: 300, 毒藤: 600, 赤参: 600, 蝎草: 600, 霜铃: 600,
  星辰莲: 1200, 凝露兰: 1200, 雷芝: 1200, 灵稻: 1200, 毒莲: 2400, 紫芝: 2400,
}
export type Species = keyof typeof cropWork
export type Exposure = {
  from: number; to: number; cold: boolean; shade: boolean; speed: number; spell: boolean
}
export type Plot = {
  species: Species; carry: Remainder; ripe: boolean; ageMs: number
  coldReserveMs: number; interrupted: boolean; history: Exposure[]
}

export function plant(species: Species, coldReserveMs = 0): Plot {
  if (!Object.hasOwn(cropWork, species)) throw Error('未知根种')
  return {
    species, carry: idle, ripe: false, ageMs: 0, coldReserveMs: integer(coldReserveMs, '寒泉实储'),
    interrupted: false, history: [],
  }
}

type Habitat = { cold: boolean; shade: boolean; speed?: number }
function segment(plot: Plot, duration: number, habitat: Habitat, spell: boolean): Plot {
  if (!duration || plot.ripe) return plot
  const { cold, shade } = habitat
  const speed = spell ? 1000 : integer(habitat.speed ?? 1000, '工速', 500, 2500)
  const clock = work(plot.carry, cropWork[plot.species] * 1000, speed)
  const elapsed = Math.min(duration, clock.next())
  const { whole, remainder } = clock.elapse(elapsed)
  const ripe = whole.value === '1'
  // [0, 70%] does not require cold. Any positive work beyond that
  // boundary does, including the very last millisecond of maturation.
  const late = ripe || BigInt(remainder.numerator) * 10n > 7n * BigInt(remainder.denominator)
  const interrupted = plot.interrupted || (late && !(cold && shade))
  const ageMs = integer(plot.ageMs + (spell ? 0 : elapsed), '株龄')
  const last = plot.history.at(-1)
  const merge = !spell && last && !last.spell && last.cold === cold && last.shade === shade && last.speed === speed
  const before = merge ? plot.history.slice(0, -1) : plot.history
  const from = merge ? last.from : plot.ageMs
  return {
    ...plot, ageMs, carry: remainder, ripe, interrupted,
    history: [...before, { from, to: ageMs, cold, shade, speed, spell }],
  }
}

// Stops at one maturity boundary. A scheduler may harvest and run again;
// it must not retroactively give a whole season the end-of-frame climate.
export function grow(plot: Plot, durationMs: number, habitat: Habitat): Plot {
  integer(durationMs, '种植毫秒')
  if (habitat.cold || !plot.coldReserveMs) return segment(plot, durationMs, habitat, false)
  const covered = Math.min(durationMs, plot.coldReserveMs)
  const next = segment(plot, covered, { ...habitat, cold: true }, false)
  const consumed = next.ageMs - plot.ageMs
  return segment({ ...next, coldReserveMs: plot.coldReserveMs - consumed }, durationMs - covered, habitat, false)
}

export function irrigate(plot: Plot, focus: number, habitat: Habitat) {
  integer(focus, '神识')
  if (plot.ripe) return { plot, focus }
  if (focus < 20) throw Error('神识不足')
  const next = segment(plot, 30_000, { ...habitat, cold: habitat.cold || plot.coldReserveMs > 0 }, true)
  return { plot: next, focus: focus - 20 }
}

export function harvest(plot: Plot, mode: '自收' | '留母' | '全收' = '自收') {
  if (!plot.ripe) throw Error('灵植未熟')
  const crop = plot.species === '霜铃' && !plot.interrupted ? '青背' : plot.species
  const next = mode === '自收' ? { ...plant(plot.species, plot.coldReserveMs), carry: plot.carry } : null
  return { crop: mode === '留母' ? null : crop, seeds: mode === '留母' ? 2 : 0, plot: next }
}

export type Garden = {
  field: Plot | null; pot: Plot | null; freeShell: boolean; branches: number
  seeds: Partial<Record<Species, number>>
}

export function moveToPot(garden: Garden, replant?: Species): Garden {
  if (garden.pot || !garden.field) throw Error('移盆须有植株与空盆')
  if (!garden.freeShell && !integer(garden.branches, '枝壳')) throw Error('缺一枝壳')
  const seeds = { ...garden.seeds }
  if (replant) {
    const available = integer(seeds[replant] ?? 0, '余种')
    if (!available) throw Error('续田缺种')
    seeds[replant] = available - 1
  }
  return {
    pot: garden.field, field: replant ? plant(replant) : null,
    branches: garden.branches - Number(!garden.freeShell), freeShell: false, seeds,
  }
}
