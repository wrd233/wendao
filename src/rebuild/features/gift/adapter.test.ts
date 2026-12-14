import { describe, expect, it, vi } from 'vitest'
import { readCommand, readWorld, type OperationId } from '../../../game/contracts'
import { qing, shen, sword, type Intent } from '../../../game/relationships'
import { create, type Options, type Session } from '../../runtime'
import { connect, decodeSave, equal, type Repository, type Slot } from '../../storage'
import { giftCommand, giftDomain, initialGift, inspectGift, openGift, previewGift, previewReset, submitGift } from './adapter'

// Only replace IndexedDB in Node. The production browser check uses a fresh
// origin, the real IDB repository and actual buttons (including reload).
vi.mock('../../storage', async original => ({
  ...await original<typeof import('../../storage')>(), connect: vi.fn(),
}))

async function fixture(options?: Options) {
  let slot: Slot
  const unavailable = () => { throw new Error('not a Node store') }
  const repository: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, owner, next, active, review, fault }) {
      if (!active() || (base && !equal(base, slot))) throw new Error('lost-writer')
      if (base) review?.(structuredClone(slot.frame.snapshot))
      fault?.('before-pointer')
      slot = structuredClone({ frame: next, head: {
        world: next.snapshot.world.world, format: 'G05/1', pointer: next.pointer, branch: next.branch,
        checksum: next.checksum, owner, epoch: base?.head.epoch ?? '1',
      } })
    },
    async transfer(head, owner) {
      if (!equal(head, slot.head)) return false
      slot.head = { ...head, owner, epoch: (BigInt(head.epoch) + 1n).toString() }
      return true
    },
    at: unavailable, raw: unavailable, original: unavailable, close() {},
  }
  vi.mocked(connect).mockResolvedValue(repository)
  const seed = initialGift('world:g08-test')
  const session = await create(seed, giftDomain, options)
  return { session, reopen: () => openGift(seed.world.world) }
}

function post(session: Session, action: Intent, id: OperationId) {
  return submitGift(session, previewGift(session.query()!, action, id))
}

