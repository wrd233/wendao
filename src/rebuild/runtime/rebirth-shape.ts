// Shared G11/G15 fields. The cursor is a sidecar cursor, not the completed
// position of the outer publication; its events need not be in that world.
import type { Cursor } from '../../game/contracts'
import {
  FATES, LANDMARKS, PROBLEMS, type FateState, type FruitFacts, type FruitLedger,
} from '../../game/rebirth'
import {
  array, decimal, event, fields, flag, list, match, natural, nonempty, nullable, oneOf, optional, person,
  position, record, subject, variant, type Guard,
} from './domain-shape'

const fraction = fields({ numerator: decimal, denominator: match(/^[1-9]\d*$/u), unit: oneOf('piece', 'micro') })
export const remainder: Guard = (v, p) => {
  fraction(v, p)
  record(v, p)
  nonempty(v.denominator, p + '.denominator')
  nonempty(v.numerator, p + '.numerator')
  if (BigInt(v.numerator) >= BigInt(v.denominator)) throw Error(p + '.numerator: not a remainder')
}

const stream = fields({
  lineage: subject, purpose: nonempty, triggered: fields({ unit: oneOf('draw'), value: decimal }),
})
export const cursor = fields<Cursor>({
  rules: match(/^rule:\S+$/u), completed: nullable(position),
  random: fields({
    seed: decimal, streams(v, p) {
      array(v, p)
      if (!v.length) throw Error(p + ': missing random stream')
      list(stream)(v, p)
    },
  }),
  carries: list(fields({ batch: match(/^batch:\S+$/u), remainder })),
})

const proofs = list(fields({ problem: oneOf(...PROBLEMS), event, kind: oneOf('新证', '反证') }))
const firsts = list(oneOf(...LANDMARKS))
const depth = oneOf(0, 2, 4, 7, 10)
export const fruitFacts = fields<FruitFacts>({
  proofs: optional(proofs), firsts: optional(firsts), depth: optional(depth), challenge: optional(natural),
})
export const fruitLedger = fields<FruitLedger>({ rank: natural, proofs, firsts, depth, challenge: natural })

export const fate = oneOf(...FATES)
export const evidence = list(fields({ fate, problem: nonempty }))
export const bonds = list(fields({ fate, relation: nonempty, unresolved: flag, reachable: flag }))
const ref = nonempty
export const fateState = fields<FateState>({
  actor: person, life: natural, seed: decimal, fruit: natural, evidence, bonds,
  seen: list(fate), knowledge: list(nonempty), circled: list(fate), rerolls: oneOf(0, 1, 2),
  seats: list(fields({ kind: oneOf('余韵', '天生', '宿缘'), fate, reason: nonempty }), 3),
  cursor, chosen: nullable(fate),
  uses: list(variant({
    初授双轨: { ref }, 首试毒相: { ref }, 首府水路: { ref }, 陌药辨火: { ref },
    自然相生: { ref, connected: flag }, 定向落空: { ref, search: nonempty },
    存回寻痕: { ref, season: nonempty, common: flag, forfeited: flag },
  })),
})
