import { describe, expect, it } from 'vitest'
import {
  DAOS, auditCapacity, bodyLimits, preserveRemainder, sealSlots, tryLoadout,
  type DaoUse, type BodyPlan,
} from './index'

const sword: DaoUse = { key: '回锋', kind: '权柄', dao: '剑', target: '渡口', level: 4 }
const star: DaoUse = { key: '借宿', kind: '借', dao: '星', level: 2, target: '回锋', channel: '斗' }
const law: DaoUse = { key: '归一', kind: '法', channel: '回锋' }
const ready: BodyPlan = { r: 8, main: '剑', tiers: { 剑: 7, 阵: 6, 星: 4 }, anchor: true, uses: [] }
const audit = (...uses: DaoUse[]) => auditCapacity({ ...ready, uses })

describe('F2 • 今身并用，先合后查', () => {
  it('全部历史高度不会叠成七份身体，低境压当前动作不删旧悟', () => {
    const limits = Array.from({ length: 12 }, (_, r) => bodyLimits(r))
    expect(limits.map(l => l.budget)).toEqual([0, 0, 1, 1, 2, 3, 4, 4, 5, 7, 9, 10])
    expect(limits.map(l => l.height)).toEqual([1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 7, 7])
    expect(limits.map(l => l.slots)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 4])
    expect(bodyLimits(10, true).slots).toBe(4)
    expect(bodyLimits(9, true).slots).toBe(2)
    expect(tryLoadout(DAOS, 11)).toMatchObject({ ok: false, budget: 10, used: 14 })
    expect(tryLoadout(['剑', '阵'])).toMatchObject({ ok: true, remaining: 1 })
    expect(tryLoadout(['剑', '阵', '星']).issues).toContain('超身')
    expect(() => bodyLimits(12)).toThrow()
  })
  it('同效高计，不同落点累加；在外之力仍要付', () => {
    expect(audit(sword, { ...sword, kind: '轻改' }, { ...sword, target: '炉' }, star))
      .toMatchObject({ ok: true, used: 5 })
    expect(audit({ ...sword, kind: '定法' }).issues).toContain('仍须本人')
    expect(audit({ ...sword, kind: '定法', sealed: true }).used).toBe(0)
    expect(audit(star, { ...star, target: '桥' }).issues).toContain('借位相争')
    expect(audit(star, { ...star, kind: '原位' }).issues).toContain('一位两用')
  })
  it('不能同名省掉另一门的实效，也不能用虚构席位绕开承载', () => {
    expect(audit(sword, { ...sword, dao: '阵' }).used).toBe(4)
    expect(audit({ ...star, dao: '宗', level: 0 }).verdict).toBe('过阶')
    expect(() => auditCapacity({ ...ready, sealCount: 7 })).toThrow()
    expect(() => auditCapacity({ ...ready, sealCount: NaN })).toThrow()
  })
  it('已锚主修只开本门新域，合法主修也要查该事所需高度', () => {
    expect(audit({ ...sword, known: false }).ok).toBe(true)
    expect(audit({ ...sword, known: false, dao: '阵' }).issues).toContain('无权开新')
    expect(auditCapacity({ ...ready, anchor: false, uses: [{ ...sword, known: false }] }).issues).toContain('无权开新')
    expect(audit({ ...sword, level: 6 }).issues).toContain('过阶')
    expect(audit({ ...sword, dao: '丹' }).issues).toContain('过阶')
  })
  it('律位和总价分算；同股力不得二次改式', () => {
    expect(audit(sword, { ...sword, target: '炉' }, law).verdict).toBe('律满·超身')
    expect(auditCapacity({ ...ready, r: 9, uses: [law, { ...law, key: '咫尺' }] }).verdict).toBe('同力两改')
    expect(auditCapacity({ ...ready, r: 9, uses: [law, { ...law, key: '咫尺', channel: '回报' }] }))
      .toMatchObject({ ok: true, laws: 2, used: 4 })
  })
  it('通才只封可散失的实余，同人同一相位，衍生、已尽和库存不留', () => {
    const input = { source: '力' as const, amount: 109, spent: 87, target: '病患', nextTarget: '病患', phases: 1, derived: false }
    expect(preserveRemainder(input)).toBe(21)
    expect(preserveRemainder({ ...input, spent: 101 })).toBe(8)
    expect(preserveRemainder({ ...input, spent: 109 })).toBe(0)
    expect(preserveRemainder({ ...input, target: '别人' })).toBe(0)
    expect(preserveRemainder({ ...input, phases: 2 })).toBe(0)
    expect(preserveRemainder({ ...input, derived: true })).toBe(0)
    for (const source of ['库存', '钱', '时间', '生命'] as const) expect(preserveRemainder({ ...input, source })).toBe(0)
    expect(() => preserveRemainder({ ...input, spent: 110 })).toThrow()
  })
  it('旧席、志向与实名第六席分别核定，历史席不等于效果', () => {
    expect(sealSlots({ reaches: [6, 6], aspiration: true })).toBe(4)
    expect(sealSlots({ reaches: [6, 8, 10], aspiration: true })).toBe(5)
    expect(sealSlots({ reaches: [6, 8, 10], complete: true, independentThunder: true })).toBe(6)
    expect(sealSlots({ reaches: [], historic: 6 })).toBe(6)
    expect(sealSlots({ reaches: [], complete: true, thirdGeneration: true })).toBe(2)
  })
})
