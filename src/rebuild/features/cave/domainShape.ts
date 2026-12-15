import type { CaveBoard, CavePiece, Route } from '../../../game/cave'
import type { PillMarket, Voyage } from '../../../game/economy'
import {
  book, fields, flag, list, match, natural, nonempty, nullable, oneOf, optional, record, subject,
} from '../../runtime/domain-shape'
import { towns, type CaveRecord } from './actions'

const coord = { x: natural, y: natural }
const cell = fields(coord)
const element = oneOf('水', '木', '火', '土', '金', '无')
const board = fields<CaveBoard>({
  size: oneOf(5, 6), warm: flag, reserved: natural, stored: natural, reversed: flag, reverseMedal: flag,
  source: fields({ ...coord, spring: nullable(nonempty), supply: natural }), slope: cell, hearth: cell,
  pieces: list(fields<CavePiece>({
    ...coord, id: nonempty, label: nonempty, width: natural, height: natural, level: natural,
    role: oneOf('泉', '田', '炉', '古木', '剑', '雷阁', '幡', '光环', '核', '堤', '锻', '聚煞', '普通'),
    element, second: optional(element), all: optional(flag),
  })),
  routes: list(fields<Route>({
    use: oneOf('steady', 'field', 'warm', 'stone', 'formation'), target: nonempty,
    priority: natural, count: natural, name: optional(nonempty),
  })),
  redirects: list(fields({ from: nonempty, to: nonempty })),
})

const town = oneOf(...towns)
const quote = { id: nonempty, owner: nonempty, at: natural, contract: optional(flag), quantity: natural, price: natural }
const market = fields<PillMarket>({
  town, gross: natural, commission: natural, consigned: natural, sold: natural,
  bids: list(fields({ ...quote, need: nonempty, cash: natural })),
  orders: list(fields({
    ask: fields({ ...quote, lot: nonempty, origin: optional(fields({
      purchase: natural, fee: natural, samePlace: flag, externalChange: flag,
    })) }),
    gross: natural, commission: natural,
  })),
})
const voyage = fields<Voyage>({
  route: oneOf('同岸', '过江', '远海'), depart: natural, arrive: natural, weight: natural, fee: natural,
  loads: list(fields({ id: nonempty, owner: nonempty, good: oneOf('草', '材料', '丹', '整器', '奇珍', '石袋'),
    quantity: natural, ready: natural, weight: natural })),
  shares: list(fields({ owner: nonempty, weight: natural, fee: natural })),
  interruption: nullable(fields({ since: natural, until: natural, action: oneOf('退运', '驿存', '绕路') })),
})
const fire = oneOf('文', '武', '魔')
const rate = match(/^(0|[1-9]\d*)(\.\d+)?$/u)
const check = fields<CaveRecord>({
  format: oneOf('G13/1'), board, book, now: natural, note: nonempty,
  training: fields({ deviationSeen: flag, overlapLearned: flag }),
  stock: fields<CaveRecord['stock']>({
    grass: natural, stones: natural, pills: natural, focus: natural, burnt: natural,
    local: fields({ 南岸: natural, 北岸: natural, 西山: natural }),
  }),
  lastBrew: nullable(fields<NonNullable<CaveRecord['lastBrew']>>({
    plan: fields({ fire, recipe: oneOf('常方'), known: flag, press: optional(natural) }),
    fire, press: nullable(natural), grade: oneOf('焦黑', '普', '上', '仙'), heat: natural, target: natural,
    focus: natural, grass: natural, output: natural, workSeconds: natural, duration: natural, subject,
  })),
  lastSale: nullable(fields({ subject, town, sold: natural, remaining: natural, gross: natural,
    commission: natural, net: natural })),
  markets: fields({ 南岸: market, 北岸: market, 西山: market }),
  shipment: nullable(fields({ subject, voyage, status: oneOf('待发', '候航', '驿存', '退运', '返仓', '在途', '到岸') })),
  shock: nullable(fields({ sink: natural, mint: natural, quota: natural, hours: natural, protected: rate,
    unprotected: rate, basketsPerHour: rate, served: natural, reserved: natural })),
})

export function assertCaveRecord(v: unknown): asserts v is CaveRecord {
  record(v, 'g13:domain')
  if (v.format !== 'G13/1') throw Error('g13:unknown-format:domain.format')
  check(v, 'g13:domain')
}
