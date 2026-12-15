import { inspect, propose, type Action, type Book } from '../../../game/assets'
import { ms, pieces, sequence, type ItemId, type PersonId } from '../../../game/contracts'
import { receiveHeavenSupply, type Ascension, type ThunderState } from '../../../game/heaven'
import { ensure } from '../../storage'

// A second, explicitly selected synthetic world. The normal no-aid playthrough
// neither receives nor consumes these supplies.
export const aidedWorld = 'world:问鼎长生-g15:aided'
const vessel = 'item:凝雷盏'
const charms = [
  { id: 'item:护地符一', hit: 1, axis: '地', kind: '符' },
  { id: 'item:护地符二', hit: 2, axis: '地', kind: '符' },
  { id: 'item:护时符三', hit: 3, axis: '时', kind: '符' },
] as const

export function supplyVessel(s: Ascension): Ascension {
  if (s.book.world.world !== aidedWorld) return s
  let book = receiveHeavenSupply(s.book, s.actor, vessel, 1,
    { unit: 'piece', name: '凝雷盏', nature: '摄雷作品' }, '旧作出窑')
  for (const { id } of charms) {
    book = receiveHeavenSupply(book, s.actor, id, 1,
      { unit: 'piece', name: '护持符', nature: '九霄实助' }, '本世封符:' + id)
  }
  return { ...s, spirit: 36_000, book }
}

export function preparation(s: Ascension) {
  if (s.book.world.world !== aidedWorld) return {}
  function owned(id: ItemId, nature: string) {
    const x = inspect(s.book, id, s.actor)
    return x.use && x.owner && x.holder && x.dispose && x.free?.value === '1' &&
      x.lot?.material.nature === nature && x.lot.site === '随身'
  }
  ensure(owned(vessel, '摄雷作品'), '摄雷作品已不在手')
  return { collector: vessel, aids: charms.filter(c => owned(c.id, '九霄实助')) }
}

function move(book: Book, actor: PersonId, subject: ItemId, action: Action) {
  const { world } = book
  const key = 'G15-护持-' + world.version.value
  const decision = propose(book, {
    actor, world: world.world, seen: world.version, subject, action, quantity: pieces(1n),
    authority: { kind: 'direct', basis: '本人指定支点' },
    operation: `op:${key}`, rules: world.cursor.rules, reason: '实助只在最终受处扣用，未用解封',
    position: { at: ms(BigInt(world.cursor.completed?.at.value ?? 0) + 1n),
      event: `event:${key}`, stage: 3, sequence: sequence(0n) },
  }, { permitted: true })
  if (decision.kind !== 'proposed') throw Error(decision.kind === 'rejected' ? decision.reason : '重复护持')
  return decision.preview
}

export function lockVessel(s: Ascension, trial: ThunderState): Book {
  let book = s.book
  if (trial.setup.collector !== vessel) return book
  const needed: ItemId[] = [vessel, ...charms.filter(c => trial.setup.aids?.some(a => a.id === c.id)).map(c => c.id)]
  for (const id of needed) {
    book = move(book, s.actor, id, { kind: 'reserve', demand: '护持:' + id + ':' + book.world.version.value, use: 'consume' })
  }
  return book
}

export function settleVessel(s: Ascension, prior: ThunderState, next: ThunderState): Book {
  let book = s.book
  if (prior.setup.collector !== vessel) return book
  const step = next.steps[prior.steps.length]
  const ended = next.status === 'ready' || next.status === 'failed' || next.status === 'withdrawn'
  function unlock(id: ItemId, consume: boolean) {
    const x = inspect(book, id, s.actor)
    const lock = x.lot?.locks[0]
    ensure(x.owner && x.holder && lock && lock.demand.startsWith('护持:' + id + ':'), '护持未锁或易手')
    book = move(book, s.actor, id, consume
      ? { kind: 'consume', demand: lock.demand, lock: lock.operation }
      : { kind: 'release', lock: lock.operation })
  }
  for (const { id, hit } of charms) {
    if (!prior.setup.aids?.some(a => a.id === id) || hit <= prior.steps.length) continue
    if (ended || step?.hit === hit) unlock(id, step?.aid === id)
  }
  if (ended) unlock(vessel, false)
  if (next.status === 'ready' && next.captured > 0) {
    book = receiveHeavenSupply(book, s.actor, 'batch:凝雷盏-余雷', next.captured,
      { unit: 'piece', name: '余雷', nature: vessel }, '九劫全过:' + vessel + ':' + s.life)
  }
  return book
}
