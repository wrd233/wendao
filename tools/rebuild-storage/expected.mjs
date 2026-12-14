// Independent synthetic fixture oracle. Verification never writes this file.
export const seed = { version: '1', stock: '2', reward: '0', receipts: 1 }
export const spent = { version: '2', stock: '1', reward: '0', receipts: 2 }
export const claimed = { version: '2', stock: '2', reward: '1', receipts: 2 }
export const settled = { version: '3', stock: '1', reward: '1', receipts: 3 }

export const cuts = [
  'before-facts', 'after-facts', 'before-debit', 'after-debit',
  'before-index', 'after-index', 'before-pointer', 'after-pointer', 'after-commit',
]
