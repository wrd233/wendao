// Independent observations fixed from C2 / AA8, not generated from the implementation.
export const swordPath = [
  ['event:入库', null, 'person:我', 'person:我'],
  ['event:借剑', 'event:入库', 'person:我', 'person:清玄'],
  ['event:归还', 'event:借剑', 'person:我', 'person:我'],
  ['event:赠剑', 'event:归还', 'person:清玄', 'person:清玄'],
] as const

export const conflict03 = {
  ok: false, code: 'conflict', subject: 'item:青锋', field: 'title.owner', operation: 'op:赠剑',
  event: 'event:赠剑', lastTransfer: 'event:赠剑', expected: 'person:清玄', actual: 'person:我',
} as const

// stock, hard reservations, in process, in transit, automatic sale cap
export const grassCases = {
  甲: ['300', '130', '0', '0', '70'],
  乙: ['300', '80', '0', '0', '120'],
  丙: ['220', '0', '80', '0', '120'],
  丁: ['170', '0', '80', '50', '70'],
  戊归途: ['170', '0', '80', '50', '70'],
  戊退回: ['220', '0', '80', '0', '120'],
  己: ['70', '0', '80', '0', '0'],
  庚: ['300', '50', '0', '0', '150'],
  撤托卖: ['300', '50', '0', '0', '0'],
} as const

// opening, sent, received, burned, closing (same stone, not a currency conversion)
export const payment = {
  payer: ['100', '90', '0', '0', '10'],
  recipient: ['0', '0', '90', '30', '60'],
  world: ['100', '0', '0', '30', '70'],
  self: ['100', '0', '0', '30', '70'],
} as const
