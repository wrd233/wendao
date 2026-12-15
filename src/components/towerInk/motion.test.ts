import { describe, expect, it } from 'vitest'
import { createInitialState } from '../../engine/saveEngine'
import { makeInkSetup, type InkSetup } from '../../engine/towerFusion'
import { createArena, inkResult, queueInput, runInkDuel, stepArena } from '../../engine/towerInk'
import { badges, overlaps, wounds } from './badges'
import { ArenaClock } from './clock'
import { parting } from './figures'
import { brushTime, HealthWake, InkMotion } from './motion'
import { signal } from './signal'
import { layout, projection } from './view'

function duel(form: InkSetup['form'] = 'sword', auto = false) {
  const s = createArena(makeInkSetup(createInitialState(888), { form, stance: 'A', auto }, 5))
  const ink = new InkMotion(s)
  const step = () => {
    stepArena(s)
    ink.observe(s)
  }
  return { s, ink, step }
}

describe('纸上有余势，脚下不改判', () => {
  it('分秒余量可插值，切后台不追时也不抹掉半刻', () => {
    const clock = new ArenaClock()
    clock.sample(0, 1)
    expect(clock.sample(12.5, 1)).toMatchObject({ ticks: 1, alpha: .5 })
    clock.freeze()
    expect(clock.sample(90000, 1)).toMatchObject({ ticks: 0, alpha: .5 })
    expect(clock.sample(90012.5, 1)).toMatchObject({ ticks: 2, alpha: 0 })
    expect(clock.sample(95000, 1)).toMatchObject({ ticks: 120, alpha: 1 })
  })

  it('横竖屏同一半刻衣身在两足印中间；停步有余势，减动只呈现真实站位', () => {
    const { s, ink, step } = duel()
    const x = s.player.x
    queueInput(s, { type: 'move', x: 1, y: 0 })
    step()
    const distance = (s.player.x - x) * 40
    expect(distance).toBeGreaterThan(0)
    const landscape = projection(false)
    const body = ink.frame(landscape, s.tick, .5, false).actors[0]
    expect(body.dx).toBeCloseTo(-distance / 2, 9)
    expect(ink.frame(projection(true), s.tick, .5, false).actors[0].dy).toBeCloseTo(distance / 2, 9)
    const position = s.player.x
    queueInput(s, { type: 'move', x: 0, y: 0 })
    step()
    expect(s.player.x).toBe(position)
    const after = ink.frame(landscape, s.tick, .5, false).actors[0]
    expect(after.lean).toBeGreaterThan(0)
    expect(after.lean).toBeLessThan(body.lean)
    expect(ink.frame(landscape, s.tick, .5, true).actors).toHaveLength(0)
  })

  it('损血立现，白条延留十四刻再追上；回血、连伤和新关不串旧血', () => {
    const hp = new HealthWake()
    hp.follow(3, .72)
    hp.follow(17, .72)
    expect(hp).toMatchObject({ now: .72, trail: 1 })
    hp.follow(33, .72)
    expect(hp.trail).toBeCloseTo(.79, 9)
    hp.follow(34, .4)
    expect(hp.trail).toBeCloseTo(.79, 9)
    hp.follow(72, .66)
    expect(hp.trail).toBeGreaterThanOrEqual(.66)
    hp.follow(80, .7)
    expect(hp).toMatchObject({ now: .7, trail: .7 })
    expect(duel().ink.crowd).toMatchObject({ now: 1, trail: 1 })
  })

  it('白尖仍落在第 306 刻；化解顿五刻只停画笔，伤势回弹后追齐逻辑', () => {
    const { s, ink, step } = duel()
    const view = projection(false)
    for (let i = 0; i < 277; i++) step()
    const locked = structuredClone(s.hazards[0])
    expect(signal(s, locked).hot).toBe('guard')
    queueInput(s, { type: 'guard' })
    step()
    expect(s.hazards[0]).toEqual(locked)
    for (let i = 0; i < 28; i++) step()
    expect(s.tick).toBe(306)
    expect(s.tally.counters).toBe(1)
    expect(ink.crowd.trail).toBeGreaterThan(ink.crowd.now)
    const contact = ink.frame(view, 306, 1, false)
    expect(contact.actors[1].flash).toBe(true)
    expect(contact.actors[1].dx).toBeGreaterThan(0)
    queueInput(s, { type: 'move', x: 0, y: 1 })
    for (let i = 0; i < 5; i++) step()
    expect(s.tick).toBe(311)
    expect(s.player.y).toBeGreaterThan(0)
    expect(ink.frame(view, s.tick, 1, false).time).toBe(306)
    expect(ink.frame(view, s.tick, 1, true).time).toBe(311)
    expect(brushTime(326, 306)).toBe(326)
  })

  it('极闪至多留下五个确实走过的影子，停留有界，减动无影但保留缓冲条', () => {
    const { s, ink, step } = duel()
    queueInput(s, { type: 'dash' })
    const marks = []
    for (let i = 0; i < 17; i++) {
      step()
      if (i % 4 === 0) marks.push(s.player.x)
    }
    expect(ink.echoes.map(e => e.x)).toEqual(marks)
    const reduced = ink.frame(projection(true), s.tick, .7, true)
    expect(reduced.echoes).toHaveLength(0)
    expect(reduced.health[0].hp.trail).toBe(1)
    for (let i = 0; i < 27; i++) step()
    expect(ink.echoes).toHaveLength(0)
  })

  it.each(['sword', 'blade', 'thunder', 'gu', 'star'] as const)('%s 实时采样与原始输入重放逐项相同', form => {
    const { s, ink, step } = duel(form, true)
    const view = projection(true)
    queueInput(s, { type: 'hold', hold: true })
    while (s.status === 'running') {
      if (s.tick === 155) queueInput(s, { type: 'move', x: 0, y: .8 })
      if (s.tick === 180) queueInput(s, { type: 'dash' })
      if (s.tick === 210) queueInput(s, { type: 'mode', mode: 'auto' })
      if (s.tick === 400) queueInput(s, { type: 'art' })
      step()
      if (s.tick % 2 === 0) ink.frame(view, s.tick, .375, s.tick % 16 === 0)
    }
    const result = inkResult(s)
    expect(result.tape?.[0]).toEqual({ tick: 1, input: { type: 'hold', hold: true } })
    expect(JSON.stringify(result)).toBe(JSON.stringify(runInkDuel(s.setup, result.tape)))
  })

  it.each([[390, 720, 144], [1280, 670, 112], [844, 280, 76], [320, 448, 118]])(
    '手指区在 %i × %i 完整战场下方', (width, height, pad) => {
      const { view, scale, top } = layout(width, height)
      expect(top + view.height * scale).toBeLessThanOrEqual(height - pad + 1e-7)
    })
})

