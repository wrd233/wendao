import { ms, readWorld, sequence, version, type Fact, type WorldRecord } from '../contracts'
import { beginGift, shen, sword } from '../relationships'
import { defaultRtsBuild } from '../../engine/sectRtsBuild'

import { describe, expect, it } from 'vitest'
import { createSectRts, stepSectRts } from '../../engine/sectRtsEngine'
import { RTS_MAP_IDS, rtsMap } from '../../data/sectRts'
import { replayField, fieldTravelTicks, type FieldInput, type FieldStrike } from './rts'

const jade: FieldInput = {
  mapId: 'jade_spring', mode: 'trial',
  exercise: [{ node: 'tower', owner: 'enemy', troops: 12 }, { node: 'home', owner: 'player', troops: 13 }],
  body: { id: '沈砚', node: 'tower', realm: 5, health: 1000, shield: 0 },
}
const hit = (frame: number, damage: number, id = String(frame)): FieldStrike =>
  ({ frame, damage, id, target: 'tower', phase: 'normal' })
const owned = (input: FieldInput, tick: number) => replayField(input, tick).nodes.tower.owner

describe('P3 · 原图逐步，个人实伤在原节点结算前', () => {
  it('loads all 42 original maps with the actual duration, world dimensions and fixed clock', () => {
    expect(RTS_MAP_IDS).toHaveLength(42)
    for (const mapId of RTS_MAP_IDS) {
      const result = replayField({ mapId, mode: 'trial' }, 1)
      expect(result).toMatchObject({ width: 200, height: 126, stepMs: 20, tick: 1, duration: rtsMap(mapId).duration })
      expect(Object.keys(result.nodes)).toHaveLength(rtsMap(mapId).nodes.length)
    }
  })
  it('without an intervention the original engine is unchanged, including AI and temple income', () => {
    const classic = createSectRts('jade_spring', 'earth')
    for (let i = 0; i < 600; i++) stepSectRts(classic, 0.02)
    const game = replayField({ mapId: 'jade_spring', mode: 'trial' }, 600)
    expect(game.faith).toBe(classic.sides.player.faith)
    for (const node of Object.values(classic.nodes)) {
      expect(game.nodes[node.id]).toMatchObject({ troops: node.troops, owner: node.owner })
    }
    expect(replayField({ mapId: 'jade_spring', mode: 'trial' }, 50).faith).toBeCloseTo(32.5, 8)
  })
  it('jade results applied to a real node; 3 s continuously after the killing hit, not since entry', () => {
    const input = { ...jade, strikes: [hit(120, 420), hit(60, 480)] }
    const first = replayField(input, 25)
    expect(first.nodes.tower.troops).toBe(6)
    expect(first.strikes[0]).toMatchObject({ lost: 6, carry: 30, frame: 60 })
    expect(owned(input, 199)).toBe('enemy')
    expect(owned(input, 200)).toBe('player')
    expect(replayField(input, 200).flags).toEqual([{ node: 'tower', tick: 200 }])
    const withGeneral = { ...input, generals: [{ node: 'tower', hp: 300 }] }
    expect(replayField(withGeneral, 50).nodes.tower.troops).toBe(4)
    expect(owned(withGeneral, 200)).toBe('enemy')
    expect(replayField(withGeneral, 50).strikes.map(s => s.absorbed)).toEqual([300, 0])
  })
  it('2s counter uses actual troops; G hits at that instant precede the enemy response', () => {
    expect(replayField(jade, 99).counters).toEqual([])
    expect(replayField(jade, 100).counters).toEqual([{ node: 'tower', tick: 100, raw: 360, absorbed: 0, lost: 360 }])
    expect(replayField({ ...jade, strikes: [hit(240, 480)] }, 100).counters[0].raw).toBe(180)
    expect(replayField({ ...jade, strikes: [hit(240, 900)] }, 100).counters).toEqual([])
    expect(replayField({ ...jade, generals: [{ node: 'tower', hp: 1 }] }, 110).counters).toEqual([])
  })
  it('shield first, withdrawal at zero, no duplicated body, no new strike after withdrawal; other lines continue', () => {
    const input = { ...jade, body: { ...jade.body!, health: 100, shield: 40 }, strikes: [hit(300, 450)] }
    const result = replayField(input, 130)
    expect(result.counters[0]).toMatchObject({ absorbed: 40, lost: 100 })
    expect(result.body).toMatchObject({ withdrawn: true, health: 0, node: null })
    expect(result.strikes).toEqual([])
    expect(result.tick).toBe(130)
    expect(result.rejections).toContain('300:不在场')
    expect(() => replayField({ ...jade, occupied: ['沈砚'] }, 10)).toThrow()
    expect(() => replayField({ ...jade, mode: 'actual' }, 10)).toThrow()
    expect(() => replayField({ ...jade, strikes: [hit(1, 1), hit(1, 1)] }, 10)).toThrow()
  })
  it('hold interrupted, movement only along an actual neighbouring edge; no attack over the map', () => {
    expect(fieldTravelTicks('jade_spring', 'home', 'west', 0)).toBe(84)
    expect(fieldTravelTicks('jade_spring', 'home', 'west', 10)).toBe(50)
    expect(() => fieldTravelTicks('jade_spring', 'home', 'enemy', 10)).toThrow()
    const moved: FieldInput = {
      ...jade, strikes: [hit(12, 900), hit(36, 999)],
      commands: [{ kind: 'move', afterTick: 10, to: '05' }],
    }
    const field = replayField(moved, 165)
    expect(field.body?.node).toBe('05')
    expect(field.strikes).toHaveLength(1)
    expect(field.flags).toEqual([])
    expect(field.rejections).toContain('36:不在场')
  })
  it('whole-field disconnect and pause freeze all lanes, commands start on the following tick only', () => {
    const input: FieldInput = { ...jade, commands: [{ kind: 'dispatch', afterTick: 0, from: ['home'], to: 'west', ratio: .5 }] }
    expect(replayField(input, 0).nodes.home.troops).toBe(13)
    const step = replayField(input, 1)
    expect(step.dispatches).toEqual([{ tick: 1, from: 'home', to: 'west', sent: 6, left: 7 }])
    expect(replayField({ ...input, disconnectedAt: 1 }, 400)).toEqual(step)
    expect(replayField({ ...input, pausedAt: 1 }, 400)).toEqual(step)
    expect(replayField({ ...input, disconnectedAt: 1, entrusted: true }, 10).tick).toBe(10)
    expect(replayField(JSON.parse(JSON.stringify(input)), 200)).toEqual(replayField(input, 200))
  })
})

