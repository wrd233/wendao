import { battlePhase, battleStats, simulateBattle, TowerBattle } from '../tower'
import type { Ascension } from './ascension'

export const TALENTS = Object.freeze({
  返照: { base: 12, max: 10, effect: '下界筑基起普通内修每阶加 2 点' },
  四象: { base: 22, max: 1, effect: '大乘可用第四律' },
  种庭: { base: 18, max: 1, effect: '开启仙种与一次辨异' },
  仙藏: { base: 20, max: 6, effect: '深渊每小时寻宝几率每阶加 8 个百分点' },
  推演: { base: 17, max: 8, effect: '每有效小时每阶得 7.2 道韵' },
  道体: { base: 18, max: 20, effect: '上界攻、血每阶各加 3 点' },
})
for (const talent of Object.values(TALENTS)) Object.freeze(talent)
export type Talent = keyof typeof TALENTS
export type Talents = Readonly<Record<Talent, number>>

function integer(n: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw Error('上界数值越界')
  return n
}

export function talentCost(id: Talent, already: number) {
  if (!Object.hasOwn(TALENTS, id)) throw Error('无此天赋，旧道忆、阵图不再售卖')
  const t = TALENTS[id]
  integer(already, 0, t.max)
  return Math.floor(t.base * (5 + 4 * already) / 5)
}

export function talentEffects(talents: Talents, realm: number) {
  integer(realm, 0, 11)
  return {
    cultivationPoints: realm >= 2 && realm <= 10 ? 2 * talents.返照 : 0,
    fourthLaw: realm === 11 || (realm === 10 && talents.四象 > 0),
    seedGarden: talents.种庭 > 0,
    treasurePercent: Math.min(92, 5 + 8 * talents.仙藏),
    daoTenthsPerHour: 72 * talents.推演,
    upperPoints: realm === 11 ? 3 * talents.道体 : 0,
  }
}

export const GUARDIAN_RESPONSES = Object.freeze(['留步', '守中', '辨身', '移身', '换招'] as const)
export type GuardianResponse = typeof GUARDIAN_RESPONSES[number]
const guardians = [
  ['磐石', '地仙', '金反、震地、环、吸', '地缝渐合，别把最后一步走尽。'],
  ['御风', '天仙', '闪剑、环刃、剑雨、旋射', '环刃向内收，中心尚有一线退路。'],
  ['不灭', '金仙', '反震、眼、地裂、分影', '群影同出，唯足下压出实痕者是真身。'],
  ['归墟', '太乙真仙', '吸、星束、毒潮、召塔', '星束封顶，借涡势移出毒潮。'],
  ['紫微', '大罗金仙', '星束、眼、剑雨、镜', '镜中招式与我同，需另换一次后手。'],
] as const

export function guardianAt(rank: number) {
  integer(rank, 0, 5)
  const g = guardians[rank]
  return g ? {
    name: g[0] + '仙尊', rankName: g[1], patterns: g[2], cue: g[3],
    response: GUARDIAN_RESPONSES[rank], reward: 20 * (rank + 1), at: 15 * (rank + 1),
  } : null
}

// Four wards and three weathers keep the old 101+n-1 order. Percentages are
// integer points. Apply the 60 cap AFTER penetration, not to the table itself.
const wards = [
  ['玄骨', 61, 20, 45], ['净厄', 21, 73, 50], ['镇岳', 38, 37, 85], ['落星', 31, 48, 60],
] as const
const weather = [
  ['流风', 103, 124, 108], ['晦雷', 108, 106, 132], ['玄潮', 128, 108, 112],
] as const

export function abyssLayer(n: number) {
  const layer = BigInt(integer(n, 1))
  const band = Math.floor((n - 1) / 15)
  const h = Math.imul((band ^ 0x732bd) >>> 0, 0x45d9f3b) >>> 0
  const [ward, armor, poison, glancePermille] = wards[(band + 0x732bd) % wards.length]
  const [sky, vitality, speed, danger] = weather[((h ^ (h >>> 16)) >>> 0) % weather.length]
  const p = (23000n + 450n * layer) * (100n + (layer > 75n ? layer - 75n : 0n)) / 100n
  const hp = p * (n % 5 === 0 ? 14n : 8n)
  return {
    n, domain: band + 1, pressure: integer(Number(p)), hp: integer(Number(hp)),
    enemyHp: integer(Number(hp * BigInt(vitality) / 100n)), incoming: integer(Number(p * BigInt(danger) / 100n)),
    ward, weather: sky, speed, armor, poison, glancePermille, resist: Math.min(60, armor),
    phase: (['林', '火', '潭', '沼', '冢'] as const)[band % 5],
  }
}

