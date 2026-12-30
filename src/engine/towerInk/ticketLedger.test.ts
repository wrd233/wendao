import { describe, expect, it } from 'vitest'
import { observationWriter, type Observation } from './observation'
import { TicketLedger, type NativeEvent, type TicketRequest } from './ticketLedger'

const phaseID = 'p0'
const rule = { range: 4, hardLockTicks: 12, limit: 2, maxTargets: 3, actionTicks: 5,
  protection: 'control', recoveryTicks: 24 } as const
const rules = { interrupt: rule, gather: rule, ward: { ...rule, protection: 'ward' } } as const
const attempt = (id = 'a') => new TicketLedger(id, phaseID, rules)
const event: NativeEvent = { eventUID: 'cast', kind: 'cast', targetUIDs: ['z', 'b', 'a'],
  phaseID, sourceHp: 1, open: 1, close: 50 }
const actor = { uid: 'caller', phaseID, hp: 1 }
const target = { uid: 'z', hp: 1, phaseID, distance: 4, lineOfSight: true, hit: true }
const request = (rootEventID: string, patch: Partial<TicketRequest> = {}): TicketRequest =>
  ({ rootEventID, origin: 'native', actor, tick: 1, family: 'interrupt', targets: [target], ...patch })
const issue = (book: TicketLedger, eventUID = 'cast', patch: Partial<NativeEvent> = {}) =>
  book.issueRootEvent('native', actor.uid, 0, { ...event, eventUID, ...patch })!

