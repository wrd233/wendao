import { describe, expect, it } from 'vitest'
import {
  BATTLE_FORMS, BATTLE_STYLES, canRush, canWaitFrontier, createFrontier, enterFrontier, estimateFloor,
  floorBattle, nextTowerLife,
  pauseFrontier, pushFrontier, replayTowerFloor, simulateBattle, towerFingerprint, towerFloor, waitFrontier,
  type BattleBuild, type Frontier,
} from './index'

const late: BattleBuild = { form: '御剑', style: '乙', attack: 480, body: 480 }
const early: BattleBuild = { ...late, style: '甲' }
const weak: BattleBuild = { ...late, attack: 1, body: 1 }

// All the way from floor 1: never seed an entitlement, a win or a waiting balance.
const first = pushFrontier(createFrontier(), late)
const beyond = enterFrontier(waitFrontier(first, 600), late)
const frost = pushFrontier(beyond, late)
const completed = enterFrontier(frost, late)
const reload = (s: Frontier): Frontier => JSON.parse(JSON.stringify(s))

describe('I1/U2 · 实战装配与停门', () => {
  it('五形甲乙均从第一层走完真实五十战，每一刻战时单独入账', () => {
    for (const form of BATTLE_FORMS) for (const style of BATTLE_STYLES) {
      const build = { form, style, attack: 1200, body: 1200, q: true, seed: 812 }
      const gate = pushFrontier(createFrontier(), build)
      const last = pushFrontier(enterFrontier(waitFrontier(gate, 120), build), build)
      const result = enterFrontier(last, build)
      expect([gate.cleared, last.cleared, result.cleared], form + style).toEqual([4, 49, 50])
      expect(result.route.every((s, i) => s.floor === i + 1 && s.outcome === 'win' && s.ticks > 0)).toBe(true)
      expect(result.battleTicks).toBe(result.route.reduce((sum, s) => sum + s.ticks, 0))
      expect(result).toMatchObject({ travelSeconds: 1200, spentSeconds: 480 })
      expect(result.wins).toHaveLength(50)
    }
  })

  it('六体分血至万分；迟到、反向和独战不拿总血冒充首只', () => {
    for (let n = 1; n <= 50; n++) {
      const site = towerFloor(n)
      const { enemies } = floorBattle(late, site)
      const parts = enemies.map(e => Math.round(e.hp * 10000))
      const total = site.pressure * site.hpPercent * 100
      expect(parts.reduce((a, b) => a + b), '总血 ' + n).toBe(total)
      if (n % 5 === 0) {
        expect(enemies).toHaveLength(1)
        expect(enemies[0].name).toBe(site.squad[0])
      } else {
        expect(enemies.map(e => e.name)).toEqual([...site.squad, ...site.squad])
        expect(parts[0]).toBe(Math.floor(total / 6) + total % 6)
        expect(parts.slice(1)).toEqual(Array(5).fill(Math.floor(total / 6)))
        const delay = site.tempo === '分流' ? 96 : site.tempo === '后至' ? 192 : 0
        expect(enemies.map(e => e.spawnTick)).toEqual([0, 0, 0, delay, delay, delay])
      }
    }
    expect(floorBattle(late, towerFloor(4)).enemies[3].x).toBe(2)
  })

  it('未入关的估算、看影和重复下令不授交手、首赏或熟路', () => {
    expect(first).toMatchObject({ status: 'gate', cleared: 4, travelSeconds: 120, met: [1, 2, 3, 4], prizes: [] })
    expect(towerFloor(5).sign).toContain('扫尾')
    expect(towerFloor(50).sign).toContain('两次冰')
    expect(estimateFloor(50, late).advice).toBe('尚无把握')
    expect(simulateBattle(floorBattle(late, towerFloor(5))).won).toBe(true)
    expect(pushFrontier(first, late)).toEqual(first)
    expect(canRush(first, 5, late)).toBe(false)
    expect(() => replayTowerFloor(first, 5, late)).toThrow()
    expect(() => pushFrontier(first, late, 51)).toThrow()
    expect(() => waitFrontier(first, -1)).toThrow()
    expect(() => waitFrontier(first, 0.5)).toThrow()
    expect(() => waitFrontier(first, Number.MAX_SAFE_INTEGER + 1)).toThrow()
  })

  it('主动只打一层，省未走的路，不省实战也不延续药令', () => {
    const entered = enterFrontier(createFrontier(), late)
    expect(entered).toMatchObject({ cleared: 1, status: 'ready', travelSeconds: 0, target: 0 })
    expect(entered.battleTicks).toBe(first.route[0].ticks)
    const third = pushFrontier(entered, late, 3)
    expect(third).toMatchObject({ cleared: 3, status: 'ready', travelSeconds: 60, target: 0 })
    expect(pushFrontier(third, late, 2)).toBe(third)
    expect(enterFrontier(completed, late)).toBe(completed)
  })
})

