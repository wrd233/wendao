// G1. A beat is 12 world ticks. Store the moves, not a replay of their outcomes.
export const BATTLE_HZ = 120
export const BATTLE_FORMS = Object.freeze(['御剑', '斩岳', '引雷', '千蛊', '星轨'] as const)
export const BATTLE_STYLES = Object.freeze(['甲', '乙'] as const)
export type BattleForm = typeof BATTLE_FORMS[number]
export type BattleStyle = typeof BATTLE_STYLES[number]
export type BattlePart = '去' | '回' | '扫' | '劈' | '霆' | '余' | '蛊' | '爆' | '环' | '束'
export type BattleMove = readonly [beat: number, kind: BattlePart, percent: number, poise: number]
const move = (name: string, ...parts: BattleMove[]) =>
  Object.freeze({ name, parts: Object.freeze(parts.map(part => Object.freeze(part))) })
export const BATTLE_MOVES = {
  御剑: {
    甲: move('照水', [3, '去', 120, 1], [9, '回', 80, 1]),
    乙: move('迟归', [3, '去', 70, .8], [16, '回', 130, 1.2]),
  },
  斩岳: {
    甲: move('分潮', [4, '扫', 70, 1.1], [12, '劈', 120, 1.7]),
    乙: move('听山', [15, '劈', 193, 3]),
  },
  引雷: {
    甲: move('响雷', [2, '霆', 130, 1.2], [7, '余', 73, .6]),
    乙: move('留云', [6, '霆', 88, .7], [11, '余', 53, .4], [16, '余', 68, .5]),
  },
  千蛊: {
    甲: move('行雾', [2, '蛊', 36, .4], [7, '蛊', 36, .4], [12, '蛊', 36, .4], [17, '爆', 97, .5]),
    乙: move('抱丹', [4, '蛊', 52, .4], [10, '蛊', 52, .4], [16, '爆', 104, .8]),
  },
  星轨: {
    甲: move('绕身', [1, '环', 44, .4], [6, '环', 44, .4], [11, '环', 44, .4], [16, '束', 62, .7]),
    乙: move('合曜', [4, '环', 24, .2], [9, '环', 24, .2], [14, '环', 24, .2], [19, '束', 130, 1.1]),
  },
} as const
for (const form of BATTLE_FORMS) Object.freeze(BATTLE_MOVES[form])
Object.freeze(BATTLE_MOVES)

export type BattlePill = '燃血' | '玉露' | '御风' | '震岳' | '天元'
export type BattleTrigger = Readonly<{ name: BattlePill; tick: number }>
export type BattlePoint = Readonly<{ x: number; y: number }>
export type BattleBuild = Readonly<{
  form: BattleForm
  style: BattleStyle
  attack: number // 已生效 A
  body: number // T，生命为 10T
  magicPower?: number // G
  pricing?: Readonly<{ base: number; effects: Readonly<{ attack: number; damage: number; hp: number }> }>
  speed?: number // 频率，非加点
  q?: boolean // G2 专留时不出；试场/塔可显式启用
  magic?: 'attack' | 'shield' | 'hold'
  magicAtTick?: number // 最早释放刻，不能透支
  seed?: number
  guardPosition?: boolean
  targetId?: string
  returnPoint?: BattlePoint // 相对本次发剑点的偏移，至多 .72 步
  shield?: number // 开场护持占实身的百分数
  mitigation?: number
  crit?: number
  critDamage?: number
  penetration?: number
  trueShare?: number
  pills?: readonly Readonly<{ name: BattlePill; u: number }>[]
}>
export type BattleEnemy = BattlePoint & Readonly<{
  id: string
  name: string
  hp: number
  poise: number
  armor?: number
  radius?: number
  role?: '追' | '挡' | '射' | '王'
  spawnTick?: number
  incoming?: number // 0 或缺省为不还手的试桩
  firstTick?: number // 相对入阵刻
  interval?: number
  interruptible?: boolean
  flightTicks?: number // 已发出的独立来势在途中继续；零为原地判定
  boundTo?: string // 从属王归零即退场，不计击杀
}>
export type BattleOptions = Readonly<{
  build: BattleBuild
  enemies: readonly BattleEnemy[]
  phase?: '林' | '火' | '潭' | '常'
  maxTicks?: number
}>
export type BattleEvent = Readonly<{
  tick: number
  seconds: number
  source: 'ordinary' | 'derived' | 'q' | 'magic' | 'enemy' | 'pill'
  kind: string
  target: string // 来势记敌源，余者记真实落点；自身效果和落空无敌号
  name: string
  phase: string
  amount: number // 当刻实算段，含溢出
  actual: number // 真正扣除的血
  hp: number
  enemyHp: number
  targetHp: number
  shield: number
  poise: number // 本轮已削
  weakUntil: number // 逻辑刻，右开区间
  broken: boolean
  critical: boolean
  point: BattlePoint
}>
export type BattleReport = Readonly<{
  done: boolean
  won: boolean
  tick: number
  seconds: number
  hp: number
  enemyHp: number
  damage: number
  dismissedHp: number
  shield: number
  charge: number
  firstKill: number | null
  earlyKills: number
  misses: number
  remaining: number
  events: readonly BattleEvent[]
  triggers: readonly BattleTrigger[]
}>

