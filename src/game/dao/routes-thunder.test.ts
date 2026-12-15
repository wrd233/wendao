import { describe, expect, it } from 'vitest'
import { rehearseThunder, suggestThunder, THUNDER_AXES, THUNDER_HITS } from '../heaven'
import { findNine } from './index'

describe('F3 / R1 • 同一击的判定与消耗', () => {
  it('身、地、时已解的八种组合与天门零援试算一致', () => {
    for (let bits = 0; bits < 8; bits++) {
      const solved = THUNDER_AXES.filter((_, i) => bits & (1 << i))
      const setup = { realm: 'r10.2', full: true, spirit: 32_400, quenches: 0, proof: 'event:三变', solved }
      const mask = THUNDER_HITS.reduce((n, hit, i) => solved.includes(hit.change) ? n | (1 << i) : n, 0)
      const { best } = findNine(mask)
      const answer = suggestThunder(setup)
      if (!answer) {
        expect(best).toBeNull()
        continue
      }
      const preview = rehearseThunder(setup, answer)
      expect(preview.steps).toHaveLength(9)
      expect(best).toMatchObject({
        sequence: answer.join(''), resistance: preview.hp, remaining: preview.remaining,
      })
    }
  })

  it('旧接口逐击掩码仍可只缺第一击或末击；合法序列数相同，但余量不同', () => {
    expect(findNine(510)).toEqual({
      legal: 4787, passed: 7,
      best: { sequence: '引承承引消引引引引', resistance: [2, 3, 4], least: 2, remaining: 0, total: 9 },
    })
    expect(findNine(255)).toEqual({ legal: 4787, passed: 0, best: null })
  })

  it('拒绝非整数及九位之外的已解位，不做截断', () => {
    for (const mask of [-1, 0.5, 512, NaN]) expect(() => findNine(mask)).toThrow('九劫知变范围无效')
  })
})
