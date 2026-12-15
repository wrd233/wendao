import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ArenaStage, arenaResult, createArena, replayArena, type ArenaHit } from './index'
import { ArenaClock, FrameTrace, PaintBudget } from './clock'
import { groundPoint, stickVector } from './controls'
import { paintArena } from './paint'
import { ArenaSession } from './session'

const duelist = { floor: 50, form: '御剑', stance: '乙' } as const
const costs = { swords: 112, effects: 40, labels: 32, particles: 96 }

describe('画面时钟不参与招式判定', () => {
  it.each([24, 30, 60, 90, 120, 144, 240])('%i Hz 显示器仍是 120 Hz 推演、至多 60 帧', hz => {
    const clock = new ArenaClock()
    let ticks = 0, draws = 0
    for (let i = 0; i < hz * 5; i++) {
      const frame = clock.sample(Math.round(i * 10000 / hz) / 10, 1)
      ticks += frame.ticks
      if (frame.draw) draws++
    }
    ticks += clock.sample(5000, 1).ticks
    expect([ticks, draws]).toEqual([600, Math.min(hz, 60) * 5])
  })

  it('近 60 Hz 舍入漂移与连续慢帧后，不再额外跳过可用回调', () => {
    const clock = new ArenaClock()
    const gaps = new Map([[214, 50], [218, 50], [223, 66.7], [224, 66.7], [226, 33.4],
      [263, 50], [363, 33.4], [385, 33.3], [386, 166.6], [387, 200.1]])
    let now = 0, steps = 0, count = 0
    clock.sample(0, 1)
    for (let i = 0; i < 960; i++) {
      now += gaps.get(i) ?? 16.666
      const frame = clock.sample(Math.round(now * 10) / 10, 1)
      steps += frame.ticks
      if (frame.draw) count++
    }
    expect(count).toBe(960)
    expect(steps).toBe(Math.floor(Math.round(now * 10) * .012))
  })

  it('暂停保留分数，半速不预支，慢帧可追平', () => {
    const clock = new ArenaClock()
    clock.sample(0, 1)
    expect(clock.sample(5, 1).ticks).toBe(0)
    clock.freeze()
    expect(clock.sample(60000, .5).ticks).toBe(0)
    expect(clock.sample(60010, .5).ticks).toBe(1)
    const total = [62010, 62010, 62010].map(t => clock.sample(t, 1).ticks)
    expect(total).toEqual([120, 120, 0])
  })

  it('停在一招之间，画面回放保留末刻后的待发输入，继续仍与无图重演同账', () => {
    const s = new ArenaSession(duelist)
    s.input({ type: 'hold', until: 'ice' })
    expect(s.snapshot().hold).toBe('ice')
    expect(s.board.hold).toBe('none')
    s.toggle()
    s.frame(0); s.frame(750)
    s.input({ type: 'point', x: .2, y: .4 })
    s.frame(1600)
    expect(s.board.mode).toBe('manual')
    s.pause()
    s.input({ type: 'guard' })
    s.frame(60000)
    const before = s.packet()
    expect(before.replay.tick).toBe(192)
    expect(before.replay.inputs.at(-1)?.tick).toBe(193)
    s.replay()
    s.input({ type: 'q' })
    for (let i = 0; i <= 100; i++) s.frame(i * 17)
    expect(s.state).toBe('paused')
    expect(s.packet()).toEqual(before)
    s.toggle()
    s.frame(70000); s.frame(70900)
    expect(s.board.tick).toBe(300)
    expect(s.packet().result).toEqual(arenaResult(replayArena(s.packet().replay)))
  })

  it('重置换层不背负上一场的刻、派生数值或帧统计', () => {
    const s = new ArenaSession(duelist)
    s.toggle()
    s.frame(0); s.frame(500)
    s.trace.record(500, 1, costs)
    s.reset({ floor: 1 })
    expect(s.board.config.attack).toBe(106)
    expect(s.telemetry()).toMatchObject({ mode: 'auto', state: 'paused', frameCount: 0, tick: 0, inputs: 0 })
  })

  it('采样分开记录实际提交耗时、帧距和峰值；不跨暂停拼接', () => {
    const trace = new FrameTrace()
    trace.record(0, 4, costs)
    trace.record(17, .5, { ...costs, swords: 0 })
    trace.breakInterval()
    trace.record(4000, 2, costs)
    expect(trace.intervalMs).toEqual([17])
    expect(trace.drawMs).toEqual([4, .5, 2])
    expect(trace.peak).toEqual(costs)
  })
})

