import { describe, expect, it } from 'vitest'
import type { Point } from '../../engine/caveDao/defenseTypes.ts'
import { MONSTERS, TALENTS, TOWERS } from './defenseData.ts'
import { ENDLESS, VALLEYS } from './valleys.ts'

const inBounds = ({ x, y }: Point) => x >= 0 && x <= 1000 && y >= 0 && y <= 750
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const distanceToSegment = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
  return distance(p, { x: a.x + dx * t, y: a.y + dy * t })
}

describe('五章地脉', () => {
  const maps = [...VALLEYS, ...ENDLESS]
  it('25张战役图与5张分域无尽图使用不同路线', () => {
    expect(VALLEYS.map(v => v.id)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
    expect(ENDLESS.map(v => v.id)).toEqual([5, 10, 15, 20, 25])
    expect(new Set(maps.map(m => JSON.stringify(m.paths))).size).toBe(30)
    expect(VALLEYS.flatMap(v => v.waves).length).toBeGreaterThanOrEqual(180)
    expect(VALLEYS[0]).toMatchObject({ name: '青竹山门', pads: { length: 10 }, paths: { length: 1 } })
    expect(VALLEYS[24].paths).toHaveLength(4)
  })
  it.each(maps)('$name：每座空台可辨可靠、邻接无重叠，所有道路完整', v => {
    expect(v.pads.length).toBeGreaterThanOrEqual(10)
    expect(v.paths.length).toBeGreaterThanOrEqual(1)
    expect(v.pads.every(inBounds)).toBe(true)
    expect(new Set(v.paths.map(road => JSON.stringify(road.at(-1)))).size).toBe([22, 24, 25].includes(v.id) ? 2 : 1)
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
    const reachable = new Set([0])
    for (let i = 0; i < v.pads.length; i++) for (const [a, b] of v.links) {
      if (reachable.has(a) || reachable.has(b)) { reachable.add(a); reachable.add(b) }
    }
    expect(reachable.size).toBe(v.pads.length)
  })

  it.each(maps)('$name 的三种模式均不重叠生成，每路都来敌', v => {
    expect(v.waves.length).toBeGreaterThanOrEqual(6)
    expect(v.waves.length).toBeLessThanOrEqual(9)
    expect(v.heroic.waves).toHaveLength(6)
    expect(v.iron.waves).toHaveLength(1)
    expect(new Set(v.iron.allowed).size).toBe(2)
    for (const { waves } of [v, v.heroic, v.iron]) {
      const used = new Set<number>()
      for (const wave of waves) for (const band of wave.groups) {
        expect(MONSTERS[band.kind]).toBeDefined()
        expect((band.delay ?? 0) >= 0).toBe(true)
        expect(v.paths[band.path]).toBeDefined()
        expect(Number.isInteger(band.count) && band.count > 0 && band.interval > 0).toBe(true)
        expect((band.delay ?? 0) + (band.count - 1) * band.interval).toBeLessThan(wave.gap - 2)
        used.add(band.path)
      }
      expect(used.size).toBe(v.paths.length)
    }
  })

  it('所有怪物在主线实际出场，五塔十分支六脉五层', () => {
    const seen = new Set(VALLEYS.flatMap(v => v.waves.flatMap(w => w.groups.map(g => g.kind))))
    expect([...seen].sort()).toEqual(Object.keys(MONSTERS).sort())
    expect(Object.keys(TOWERS)).toHaveLength(5)
    const peaks = new Set<string>()
    for (const specs of Object.values(TOWERS)) {
      expect(specs).toHaveLength(5)
      for (const spec of specs) expect(spec.damage > 0 && spec.range > 0 && spec.interval > 0 && spec.cost > 0).toBe(true)
      for (const branch of specs.slice(3)) peaks.add(branch.name)
    }
    expect(peaks.size).toBe(10)
    expect(Object.values(TALENTS).map(row => row.length)).toEqual([5, 5, 5, 5, 5, 5])
  })
})
