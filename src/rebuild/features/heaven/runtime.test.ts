import { describe, expect, it, vi } from 'vitest'
import { inspect, reconcile } from '../../../game/assets'
import { previewAscension, rehearseThunder, type ThunderAction } from '../../../game/heaven'
import {
  connect, decodeSave, encodeSave, equal, type Frame, type Repository, type Slot,
} from '../../storage'
import { openHeaven, type HeavenSession } from './runtime'
import { heavenDomain, initialHeaven, recordOf, recoverHeaven } from './runtimeLedger'
import { parseAction } from './runtimeState'

// Only substitute the transport in Node. The browser tour also inspects the
// four persisted IDB blocks without calling any of these domain functions.
vi.mock('../../storage', async actual => ({
  ...await actual<typeof import('../../storage')>(), connect: vi.fn(),
}))

function transport() {
  let slot: Slot | undefined
  const frames = new Map<string, Frame>()
  const unsupported = () => { throw Error('unexpected transport operation') }
  const repo: Repository = {
    async load() {
      if (!slot) throw Error('not-found')
      return structuredClone(slot)
    },
    async at(pointer) { return structuredClone(frames.get(pointer)!) },
    async transfer(head, owner) {
      if (!slot || !equal(slot.head, head)) return false
      slot.head = { ...head, owner, epoch: String(BigInt(head.epoch) + 1n) }
      return true
    },
    async write({ base, next, active, owner, review }) {
      if (!active() || (base ? !equal(base, slot) : !!slot)) throw Error('head-moved')
      if (slot) review?.(structuredClone(slot.frame.snapshot))
      frames.set(next.pointer, structuredClone(next))
      slot = structuredClone({ frame: next, head: {
        format: 'G05/1', world: next.snapshot.world.world, pointer: next.pointer, branch: next.branch,
        checksum: next.checksum, epoch: base?.head.epoch ?? '1', owner,
      } })
    },
    close() {}, raw: unsupported, original: unsupported,
  }
  vi.mocked(connect).mockResolvedValue(repo)
  return () => structuredClone(slot!.frame)
}

const route = ['引', '承', '承', '引', '消', '引', '引', '引', '引'] as const
const assisted = ['引', '承', '承', '引', '引', '引', '引', '消', '引'] as const
const strike = (session: HeavenSession, action: ThunderAction) => session.submit({ type: 'strike', action })

async function pass(session: HeavenSession, plan: readonly ThunderAction[] = route) {
  await session.submit({ type: 'start' })
  for (const action of plan) await strike(session, action)
  expect(session.read().trial?.status).toBe('ready')
}

