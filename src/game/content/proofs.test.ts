import { describe, expect, it } from 'vitest'
import { emptyFruitLedger, fruitReward } from '../rebirth'
import {
  FRUIT_FIRSTS, PROOF_CATALOGUE, contentFruitTally, extremeProof, proofCeiling,
  type ContentFruitHistory, type ProofFact, type ProofPath,
} from './index'

const life: ContentFruitHistory = {
  highestRank: 5, depth: 4, challenge: 0,
  proofs: [
    { use: '合流', event: 'event:join', kind: '新证' },
    { use: '分念', event: 'event:split', kind: '新证' },
  ],
  firsts: ['塔域:青冥妖林'],
}
const tally = (changes: Partial<ContentFruitHistory>) => contentFruitTally({ ...life, ...changes })

describe('U3 · 署名的用途，不按人名、物名、书名发新证', () => {
  it('八组五用，每项有基准、险变、备选和可证伪的假阳性', () => {
    const rows = {
      剑: '截势 护人 破定 收锋 合击', 丹: '先护 后补 化毒 持性 因人改方',
      阵: '分流 接续 闭界 借位 反制', 宗: '分职 教成 临断 交印 异议相成',
      商: '识用 换配 运达 开市 续供', 星: '识兆 辨变 明理 择候 改局',
      脉: '察身 开路 转息 承损 重塑', 共通: '合流 分念 入世 渡口本法 入法',
    } satisfies Record<ProofPath, string>
    expect(PROOF_CATALOGUE.map(p => [p.path, p.use])).toEqual(
      Object.entries(rows).flatMap(([path, names]) => names.split(' ').map(n => [path, n])),
    )
    for (const field of ['scene', 'risk', 'alternative', 'falsePositive'] as const) {
      const texts = PROOF_CATALOGUE.map(p => p[field].trim())
      expect(new Set(texts).size).toBe(40)
      expect(texts).not.toContain('')
    }
    expect(Object.isFrozen(PROOF_CATALOGUE) && PROOF_CATALOGUE.every(Object.isFrozen)).toBe(true)
  })

  it('极处是旧类简称，通才按实际主动作，示例取阵接续', () => {
    const paths = ['剑', '丹', '阵', '宗', '商', '星', '脉'] as const
    expect(paths.map(p => extremeProof(p))).toEqual(['护人', '先护', '接续', '分职', '换配', '辨变', '转息'])
    expect(paths.map(p => extremeProof('通才', p))).toEqual(paths.map(p => extremeProof(p)))
    expect(extremeProof('通才')).toBe('接续')
    const proofs: ProofFact[] = [
      { event: 'event:first', use: '接续', kind: '新证' },
      { event: 'event:peak', use: extremeProof('通才'), kind: '新证' },
      { event: 'event:break', use: extremeProof('阵'), kind: '反证' },
    ]
    expect(tally({ proofs }).proof).toBe(6)
  })

  it('深度和阶位只计最高，r5 实例得 43，续到 r8 同证仅加 28+3', () => {
    const initial = contentFruitTally(life)
    expect(initial).toEqual({ rank: 28, proof: 8, first: 3, depth: 4, challenge: 0, total: 43 })
    expect(tally({ highestRank: 8, depth: 7 }).total - initial.total).toBe(31)
    const old = fruitReward(5, emptyFruitLedger(), {
      proofs: [{ problem: '合流', event: 'event:join', kind: '新证' },
        { problem: '分念', event: 'event:split', kind: '新证' }],
      firsts: ['塔域:芦津'], depth: 4,
    })
    expect(initial.total).toBe(old.gain)
    expect([5, 6, 7, 8, 9, 10, 11].map(highestRank => tally({ highestRank }).rank))
      .toEqual([28, 39, 48, 56, 63, 70, 78])
  })

  it('同一判断不拆两类；反证不能先来，不能把假阳性、极处或未署名行动塞进目录', () => {
    const one = life.proofs[0]
    const revision = { use: '合流', event: 'event:later', kind: '反证' } as const
    expect(() => tally({ proofs: [revision, one] })).toThrow('反证')
    expect(() => tally({ proofs: [one, { ...one, use: '接续' }] })).toThrow('不得拆领')
    expect(() => tally({ proofs: [one, { ...one, kind: '反证' }] })).toThrow('不得拆领')
    for (const forged of [{ use: '极处' }, { kind: '假阳性' }, { event: 'event: ' }, { event: '复制' }]) {
      expect(() => tally({ proofs: [{ ...one, ...forged } as ProofFact] })).toThrow('未收录')
    }
    expect(tally({ proofs: [one, revision, revision, { ...revision, event: 'event:again' }] }).proof).toBe(6)
  })

  it('首用作品与师承分账，重立同用支系不加；地只按州，旧称与任意地名不能增列', () => {
    const firsts = ['作品:护人', '师承:护人', '师承:护人', '生计:中', '塔域:青冥妖林'] as const
    expect(tally({ firsts }).first).toBe(12)
    for (const id of ['塔域:芦津', '塔域:假名', '作品:候潮二版', '生计:药坡', '师承:清玄']) {
      expect(() => tally({ firsts: [id] as ContentFruitHistory['firsts'] })).toThrow('去处')
    }
  })

  it('不把缺结算资格或越档的事实计入静态表', () => {
    expect(tally({ highestRank: 0, depth: 0, proofs: [], firsts: [] }).total).toBe(0)
    expect(() => tally({ highestRank: 4 })).toThrow('元婴前')
    for (const value of [-1, 1.5, 12, NaN, Infinity]) {
      expect(() => tally({ highestRank: value })).toThrow('档位')
      expect(() => tally({ challenge: value })).toThrow('档位')
    }
    expect(() => tally({ challenge: 10 })).toThrow('档位')
    expect(() => tally({ depth: 6 as ContentFruitHistory['depth'] })).toThrow('档位')
  })

  it('完整目录 40×(4+2) 和 (14+40+9+40)×3，重复旧事不能突破 664', () => {
    expect(proofCeiling()).toEqual({ rank: 78, proof: 240, first: 309, depth: 10, challenge: 27, total: 664 })
    expect(['塔域', '作品', '生计', '师承'].map(f => FRUIT_FIRSTS.filter(x => x.startsWith(f + ':')).length))
      .toEqual([14, 40, 9, 40])
    const proofs = PROOF_CATALOGUE.flatMap(({ use }): ProofFact[] => [
      { use, event: `event:初:${use}`, kind: '新证' },
      { use, event: `event:驳:${use}`, kind: '反证' },
    ])
    expect(tally({ highestRank: 11, depth: 10, challenge: 9,
      proofs: [...proofs, ...proofs], firsts: [...FRUIT_FIRSTS, ...FRUIT_FIRSTS] })).toEqual(proofCeiling())
  })
})
