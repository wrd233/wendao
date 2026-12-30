import { describe, expect, it } from 'vitest'
import { createInitialState } from '../saveEngine'
import { makeInkSetup, type InkSetup } from '../towerFusion'
import {
  ARENA_HZ, ARENA_LIMIT, createArena, inkResult, queueInput, runInkDuel, stepArena,
  type ArenaInput, type ArenaState, type RecordedInput,
} from './index'
import { domainForecast, domainPhase } from './phases'

// Deliberately fixed before calling the domain. No medicine, gear, auto Q or critical hits.
function opponent(patch: Partial<InkSetup> = {}): InkSetup {
  return {
    floor: 5, form: 'sword', stance: 'A', auto: false, fingerprint: 'arena-check',
    player: { hp: 1000, attack: 100, defense: 0, crit: 0, critDamage: 1.5, speed: 1, dodge: 0,
      lifesteal: 0, shield: 0, regen: 0, cdr: 0 },
    enemy: { name: '玄鳞妖蟒', hp: 5000, attack: 40, defense: 0, speed: 1, boss: true,
      domainId: 1, domain: '青林', phase: '遮' },
    pills: [], sect: 0, momentum: 0, revive: 0, focus: false, ultimate: 1,
    ...patch,
  }
}

function issue(s: ArenaState, tick: number, ...inputs: ArenaInput[]) {
  stepArena(s, tick - s.tick - 1)
  for (const input of inputs) queueInput(s, input)
  stepArena(s)
}

describe('定式出手与原塔同根', () => {
  it('寒潭只换迟归：在打中而非出手时看冰，回锋于 192 刻吃到露', () => {
    const setup = opponent()
    setup.floor = 50
    setup.enemy.domainId = 3
    setup.player.attack = 480
    const early = stepArena(createArena(setup), 192)
    const late = stepArena(createArena({ ...setup, stance: 'B' }), 192)
    expect(early.log.map(h => [h.kind, h.tick, h.phase, h.actual])).toEqual([
      ['去', 36, '常', 576], ['回', 108, '冰', 92.16],
    ])
    expect(late.log.map(h => [h.kind, h.tick, h.phase, h.actual])).toEqual([
      ['去', 36, '常', 336], ['回', 192, '露', 823.68],
    ])
    expect(domainForecast(3, 167)).toMatchObject({ now: '冰', next: '露', inTicks: 1 })
    expect(domainPhase(3, 168, '回', 130).percent).toBe(132)
  })

  it.each([
    ['sword', '去回', '去回', '借剑', 1, 4],
    ['blade', '扫劈', '劈', '收山', 43, 1],
    ['thunder', '霆余', '霆余余', '点雷', 1, 1],
    ['gu', '蛊蛊蛊爆', '蛊蛊爆', '移雾', 61, 4],
    ['star', '环环环束', '环环环束', '交曜', 1, 1],
  ] as const)('%s 的两式节拍、落点与战技各自生效', (form, a, b, skill, at, count) => {
    const first = stepArena(createArena(opponent({ form })), 240)
    const second = stepArena(createArena(opponent({ form, stance: 'B' })), 240)
    expect(first.log.map(h => h.kind).join('')).toBe(a)
    expect(second.log.map(h => h.kind).join('')).toBe(b)
    expect(first.log.map(h => h.tick)).not.toEqual(second.log.map(h => h.tick))
    const s = createArena(opponent({ form }))
    issue(s, 1, { type: 'q' }, { type: 'q' })
    stepArena(s, 253)
    const hits = s.log.filter(h => h.kind === skill && h.actual > 0)
    expect(hits).toHaveLength(count)
    expect(hits[0].tick).toBe(at)
    expect(s.tally.q).toBe(1)
    expect(s.tally.manual).toBe(true)
  })

  it('同敌只换定式可翻盘，真实初始乘区不会被战斗反写', () => {
    const fresh = createInitialState(888)
    const a = makeInkSetup(fresh, { form: 'blade', stance: 'A', auto: true }, 10)
    const b = makeInkSetup(fresh, { form: 'blade', stance: 'B', auto: true }, 10)
    const untouched = structuredClone(a)
    expect(a.enemy).toEqual(b.enemy)
    expect(a.player).toEqual(b.player)
    expect(runInkDuel(a).won).toBe(false)
    expect(runInkDuel(b).won).toBe(true)
    expect(a).toEqual(untouched)
  })

  it('多敌总血只分一次，千层之后沿用山外峰最后一百五十层的阵位', () => {
    const fresh = createInitialState(200)
    const generate = (floor: number) =>
      createArena(makeInkSetup(fresh, { form: 'sword', stance: 'A', auto: true }, floor))
    const first = generate(1)
    expect(first.enemies.map(e => e.name)).toEqual(['山狼', '木盾卒', '飞鼠', '山狼', '木盾卒', '飞鼠'])
    expect(first.enemies.reduce((n, e) => n + e.hp, 0)).toBeCloseTo(first.setup.enemy.hp, 6)
    const shape = (s: ArenaState) => s.enemies.map(e => [e.role, e.x, e.y, e.spawnTick])
    expect(shape(generate(1001))).toEqual(shape(generate(851)))
    expect(shape(generate(1151))).toEqual(shape(generate(851)))
    expect(generate(1005).floor.domain).toBe(14)
    expect(runInkDuel(generate(1005).setup).ticks).toBeGreaterThan(0)
    expect(() => createArena(opponent({ floor: 1.5 }))).toThrow()
  })
})

