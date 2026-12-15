import { describe, expect, it } from 'vitest'
import { draw, ms, sequence } from '../contracts'
import { advance, begin, type Domain } from '../time'
import { beginYard, brew, drawChaos, payBrew, quench, retainedBane, timing, type Brew } from './index'

describe('L1 火与手', () => {
  it('三温与三方，冷暖灶投料一次，以终热判品', () => {
    expect(brew({ fire: '文' })).toMatchObject({ grade: '上', heat: 4, target: 4, workSeconds: 180 })
    expect(brew({ fire: '武', recipe: '战备' })).toMatchObject({ target: 6, grade: '上', workSeconds: 288 })
    expect(brew({ fire: '魔', recipe: '古方' })).toMatchObject({ target: 5, grade: '焦黑', workSeconds: 252 })
    expect(brew({ fire: '文', pill: '清心', shift: { material: '赤参', when: '早' } }).heat).toBe(6)
    expect(brew({ fire: '武', pill: '赤雷', shift: { material: '雷芝', when: '晚' }, stove: 1 }).grade).toBe('上')
    expect(brew({ fire: '武', pill: '霜华', shift: { material: '霜铃', when: '早' } }).heat).toBe(5)
    expect(brew({ fire: '文', pill: '霜雷', shift: { material: '月霜粉', when: '晚' }, stove: -1 }).heat).toBe(4)
    expect(() => brew({ fire: '魔', shift: { material: '赤参', when: '晚' } })).toThrow('不在本方')
  })

  it('中心压火须在位、已懂；提前只排，逾时无效，不能用容差代亲压', () => {
    const plan = { fire: '武', known: true } as const
    expect(brew({ ...plan, press: 59 })).toMatchObject({ scheduled: true, applied: 60, grade: '普' })
    for (const press of [60, 74.999, 85.001, 90]) {
      expect(brew({ ...plan, press })).toMatchObject({ grade: '普', heat: 5, focus: 20 })
    }
    for (const press of [75, 80, 85]) {
      expect(brew({ ...plan, press })).toMatchObject({ grade: '仙', heat: 4, focus: 20, grass: 2, workSeconds: 144 })
    }
    expect(brew({ fire: '武', press: 80 }).grade).toBe('上')
    expect(brew({ ...plan, press: 91 })).toMatchObject({ applied: null, focus: 0, grade: '普' })
    expect(brew({ ...plan, samadhi: true, redCauldron: true })).toMatchObject({ grade: '上', error: 0, rawError: 2 })
    expect(() => brew({ ...plan, press: NaN })).toThrow('压火')
    const receipt = payBrew({ materials: { 青草: 2 }, focus: 20 }, { ...plan, press: 80 })
    expect(receipt.materials.青草).toBe(0)
    expect(receipt.focus).toBe(0)
  })

  it('青莲、幽冥、太阴、紫霄只改本炉；实付双料、三昧缺料退单炉', () => {
    const stock = { materials: { 青草: 2 }, focus: 20 }
    const lotus: Brew = { fire: '武', strange: '青莲', press: 65 }
    expect(payBrew(stock, lotus)).toMatchObject({ result: { grade: '上' }, dueFocus: 10, focus: 0 })
    expect(() => payBrew({ ...stock, focus: 10 }, lotus)).toThrow('识不足')
    expect(brew({ fire: '魔', strange: '幽冥' })).toMatchObject({ output: 0, quenched: 1, black: 0 })
    expect(brew({ fire: '武', strange: '太阴' })).toMatchObject({ heat: 4, grass: 1, grade: '上' })
    const plan: Brew = { fire: '文', double: true, samadhi: true }
    expect(payBrew(stock, plan).result.output).toBe(1)
    const violet: Brew = { ...plan, strange: '紫霄' }
    expect(brew(violet)).toMatchObject({ grass: 4, output: 2, workSeconds: 180 })
    expect(() => payBrew(stock, violet)).toThrow('实料')
    expect(payBrew({ materials: { 青草: 4 }, focus: 0 }, violet).materials.青草).toBe(0)
    expect(payBrew(stock, { fire: '魔' })).toMatchObject({ materials: { 青草: 0 }, result: { black: 1 } })
    expect(quench(3)).toEqual({ black: 1, quenched: 1, workSeconds: 120 })
    expect(() => quench(1)).toThrow('二焦丹')
    expect([retainedBane('焦丹'), retainedBane('焦丹', true), retainedBane('淬煞')]).toEqual([20, 30, 80])
  })

  it('混沌只在真实序号触发一抽，重读不变，三道各十识', () => {
    const batch = 'batch:第七炉'
    const { command, anchor } = beginYard()
    const random = { seed: '17', streams: [{ lineage: batch, purpose: '混沌丹劫', triggered: draw(0n) }] } as const
    type Trial = ReturnType<typeof drawChaos> | null
    const opening = begin<Trial>({
      command, anchor: { ...anchor, cursor: { ...anchor.cursor, random } }, state: null,
      events: [{ at: ms(1n), stage: 5, sequence: sequence(0n), event: 'event:真炉', action: '开炉' }],
    })
    const domain: Domain<Trial> = {
      react(_, __, trigger) {
        return { state: drawChaos(batch, trigger), detail: { kind: 'control', subject: batch,
          where: '炉中', condition: '混沌', effect: '预见来热', cost: '无', knownBy: [command.actor] } }
      },
    }
    const after = advance(opening, ms(1n), domain)
    if (after.kind !== 'ready') throw Error('未开炉')
    expect(after.draft.cursor.random.streams[0].triggered.value).toBe('1')
    const reload = advance(JSON.parse(JSON.stringify(after.draft)), ms(1n), domain)
    if (reload.kind !== 'ready') throw Error('未恢复')
    expect(reload.draft).toEqual(after.draft)
    const plan: Brew = { fire: '文', strange: '混沌', chaos: { batch, roll: 0 } }
    expect(brew(plan)).toMatchObject({ lightning: [1, -2, 1], grade: '普', focus: 0 })
    expect(brew({ ...plan, catchAll: true })).toMatchObject({ grade: '仙', focus: 30 })
    expect(() => brew({ fire: '文', strange: '混沌' })).toThrow('序')
    for (const roll of [1, 2, 3]) expect(brew({ ...plan, chaos: { batch, roll } }).lightning).toEqual([])
  })

  it('七案只判护补重合和病家时机，不把时长当制丹秒数', () => {
    const methods = ['急', '绵', '先下', '顺火', '加引', '自调', '亲封']
    const eligible = (cold: number) => methods.filter(m => timing(cold, m).ok)
    expect(eligible(0)).toEqual(['顺火', '加引', '自调', '亲封'])
    expect(eligible(1)).toEqual(['加引', '自调', '亲封'])
    expect(eligible(2)).toEqual([])
    expect(timing(0, '先下')).toMatchObject({ until: 2, supplement: 2, limit: 2 })
    expect(timing(2, '自调')).toMatchObject({ duration: 0, limit: 0 })
  })
})
