import { inspect, type Book, type Recipe } from '../assets'
import { pieces, type PersonId, type Subject } from '../contracts'
import { brew, type Brew } from './alchemy'

// G04 feed takes one homogeneous lot. This adapter is deliberately restricted
// to 聚气. A multi-material recipe needs separate source proofs, not a rename.
// A proposal does not create a product; G05 must commit feed then finish.
export function firingRecipe(book: Book, subject: Subject, actor: PersonId, site: string, plan: Brew): Recipe {
  const result = brew(plan)
  if (result.pill !== '聚气') throw Error('须逐味核验多料方')
  const { owner, holder, dispose, lot, free } = inspect(book, subject, actor)
  if (!subject.startsWith('batch:') || !owner || !holder || !dispose || !lot ||
    lot.asset.title.kind !== 'sole' || lot.asset.state !== 'stock' || lot.site !== site ||
    lot.material.name !== '青灵草' || free?.unit !== 'piece' || BigInt(free.value) < BigInt(result.grass)) {
    throw Error('本地可处分青灵草不足')
  }
  const name = result.output ? '聚气丹' : result.black ? '焦丹' : '淬煞'
  return {
    id: '聚气方:' + result.grade,
    input: { material: lot.material, quantity: pieces(BigInt(result.grass)) },
    output: { material: { name, nature: result.grade, unit: 'piece' },
      quantity: pieces(BigInt(result.output + result.black + result.quenched)) },
  }
}
