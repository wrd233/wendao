import { describe, expect, it } from 'vitest'
import { schools } from '../../data/marketDao/poker.ts'
import { checkCatalogue, runLane } from './pokerAudit.ts'
import { act, newSession } from './pokerSession.ts'
import { nextAction, playNight } from './pokerSweep.ts'
import type { Action, Score, Session } from './pokerTypes.ts'

describe('鬼市五更 · 真实构筑回放', () => {
  it('配对同一组连续种子，六路各有机制见证，双复刻来自实购五席而非借器', () => {
    expect(checkCatalogue()).toMatchObject({ cards: 52, patterns: 11 })
    const lane = runLane(1, 3)
    expect(lane.games).toBe(24)
    expect(lane.copies).toMatchObject({ plan: '同花改色', seed: 1, orders: 120, mutual: 6, self: 24, dangling: 24 })
    for (const plan of schools) {
      const row = lane.stats.find(r => r.plan === plan)!
      expect(row.signatureWins, plan).toBeGreaterThan(0)
      expect(row.recognized).toBeGreaterThanOrEqual(row.signatureWins)
      expect(row.wins + row.losses.reduce((n, v) => n + v, 0)).toBe(3)
    }
    for (const control of lane.stats.slice(schools.length)) {
      expect(control.wins).toBe(0)
      expect(control.casts).toBeGreaterThan(0)
      expect(control.swaps).toBeGreaterThan(0)
    }
  })

  it('两组盲打都先换牌、改色、化骨；仅改焚毁端点，不虚耗槌数', () => {
    function opening(plan: '盲打' | '留色对照') {
      let s = newSession(1, 1)
      const steps: Action[] = []
      for (let i = 0; i < 4; i++) {
        const a = nextAction(s, plan)
        steps.push(a)
        if (i === 2) expect(a).toEqual({
          type: 'cast', slot: 0,
          ids: (plan === '盲打' ? s.hand.slice(0, 2) : s.hand.slice(-2)).map(c => c.id),
        })
        s = act(s, a)
      }
      expect(steps.map(a => a.type)).toEqual(['swap', 'cast', 'cast', 'hammer'])
      expect(s.stock).toHaveLength(50)
      expect(s.hits).toBe(1)
      return steps
    }
    const left = opening('盲打')
    const right = opening('留色对照')
    expect(left.slice(0, 2)).toEqual(right.slice(0, 2))
    expect(left[2]).not.toEqual(right[2])
  })

  it('不窥未来摸牌、碎金或暗匣；独立重放第四更四尊连响的精确结算', () => {
    const plan = '尊阶复判'
    let replay = newSession(225, 1, [], plan)
    let final: Session | undefined
    const strikes: Score[] = []
    const night = playNight(225, 1, plan, (s, action, next) => {
      const changed = { ...s, seed: 901, reserve: [...s.reserve].reverse() }
      expect(nextAction(changed, plan)).toEqual(action)
      replay = act(replay, action)
      if (action.type === 'hammer') strikes.push(replay.last!)
      final = next
    })
    expect(replay).toEqual(final)
    expect(night).toMatchObject({ won: true, best: 601_332_022, school: plan })
    const peak = strikes.reduce((a, b) => a.total > b.total ? a : b)
    expect(peak).toMatchObject({ pattern: '四条', base: 600, eye: 1_002_220.0369 })
    expect(peak.beats).toHaveLength(44)
    expect(BigInt(peak.total)).toBe(600n * 10_022_200_369n / 10_000n)
    expect(strikes.every(score => Number.isSafeInteger(score.total))).toBe(true)
  })
})
