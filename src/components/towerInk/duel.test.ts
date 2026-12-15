import { describe, expect, it } from 'vitest'
import { createInitialState } from '../../engine/saveEngine'
import { makeInkSetup } from '../../engine/towerFusion'
import { createArena, queueInput, stepArena } from '../../engine/towerInk'
import { badges, overlaps } from './badges'
import { ArenaClock, DRAW_CAPS, PaintBudget } from './clock'
import { signal, urgent } from './signal'
import { layout, projection } from './view'

const fight = (floor = 5) =>
  createArena(makeInkSetup(createInitialState(888), { form: 'sword', stance: 'A', auto: false }, floor))

describe('墨纸随画幅，不随画幅改判', () => {
  it.each([[1280, 800], [390, 844], [320, 568], [844, 390]])('%i × %i 的点地、拖动与逻辑坐标互逆', (width, height) => {
    const { view, ground, left, top, scale } = layout(width, height)
    const p = { x: 3.2, y: -4.5 }
    const restored = ground(left + view.px(p) * scale, top + view.py(p) * scale)
    expect(restored.x).toBeCloseTo(p.x, 10)
    expect(restored.y).toBeCloseTo(p.y, 10)
    expect(view.direction(1, -1)).toEqual(width > height ? { x: 1, y: -1 } : { x: 1, y: 1 })
  })

  it.each([30, 60, 90, 120, 144])('%i Hz 下同一秒走 120 刻，暂停时间不追赶，快速屏只绘 60 帧', rate => {
    const clock = new ArenaClock()
    clock.sample(0, 1)
    let ticks = 0, frames = 0
    for (let i = 1; i <= rate; i++) {
      const step = clock.sample(i * 1000 / rate, 1)
      ticks += step.ticks
      frames += Number(step.draw)
    }
    expect(ticks).toBe(120)
    expect(frames).toBe(Math.min(rate, 60))
    clock.freeze()
    expect(clock.sample(40000, 1).ticks).toBe(0)
    expect(clock.sample(40050, 1).ticks).toBe(6)
  })

  it('初层纵阵六条血量互不相压；横竖屏均不埋入人物', () => {
    const s = fight(1)
    for (const small of [false, true]) {
      const { bars, reserved } = badges(projection(small), s, s.enemies, small)
      expect(bars.filter(Boolean)).toHaveLength(6)
      const bodies = reserved.slice(0, 7)
      for (const m of bars) {
        if (!m) continue
        expect(bodies.some(body => overlaps(m.box, body))).toBe(false)
        expect(bars.some(other => other && other !== m && overlaps(other.box, m.box))).toBe(false)
      }
    }
  })

  it('描画预算在落笔前决定；减动完全不绘墨粒', () => {
    for (const small of [false, true]) for (const quiet of [false, true]) {
      const budget = new PaintBudget(small, quiet)
      for (const key of Object.keys(DRAW_CAPS) as (keyof typeof DRAW_CAPS)[]) {
        let accepted = 0
        for (let n = 0; n < 300; n++) accepted += Number(budget.take(key))
        const expected = key === 'particles' && (small || quiet) ? quiet ? 0 : 32 : DRAW_CAPS[key]
        expect(accepted).toBe(expected)
        expect(budget.used[key]).toBe(accepted)
      }
    }
  })

  it('画上白尖、上方提示和化解手势共享 29 刻窗口，不劝已经移出险处的人出手', () => {
    const s = stepArena(fight(), 216)
    const h = urgent(s)!
    expect(signal(s, h)).toMatchObject({ mark: '白尖', cue: '白尖将至', hot: '' })
    stepArena(s, 60)
    expect(signal(s, h).hot).toBe('')
    stepArena(s)
    expect(signal(s, h)).toEqual({ mark: '化解', cue: '此刻化解', hot: 'guard' })
    queueInput(s, { type: 'guard' })
    stepArena(s)
    expect(signal(s, h).hot).toBe('')
    stepArena(s, 28)
    expect(urgent(s)).toBeUndefined()
    expect(s.tally.counters).toBe(1)
    const side = stepArena(fight(), 216)
    queueInput(side, { type: 'move', x: 0, y: 1 })
    stepArena(side, 61)
    expect(signal(side, urgent(side)!)).toMatchObject({ cue: '已离险处', hot: '' })
  })
})
