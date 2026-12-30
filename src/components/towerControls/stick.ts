/** A gesture starts at rest, even at the edge of the hit area. The painted well
 * stays inside its bank; its visual clamp must never become a movement input. */
export function anchor(width: number, height: number, diameter: number, x: number, y: number) {
  const radius = Math.max(1, diameter * .32)
  const dead = Math.min(radius / 2, Math.min(6, Math.max(4, radius * .17)))
  const clamp = (v: number, span: number) => {
    const limit = Math.max(0, (span - diameter) / 2 - 2)
    return Math.max(-limit, Math.min(limit, v - span / 2))
  }
  return { x, y, radius, dead, offsetX: clamp(x, width), offsetY: clamp(y, height) }
}

export function displacement(start: ReturnType<typeof anchor>, x: number, y: number) {
  const dx = x - start.x, dy = y - start.y
  const length = Math.hypot(dx, dy)
  if (!Number.isFinite(length) || length <= start.dead) return { x: 0, y: 0 }
  const gain = Math.min(1, (length - start.dead) / (start.radius - start.dead))
  return { x: dx / length * gain, y: dy / length * gain }
}

const arrows: Record<string, 'up' | 'left' | 'right' | 'down'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
}

export function keyboardVector(keys: ReadonlySet<string>) {
  const down = new Set([...keys].map(key => arrows[key]))
  const x = Number(down.has('right')) - Number(down.has('left'))
  const y = Number(down.has('down')) - Number(down.has('up'))
  const length = Math.max(1, Math.hypot(x, y))
  return { x: x / length, y: y / length }
}

interface Steering {
  blocked(): boolean
  move(x: number, y: number, source: 'keyboard' | 'stick'): void
  shortcut?(event: KeyboardEvent): void
}

/** One contact owns movement. The second hand is free to use the right arc.
 * No React state or synchronous layout reads on the pointermove hot path. */
export function bindSteering(stick: HTMLButtonElement, steering: Steering) {
  const events = new AbortController()
  const { signal } = events
  const keys = new Set<string>()
  let contact: { id: number; left: number; top: number; start: ReturnType<typeof anchor> } | undefined
  let moving = false

  function send(x: number, y: number, source: 'keyboard' | 'stick') {
    const next = !!(x || y)
    if (!next && !moving) return
    moving = next
    steering.move(x, y, source)
  }

  function keyboard() {
    const { x, y } = keyboardVector(keys)
    send(x, y, 'keyboard')
  }

  function endTouch() {
    if (!contact) return
    const { id } = contact
    contact = undefined
    if (stick.hasPointerCapture(id)) stick.releasePointerCapture(id)
    stick.dataset.active = 'false'
    stick.dataset.moving = 'false'
    for (const key of ['--anchor-x', '--anchor-y', '--stick-x', '--stick-y', '--bearing']) {
      stick.style.removeProperty(key)
    }
    send(0, 0, 'stick')
  }
  function release() {
    keys.clear()
    endTouch()
    send(0, 0, 'keyboard')
  }

  window.addEventListener('keydown', event => {
    if (steering.blocked() || event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
      (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], dialog'))) return
    if (!Object.hasOwn(arrows, event.code)) return steering.shortcut?.(event)
    event.preventDefault()
    if (event.repeat || contact) return
    keys.add(event.code)
    keyboard()
  }, { capture: true, signal })
  window.addEventListener('keyup', event => {
    if (!keys.delete(event.code)) return
    if (steering.blocked()) release()
    else keyboard()
  }, { signal })

  stick.addEventListener('pointerdown', event => {
    if (steering.blocked() || event.button !== 0 || contact) return
    const rect = stick.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    event.preventDefault()
    release()
    stick.setPointerCapture(event.pointerId)
    const size = stick.querySelector('.ink-plate')!.getBoundingClientRect().width
    const start = anchor(rect.width, rect.height, size, event.clientX - rect.left, event.clientY - rect.top)
    contact = { id: event.pointerId, left: rect.left, top: rect.top, start }
    stick.dataset.active = 'true'
    stick.style.setProperty('--anchor-x', start.offsetX + 'px')
    stick.style.setProperty('--anchor-y', start.offsetY + 'px')
  }, { signal })
  stick.addEventListener('pointermove', event => {
    if (!contact || event.pointerId !== contact.id) return
    if (steering.blocked()) return release()
    const { left, top, start } = contact
    const { x, y } = displacement(start, event.clientX - left, event.clientY - top)
    if (!x && !y && !moving) return
    stick.style.setProperty('--stick-x', (x * start.radius).toFixed(1) + 'px')
    stick.style.setProperty('--stick-y', (y * start.radius).toFixed(1) + 'px')
    stick.style.setProperty('--bearing', Math.atan2(x, -y) + 'rad')
    if (!!(x || y) !== moving) stick.dataset.moving = String(!moving)
    send(x, y, 'stick')
  }, { signal })
  const up = (event: PointerEvent) => { if (event.pointerId === contact?.id) endTouch() }
  stick.addEventListener('pointerup', up, { signal })
  stick.addEventListener('pointercancel', up, { signal })
  stick.addEventListener('lostpointercapture', up, { signal })
  stick.addEventListener('contextmenu', event => event.preventDefault(), { signal })
  window.addEventListener('resize', release, { signal })
  window.addEventListener('blur', release, { signal })
  document.addEventListener('visibilitychange', release, { signal })
  return { signal, release, destroy() { release(); events.abort() } }
}
