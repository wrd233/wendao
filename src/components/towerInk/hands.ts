import type { ArenaInput } from '../../engine/towerInk'
import { anchor, bindSteering, displacement } from '../towerControls/stick'
import { layout, projection, type CameraView } from './view'

const gestures: Record<string, 'dash' | 'guard' | 'q' | 'art' | 'starShift' | 'switchForm'> = {
  Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'guard', KeyQ: 'q', KeyR: 'art', KeyF: 'starShift', KeyC: 'switchForm',
}

type Hands = {
  send: (input: ArenaInput) => void
  blocked: () => boolean
  pause: () => void
  respond?: () => void
  getCamera?: () => CameraView | undefined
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
      if (event.code === 'Space' && event.target instanceof Element && event.target.closest('button')) return
      if (event.code === 'KeyT' && hands.respond && !event.shiftKey) {
        event.preventDefault()
        if (!event.repeat) hands.respond()
      } else if (event.code === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) hands.pause()
      } else if (event.code === 'Digit1') {
        event.preventDefault()
        if (!event.repeat) hands.send({ type: 'order', order: 'focus' })
      } else if (event.code === 'Digit2') {
        event.preventDefault()
        if (!event.repeat) hands.send({ type: 'order', order: 'protect' })
      } else if (Object.hasOwn(gestures, event.code)) {
        event.preventDefault()
        if (!event.repeat) hands.send({ type: gestures[event.code] })
      }
    },
  })
  const observer = new ResizeObserver(() => {
    const next = getView()
    if (next.portrait !== view.portrait) release()
    view = next
  })
  observer.observe(canvas)
  const { signal } = steering
  let drag: { id: number; left: number; top: number; start: ReturnType<typeof anchor>; moving: boolean } | undefined
  function stopDrag(event?: PointerEvent) {
    if (!drag || (event && event.pointerId !== drag.id)) return
    const { id, moving } = drag
    drag = undefined
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    if (moving) hands.send({ type: 'move', x: 0, y: 0 })
  }
  function release() {
    stopDrag()
    steering.release()
  }
  window.addEventListener('blur', release, { signal })
  stick.addEventListener('pointerdown', () => stopDrag(), { signal })
  canvas.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return
    if (hands.blocked()) return stopDrag()
    const { x, y } = displacement(drag.start, event.clientX - drag.left, event.clientY - drag.top)
    if (!drag.moving && !x && !y) return
    drag.moving = !!(x || y)
    hands.send({ type: 'move', ...view.direction(x, y) })
  }, { signal })
  canvas.addEventListener('pointerup', stopDrag, { signal })
  canvas.addEventListener('pointercancel', stopDrag, { signal })
  canvas.addEventListener('lostpointercapture', stopDrag, { signal })
  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal })
  canvas.addEventListener('pointerdown', event => {
    if (hands.blocked() || (event.button !== 0 && event.button !== 2)) return
    if (event.pointerType === 'touch') {
      if (!event.isPrimary || drag || stick.dataset.active === 'true') return
      const { left, top, width, height } = canvas.getBoundingClientRect()
      const field = layout(width, height, undefined, canvas.hasAttribute('data-exam'))
      const y = event.clientY - top
      if (y < field.top || y > field.top + field.view.height * field.scale) return
      steering.release()
      canvas.setPointerCapture(event.pointerId)
      drag = { id: event.pointerId, moving: false, start: anchor(width, height, 120, event.clientX - left, y), left, top }
      return
    }
    const { left, top, width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const { x, y } = layout(width, height, hands.getCamera?.(), canvas.hasAttribute('data-exam')).ground(event.clientX - left, event.clientY - top)
    if (event.button === 0) steering.release()
    hands.send({ type: event.button === 2 ? 'aim' : 'point', x: Math.max(-16, Math.min(16, x)),
      y: Math.max(-10, Math.min(10, y)) })
    canvas.focus({ preventScroll: true })
  }, { signal })
  return { release, destroy() { stopDrag(); observer.disconnect(); steering.destroy() } }
}
