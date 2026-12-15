import { describe, expect, it } from 'vitest'
import { beginGift, commandForGift, planGift, shen, sword } from '../relationships'
import {
  exhibitShelf, exhibitFromRecord, examineEdition, authorizeCopy, learnEdition, passArtifact, assessDrafts,
  type Edition, type DraftProposal,
} from './chronicleWorks'

const seen = ['codex_herb_green', 'codex_herb_ginseng', 'codex_herb_jade_orchid']
const specimens = seen.map(codexId => ({ subject: 'batch:' + codexId, codexId, usable: true, use: 'idle' as const }))
const original: Edition = {
  id: '甲', by: '师父', original: '师父', title: '回潮', license: { kind: 'personal', person: '清玄' },
  learned: ['师父'], retainsSecret: true,
}
const branch = { id: '甲二', by: '清玄', change: '换两味药', principle: '以灵藻引水', material: ['海岛灵藻'],
  trial: 'event:试作', applicable: '潮湿', counterexample: '久旱', withoutSecret: false } as const

describe('Q1 · 图录、展架、实物不是同一件事', () => {
  it('known unlocks joint reading, genuine exhibits alone apply 1/4 of the old increment', () => {
    const empty = exhibitShelf(seen, 8, [])
    expect(empty.slots).toEqual([null, null, null, null, null, null])
    expect(empty.read).toContain('syn_botanist')
    expect(empty.active).toEqual([])
    const full = exhibitShelf(seen, 8, specimens)
    expect(full.slots.slice(0, 3)).toEqual(specimens.map(s => s.subject))
    const bonus = full.active.find(s => s.id === 'syn_botanist')!
    expect(bonus.modifiers[0].value).toBeCloseTo(.15, 12)
    expect(bonus.modifiers[1].value).toBeCloseTo(1.075, 12)
    expect(exhibitShelf(seen, 8, specimens.slice(1)).active).toEqual([])
    expect(() => exhibitShelf(seen, 8, [...specimens, specimens[0]])).toThrow()
    expect(() => exhibitShelf(seen, 8, Array.from({ length: 7 }, (_, i) => ({ ...specimens[0], subject: 'batch:' + i })))).toThrow()
    for (const use of ['equipped', 'furnace'] as const) expect(() => exhibitShelf(seen, 8, [{ ...specimens[0], use }])).toThrow()
  })
  it('rights of an actual G04 object are checked, not inferred from having seen an old picture', () => {
    const ledger = beginGift('world:g16-exhibit')
    const gifted = planGift(ledger, commandForGift(ledger, 'give', 'op:交付'))!
    const claims = [{ subject: sword, codexId: 'codex_relic_bamboo', use: 'idle' }] as const
    expect(exhibitFromRecord(ledger.book.world, shen, ['codex_relic_bamboo'], 1, claims).slots[0]).toBe(sword)
    expect(() => exhibitFromRecord(gifted.next.book.world, shen, ['codex_relic_bamboo'], 1, claims)).toThrow()
  })
})

describe('Q3 · 撤的是下一份授权，不改旧署名和已学', () => {
  it('an altered copy requiring the secret cannot be republished, independent proof can', () => {
    const studied = learnEdition(original, '清玄')
    const revision = examineEdition(studied, branch)
    expect(revision).toMatchObject({ id: '甲二', parent: '甲', by: '清玄', original: '师父', retainsSecret: true })
    expect(() => authorizeCopy(revision, '清玄', { kind: 'public' })).toThrow()
    expect(() => examineEdition(studied, { ...branch, trial: '' })).toThrow()
    const own = examineEdition(studied, { ...branch, withoutSecret: true, independentTrial: 'event:去掉秘授再试' })
    expect(own.retainsSecret).toBe(false)
    expect(authorizeCopy(own, '清玄', { kind: 'public' }).license.kind).toBe('public')
  })
  it('revoking a future permission cannot undo study, and a later student may teach the original author', () => {
    const learned = learnEdition(original, '清玄')
    const privateEdition = authorizeCopy(learned, '师父', { kind: 'private' })
    expect(learnEdition(privateEdition, '清玄')).toEqual(privateEdition)
    expect(() => learnEdition(privateEdition, '问叶')).toThrow()
    const authored = examineEdition(learned, { ...branch, withoutSecret: true, independentTrial: 'event:自证' })
    const returned = learnEdition(authorizeCopy(authored, '清玄', { kind: 'public' }), '师父')
    expect(returned.by).toBe('清玄')
    expect(returned.learned).toEqual(['清玄', '师父'])
    expect(() => authorizeCopy(returned, '师父', { kind: 'private' })).toThrow()
  })
  it('knowledge and a physical ticket/key have separate transfer consequences', () => {
    const held = { owner: '甲', transferred: false, kind: 'key' } as const
    expect(passArtifact(held, '甲', '乙').owner).toBe('乙')
    expect(() => passArtifact({ ...held, kind: 'named' }, '甲', '乙')).toThrow()
    const ticket = passArtifact({ ...held, kind: 'ticket' }, '甲', '乙')
    expect(() => passArtifact(ticket, '乙', '甲')).toThrow()
  })
})

describe('Q4 · 故事提议没有事实写权', () => {
  const proposal: DraftProposal = {
    kind: 'choice', body: '碑下有水痕。', options: ['扶碑', '问持钥人'], outcome: '原地留痕',
    evidence: ['event:目击'],
  }
  it('requires a local recheck of every reference, character limit and nonduplicated endings', () => {
    expect(assessDrafts([proposal], () => true).proposals).toHaveLength(1)
    for (const proposals of [[proposal, proposal], [{ ...proposal, evidence: [] }],
      [{ ...proposal, body: '文'.repeat(601) }], Array(4).fill(proposal), null]) {
      expect(assessDrafts(proposals, () => true).fallback).toBe(true)
    }
    expect(assessDrafts([proposal], () => false).fallback).toBe(true)
    expect(assessDrafts([{ ...proposal, commands: ['重写'] }], () => true).fallback).toBe(true)
  })
})
