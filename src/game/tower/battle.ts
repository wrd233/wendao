import {
  battleStats, BATTLE_FORMS, BATTLE_HZ, BATTLE_MOVES, BATTLE_STYLES, type BattleBuild, type BattleEvent,
  type BattleOptions, type BattlePill, type BattlePoint, type BattleReport, type BattleTrigger,
} from './battle-model.ts'
import {
  Aim, direction, distance, extra, incomingHit, inReach, movePoint, point, sorted, within, type Foe,
} from './battle-geometry.ts'
import { Techniques, type Technique } from './battle-techniques.ts'

export * from './battle-model.ts'

const HP = 10000
const FULL = 1200 // 连续充能以 1/12 点计，每 120 刻恰得 10 点。
const maxTicks = 120 * BATTLE_HZ
const span = (e: Foe) => e.interval ?? 240
const first = (e: Foe) => (e.spawnTick ?? 0) + (e.firstTick ?? 288)
const active = (foe: Foe, tick: number) => foe.life > 0 && (foe.spawnTick ?? 0) <= tick

function check(value: number, min: number, max: number, name: string, integer = true) {
  if (!Number.isFinite(value) || (integer && !Number.isSafeInteger(value)) || value < min || value > max) {
    throw new RangeError('战局参数越界：' + name)
  }
}
function checkOptions({ build: b, enemies, maxTicks: end = maxTicks, phase = '常' }: BattleOptions) {
  if (!BATTLE_FORMS.includes(b.form) || !BATTLE_STYLES.includes(b.style) || !['林', '火', '潭', '常'].includes(phase))
    throw new RangeError('不识兵形、招式或场地')
  if (b.magic !== undefined && !['hold', 'attack', 'shield'].includes(b.magic)) throw new RangeError('不识神通')
  if ([b.q, b.guardPosition].some(v => v !== undefined && typeof v !== 'boolean')) throw new RangeError('战技与守位须明确')
  check(end, 1, maxTicks, '战时')
  check(b.attack, 1, 10000000, '普攻')
  check(b.body, 1, 10000000, '体')
  check(b.magicPower ?? b.attack, 1, 10000000, '神通')
  if (b.pricing) {
    const stats = battleStats(b.pricing.base, b.pricing.effects)
    if (b.attack !== stats.attack || b.body !== stats.body || (b.magicPower ?? b.attack) !== stats.magicPower)
      throw new RangeError('实效与加点底账不符')
  }
  check(b.speed ?? 100, 50, 200, '频率')
  check(b.magicAtTick ?? 0, 0, maxTicks, '留招')
  check(b.shield ?? 0, 0, 60, '初护')
  check(b.mitigation ?? 0, 0, 48, '减伤')
  check(b.crit ?? 0, 0, 60, '暴率')
  check(b.critDamage ?? 150, 100, 250, '暴伤')
  check(b.seed ?? 0, 0, Number.MAX_SAFE_INTEGER, '种子')
  check(b.penetration ?? 0, 0, 100, '贯甲', false)
  check(b.trueShare ?? 0, 0, 70, '真伤', false)
  if (b.returnPoint) check(Math.hypot(b.returnPoint.x, b.returnPoint.y), 0, .72, '接点', false)
  const pills = b.pills ?? []
  if (pills.length > 2 || new Set(pills.map(p => p.name)).size !== pills.length) throw new RangeError('战备只准两枚异类丹')
  for (const p of pills) {
    if (!['燃血', '玉露', '御风', '震岳', '天元'].includes(p.name)) throw new RangeError('不识战药')
    check(p.u, 1, 2.5, '药力', false)
  }
  check(enemies.length, 1, 64, '敌数')
  if (new Set(enemies.map(e => e.id)).size !== enemies.length) throw new RangeError('敌号重复')
  for (const e of enemies) {
    if (typeof e.id !== 'string' || !e.id.trim() || typeof e.name !== 'string' || !e.name.trim()) throw new RangeError('敌号或名字为空')
    if (e.role !== undefined && !['王', '追', '挡', '射'].includes(e.role)) throw new RangeError('不识敌方职责')
    check(e.hp, .0001, 100000000, '气血', false)
    check(e.poise, .001, 100000, '定力', false)
    check(e.radius ?? .3, .01, 2, '判定半径', false)
    check(e.armor ?? 0, 0, 100, '甲', false)
    check(e.x, -10, 10, '横轴', false)
    check(e.y, -6, 6, '纵轴', false)
    check(e.spawnTick ?? 0, 0, maxTicks, '入阵')
    check(e.incoming ?? 0, 0, 100000000, '来势', false)
    check(e.firstTick ?? 288, 1, maxTicks, '首击')
    check(e.interval ?? 240, 1, maxTicks, '来击间隔')
    check(e.flightTicks ?? 0, 0, maxTicks, '在途时长')
    if (e.boundTo !== undefined && (e.role === '王' || !enemies.some(k => k.id === e.boundTo && k.role === '王')))
      throw new RangeError('从属来势缺少主敌')
  }
}

