import type { TowerFloor } from '../../game/content'
import {
  depositPrizes, refreshSuppression, towerPrizes, type Frontier, type TowerPrize, type TowerStep,
} from '../../game/tower'
import { gearView, lockPills, settleBattle } from '../../game/treasures'
import { towerBuild } from '../features/tower/journey'
import { ensure } from '../storage'
import { canonical } from '../storage/format'
import { ActivityBook, wallet } from './activitiesBook'
import { adopt, towerGear } from './activitiesTower'
import type { ArenaRecord } from './g20-arena'
import type { Grand } from './grand'

// I3/U1: not a reward per hit, and especially not a full domain sample
// for a patrol. First-clear identity is shared with the original G12 route.
export function prizesOf(site: TowerFloor): readonly TowerPrize[] {
  const { floor, label, sample, peakHint } = site
  if (floor <= 50) return towerPrizes(floor)
  const drops: TowerPrize[] = []
  function add(key: string, name: string, quantity: number) {
    drops.push({ id: 'g20-f' + floor + '-' + key, floor, name, quantity })
  }
  if (floor % 5 === 0) add('token', '寻宝令', 1)
  if (sample) {
    add('sample', sample, 3)
    add('map', label + '见闻图', 1)
  }
  if (peakHint) add('ink', '峰影墨拓·' + peakHint, 1)
  return drops
}

function defeatTrace(record: ArenaRecord, fingerprint: string): Frontier['lastDefeat'] {
  const { floor, tick, status, packet } = record
  const from = Math.max(0, tick - 8 * 120)
  const units = (n: number) => Math.round(n * 10_000)
  const events: NonNullable<Frontier['lastDefeat']>['events'] = packet.result.log.filter(e => e.tick >= from)
    .map(e => ({
      tick: e.tick, kind: e.kind, name: e.description, phase: e.phase, target: String(e.target || e.source),
      source: e.source ? 'enemy' : e.q ? 'q' : e.kind === '神' ? 'magic' : 'ordinary',
      actual: units(e.actual), hp: units(e.hp), enemyHp: units(e.enemyHp), shield: units(e.shield),
    }))
  return { floor, fingerprint, reason: status === 'timeout' ? '真超时' : '身倒', tick, from, events }
}

// Only bridge a verified G18 outcome. Do not call enterFrontier() here: a
// second G12 benchmark simulation could contradict the player's actual fight.
// A G18 manual/auto victory is also NOT a G12 "base 1200" standing order;
// it may show as won but must not fabricate an interchangeable supply proof.
function updateFrontier(f: Frontier, record: ArenaRecord): Frontier {
  const { floor, status, tick, drops, packet } = record
  if (floor > 50) return f
  const repeat = floor <= f.cleared
  const won = status === 'win'
  ensure(floor === f.cleared + 1 || (repeat && record.purpose === 'frost'), '未过前层或无复战许可')
  ensure(!drops.some(p => f.prizes.some(old => old.id === p.id)), '本层奖组已发')
  const last: TowerStep = {
    floor, via: repeat ? 'repeat' : 'enter', outcome: won ? 'win' : 'loss', ticks: tick,
    roadSeconds: 0, savedSeconds: 0, triggers: [], prizes: drops,
  }
  const fingerprint = canonical(['G20:120Hz', packet.replay.config, packet.replay.inputs.length ? '亲临' : '神识'])
  const wins = won && !f.wins.some(w => w.fingerprint === fingerprint)
    ? [...f.wins, { floor, life: f.life, fingerprint, consumed: false, spentPills: [], ticks: tick }] : f.wins
  const met = !f.met.includes(floor) && packet.result.log.length ? [...f.met, floor] : f.met
  const battleTicks = f.battleTicks + tick
  ensure(Number.isSafeInteger(battleTicks), '战时累计超界')
  const resolved = {
    ...f, last, battleTicks, wins, met, lastDefeat: won ? f.lastDefeat : defeatTrace(record, fingerprint),
  }
  if (repeat) return resolved
  if (!won) return { ...resolved, status: 'defeat', pending: f.pending.includes(floor) ? f.pending : [...f.pending, floor] }
  return {
    ...resolved, cleared: floor, peak: Math.max(f.peak, floor), status: floor === 50 ? 'complete' : 'ready',
    target: floor < f.target ? f.target : 0, pending: f.pending.filter(n => n !== floor),
    route: [...f.route, last], prizes: [...f.prizes, ...drops],
  }
}

export function applyFrontier(game: Grand, record: ArenaRecord, weapon: string): Grand {
  const t = game.activities.tower
  const g = game.personal.self.growth
  const frontier = updateFrontier(t.frontier, record)
  const ledger = new ActivityBook(g)
  const current = towerGear(t, g)
  // The public rack earns practice only when its physical weapon really fought.
  const trained = gearView(current).equipped.some(w => w.slot === '兵器' && w.subject === weapon)
  const charged = trained ? settleBattle(lockPills(current, record.id, []), record.id, record.tick, []) : current
  if (record.floor <= 50) {
    if (record.drops.length) adopt(ledger, depositPrizes(charged.book, record.drops))
  } else {
    for (const prize of record.drops) {
      ledger.receive(g.actor, `batch:${prize.id}`, wallet, { name: prize.name, nature: '塔内首破', unit: 'piece' },
        prize.quantity, '塔阁核发：' + prize.id + ' · ' + record.id)
    }
  }
  const { book } = ledger
  const { book: _cleared, ...gear } = charged
  const suppression = refreshSuppression(t.suppression, { frontier, build: towerBuild({ ...gear, book }) })
  const tower = { ...t, gear, frontier, suppression, tab: 'frontier' as const }
  const activities = { ...game.activities, tower, note: record.note }
  const personal = { ...game.personal, self: { ...game.personal.self, growth: { ...g, book } } }
  return { ...game, activities, personal }
}
