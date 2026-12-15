import { describe, expect, it, vi } from 'vitest'
import { classify, readReceipt } from '../../../game/contracts'
import { treasuryView } from '../../../game/sect'
import type { Session, Snapshot, View } from '../../runtime'
import { checked, decodeSave, encodeSave, seal } from '../../storage'
import { applyScene, observe, readSect, recoverSect, sectDomain, seedSect, submitSect } from './diary'

async function viewOf(snapshot: Snapshot): Promise<View> {
  const frame = await seal(snapshot, { branch: 'main', previous: null, irreversible: null, forkedFrom: null,
    originalPointer: null, originalHash: null })
  return { ...frame, epoch: '1' }
}

// The database is exercised by verify.mjs. This consumer deliberately rebuilds a
// committed publication via G02/G05 codecs without reaching into runtime internals.
async function publish(before: Snapshot, action: string) {
  const { command } = observe(await viewOf(before), action)
  expect(sectDomain.authorize(before, command)).toBe(true)
  const p = await sectDomain.plan(before, command)
  const receipt = readReceipt({ ...p.proposal, kind: 'receipt' })
  if (receipt.result.status !== 'accepted') throw Error(receipt.result.reason)
  const sources = { ...before.sources }
  p.touched.forEach(k => { sources[k] = String(1n + BigInt(sources[k] ?? 0)) })
  const after = checked({
    world: { ...before.world, receipts: [...before.world.receipts, receipt], assets: p.assets,
      cursor: p.cursor, version: receipt.result.after },
    sources, domain: p.domain, claims: p.claim ? { ...before.claims, [p.claim]: command.operation } : before.claims,
  })
  const fresh = await decodeSave(await encodeSave(after))
  sectDomain.validate(fresh)
  return { fresh, command }
}

describe('G14 · independent sect publication', () => {
  it('denies overflow without changing the certified pair; selects a different pair after release', async () => {
    const { fresh } = await publish(seedSect(), '试配:阵')
    const a = readSect(fresh)
    expect(a.selected).toEqual(['剑', '阵'])
    const save = structuredClone(fresh)
    const denied = await sectDomain.plan(fresh, observe(await viewOf(fresh), '试配:星').command)
    expect(denied.proposal.result).toMatchObject({ status: 'rejected', facts: [], changes: [] })
    expect(denied.domain).toEqual(save.domain)
    expect(fresh).toEqual(save)
    const drop = await publish(fresh, '试配:阵')
    const next = await publish(drop.fresh, '试配:星')
    expect(readSect(next.fresh).selected).toEqual(['剑', '星'])
    expect(() => applyScene(a, '试配:道', 'op:no')).toThrow()
  })
  it('persists the three autonomous outcomes and only lets an old friend speak on independent evidence', async () => {
    let latest = seedSect()
    for (const scene of ['guard', 'rescue', 'handover']) {
      latest = (await publish(latest, '南阵:' + scene)).fresh
      expect(readSect(latest).decision?.choice).toBe(scene)
    }
    for (const clue of ['sword', 'sword', 'stroke']) {
      latest = (await publish(latest, '旧渡:' + clue)).fresh
      expect(readSect(latest).friend.speaker).toBeNull()
    }
    const { fresh } = await publish(latest, '旧渡:groove')
    expect(readSect(fresh).friend.speaker).toBe('清玄')
    expect(readSect(fresh).encounters).toEqual(['sword', 'stroke', 'groove'])
    expect(JSON.stringify(fresh.domain)).not.toContain('scores')
  })
  it('posts exactly one G04 transfer, retains both denials, follows two decades and rejects rewritten evidence', async () => {
    let s = seedSect()
    for (const policy of ['council', 'autonomy']) {
      s = (await publish(s, '议款:' + policy)).fresh
      expect(treasuryView(readSect(s).fund).balance).toBe(1000)
    }
    const { fresh, command } = await publish(s, '议款:founder')
    expect(classify(fresh.world, command, true).kind).toBe('replay')
    expect(treasuryView(recoverSect(fresh).fund).balance).toBe(200)
    expect(recoverSect(fresh).fund.orders).toHaveLength(1)
    expect(fresh.world.assets.map(a => a.quantity.value).sort()).toEqual(['200', '800'])
    const same = await sectDomain.plan(fresh, observe(await viewOf(fresh), '议款:founder').command)
    expect(same.proposal.result.status).toBe('rejected')
    let aged = (await publish(fresh, '记事:传印')).fresh
    for (const action of ['十载', '十载', '复掌']) aged = (await publish(aged, '记事:' + action)).fresh
    expect(recoverSect(aged).lineage).toMatchObject({ year: 20, master: '沈砚' })
    expect(treasuryView(recoverSect(aged).fund).balance).toBe(200)
    const tampered = structuredClone(aged)
    readSect(tampered).fund.spent = 0
    expect(() => recoverSect(tampered)).toThrow()
    expect(() => recoverSect({ ...aged, claims: {} })).toThrow()
    expect(() => recoverSect({ ...aged, sources: {} })).toThrow()
  })
  it('requires the entire observed source set and original branch at submission', async () => {
    const view = await viewOf(seedSect())
    const post = observe(view, '试配:星')
    const send = vi.fn()
    const service = { query: () => view, submit: send } as unknown as Session
    expect(() => submitSect(service, { ...post, observedBranch: '' })).toThrow()
    expect(() => submitSect(service, { ...post, expectedSources: {} })).toThrow()
    expect(sectDomain.authorize(view.snapshot, { ...post.command, actor: 'person:路人' })).toBe(false)
    expect(send).not.toHaveBeenCalled()
    submitSect(service, post)
    expect(send).toHaveBeenCalledWith(post.command, view.snapshot.sources, 'main')
  })
})

it('G14 checks the format-specific shape, including optional hearings and nested grant rows', async () => {
  const { fresh } = await publish(seedSect(), '议款:founder')
  const cases: [string, (s: ReturnType<typeof readSect>) => boolean][] = [
    ['selected[0]', s => Reflect.set(s.selected, 0, '伪道')],
    ['lineage.branches[0].lost', s => Reflect.deleteProperty(s.lineage.branches[0], 'lost')],
    ['friend.speaker', s => Reflect.set(s.friend, 'speaker', false)],
    ['fund.orders[0].amount', s => Reflect.set(s.fund.orders[0], 'amount', '800')],
    ['requests.founder.balance', s => Reflect.set(s.requests.founder!, 'balance', -1)],
    ['fund.book.history', s => Reflect.set(s.fund.book, 'history', {})],
  ]
  for (const [path, corrupt] of cases) {
    const copy = structuredClone(fresh)
    expect(corrupt(readSect(copy))).toBe(true)
    const damaged = await decodeSave(await encodeSave(copy))
    expect(() => readSect(damaged)).toThrow('g14:domain.' + path)
    expect(() => sectDomain.validate(damaged)).toThrow('g14:domain.' + path)
  }
})
