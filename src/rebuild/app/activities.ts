import { inspectCave, setWarm } from '../../game/cave'
import type { OperationId } from '../../game/contracts'
import type { Growth } from '../../game/cultivation'
import { REPRESENTATIVES } from '../../game/treasures'
import type { MigrationReport } from '../../game/migration'
import type { Grand, Start } from './grand'
import { personalPaused, type Personal } from './personal'
import { ActivityBook } from './activitiesBook'
import { commerceAction, fundClinics, newCommerce, settleCommerce, type Commerce } from './activitiesCommerce'
import { commissionFund, newSect, resetSect, sectAction, witness, type Sect } from './activitiesSect'
import { commissionRack, newTower, nextTower, patrol, towerAction, type Tower } from './activitiesTower'
import { ensure } from '../storage'

export type Activities = Commerce & { tower: Tower; sect: Sect; note: string }
export type ActivitiesAction = { kind: 'activities'; action: string }
export function activitiesRates(a: Activities) { return inspectCave(a.board) }
export function activitiesWarm(a: Activities) { return activitiesRates(a).water.warm === 2 }

function body(personal: Personal, growth: Growth): Personal {
  return { ...personal, self: { ...personal.self, growth } }
}

export function attachActivities(personal: Personal): Personal {
  const g = personal.self.growth
  const ledger = new ActivityBook(g)
  commissionRack(ledger)
  commissionFund(ledger)
  fundClinics(ledger)
  return body(personal, { ...g, book: ledger.book })
}

export function newActivities(_start: Start, personal: Personal, report: MigrationReport | null): Activities {
  const g = personal.self.growth
  return { ...newCommerce(), tower: newTower(g, report), sect: newSect(g), note: '泉眼初开，分水与出行仍待嘱咐。' }
}

export function resetActivityLife(game: Grand): Grand {
  const a = game.activities
  // The room remains where it stood and the public institutions keep
  // their real balances. Neither a new body nor a new order owns an old
  // shipment. The originating title survives G04 arrival. H2 explicitly
  // keeps learned handling and the common box, not a dispatch order.
  const activities = { ...a, tower: nextTower(a.tower), sect: resetSect(a.sect, game.personal.self.growth),
    board: setWarm(a.board, false), stoneOrder: false, brew: null, sale: null, deviation: false, overlap: false,
    note: '旧身分水、驻守与批印已停。旧船到岸仍归原主。' }
  return { ...game, activities }
}

export function actActivities(game: Grand, order: ActivitiesAction, operation: OperationId): Grand {
  ensure(!personalPaused(game), '当前需先完成关口或复境')
  const before = game.activities
  const g = game.personal.self.growth
  const text = order.action
  let activities: Activities, growth: Growth
  if (text.startsWith('tower:')) {
    const result = towerAction(before.tower, g, text.slice(6), operation)
    growth = result.growth
    const { tower, note } = result
    const style = (t: Tower) => REPRESENTATIVES.find(w => w.id === t.gear.slots.兵器)!.name + ' · ' + t.gear.style
    const sect = text.startsWith('tower:equip:') ? witness(before.sect, g, '剑', operation,
      text.slice(12).replace(':', ' · '), '留旧式', style(before.tower), style(tower)) : before.sect
    activities = { ...before, tower, note, sect }
  } else if (text.startsWith('sect:')) {
    const result = sectAction(before.sect, g, text.slice(5), operation)
    growth = result.growth
    activities = { ...before, sect: result.sect, note: result.note }
  } else {
    const clear = !game.field.pending && (!game.field.automatic || game.field.plantedAt === null)
    const result = commerceAction(before, g, text, operation, game.time, clear)
    growth = result.growth
    activities = { ...before, ...result.a }
  }
  return { ...game, personal: body(game.personal, growth), activities, latest: activities.note }
}

export function advanceActivities(game: Grand, elapsedMs: number, workMs = elapsedMs, fighting = false): Grand {
  ensure(Number.isSafeInteger(elapsedMs) && elapsedMs >= 0 && Number.isSafeInteger(workMs) &&
    workMs >= 0 && workMs <= elapsedMs, '天地工时不符')
  const { a, growth } = settleCommerce(game.activities, game.personal.self.growth, game.time, elapsedMs)
  const result = patrol(a.tower, growth, elapsedMs, workMs, fighting)
  return { ...game, activities: { ...a, tower: result.tower }, personal: body(game.personal, result.growth) }
}
