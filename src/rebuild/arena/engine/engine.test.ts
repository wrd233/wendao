import { describe, expect, it } from 'vitest'
import { simulateFrost } from '../../../game/combat/index.ts'
import {
  ARENA_LIMIT, arenaResult, createArena, createReplay, exportReplay, nextMove, queueInput, replayArena,
  stepArena, type ArenaConfig, type ArenaForm, type ArenaInput, type ArenaState,
} from './index.ts'

const base: ArenaConfig = { floor: 50, form: '御剑', stance: '甲', mode: 'manual' }
const trial = (config: Partial<ArenaConfig> = {}) => createArena({ ...base, ...config })
function at(s: ArenaState, tick: number, ...commands: ArenaInput[]) {
  stepArena(s, tick - 1 - s.tick)
  for (const command of commands) queueInput(s, command)
  stepArena(s)
}
const forms: ArenaForm[] = ['御剑', '斩岳', '引雷', '千蛊', '周天']

describe('同一把时间尺', () => {
  it.each(['甲', '乙'] as const)('供 G09 独立复核：%s 式中央固守，预留 Q/E，按充满刻发神通', stance => {
    const s = trial({ stance })
    at(s, 348, { type: 'art' })
    if (stance === '甲') at(s, 1548, { type: 'art' })
    stepArena(s, ARENA_LIMIT)
    const golden = simulateFrost({ style: stance === '甲' ? '照水' : '迟归' })
    expect(s.tick).toBe(stance === '甲' ? 1728 : 1392)
    expect(s.log.length).toBe(stance === '甲' ? 24 : 18)
    expect([s.enemies[0].hp, s.player.hp]).toEqual(stance === '甲' ? [163.2, 0] : [0, 1200])
    let lost10 = 0
    expect(s.log.map(h => {
      lost10 += Math.round(10 * h.poise)
      return [h.tick, h.kind, h.phase, h.damage, h.enemyHp, h.hp, h.shield, lost10 / 10]
    })).toEqual(golden.events.map(e => [e.tick, e.move, e.contact, e.amount, e.foeHp, e.selfHp, e.ward, e.poise]))
    if (stance === '乙') expect(s.log[1]).toMatchObject({ tick: 192, kind: '回', damage: 823.68 })
  })

  it('频率按绝对式序上取整，既不逐轮积误也不随画面补打', () => {
    const s = trial({ frequency: 137, attack: 1 })
    expect(nextMove(s)).toMatchObject({ name: '照水', kind: '去', at: 36 })
    stepArena(s, 800)
    const strikes = s.log.filter(h => h.source === 0)
    expect(strikes.map(h => h.tick)).toEqual([3, 9, 23, 29, 43, 49, 63, 69, 83, 89].map(n => 12 * Math.ceil(n * 100 / 137)))
  })

  it('终局不会继续充能或录入战后动作；未登场敌人不算已清', () => {
    const s = trial({ floor: 3, attack: 100000 })
    stepArena(s, 191)
    expect(s.status).toBe('running')
    expect(s.enemies.slice(3).map(e => e.spawnTick)).toEqual([192, 192, 192])
    stepArena(s, ARENA_LIMIT)
    const snapshot = JSON.stringify(s)
    queueInput(s, { type: 'dash' })
    stepArena(s, 1)
    expect(JSON.stringify(s)).toBe(snapshot)
    const timeout = trial({ floor: 1000, body: 10000000, attack: 1, magicPower: 1 })
    stepArena(timeout, ARENA_LIMIT)
    expect(timeout.status).toBe('timeout')
    expect(timeout.tick).toBe(14400)
  })
})

