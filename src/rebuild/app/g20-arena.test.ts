import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import type { OperationId } from '../../game/contracts'
import { migrationFixture, previewMigration } from '../../game/migration'
import { ARENA_LIMIT, arenaResult, createArena, exportReplay, queueInput, replayArena, stepArena,
  type ArenaInput, type ArenaPacket } from '../arena/engine'
import type { Snapshot } from '../runtime'
import { prepare } from '../runtime/commands'
import { decodeSave, encodeSave } from '../storage'
import { count, wallet } from './activitiesBook'
import {
  arenaChallenge, arenaStatus, grandDomain, grandOrder, initialGrand, inspectGrand, readGrandBook,
  type ArenaAction, type ArenaChallenge, type Move,
} from './grand'
import { forgePreview } from './g20-forge'
import { confirmed, migrationTime } from './grandMigration'

const time = 1_800_000_000_000
const push = { kind: 'activities', action: 'tower:push' } as const
const game = (s: Snapshot) => inspectGrand(s)!
const status = (s: Snapshot) => arenaStatus(game(s))
function amount(s: Snapshot, name: string) {
  const { book, actor } = game(s).personal.self.growth
  return count(book, actor, name, wallet)
}

// Drive the same 120 Hz engine as the mounted stage. Only the G05 candidate
// under review can update the book. No fabricated victory or snapshot edits.
function fight(challenge: ArenaChallenge, inputs: ArenaInput[] = [], ticks = ARENA_LIMIT): ArenaAction {
  const state = createArena(challenge.config)
  for (const input of inputs) queueInput(state, input)
  stepArena(state, ticks)
  return { kind: 'arena', challenge, packet: { replay: exportReplay(state), result: arenaResult(state) } }
}

async function propose(s: Snapshot, move: Move, op: OperationId, settled?: number) {
  const c = grandOrder(s, move, op, settled)
  const proof = await prepare(s, c, { ...s.sources }, grandDomain)
  if ('kind' in proof) throw Error(proof.reason ?? proof.kind)
  proof.review(s)
  return proof
}
async function post(s: Snapshot, move: Move, id: OperationId, settled?: number) {
  const p = await propose(s, move, id, settled)
  const { result } = p.receipt
  expect(result.status, result.status === 'rejected' ? result.reason : id).toBe('accepted')
  return p.snapshot
}