describe('有缘由的手操', () => {
  it('白尖从第 216 刻锁定，恰好 29 刻可化解，早一刻则中招', () => {
    const good = stepArena(createArena(opponent()), 216)
    expect(good.hazards[0]).toMatchObject({ start: 216, end: 306, white: true, shape: 'line' })
    issue(good, 278, { type: 'guard' })
    expect(good.player.guardUntil).toBe(307)
    stepArena(good, 28)
    expect(good.tally).toMatchObject({ guards: 1, counters: 1 })
    expect(good.player.hp).toBe(1000)
    expect(good.log.at(-1)).toMatchObject({ kind: '化解', actual: 20 })
    const early = createArena(opponent())
    issue(early, 277, { type: 'guard' })
    stepArena(early, 29)
    expect(early.tally.counters).toBe(0)
    expect(early.player.hp).toBe(960)
  })

  it('极闪只有 17 刻、2.2 步，末六刻迎刃可反击；来迟、提前均不能冒领', () => {
    function lunge(at: number) {
      const s = createArena(opponent())
      issue(s, at, { type: 'move', x: 1, y: 0 }, { type: 'dash' })
      return stepArena(s, 306 - s.tick)
    }
    const perfect = lunge(290)
    expect(perfect.player.dashUntil).toBe(307)
    expect(perfect.player.x).toBeCloseTo(.6, 8)
    expect(perfect.log.at(-1)).toMatchObject({ kind: '极闪', actual: 45 })
    expect(lunge(289).player.hp).toBe(960)
    const safe = lunge(306)
    expect(safe.player.hp).toBe(1000)
    expect(safe.log.at(-1)?.kind).toBe('闪避')
  })

  it('亲控改变走位不移动旧落点；神识每 0.2 秒择路，接手不重置招式', () => {
    const s = stepArena(createArena(opponent({ auto: true })), 230)
    expect(s.decisions.map(d => d.tick)).toEqual([1, 25, 49, 73, 97, 121, 145, 169, 193, 217])
    const target = structuredClone(s.hazards[0])
    const before = s.player.ready.q
    issue(s, 231, { type: 'move', x: 0, y: 1 })
    stepArena(s, 63)
    expect(s.mode).toBe('manual')
    expect(s.hazards[0]).toEqual(target)
    expect(s.decisions.at(-1)?.tick).toBe(217)
    issue(s, 295, { type: 'mode', mode: 'auto' })
    expect(s.decisions.at(-1)?.tick).toBe(295)
    expect(s.player.ready.q).toBe(before)
    expect(s.tally.q).toBe(1)
  })

  it('留一招只留神通。托管中手动打断、续战，不替玩家做第二次决定', () => {
    const s = createArena(opponent({ auto: true, focus: true }))
    issue(s, 1, { type: 'hold', hold: true })
    stepArena(s, 220)
    expect(s).toMatchObject({ hold: true, mode: 'auto', tally: { q: 1, casts: 0, manual: false } })
    issue(s, 222, { type: 'art' }, { type: 'art' })
    expect(s).toMatchObject({ hold: false, mode: 'auto', tally: { casts: 1, interrupts: 1, manual: true } })
    expect(s.hazards).toHaveLength(0)
    expect(s.log.at(-1)?.kind).toBe('断法')
    const idle = createArena(opponent())
    issue(idle, 1, { type: 'mode', mode: 'auto' }, { type: 'hold', hold: true })
    issue(idle, 2, { type: 'mode', mode: 'manual' })
    expect(idle.tally.manual).toBe(false)
  })

  it('半血只暴走一次，血潮十二道环刃在场可清，不把已经出手的招算断法', () => {
    const setup = opponent({ focus: true })
    setup.enemy.hp = 600
    const s = createArena(setup)
    stepArena(s, 276)
    expect(s.tally.enraged).toBe(true)
    expect(s.log.filter(h => h.kind === '暴走')).toHaveLength(1)
    stepArena(s, 98)
    expect(s.hazards[0]).toMatchObject({ name: '环刃血潮', barrage: true })
    stepArena(s, 78)
    expect(s.shots).toHaveLength(12)
    issue(s, 453, { type: 'art' })
    expect(s.shots).toHaveLength(0)
    expect(s.tally.interrupts).toBe(0)
    expect(s.log.at(-1)?.description).toBe('妖弹尽散')
  })

  it('等待只抵行程。破阵剑意须本人出招方可加持，且只在首破前有效', () => {
    const ordinary = createArena(opponent())
    const waiting = createArena(opponent({ momentum: 1800, intentStacks: 5 }))
    stepArena(ordinary, 108)
    stepArena(waiting, 108)
    expect(waiting.log).toEqual(ordinary.log)
    const manual = createArena(opponent({ momentum: 1800, intentStacks: 5, breakBonus: .22 }))
    issue(manual, 1, { type: 'point', x: -1.2, y: 0 })
    stepArena(manual, 35)
    expect(manual.log[0].poise).toBe(1.94)
    expect(manual.log[0].actual).toBe(ordinary.log[0].actual)
    stepArena(manual, 1056)
    const follow = manual.log.find(h => h.kind === '去' && h.tick > 876)
    expect(follow?.poise).toBe(1.22)
  })
})