function actualJade() {
  const original = beginGift('world:g16-proof').book.world
  const entry: Fact = {
    at: ms(98000n), event: 'event:玉壶到场', stage: 3, sequence: sequence(0n),
    source: 'op:参战', kind: 'control', actor: shen, subject: 'item:入阵令',
    action: 'G16:join:jade_spring', where: '荒泉', cost: '实走45秒', knownBy: [shen],
    condition: '已到', effect: '唯一实身', rules: original.cursor.rules, cause: null,
  }
  const world: WorldRecord = readWorld({
    ...original, version: version(BigInt(original.version.value) + 1n),
    cursor: { ...original.cursor, completed: { at: entry.at, stage: entry.stage, sequence: entry.sequence, event: entry.event } },
    receipts: [...original.receipts, { kind: 'receipt', command: {
      world: original.world, seen: original.version, operation: entry.source, actor: shen,
      authority: { kind: 'direct', basis: '本人到场' },
      input: { action: entry.action, at: entry.at, subject: entry.subject, quantity: null },
    }, result: { status: 'accepted', before: original.version, after: version(BigInt(original.version.value) + 1n),
      facts: [entry], source: entry.source, changes: [], stop: null } }],
  })
  const rules = { mode: 'conquest', builds: {
    player: defaultRtsBuild('earth', null, 2), enemy: defaultRtsBuild('fire', null, 2),
  }, cooldownScale: 1, startingFaithBonus: 0, startingHqBonus: 0, faithIncomeBonus: 0,
  features: { allowReforge: true, allowRally: false, allowFfa: false } } as const
  return { mapId: 'jade_spring', mode: 'actual', rules, body: { ...jade.body!, id: shen, node: 'home', presentPlace: '荒泉' },
    proof: { world, arrival: entry.event, equipped: [sword] } } as const
}
it('P3 · live entry needs accepted G02 presence evidence and actual held, usable gear', () => {
  const input = actualJade()
  expect(replayField(input, 5)).toMatchObject({ tick: 5, trial: false, body: { node: 'home' } })
  expect(() => replayField({ ...input, proof: undefined }, 1)).toThrow(/到场凭据/)
  expect(() => replayField({ ...input, body: { ...input.body, presentPlace: '西山' } }, 1)).toThrow(/战场/)
  expect(() => replayField({ ...input, proof: { ...input.proof, equipped: ['item:图录'] } }, 1)).toThrow(/实装/)
  expect(() => replayField({ ...input, proof: { ...input.proof, equipped: [sword, sword] } }, 1)).toThrow(/实装/)
  expect(() => replayField({ ...input, proof: { ...input.proof, arrival: 'event:赠与' } }, 1)).toThrow(/到场凭据/)
})