describe('I2 · 只抵已获准的后程', () => {
  it('1:4，合计封顶，分段等待同账；撤推可重许，新世清零', () => {
    expect(waitFrontier(createFrontier(), 120).creditSeconds).toBe(0)
    const waiting = waitFrontier(first, 120)
    expect(waiting.creditSeconds).toBe(480)
    const paused = pauseFrontier(waiting)
    expect(waitFrontier(paused, 600)).toBe(paused)
    const resumed = pushFrontier(paused, late)
    expect(waitFrontier(resumed, 480)).toEqual(waitFrontier(first, 600))
    expect(beyond.creditSeconds).toBe(1800)
    expect(waitFrontier(beyond, 600)).toBe(beyond)
    expect(nextTowerLife(waiting)).toMatchObject({ life: 2, cleared: 0, peak: 4, creditSeconds: 0, target: 0 })
  })

  it('不越过下一道门；常路30、五倍路60；末段仅扣实际路，下一门可接着积', () => {
    const partial = pushFrontier(enterFrontier(waitFrontier(first, 8), late), late, 10)
    expect(partial.route[5]).toMatchObject({ floor: 6, savedSeconds: 30, roadSeconds: 0 })
    expect(partial.route[6]).toMatchObject({ floor: 7, savedSeconds: 2, roadSeconds: 28 })
    expect(partial.last).toMatchObject({ floor: 10, savedSeconds: 0, roadSeconds: 60 })
    expect(frost).toMatchObject({
      status: 'gate', cleared: 49, travelSeconds: 120, spentSeconds: 1560, creditSeconds: 240,
    })
    expect(frost.met.includes(50)).toBe(false)
    expect(waitFrontier(frost, 120).creditSeconds).toBe(720)
    expect(waitFrontier(frost, 600).creditSeconds).toBe(1800)
    const slow = pushFrontier(enterFrontier(first, late), late)
    expect(slow.travelSeconds).toBe(1680)
    expect(slow.route.map(s => s.ticks)).toEqual(frost.route.map(s => s.ticks))
    expect(slow.battleTicks).toBe(frost.battleTicks)
  })

  it('显式分层推进和一次推到门口相同；插入旧战不更改命令或余额', () => {
    let stepped = reload(beyond)
    for (let n = 6; n <= 50; n++) stepped = pushFrontier(stepped, late, n)
    expect(stepped).toEqual(frost)
    const old = replayTowerFloor(stepped, 5, late)
    expect(old.last).toMatchObject({ via: 'repeat', outcome: 'win', prizes: [], savedSeconds: 0, roadSeconds: 0 })
    expect(old).toMatchObject({ status: 'gate', cleared: 49, target: 50, creditSeconds: 240 })
    expect(old.prizes).toEqual(stepped.prizes)
    expect(old.battleTicks).toBe(stepped.battleTicks + old.last!.ticks)
  })

  it('普通阻败在路尾不退路，不积新势、不自动再打；原地重试不再收费', () => {
    const fail = pushFrontier(beyond, weak, 6)
    expect(fail).toMatchObject({ status: 'defeat', cleared: 5, creditSeconds: 1770, spentSeconds: 30 })
    expect(waitFrontier(fail, 300)).toBe(fail)
    expect(pushFrontier(fail, weak, 6)).toEqual(fail)
    const retry = enterFrontier(fail, late)
    expect(retry).toMatchObject({ cleared: 6, creditSeconds: 1770, spentSeconds: 30, pending: [] })
    expect(retry.last).toMatchObject({ via: 'enter', roadSeconds: 0, savedSeconds: 0 })
  })

  it('同敌同压，14.4秒真败留八秒；门前可续积，单改迟归11.6秒通关', () => {
    const lost = enterFrontier(frost, early)
    expect(lost).toMatchObject({ cleared: 49, status: 'defeat', pending: [50], creditSeconds: 240 })
    expect(lost.last).toMatchObject({ outcome: 'loss', ticks: 1728, prizes: [] })
    expect(lost.lastDefeat).toMatchObject({ reason: '身倒', tick: 1728, from: 768 })
    expect(lost.lastDefeat!.events.every(e => e.tick >= 768)).toBe(true)
    expect(lost.lastDefeat!.events.at(-1)).toMatchObject({ hp: 0, enemyHp: 1632000 })
    expect(canRush(lost, 50, early)).toBe(false)
    expect(canWaitFrontier(lost)).toBe(true)
    const retry = enterFrontier(reload(waitFrontier(lost, 120)), late)
    expect(retry).toMatchObject({ cleared: 50, status: 'complete', pending: [], creditSeconds: 720 })
    expect(retry.last).toMatchObject({ outcome: 'win', ticks: 1392, savedSeconds: 0 })
    expect(retry.battleTicks).toBe(frost.battleTicks + 1728 + 1392)
    expect(waitFrontier(retry, 10)).toBe(retry)
    const inherited = pushFrontier(nextTowerLife(lost), late)
    expect(inherited).toMatchObject({ cleared: 49, status: 'defeat', pending: [50], battleTicks: 0 })
  })
})