describe('真实招式而非回放坐标', () => {
  const moves = [
    ['御剑', '甲', '去回', [3, 9]], ['御剑', '乙', '去回', [3, 16]],
    ['斩岳', '甲', '扫劈', [4, 12]], ['斩岳', '乙', '劈', [15]],
    ['引雷', '甲', '霆余', [2, 7]], ['引雷', '乙', '霆余余', [6, 11, 16]],
    ['千蛊', '甲', '蛊蛊蛊爆', [2, 7, 12, 17]], ['千蛊', '乙', '蛊蛊爆', [4, 10, 16]],
    ['周天', '甲', '环环环束', [1, 6, 11, 16]], ['周天', '乙', '环环环束', [4, 9, 14, 19]],
  ] as const
  for (const [form, stance, kinds, beats] of moves) {
    it(form + stance + '按实拍触敌', () => {
      const s = trial({ form, stance })
      stepArena(s, 240)
      expect(s.log.map(h => h.kind).join('')).toBe(kinds)
      expect(s.log.map(h => h.tick)).toEqual(beats.map(t => t * 12))
      expect(s.log.every(h => h.target === 1 && h.actual > 0)).toBe(true)
    })
  }

  it('去剑先锁线，后移不拖动回锋；真空招不扣血也不削定', () => {
    const s = trial()
    at(s, 1, { type: 'aim', x: 0, y: 4 })
    stepArena(s, 35)
    expect(s.sword).toEqual({ from: { x: 0, y: 0 }, tip: { x: 0, y: 8 } })
    at(s, 40, { type: 'move', x: -1, y: 0 })
    stepArena(s, 68)
    expect(s.player.x).toBeCloseTo(-2.07)
    expect(s.log.map(h => [h.kind, h.phase, h.damage, h.poise])).toEqual([['去', '空', 0, 0], ['回', '空', 0, 0]])
    expect(s.enemies[0].hp).toBe(6576)
    expect(s.enemies[0].poise).toBe(20)
  })

  it('溪径穿透有三份预算，雷按落点接两跳，环与雾有实触衰减', () => {
    const vectors = [
      ['御剑', 36, [1.2, 1.02, .84]], ['引雷', 24, [1.3, .845, .65]],
      ['千蛊', 24, [.36, .27]], ['周天', 12, [.44, .33]],
    ] as const
    for (const [form, tick, amounts] of vectors) {
      const s = trial({ floor: 1, form, attack: 1 })
      stepArena(s, tick)
      expect(s.log.map(h => h.damage)).toEqual(amounts)
      expect(new Set(s.log.map(h => h.target)).size).toBe(s.log.length)
    }
  })

  const skills = [
    ['御剑', 600, [1, 1, 1, 1], [180, 180, 180, 180]],
    ['斩岳', 660, [43], [396]],
    ['引雷', 540, [1, 24], [456, 218.4]],
    ['千蛊', 600, [61, 121, 181, 241], [172.8, 41.472, 228.096, 172.8]],
    ['周天', 720, [1], [408]],
  ] as const
  for (const [form, cd, ticks, amounts] of skills) {
    it(form + '战技按真实条件起落；连点与切换不补冷却', () => {
      const s = trial({ form })
      at(s, 1, { type: 'q' }, { type: 'q' })
      at(s, 2, { type: 'mode', mode: 'auto' }, { type: 'mode', mode: 'manual' }, { type: 'q' })
      stepArena(s, 239)
      const blows = s.log.filter(h => h.q)
      expect(blows.map(h => h.tick)).toEqual(ticks)
      expect(blows.map(h => h.damage)).toEqual(amounts)
      expect(s.player.ready.q).toBe(1 + cd)
    })
  }

  it('斩岳带近步才有满劈；交曜位于交点命中两束；无目标不扣冷却', () => {
    for (const form of ['斩岳', '周天'] as const) {
      const s = trial({ form, floor: 5, attack: 100 })
      at(s, 1, { type: 'point', x: 2, y: 0 })
      at(s, 69, { type: 'q' })
      stepArena(s, 42)
      expect(s.log.filter(h => h.q).map(h => h.damage)).toEqual(form === '斩岳' ? [165] : [85, 85])
    }
    const s = trial()
    at(s, 1, { type: 'move', x: -1, y: 0 })
    at(s, 180, { type: 'q' })
    expect(s.player.ready.q).toBe(0)
  })
})