// U2 为左闭右开区间。按逻辑刻而不是显示小数判定。
export function battlePhase(zone: BattleOptions['phase'], tick: number, kind: string): readonly [string, number] {
  const beat = Math.floor(tick / 12)
  const f = beat % 60, k = beat % 40, p = beat % 20
  if (zone === '林') {
    if (f < 12 && ['去', '霆', '余', '束'].includes(kind)) return ['遮', 56]
    if (f >= 12 && f < 18) return ['露', 125]
  } else if (zone === '火') {
    if (k >= 12 && k < 24 && ['蛊', '环', '扫'].includes(kind)) return ['焰', 65]
    if (k >= 24 && k < 30) return ['露', 130]
  } else if (zone === '潭' && f < 40) {
    if (p >= 6 && p < 14) return ['冰', 24]
    if (p >= 14 && p < 19) return ['露', 132]
  }
  return ['常', 100]
}

function critical(build: BattleBuild, tick: number, sequence: number, index: number) {
  if (!build.crit) return false
  let x = (build.seed ?? 0) ^ Math.imul(tick, 0x9e3779b1) ^ Math.imul(sequence, 0x85ebca6b) ^ index
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296 < build.crit / 100
}

type Hit = Technique & { source: BattleEvent['source']; near?: boolean }
type RecordHit = Pick<BattleEvent, 'source' | 'kind' | 'phase'> & {
  foe?: Foe; amount?: number; actual?: number; broken?: boolean; critical?: boolean; at?: BattlePoint
}

// One generator advances every logical tick. next() may stop *between* two same-tick hits;
// step() finishes the current tick, run() drains this very same cursor. No external clock.
export class TowerBattle {
  private readonly build: BattleBuild
  private readonly zone: BattleOptions['phase']
  private readonly end: number
  private readonly enemies: Foe[]
  private readonly total: number
  private readonly maxLife: number
  private readonly hero = { x: 0, y: 0 }
  private readonly aim = new Aim()
  private readonly techniques = new Techniques()
  private readonly events: BattleEvent[] = []
  private readonly triggers: BattleTrigger[] = []
  private readonly stream: Generator<BattleEvent | null>
  private readonly flights = new Map<number, Foe[]>()
  private time = 0
  private complete = false
  private life: number
  private reserve: number
  private ward = 0
  private wardUntil = 0
  private mana = 71 * 12
  private magicReady = 0
  private blows = 0
  private dismissed = 0
  private standing = true
  private wind?: { vector: BattlePoint; until: number }
  private firstDeath: number | null = null
  private early = 0
  private misses = 0
  private readonly useAt = new Map<BattlePill, number>()
  private shot = 0

