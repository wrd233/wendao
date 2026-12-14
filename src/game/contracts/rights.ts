import { fail, field, list, oneOf, shape, unique, type Reader } from './read'
import { amount, eventId, micros, operationId, personId, pieces, positive, subject,
  type Amount, type PersonId, type Subject } from './values'

const sole = shape({ kind: oneOf('sole'), owner: personId })
const shared = shape({
  kind: oneOf('shared'),
  shares: list(shape({ owner: personId, numerator: positive, denominator: positive }), 2),
})
export type Title = ReturnType<typeof sole> | ReturnType<typeof shared>

const title: Reader<Title> = (raw, path) => {
  const kind = oneOf('sole', 'shared')(field(raw, 'kind', path), path + '.kind')
  if (kind === 'sole') return sole(raw, path)
  const record = shared(raw, path)
  const owners = new Set<string>()
  let numerator = 0n
  let denominator = 1n
  record.shares.forEach((share, index) => {
    unique(owners, share.owner, `${path}.shares[${index}].owner`)
    const d = BigInt(share.denominator)
    numerator = numerator * d + denominator * BigInt(share.numerator)
    denominator *= d
    if (numerator > denominator) fail(`${path}.shares[${index}].numerator`, 'shares exceed one')
  })
  if (numerator !== denominator) fail(path + '.shares', 'shares must add up to one')
  return record
}

const parseAsset = shape({
  subject,
  origin: eventId,
  custody: eventId,
  title,
  holder: personId,
  state: oneOf('stock', 'loan', 'in-process', 'in-transit'),
  users: list(personId),
  disposers: list(personId),
  quantity: amount,
  reservations: list(shape({ operation: operationId, quantity: amount })),
})
export type Asset = ReturnType<typeof parseAsset>

export const asset: Reader<Asset> = (raw, path) => {
  const entry = parseAsset(raw, path)
  if (entry.subject.startsWith('item:') && (entry.quantity.unit !== 'piece' || entry.quantity.value !== '1')) {
    fail(path + '.quantity', 'an identified item is one whole piece')
  }
  for (const key of ['users', 'disposers'] as const) {
    const seen = new Set<string>()
    entry[key].forEach((id, i) => unique(seen, id, `${path}.${key}[${i}]`))
  }
  if (entry.state === 'loan' && entry.disposers.includes(entry.holder)) {
    fail(path + '.disposers', 'borrowing does not grant disposal')
  }
  if (entry.state !== 'stock' && entry.reservations.length) {
    fail(path + '.reservations', 'only current stock may be reserved')
  }
  const locks = new Set<string>()
  let free = BigInt(entry.quantity.value)
  entry.reservations.forEach((lock, i) => {
    const p = `${path}.reservations[${i}]`
    unique(locks, lock.operation, p + '.operation')
    if (lock.quantity.unit !== entry.quantity.unit) fail(p + '.quantity.unit', 'reservation unit mismatch')
    if (lock.quantity.value === '0') fail(p + '.quantity.value', 'reservation must be positive')
    free -= BigInt(lock.quantity.value)
    if (free < 0n) fail(p + '.quantity.value', 'reserved above current stock')
  })
  return entry
}

// Pure projections over a validated snapshot, not an inventory engine or a grant of permission.
export function available(entry: Asset): Amount {
  const usable = entry.state === 'stock' || entry.state === 'loan'
  const free = usable ? entry.reservations.reduce(
    (left, lock) => left - BigInt(lock.quantity.value), BigInt(entry.quantity.value),
  ) : 0n
  return entry.quantity.unit === 'piece' ? pieces(free) : micros(free)
}

export function rightsOf(assets: readonly Asset[], id: Subject, who: PersonId) {
  const entry = assets.find(item => item.subject === id)
  if (!entry) return { exists: false, owner: false, holder: false, use: false, dispose: false }
  const owner = entry.title.kind === 'sole' ? entry.title.owner === who
    : entry.title.shares.some(share => share.owner === who)
  const free = available(entry).value !== '0'
  return {
    exists: true, owner, holder: entry.holder === who,
    use: free && entry.users.includes(who),
    dispose: free && entry.disposers.includes(who),
  }
}
