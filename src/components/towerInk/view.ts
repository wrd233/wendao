import type { Point } from '../../engine/towerInk/types'

// Rotate positions only, never the calligraphy or the painted figures. On a tall
// screen the enemy is uphill. The joystick is converted by the exact inverse.
export function projection(portrait: boolean) {
  const width = portrait ? 480 : 800
  const height = portrait ? 800 : 480
  return {
    width, height, portrait,
    px: (p: Point) => width / 2 + (portrait ? p.y : p.x) * 40,
    py: (p: Point) => height / 2 + (portrait ? -p.x : p.y) * 40,
    direction: (x: number, y: number) => portrait ? { x: -y, y: x } : { x, y },
  }
}
export type View = ReturnType<typeof projection>

export function layout(width: number, height: number) {
  const view = projection(height > width)
  const meters = Math.min(44, height * .1)
  const controls = Math.min(width < 620 && height > 370 ? 100 : 80, height * .2)
  const field = height - meters - controls
  const scale = Math.min(width / view.width, field / view.height)
  const left = (width - view.width * scale) / 2
  const top = meters + (field - view.height * scale) / 2
  return {
    view, scale, left, top,
    ground: (x: number, y: number) =>
      view.direction((x - left - view.width * scale / 2) / scale / 40,
        (y - top - view.height * scale / 2) / scale / 40),
  }
}
