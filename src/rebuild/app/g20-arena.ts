import { towerFloor } from '../../game/content'
import type { OperationId, PersonId } from '../../game/contracts'
import { growthView, meridianBenefits } from '../../game/cultivation'
import { battleStats, type TowerPrize } from '../../game/tower'
import { gearView } from '../../game/treasures'
import {
  arenaResult, createArena, exportReplay, replayArena, type ArenaLoadout, type ArenaPacket,
} from '../arena/engine'
import { ensure, equal } from '../storage'
import { towerGear } from './activitiesTower'
import { applyFrontier, prizesOf } from './g20-frontier'
import { forgeBoost } from './g20-forge'
import type { Grand } from './grand'
import { personalPaused, realmText } from './personal'

export type ArenaPurpose = 'tower' | 'frost'
export type ArenaChallenge = Readonly<{
  id: OperationId
  purpose: ArenaPurpose
  seen: string
  openedWall: number
  actor: PersonId
  realm: string
  life: number
  epoch: number
  weapon: string
  config: Readonly<ArenaLoadout>
}>
export type ArenaAction = { kind: 'arena'; challenge: ArenaChallenge; packet: ArenaPacket }
export type ArenaRecord = Readonly<{
  id: OperationId
  purpose: ArenaPurpose
  actor: PersonId
  life: number
  floor: number
  status: 'win' | 'lose' | 'timeout'
  tick: number
  hp: number
  hits: number
  verified: true
  first: boolean
  drops: readonly TowerPrize[]
  note: string
  packet: ArenaPacket
}>
export type ArenaLedger = Readonly<{ cleared: number; peak: number; merit: number; last: ArenaRecord }>

// Do not turn an imported abyss depth into a tower passage or a real victory.
// The original mortal passage (>50 possible) is valid in the first body only.
export function arenaStatus(game: Grand) {
  const f = game.activities.tower.frontier
  const rights = game.migration?.towerRights
  const passage = f.life === 1 ? rights?.passage ?? 0 : 0
  const cleared = Math.max(f.cleared, passage, game.arena?.cleared ?? 0)
  const peak = Math.min(1000, Math.max(cleared, f.peak, rights?.oldPeak ?? 0, game.arena?.peak ?? 0))
  return { cleared, peak, merit: game.arena?.merit ?? 0, last: game.arena?.last ?? null }
}

export function syncArena(game: Grand, newLife: boolean): Grand {
  if (!game.arena) return game
  const { cleared, peak } = arenaStatus(game)
  return { ...game, arena: { ...game.arena, cleared: newLife ? 0 : cleared, peak } }
}

// G4: never price a real encounter at the enemy's pressure, or the old G12
// benchmark's 1200. Fold each active source into its column before its cap.
const strength = [100, 160, 280, 480, 850, 1440, 2480, 4200, 7400, 12900, 22500, 38000]
function effective(game: Grand, floor: number) {
  const g = game.personal.self.growth
  const base = Math.floor(strength[g.r] * (100 + 8 * g.s) / 100)
  const gear = gearView(towerGear(game.activities.tower, g))
  const { effects, form, style: stance } = gear
  const extra = forgeBoost(game, towerFloor(floor).boss === '群' ? '寻常' : '王')
  const m = meridianBenefits(g)
  const sword = form === '御剑' || form === '斩岳'
  const attack = effects.attack + extra.shared / 100
  const damage = effects.damage + extra.attack / 100 + (sword ? m.swordPattern : 0)
  const hp = effects.hp + extra.body / 100 + m.lifeBonus + growthView(g).bodyBonus * 100
  const stats = battleStats(base, { attack, damage, hp })
  const magic = battleStats(base, { attack, damage: extra.magicPower / 100, hp })
  const speed = m.attackSpeed * 100 + extra.frequency
  ensure(Number.isSafeInteger(speed) && speed >= 0, '攻速依据无效')
  const frequency = 100 + Math.floor(speed <= 3800 ? speed / 100 : 76 * speed / (speed + 3800))
  const config = createArena({
    floor, form: form === '星轨' ? '周天' : form, stance,
    ...stats, magicPower: magic.attack, frequency, ...(g.r < 2 ? { tactics: false } : {}),
  }).config
  const weapon = extra.weapon ?? gear.equipped.find(w => w.slot === '兵器')?.subject ?? '气剑'
  return { config, weapon }
}

