import type { EventId, PersonId } from '../contracts'
import type { GateBook } from './gates'
import type { Growth } from './growth'

// Boundary for facts certified by the originating domain. A player command can
// select a method but cannot supply these records, assign a fact, or choose its owner.
export type Witness = {
  readonly actor: PersonId
  readonly event: EventId
  readonly mode: '实事' | '试影' | '预演'
}

export function checkWitness(g: Growth, book: GateBook, witness: Witness, domain: 'proofs' | 'evidence') {
  if (witness.mode !== '实事' || !/^event:\S+$/u.test(witness.event)
    || witness.actor !== g.actor || (book.actor !== null && book.actor !== g.actor)) {
    throw new Error('只认本人的实际事件，试影不能添证')
  }
  // One real event can explain both a gate and an aspect; neither can count it twice.
  if (book[domain].some(p => p.event === witness.event)) {
    throw new Error('同一事件不可重复立证')
  }
}

export const natural = (v: number) => Number.isSafeInteger(v) && v >= 0
export const positive = (v: number) => natural(v) && v > 0
export const present = (v: string) => typeof v === 'string' && v.trim().length > 0
export const distinct = (a: string, b: string) => present(a) && present(b) && a.trim() !== b.trim()

type Sample = { readonly subject: string; readonly left: number; readonly right: number }
type Supply = readonly [number, number, number]
export type Allocation = readonly [number, number]

/** D3: one public route per gate. The last two require a current, live boundary. */
export type GateProof = Witness & (
  | { readonly kind: '合流'; readonly before: Supply; readonly after: Supply }
  | { readonly kind: '分念'; readonly give: readonly [Allocation, Allocation, Allocation] }
  | { readonly kind: '入世'; readonly site: string; readonly divert: number; readonly cycles: number; readonly regrowth: boolean }
  | { readonly kind: '立界'; readonly boundary: string; readonly inside: number; readonly outside: number; readonly afterClose: number }
  | { readonly kind: '初境'; readonly boundary: string; readonly law: string; readonly samples: readonly [Sample, Sample] }
  | { readonly kind: '入法'; readonly boundary: string; readonly law: string; readonly left: number; readonly right: number; readonly loss: number; readonly need: number }
)

export const proofTarget = { 合流: 4, 分念: 5, 入世: 6, 立界: 8, 初境: 9, 入法: 10 } as const

export function divide(give: readonly [Allocation, Allocation, Allocation]) {
  const supply = [4, 3, 2]
  if (give.length !== 3 || give.some(([a, b], i) =>
    !natural(a) || !natural(b) || a + b > supply[i] || (!i && b !== 0) || (i === 2 && a !== 0))) {
    throw new Error('分念不可挪用别段或复用同一份力')
  }
  const first = give[0][0] + give[1][0]
  const second = give[1][1] + give[2][1]
  return { first, second, rest: 9 - first - second, enough: first >= 4 && second >= 4 }
}

function liveProof(book: GateBook, proof: GateProof) {
  switch (proof.kind) {
    case '合流': {
      const { before, after } = proof
      return before.length === 3 && after.length === 3
        && before.every(natural) && after.every(v => natural(v) && v >= 2)
        && before.some(v => v < 2) && before.reduce((a, b) => a + b, 0) === 8
        && after.reduce((a, b) => a + b, 0) === 8
    }
    case '分念': return divide(proof.give).enough
    case '入世':
      // The blocked spring starts at 5:1. A plan on paper is not a completed flow.
      return present(proof.site) && natural(proof.divert) && positive(proof.cycles)
        && 5 - proof.divert >= 3 && 1 + proof.divert >= 3 && proof.regrowth === true
    case '立界':
      return present(proof.boundary) && proof.inside === 4 && proof.outside === 2
        && positive(proof.afterClose) && proof.afterClose <= proof.inside
    case '初境': {
      const [a, b] = proof.samples
      return book.proofs.some(p => p.kind === '立界' && p.boundary === proof.boundary)
        && present(proof.law) && proof.samples.length === 2 && distinct(a.subject, b.subject)
        && proof.samples.every(s => positive(s.left) && s.left === s.right)
    }
    case '入法': {
      const { left, right, need, loss } = proof
      return book.proofs.some(p => p.kind === '初境' && p.boundary === proof.boundary && p.law === proof.law)
        && positive(left) && positive(right) && natural(loss) && positive(need) && natural(left + right)
        && Math.max(left, right) < need && left + right - loss >= need
    }
  }
}

export function proofFor(g: Growth, book: GateBook, target: number): EventId | null {
  const found = book.proofs.find(p => proofTarget[p.kind] === target)
  if (!found) return null
  if (found.mode !== '实事' || found.actor !== g.actor || !/^event:\S+$/u.test(found.event)
    || !liveProof(book, found)) throw new Error('关前实证已失效')
  return found.event
}

export function recordGateProof(g: Growth, book: GateBook, proof: GateProof): GateBook {
  checkWitness(g, book, proof, 'proofs')
  if (g.r + 1 < proofTarget[proof.kind] || !liveProof(book, proof)) throw new Error('未取得本关实证')
  return { ...book, actor: g.actor, proofs: [...book.proofs, structuredClone(proof)] }
}
