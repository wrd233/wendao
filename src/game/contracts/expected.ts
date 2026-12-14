// Independent expectations, no imports, no writer. These are not generated from the sample code.
export const fieldLedger = [
  ['150000', 1, 'event:收1', 'batch:田收', '0', '1'],
  ['300000', 1, 'event:收2', 'batch:田收', '1', '2'],
  ['300000', 5, 'event:开1', 'batch:田收', '2', '0'],
  ['300000', 5, 'event:开1', 'batch:首炉投料', '0', '2'],
  ['450000', 1, 'event:收3', 'batch:田收', '0', '1'],
  ['550000', 1, 'event:成丹', 'batch:首炉投料', '2', '0'],
  ['550000', 1, 'event:成丹', 'batch:聚气丹', '0', '1'],
  ['600000', 1, 'event:收4', 'batch:田收', '1', '2'],
  ['600000', 5, 'event:开2', 'batch:田收', '2', '0'],
  ['600000', 5, 'event:开2', 'batch:二炉投料', '0', '2'],
] as const

export const endpoints = {
  normal: { herbs: '0', pills: '1', second: '2', last: '600000', stages: [1, 5, 6] },
  onTime: { herbs: '2', pills: '1', second: null, last: '600000', stages: [1, 3, 6] },
  late: { herbs: '0', pills: '1', second: '2', last: '600001', stages: [1, 5, 6, 3, 6] },
} as const

export const access = {
  none: { exists: false, owner: false, holder: false, use: false, dispose: false },
  full: { exists: true, owner: true, holder: true, use: true, dispose: true },
  lender: { exists: true, owner: true, holder: false, use: false, dispose: false },
  borrower: { exists: true, owner: false, holder: true, use: true, dispose: false },
  outsider: { exists: true, owner: false, holder: false, use: false, dispose: false },
} as const