describe('G20 · 同一卷中的实战', () => {
  it('只从当前装束、境界和前沿发令；未筑基不得越权放 Q，试层和预览不动卷', async () => {
    const start = initialGrand('fresh', time)
    const original = structuredClone(start)
    expect(() => arenaChallenge(start, 'frost', 'op:未过')).toThrow('49')
    const early = arenaChallenge(start, 'tower', 'op:初试')
    expect(early.config).toMatchObject({ floor: 1, form: '御剑', stance: '甲', tactics: false })
    expect(Object.isFrozen(early) && Object.isFrozen(early.config)).toBe(true)
    expect(() => fight(early, [{ type: 'q' }])).toThrow('战技')
    expect(fight(early).packet.result.log.some(e => e.q)).toBe(false)
    expect(start).toEqual(original)
    expect(start.domain).not.toHaveProperty('arena')
    expect(start.domain).not.toHaveProperty('forge')
    const newKit = await post(start, { kind: 'activities', action: 'tower:equip:斩岳:乙' }, 'op:整备')
    const change = arenaChallenge(newKit, 'tower', 'op:检视')
    expect(change.config).toMatchObject({ floor: 1, form: '斩岳', stance: '乙' })
    expect(change.weapon).not.toBe(early.weapon)
    expect(change.config.attack).not.toBe(early.config.attack)
    expect(change.config.attack).toBeLessThan(arenaChallenge(initialGrand('lujin', time), 'tower', 'op:另卷').config.attack)
    const expired = await propose(newKit, fight(early), early.id)
    expect(expired.receipt.result).toMatchObject({ status: 'rejected', facts: [], changes: [] })
    expect(expired.snapshot.domain).toEqual(newKit.domain)
  })

  it('实过第五层：锁定开战出力、战中不积等待，物账和长生录同笔；冷读、重投及跨世不再发奖', async () => {
    const atGate = await post(initialGrand('lujin', time), push, 'op:连登')
    expect(status(atGate)).toMatchObject({ cleared: 4, peak: 4, merit: 0 })
    const challenge = arenaChallenge(atGate, 'tower', 'op:实过五', time + 5000)
    expect(challenge.config.floor).toBe(5)
    const move = fight(challenge, [
      { type: 'mode', mode: 'manual' }, { type: 'move', x: .123456789, y: -.35 },
      { type: 'q' }, { type: 'mode', mode: 'auto' },
    ])
    const proof = await propose(atGate, move, challenge.id, time + 18_000)
    const { receipt, snapshot } = proof
    expect(receipt.result.status, receipt.result.status === 'rejected' ? receipt.result.reason : '').toBe('accepted')
    expect(proof.irreversible).toBe(true)
    expect(receipt.result.facts.at(-1)).toMatchObject({ action: '锁妖塔实战', source: challenge.id })
    expect(receipt.result.changes.length).toBeGreaterThan(0)
    expect(snapshot.claims['G20:first:5']).toBe(challenge.id)
    expect(snapshot.world.receipts.length).toBe(atGate.world.receipts.length + 1)
    const cold = await decodeSave(await encodeSave(snapshot))
    const book = readGrandBook(cold)
    expect(book.world.assets).toEqual(snapshot.world.assets)
    expect(auditHistory(book.world, book.history).ok && reconcile(book).ok).toBe(true)
    const g = game(cold)
    expect(g.time).toBe(18_000)
    expect(g.activities.tower.frontier).toMatchObject({ cleared: 5, waitSeconds: 5, creditSeconds: 20 })
    expect(g.arena).toMatchObject({ cleared: 5, peak: 5, merit: 1, last: {
      id: challenge.id, status: 'win', first: true, verified: true, packet: move.packet,
    } })
    expect(arenaResult(replayArena(g.arena!.last.packet.replay))).toEqual(move.packet.result)
    expect(g.voyage.entries.filter(e => e.id === challenge.id)).toMatchObject([{
      status: 'actual', accounts: [{ evidence: receipt.result.facts.at(-1)?.event, title: '锁妖塔实战' }],
    }])
    for (const name of ['旧鳞', '寻宝令']) expect(amount(cold, name)).toBe(amount(atGate, name) + 1)
    expect(await prepare(cold, receipt.command, atGate.sources, grandDomain))
      .toEqual({ kind: 'replay', receipt, changes: [] })
    const conflict = grandOrder(atGate, fight(challenge), challenge.id, time + 18_000)
    expect(await prepare(cold, conflict, atGate.sources, grandDomain)).toMatchObject({ reason: 'conflict', changes: [] })
    const nextLife = await post(cold, { kind: 'gift', action: 'carry' }, 'op:携剑')
    expect(status(nextLife)).toMatchObject({ cleared: 0, peak: 5, merit: 1 })
    expect(() => arenaChallenge(nextLife, 'tower', 'op:未复境')).toThrow('复境')
    const fate = game(nextLife).personal.self.fate!.seats[0].fate
    const settled = await post(nextLife, { kind: 'personal', action: '择命:' + fate }, 'op:择命')
    const back = await post(settled, { kind: 'advance', ms: 8 * 3600_000 }, 'op:走完熟路')
    const again = arenaChallenge(back, 'tower', 'op:新身')
    expect(again.actor).not.toBe(challenge.actor)
    const over = await post(back, fight(again), again.id)
    expect(status(over)).toMatchObject({ cleared: 1, peak: 5, merit: 1, last: { first: false, drops: [] } })
    expect(over.claims).toEqual(cold.claims)
  }, 30_000)

  it('G12 先行与实战共用进度；真寒潭取五十层、复胜不重领，五十一层接同一水线', async () => {
    let s = initialGrand('lujin', time)
    s = await post(s, { kind: 'activities', action: 'tower:equip:斩岳:乙' }, 'op:换装')
    s = await post(s, push, 'op:连登甲')
    s = await post(s, { kind: 'activities', action: 'tower:enter' }, 'op:托管五')
    s = await post(s, push, 'op:连登乙')
    expect(status(s).cleared).toBe(49)
    const frost = arenaChallenge(s, 'frost', 'op:赴寒潭')
    expect(frost.config).toMatchObject({ floor: 50, form: '斩岳', stance: '乙' })
    const first = await post(s, fight(frost), frost.id)
    expect(status(first)).toMatchObject({ cleared: 50, merit: 1, last: { purpose: 'frost', first: true } })
    expect(first.world.receipts.at(-1)?.result.facts.at(-1)?.action).toBe('寒潭实战')
    expect(game(first).activities.tower.frontier.status).toBe('complete')
    const repeated = arenaChallenge(first, 'frost', 'op:再赴')
    const again = await post(first, fight(repeated), repeated.id)
    expect(status(again)).toMatchObject({ cleared: 50, merit: 1, last: { status: 'win', first: false, drops: [] } })
    expect(again.world.assets).toEqual(first.world.assets)
    expect(again.claims).toEqual(first.claims)
    const rising = arenaChallenge(again, 'tower', 'op:再登')
    expect(rising.config.floor).toBe(51)
    const next = await post(again, fight(rising), rising.id)
    expect(status(next)).toMatchObject({ cleared: 51, peak: 51, merit: 2 })
    expect(game(next).activities.tower.frontier.cleared).toBe(50)
    expect(arenaChallenge(next, 'tower', 'op:下一层').config.floor).toBe(52)
    expect(reconcile(readGrandBook(next)).ok).toBe(true)
  }, 45_000)

  it('只有真器在位方可加成；卸下本命后按公架重算，不叠加同型器', async () => {
    const s = initialGrand('legacy', time, confirmed(await previewMigration(migrationFixture('v20'), migrationTime)))
    const held = arenaChallenge(s, 'tower', 'op:在位')
    const id = 'item:旧器:relic_wooden_sword'
    expect(held.weapon).toBe(id)
    const offer = forgePreview(game(s), id, { craft: '收起', seat: '本命' })
    const removed = await post(s, offer.action, 'op:卸下')
    const rack = arenaChallenge(removed, 'tower', 'op:公架')
    expect(rack.weapon).not.toBe(id)
    // G4/H1: r7.0 F=4200. The V20 sword is 5★0淬 (+5/+5); the
    // common specimen is 5★10淬 (+6/+8), not an extra copy of its effects.
    expect(held.config.attack).toBe(Math.floor(4200 * 105 * 105 / 10000))
    expect(rack.config.attack).toBe(Math.floor(4200 * 106 * 108 / 10000))
    expect(rack.config.floor).toBe(held.config.floor)
  }, 20_000)

  it.each([
    [49, '御剑:乙', '回锋'], [0, '引雷:乙', '传导'],
  ] as const)('真实逐击可为凝丹作证：前沿 %i，%s，实得 %s', async (floor, kit, kind) => {
    const bytes = migrationFixture('v21', { ascensionCount: 0, bestTowerWave: floor })
    const s = initialGrand('legacy', time, confirmed(await previewMigration(bytes, migrationTime)))
    const setup = await post(s, { kind: 'activities', action: 'tower:equip:' + kit }, 'op:换式')
    expect(game(setup).personal.self.gates.evidence).toHaveLength(0)
    const c = arenaChallenge(setup, 'tower', 'op:取证')
    const end = await post(setup, fight(c), c.id)
    const evidence = game(end).personal.self.gates.evidence
    expect(evidence).toMatchObject([{ kind, event: 'event:r10:op:取证', mode: '实事' }])
  }, 20_000)

  it('未修成者实败亦记实，前沿、功德、物账均不动，留末八秒供复盘', async () => {
    const bytes = migrationFixture('v21', { ascensionCount: 0, bestTowerWave: 49, realmIndex: 0 })
    const migrated = await previewMigration(bytes, migrationTime)
    const s = initialGrand('legacy', time, confirmed(migrated))
    const c = arenaChallenge(s, 'frost', 'op:败而不赏')
    const lost = await post(s, fight(c, [{ type: 'mode', mode: 'manual' }]), c.id)
    expect(status(lost)).toMatchObject({ cleared: 49, peak: 49, merit: 0, last: { status: 'lose', first: false, drops: [] } })
    expect(lost.world.assets).toEqual(s.world.assets)
    expect(lost.claims).toEqual(s.claims)
    const trace = game(lost).activities.tower.frontier.lastDefeat!
    expect(trace.floor).toBe(50)
    expect(trace.events.length).toBeGreaterThan(0)
    expect(trace.events.every(e => e.tick >= trace.tick - 960)).toBe(true)
    expect(arenaChallenge(lost, 'tower', 'op:再试').config.floor).toBe(50)
  }, 15_000)

  it('封存通行与首赏水线分离；越过 G12 后的巡王仍实物入账', async () => {
    const bytes = migrationFixture('v21', { ascensionCount: 0, realmIndex: 7, bestTowerWave: 73 })
    const s = initialGrand('legacy', time, confirmed(await previewMigration(bytes, migrationTime)))
    expect(status(s)).toMatchObject({ cleared: 73, peak: 73, merit: 0 })
    const first = arenaChallenge(s, 'tower', 'op:七十四')
    expect(first.config.floor).toBe(74)
    const a = await post(s, fight(first), first.id)
    const second = arenaChallenge(a, 'tower', 'op:七十五')
    const b = await post(a, fight(second), second.id)
    expect(status(b)).toMatchObject({ cleared: 75, peak: 75, merit: 2 })
    expect(amount(b, '寻宝令')).toBe(amount(s, '寻宝令') + 1)
    expect(reconcile(readGrandBook(b)).ok).toBe(true)
  }, 20_000)
})

