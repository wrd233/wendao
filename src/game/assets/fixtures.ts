import {
  draw, ms, pieces, readWorld, sequence, version, type Amount, type BatchId, type PersonId,
  type Position, type Subject, type Title,
} from '../contracts'
import { propose, type Action, type Book, type Material, type Recipe, type Request, type Target, type Verdict } from './index'

export const me = 'person:我'
export const qing = 'person:清玄'
export const carrier = 'person:舟子'
export const sword = 'item:青锋'
export const field = 'batch:田收'
export const home = '山库'
export const grass = { name: '凝神草', nature: '新采·乙等', unit: 'piece' } as const
export const pill = { name: '凝神丹', nature: '合格', unit: 'piece' } as const
export const stone = { name: '灵石', nature: '下品', unit: 'piece' } as const
export const blade = { name: '青锋', nature: '原作', unit: 'piece' } as const
export const mine = { kind: 'sole', owner: me } as const
export const his = { kind: 'sole', owner: qing } as const
export const scope = { owner: me, material: grass, root: field, site: home } as const
export const allowed = { permitted: true } as const

export function empty(): Book {
  return { world: readWorld({ schema: 1, world: 'world:物账', version: version(0n), receipts: [], assets: [],
    cursor: { rules: 'rule:成熟', completed: null, carries: [],
      random: { seed: '0', streams: [{ lineage: field, purpose: '本例不掷骰', triggered: draw(0n) }] } } }),
    history: [] }
}

export function position(b: Book, id: string, second = false): Position {
  return { at: ms(BigInt(b.world.version.value) + 1n), sequence: sequence(second ? 1n : 0n),
    stage: 3, event: 'event:' + id as Position['event'] }
}
export const target = (b: Book, subject: BatchId): Target => ({ subject, position: position(b, subject, true) })
export function request(b: Book, id: string, subject: Subject, quantity: Amount | null, action: Action,
  actor: PersonId = me): Request {
  return { world: b.world.world, seen: b.world.version, operation: 'op:' + id as Request['operation'],
    actor, authority: { kind: 'direct', basis: '当事人已核验' }, rules: b.world.cursor.rules,
    position: position(b, id), subject, quantity, action, reason: '本人确认：' + id }
}
export function accept(b: Book, req: Request, proof: Verdict = allowed) {
  const decision = propose(b, req, proof)
  if (decision.kind !== 'proposed') throw new Error(req.operation + ': ' +
    (decision.kind === 'rejected' ? decision.reason : 'unexpected replay'))
  return decision.preview
}
export function step(b: Book, id: string, subject: Subject, n: bigint | null, action: Action,
  actor: PersonId = me): Book {
  return accept(b, request(b, id, subject, n === null ? null : pieces(n), action, actor))
}
export function supply(b: Book, subject: Subject, quantity: Amount, material: Material, title: Title = mine,
  actor: PersonId = me, site = home, id = '田册-' + subject) {
  const action = { kind: 'receive', source: id, material, title, site } as const
  const req = request(b, '入库-' + subject, subject, quantity, action, actor)
  const proof = { permitted: true, source: { subject, id, quantity, material, title, site } } as const
  return { req, proof }
}
export function store(b: Book, subject: Subject, n: bigint, material: Material = grass,
  actor: PersonId = me, site = home) {
  const { req, proof } = supply(b, subject, pieces(n), material, { kind: 'sole', owner: actor }, actor, site)
  return accept(b, req, proof)
}
export function recipe(n: bigint): Recipe {
  return { id: '凝神方', input: { material: grass, quantity: pieces(n) },
    output: { material: pill, quantity: pieces(3n) } }
}
export function swordBooks() {
  const catalogue = step(empty(), '图录', sword, null, { kind: 'catalogue', site: '藏书阁' })
  const { req, proof } = supply(catalogue, sword, pieces(1n), blade)
  const stock = accept(catalogue, { ...req, operation: 'op:入库', position: position(catalogue, '入库') }, proof)
  const loan = step(stock, '借剑', sword, 1n, { kind: 'loan', to: qing, site: '清玄行囊' })
  const returned = step(loan, '归还', sword, 1n, { kind: 'return' }, qing)
  const gift = step(returned, '赠剑', sword, 1n, { kind: 'gift', to: qing, site: '清玄行囊' })
  return { catalogue, stock, loan, returned, gift }
}
