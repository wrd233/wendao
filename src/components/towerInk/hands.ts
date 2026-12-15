import type { ArenaInput } from '../../engine/towerInk'
import { layout } from './view'

const directions: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyD: [1, 0], ArrowRight: [1, 0],
}
const gestures: Record<string, ArenaInput['type'] & ('dash' | 'guard' | 'q' | 'art')> = {
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'guard', KeyQ: 'q', KeyR: 'art',
}

type Hands = {
  send: (input: ArenaInput) => void
  blocked: () => boolean
  pause: () => void
}

/** Coordinates are screen-relative for every input device. Only one finger owns
 * the stick; lifting a second finger over a skill must never cancel movement. */
export function bindHands(canvas: HTMLCanvasElement, stick: HTMLButtonElement, hands: Hands) {
  const keys = new Set<string>()
  const events = new AbortController()
  const { signal } = events
  let finger: number | null = null

  function aim(x: number, y: number) {
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const { view } = layout(width, height)
    hands.send({ type: 'move', ...view.direction(x, y) })
  }

  function keyboard() {
    let x = 0, y = 0
    for (const key of keys) {
      x += directions[key][0]
      y += directions[key][1]
    }
    aim(x, y)
  }

  function release() {
    if (finger === null && !keys.size) return
    keys.clear()
    finger = null
    stick.style.removeProperty('--stick-x')
    stick.style.removeProperty('--stick-y')
    hands.send({ type: 'move', x: 0, y: 0 })
  }

  window.addEventListener('keydown', event => {
    if (hands.blocked() || event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], dialog'))) return
    const key = event.code
    if (key === 'Escape') {
      // Stop the hub's separate Escape shortcut: leave only by explicit retreat.
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) hands.pause()
      return
    }
    if (!directions[key] && !gestures[key]) return
    event.preventDefault()
    if (event.repeat) return
    if (directions[key]) {
      keys.add(key)
      keyboard()
    } else hands.send({ type: gestures[key] })
  }, { capture: true, signal })
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) keyboard()
  }, { signal })

  function move(event: PointerEvent) {
    if (event.pointerId !== finger || hands.blocked()) return
    const rect = stick.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const y = event.clientY - rect.top - rect.height / 2
    const radius = rect.width * .31
    const scale = Math.max(radius, Math.hypot(x, y))
    if (!scale) return
    stick.style.setProperty('--stick-x', (x * radius / scale).toFixed(1) + 'px')
    stick.style.setProperty('--stick-y', (y * radius / scale).toFixed(1) + 'px')
    if (Math.hypot(x, y) < 3) aim(0, 0)
    else aim(x / scale, y / scale)
  }
  stick.addEventListener('pointerdown', event => {
    if (hands.blocked() || event.button !== 0 || finger !== null) return
    finger = event.pointerId
    stick.setPointerCapture(finger)
    move(event)
  }, { signal })
  stick.addEventListener('pointermove', move, { signal })
  const up = (event: PointerEvent) => { if (event.pointerId === finger) release() }
  stick.addEventListener('pointerup', up, { signal })
  stick.addEventListener('pointercancel', up, { signal })
  stick.addEventListener('lostpointercapture', up, { signal })

  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal })
  canvas.addEventListener('pointerdown', event => {
    if (hands.blocked() || (event.button !== 0 && event.button !== 2)) return
    const { left, top, width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const { x, y } = layout(width, height).ground(event.clientX - left, event.clientY - top)
    // On very wide canvases a tap on the painted banks means the nearest playable point.
    hands.send({ type: event.button === 2 ? 'aim' : 'point', x: Math.max(-10, Math.min(10, x)),
      y: Math.max(-6, Math.min(6, y)) })
    canvas.focus({ preventScroll: true })
  }, { signal })
  return { release, destroy: () => events.abort() }
}
