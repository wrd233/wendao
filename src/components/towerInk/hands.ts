import type { ArenaInput } from '../../engine/towerInk'
import { bindSteering } from '../towerControls/stick'
import { layout, projection } from './view'

const gestures: Record<string, 'dash' | 'guard' | 'q' | 'art'> = {
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'guard', KeyQ: 'q', KeyR: 'art',
}

type Hands = {
  send: (input: ArenaInput) => void
  blocked: () => boolean
  pause: () => void
}

/** Queued coordinates are arena-relative, not CSS pixels. The tape is equally
 * reproducible on the opposite orientation, with no DOM or pointing device. */
export function bindHands(canvas: HTMLCanvasElement, stick: HTMLButtonElement, hands: Hands) {
  const getView = () => projection(canvas.clientHeight > canvas.clientWidth)
  let view = getView()
  const steering = bindSteering(stick, {
    blocked: hands.blocked,
    move(x, y) { hands.send({ type: 'move', ...view.direction(x, y) }) },
    shortcut(event) {
      if (event.code === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) hands.pause()
      } else if (Object.hasOwn(gestures, event.code)) {
        event.preventDefault()
        if (!event.repeat) hands.send({ type: gestures[event.code] })
      }
    },
  })
  const observer = new ResizeObserver(() => {
    const next = getView()
    if (next.portrait !== view.portrait) steering.release()
    view = next
  })
  observer.observe(canvas)
  const { signal } = steering
  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal })
  canvas.addEventListener('pointerdown', event => {
    // Never hijack a stray touch over the player or an incoming warning.
    if (hands.blocked() || event.pointerType === 'touch' || (event.button !== 0 && event.button !== 2)) return
    const { left, top, width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const { x, y } = layout(width, height).ground(event.clientX - left, event.clientY - top)
    if (event.button === 0) steering.release()
    hands.send({ type: event.button === 2 ? 'aim' : 'point', x: Math.max(-10, Math.min(10, x)),
      y: Math.max(-6, Math.min(6, y)) })
    canvas.focus({ preventScroll: true })
  }, { signal })
  return { release: steering.release, destroy() { observer.disconnect(); steering.destroy() } }
}
