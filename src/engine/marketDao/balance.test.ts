import { describe, expect, it } from 'vitest'
import { checkCatalogue } from './audit.ts'
import { choose, playNight } from './balance.ts'
import { appraise, isHidden } from './score.ts'
import { act } from './session.ts'
import type { Session } from './types.ts'

/** Reach the actual table, rather than planting a rare item in a test session. */
function lastWatch(seed: number, route: '孤品独绝' | '连环复判') {
  const hands: Session[] = []
  const summary = playNight(seed, 1, route, (s, action) => {
    if (s.watch === 5 && action.type === 'hammer') hands.push(s)
  })
  return { summary, hands }
}

describe('千局试掌眼 · 反例与实走回放', () => {
  it('正价与流派清单齐全，起手两器不能重复算进专器门槛', () => {
    expect(checkCatalogue()).toEqual({ goods: 40, relics: 36, legends: 4, rules: 12, patterns: 8 })
  })

  it('保留程序败局：同一张案，把夜明珠前移，两件贴金古瓷反超三次满架', () => {
    let entry: Session | undefined
    const earned: number[] = []
    const result = playNight(1, 1, '孤品独绝', (s, action) => {
      if (s.watch !== 5) return
      entry ??= s
      if (action.type === 'hammer') earned.push(appraise(s, action.ids).total)
    })
    expect(result.won).toBe(false)
    expect(earned).toEqual([33372, 11088, 15264])
    if (!entry) throw Error('未到寅初')
    expect(entry.target).toBe(88000)
    expect(entry.relics[4].id).toBe('pearl')
    expect(appraise(entry, ['porcelain-2']).total).toBe(7216)
    const front = act(entry, { type: 'move', from: 4, to: 0 })
    const first = act(front, { type: 'hammer', ids: ['porcelain-2'] })
    expect(first.score).toBe(68880)
    const second = act(first, { type: 'hammer', ids: ['porcelain-1'] })
    expect(second).toMatchObject({ phase: 'won', hammers: 1, score: 110880, last: { total: 42000 } })
    expect(entry.score).toBe(0)
  })

  it('真买真排的五韵环：二十次添眼、三声复判、一次无应，不循环', () => {
    const { hands, summary } = lastWatch(417, '连环复判')
    expect(summary).toMatchObject({ won: true, own: 5, longest: 33, purchases: 5 })
    const final = hands.at(-1)!
    const action = choose(final, '连环复判')
    const result = act(final, action)
    const instrument = result.last!.beats.filter(beat => beat.kind === 'relic')
    expect(result.phase).toBe('won')
    expect(instrument.filter(b => b.label.endsWith('眼+2'))).toHaveLength(20)
    expect(instrument.filter(b => b.label === '复判')).toHaveLength(3)
    expect(instrument.filter(b => b.label === '无应')).toHaveLength(1)
    expect(result.last?.total).toBe(32618)
  })

  it('不偷看储货顺序、匣果或蒙面真价：更改被遮价值不改公开决策', () => {
    let covered = 0
    const summary = playNight(2, 1, '玉瓷清供', (s, a) => {
      if (s.phase !== 'play' || !s.rules.some(r => r.id === 'veil')) return
      const hidden = s.hand.filter(g => isHidden(s, g))
      expect(hidden).toHaveLength(2)
      if (a.type === 'hammer') {
        covered++
        expect(hidden.some(g => a.ids.includes(g.id))).toBe(false)
      }
      const changed = { ...s, seed: 9001, reserve: [...s.reserve].reverse(),
        hand: s.hand.map(g => hidden.includes(g) ? { ...g, value: 999999 } : g) }
      expect(choose(changed, '玉瓷清供')).toEqual(a)
    })
    expect(covered).toBeGreaterThan(0)
    expect(summary).toEqual(playNight(2, 1, '玉瓷清供'))
  })
})