describe('画布与运行边界', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('公共组件可独立构造，不要求真实浏览器、游戏壳或存档', () => {
    const html = renderToStaticMarkup(createElement(ArenaStage, { initial: duelist }))
    expect(html).toContain('data-floor="50"')
    expect(html).toContain('玄冥妖尊')
    expect(html).toContain('迟归')
    expect(html).toContain('data-state="paused"')
  })

  it('点地映射按 CSS 视口，不因高分屏扩大；拖出边界与摇杆对角均收束', () => {
    const rect = { width: 400, height: 240, left: 10, top: 10 } as DOMRect
    expect(groundPoint({ clientX: 10, clientY: 10 }, rect)).toEqual({ x: -10, y: -6 })
    expect(groundPoint({ clientX: 210, clientY: 130 }, rect)).toEqual({ x: 0, y: 0 })
    expect(groundPoint({ clientX: 555, clientY: 270 }, rect)).toEqual({ x: 10, y: 6 })
    const v = stickVector({ clientX: 555, clientY: 270 }, rect)
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 13)
  })

  it('先判断再画：多一笔必拒，类别预算独立', () => {
    const budget = new PaintBudget(false, false)
    for (const key of Object.keys(costs) as (keyof typeof costs)[]) {
      for (let i = 0; i < costs[key]; i++) expect(budget.take(key)).toBe(true)
      expect(budget.take(key)).toBe(false)
    }
    expect(budget.used).toEqual(costs)
  })

  it.each([[false, false, 96], [true, false, 32], [true, true, 0]] as const)(
    '渲染过载 · 窄屏 %s，静景 %s，墨粒上限 %d；预警优先，跳字避让，战报不变',
    (small, quiet, particles) => {
      vi.stubGlobal('Path2D', class {})
      const text: [string, number, number][] = []
      const drawing = {
        createRadialGradient: () => ({ addColorStop() {} }),
        fillText: (label: string, x: number, y: number) => text.push([label, x, y]),
      }
      const c = new Proxy(drawing, {
        get: (target, prop) => Reflect.get(target, prop) ?? (() => undefined),
      }) as unknown as CanvasRenderingContext2D
      const s = createArena(duelist)
      const from = { x: 4, y: 0 }, to = { x: 0, y: 0 }
      s.hazards.push({ start: 0, end: 72, shape: 'line', white: true, from, to, source: 1,
        radius: .6, damage: 720, sequence: 1 })
      s.effects = Array.from({ length: 260 }, (_, i) => ({
        kind: i < 180 ? '去' : '化解', start: 0, end: 42, from, to, radius: .65, q: false,
      }))
      s.log = Array.from({ length: 64 }, (_, i): ArenaHit => ({
        ...from, tick: 0, source: 0, target: i + 1, kind: '去', actual: 10 + i, damage: 10 + i,
        poise: 1, description: '去', phase: '常', hp: 4800, shield: 0, enemyHp: 2000, broken: false, q: false,
      }))
      const before = JSON.stringify(s)
      expect(paintArena(c, s, small, quiet)).toEqual({ ...costs, particles })
      expect(text.some(([label]) => label === '反 · 6')).toBe(true)
      const first = text.filter(([label]) => ['73', '72', '71'].includes(label))
      expect(new Set(first.map(([, , y]) => y)).size).toBe(3)
      expect(JSON.stringify(s)).toBe(before)
    })
})