  constructor(options: BattleOptions) {
    checkOptions(options)
    const b = options.build
    this.build = {
      ...b, returnPoint: b.returnPoint && point(b.returnPoint), pills: b.pills?.map(p => ({ ...p })),
      pricing: b.pricing && { base: b.pricing.base, effects: { ...b.pricing.effects } },
    }
    this.zone = options.phase
    this.end = options.maxTicks ?? maxTicks
    this.enemies = options.enemies.map((e, index) => ({
      ...e, index, life: Math.round(e.hp * HP), lost: 0, weakUntil: 0, venomUntil: 0, cancelled: -1,
    }))
    this.total = this.enemies.reduce((sum, e) => sum + e.life, 0)
    this.life = this.maxLife = b.body * 10 * HP
    this.reserve = Math.floor(this.life * (b.shield ?? 0) / 100)
    this.stream = this.clock()
  }

  private get shield() { return this.ward + this.reserve }
  private get enemyLife() { return this.enemies.reduce((sum, e) => sum + e.life, 0) }
  private get live() { return this.enemies.filter(e => active(e, this.time)) }
  private get cleared() { return !this.enemies.some(e => e.life > 0) }

  private event(hit: RecordHit): BattleEvent {
    const foe = hit.foe
    const item: BattleEvent = Object.freeze({
      tick: this.time, seconds: this.time / BATTLE_HZ, source: hit.source, kind: hit.kind,
      target: foe?.id ?? '', name: foe?.name ?? '', phase: hit.phase,
      amount: (hit.amount ?? 0) / HP, actual: (hit.actual ?? 0) / HP,
      hp: this.life / HP, enemyHp: this.enemyLife / HP, targetHp: (foe?.life ?? 0) / HP,
      shield: this.shield / HP, poise: (foe?.lost ?? 0) / 1000,
      weakUntil: foe && this.time < foe.weakUntil ? foe.weakUntil : 0,
      broken: hit.broken ?? false, critical: hit.critical ?? false,
      point: Object.freeze(point(hit.at ?? foe ?? this.hero)),
    })
    this.events.push(item)
    return item
  }

  private trigger(name: BattlePill) {
    if (this.useAt.has(name)) return 0
    const dose = this.build.pills?.find(p => p.name === name)
    if (!dose) return 0
    this.triggers.push(Object.freeze({ name, tick: this.time }))
    this.useAt.set(name, this.time)
    return dose.u
  }

  private strength(name: BattlePill, duration: number) {
    const start = this.useAt.get(name)
    return start && this.time < start + duration ? this.build.pills?.find(p => p.name === name)?.u ?? 0 : 0
  }

  private *preparePills() {
    if (!this.build.pills?.length) return
    if (this.time === 1) {
      if (this.trigger('燃血')) {
        const cost = Math.min(this.life - HP, Math.floor(this.life * 8 / 100))
        this.life -= cost
        yield this.event({ source: 'pill', kind: '燃血', phase: '入场', amount: cost, actual: cost })
      }
      const charge = this.trigger('天元')
      if (charge) {
        this.mana = Math.min(FULL, this.mana + Math.min(29, 18 * charge) * 12)
        yield this.event({ source: 'pill', kind: '天元', phase: '入场' })
      }
    }
    if (this.live.some(e => e.armor || e.role === '挡') && this.trigger('震岳'))
      yield this.event({ source: 'pill', kind: '震岳', phase: '甲敌' })
  }