describe('单场有限票据', () => {
  it('16 种独立来源 × 24 个坏信封，全拒绝且不透支真票', () => {
    const withTarget = (data: Partial<typeof target>) => ({ targets: [{ ...target, ...data }] })
    const bad: Partial<TicketRequest>[] = [
      { tick: NaN }, { tick: -1 }, { tick: .5 }, { tick: 0 }, { tick: 50 }, { tick: Infinity },
      { rootEventID: '' }, { rootEventID: 'alien' }, { actor: { ...actor, uid: 'enemy' } },
      { actor: { ...actor, phaseID: 'p1' } }, { actor: { ...actor, hp: 0 } }, { targets: [] },
      { targets: [target, target] }, { targets: [target, target, target, target] },
      ...[NaN, Infinity, -1, 4.0001].map(distance => withTarget({ distance })),
      withTarget({ phaseID: 'p1' }), withTarget({ hp: 0 }), withTarget({ hp: -1 }),
      withTarget({ uid: 'absent' }), withTarget({ hit: false }), withTarget({ lineOfSight: false }),
    ]
    expect(bad).toHaveLength(24)
    for (let i = 0; i < 16; i++) {
      const book = attempt('trial-' + i)
      const kind = (['attack', 'hit', 'cast', 'projectile'] as const)[i % 4]
      const root = issue(book, 'native' + i, { kind })
      for (const invalid of bad) expect(book.consumeTicket(request(root, invalid)).accepted).toBe(false)
      const ok = book.consumeTicket(request(root, { targets: [target,
        { ...target, uid: 'b', distance: 1 }, { ...target, uid: 'a', distance: 1 }] }))
      expect(ok).toMatchObject({ accepted: true, origin: 'derived', parentID: root, targetUIDs: ['a','b','z'], energy: 0 })
      expect(book.consumeTicket(request(root, { family: 'gather' }))).toMatchObject({ rejection: 'SPENT' })
      expect(book.issueRootEvent('native', actor.uid, 1, { ...event, eventUID: 'native' + i })).toBeNull()
    }
  })

  it('派生、伪装成原生的子事件、空根、尸体、影子、反击、过期与跨场不能造票', () => {
    const book = attempt()
    const root = issue(book)
    for (const kind of ['shadow', 'counter', 'copy', 'corpse', 'derived']) {
      expect(issue(book, kind, { kind: kind as NativeEvent['kind'] })).toBeNull()
    }
    for (const patch of [{ sourceHp: NaN }, { sourceHp: 0 }, { parentID: root }, { close: 1 },
      { phaseID: 'other' }, { targetUIDs: ['-1'] }, { targetUIDs: [] }, { open: NaN }])
      expect(issue(book, 'forged', patch)).toBeNull()
    for (let i = 0; i < 256; i++) {
      const child = { ...event, eventUID: 'echo/' + i }
      expect(book.issueRootEvent('derived', actor.uid, 0, child)).toBeNull()
      expect(book.consumeTicket(request(root, { origin: 'derived' }))).toMatchObject({ rejection: 'DERIVED' })
    }
    const other = attempt('b')
    expect(issue(other)).not.toBe(root)
    expect(other.consumeTicket(request(root)).accepted).toBe(false)
    expect(book.consumeTicket(request(root, { tick: 49 })).accepted).toBe(true)
    book.finish()
    expect(book.issueRootEvent('native', actor.uid, 50, { ...event, open: 50, close: 60 })).toBeNull()
    expect(book.consumeTicket(request(root))).toMatchObject({ rejection: 'TERMINAL' })
  })

  it('队伍硬锁、施法动作代价与目标跨族保护独立，换人换波不退款', () => {
    const book = attempt()
    const next = { ...actor, uid: 'ally' }
    const first = issue(book), second = issue(book, 'two', { actorUID: next.uid })
    const third = issue(book, 'three'), fourth = issue(book, 'four')
    expect(book.consumeTicket(request(first))).toMatchObject({ accepted: true, actionAt: 6 })
    expect(book.consumeTicket(request(third, { family: 'ward', tick: 5 }))).toMatchObject({ rejection: 'ACTION_COST' })
    expect(book.consumeTicket(request(third, { family: 'ward', tick: 6 })).accepted).toBe(true)
    expect(book.consumeTicket(request(second, { actor: next, tick: 12 }))).toMatchObject({ rejection: 'FAMILY_LOCK' })
    expect(book.consumeTicket(request(second, { actor: next, tick: 13 }))).toMatchObject({ rejection: 'IMMUNE' })
    expect(book.consumeTicket(request(second, { actor: next, tick: 24, family: 'gather' }))).toMatchObject({ rejection: 'IMMUNE' })
    expect(book.consumeTicket(request(second, { actor: next, tick: 25 })).accepted).toBe(true)
    expect(book.enterPhase('p1', 26)).toBe(true)
    expect(book.enterPhase(phaseID, 0)).toBe(false)
    expect(book.enterPhase(phaseID, 50)).toBe(true)
    expect(book.consumeTicket(request(fourth, { tick: 50 }))).toMatchObject({ rejection: 'UNKNOWN_ROOT' })
    const late = { ...event, open: 50, close: 100 }
    expect(book.issueRootEvent('native', actor.uid, 50, late)).toBeNull()
    const fifth = book.issueRootEvent('native', actor.uid, 50, { ...late, eventUID: 'fifth' })!
    expect(book.consumeTicket(request(fifth, { tick: 50 }))).toMatchObject({ rejection: 'LIMIT' })
  })

  it('战报只在核销后公布，重入复核不能再次消费', () => {
    const rows: Observation[] = []
    const emit = observationWriter({ attemptID: 'a', sourceSHA: 'test', srcTree: 'tree', saveEpoch: '22',
      encounterMode: 'tower', rulesVersion: 'I', seed: 1, setupFingerprint: 'setup', inputTapeHash: 'empty' },
      row => {
        rows.push(row)
        if (row.accepted) book.consumeTicket(request(row.rootEventID))
      })
    const book = new TicketLedger('a', phaseID, rules, emit)
    book.consumeTicket(request(issue(book)))
    expect(rows).toMatchObject([{ before: 0, after: 1, accepted: true, rejection: null },
      { before: 1, after: 1, accepted: false, rejection: 'SPENT' }])
    expect(rows.every(Object.isFrozen)).toBe(true)
  })
})