// G4: apply each input column once. S is floored to thousandths *before* pricing.
export function battleStats(base: number, effects: Readonly<{ attack: number; damage: number; hp: number }>) {
  const soft = (points: number, cap: number) => {
    if (!Number.isFinite(points) || points < 0 || points > 1000000) throw new RangeError('加点须非负且在可核算范围')
    // 输入点数按十万分之一直读十进制，避免 16.1 × 1000 等浮点尾差。
    const x = BigInt(Math.round(points * 100000))
    const c = BigInt(cap * 100000)
    return 100000 + Number(x <= c ? x / 100n : (2n * c * x) / ((x + c) * 100n))
  }
  if (!Number.isSafeInteger(base) || base < 1 || base > 1000000) throw new RangeError('非法起力')
  const power = BigInt(base) * BigInt(soft(effects.attack, 85))
  return {
    attack: Number(power * BigInt(soft(effects.damage, 65)) / 10000000000n),
    magicPower: Number(power / 100000n),
    body: Math.floor(base * soft(effects.hp, 115) / 100000),
  }
}

// U2/crowd.py 原始坐标。六点只定义初始布阵，不是每段的命中脚本。
export const CROWDS = Object.freeze(['溪径', '堆叠', '合围', '浮桥', '林隙', '四散'] as const)
export type CrowdShape = typeof CROWDS[number]
const positions: Record<CrowdShape, readonly (readonly [number, number])[]> = {
  溪径: [[1, 0], [2, .2], [3, .1], [4, -.1], [5, .1], [6, 0]],
  堆叠: [[1.3, 1.4], [.9, 1], [1.2, 2], [2, 2.3], [2.4, .4], [2.8, .8]],
  合围: [[2.4, 0], [1.2, 2.1], [-1.2, 2.1], [-2.4, 0], [-1.2, -2.1], [1.2, -2.1]],
  浮桥: [[2.5, .2], [4, 1.5], [4, 3], [5, 3.3], [6, 3], [7, 1.6]],
  林隙: [[1, 0], [1, .4], [-1, 0], [-2, -.5], [0, 2.2], [0, 2.9]],
  四散: [[2.6, 0], [-1, -2], [0, 3], [-5, 2], [0, -6], [6.5, 0]],
}

export function crowdBattle(shape: CrowdShape, form: BattleForm, style: BattleStyle, blood = 140): BattleOptions {
  return {
    build: { form, style, attack: 100, body: 100, magic: 'hold', guardPosition: true },
    enemies: positions[shape].map(([x, y], i) => ({ id: '桩' + i, name: shape + (i + 1), hp: blood, poise: 8, x, y })),
    maxTicks: 60 * BATTLE_HZ,
  }
}