  private move() {
    const live = this.live
    const b = this.build
    let usedWind = false
    for (const e of live) {
      const age = this.time - (e.spawnTick ?? 0)
      if (age > 0 && e.role && e.role !== '王') {
        const [range, rate] = { 追: [1, 2.4], 挡: [2, 1.2], 射: [4, 1.6] }[e.role]
        const d = distance(e, this.hero) - range
        const step = rate / BATTLE_HZ
        const turn = age >= 768 && (age - 768) % 720 < 120
        const length = turn ? (e.role === '射' ? step : -step) : Math.max(-step, Math.min(step, d))
        movePoint(e, direction(e, this.hero), length)
      }
      if (e.incoming && this.time >= first(e) - 72 && (this.time - first(e) + 72) % span(e) === 0) {
        e.telegraph = point(this.hero)
        e.switched = e.life < e.hp * 5000
        // A standing order never opens a wind dose. A real sidestep locks the
        // attacker's previously visible landing point, not a future target.
        if (!b.guardPosition && incomingHit(e, this.hero, this.zone === '火') && this.trigger('御风')) {
          const { x, y } = direction(this.hero, e)
          this.wind = { vector: { x: -y, y: x }, until: this.time + 72 }
          usedWind = true
        }
      }
    }
    const nearest = sorted(this.hero, live)[0]
    this.standing = true
    if (nearest && !b.guardPosition) {
      const goal = live.find(e => e.id === b.targetId) ?? nearest
      const preferred = { 御剑: 3, 斩岳: 1.8, 引雷: 4, 千蛊: 2.3, 星轨: 2.5 }[b.form]
      const step = 3.6 * (1 + .25 * this.strength('御风', 720)) / BATTLE_HZ
      const delta = distance(this.hero, goal) - preferred
      const before = point(this.hero)
      if (this.wind && this.time < this.wind.until) movePoint(this.hero, this.wind.vector, step)
      else if (Math.abs(delta) > 1e-9) movePoint(this.hero, direction(this.hero, goal), Math.max(-step, Math.min(step, delta)))
      this.standing = distance(before, this.hero) < 1e-9
    }
    return usedWind
  }

  private power(magic: boolean) {
    const b = this.build
    const power = magic ? b.magicPower ?? b.attack : b.attack
    const points = 24 * this.strength('燃血', 960)
    if (!points) return power
    if (!b.pricing) return Math.floor(power * (100 + points) / 100)
    const { base, effects } = b.pricing
    const priced = battleStats(base, { ...effects, attack: effects.attack + points })
    return magic ? priced.magicPower : priced.attack
  }

  private attack(hit: Hit) {
    const { foe, kind, percent, source, weight = 100 } = hit
    if (!foe || !active(foe, this.time)) {
      if (source === 'ordinary') this.misses++
      return this.event({ source, kind, phase: '空' })
    }
    const b = this.build
    const open = this.time < foe.weakUntil
    const [phase, timing] = battlePhase(this.zone, this.time, kind)
    const smash = this.strength('震岳', 1200)
    const attack = this.power(source === 'magic')
    const follow = kind === '追'
    const crit = !follow && critical(b, this.time, this.shot++, foe.index)
    const resist = Math.min(60, Math.max(0, (foe.armor ?? 0) - (b.penetration ?? 0) - 25 * smash))
    // Each segment has one terminal floor to 1/10000 HP. Do not discard half a point
    // of an armour/phase factor by rounding before multiplying the other columns.
    const pass = Math.round(1000000 - 100 * resist * (100 - (b.trueShare ?? 0)))
    const amount = follow ? attack * 42 * 125 : Number(
      BigInt(attack) * BigInt(Math.round(percent * 100)) * BigInt(weight) * BigInt(pass)
      * BigInt(timing) * BigInt(open ? 125 : 100) * BigInt(crit ? b.critDamage ?? 150 : 100)
      / 100000000000000n)
    const actual = Math.min(foe.life, amount)
    foe.life -= actual
    let broken = false
    if (!open && hit.poise) {
      foe.lost += Math.round(hit.poise * (100 + 20 * smash) * 10)
      if (foe.lost >= Math.round(foe.poise * 1000)) {
        broken = true
        foe.lost = 0
        foe.weakUntil = this.time + 3 * BATTLE_HZ
        const due = first(foe) + Math.max(0, Math.ceil((this.time - first(foe)) / span(foe))) * span(foe)
        if (foe.interruptible && due <= this.time + 72) foe.cancelled = due
      }
    }
    if (foe.life === 0) {
      this.firstDeath ??= this.time / BATTLE_HZ
      if (this.time < 240) this.early++
      for (const unit of this.enemies) {
        if (unit.boundTo !== foe.id) continue
        this.dismissed += unit.life
        unit.life = 0
      }
    }
    return this.event({ source, kind, foe, phase: follow ? '空门' : phase, amount, actual, broken, critical: crit,
      at: kind === '残爆' ? foe.venomPoint : undefined })
  }