export function abyssReward(domain: number, rank: number) {
  integer(domain, 1)
  integer(rank, 0, 5)
  const ratio = domain <= 16 ? 1 : (16 / domain) ** 0.46
  return Math.max(1, Math.floor(8 * (100 + 15 * rank) * ratio / 100))
}

// V4's stationary reference test: 2 A every two seconds, hero first on ties.
// This projection can never grant a reward or change the expedition cursor.
export function abyssBenchmark(n: number, rank: number, form: '御剑' | '千蛊', kit: number, step = 12) {
  const layer = abyssLayer(n)
  integer(kit, 0, 60)
  integer(rank, 0, 5)
  integer(step, 0, 25)
  if (form !== '御剑' && form !== '千蛊') throw Error('试算只取御剑与千蛊')
  const base = Math.floor(38000 * (100 + step * rank) / 100)
  const power = Math.floor(base * (100 + kit) / 100)
  const resist = Math.max(0, Math.min(60, (form === '御剑' ? layer.armor : layer.poison) - kit))
  const damage = Math.floor(2 * power * (100 - resist) / 100)
  const beats = Math.ceil(layer.enemyHp / damage)
  const hits = Math.floor((beats * 200 - 1) * layer.speed / 20000)
  return { ...layer, resist, beats, hits, won: beats <= 60 && hits * layer.incoming < 10 * power }
}

// The single-screen challenge uses a prepared 御剑 build (+45 attack/body/pierce
// from V4). Actual hits use G12, not the stationary benchmark above.
function build(rank: number, talents: Talents) {
  const base = Math.floor(38000 * (100 + 12 * integer(rank, 0, 5)) / 100)
  const points = 45 + talentEffects(talents, 11).upperPoints
  return battleStats(base, { attack: points, hp: points, damage: 0 })
}
export const upperAttack = (rank: number, talents: Talents) => build(rank, talents).attack

function upper(s: Ascension) {
  if (s.plane !== '上界' || !s.read || s.realm !== 'r11' || !s.epoch) throw Error('请先读本轮登临纸')
  if (s.pending.length) throw Error('尚有未结事务')
}

export function readArrival(s: Ascension): Ascension {
  if (s.plane !== '上界' || !s.epoch || s.read) throw Error('无未读登临纸')
  return { ...s, read: true }
}

export function buyTalent(s: Ascension, id: Talent): Ascension {
  upper(s)
  const cost = talentCost(id, s.talents[id])
  if (s.talents[id] >= TALENTS[id].max) throw Error('天赋已满')
  if (s.source < cost) throw Error('仙源不足')
  const talents = { ...s.talents, [id]: s.talents[id] + 1 }
  return { ...s, source: s.source - cost, talents, combatAttack: upperAttack(s.rank, talents) }
}

type Phase = ReturnType<typeof abyssLayer>['phase'] | '常'

/** U2, one beat = 12 ticks. Only the domain-end battle carries a phase.
 * Keep swamp/tomb local: G12's public phase set stops at the frozen pond. */
export function abyssPhase(phase: Phase, tick: number, kind: string): readonly [string, number] {
  const beat = Math.floor(integer(tick) / 12)
  if (phase === '沼') {
    if (beat % 40 >= 26 && ['蛊', '爆'].includes(kind)) return ['濯', 42]
    if (beat % 40 < 11 && ['扫', '束', '劈', '霆'].includes(kind)) return ['聚', 134]
  } else if (phase === '冢') {
    if (['回', '劈', '束'].includes(kind)) return beat % 60 < 40 ? ['应', 58] : ['露', 166]
  } else return battlePhase(phase, tick, kind)
  return ['常', 100]
}

export type LayerResult = Readonly<{
  n: number; tick: number; hp: number; enemyHp: number; won: boolean
  phase: Phase; affected: number; glances: number; breaks: number; interrupts: number
}>

