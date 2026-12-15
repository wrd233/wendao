import { afterEach, describe, expect, it, vi } from 'vitest'
import { inkSynth } from '../../audio/inkSynth'
import { createInitialState } from '../../engine/saveEngine'
import { makeInkSetup } from '../../engine/towerFusion'
import { ARENA_LIMIT, createArena, inkResult, queueInput, runInkDuel, stepArena } from '../../engine/towerInk'
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from '../../test/combatHarness'
import { dreamRun, type DreamVision } from '../towerDream/dreamRun'
import { bindHands } from '../towerInk/hands'
import { anchor, displacement, keyboardVector } from './stick'
import { press } from './ControlDeck'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  inkSynth.enabled = true
})

describe('指下的墨盘', () => {
  it('热区最边缘按下不移步，底盘留在画内，死区与满速之间连续', () => {
    const start = anchor(136, 144, 100, 135, 1)
    expect(start).toMatchObject({ radius: 32, offsetX: 16, offsetY: -20 })
    expect(displacement(start, 135, 1)).toEqual({ x: 0, y: 0 })
    expect(displacement(start, 132, 4)).toEqual({ x: 0, y: 0 })
    const halfway = (start.radius + start.dead) / 2
    expect(displacement(start, 135 - halfway, 1).x).toBeCloseTo(-.5, 12)
    expect(displacement(start, 135, 9000)).toEqual({ x: 0, y: 1 })
    expect(displacement(start, Infinity, 90)).toEqual({ x: 0, y: 0 })
  })

  it('每一度独立转向，不吸附到八方，斜向不加速', () => {
    const start = anchor(148, 144, 100, 43, 89)
    for (let angle = 0; angle < 360; angle++) {
      const x = Math.cos(angle * Math.PI / 180), y = Math.sin(angle * Math.PI / 180)
      const v = displacement(start, start.x + x * 100, start.y + y * 100)
      expect(v.x).toBeCloseTo(x, 10)
      expect(v.y).toBeCloseTo(y, 10)
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 10)
    }
  })

  it('方向键和字母键重叠不偏斜，反向相消', () => {
    const both = keyboardVector(new Set(['KeyA', 'ArrowLeft', 'KeyW']))
    expect(both.x).toBeCloseTo(-Math.SQRT1_2)
    expect(both.y).toBeCloseTo(-Math.SQRT1_2)
    expect(keyboardVector(new Set(['ArrowDown', 'KeyW']))).toEqual({ x: 0, y: 0 })
  })

  it('右手按下即出招，合成点击不重放；键盘仍可激活', () => {
    const action = vi.fn()
    const { onPointerDown, onClick } = press(action)
    const down = (button: number) => onPointerDown({ button, preventDefault() {} } as Parameters<typeof onPointerDown>[0])
    down(2)
    expect(action).not.toHaveBeenCalled()
    down(0)
    expect(action).toHaveBeenCalledOnce()
    onClick({ detail: 1 })
    expect(action).toHaveBeenCalledOnce()
    onClick({ detail: 0 })
    expect(action).toHaveBeenCalledTimes(2)
  })
})

function duel() {
  const win = new EventTarget()
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('ResizeObserver', class { observe() {}; disconnect() {} })
  vi.stubGlobal('Element', class {})
  const capture = new Set<number>()
  const css = new Map<string, string>()
  const stick = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ width: 136, height: 144, left: 10, top: 685 }),
    querySelector: () => ({ getBoundingClientRect: () => ({ width: 100 }) }),
    setPointerCapture: (id: number) => capture.add(id),
    releasePointerCapture: (id: number) => capture.delete(id),
    hasPointerCapture: (id: number) => capture.has(id),
    dataset: { active: 'false', moving: 'false' },
    style: {
      setProperty: (key: string, value: string) => css.set(key, value),
      removeProperty: (key: string) => css.delete(key),
    },
  })
  const field = Object.assign(new EventTarget(), { clientHeight: 780, clientWidth: 376 })
  const setup = makeInkSetup(createInitialState(888), { form: 'sword', stance: 'A', auto: true }, 1)
  const s = createArena(setup)
  const hands = bindHands(field as unknown as HTMLCanvasElement, stick as unknown as HTMLButtonElement,
    { send: input => queueInput(s, input), blocked: () => false, pause: () => {} })
  function touch(type: string, id = 10, x = 117, y = 733) {
    stick.dispatchEvent(Object.assign(new Event(type), { pointerId: id, button: 0, clientX: x, clientY: y }))
  }
  return { win, s, setup, hands, capture, css, stick, touch }
}

