import type { Point } from '../../engine/towerInk/types'

export interface CameraView {
  x: number
  y: number
  zoom?: number
}

// Rotate positions only, never the calligraphy or the painted figures. On a tall
// screen the enemy is uphill. The joystick is converted by the exact inverse.
export function projection(portrait: boolean, cam?: CameraView) {
  const width = portrait ? 480 : 800
  const height = portrait ? 800 : 480
  const unit = 40 * (cam?.zoom ?? 1)
  const cx = cam?.x ?? 0
  const cy = cam?.y ?? 0
  return {
    width, height, portrait, unit, cx, cy,
    px: (p: Point) => width / 2 + (portrait ? (p.y - cy) : (p.x - cx)) * unit,
    py: (p: Point) => height / 2 + (portrait ? -(p.x - cx) : (p.y - cy)) * unit,
    direction: (x: number, y: number) => portrait ? { x: -y, y: x } : { x, y },
  }
}
export type View = ReturnType<typeof projection>

export function layout(width: number, height: number, cam?: CameraView, exam = false) {
  const view = projection(height > width, cam)
  // The two thumbs own the bottom apron, not the playable rectangle.
  const meters = Math.min(height <= 370 ? 52 : 72, height * .21)
  const apron = height <= 370 && width >= 550 ? 76
    : height <= 460 && width < 550 ? 118 : width < 620 ? 144 : 112
  const controls = Math.min(apron, height * .37)
  const field = Math.max(1, height - meters - controls - (exam ? 56 : 0))
  const scale = Math.min(width / view.width, field / view.height)
  const left = (width - view.width * scale) / 2
  const top = meters + (field - view.height * scale) / 2
  return {
    view, scale, left, top,
    ground: (x: number, y: number) => {
      const d = view.direction((x - left - view.width * scale / 2) / scale / view.unit,
        (y - top - view.height * scale / 2) / scale / view.unit)
      return { x: d.x + view.cx, y: d.y + view.cy }
    },
  }
}