describe('整局、重演与旧塔的战备', () => {
  it.each(['sword', 'blade', 'thunder', 'gu', 'star'] as const)('%s 逐击与整段推进同账，输入无关画幅', form => {
    const setup = opponent({ form, stance: 'B', auto: true, focus: true })
    const live = createArena(setup)
    const tape: RecordedInput[] = [
      { tick: 1, input: { type: 'hold', hold: true } },
      { tick: 50, input: { type: 'move', x: .85, y: -.15 } },
      { tick: 73, input: { type: 'move', x: 0, y: 0 } },
      { tick: 115, input: { type: 'aim', x: 2, y: -.04 } },
      { tick: 196, input: { type: 'dash' } },
      { tick: 256, input: { type: 'art' } },
      { tick: 256, input: { type: 'mode', mode: 'auto' } },
    ]
    for (const { tick, input } of tape) {
      stepArena(live, tick - live.tick - 1)
      queueInput(live, input)
    }
    while (live.status === 'running') stepArena(live)
    const bulk = createArena(setup)
    bulk.inputs = structuredClone(tape)
    stepArena(bulk, ARENA_LIMIT)
    expect(JSON.stringify(bulk.log)).toBe(JSON.stringify(live.log))
    expect(inkResult(live)).toEqual(runInkDuel(setup, tape))
    expect(inkResult(live)).toMatchObject({ manual: true, combo: true, tape })
    expect(() => runInkDuel(setup, [...tape, { tick: ARENA_LIMIT, input: { type: 'art' } }])).toThrow()
  })

  it('拒绝倒序、无效坐标与未完局结果；决断有时限', () => {
    const setup = opponent()
    const s = createArena(setup)
    expect(() => inkResult(s)).toThrow()
    expect(() => queueInput(s, { type: 'point', x: NaN, y: 0 })).toThrow()
    expect(() => runInkDuel(setup, [
      { tick: 2, input: { type: 'dash' } },
      { tick: 1, input: { type: 'guard' } },
    ])).toThrow()
    expect(s.inputs).toEqual([])
    setup.player.hp = 99999
    setup.enemy.hp = 99999999
    expect(runInkDuel(setup)).toMatchObject({ reason: 'timeout', ticks: 120 * ARENA_HZ, won: false })
  })

  it('玄都护命先耗神通，丹气还生只一次，不能循环救命', () => {
    const setup = opponent({ focus: true, revive: .3, lawRules: { lifeGuardCharge: 42 } })
    setup.player.hp = 30
    const s = stepArena(createArena(setup), 306)
    expect(s.player).toMatchObject({ hp: 1, charge: 58 })
    stepArena(s, 239)
    expect(s.player.hp).toBe(9)
    stepArena(s, 239)
    expect(s.status).toBe('lose')
    expect(inkResult(s).lawWitnesses).toEqual(['life_guard'])
    expect(s.log.filter(h => h.kind === '还生')).toHaveLength(1)
  })

  it('洞悉给亲控多十刻预警；红弧不是白尖，架势仍受伤', () => {
    const setup = opponent({ warning: .08 })
    const s = stepArena(createArena(setup), 216)
    const auto = stepArena(createArena({ ...setup, auto: true }), 216)
    expect(s.hazards[0].end).toBe(316)
    expect(auto.hazards[0].end).toBe(306)
    issue(s, 542, { type: 'guard' })
    expect(s.hazards[0].white).toBe(false)
    stepArena(s, 13)
    expect(s.player.hp).toBe(920)
    expect(s.tally.counters).toBe(0)
  })

  it('额外剑影、火莲、引雷、弟子与星盘各自按触发出手，不引发连锁回响', () => {
    const classic = makeInkSetup(createInitialState(888), { form: 'sword', stance: 'A', auto: false }, 5)
    const setup = opponent({
      gear: { ...classic.gear!, echoCrit: true, fireLotus: true, spiritOnHit: true },
      stars: { ...classic.stars!, lightning: true },
      chief: { name: '清玄', force: 1.2, style: 'thunder', interval: 2 },
    })
    setup.player.crit = 1
    const s = stepArena(createArena(setup), 36)
    expect(s.log.map(h => [h.kind, h.actual])).toEqual([['去', 180], ['真火', 86.4], ['星雷', 70]])
    expect(s.player.charge).toBe(76)
    stepArena(s, 204)
    expect(s.log.filter(h => h.kind === '余剑').map(h => h.actual)).toEqual([63])
    expect(s.log.at(-1)).toMatchObject({ kind: '弟子引雷', tick: 240, actual: 120 })
    expect(s.moments).toContain('star')
  })

  it('迟到的本人出招不能把托管破定补认成两段亲破', () => {
    const setup = opponent({ auto: true, focus: true })
    setup.player.hp = 9999
    const alone = runInkDuel(setup)
    expect(alone).toMatchObject({ manual: false, doubleBreak: false, combo: false })
    expect(alone.casts).toBeGreaterThan(0)
    const late = runInkDuel(setup, [{ tick: alone.ticks - 1, input: { type: 'aim', x: 3, y: 0 } }])
    expect(late).toMatchObject({ manual: true, doubleBreak: false, combo: false })
  })
})
