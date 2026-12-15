import { describe, expect, it } from 'vitest'
import {
  branchWork, canTeachWork, demoWorks, knowsWork, learnWork, publishRoot,
  setWorkAccess, type WorkMethod,
} from './index'

function method(id: string, author: string): WorkMethod {
  return {
    author, id, title: '回潮', change: '替换药引为' + id, condition: '潮盛', failure: '退潮失温',
    reason: '原方无法过岸', material: '海藻', mechanism: '先护后补',
    trial: { event: `event:trial-${id}`, actor: author, mode: '实事', before: '未能护持', after: '实护至抵岸' },
  }
}
function apprentice() {
  let tree = publishRoot(method('甲', '沈砚'))
  tree = setWorkAccess(tree, '甲', '沈砚', { kind: '授一人', recipient: '清玄', editors: ['清玄'] })
  return learnWork(tree, '甲', '沈砚', '清玄', 'event:清玄复现')
}
function child(tree = apprentice()) {
  return branchWork(tree, '甲', method('乙', '清玄'))
}
describe('F4 / L4 / Q3 • 作品不是可转让的署名', () => {
  it('根本、同门分枝、弟子子版并存，改作保留双署名且不倒灌', () => {
    const original = apprentice()
    const tree = branchWork(child(original), '甲', method('丙', '沈砚'))
    expect(tree.versions).toHaveLength(3)
    expect(tree.versions[1]).toMatchObject({ author: '清玄', rootAuthor: '沈砚', parentId: '甲', rootId: '甲' })
    expect(tree.versions[0]).toEqual(original.versions[0])
    expect(knowsWork(tree, '乙', '沈砚')).toBe(false)
    expect(demoWorks().map(v => v.author)).toContain('清玄')
  })
  it('私藏、指定、转抄、公开及撤回只影响将来，不能用弟子分支绕过秘授', () => {
    const old = child()
    expect(canTeachWork(old, '甲', '沈砚', '小荷')).toBe(false)
    expect(() => setWorkAccess(old, '甲', '清玄', { kind: '公开' })).toThrow()
    const borrowed = setWorkAccess(old, '乙', '清玄', { kind: '公开' })
    expect(canTeachWork(borrowed, '乙', '清玄', '小荷')).toBe(false)
    let t = setWorkAccess(borrowed, '甲', '沈砚', { kind: '准转抄' })
    expect(canTeachWork(t, '乙', '清玄', '小荷')).toBe(true)
    t = learnWork(t, '乙', '清玄', '小荷', 'event:乙/小荷')
    t = setWorkAccess(t, '甲', '沈砚', { kind: '私藏' })
    expect(knowsWork(t, '乙', '小荷')).toBe(true)
    expect(knowsWork(t, '甲', '清玄')).toBe(true)
    expect(canTeachWork(t, '乙', '清玄', '杜若')).toBe(false)
    expect(() => learnWork(t, '甲', '沈砚', '杜若', 'event:假传')).toThrow()
  })
  it('有权改不等于已经学会；无真正改变、无实做、重复案号不可题名', () => {
    const tree = apprentice()
    expect(() => branchWork(tree, '甲', method('乙', '旁观'))).toThrow()
    const m = method('乙', '清玄')
    expect(() => branchWork(tree, '甲', { ...m, trial: { ...m.trial, mode: '试影' } })).toThrow()
    expect(() => branchWork(tree, '甲', { ...m, trial: { ...m.trial, before: m.trial.after } })).toThrow()
    expect(() => branchWork(tree, '甲', { ...m, change: tree.versions[0].change, title: '新名' })).toThrow()
    expect(() => branchWork(tree, '甲', { ...m, failure: ' ' })).toThrow()
    expect(() => branchWork(tree, '甲', method('甲', '清玄'))).toThrow()
    expect(() => branchWork(setWorkAccess(tree, '甲', '沈砚', { kind: '私藏' }), '甲', m)).toThrow()
  })
  it('只有拔去旧段实作仍成才能断开保密依赖，记录原理来源不消失', () => {
    const m = method('乙', '清玄')
    const t = branchWork(apprentice(), '甲', m, {
      event: 'event:脱离秘授', actor: '清玄', omitted: '甲', result: m.trial.after, mode: '实事',
    })
    const publicTree = setWorkAccess(t, '乙', '清玄', { kind: '公开' })
    expect(canTeachWork(publicTree, '乙', '清玄', '小荷')).toBe(true)
    expect(t.versions[1].rootAuthor).toBe('沈砚')
    expect(() => branchWork(apprentice(), '甲', m, {
      event: 'event:纸上改本', actor: '清玄', omitted: '甲', result: '失效', mode: '实事',
    })).toThrow()
  })
})
