import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import { SMALL_CIRCUIT, aspectCandidates, growthView } from '../../game/cultivation'
import { migrationFixture, previewMigration } from '../../game/migration'
import { validateAttention } from '../../game/time'
import { actActivities } from './activities'
import { actField } from './clockField'
import { advanceGrand, attendGrand } from './clock'
import type { Grand } from './grand'
import { initialGrand, inspectGrand } from './grandCore'
import { confirmed, legacySample, migrationTime } from './grandMigration'
import { actPersonal, breathMs, observePersonal, personalBoundary, personalView } from './personal'
import { heavenOf } from './personalHeaven'

const at = 1_800_000_000_000
const hour = 3_600_000

function gameOf(snapshot: ReturnType<typeof initialGrand>) {
  const game = inspectGrand(snapshot)
  if (!game) throw Error('未能重建开卷')
  return game
}
async function open(bytes: Uint8Array) {
  const preview = await previewMigration(bytes, migrationTime)
  return gameOf(initialGrand('legacy', at, confirmed(preview)))
}

function actor(start: Grand) {
  let game = start
  let nonce = 0
  return {
    get current() { return game },
    get player() { return game.personal },
    get body() { return game.personal.self.growth },
    act(action: string) {
      const op = `op:r10:journey:${++nonce}` as const
      game = attendGrand(observePersonal(game, actPersonal(game, action, op), op))
    },
    visit(action: string) {
      const op = `op:r10:visit:${++nonce}` as const
      const after = action === 'plant' ? actField(game, { kind: 'field', mode: 'plant' }, op) :
        actActivities(game, { kind: 'activities', action }, op)
      game = attendGrand(observePersonal(game, after, op))
    },
    pass(ms = breathMs(game)) {
      expect(ms).toBeGreaterThan(0)
      game = observePersonal(game, advanceGrand(game, game.wall, ms), `op:r10:pass:${++nonce}`)
    },
  }
}