// A challenge contains no client-selectable difficulty or outcome. G05 folds
// the intent against exactly the snapshot that produced the opening scene.
export function openArena(game: Grand, seen: string, purpose: ArenaPurpose, id: OperationId): ArenaChallenge {
  ensure(purpose === 'tower' || purpose === 'frost', '仿影不入真账')
  ensure(!personalPaused(game), '须先完成关口或复境')
  ensure(!game.voyage.body.trip, '请先抵达目的地，再亲赴战场')
  const { cleared } = arenaStatus(game)
  const floor = purpose === 'frost' ? 50 : cleared + 1
  ensure(floor <= 1000 && floor <= cleared + 1, purpose === 'frost' ? '须先过第 49 层，方可实战寒潭' : '已登千层')
  const { growth, life } = game.personal.self
  return Object.freeze({
    id, purpose, seen, openedWall: game.wall, actor: growth.actor, realm: realmText(growth), life,
    epoch: game.personal.epoch, ...effective(game, floor),
  })
}

// The G05 envelope is integer-only. The arena has real coordinates, charge
// and fractional damage: bind their *exact JSON decimals* in one text field.
// No rounding, ignored extra properties or UI-supplied checksums.
export function arenaWire(packet: ArenaPacket): string {
  return JSON.stringify(packet, (_k, v: unknown) => {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v
    if (typeof v === 'number') { ensure(Number.isFinite(v), '战报数值无效'); return v }
    ensure(typeof v === 'object', '录像字段无效')
    if (Array.isArray(v)) {
      ensure(Reflect.ownKeys(v).length === v.length + 1, '录像数组不完整')
      return v
    }
    const keys = Object.keys(v)
    ensure(Object.getPrototypeOf(v) === Object.prototype && keys.length === Reflect.ownKeys(v).length,
      '录像只能包含普通记录')
    return Object.fromEntries(keys.sort().map(k => [k, Reflect.get(v, k)]))
  })
}

function verify(challenge: ArenaChallenge, packet: ArenaPacket) {
  const { replay } = packet
  ensure(replay && equal(replay.config, challenge.config), '录像所用层数、兵形或出力与入场不符')
  ensure(Array.isArray(replay.inputs) && replay.inputs.length <= 200_000, '录像指令数超限')
  for (const { input } of replay.inputs) {
    if (input.type === 'move') ensure(Math.abs(input.x) <= 1 && Math.abs(input.y) <= 1, '摇杆超界')
    if (input.type === 'aim' || input.type === 'point') {
      ensure(Math.abs(input.x) <= 10 && Math.abs(input.y) <= 6, '落点超出战场')
    }
  }
  const verified = replayArena(replay)
  ensure(verified.status !== 'running', '战斗尚未结束')
  const clean: ArenaPacket = { replay: exportReplay(verified), result: arenaResult(verified) }
  ensure(arenaWire(clean) === arenaWire(packet), '录像复算与逐击战报不符')
  return { packet: clean, status: verified.status, site: verified.floor }
}

export function settleArena(before: Grand, current: Grand, move: ArenaAction, seen: string, id: OperationId): Grand {
  const expected = openArena(before, seen, move.challenge.purpose, id)
  ensure(equal(expected, move.challenge), '入场凭据、版次或本人已变，请重新赴战')
  const { packet, status, site } = verify(expected, move.packet)
  const { result } = packet
  const { floor } = site
  const prior = arenaStatus(current)
  const { actor, purpose, life } = expected
  ensure(current.personal.self.growth.actor === actor && !personalPaused(current) &&
    arenaStatus(before).cleared === prior.cleared, '本场前置已变')
  const won = status === 'win'
  const first = won && floor > prior.peak
  const drops = first ? prizesOf(site) : []
  const cleared = won ? Math.max(prior.cleared, floor) : prior.cleared
  const peak = Math.max(prior.peak, cleared)
  const merit = prior.merit + Number(first)
  const award = drops.map(p => p.name + '×' + p.quantity).join('、')
  const outcome = first ? '首通，功德 +1' + (award ? '，实得' + award : '')
    : won ? '复胜，不重发首赏' : status === 'timeout' ? '时尽未过' : '败退，前沿不变'
  const note = '第 ' + floor + ' 层 · ' + site.foes + ' · ' + outcome + '。录像核验 ' +
    result.tick + ' 刻、' + result.log.length + ' 笔，余血 ' + result.hp + '。'
  const last: ArenaRecord = {
    id, purpose, actor, life, floor, status, tick: result.tick, hp: result.hp, hits: result.log.length,
    verified: true, first, drops, note, packet,
  }
  const next = applyFrontier(current, last, expected.weapon)
  return { ...next, arena: { cleared, peak, merit, last }, latest: note }
}
