import { describe, expect, it } from 'vitest'
import { DEVICES, SEALS, WAVES } from '../../data/caveDao/catalog.ts'
import { setPowerMode } from '../../utils/powerProfile.ts'
import { footprint, isValidBoard, makePiece, movePiece, pieceAt, previewMove, topology } from './board.ts'
import { advanceFormation, chooseOffer, createDrill, createFormation, launch, reroll, REROLL_COST,
  stepFormation, verifiedFinish } from './formation.ts'
import { routePoint } from './route.ts'
import { fingerprint, sampleRun, schools } from './sweep.ts'
import type { FormationState } from './types.ts'

function board(...layout: [string, number][]) {
  const s = createFormation(118)
  s.pieces = layout.map(([key, cell], i) => makePiece(key, i + 1, cell))
  Object.assign(s, topology(s))
  return s
}

describe('阵器、正邻与无损调阵', () => {
  it('三十一种阵器、十四枚不重名阵印和六潮首领均有完整图鉴', () => {
    expect(new Set(DEVICES.map(d => d.key))).toHaveLength(31)
    expect(new Set(SEALS.map(d => d.name))).toHaveLength(14)
    expect(DEVICES.every(d => d.power > 0 && d.period > 0 && d.home)).toBe(true)
    expect(WAVES.map(w => w.boss).filter(Boolean)).toEqual(['general', 'demon'])
  })
  it.each([5, 6] as const)('%s 方盘：移金、闭十格环、拆环均与悬停预览同源', n => {
    const s = createFormation(1, { size: n })
    expect(s.ring).toEqual([])
    const before = JSON.stringify(s)
    const preview = previewMove(s, 2 * n, n + 1)
    expect(preview.ring).toHaveLength(10)
    expect(preview.links.filter(l => l.kind === 'ring')).toHaveLength(10)
    expect(JSON.stringify(s)).toBe(before)
    expect(movePiece(s, 2 * n, n + 1)).toBe(true)
    expect(s.links).toEqual(preview.links)
    expect(movePiece(s, n + 1, 2 * n)).toBe(true)
    expect(s.ring).toEqual([])
  })
  it('五种齐而链未闭、对角或隔行相望均不算大周天', () => {
    const s = board(['spring', 0], ['vine', 1], ['furnace', 2], ['stele', 3], ['sword', 4], ['spring', 5])
    expect(s.links.filter(l => l.kind === 'grow')).toHaveLength(4)
    expect(s.ring).toHaveLength(0)
    expect(board(['spring', 0], ['vine', 6]).links).toHaveLength(0)
    expect(board(['spring', 0], ['furnace', 1]).links).toEqual([{ kind: 'clash', from: 0, to: 1 }])
  })
  it('换位不花费、同器同阶才合星、三阶封顶', () => {
    const s = board(['spring', 0], ['vine', 1], ['spring', 3], ['spring', 4])
    expect(previewMove(s, 0, 1).action).toBe('swap')
    expect(movePiece(s, 0, 1)).toBe(true)
    expect(pieceAt(s, 0)?.key).toBe('vine')
    expect(movePiece(s, 1, 3)).toBe(true)
    expect(pieceAt(s, 3)?.star).toBe(2)
    expect(previewMove(s, 3, 4).action).toBe('swap')
    pieceAt(s, 3)!.star = 3
    pieceAt(s, 4)!.star = 3
    expect(previewMove(s, 3, 4).action).toBe('swap')
    expect(s.beads).toBe(5)
  })
  it('已合并的升星对象会重新题签，剩余三选一不中断', () => {
    const s = createFormation(81)
    const target = s.pieces.find(p => String(p.id) === s.offers[2].key)!
    const into = s.pieces.find(p => p !== target && p.key === target.key)!
    expect(movePiece(s, target.cell, into.cell)).toBe(true)
    expect(s.offers[2].key).not.toBe(String(target.id))
    expect(chooseOffer(s, 2)).toBe(true)
  })
  it('四格奇观抓住右下角拖动，盘外、多个阻挡和拖动中碰撞不损阵器', () => {
    const s = board(['mirror', 0], ['stele', 8], ['vine', 9])
    expect(footprint(5, 4, 2)).toEqual([])
    expect(pieceAt(s, 6)?.cell).toBe(0)
    const before = JSON.stringify(s)
    for (const bad of [-1, 3, 25, 9, 1.5, Infinity]) expect(movePiece(s, 6, bad)).toBe(false)
    expect(JSON.stringify(s)).toBe(before)
    expect(movePiece(s, 6, 12)).toBe(true)
    expect(pieceAt(s, 12)?.cell).toBe(6)
    expect(isValidBoard(s)).toBe(true)
  })
  it('四格奇观八处边缘各纳一次光，对角不充能', () => {
    const s = board(['mirror', 6], ...[1, 2, 5, 8, 10, 13, 16, 17, 0].map(x => ['vine', x] as [string, number]))
    expect(s.links.filter(l => l.to === 6 && l.kind === 'charge')).toHaveLength(8)
    launch(s)
    stepFormation(s, 110)
    expect(s.stats.beams).toBeGreaterThan(0)
    expect(s.stats.coreBeams).toBe(0)
  })
  it('只许一次小额重抽，一张玉简只可用一次，悬置不越界', () => {
    const s = createFormation(184)
    const old = s.offers
    expect(reroll(s)).toBe(true)
    expect(old).not.toEqual(s.offers)
    expect(reroll(s)).toBe(false)
    expect(s.beads).toBe(5 - REROLL_COST)
    expect(chooseOffer(s, 0)).toBe(true)
    expect(chooseOffer(s, 1) || reroll(s) || movePiece(s, -1, 36)).toBe(false)
    expect(s.pending).not.toBeNull()
    expect(movePiece(s, -1, 0)).toBe(true)
    expect(s.pending).toBeNull()
    expect(launch(s)).toBe(true)
    expect(launch(s) || movePiece(s, 0, 4) || chooseOffer(s, 0)).toBe(false)
  })
})