describe('G08 · 因果镜由 G05 落笔', () => {
  it('两路预览和放弃不占号、不改版本、指针、回执或私财', async () => {
    const { session } = await fixture()
    const before = session.query()!
    const gift = previewGift(before, 'gift', 'op:abandon')
    const carry = previewGift(before, 'carry', 'op:instead')
    expect(gift.after?.settlement).toMatchObject({ before: 900, carried: 300, medicineHouse: 600, stones: 375 })
    expect(carry.after?.settlement).toMatchObject({ before: 900, carried: 0, medicineHouse: 900, stones: 75 })
    expect(gift.expectedSources).toEqual(before.snapshot.sources)
    expect(gift.observedBranch).toBe(before.branch)
    expect(await session.refresh()).toEqual(before)
    expect(inspectGift(before.snapshot)).toMatchObject({ settlement: null, owner: shen, stones: 900 })
  })

  it.each([['gift', qing, 375], ['carry', shen, 75]] as const)(
    '%s：借还、落笔、重复发送、导出重读与跨会话恢复', async (action, owner, stones) => {
      const { session, reopen } = await fixture()
      expect((await post(session, 'loan', 'op:loan')).kind).toBe('committed')
      expect(inspectGift(session.query()!.snapshot).friend).toMatchObject({ use: true, dispose: false })
      expect((await post(session, 'return', 'op:back')).kind).toBe('committed')
      const before = session.query()!
      const choice = previewGift(before, action, 'op:sign')
      const [first, second] = await Promise.all([submitGift(session, choice), submitGift(session, choice)])
      expect(first.kind).toBe('committed')
      expect(second).toMatchObject({ kind: 'replay', receipt: first.receipt, changes: [] })
      const result = session.query()!
      expect(result.irreversible).toBe(before.pointer)
      expect(result.snapshot.world.receipts).toHaveLength(5)
      expect(result.snapshot.world.assets).toHaveLength(1)
      expect(Object.values(result.snapshot.claims)).toEqual(['op:sign'])
      expect(inspectGift(result.snapshot)).toMatchObject({ owner, holder: owner, stones })
      expect(inspectGift(result.snapshot)).toEqual(choice.after)
      const fromBytes = await decodeSave(await session.exportSave())
      expect(fromBytes).toEqual(result.snapshot)
      giftDomain.validate(fromBytes)
      session.close()
      const next = await reopen()
      expect(next.query()!.snapshot).toEqual(result.snapshot)
      expect(next.mode).toBe('observer')
      await next.takeOver()
      expect(next.mode).toBe('writer')
      expect((await post(next, 'reclaim', 'op:force')).reason).toBe('forbidden')
      expect((await post(next, 'gift', 'op:again')).reason).toBe('forbidden')
      expect((await post(next, 'return', 'op:pretend-loan')).reason).toBe('forbidden')
      const after = next.query()!.snapshot
      expect(after.world.assets).toEqual(result.snapshot.world.assets)
      expect(after.world.version).toEqual(result.snapshot.world.version)
      expect(after.domain).toEqual(result.snapshot.domain)
      expect(inspectGift(after).settlement).toEqual(choice.after?.settlement)
    })

  it('借用人不能越权赠送，出借人不能强收或装袋，拒绝后仍能正常归还', async () => {
    const { session } = await fixture()
    await post(session, 'loan', 'op:loan')
    const { snapshot, branch } = session.query()!
    const command = giftCommand(snapshot, 'gift', 'op:resell', qing)
    expect((await session.submit(command, snapshot.sources, branch)).reason).toBe('forbidden')
    expect((await post(session, 'gift', 'op:loan-gift')).reason).toBe('forbidden')
    expect((await post(session, 'carry', 'op:pack')).reason).toBe('forbidden')
    expect((await post(session, 'reclaim', 'op:reclaim')).reason).toBe('forbidden')
    expect(session.query()!.snapshot.domain).toEqual(snapshot.domain)
    expect((await post(session, 'return', 'op:back')).kind).toBe('committed')
  })

  it('缺项、非规范修订或未记分支时在进入 G05 前阻止默认值回填', async () => {
    const { session } = await fixture()
    const initial = session.query()!
    const intent = previewGift(initial, 'gift', 'op:missing')
    expect(() => submitGift(session, { ...intent, expectedSources: {} })).toThrow('incomplete-sources')
    expect(() => submitGift(session, { ...intent, observedBranch: '' })).toThrow('missing-branch')
    expect(() => submitGift(session, {
      ...intent, expectedSources: { ...intent.expectedSources, [sword]: '01' },
    })).toThrow('incomplete-sources')
    expect(session.query()).toEqual(initial)
  })

  it('过时来源、旧世界版本和同号不同内容不改变物权或结算', async () => {
    const { session } = await fixture()
    const view = session.query()!
    const choice = previewGift(view, 'gift', 'op:stale')
    const bad = previewGift(view, 'carry', 'op:source')
    bad.expectedSources[sword] = '0'
    expect((await submitGift(session, bad)).reason).toBe('source-changed')
    expect(session.query()!.snapshot.domain).toEqual(view.snapshot.domain)
    const conflict = previewGift(view, 'gift', 'op:source')
    expect((await submitGift(session, conflict)).reason).toBe('conflict')
    await post(session, 'loan', 'op:loan')
    expect((await submitGift(session, choice)).reason).toBe('stale')
    expect(inspectGift(session.query()!.snapshot)).toMatchObject({ holder: qing, owner: shen, stones: 900 })
  })

  it('重置必须另行确认；新分支同版本也拒绝旧签，随后可选另一结局', async () => {
    const { session } = await fixture()
    const initial = session.query()!
    const stale = previewGift(initial, 'gift', 'op:old')
    await post(session, 'gift', 'op:give')
    const beforeReset = session.query()!
    const discard = await previewReset(session)
    session.cancel(discard)
    expect(session.query()).toEqual(beforeReset)
    const restored = await session.restore(await previewReset(session))
    expect(restored.branch).not.toBe(initial.branch)
    expect(restored.snapshot).toEqual(initial.snapshot)
    expect((await submitGift(session, stale)).reason).toBe('branch-changed')
    expect(session.query()).toEqual(restored)
    expect((await post(session, 'carry', 'op:new')).kind).toBe('committed')
    expect(inspectGift(session.query()!.snapshot).stones).toBe(75)
  })

  it('落指针前故障不留下半笔；使用原意图重试一次即可', async () => {
    let fault = true
    const { session } = await fixture({
      fault: point => { if (point === 'before-pointer' && fault) throw new Error('power-loss') },
    })
    const original = session.query()!
    const choice = previewGift(original, 'gift', 'op:retry')
    await expect(submitGift(session, choice)).rejects.toThrow('power-loss')
    expect(session.query()).toEqual(original)
    fault = false
    expect((await submitGift(session, choice)).kind).toBe('committed')
    expect(inspectGift(session.query()!.snapshot).stones).toBe(375)
  })

  it('授权理由不能代替 G04 的真实条款', async () => {
    const { session } = await fixture()
    const original = session.query()!
    const offer = previewGift(original, 'gift', 'op:pretend')
    const command = readCommand({ ...offer.command, input: { ...offer.command.input, action: '伪造受赠者' } })
    expect((await submitGift(session, { ...offer, command })).reason).toBe('g08:invalid-terms')
    expect(session.query()!.snapshot.domain).toEqual(original.snapshot.domain)
  })

  it('结构合法但伪造的剑主、余钱、原始来源、版本与领取凭证都不能载入', async () => {
    const { session } = await fixture()
    await post(session, 'gift', 'op:sign')
    const s = session.query()!.snapshot
    const world = readWorld({ ...s.world, assets: s.world.assets.map(a => ({ ...a, title: { kind: 'sole', owner: shen } })) })
    expect(() => giftDomain.validate({ ...s, world })).toThrow('title.owner')
    const invalid = JSON.parse(JSON.stringify(s))
    invalid.domain.settlement.stones = 675
    expect(() => giftDomain.validate(invalid)).toThrow('invalid-evidence')
    const phantom = JSON.parse(JSON.stringify(s))
    phantom.domain.history[1].verdict.source.id = '空鞘'
    expect(() => giftDomain.validate(phantom)).toThrow()
    expect(() => giftDomain.validate({ ...s, claims: {} })).toThrow('invalid-revisions')
    expect(() => giftDomain.validate({ ...s, sources: { ...s.sources, [sword]: '99' } })).toThrow('invalid-revisions')
  })
})