describe('地面与真实来势', () => {
  it('20×12、半径与每秒 3.6 步；长按斜线不加速，松手即停', () => {
    const s = trial({ mode: 'auto' })
    expect(s.enemies[0].radius).toBe(.58)
    expect(s.player.radius).toBe(.28)
    at(s, 1, { type: 'move', x: -1, y: -1 })
    stepArena(s, 119)
    expect(s.mode).toBe('manual')
    expect(Math.hypot(s.player.x, s.player.y)).toBeCloseTo(3.6)
    const { x, y } = s.player
    at(s, 121, { type: 'move', x: 0, y: 0 })
    stepArena(s, 30)
    expect([s.player.x, s.player.y]).toEqual([x, y])
    at(s, 152, { type: 'point', x: 21, y: 31 })
    stepArena(s, 600)
    expect([s.player.x, s.player.y]).toEqual([10, 6])
    expect(trial({ floor: 1 }).enemies.every(e => e.radius === .30)).toBe(true)
  })

  it('追挡射三种足迹提前 72 刻亮出，落点不追着已离开的人', () => {
    const s = trial({ floor: 1, attack: 1 })
    stepArena(s, 215)
    expect(s.hazards).toHaveLength(0)
    stepArena(s)
    expect(s.hazards.map(h => [h.shape, h.radius, h.end - h.start])).toEqual([
      ['circle', 1, 72], ['cone', 2, 72], ['line', .3, 72],
      ['circle', 1, 72], ['cone', 2, 72], ['line', .3, 72],
    ])
    const locked = JSON.stringify(s.hazards)
    at(s, 217, { type: 'move', x: 0, y: 1 })
    stepArena(s, 70)
    expect(JSON.stringify(s.hazards)).toBe(locked)
    stepArena(s)
    expect(s.log.filter(h => h.source === 1)[0]).toMatchObject({ tick: 288, phase: '空' })
  })

  it('奇域贯线、偶域落圆；半血变形只改下一次锁点，1/4/7 白尖', () => {
    const a = trial({ attack: 1, body: 10000 })
    const b = trial({ floor: 35, attack: 1 })
    stepArena(b, 216)
    expect(b.hazards[0]).toMatchObject({ shape: 'circle', radius: 1.5 })
    for (let i = 1; i <= 7; i++) {
      stepArena(a, i === 1 ? 216 : 240)
      expect(a.hazards[0]).toMatchObject({ shape: 'line', radius: .6, white: [1, 4, 7].includes(i) })
    }
    const c = trial({ attack: 1600 })
    stepArena(c, 216)
    expect(c.hazards[0].shape).toBe('line')
    stepArena(c, 60)
    expect(c.enemies[0].hp).toBeLessThan(3288)
    expect(c.hazards[0].shape).toBe('line')
    stepArena(c, 180)
    expect(c.hazards[0].shape).toBe('circle')
  })

  it('Shift 共 17 刻，前 14 可避，末 6 迎线反隙；边缘仅做夹回', () => {
    const s = trial()
    at(s, 276, { type: 'dash' })
    stepArena(s, 12)
    expect(s.log.at(-1)).toMatchObject({ tick: 288, kind: '极闪', damage: 216, poise: 1 })
    stepArena(s, 4)
    expect(s.player.x).toBeCloseTo(2.2)
    expect(s.player.dashUntil).toBe(293)
    at(s, 293, { type: 'dash' })
    expect(s.player.x).toBeCloseTo(2.2)
    expect(s.player.ready.dash).toBe(564)
    const short = trial()
    at(short, 280, { type: 'dash' })
    stepArena(short, 8)
    expect(short.log.at(-1)?.kind).toBe('闪')
    expect(short.player.hp).toBe(4800)
    const expired = trial()
    at(expired, 271, { type: 'dash' })
    stepArena(expired, 17)
    expect(expired.player.hp).toBe(4080)
  })

  it('E 严格 29 刻，首个白尖才返还，普通来势与空 E 不能回血', () => {
    const just = trial()
    at(just, 260, { type: 'guard' })
    stepArena(just, 28)
    expect(just.log.at(-1)).toMatchObject({ kind: '化解', damage: 336, poise: 2.5, hp: 4800 })
    expect(just.player.ready.guard).toBe(692)
    const early = trial()
    at(early, 259, { type: 'guard' })
    stepArena(early, 29)
    expect(early.player.hp).toBe(4080)
    const ordinary = trial()
    at(ordinary, 520, { type: 'guard' })
    stepArena(ordinary, 8)
    expect(ordinary.log.at(-1)).toMatchObject({ kind: '来', damage: 720, hp: 3360 })
    const cap = trial({ attack: 1000 })
    at(cap, 280, { type: 'guard' })
    stepArena(cap, 8)
    expect(cap.log.at(-1)?.damage).toBe(360)
  })
})

