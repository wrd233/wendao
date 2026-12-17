import { describe, expect, it } from 'vitest'
import type { Point } from '../../engine/caveDao/defenseTypes.ts'
import { MONSTERS, TALENTS, TOWERS } from './defenseData.ts'
import { VALLEYS } from './valleys.ts'

const inBounds = ({ x, y }: Point) => x >= 0 && x <= 1000 && y >= 0 && y <= 750
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const distanceToSegment = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
  return distance(p, { x: a.x + dx * t, y: a.y + dy * t })
}

describe('五谷图志', () => {
  it.each(VALLEYS)('$name：每座空台可辨可靠、邻接无重叠，所有道路完整', v => {
    expect(v.pads).toHaveLength([10, 11, 12, 12, 14][v.id - 1])
    expect(v.paths).toHaveLength([1, 2, 2, 3, 4][v.id - 1])
    expect(v.pads.every(inBounds)).toBe(true)
    expect(new Set(v.paths.map(road => JSON.stringify(road.at(-1)))).size).toBe(v.id === 5 ? 2 : 1)
    for (const path of v.paths) {
      expect(path.every(inBounds)).toBe(true)
      expect(path.every((p, i) => !i || distance(path[i - 1], p) > 0)).toBe(true)
    }
    for (const p of v.pads) {
      const nearest = Math.min(...v.paths.flatMap(path => path.slice(1).map((b, i) => distanceToSegment(p, path[i], b))))
      expect(nearest).toBeGreaterThan(56)
      expect(nearest).toBeLessThan(TOWERS.camp[0].range)
      expect(v.pads.every(q => q === p || distance(p, q) >= 115)).toBe(true)
    }
    expect(new Set(v.links.flat()).size).toBe(v.pads.length)
    expect(new Set(v.links.map(([a, b]) => a + ':' + b)).size).toBe(v.links.length)
    expect(v.links.every(([a, b]) => a < b && distance(v.pads[a], v.pads[b]) <= 225)).toBe(true)
    expect(v.links).toContainEqual([0, 1])
  })

  it('每条山道皆来敌；先教飞妖厚甲，再见墓冢，最后封山', () => {
    const seen = new Set<string>()
    for (const v of VALLEYS) {
      expect(v.waves.length).toBeGreaterThanOrEqual(6)
      expect(v.waves.length).toBeLessThanOrEqual(8)
      const used = new Set<number>()
      for (const wave of v.waves) for (const band of wave.groups) {
        expect(v.paths[band.path]).toBeDefined()
        expect(Number.isInteger(band.count) && band.count > 0 && band.interval > 0).toBe(true)
        expect((band.delay ?? 0) + (band.count - 1) * band.interval).toBeLessThan(wave.gap - 2)
        used.add(band.path)
        seen.add(band.kind)
      }
      expect(used.size).toBe(v.paths.length)
      expect(seen.has('wolf') && seen.has('mist')).toBe(v.id >= 2)
      expect(seen.has('crow') && seen.has('golem')).toBe(v.id >= 3)
      expect(seen.has('summoner') && seen.has('bomber')).toBe(v.id >= 4)
      expect(seen.has('lord')).toBe(v.id === 5)
    }
    expect([...seen].sort()).toEqual(Object.keys(MONSTERS).sort())
  })

  it('四系各三次筑炼、两座异名终塔；五脉各三层', () => {
    expect(Object.keys(TOWERS)).toHaveLength(4)
    const peaks = new Set<string>()
    for (const specs of Object.values(TOWERS)) {
      expect(specs).toHaveLength(5)
      for (const spec of specs) expect(spec.damage > 0 && spec.range > 0 && spec.interval > 0 && spec.cost > 0).toBe(true)
      for (const branch of specs.slice(3)) peaks.add(branch.name)
    }
    expect(peaks.size).toBe(8)
    expect(Object.values(TALENTS).map(row => row.length)).toEqual([3, 3, 3, 3, 3])
  })
})
