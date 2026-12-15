import { ASPECTS, MERIDIANS, REALMS, type GateBook, type Growth, type Thunder } from '../../../game/cultivation'
import type { Rebirth, Road } from '../../../game/rebirth'
import type { Attention, Cap } from '../../../game/time'
import {
  amount, book, decimal, event, fields, flag, list, match, millis, natural, nonempty, nullable, oneOf,
  operation, optional, person, record, subject, variant, type Guard,
} from '../../runtime/domain-shape'
import { bonds, evidence, fate, fateState, fruitFacts, fruitLedger, remainder } from '../../runtime/rebirth-shape'
import type { Journey } from './journey'

const cap = fields<Cap>({
  realm: oneOf(...REALMS.map(row => row.realm)), naSuiLevels: optional(decimal), traveler: optional(flag),
  stele: optional(flag), wheel: optional(flag), legacy: optional(millis),
})
const attention = fields<Attention>({
  settledAt: millis, lastActive: millis, cap, limit: millis, effective: millis,
  quarterRemainder: oneOf('0', '1', '2', '3'), overtimeRemainder: millis,
  overtime: list(fields({ from: millis, to: millis, lastActive: millis, cap, rate: oneOf(0, 1, 2), carryIn: millis })),
})

const pattern = oneOf('气', '剑', '识')
const route = nullable(oneOf('聚气', '运剑', '凝神'))
const level = oneOf(0, 4, 8, 12)
const rank = oneOf(...REALMS.map((_, i) => i))
const segment = oneOf(0, 1, 2)
const stage = fields({ r: rank, s: segment })
const residues = list(decimal, REALMS.length)
const growth = fields<Growth>({
  r: rank, s: segment, elapsedMs: natural, epochMs: decimal, attention, actor: person, book, fate: nullable(fate),
  qi: natural, qiCarry: remainder, mind: natural, mindCarry: remainder, lockedQi: natural, guard: natural,
  insight: natural, foundation: natural, foundationCarry: remainder, outlet: oneOf('凝露', '淬体'),
  dewResidue: residues, bodyResidue: residues, natural: residues, voluntary: natural,
  origin: fields<Growth['origin']>({
    debt: natural, work: natural, bornAt: natural, startingAge: natural, extension: natural, yearsSpent: natural,
    careRemaining: natural, wounds: list(fields({ channel: nonempty, remaining: natural, medicated: flag })),
    events: list(event),
  }),
  supply: fields<Growth['supply']>({
    environment: level, practice: level, guidance: natural, medicine: natural, fuel: oneOf('静修', '普通', '精炼'),
    partial: flag, borrowed: natural, mindBonus: natural, capacityBonus: natural, meridianRank: natural,
  }),
  batch: nullable(fields({ points: natural, endsAt: natural, burnt: natural,
    locks: list(fields({ subject, operation, demand: nonempty, count: natural })) })),
  fragments: natural, opened: list(oneOf(...Object.keys(MERIDIANS))), circuitPlan: oneOf('气', '剑', '识', '均引', '亲引'),
  firstPath: nullable(pattern), route, cycle: nullable(oneOf('剑脉', '聚灵', '霸体', '雷神')), depth: natural, pattern,
})