describe('神通、神识和操作流', () => {
  it('71 起、每秒 10；冰散留招不透支，开隙在破定后当刻出手', () => {
    const s = trial()
    at(s, 1, { type: 'hold', until: 'ice' })
    at(s, 347, { type: 'art' })
    expect(s.player.charge).toBeLessThan(100)
    stepArena(s, 60)
    expect(s.player.charge).toBe(100)
    expect(s.log.some(h => h.kind === '神')).toBe(false)
    stepArena(s)
    expect(s.log.at(-1)).toMatchObject({ tick: 408, kind: '神', phase: '露', damage: 1584 })
    expect(s.player.charge).toBe(0)
    expect(s.hold).toBe('none')
    const open = trial({ floor: 5, attack: 1, body: 1000, magicPower: 1 })
    at(open, 1, { type: 'hold', until: 'open' })
    stepArena(open, 995)
    expect(open.log.at(-2)?.broken).toBe(true)
    expect(open.log.at(-1)).toMatchObject({ tick: 996, kind: '神', phase: '空门', damage: 3.125, poise: 0 })
    expect(open.enemies[0].openUntil).toBe(1356)
    stepArena(open, 360)
    expect(open.enemies[0].poise).toBe(9)
  })

  it('护主抵 2G，4 秒届满；不与进攻同放，不因重新接管补充', () => {
    const s = trial({ magicPower: 1000 })
    at(s, 348, { type: 'artMode', art: 'shield' }, { type: 'art' }, { type: 'art' })
    expect(s.player.shield).toBe(2000)
    expect(s.player.shieldUntil).toBe(828)
    stepArena(s, 479)
    expect(s.player.shield).toBe(560)
    stepArena(s)
    expect(s.player.shield).toBe(0)
    expect(s.log.some(h => h.kind === '神')).toBe(false)
  })

  it('神识每 24 刻实评九点，看得到的白尖才化解；接管不重置 Q 和轨迹', () => {
    const s = trial({ mode: 'auto' })
    stepArena(s, 288)
    expect(s.decisions.map(v => v.tick)).toEqual(Array.from({ length: 12 }, (_, i) => i * 24 + 1))
    expect(s.decisions.every(v => v.candidates === 9)).toBe(true)
    expect(s.decisions.slice(0, 10).every(v => v.risk === 0)).toBe(true)
    expect(s.decisions.at(-1)).toMatchObject({ tick: 265, action: 'guard' })
    const { sword } = s
    at(s, 289, { type: 'move', x: 0, y: 1 })
    expect(s.mode).toBe('manual')
    expect(s.sword).toEqual(sword)
    expect(s.player.ready.q).toBe(601)
    at(s, 290, { type: 'mode', mode: 'auto' })
    expect(s.mode).toBe('auto')
    expect(s.player.ready.q).toBe(601)
    expect(s.decisions.at(-1)?.tick).toBe(290)
  })

  for (const form of forms) {
    it(form + '实时分帧、零步暂停、录入后快进与逐刻回放得到相同字节', () => {
      const s = trial({ floor: 1000, form, mode: 'auto', stance: '乙' })
      at(s, 20, { type: 'point', x: -2, y: 1 }, { type: 'aim', x: 4, y: 0 })
      at(s, 85, { type: 'move', x: .7, y: -.5 })
      at(s, 111, { type: 'move', x: 0, y: 0 }, { type: 'q' })
      at(s, 270, { type: 'guard' })
      at(s, 301, { type: 'hold', until: 'manual' }, { type: 'mode', mode: 'auto' })
      at(s, 411, { type: 'art' })
      at(s, 535, { type: 'dash' })
      at(s, 601, { type: 'mode', mode: 'auto' })
      const paused = JSON.stringify(s)
      for (let i = 0; i < 80; i++) stepArena(s, 0)
      expect(JSON.stringify(s)).toBe(paused)
      while (s.status === 'running') stepArena(s, s.tick % 13 + 1)
      const tape = JSON.parse(JSON.stringify(exportReplay(s)))
      const slow = createReplay(tape)
      while (slow.tick < tape.tick && slow.status === 'running') stepArena(slow)
      const expected = JSON.stringify(arenaResult(s))
      expect(JSON.stringify(arenaResult(slow))).toBe(expected)
      expect(JSON.stringify(arenaResult(replayArena(tape)))).toBe(expected)
    })
  }

  it('录像只重算输入，拒绝乱序、越界与伪造的时间；暂停时未执行的指令仍可续播', () => {
    const s = trial()
    const direction = { type: 'move', x: 1, y: 0 } as const
    queueInput(s, direction)
    const tape = exportReplay(s)
    const copy = replayArena(tape)
    expect(copy.player.x).toBe(0)
    expect(stepArena(copy).player.x).toBe(.03)
    expect(s.player.x).toBe(0)
    expect(() => queueInput(s, { type: 'aim', x: Infinity, y: 0 })).toThrow()
    expect(() => stepArena(s, .5)).toThrow()
    expect(() => createArena({ ...base, floor: 0 })).toThrow()
    expect(() => createReplay({ ...tape, tick: 2, inputs: [{ tick: 2, input: direction }, ...tape.inputs] })).toThrow()
    expect(() => replayArena({ ...tape, tick: ARENA_LIMIT + 1 })).toThrow()
    expect(() => replayArena({ ...tape, tick: 2000, inputs: [] })).toThrow()
  })
})
