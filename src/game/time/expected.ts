// Hand-set C1 expectations, never produced or refreshed by the tests.
export const milestones = [
  // t (ms), stock herbs, pills, in-process herbs, deadline, next boundary
  ['150000', '1', '0', '0', null, '300000'],
  ['300000', '0', '0', '2', '550000', '450000'],
  ['450000', '1', '0', '2', '550000', '550000'],
  ['550000', '1', '1', '0', null, '600000'],
  ['600000', '0', '1', '2', '850000', '750000'],
] as const

export const normalFacts = [
  ['150000', 1, '收一株', null],
  ['300000', 1, '收一株', null],
  ['300000', 5, '开炉', 'event:收草2'],
  ['450000', 1, '收一株', null],
  ['550000', 1, '出一丹', 'event:核炉2'],
  ['600000', 1, '收一株', null],
  ['600000', 5, '开炉', 'event:收草4'],
]

// Synthetic sample stream: seed 17 / batch:试验田 / 品相, one draw per real harvest.
export const samples = [
  '16743318575594925970', '3870485592791628940', '4001328058007879138', '17784505367707756042',
]
