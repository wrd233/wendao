import type { ArenaInput, Point } from './engine/types'
import { createPainter } from './paint'
import type { ArenaSession, StageView } from './session'

const moves: Record<string, Point> = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
}
const keys: Record<string, 'dash' | 'guard' | 'q' | 'art'> = {
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'guard', KeyQ: 'q', KeyR: 'art',
}

export function groundPoint(pointer: Pick<PointerEvent, 'clientX' | 'clientY'>, box: DOMRect): Point {
  return {
    x: Math.min(10, Math.max(-10, (pointer.clientX - box.left) * 20 / box.width - 10)),
    y: Math.min(6, Math.max(-6, (pointer.clientY - box.top) * 12 / box.height - 6)),
  }
}

export function stickVector(pointer: Pick<PointerEvent, 'clientX' | 'clientY'>, box: DOMRect): Point {
  const x = (pointer.clientX - box.left - box.width / 2) / (box.width * .33)
  const y = (pointer.clientY - box.top - box.height / 2) / (box.height * .33)
  const scale = Math.max(1, Math.hypot(x, y))
  return { x: x / scale, y: y / scale }
}

// Short, user-enabled string and bell cues. Audio has no route back to the simulation.
class Chimes {
  private context?: AudioContext
  private active = false
  private prior = new Map<number, number>()
  private voices = 0

  toggle() {
    if (!window.AudioContext) return false
    this.context ??= new AudioContext()
    this.active = !this.active
    if (this.active) {
      void this.context.resume().catch(() => undefined)
      this.note(523)
    } else this.hush()
    return this.active
  }

  private note(hz: number) {
    const c = this.context
    if (!this.active || !c || this.voices >= 8) return
    const now = c.currentTime
    if (now - (this.prior.get(hz) ?? -1) < .15) return
    this.prior.set(hz, now)
    const voice = c.createOscillator(), envelope = c.createGain()
    voice.frequency.value = hz
    voice.type = 'sine'
    envelope.gain.setValueAtTime(.0001, now)
    envelope.gain.exponentialRampToValueAtTime(.05, now + .009)
    envelope.gain.exponentialRampToValueAtTime(.0001, now + .2)
    voice.connect(envelope).connect(c.destination)
    voice.onended = () => { this.voices--; voice.disconnect(); envelope.disconnect() }
    this.voices++
    voice.start()
    voice.stop(now + .21)
  }

  hit(kind: string) {
    this.note(kind === '来' ? 174 : kind === '回' ? 784 : kind === '神' ? 1046 : 392)
  }

  hush() { if (this.context) void this.context.suspend().catch(() => undefined) }
  wake() { if (this.active && this.context) void this.context.resume().catch(() => undefined) }
  dispose() { if (this.context) void this.context.close().catch(() => undefined) }
}

type StageHost = HTMLElement & { telemetry?: () => ReturnType<ArenaSession['telemetry']> & { dpr: number } }