  private *incoming(foe: Foe) {
    if (!foe.incoming || (foe.boundTo && !this.enemies.some(e => e.id === foe.boundTo && e.life))) return
    if (foe.role === '王' && !this.enemies[foe.index].life) return
    const source = this.enemies[foe.index]
    if (!incomingHit(foe, this.hero, this.zone === '火')) {
      yield this.event({ source: 'enemy', kind: '来', foe: source, at: foe, phase: '空' })
      return
    }
    const b = this.build
    this.blows++
    const intercept = b.style !== '甲' || this.blows % 3 !== 0 ? 0 :
      b.form === '星轨' ? 20 : b.form === '斩岳' && this.standing ? 8 : 0
    const amount = Number(BigInt(Math.round(foe.incoming * HP)) * BigInt(100 - (b.mitigation ?? 0))
      * BigInt(100 - intercept) * BigInt(this.time < foe.weakUntil ? 75 : 100) / 1000000n)
    const wardUsed = Math.min(this.ward, amount)
    this.ward -= wardUsed
    const reserveUsed = Math.min(this.reserve, amount - wardUsed)
    this.reserve -= reserveUsed
    const actual = Math.min(this.life, amount - wardUsed - reserveUsed)
    this.life -= actual
    yield this.event({ source: 'enemy', kind: '来', foe: source, at: foe, amount, actual,
      phase: wardUsed || reserveUsed ? '护' : intercept ? '截' : '中' })
    if (this.life === 0) {
      const heal = this.trigger('玉露')
      if (heal) {
        this.life = Math.floor(this.maxLife * Math.min(.6, .3 * heal))
        yield this.event({ source: 'pill', kind: '玉露', phase: '护命', amount: this.life })
      }
    }
  }

  private *enemyTurn() {
    // Earlier launches resolve first. A dead source cannot launch a new one.
    const arrivals = this.flights.get(this.time) ?? []
    this.flights.delete(this.time)
    for (const projectile of arrivals) {
      yield* this.incoming(projectile)
      if (!this.life) return
    }
    for (const foe of this.live) {
      if (!foe.incoming || this.time < first(foe) || (this.time - first(foe)) % span(foe)) continue
      if (foe.cancelled === this.time) {
        yield this.event({ source: 'enemy', kind: '来', foe, phase: '断' })
      } else if (foe.flightTicks) {
        const at = this.time + foe.flightTicks
        const flights = this.flights.get(at) ?? []
        flights.push({ ...foe })
        this.flights.set(at, flights)
        yield this.event({ source: 'enemy', kind: '发', foe, phase: '在途' })
      } else yield* this.incoming(foe)
      if (!this.life) return
    }
  }

  private *magic() {
    const b = this.build
    if (b.magic === 'hold' || this.mana < FULL || this.time < Math.max(this.magicReady, b.magicAtTick ?? 0)) return
    const live = this.live
    if (!live.length) return
    const candidates = inReach(this.hero, live)
    const target = candidates.find(e => e.id === b.targetId) ?? candidates[0]
    if (!target && b.magic !== 'shield') return
    this.mana = 0
    this.magicReady = this.time + BATTLE_HZ
    if (b.magic === 'shield') {
      const value = 2 * this.power(true) * HP
      this.ward = Math.min(this.maxLife * .6 - this.reserve, value)
      this.wardUntil = this.time + 4 * BATTLE_HZ
      yield this.event({ source: 'magic', kind: '护', phase: '护', amount: this.ward })
      return
    }
    const others = sorted(target, live).filter(e => e !== target && within(distance(target, e), 1.8 + extra(e))).slice(0, 2)
    yield this.attack({ source: 'magic', kind: '神', foe: target, percent: 250, poise: 2 })
    for (const foe of others) if (foe.life) yield this.attack({ source: 'magic', kind: '余波', foe, percent: 100, poise: 0 })
  }