describe('群伤归笔，不遮白尖', () => {
  const opening = (form: InkSetup['form'] = 'blade') =>
    createArena(makeInkSetup(createInitialState(888), { form, stance: 'A', auto: true }, 1))

  it.each([true, false])('溪径六身：同刻四记收山只落一笔，后来的劈不把它挤到脚下。竖屏 %s', portrait => {
    const s = opening()
    const view = projection(portrait)
    const read = () => {
      const present = s.enemies.filter(e => e.hp > 0)
      const { reserved } = badges(view, s, present, portrait)
      const marks = wounds(view, s, reserved, portrait, false, s.tick)
      for (const mark of marks) {
        expect(reserved.some(b => overlaps(b, mark))).toBe(false)
        expect(marks.some(other => other !== mark && overlaps(other, mark))).toBe(false)
        expect(mark.y).toBeLessThan(view.py(s.player))
      }
      return marks
    }
    stepArena(s, 43)
    expect(s.log.filter(h => h.kind === '收山')).toHaveLength(4)
    const start = read()
    expect(start.map(m => m.text)).toEqual(['148', '29'])
    stepArena(s, 40)
    const later = read()
    expect(later.map(m => m.text)).toEqual(['10', '148'])
    if (portrait) expect(later[1].x).toBe(start[0].x)
  })

  it('同刻敌我不混：护住的部分不算，自身用负号；无空处时保留危险标记', () => {
    const s = stepArena(opening(), 43)
    const view = projection(true)
    for (const actual of [3, 4]) {
      s.log.push({ ...s.log.at(-1)!, target: 0, source: 2, x: s.player.x, y: s.player.y,
        kind: '来', q: false, damage: 90, actual })
    }
    const before = structuredClone(s.log)
    const { reserved } = badges(view, s, s.enemies, true)
    const marks = wounds(view, s, reserved, true, true, s.tick)
    expect(marks.map(m => m.text)).toEqual(['−7', '148', '29'])
    const blocked = [{ x: 240, y: 400, w: 240, h: 400 }]
    expect(wounds(view, s, blocked, true, false, s.tick)).toEqual([])
    expect(s.log).toEqual(before)
  })

  it('第 53 刻林道错身，只分肩，不改地面落点', () => {
    const s = stepArena(opening('sword'), 53)
    const view = projection(true)
    const before = structuredClone(s.enemies)
    const lean = s.enemies.map(e => parting(view, e, s.enemies))
    expect(lean[2]).toBeGreaterThan(0)
    expect(lean[3]).toBeLessThan(0)
    expect(lean.every(n => Math.abs(n) * 40 <= 10)).toBe(true)
    expect(s.enemies).toEqual(before)
  })
})