export function bindStage(s: ArenaSession, host: StageHost, canvas: HTMLCanvasElement, stick: HTMLElement,
  update: (view: StageView) => void) {
  const painter = createPainter(canvas)
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  const sounds = new Chimes()
  const held = new Set<string>()
  const binder = new AbortController()
  const opts = { signal: binder.signal }
  let stickId: number | undefined, followId: number | undefined
  let request = 0, lastHud = -Infinity
  let dpr = window.devicePixelRatio
  let still = false

  host.telemetry = () => ({ ...s.telemetry(), dpr })
  const quiet = () => still || calm.matches
  const paint = () => painter.draw(s.board, quiet())
  function hud() { update(s.snapshot()) }

  function resize() {
    dpr = window.devicePixelRatio
    painter.resize()
    host.dataset.reduced = String(quiet())
    if (!s.playing) paint()
  }

  function loop(now: number) {
    request = 0
    if (!s.playing) return
    const prior = s.board.log.length
    const beat = Math.floor(s.board.tick / 12)
    const mode = s.board.mode
    const render = s.frame(now)
    if (render) {
      const started = performance.now()
      const used = paint()
      s.trace.record(now, performance.now() - started, used)
    }
    for (let i = prior; i < s.board.log.length; i++) sounds.hit(s.board.log[i].kind)
    // React gets a small projection, not the mutable world or a frame subscription.
    if (!s.playing || now - lastHud >= 112 || Math.floor(s.board.tick / 12) !== beat ||
        mode !== s.board.mode || prior !== s.board.log.length) {
      lastHud = now
      hud()
    }
    if (s.playing) request = requestAnimationFrame(loop)
  }

  function sync(redraw = false) {
    if (!s.playing && request) { cancelAnimationFrame(request); request = 0 }
    if (redraw) paint()
    hud()
    if (s.playing && !request) request = requestAnimationFrame(loop)
  }

  function accept(input: ArenaInput) {
    if (!s.playing || s.reviewing) return
    s.input(input)
  }

  function steer() {
    let x = 0, y = 0
    for (const key of held) { x += moves[key].x; y += moves[key].y }
    accept({ type: 'move', x: Math.sign(x), y: Math.sign(y) })
  }

  function release() {
    if (held.size > 0 || stickId !== undefined) accept({ type: 'move', x: 0, y: 0 })
    held.clear()
    stickId = followId = undefined
    stick.style.removeProperty('--sx')
    stick.style.removeProperty('--sy')
  }

  function pause() {
    release()
    s.pause()
    sync(true)
  }

  function toggle() {
    if (s.playing) pause()
    else {
      sounds.wake()
      s.toggle()
      sync()
    }
  }

  function onBlur() {
    const hand = held.size || stickId !== undefined || followId !== undefined
    release()
    if (s.playing && (hand || s.board.mode === 'manual' || document.hidden)) pause()
    sounds.hush()
  }

  function field(e: PointerEvent) {
    if (!s.playing || s.reviewing || (e.button !== 0 && e.button !== 2)) return
    canvas.focus({ preventScroll: true })
    e.preventDefault()
    if (e.button === 2 || e.altKey) {
      accept({ type: 'aim', ...groundPoint(e, canvas.getBoundingClientRect()) })
    } else {
      followId = e.pointerId
      canvas.setPointerCapture(e.pointerId)
      accept({ type: 'point', ...groundPoint(e, canvas.getBoundingClientRect()) })
    }
  }

  function joystick(e: PointerEvent) {
    const v = stickVector(e, stick.getBoundingClientRect())
    stick.style.setProperty('--sx', v.x * 28 + '%')
    stick.style.setProperty('--sy', v.y * 28 + '%')
    accept({ type: 'move', ...v })
  }

  function keydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented) return
    const target = e.target as HTMLElement
    if (!host.contains(target) && !(target === document.body && document.querySelector('[data-arena]') === host)) return
    if (target.closest('dialog, input, textarea, [contenteditable]')) return
    if (e.code === 'Escape' && s.playing) { pause(); return }
    if (e.code === 'Space' && target === canvas) {
      e.preventDefault()
      if (!e.repeat) toggle()
      return
    }
    if (!s.playing || s.reviewing || !(e.code in moves || e.code in keys)) return
    if (target.closest('select') && e.code.startsWith('Arrow')) return
    e.preventDefault()
    if (e.repeat) return
    if (moves[e.code]) { held.add(e.code); steer() }
    else accept({ type: keys[e.code] })
  }

  function releasePointer(e: PointerEvent) {
    if (e.pointerId === stickId) release()
    if (e.pointerId === followId) followId = undefined
  }

  canvas.addEventListener('pointerdown', field, opts)
  canvas.addEventListener('contextmenu', e => e.preventDefault(), opts)
  canvas.addEventListener('pointermove', e => {
    if (followId === e.pointerId) accept({ type: 'point', ...groundPoint(e, canvas.getBoundingClientRect()) })
  }, opts)
  stick.addEventListener('pointerdown', e => {
    if (!s.playing || s.reviewing || stickId !== undefined || e.button !== 0) return
    e.preventDefault()
    stickId = e.pointerId
    stick.setPointerCapture(e.pointerId)
    joystick(e)
  }, opts)
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) joystick(e) }, opts)
  for (const node of [canvas, stick]) {
    node.addEventListener('lostpointercapture', releasePointer, opts)
    node.addEventListener('pointerup', releasePointer, opts)
    node.addEventListener('pointercancel', releasePointer, opts)
  }
  window.addEventListener('keydown', keydown, opts)
  window.addEventListener('keyup', e => { if (held.delete(e.code)) steer() }, opts)
  window.addEventListener('blur', onBlur, opts)
  window.addEventListener('focus', () => sounds.wake(), opts)
  document.addEventListener('visibilitychange', () => { if (document.hidden) onBlur() }, opts)
  calm.addEventListener('change', resize, opts)
  window.addEventListener('resize', resize, opts)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  return {
    toggle, pause, release, sync, sound: () => sounds.toggle(),
    setStill(value: boolean) {
      if (value === still) return
      still = value
      resize()
    },
    dispose() {
      cancelAnimationFrame(request)
      binder.abort()
      observer.disconnect()
      sounds.dispose()
      delete host.telemetry
    },
  }
}