describe('I2/I3 · 真胜、通过与首赏分账', () => {
  it('跨世复用同版无耗真胜，无路无战无药，无伪造首功；强制重战另计', () => {
    expect(completed.wins).toHaveLength(50)
    expect(completed.prizes).toHaveLength(17)
    expect(completed.prizes.filter(p => p.name === '寻宝令')).toHaveLength(10)
    expect(completed.prizes.filter(p => p.name === '旧鳞')).toHaveLength(1)
    expect(completed.prizes.filter(p => p.quantity === 3).map(p => p.name)).toEqual(['青骨', '火晶', '寒髓'])
    const second = pushFrontier(nextTowerLife(reload(completed)), late)
    expect(second).toMatchObject({ cleared: 50, life: 2, status: 'complete', battleTicks: 0, travelSeconds: 0 })
    expect(second.route.every(s => s.outcome === 'fast' && !s.ticks && !s.prizes.length && !s.triggers.length)).toBe(true)
    expect(second.wins).toEqual(completed.wins)
    expect(second.prizes).toEqual(completed.prizes)
    const again = replayTowerFloor(second, 50, late)
    expect(again.battleTicks).toBe(1392)
    expect(again.last?.prizes).toEqual([])
    expect(again.prizes).toEqual(second.prizes)
  })

  it('指纹含敌、阵、策略、全部实效与种子；默认值、键顺序和 JSON 往返不改变', () => {
    const normalized: BattleBuild = {
      body: 480, style: '乙', form: '御剑', attack: 480, magicPower: 480, speed: 100,
      q: false, magic: 'attack', magicAtTick: 0, seed: 0, guardPosition: false, pills: [],
    }
    expect(canRush(reload(completed), 50, normalized)).toBe(true)
    expect(towerFingerprint(10, late)).not.toBe(towerFingerprint(15, late))
    expect(towerFingerprint(1, late)).toContain('溪径')
    for (const change of [
      { style: '甲' }, { attack: 481 }, { body: 479 }, { magicPower: 481 }, { seed: 1 }, { q: true },
      { magicAtTick: 408 }, { guardPosition: true }, { shield: 27 }, { targetId: '王' }, { speed: 101 },
      { returnPoint: { x: .1, y: 0 } }, { crit: 1 }, { trueShare: 1 }, { penetration: 1 },
      { pricing: { base: 480, effects: { attack: 0, damage: 0, hp: 0 } } },
    ] as const) {
      expect(canRush(completed, 50, { ...late, ...change }), JSON.stringify(change)).toBe(false)
    }
    expect(Object.isFrozen(completed.wins[0])).toBe(true)
    expect(Object.isFrozen(completed.wins)).toBe(true)
    expect(() => towerFingerprint(1, { ...late, body: NaN })).toThrow()
  })

  it('有耗真胜可首赏但不能速行；未动玉露不是实耗，换世重验已知门仍走60秒', () => {
    const paid: BattleBuild = { ...late, pills: [{ name: '燃血', u: 1 }, { name: '玉露', u: 1 }] }
    expect(() => pushFrontier(first, paid)).toThrow()
    const taken = enterFrontier(first, paid)
    expect(taken.last?.triggers).toEqual([{ name: '燃血', tick: 1 }])
    expect(taken.wins.at(-1)).toMatchObject({ consumed: true, spentPills: ['燃血'] })
    expect(taken.last?.prizes).toHaveLength(2)
    expect(canRush(taken, 5, paid)).toBe(false)
    expect(canRush(taken, 5, late)).toBe(false)
    const revalidated = pushFrontier(nextTowerLife(taken), late, 5)
    expect(revalidated.last).toMatchObject({ outcome: 'win', floor: 5, roadSeconds: 60, prizes: [] })
    expect(canRush(revalidated, 5, late)).toBe(true)
  })
})
