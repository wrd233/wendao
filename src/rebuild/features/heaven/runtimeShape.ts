// Structural checks at the G05 boundary. These checks do not award anything;
// G15 still reconstructs the signed history and checks every semantic field.
import {
  GUARDIAN_RESPONSES, THUNDER_AXES, THUNDER_ROUTES,
  type Ascension, type DuelResult, type HeavenCore, type HeavenFacts, type Inscribed,
  type LayerResult, type MappedCore, type PaidFacts, type Talents, type ThunderAid,
  type ThunderConditions, type ThunderSetup, type ThunderState, type ThunderStep, type Watch,
} from '../../../game/heaven'
import { ensure } from '../../storage'
import {
  book, decimal, fields, flag, list, match, natural, nonempty, nullable, oneOf, optional,
  person, record, subject, text, type Guard,
} from '../../runtime/domain-shape'
import { cursor, fateState, fruitFacts, fruitLedger } from '../../runtime/rebirth-shape'
import type { HeavenRecord } from './runtimeState'

const axis = oneOf(...THUNDER_AXES)
const action = oneOf('承', '引', '消')
const triple = list(natural, 3)

const setup = fields<ThunderSetup>({
  realm: nonempty, full: flag, proof: text, spirit: natural, quenches: natural,
  solved: list(axis), mastered: optional(list(axis)), thunderBody: optional(flag),
  route: optional(oneOf(...THUNDER_ROUTES)), collector: optional(nonempty),
  aids: optional(list(fields<ThunderAid>({
    id: nonempty, kind: oneOf('符', '丹', '同门', '阵器', '旧意'), hit: natural, axis,
  }))),
})

const evidence: Guard = (value, path) => {
  record(value, path)
  const route = value.route
  switch (route) {
    case '剑': return fields({ route: oneOf(route), inHand: flag, cut: flag })(value, path)
    case '丹': return fields({ route: oneOf(route), effective: flag, onTime: flag })(value, path)
    case '阵': return fields({ route: oneOf(route), linked: flag, authorized: flag, reconnected: flag })(value, path)
    case '宗': return fields({ route: oneOf(route), directed: flag, independentTechnique: flag })(value, path)
    case '商': return fields({ route: oneOf(route), connected: flag, capacity: flag, accepted: flag })(value, path)
    case '星': return fields({ route: oneOf(route), sign: axis, followed: flag })(value, path)
    case '脉': return fields({ route: oneOf(route), protected: axis, ownChoice: flag })(value, path)
    case '通才': return fields({ route: oneOf(route), ownChoice: flag })(value, path)
    default: throw Error(path + '.route: unknown route')
  }
}
const conditions = fields<ThunderConditions>({
  present: optional(flag), automatic: optional(flag), evidence: optional(evidence), forceMistake: optional(flag),
  aidAvailable: optional(flag), declineAid: optional(flag), collectorAvailable: optional(flag),
})
const step = fields<ThunderStep>({
  hit: natural, action, conditions, paid: natural, hp: triple, remaining: natural,
  aid: nullable(nonempty), personal: flag, stored: natural, axis: nullable(axis), cost: natural,
  damage: triple, spare: natural,
})
const trial = fields<ThunderState>({
  setup, status: oneOf('active', 'paused', 'failed', 'withdrawn', 'ready'), hp: triple,
  remaining: natural, unit: natural, spent: natural, locked: natural, steps: list(step),
  mistakes: list(step), captured: natural, hint: text, blocked: nullable(fields({ action, conditions })),
})

const rate = match(/^(0|[1-9]\d*)(?:\.\d+)?$/u)
const item = match(/^item:\S+$/u)
const eligibility = { subject: item, installed: flag, promised: flag, willing: flag, washing: flag }
const rates = { qi: rate, spirit: rate, forge: rate }
const mapped = nullable(fields<MappedCore>({ originalGeneration: natural, generation: oneOf(1), ...rates }))
const heritage = oneOf('空行', '空核', '铭器')
const facts = { domains: list(nonempty), coreGeneration: natural, laws: list(nonempty) }
const archive = fields<Ascension['archive'][number]>({
  kind: oneOf('登临', '回凡'), actor: person, next: person, epoch: natural, life: natural, subject: nullable(item),
  heritage, mapped, gain: natural, carried: list(subject), retained: list(subject),
  before: decimal, after: decimal, floor: natural, rank: natural, frontier: natural, carriedStones: natural,
  dustSpent: natural, dustScattered: natural,
})
const combat = { hp: natural, enemyHp: natural, tick: natural, won: flag }
const ascension = fields<Ascension>({
  actor: person, book, plane: oneOf('凡间', '上界'), realm: oneOf('r10.2', 'r11', 'r0'),
  qi: natural, spirit: natural, stones: natural, epoch: natural, life: natural, rebirths: natural,
  frontier: natural, familiar: nullable(fields({ r: natural, s: natural })), pending: list(nonempty), read: flag,
  core: fields<HeavenCore>({ ...eligibility, empty: flag, generation: natural, ...rates }),
  relic: fields<Inscribed>({ ...eligibility, grade: nonempty, inscription: text }),
  heritage: nullable(heritage), mapped, facts: fields<HeavenFacts>(facts),
  paid: fields<PaidFacts>({ ...facts, ascended: flag }), source: natural, dust: natural, dao: natural,
  archive: list(archive), fruit: natural, fruitPaid: fruitLedger, claims: fruitFacts, fate: nullable(fateState),
  talents: fields<Talents>({ 返照: natural, 四象: natural, 种庭: natural, 仙藏: natural, 推演: natural, 道体: natural }),
  rank: natural, floor: natural, peak: natural, materials: natural, combatAttack: natural,
  guardianSource: natural, abyssSource: natural,
  lastLayer: nullable(fields<LayerResult>({
    ...combat, n: natural, phase: oneOf('常', '林', '火', '潭', '沼', '冢'),
    affected: natural, glances: natural, breaks: natural, interrupts: natural,
  })),
  lastDuel: nullable(fields<DuelResult>({ ...combat, name: nonempty, response: oneOf(...GUARDIAN_RESPONSES) })),
  endless: flag, inscriptions: flag, watch: fields<Watch>({ throughMs: natural, deepMs: natural, daoMicros: natural, cursor }),
})
const checkRecord = fields<HeavenRecord>({
  format: oneOf('G15/1'), trial: nullable(trial), setup, ascension, restMs: natural,
})

export function assertHeavenRecord(value: unknown): asserts value is HeavenRecord {
  record(value, 'g15:domain')
  ensure(value.format === 'G15/1', 'g15:format:domain.format')
  checkRecord(value, 'g15:domain')
}