describe('G15 · 逐击落档与天门交割', () => {
  it('验签前逐项拒绝缺失、错类型与结构错误的天门档', () => {
    const seed = initialHeaven('world:G15-结构')
    const domain = heavenDomain(seed.world.world)
    const saved = Object(seed.domain)
    const { ascension, setup } = saved
    const cases = [
      [{ format: saved.format, ascension, setup, restMs: 0 }, 'trial'],
      [{ ...saved, restMs: -1 }, 'restMs'],
      [{ ...saved, setup: { ...setup, solved: ['未知'] } }, 'setup.solved[0]'],
      [{ ...saved, ascension: { ...ascension, read: 'false' } }, 'ascension.read'],
      [{ ...saved, ascension: { ...ascension, actor: 'item:剑' } }, 'ascension.actor'],
      [{ ...saved, ascension: { ...ascension, core: { ...ascension.core, qi: 1 } } }, 'ascension.core.qi'],
      [{ ...saved, ascension: { ...ascension, watch: null } }, 'ascension.watch'],
      [{ ...saved, ascension: { ...ascension, book: { ...ascension.book, history: {} } } }, 'ascension.book.history'],
      [{ ...saved, ascension: { ...ascension, archive: [{}] } }, 'ascension.archive[0].kind'],
    ] as const
    for (const [data, field] of cases) {
      const broken = { ...seed, domain: data }
      expect(() => recordOf(broken)).toThrow('g15:domain.' + field)
      expect(() => domain.validate(broken)).toThrow('g15:domain.' + field)
    }
    domain.validate(seed)
  })

  it('损坏的九劫逐击记录不得绕过读取或回放检查', async () => {
    const frame = transport()
    const game = await openHeaven()
    await game.submit({ type: 'start' })
    await strike(game, '引')
    const broken = frame().snapshot
    Object(broken.domain).trial.steps[0].hp = [44, 37]
    expect(() => recordOf(broken)).toThrow('g15:domain.trial.steps[0].hp')
    const reopened = await decodeSave(await encodeSave(broken))
    expect(() => recoverHeaven(reopened)).toThrow('g15:domain.trial.steps[0].hp')
    expect(game.read().trial?.hp).toEqual([44, 37, 44])
    game.close()
  })

  it('试演、换传承、关闭预览不改指针；自报明证或胜负、伪造王档无效', async () => {
    const frame = transport()
    const game = await openHeaven()
    const initial = game.read()
    const draft = rehearseThunder(initial.setup, route)
    expect(draft).toMatchObject({ status: 'preview', spent: 0, hp: [2, 8, 4] })
    for (const inheritance of ['空行', '空核', '铭器'] as const) {
      expect(previewAscension(initial.ascension, inheritance).gain).toBe(92)
    }
    expect(game.read()).toEqual(initial)
    expect(() => parseAction('{"type":"start","proof":"event:自报"}')).toThrow('不得自报')
    expect(() => parseAction('{"type":"guard","won":true}')).toThrow()
    expect(() => parseAction('{"type":"clear","to":1.0000000000000001}')).toThrow()
    const forged = frame().snapshot
    Reflect.set(Object(forged.domain), 'trial', { ...draft, status: 'ready' })
    expect(() => recoverHeaven(forged)).toThrow('g15:domain')
    await expect(game.submit({ type: 'ascend', inheritance: '铭器' })).rejects.toThrow('九劫')
    expect(game.read().version).toBe(initial.version)
    expect(frame().irreversible).toBeNull()
    game.close()
  })

  it('神识逐击实扣，不接受旁观、旧页、过期版本、少报来源；重新打开重发同号不多打一击', async () => {
    const frame = transport()
    const a = await openHeaven()
    await a.submit({ type: 'start' })
    const order = a.prepare({ type: 'strike', action: '引' })
    const missing = structuredClone(order)
    delete missing.sources['item:二代空核']
    await expect(a.submitPrepared(missing)).rejects.toThrow('物账版本')
    const stale = structuredClone(order)
    stale.command = { ...order.command, operation: 'op:迟到' }
    const first = await a.submitPrepared(order)
    expect(first.trial).toMatchObject({ spent: 3600, locked: 28800, hp: [44, 37, 44] })
    const saved = frame()
    const b = await openHeaven()
    expect(b.read().writer).toBe(false)
    await expect(strike(b, '承')).rejects.toThrow('not-writer')
    await b.takeover()
    await expect(strike(a, '承')).rejects.toThrow('lost-writer')
    await b.submitPrepared(structuredClone(order))
    expect(frame()).toEqual(saved)
    await expect(b.submitPrepared(stale)).rejects.toThrow('stale')
    expect(b.read().ascension.spirit).toBe(28800)
    await b.submit({ type: 'pause' })
    await expect(strike(b, '引')).rejects.toThrow()
    await expect(b.submit({ type: 'rest' })).rejects.toThrow('劫中')
    const decoded = await decodeSave(await encodeSave(frame().snapshot))
    expect(recoverHeaven(decoded).trial).toEqual(b.read().trial)
    await b.submit({ type: 'resume' })
    expect((await strike(b, '承')).trial?.hp).toEqual([44, 18, 44])
    a.close()
    b.close()
  })

  it('退劫扣实耗不扣气，仅允许出劫后按 G11 速度静养；耐受断后亦无上界收益', async () => {
    transport()
    const game = await openHeaven()
    const start = game.read().ascension
    await game.submit({ type: 'start' })
    await strike(game, '引')
    const out = await game.submit({ type: 'withdraw' })
    expect(out.ascension).toMatchObject({ spirit: 28800, qi: start.qi, source: 0 })
    expect(out.trial).toMatchObject({ status: 'withdrawn', locked: 0 })
    await expect(game.submit({ type: 'start' })).rejects.toThrow()
    expect(await game.submit({ type: 'rest' })).toMatchObject({ restMs: 900000, ascension: { spirit: 32400 } })
    await game.submit({ type: 'start' })
    for (let i = 0; i < 4; i++) await strike(game, '承')
    expect(game.read()).toMatchObject({
      trial: { status: 'failed', captured: 0 }, ascension: { qi: start.qi, source: 0, spirit: 32400 },
    })
    game.close()
  })

  it('九劫就绪后仍可暂留；同笔交割、断线重送、天赋及回凡重启保留同一份权益', async () => {
    const frame = transport()
    const a = await openHeaven()
    await pass(a)
    const ready = a.read()
    expect(ready.ascension).toMatchObject({ plane: '凡间', spirit: 0, source: 0 })
    const order = a.prepare({ type: 'ascend', inheritance: '空核' })
    const changed = structuredClone(order)
    changed.sources['item:二代空核'] = '88'
    await expect(a.submitPrepared(changed)).rejects.toThrow('source-changed')
    expect(frame().irreversible).toBeNull()
    const guard = a.read()
    const request = a.prepare({ type: 'ascend', inheritance: '空核' })
    await a.submitPrepared(request)
    a.close() // drop the answer, not the committed bytes
    const arrived = frame()
    expect(arrived.irreversible).toBe(guard.pointer)
    const receipt = arrived.snapshot.world.receipts.at(-1)!
    expect(receipt.result.facts.filter(f => f.kind === 'asset').length).toBeGreaterThan(1)
    expect(receipt.result.facts.every(f => f.source === request.command.operation)).toBe(true)
    expect(receipt.result.after.value).toBe(String(BigInt(guard.version) + 1n))
    const b = await openHeaven()
    await b.takeover()
    const upper = await b.submitPrepared(request)
    expect(upper.pointer).toBe(arrived.pointer)
    expect(upper.ascension).toMatchObject({
      plane: '上界', qi: 42000000, spirit: 9500, stones: 30000, source: 92,
      epoch: 1, rebirths: 1, mapped: { qi: '62', spirit: '666.5', forge: '31' },
    })
    expect(upper.ascension.book.world.assets).toEqual(arrived.snapshot.world.assets)
    expect(inspect(upper.ascension.book, 'item:二代空核', ready.ascension.actor).owner).toBe(false)
    expect(inspect(upper.ascension.book, 'item:候潮', 'person:清玄').owner).toBe(true)
    await expect(b.submit({ type: 'return' })).rejects.toThrow('未读')
    await b.submit({ type: 'read' })
    for (const id of ['四象', '种庭', '推演'] as const) await b.submit({ type: 'buy', id })
    expect(b.read().ascension.source).toBe(35)
    expect((await b.submit({ type: 'buy', id: '推演' })).ascension.source).toBe(5)
    await expect(b.submit({ type: 'return', carryItem: 'item:候潮' })).rejects.toThrow()
    await expect(b.submit({ type: 'return', carryStones: 1, carryItem: 'item:二代空核' })).rejects.toThrow()
    const last = b.read()
    const back = b.prepare({ type: 'return' })
    await b.submitPrepared(back)
    b.close()
    const c = await openHeaven()
    await c.takeover()
    const restarted = await c.submitPrepared(back)
    expect(frame().irreversible).toBe(last.pointer)
    expect(restarted.ascension).toMatchObject({
      plane: '凡间', life: 3, epoch: 1, rebirths: 1, source: 5, qi: 20, spirit: 10, stones: 75,
      combatAttack: 0, familiar: { r: 10, s: 2 },
    })
    expect(restarted.trial).toBeNull()
    expect(restarted.ascension.archive.map(a => a.kind)).toEqual(['登临', '回凡'])
    await expect(c.submit({ type: 'start' })).rejects.toThrow()
    await expect(c.submit({ type: 'return' })).rejects.toThrow()
    const corrupted = frame().snapshot
    delete corrupted.claims['g15:ascend:2']
    expect(() => recoverHeaven(corrupted)).toThrow('g15:claims')
    c.close()
  })

  it('实助只耗触发的符；退劫解封未用物，不结余雷，不复活已用符', async () => {
    transport()
    const game = await openHeaven('aided')
    const first = await game.submit({ type: 'start' })
    const actor = first.ascension.actor
    expect(inspect(first.ascension.book, 'item:护地符一', actor).reserved?.value).toBe('1')
    const hit = await strike(game, '引')
    expect(inspect(hit.ascension.book, 'item:护地符一', actor).exists).toBe(false)
    expect(hit.trial?.hp).toEqual([48, 48, 48])
    const exit = await game.submit({ type: 'withdraw' })
    expect(inspect(exit.ascension.book, 'item:护地符二', actor).free?.value).toBe('1')
    expect(inspect(exit.ascension.book, 'item:凝雷盏', actor).free?.value).toBe('1')
    expect(inspect(exit.ascension.book, 'batch:凝雷盏-余雷', actor).exists).toBe(false)
    await game.submit({ type: 'rest' })
    const next = await game.submit({ type: 'start' })
    expect(next.setup.aids?.map(a => a.hit)).toEqual([2, 3])
    expect((await strike(game, '引')).trial?.hp).toEqual([48, 41, 48])
    game.close()
  })

  it('有助九击的余雷只在通关时入盏，重开末击回执不增料', async () => {
    const frame = transport()
    const a = await openHeaven('aided')
    await a.submit({ type: 'start' })
    for (const action of assisted.slice(0, 8)) await strike(a, action)
    const before = a.read().ascension
    expect(inspect(before.book, 'batch:凝雷盏-余雷', before.actor).exists).toBe(false)
    const final = a.prepare({ type: 'strike', action: assisted[8] })
    const pass = await a.submitPrepared(final)
    expect(pass.trial).toMatchObject({ hp: [22, 15, 15], remaining: 1, captured: 49 })
    expect(pass.ascension.spirit).toBe(3600)
    a.close()
    const b = await openHeaven('aided')
    await b.takeover()
    const replay = await b.submitPrepared(final)
    expect(replay.pointer).toBe(pass.pointer)
    const book = replay.ascension.book
    expect(inspect(book, 'batch:凝雷盏-余雷', before.actor).free?.value).toBe('49')
    expect(reconcile(book).ok).toBe(true)
    expect(frame().snapshot.world.assets).toEqual(book.world.assets)
    b.close()
  })
})