  private *clock(): Generator<BattleEvent | null> {
    const b = this.build
    const { parts } = BATTLE_MOVES[b.form][b.style]
    let part = 0, cycle = 0
    const at = () => 12 * Math.ceil((20 * cycle + parts[part][0]) * 100 / (b.speed ?? 100))
    let due = at()
    let fixedAim: BattlePoint | undefined
    while (this.time < this.end && this.life && !this.cleared) {
      this.time++
      if (this.time >= this.wardUntil) this.ward = 0
      this.mana = Math.min(FULL, this.mana + 1)
      yield* this.preparePills()
      if (this.move()) yield this.event({ source: 'pill', kind: '御风', phase: '避险' })
      this.techniques.prepare(this.time, b, this.hero, this.live)
      // 锁定近战蓄劈的方向，不把临时转身当作命中。静桩只校验当刻几何。
      if (b.form === '斩岳' && this.time === Math.max(1, due - 30) && this.enemies.some(e => e.role)) {
        const live = sorted(this.hero, this.live)
        const target = live.find(e => e.id === b.targetId) ?? live[0]
        fixedAim = target && direction(this.hero, target)
      }
      const derived: Technique[] = []
      if (this.time === due) {
        const [, kind, percent, poise] = parts[part]
        const contacts = this.aim.contacts(b, kind, this.hero, this.live, this.time, fixedAim)
        if (!contacts.length) yield this.attack({ source: 'ordinary', kind, percent, poise })
        for (const hit of contacts) {
          if (!hit.foe.life) continue // 王已归零，撤去同刻还未结的从属目标
          const event = this.attack({ ...hit, source: hit.residual ? 'derived' : 'ordinary',
            kind: hit.residual ? '残爆' : kind, percent, poise: hit.residual ? 0 : poise })
          yield event
          if (kind === '劈' && event.broken && hit.near && hit.foe.life)
            derived.push({ kind: '追', foe: hit.foe, percent: 42, poise: 0 })
          if (kind === '霆' || kind === '余') {
            const relay = this.techniques.conduct(hit.foe, percent)
            if (relay && hit.foe.life) derived.push(relay)
          }
        }
        if (++part === parts.length) { part = 0; cycle++ }
        due = at()
        fixedAim = undefined
      }
      for (const hit of derived) if (hit.foe?.life) yield this.attack({ ...hit, source: 'derived' })
      if (!this.cleared) {
        for (const hit of this.techniques.resolve(this.time, this.live)) {
          if (this.cleared) break
          yield this.attack({ ...hit, source: 'q' })
        }
      }
      if (!this.cleared) yield* this.magic()
      if (!this.cleared) yield* this.enemyTurn()
      if (this.cleared || !this.life || this.time >= this.end) break
      yield null
    }
    this.complete = true
  }

  next(): BattleEvent | undefined {
    while (!this.complete) {
      const item = this.stream.next()
      if (!item.done && item.value) return item.value
    }
  }

  step(ticks = 1): readonly BattleEvent[] {
    check(ticks, 0, maxTicks, '步数')
    const start = this.events.length
    while (ticks > 0 && !this.complete) {
      const item = this.stream.next()
      if (item.done || !item.value) ticks--
    }
    return this.events.slice(start)
  }

  run(): BattleReport {
    while (!this.complete) this.stream.next()
    return this.report()
  }

  report(): BattleReport {
    const enemyLife = this.enemyLife
    return {
      done: this.complete, won: this.cleared, tick: this.time, seconds: this.time / BATTLE_HZ,
      hp: this.life / HP, enemyHp: enemyLife / HP, damage: (this.total - enemyLife - this.dismissed) / HP,
      dismissedHp: this.dismissed / HP,
      shield: this.shield / HP, charge: this.mana / 12, firstKill: this.firstDeath,
      earlyKills: this.early, misses: this.misses, remaining: this.enemies.filter(e => e.life > 0).length,
      events: this.events.slice(), triggers: this.triggers.slice(),
    }
  }
}

export function simulateBattle(options: BattleOptions): BattleReport {
  return new TowerBattle(options).run()
}