export function fightLayer(n: number, rank: number, talents: Talents): LayerResult {
  const x = abyssLayer(n)
  const stats = build(rank, talents)
  const phase = n % 15 === 0 ? x.phase : '常'
  const interval = Math.ceil(24000 / x.speed)
  // G12 supplies contact, aim, penetration, cooldowns, ordering and attack
  // segments at 120 Hz. Its public API has no per-hit poise/phase hooks. Run
  // the stationary exchange against a nonbreaking pulse source, ending it at
  // the *actual* R2 kill/death below. Never claim the source's end as a win.
  const battle = new TowerBattle({
    build: { ...stats, form: '御剑', style: '甲', penetration: 45, magic: 'attack', q: true, guardPosition: true },
    enemies: [{ id: '渊-' + n, name: x.ward + '·' + x.weather, x: 3, y: 0, hp: 100_000_000,
      poise: 100_000, armor: x.armor, role: '王', incoming: 1, firstTick: interval, interval }],
  })
  const scale = 10000n
  let life = BigInt(stats.body * 10) * scale
  const max = BigInt(x.enemyHp) * scale
  let remaining = max
  let weakUntil = 0, lost = 0, cancelled = -1, tick = 0
  let affected = 0, glances = 0, breaks = 0, interrupts = 0
  while (life > 0n && remaining > 0n) {
    const hit = battle.next()
    if (!hit) { tick = battle.report().tick; break }
    tick = hit.tick
    const open = tick < weakUntil
    if (hit.source === 'enemy') {
      if (cancelled === tick) { interrupts++; continue }
      if (hit.phase !== '空') life -= BigInt(x.incoming) * scale * (open ? 75n : 100n) / 100n
      continue
    }
    if (hit.amount <= 0) continue
    const [, percent] = abyssPhase(phase, tick, hit.kind)
    if (percent !== 100) affected++
    const damage = BigInt(Math.round(hit.amount * Number(scale))) * BigInt(percent) * (open ? 125n : 100n) / 10000n
    remaining -= damage
    // A graze changes ONLY the loss of poise. Units are twentieths; every
    // supported segment remains exact even when halved (e.g. 0.4 to 0.2).
    if (open) continue
    const graze = damage * 1000n < max * BigInt(x.glancePermille)
    if (graze) glances++
    const poise = hit.source === 'q' ? 8 : hit.source === 'magic' ? 40 : 20
    lost += graze ? poise / 2 : poise
    if (lost < 8 * 20) continue
    breaks++
    weakUntil = tick + 360
    lost = 0
    const due = Math.ceil(tick / interval) * interval
    if (due <= tick + 72) cancelled = due
  }
  const hp = (v: bigint) => v <= 0n ? 0 : Number((v + scale - 1n) / scale)
  return { n, won: remaining <= 0n, hp: hp(life), enemyHp: hp(remaining), tick,
    phase, affected, glances, breaks, interrupts }
}

export function clearAbyss(s: Ascension, to: number): Ascension {
  upper(s)
  const next = guardianAt(s.rank)
  if (next && to > next.at) throw Error('先胜本域仙尊')
  integer(to, s.floor + 1)
  let lastLayer = s.lastLayer, floor = s.floor, peak = s.peak, reward = 0, materials = s.materials
  for (let n = s.floor + 1; n <= to; n++) {
    lastLayer = fightLayer(n, s.rank, s.talents)
    if (!lastLayer.won) break
    floor = n
    if (n <= peak) continue
    if (n === 1) reward += 3
    if (n % 15 === 0) {
      reward += abyssReward(n / 15, s.rank)
      materials++
    }
    peak = n
  }
  return { ...s, floor, peak, lastLayer, materials, source: s.source + reward, abyssSource: s.abyssSource + reward }
}

export type DuelResult = Readonly<{
  name: string; response: GuardianResponse; won: boolean; hp: number; enemyHp: number; tick: number
}>

// Initiated only at a real domain end. A cue changes the normalized duel's
// exposure and opening, not its outcome flag. No tower health or upper bonuses.
export function defeatGuardian(s: Ascension, response: GuardianResponse): Ascension {
  upper(s)
  const g = guardianAt(s.rank)
  if (!g || s.floor !== g.at) throw Error('尚未到守关处，或已获此阶')
  if (!GUARDIAN_RESPONSES.includes(response)) throw Error('须亲自选择应法')
  const counter = response === g.response
  const rank = s.rank + 1
  const result = simulateBattle({
    build: { form: '御剑', style: '甲', attack: 100, body: 100,
      magic: counter ? 'attack' : 'hold', guardPosition: true, q: counter },
    enemies: [{ id: '守关-' + rank, name: g.name, x: 3, y: 0, role: '王',
      hp: 1150 + rank * 100, poise: 8, armor: counter ? 0 : 60, interruptible: counter,
      firstTick: 180, interval: counter ? 240 : 120, incoming: (30 + 7 * rank) * (counter ? 2 : 4) }],
  })
  const lastDuel = { name: g.name, response, won: result.won, hp: Math.ceil(result.hp),
    enemyHp: Math.ceil(result.enemyHp), tick: result.tick }
  if (!result.won) return { ...s, lastDuel }
  return { ...s, rank, lastDuel, endless: rank === 5, inscriptions: rank === 5, combatAttack: upperAttack(rank, s.talents),
    source: s.source + g.reward, guardianSource: s.guardianSource + g.reward }
}
