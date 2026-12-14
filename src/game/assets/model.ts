import type {
  Amount, Asset, BatchId, Command, EventId, OperationId, PersonId, Position, Proposal,
  Receipt, RuleVersion, Subject, Title, WorldRecord,
} from '../contracts'

export type Material = Readonly<{ name: string; nature: string; unit: Amount['unit'] }>
export type Portion = Readonly<{ material: Material; quantity: Amount }>
export type Recipe = Readonly<{ id: string; input: Portion; output: Portion }>
export type Target = Readonly<{ subject: BatchId; position: Position }>
export type Use = 'feed' | 'ship' | 'consume'
export type Supply = Portion & Readonly<{ id: string; subject: Subject; title: Title; site: string }>

// A verdict belongs to the caller's independent check, not to client-controlled command content.
export type Verdict = Readonly<{
  permitted: boolean
  source?: Supply
  coSigners?: readonly PersonId[]
  principal?: PersonId
}>

type QuantityTarget = { split?: Target }
type Dedicated = { demand: string; lock?: OperationId }
export type Action = Readonly<
  | { kind: 'catalogue'; site: string }
  | { kind: 'receive'; source: string; material: Material; title: Title; site: string }
  | ({ kind: 'loan' | 'gift' | 'pay'; to: PersonId; site: string } & QuantityTarget)
  | { kind: 'return' }
  | { kind: 'reserve'; demand: string; use: Use }
  | { kind: 'release'; lock: OperationId }
  | ({ kind: 'feed'; recipe: Recipe; site: string } & Dedicated & QuantityTarget)
  | { kind: 'finish'; product: Target; site: string }
  | ({ kind: 'ship'; carrier: PersonId; route: string; to: PersonId; destination: string; terms: string }
      & Dedicated & QuantityTarget)
  | { kind: 'recall' | 'arrive' | 'back' }
  | ({ kind: 'consume' } & Dedicated)
  | { kind: 'destroy' }
  | { kind: 'consign'; floor: Amount }
  | { kind: 'withdraw'; consent?: OperationId }
>

export type Request = Omit<Command, 'input'> & Readonly<{
  position: Position
  rules: RuleVersion
  subject: Subject
  quantity: Amount | null
  action: Action
  reason: string
}>

export type Lock = Readonly<{ operation: OperationId; demand: string; use: Use }>
type Home = { home: string; custodian: PersonId }
export type Placement = Readonly<
  | { kind: 'stock' }
  | ({ kind: 'loan' } & Home)
  | { kind: 'in-process'; recipe: Recipe; demand: string }
  | ({ kind: 'in-transit'; to: PersonId; destination: string; terms: string; returning: boolean; demand: string }
      & Home)
>

// G02 represents the asset itself. Keep the extra provenance, physical site and terms here.
export type Lot = Readonly<{
  asset: Asset
  root: Subject
  material: Material
  site: string
  placement: Placement
  locks: readonly Lock[]
}>
export type Leg = Readonly<{
  event: EventId
  subject: Subject
  before: Lot | null
  after: Lot | null
  quantity: Amount
}>
// Import-only binding. A legacy action label identifies the exact old command, never its meaning.
export type LegacyBinding = Readonly<{ commandAction: string; settledLoan?: PersonId }>
export type Movement = Readonly<{
  request: Request
  verdict: Verdict
  legs: readonly Leg[]
  legacy?: LegacyBinding
}>
export type Book = Readonly<{ world: WorldRecord; history: readonly Movement[] }>

export type Decision =
  | { readonly kind: 'proposed'; readonly proposal: Proposal; readonly movement: Movement; readonly preview: Book }
  | { readonly kind: 'rejected'; readonly reason: string; readonly proposal?: Proposal
      readonly facts: readonly []; readonly changes: readonly [] }
  | { readonly kind: 'replay'; readonly prior: Receipt; readonly facts: readonly []; readonly changes: readonly [] }

export type Problem = Readonly<{
  ok: false
  code: 'invalid' | 'insufficient-evidence' | 'conflict' | 'imbalance'
  field: string
  subject?: Subject
  operation?: OperationId
  event?: EventId
  lastTransfer?: EventId
  expected?: unknown
  actual?: unknown
}>