const aspect = oneOf(...Object.keys(ASPECTS))
const target = oneOf(2, 4, 5, 6, 8, 9, 10)
const thunder = fields<Thunder>({
  target, success: flag, total: natural, remaining: natural, shortfall: natural, unitCost: natural,
  mindLocked: natural, mindSpent: natural, mindReleased: natural,
  hits: list(fields({ hit: natural, atMs: natural, power: natural, before: natural,
    guard: nullable(nonempty), mindSpent: natural, blocked: natural, remaining: natural })),
})
const witness = { actor: person, event, mode: oneOf('实事', '试影', '预演') }
const moment = { beforeMs: natural, afterMs: natural }
const flow = { from: nonempty, to: nonempty }
const samples = list(fields({ subject: nonempty, left: natural, right: natural }), 2)
const gates = fields<GateBook>({
  actor: nullable(person), passed: list(target), mirrored: list(target), aspect: nullable(aspect), learned: list(aspect),
  proofs: list(variant({
    合流: { ...witness, before: list(natural, 3), after: list(natural, 3) },
    分念: { ...witness, give: list(list(natural, 2), 3) },
    入世: { ...witness, site: nonempty, divert: natural, cycles: natural, regrowth: flag },
    立界: { ...witness, boundary: nonempty, inside: natural, outside: natural, afterClose: natural },
    初境: { ...witness, boundary: nonempty, law: nonempty, samples },
    入法: { ...witness, boundary: nonempty, law: nonempty, left: natural, right: natural, loss: natural, need: natural },
  })),
  evidence: list(variant({
    回锋: { ...witness, ...moment, secondHits: natural },
    传导: { ...witness, ...flow, power: natural },
    相生: { ...witness, ...flow, flow: natural, checked: oneOf('断开', '改向') },
    留株: { ...witness, kept: subject, harvested: subject, yield: natural },
    连护: { ...witness, prepared: subject, phases: natural },
    交接: { ...witness, ...moment, peer: person, reply: event },
    异用: { ...witness, subject, normal: nonempty, applied: nonempty, output: natural },
    挽回: { ...witness, batch: subject, atRisk: natural, saved: natural },
    辨迹: { ...witness, signs: list(nonempty, 2), guess: nonempty, result: nonempty, atMs: natural, observedMs: natural },
    护断: { ...witness, by: oneOf('自守', '朴素外物'), threat: natural, endured: natural },
  })),
  history: list(fields<GateBook['history'][number]>({
    target, atMs: natural, mindThreshold: natural, mindAtEntry: natural, reservedAtEntry: natural, proof: nullable(event),
    mirror: nullable(fields({ choice: oneOf('即用', '后留', '中留', '符护', '分用', '偏用'), success: flag,
      detail: nonempty, supply: list(natural), need: list(natural), received: list(natural),
      deficit: list(natural), remainder: natural, talismans: natural })),
    aspect: nullable(aspect), thunder: nullable(thunder), outcome: oneOf('镜失', '镜成', '退雷', '落境'),
  })),
})

const road = fields<Road>({
  target: stage, k: natural, known: list(target), aspect, route, needsFate: nullable(fate),
  emptyBoundary: flag, useLaw: flag, elapsedMs: natural, recoveredAtMs: nullable(natural),
  status: oneOf('await-fate', 'running', 'blocked', 'recovered'), reason: nullable(nonempty),
  investedQi: natural, qiCarry: remainder, protectedMind: natural, mindCarry: remainder,
  steps: list(fields({ from: stage, to: stage, kind: oneOf('六穴', '小重', '过关'),
    elapsedMs: natural, qi: natural, mind: natural, protectedMind: natural, protectedCarry: remainder })),
})
const self = fields<Rebirth>({
  growth, gates, origin: person, life: natural, seed: decimal, fruit: natural, paid: fruitLedger,
  fate: nullable(fateState), road: nullable(road), peak: stage, known: list(target), irreversible: flag,
  seal: nullable(fields({ subject: match(/^item:\S+$/u), lock: operation, atRank: rank })),
  current: fields<Rebirth['current']>({
    person: optional(oneOf('凡身', '真仙')), busy: optional(list(oneOf('雷劫', '大祭', '战局'))),
    unresolvedPromises: optional(list(nonempty)), notes: optional(list(nonempty)),
    claims: optional(fruitFacts), evidence: optional(evidence), bonds: optional(bonds),
  }),
  archive: list(fields<Rebirth['archive'][number]>({
    life: natural, actor: person, next: person, peak: stage, target: stage, signature: nonempty, atMs: natural,
    gain: natural, fruitAfter: natural, before: decimal, after: decimal, irreversible: oneOf(true),
    closing: list(nonempty), learned: list(aspect),
    estate: fields({
      next: person, steward: person, privateStones: decimal, maxStones: natural,
      moves: list(fields({ subject, name: nonempty, quantity: amount, to: person, stone: flag })),
      retained: list(subject), blocked: list(nonempty),
    }),
  })),
})

type Publication = { format: 'G11/1'; journey: Journey }
const check: Guard = fields<Publication>({
  format: oneOf('G11/1'), journey: fields<Journey>({ self, note: nonempty, miss: flag }),
})

export function assertJourney(v: unknown): asserts v is Publication {
  record(v, 'g11:domain')
  if (v.format !== 'G11/1') throw Error('g11:unknown-format:domain.format')
  check(v, 'g11:domain')
}