describe('两只手各司其职', () => {
  it('死区不夺神识，向上轻推接手；另指松开不截断，精确刻重演', () => {
    const { s, setup, hands, capture, stick, css, touch } = duel()
    touch('pointerdown')
    touch('pointermove', 10, 116, 736)
    stepArena(s, 3)
    expect(s.mode).toBe('auto')
    expect(s.inputs).toEqual([])
    touch('pointermove', 10, 117, 693)
    touch('pointerdown', 11)
    touch('pointerup', 11)
    expect(capture).toEqual(new Set([10]))
    expect(stick.dataset.moving).toBe('true')
    expect(css.get('--stick-y')).toBe('-32.0px')
    stepArena(s, 6)
    expect(s.mode).toBe('manual')
    touch('pointerup')
    expect(s.inputs).toEqual([
      { tick: 4, input: { type: 'move', x: 1, y: 0 } },
      { tick: 10, input: { type: 'move', x: 0, y: 0 } },
    ])
    expect(capture.size).toBe(0)
    expect(css.size).toBe(0)
    const result = inkResult(stepArena(s, ARENA_LIMIT))
    expect(runInkDuel(setup, result.tape)).toEqual(result)
    hands.destroy()
  })

  it.each(['pointercancel', 'lostpointercapture', 'blur', 'visibilitychange', 'resize', 'destroy'])(
    '%s 后只停一次，旧触点不可续走', reason => {
      const { win, s, hands, capture, stick, touch } = duel()
      touch('pointerdown')
      touch('pointermove', 10, 158, 733)
      stepArena(s, 2)
      if (reason === 'destroy') hands.destroy()
      else if (reason === 'blur' || reason === 'resize') win.dispatchEvent(new Event(reason))
      else if (reason === 'visibilitychange') document.dispatchEvent(new Event(reason))
      else touch(reason)
      touch('pointermove', 10, 56, 733)
      touch('pointerup')
      expect(capture.size).toEqual(0)
      expect(stick.dataset).toMatchObject({ active: 'false', moving: 'false' })
      expect(s.inputs).toHaveLength(2)
      expect(s.inputs.at(-1)?.input).toEqual({ type: 'move', x: 0, y: 0 })
      hands.destroy()
    })
})

function walk(width: number, height: number, key: 'keyboard' | 'full' | 'half' | 'cancel') {
  const { canvas, frame } = createCombatTestEnvironment()
  Object.assign(canvas, { getBoundingClientRect: () => ({ width, height }) })
  seedCombatRandom(544)
  let seen: DreamVision | undefined
  const game = dreamRun(canvas, createInitialState(777), view => { seen = view }, () => {})
  const { engine } = game
  try {
    game.start(1)
    chooseOpeningBoons(engine, () => seen?.hud)
    const start = engine.playerInView
    if (key === 'keyboard') engine.steerFromView(1, 0)
    else engine.steerStick(key === 'half' ? .5 : 12, 0)
    if (key === 'cancel') { engine.setSuspended(true); engine.setSuspended(false) }
    for (let i = 0; i < 9; i++) frame()
    const end = engine.playerInView
    expect(end.y).toBeCloseTo(start.y, 10)
    return end.x - start.x
  } finally {
    engine.destroy()
  }
}

describe('幻境实战的按压幅度', () => {
  it.each([[800, 480], [360, 600]])('%d×%d 屏幕向右，满推与方向键等速，半推位移减半，暂停无残留', (w, h) => {
    const full = walk(w, h, 'full')
    expect(full).toBeGreaterThan(.03)
    expect(walk(w, h, 'keyboard')).toBeCloseTo(full, 9)
    expect(walk(w, h, 'half')).toBeCloseTo(full / 2, 9)
    expect(walk(w, h, 'cancel')).toBe(0)
  })
})
