import type { MonsterKind, Point, Wave } from '../../../engine/caveDao/defenseTypes.ts'

type XY = [number, number]
export const points = (...pairs: XY[]): Point[] => pairs.map(([x, y]) => ({ x, y }))

/**
 * Round each bend twice at authoring scale, not at display scale. Both the
 * renderer and the road-distance integrator consume this exact same polyline.
 * Endpoints survive subdivision, so two trails merge without a visual seam.
 */
export function path(...knots: XY[]): Point[] {
  let line = points(...knots)
  for (let pass = 0; pass < 2; pass++) {
    const next = [line[0]]
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]
      const b = line[i]
      next.push({ x: (3 * a.x + b.x) / 4, y: (3 * a.y + b.y) / 4 },
        { x: (a.x + 3 * b.x) / 4, y: (a.y + 3 * b.y) / 4 })
    }
    line = [...next, line[line.length - 1]]
  }
  return line
}

type Group = Wave['groups'][number]
export const band = (path: number, kind: MonsterKind, count: number, interval: number, delay = 0): Group =>
  ({ path, kind, count, interval, delay })
export const tide = (gap: number, ...groups: Group[]): Wave => ({ gap, groups })