type FloorProfile = Readonly<{
  floor: number; pressure: number; hpPercent: number; enemy: string
  squad?: readonly string[]; roles?: string; formation?: string; tempo?: string
}>

// U2: 以整数万分血分给实有六只，补差只给首只。尚未入阵也计入待清总血。
export function floorBattle(build: BattleBuild, data: FloorProfile): BattleOptions {
  const { floor, pressure, hpPercent, enemy, squad = [], roles = '追挡射', formation, tempo } = data
  if (!Number.isInteger(floor) || floor < 1 || floor > 50) throw new RangeError('本期只到五十层')
  const total = pressure * hpPercent * 100
  if (floor % 5 === 0) {
    const poise = floor === 5 ? 9 : floor === 50 ? 20 : floor === 20 || floor === 35 ? 17.2 : 12.8
    return {
      build, phase: floor === 5 ? '常' : floor <= 20 ? '林' : floor <= 35 ? '火' : '潭',
      enemies: [{ id: '王', name: squad[0] ?? enemy, role: '王', x: 4, y: 0, radius: .58,
        hp: total / 10000, poise, incoming: pressure * 1.5 }],
    }
  }
  const shape = CROWDS.find(s => s === formation) ?? '溪径'
  return {
    build, enemies: positions[shape].map(([x, y], i) => {
      const later = i >= 3
      const reverse = later && tempo === '分流'
      const spawnTick = reverse ? 96 : later && tempo === '后至' ? 192 : 0
      const role = roles[i % 3]
      if (role !== '追' && role !== '挡' && role !== '射') throw new RangeError('不识编队')
      return {
        id: '敌' + i, name: squad[i % 3] ?? enemy, role, spawnTick,
        x: reverse ? -x : x, y, hp: (Math.floor(total / 6) + (i ? 0 : total % 6)) / 10000,
        poise: 8, incoming: pressure / 4, interruptible: true,
      }
    }),
  }
}

// 工作书六桩是独立压力题，不等同于六阵。固定攻体、自然神通、专留 Q，不给任何实物。
export const SIX_TRIALS = Object.freeze(['群敌', '双敌', '单盾', '高定王', '远近混编', '冰窗王'] as const)
export type BattleTrial = typeof SIX_TRIALS[number]
export function trialBattle(trial: BattleTrial, form: BattleForm, style: BattleStyle): BattleOptions {
  const build: BattleBuild = { form, style, attack: 480, body: 480, magicPower: 480, q: false, magic: 'attack', guardPosition: true }
  const dummy = (name: string, x: number, y: number, hp: number, incoming: number, poise = 8, armor = 0) =>
    ({ name, id: name, x, y, hp, incoming, poise, armor })
  switch (trial) {
    case '群敌':
      return { build, enemies: positions.堆叠.map(([x, y], i) => dummy('傀' + i, x, y, 960, 120)) }
    case '双敌':
      return { build, enemies: [dummy('左', 2, .6, 2880, 360), dummy('右', 2, -.6, 2880, 360)] }
    case '单盾':
      return { build, enemies: [dummy('盾卫', 2.5, 0, 4800, 720, 9, 30)] }
    case '高定王':
      return { build, enemies: [dummy('重山王', 2.5, 0, 7200, 720, 20)] }
    case '远近混编':
      return { build, enemies: [dummy('近卫', 2, 0, 1440, 180), dummy('后卫', 5, .5, 1440, 180),
        dummy('侧翼', -2.5, 0, 1440, 180), dummy('远哨', 6, 1.5, 1440, 180)] }
    case '冰窗王':
      return floorBattle(build, { floor: 50, pressure: 480, hpPercent: 1370, enemy: '玄冥妖尊' })
  }
}