describe('G20 · 不接受客户端裁决', () => {
  it('逐项拒绝跳层、换人、试境、未终局、改血/改击、坐标超界、改招与多塞字段', async () => {
    const s = initialGrand('fresh', time)
    const c = arenaChallenge(s, 'tower', 'op:拒绝')
    const good = fight(c, [{ type: 'aim', x: 1.125, y: 2.25 }])
    const { result, replay } = good.packet
    expect(result.log.length).toBeGreaterThan(0)
    const wrong = (delta: Partial<ArenaPacket>): ArenaAction => ({ ...good, packet: { ...good.packet, ...delta } })
    const cases: ArenaAction[] = [
      { ...good, challenge: { ...c, actor: 'person:旁人' } },
      { ...good, challenge: { ...c, id: 'op:篡号' } },
      { ...good, challenge: { ...c, seen: '777' } },
      { ...good, challenge: { ...c, purpose: 'frost' } },
      fight({ ...c, config: { ...c.config, floor: 7 } }),
      fight({ ...c, config: { ...c.config, attack: 999999 } }),
      fight(c, [], 0),
      wrong({ result: { ...result, hp: result.hp + 1 } }),
      wrong({ result: { ...result, log: result.log.slice(1) } }),
      wrong({ replay: { ...replay, tick: replay.tick + 1 } }),
      wrong({ replay: { ...replay, inputs: [{ tick: 1, input: { type: 'q' } }] } }),
      fight(c, [{ type: 'point', x: 11, y: 3 }]),
      fight(c, [{ type: 'move', x: -2, y: 0 }]),
      wrong({ replay: { ...replay, inputs: [Object.assign({}, replay.inputs[0], { gain: 1 })] } }),
      Object.assign({}, good, { award: true }),
    ]
    for (const [key, move] of cases.entries()) {
      const denied = await propose(s, move, c.id)
      expect(denied.receipt.result, 'forgery #' + key).toMatchObject({ status: 'rejected', facts: [], changes: [] })
      expect(denied.snapshot.domain).toEqual(s.domain)
      expect(denied.snapshot.world.assets).toEqual(s.world.assets)
      expect(denied.snapshot.claims).toEqual(s.claims)
      expect(denied.snapshot.sources).toEqual(s.sources)
    }
    expect(() => grandOrder(s, wrong({ result: { ...result, hp: NaN } }), c.id)).toThrow()
  }, 20_000)

  it('坏卷、篡改投影和伪造战报摘要不能成为下一场依据', async () => {
    const seed = initialGrand('lujin', time)
    const c = arenaChallenge(seed, 'tower', 'op:首关')
    const s = await post(seed, fight(c), c.id)
    const d = s.domain
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('卷首缺失')
    const r = d.reading
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw Error('读数缺失')
    for (const domain of [
      { ...d, arena: 1 }, { ...d, arena: '{}' }, { ...d, forge: '{}' }, { ...d, actor: '伪' },
      { ...d, field: null }, { ...d, wall: 0 }, { ...d, reading: { ...r, qi: -1 } },
      { ...d, reading: { ...r, mark: { style: '照水', step: 999 } } },
    ]) {
      const broken = { ...s, domain }
      expect(() => grandDomain.validate(broken)).toThrow()
      expect(() => arenaChallenge(broken, 'tower', 'op:篡卷')).toThrow()
    }
  })
})
