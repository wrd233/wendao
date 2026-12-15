import { describe, expect, it } from 'vitest'
import {
  DAOS, PAIRS, pairRule, reviewFusion, openSwordArray, advanceSwordArray, compositionIssues,
  type BodyPlan, type Fusion, type SwordArray,
} from './index'

const available: BodyPlan = {
  r: 8, main: '剑', anchor: true, tiers: Object.fromEntries(DAOS.map(d => [d, 5])),
  uses: [
    { kind: '权柄', dao: '剑', key: '护津', target: '渡口', level: 4 },
    { kind: '权柄', dao: '阵', key: '旧阵', target: '旧岸', level: 4 },
    { kind: '借', dao: '星', key: '借宿', channel: '斗', target: '护津', level: 2 },
  ],
}
const bound: Fusion = {
  path: '剑', partner: '阵', kind: '改法', body: available,
  facts: ['真回锋', '实地旗眼'], origin: 'event:渡口', willing: true, resource: '实物与实效',
}
const back = { kind: '回', real: true, touches: true, strength: 80, guardPercent: 100 } as const
function three(state: SwordArray) {
  return advanceSwordArray(advanceSwordArray(advanceSwordArray(state, back).state, back).state, back)
}

describe('F4 / G2 • 交接的来路与去处', () => {
  it('21 对都能双向用，方向改变问的问题也改变，少一个现场条件不成立', () => {
    expect(PAIRS).toHaveLength(21)
    expect(new Set(PAIRS.map(p => p.left + p.right)).size).toBe(21)
    for (const a of DAOS) for (const b of DAOS) {
      if (a === b) continue
      const rule = pairRule(a, b)
      expect(rule.change).not.toBe(pairRule(b, a).change)
      const proposal: Fusion = { ...bound, path: a, partner: b, body: {
        ...available, main: a, uses: [{ kind: '权柄', key: a, dao: a }, { kind: '权柄', key: b, dao: b }],
      }, facts: rule.requires }
      expect(reviewFusion(proposal).ok).toBe(true)
      expect(reviewFusion({ ...proposal, facts: rule.requires.slice(1) }).ok).toBe(false)
      expect(reviewFusion({ ...proposal, resource: '宗门人数' }).ok).toBe(false)
      expect(reviewFusion({ ...proposal, resource: '经营总产' }).ok).toBe(false)
      expect(reviewFusion({ ...proposal, willing: false }).ok).toBe(false)
    }
  })
  it('成品普通配合无需立道；动到原理另查兼修、承载和明确来路', () => {
    const noBody = { ...available, main: null, uses: [], tiers: {} }
    expect(reviewFusion({ ...bound, kind: '成品', body: noBody }).ok).toBe(true)
    expect(reviewFusion({ ...bound, body: noBody }).ok).toBe(false)
    expect(reviewFusion({ ...bound, body: { ...available, r: 6 } }).ok).toBe(false)
    expect(reviewFusion(bound).capacity.used).toBe(5)
    expect(() => openSwordArray('太乙归元', { ...bound, facts: ['真回锋'] }, 480)).toThrow()
    expect(() => openSwordArray('周天无极', { ...bound, kind: '成品', body: noBody }, 480)).toThrow()
    expect(reviewFusion({ ...bound, body: { ...available, uses: [
      available.uses[0], { dao: '阵', kind: '定法', key: '旧旗', sealed: true }, available.uses[2],
    ] } }).capacity.used).toBe(3)
  })
  it('太乙第三回取蓄量，照实抵抗。失眼散失，仿影和衍生不生真回', () => {
    const s = openSwordArray('太乙归元', bound, 480)
    const first = advanceSwordArray(s, back)
    expect(first).toMatchObject({ strike: 288, state: { held: 96, returns: 1 }, released: 0 })
    const second = advanceSwordArray(first.state, back)
    expect(advanceSwordArray(second.state, { ...back, guardPercent: 24 })).toMatchObject({
      strike: 288, released: 69.12, state: { held: 0, returns: 0 },
    })
    expect(advanceSwordArray(second.state, { ...back, touches: false })).toMatchObject({
      strike: 288, released: 0, state: { held: 0, returns: 0 },
    })
    expect(advanceSwordArray(first.state, { ...back, real: false }).state).toEqual(first.state)
    expect(three(s).released).toBe(288)
  })
  it('周天只抵近击，返还不超实抵，满三暂停分出', () => {
    const first = advanceSwordArray(openSwordArray('周天无极', bound, 480), back)
    const incoming = { kind: '受', amount: 31, close: true, guardPercent: 100 } as const
    expect(advanceSwordArray(first.state, { ...incoming, close: false })).toMatchObject({ blocked: 0, released: 0 })
    expect(advanceSwordArray(first.state, incoming)).toMatchObject({ blocked: 31, released: 31, state: { held: 0 } })
    expect(advanceSwordArray(first.state, { ...incoming, amount: 99 })).toMatchObject({ blocked: 48, released: 48 })
    const full = three(openSwordArray('周天无极', bound, 480))
    expect(advanceSwordArray(full.state, back)).toMatchObject({ strike: 384, state: { held: 288, returns: 3 } })
    expect(advanceSwordArray(full.state, { kind: '撤眼' }).state.held).toBe(0)
  })
  it('不许在同一原发上套娃，验锁定条件、来源与分流', () => {
    const base = { principle: '归一', source: '双流', conditions: 3, recalled: 1, releases: 3, pending: false }
    expect(compositionIssues([base])).toEqual([])
    expect(compositionIssues([base, base])).toContain('同源重复')
    expect(compositionIssues([{ ...base, conditions: 4, recalled: 2 }])).toContain('条件过多')
    expect(compositionIssues([{ ...base, releases: 4 }])).toContain('分流过多')
    expect(compositionIssues([{ ...base, pending: true }, { ...base, pending: true, principle: '咫尺' }])).toContain('迟发相争')
    expect(compositionIssues(Array(4).fill(base))).toContain('原发过长')
  })
})