describe('六潮、真实节拍与折光', () => {
  it('四面同道环山一周，各自回到入口；有限且不越外环', () => {
    for (let gate = 0; gate < 4; gate++) {
      const a = routePoint(gate, .1)
      const b = routePoint(gate, .87)
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-10)
      for (let i = 0; i <= 100; i++) {
        const p = routePoint(gate, i / 100)
        expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(1.25)
      }
    }
  })
  it('每波调阵十五秒、迎潮十五秒；超时入位不会替玩家解环', () => {
    const s = createFormation(42)
    stepFormation(s, 299)
    expect(s.remaining).toBe(1)
    expect(s.phase).toBe('arrange')
    stepFormation(s)
    expect(s.phase).toBe('battle')
    expect(s.pending).toBeNull()
    expect(s.ring).toHaveLength(0)
    stepFormation(s, 300)
    expect(s).toMatchObject({ tick: 600, phase: 'arrange', wave: 2, cleared: 1, picked: false, remaining: 300 })
    stepFormation(s, 3000)
    expect(s.tick).toBe(3600)
    expect(verifiedFinish(s, s.bonus)).toEqual(s)
  })
  it('双速跨过最后一息后不侵吞下一潮布阵时间', () => {
    const s = createFormation(64)
    launch(s)
    const left = advanceFormation(s, 7_577, 2, 0)
    expect(s).toMatchObject({ phase: 'arrange', wave: 2, remaining: 299, tick: 301 })
    expect(left).toBe(27)
  })
  it('每七十步引青雷，炎藤引爆、地裂、穿甲与回潮并非面板倍率', () => {
    const s = createFormation(42, { cores: 1, secondCores: 1 })
    movePiece(s, 10, 6)
    launch(s)
    const lightning: number[] = []
    for (let i = 0; i < 300; i++) {
      const old = s.stats.thunder
      stepFormation(s)
      if (s.stats.thunder > old) lightning.push(s.tick)
    }
    expect(lightning.length).toBeGreaterThan(0)
    expect(lightning.every(t => t % 70 === 0)).toBe(true)
    for (const value of [s.stats.vines, s.stats.detonations, s.stats.rifts, s.stats.pierces, s.stats.tides,
      s.stats.charges, s.stats.coreBeams]) expect(value).toBeGreaterThan(0)
  })
  it('每折演练可从头进入，静置不超时，迷你潮十秒结束并亲见折光', () => {
    const a = createDrill(1), b = createDrill(2)
    stepFormation(a, 500)
    expect(a.tick).toBe(0)
    expect(movePiece(a, 2, 7)).toBe(true)
    expect(movePiece(b, 22, 17)).toBe(true)
    expect(a.links.some(l => l.kind === 'grow')).toBe(true)
    expect(b.links.filter(l => l.kind === 'grow')).toHaveLength(4)
    for (const step of [3, 4] as const) {
      const s = createDrill(step)
      if (step === 4) expect(movePiece(s, 7, 13)).toBe(true)
      launch(s)
      stepFormation(s, 200)
      expect(s).toMatchObject({ tick: 200, phase: 'won', hp: 100 })
      expect(s.stats.kills).toBe(19)
      if (step === 4) expect(s.stats.coreBeams).toBeGreaterThan(0)
      expect(verifiedFinish(s, s.bonus)).toBeNull()
    }
  })
  it('四种流派可凭实际三选一打满六潮，非雷流不借环', () => {
    for (const style of schools.slice(0, 4)) {
      let done: FormationState | undefined
      for (let seed = 1; seed <= 8 && !done; seed++) {
        const { s } = sampleRun(seed, style)
        if (s.phase === 'won') done = s
      }
      expect(done?.cleared, style).toBe(6)
      expect(!!done?.stats.thunder, style).toBe(style === '周天雷劫')
      expect(verifiedFinish(done!, done!.bonus)).not.toBeNull()
    }
  })
  it('三档实绘节拍与两种行速的全波次战果摘要完全一致', async () => {
    const rows = []
    try {
      for (const mode of ['rich', 'eco', 'still'] as const) {
        for (const speed of [1, 2] as const) rows.push(await fingerprint(mode, speed))
      }
      expect(new Set(rows.map(row => row.sha256))).toHaveLength(1)
      expect(rows[0].sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(rows.every(row => row.ticks === 1800)).toBe(true)
      expect(rows[0].paints).toBeGreaterThan(rows.at(-1)!.paints)
    } finally { setPowerMode(null) }
  })
})