describe('G17 · personal journey', () => {
  it('reaches the first and second mortal decisions by ordinary breath, not a rank shortcut', () => {
    const me = actor(gameOf(initialGrand('fresh', at)))
    expect(me.body).toMatchObject({ r: 0, s: 0, qi: 20 })
    expect(personalView(me.current).stones).toBe(75)
    expect(() => me.act('九雷:self')).toThrow()
    me.pass()
    expect(me.body).toMatchObject({ r: 1, s: 0, qi: 90 })
    for (const point of SMALL_CIRCUIT) me.act('贯通:' + point)
    expect(me.body.qi).toBe(0)
    me.pass()
    expect(growthView(me.body).atGate).toBe(true)
    me.pass(8 * hour)
    expect(me.body.r).toBe(1)
    expect(me.body.foundation).toBeGreaterThan(0)
    expect(growthView(me.body).bodyCount).toBeGreaterThan(0)
    me.act('九雷:self')
    expect(me.body.r).toBe(2)
    me.act('导流:聚气')
    me.pass()
    expect(me.body.r).toBe(3)
    expect(() => me.act('凝丹:混元')).toThrow()
    me.act('问心:中留')
    me.act('凝丹:混元')
    expect(me.body.r).toBe(4)
    expect(me.player.self.gates.aspect).toBe('混元')
    me.pass()
    me.act('问心:分用')
    me.act('九雷:mind')
    expect(me.body.r).toBe(5)
    expect(reconcile(me.body.book).ok).toBe(true)
  })

  it('joins real G11 proofs to G12 fights, observation, G13 water and G07 delivery; a loadout alone proves nothing', () => {
    const me = actor(gameOf(initialGrand('fresh', at)))
    me.pass()
    for (const node of SMALL_CIRCUIT) me.act('贯通:' + node)
    me.pass()
    me.act('九雷:self')
    expect(aspectCandidates(me.player.self.gates)).toContain('守一')
    me.visit('water:warm')
    expect(aspectCandidates(me.player.self.gates)).toContain('五行')
    me.visit('tower:equip:御剑:乙')
    expect(aspectCandidates(me.player.self.gates)).not.toContain('剑心')
    me.visit('tower:push')
    expect(aspectCandidates(me.player.self.gates)).toContain('剑心')
    me.visit('tower:equip:引雷:甲')
    for (let i = 0; i < 4 && !aspectCandidates(me.player.self.gates).includes('天雷'); ++i) {
      me.visit(me.current.activities.tower.frontier.status === 'gate' ? 'tower:enter' : 'tower:push')
    }
    expect(aspectCandidates(me.player.self.gates)).toContain('天雷')
    me.pass()
    me.act('问心:中留')
    me.visit('tower:explore:copy')
    me.visit('tower:explore:groove')
    expect(aspectCandidates(me.player.self.gates)).toContain('识用')
    me.act('辨迹:二')
    me.pass(1000)
    me.visit('tower:explore:water')
    expect(aspectCandidates(me.player.self.gates)).toContain('清明')
    for (const key of ['note', 'hook', 'dodge', 'pick']) me.visit('tower:explore:' + key)
    me.visit('plant')
    me.pass(200_000)
    expect(aspectCandidates(me.player.self.gates)).toContain('长青')
    me.act('凝丹:五行')
    expect(me.player.self.gates.aspect).toBe('五行')
  }, 20_000)

  it('takes a mortal through all four D3 changes without treating the clock as evidence', () => {
    const me = actor(gameOf(initialGrand('lujin', at)))
    const full = () => {
      for (let i = 0; i < 8 && !growthView(me.body).atGate; i++) me.pass()
      expect(growthView(me.body).atGate).toBe(true)
    }
    full()
    expect(() => me.act('九雷:mind')).toThrow(/证/)
    me.act('寻泉')
    me.pass()
    me.act('挪两股')
    me.pass()
    me.act('验泉')
    for (const [proof, r] of [['', 6], ['封界', 8], ['复现', 9], ['两脉', 10]] as const) {
      full()
      if (proof) me.act(proof)
      me.act('九雷:mind')
      expect(me.body.r).toBe(r)
    }
    full()
    expect(me.player.self.gates.proofs.map(x => x.kind)).toEqual(['入世', '立界', '初境', '入法'])
    expect(me.player.trial).toBeNull()
  }, 20_000)

  it('does not manufacture G15 evidence from legacy completion and pays exactly once through a true return', async () => {
    const original = await open(legacySample('summit'))
    const me = actor(original)
    expect(() => me.act('天门:引劫')).toThrow(/亲历/)
    me.act('天门:直给')
    expect(me.player.witness).toBeNull()
    me.act('天门:合证')
    me.act('天门:引劫')
    const mind = me.body.mind
    me.act('天门:引')
    me.act('天门:挂起')
    me.pass(8 * hour)
    expect(me.body.mind).toBe(mind - 3600)
    const back = actor(structuredClone(me.current))
    back.act('天门:续劫')
    for (const method of '承承引消引引引引') back.act('天门:' + method)
    expect(back.player.trial?.status).toBe('ready')
    expect(back.body.mind).toBe(mind - back.player.trial!.spent)
    back.act('天门:确认登临:空核')
    expect(back.player.epoch).toBe(original.personal.epoch + 1)
    expect(back.player.irreversible).toBe(true)
    expect(back.body).toMatchObject({ r: 11, qi: 42_000_000, mind: 9500 })
    expect(personalView(back.current).stones).toBe(30_000)
    expect(back.player.sky.mapped?.qi).toBe('62')
    expect(() => back.act('天门:确认登临:空核')).toThrow()
    expect(() => back.act('天门:确认回凡')).toThrow()
    back.act('天门:登临纸')
    back.act('天门:天赋:四象')
    for (const response of ['留步', '守中', '辨身', '移身', '换招']) {
      back.act('天门:入渊')
      back.act('天门:应法:' + response)
      expect(back.player.sky.lastDuel?.won).toBe(true)
    }
    expect(back.player.sky).toMatchObject({ rank: 5, floor: 75, guardianSource: 300 })
    const source = back.player.source
    const life = back.player.self.life
    back.act('天门:确认回凡')
    expect(back.player.source).toBe(source)
    expect(back.player.epoch).toBe(original.personal.epoch + 1)
    expect(back.player.self.life).toBe(life + 1)
    expect(personalView(back.current).stones).toBe(75)
    expect(heavenOf(back.current).combatAttack).toBe(0)
    expect(back.player.witness).toBeNull()
    expect(back.body.r).toBe(0)
    back.act('择命:' + back.player.self.fate!.seats[0].fate)
    expect(personalBoundary(back.current)).toBeGreaterThan(0)
    back.pass()
    expect(back.player.self.road?.status).toBe('recovered')
    expect(back.body).toMatchObject({ r: 10, s: 2 })
    expect(back.player.trial).toBeNull()
    expect(auditHistory(back.body.book.world, back.body.book.history).ok).toBe(true)
    expect(reconcile(back.body.book).ok).toBe(true)
  }, 30_000)

  it('maps W2 time rights to both G03 and G11 without turning a reload into participation', async () => {
    const legacy = await open(migrationFixture('v21', { daoUpgrades: { dao_offline_extend: 1 } }))
    const me = actor(legacy)
    const start = BigInt(me.body.attention.effective.value)
    const expected = BigInt(40 * hour) // 筑基 36h + one W2 level
    me.pass(Number(expected) + 2 * hour)
    const a = me.body.attention
    validateAttention(a)
    expect(me.current.clock.attention.limit.value).toBe(String(expected))
    expect(BigInt(a.effective.value) - start).toBe(expected + BigInt(hour))
    expect(a.limit.value).toBe(String(expected))
  })
})
