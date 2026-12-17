import { describe, expect, it } from 'vitest'
import { FORMATION_ACTS, LESSONS } from '../../../data/caveDao/story'
import { footprint, inputLog, movePiece, pieceAt, previewMove } from '../../../engine/caveDao/board'
import { chooseOffer, createDrill, createFormation, launch, stepFormation, verifiedFinish } from '../../../engine/caveDao/formation'
import { cellStyle, followsLesson, landing, loupePosition, nameAt, nextCell, reaction } from './formationHands'
import { cellPoint, formationLayout } from './formationProjection'

describe('指下有阵，手外有镜', () => {
  for (const size of [5, 6] as const) {
    it(size + ' 方阵 · 从奇观四角起拖均落回同一块四格地，左上越界不串行', () => {
      for (const [width, height] of [[390, 844], [1280, 800]]) {
        const l = formationLayout(width, height, size)
        const first = size + 1, last = (size - 1) ** 2 - 1
        for (const grip of footprint(size, first, 2)) {
          const at = cellPoint(l, last + grip - first)
          expect(landing(l, at, grip, first)).toBe(last)
          expect(landing(l, at, -1, -1)).toBe(last + grip - first)
        }
        expect(landing(l, cellPoint(l, size * 2), first + 1, first)).toBeNull()
        expect(landing(l, cellPoint(l, 1), first + size, first)).toBeNull()
        expect(landing(l, { x: 0, y: height }, first, first)).toBeNull()
      }
    })

    it(size + ' 方阵 · 触点可达，指镜与最远一排留缝，箭键不越界', () => {
      for (const [width, height] of [[390, 844], [1280, 800]]) {
        const l = formationLayout(width, height, size)
        for (let i = 0; i < size ** 2; i++) {
          const tile = cellStyle(l, i)
          const lens = loupePosition(l, cellPoint(l, i))
          expect(Math.min(tile.width, tile.height)).toBeGreaterThanOrEqual(44)
          expect(tile.top - lens.y).toBeGreaterThanOrEqual(20)
          expect(lens.x - 124).toBeGreaterThanOrEqual(0)
          expect(lens.x + 124).toBeLessThanOrEqual(width)
        }
      }
      expect(nextCell(size - 1, 'ArrowRight', size)).toBe(size - 1)
      expect(nextCell(size, 'ArrowLeft', size)).toBe(size)
      expect(nextCell(0, 'ArrowUp', size)).toBe(0)
      expect(nextCell(size ** 2 - 1, 'ArrowDown', size)).toBe(size ** 2 - 1)
      expect(nameAt(nextCell(1, 'ArrowDown', size), size)).toBe('二行二列')
    })

    it(size + ' 方阵 · 试移不落子，合环与断环各有明确预告', () => {
      const game = createFormation(12, { size })
      const before = structuredClone(game)
      const from = size * 2, to = size + 1
      const plan = previewMove(game, from, to)
      expect(reaction(game, plan, to)).toContain('引青雷')
      expect(game).toEqual(before)
      expect(inputLog(game)).toEqual([])
      expect(movePiece(game, from, to)).toBe(true)
      expect(game.ring).toEqual(plan.ring)
      expect(reaction(game, previewMove(game, to, from), from)).toContain('周天将断')
    })
  }

  it('双环交叠，增减一脉时不误报落雷消失；松手之前不消耗玉简', () => {
    const game = createFormation(3175470272, { size: 6, cores: 1 })
    expect(movePiece(game, 12, 7)).toBe(true)
    const trial = structuredClone(game)
    expect(chooseOffer(trial, 0)).toBe(true)
    const plan = previewMove(trial, -1, 8)
    expect(game.picked).toBe(false)
    expect(game.pending).toBeNull()
    expect(plan.ring.length).toBeGreaterThan(game.ring.length)
    expect(reaction(game, plan, 8)).toContain('添一脉')
    expect(movePiece(trial, -1, 8)).toBe(true)
    expect(reaction(trial, previewMove(trial, 8, 35), 35)).toContain('仍在')
  })
})

describe('聚光演练所说的每一步，对应真实借阵', () => {
  it('从第一盏泉到一整条相生链，错误手势不能抢答', () => {
    for (const step of [1, 2] as const) {
      const game = createDrill(step), { from, to, cells } = LESSONS[step]
      expect(cells).toContain(from)
      expect(cells).toContain(to)
      expect(followsLesson(step, from, to)).toBe(true)
      expect(followsLesson(step, to, from)).toBe(false)
      expect(followsLesson(step, from, to + 1)).toBe(false)
      expect(pieceAt(game, from)?.key).toBe(step === 1 ? 'spring' : 'furnace')
      expect(movePiece(game, from, to)).toBe(true)
      expect(game.links.filter(l => l.kind === 'grow')).toHaveLength(step === 1 ? 1 : 4)
      expect(inputLog(game)).toBeUndefined()
    }
  })

  it('各看十秒，正反换位同价，演练永远没有结算凭证', () => {
    const formal = createFormation(721), untouched = structuredClone(formal)
    for (const step of [3, 4] as const) {
      const game = createDrill(step)
      if (step === 4) {
        const { from, to } = LESSONS[step], pearls = game.beads
        expect(followsLesson(step, to, from)).toBe(true)
        expect(movePiece(game, to, from)).toBe(true)
        expect(game.beads).toBe(pearls)
      }
      expect(launch(game)).toBe(true)
      stepFormation(game, 200)
      expect(game.phase).toBe('won')
      expect(game.stats.kills).toBeGreaterThan(0)
      if (step === 4) expect(game.stats.coreBeams).toBeGreaterThan(0)
      else expect(game.stats.blazes).toBeGreaterThan(0)
      expect(verifiedFinish(game, game.bonus)).toBeNull()
    }
    expect(formal).toEqual(untouched)
  })

  it('三折都是纯叙事，展卷、略过没有分支奖励', () => {
    expect(FORMATION_ACTS.map(act => act.id)).toEqual([1, 2, 3])
    for (const act of FORMATION_ACTS) {
      expect(act.beats.length).toBeGreaterThanOrEqual(8)
      expect(act.beats.some(b => b.speaker === '阿生')).toBe(true)
      expect(act.beats.some(b => b.speaker === '你')).toBe(true)
      for (const beat of act.beats) expect(beat.text).not.toMatch(/[a-z]/i)
    }
  })
})
