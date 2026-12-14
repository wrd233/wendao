// G08 · one specific, witnessed encounter at 芦津. No clock, storage or UI.
// The identity is the original object, never its name, a drawing or the empty sheath.
import {
  draw, ms, pieces, readCommand, readProposal, readReceipt, readWorld, rightsOf, sequence, version,
  type Command, type EventId, type OperationId, type PersonId, type Position, type Proposal, type WorldId,
} from '../contracts'
import { inspect, propose, provenance, type Action, type Book, type Request } from '../assets'

export const sword = 'item:houchao-001'
export const shen = 'person:沈砚'
export const qing = 'person:清玄'
export const source = '芦津领器簿·青竹剑·壹'
export const oldPurse = 900
export type Path = 'gift' | 'carry'
export type Intent = 'loan' | 'return' | Path | 'reclaim'
export type Settlement = Readonly<{
  choice: Path; operation: OperationId; event: EventId; subject: typeof sword
  life: 2; before: number; carried: number; medicineHouse: number; allowance: number; stones: number
}>
export type Ledger = Readonly<{ book: Book; settlement: Settlement | null }>
export type Plan = Readonly<{ proposal: Proposal; next: Ledger }>

const home = '沈砚行囊'
const landing = '芦津渡·清玄剑鞘'
const authority = {
  catalogue: '图录·只记形制', receive: '凭首器领剑簿领取原剑',
  loan: '沈砚当面出借', return: '清玄依约自愿归还',
  gift: '沈砚落笔·候潮赠清玄', carry: '沈砚落笔·候潮随身', reclaim: '旧主要求强收',
} as const
const transfers = {
  loan: { kind: 'loan', to: qing, site: landing },
  return: { kind: 'return' },
  gift: { kind: 'gift', to: qing, site: landing },
  reclaim: { kind: 'return' },
} as const

function position(book: Book, operation: OperationId): Position {
  return {
    at: ms(BigInt(book.world.version.value) + 1n), sequence: sequence(0n), stage: 3,
    event: `event:g08:${operation.slice(3)}`,
  }
}

function request(book: Book, operation: OperationId, actor: PersonId,
  intent: keyof typeof authority, action: Action): Request {
  return {
    world: book.world.world, seen: book.world.version, operation, actor, position: position(book, operation),
    rules: book.world.cursor.rules, subject: sword, quantity: intent === 'catalogue' ? null : pieces(1n),
    authority: { kind: 'direct', basis: authority[intent] }, reason: authority[intent], action,
  }
}

// Separate G04 knowledge and physical receipt. The latter requires the independent
// supply proof, not a catalogue entry supplied as authority by the caller.
export function beginGift(id: WorldId): Ledger {
  const empty: Book = {
    world: readWorld({
      schema: 1, world: id, version: version(0n), assets: [], receipts: [], cursor: {
        rules: 'rule:g08-houchao-v1', completed: null, carries: [],
        random: { seed: '8', streams: [{ lineage: sword, purpose: '原剑不掷骰', triggered: draw(0n) }] },
      },
    }), history: [],
  }
  const seen = propose(empty, request(empty, 'op:register', shen, 'catalogue',
    { kind: 'catalogue', site: '长生录·物篇' }), { permitted: true })
  if (seen.kind !== 'proposed') throw new Error('g08:missing-catalogue')
  const material = { name: '候潮', nature: '首领青竹剑·原作', unit: 'piece' } as const
  const title = { kind: 'sole', owner: shen } as const
  const issue = propose(seen.preview, request(seen.preview, 'op:issue', shen, 'receive',
    { kind: 'receive', site: home, material, title, source }), {
    permitted: true, source: { subject: sword, quantity: pieces(1n), id: source, site: home, material, title },
  })
  if (issue.kind !== 'proposed') throw new Error('g08:missing-sword')
  return { book: issue.preview, settlement: null }
}

export function describeGift({ book, settlement }: Ledger) {
  const self = inspect(book, sword, shen)
  const friend = rightsOf(book.world.assets, sword, qing)
  const lot = self.lot
  if (!lot || lot.asset.title.kind !== 'sole') throw new Error('g08:missing-original')
  const borrowed = lot.placement.kind === 'loan'
  const free = !settlement && self.owner && self.holder && self.dispose && lot.placement.kind === 'stock'
  return {
    subject: sword, owner: lot.asset.title.owner, holder: lot.asset.holder, site: lot.site,
    self, friend, borrowed, canLend: free, canChoose: free, canReturn: borrowed && friend.holder,
    history: provenance(book, sword), settlement, stones: settlement?.stones ?? oldPurse,
  }
}

function actorFor(intent: Intent): PersonId {
  return intent === 'return' ? qing : shen
}

// Only a returned, unencumbered sword can compete for the single slot. This
// encounter starts with the shipwright present and willing; it confers no
// authority to act for him except his scripted return of an actual loan.
function permits({ book, settlement }: Ledger, intent: Intent, actor: PersonId) {
  if (settlement || intent === 'reclaim' || actor !== actorFor(intent)) return false
  const owner = rightsOf(book.world.assets, sword, shen)
  const asset = book.world.assets.find(a => a.subject === sword)
  if (!owner.owner || asset?.title.kind !== 'sole' || asset.quantity.value !== '1') return false
  if (intent === 'return') return asset.holder === qing && !owner.holder
  return owner.holder && owner.dispose && asset.state === 'stock'
}

function settlementFor(choice: Path, operation: OperationId, event: EventId): Settlement {
  // E2: 300 is the chosen load, not a sale price or the carrying cap.
  const carried = choice === 'gift' ? 300 : 0
  const allowance = 75
  const limit = Math.floor(4800 * oldPurse / (7200 + oldPurse))
  if (carried > limit) throw new Error('g08:over-capacity')
  return {
    choice, operation, event, subject: sword, life: 2, before: oldPurse,
    carried, medicineHouse: oldPurse - carried, allowance, stones: carried + allowance,
  }
}

function carryCommand(book: Book, operation: OperationId, actor: PersonId): Command {
  return readCommand({
    world: book.world.world, seen: book.world.version, operation, actor,
    authority: { kind: 'direct', basis: authority.carry },
    input: { action: 'G08/1:carry', subject: sword, at: position(book, operation).at, quantity: pieces(1n) },
  })
}

// The same person retains the original sword, so G04 must NOT receive a second
// item or a fictitious transfer. Bind the neutral life decision to its last custody.
function carry(book: Book, command: Command): Plan {
  const at = position(book, command.operation)
  const settlement = settlementFor('carry', command.operation, at.event)
  const proposal = readProposal({
    kind: 'proposal', command, result: {
      status: 'accepted', source: command.operation, before: command.seen,
      after: version(BigInt(command.seen.value) + 1n), changes: [], stop: null, facts: [{
        ...at, source: command.operation, kind: 'control', actor: shen, subject: sword, knownBy: [shen],
        cause: book.world.assets.find(a => a.subject === sword)!.custody, rules: book.world.cursor.rules,
        where: '因果镜', action: '携剑', condition: '一格行囊，原剑在手',
        effect: '原剑随身，新身得起行钱 75 石', cost: '旧财 900 石归药庐',
      }],
    },
  })
  const receipt = readReceipt({ ...proposal, kind: 'receipt' })
  const world = readWorld({
    ...book.world, version: receipt.result.after, receipts: [...book.world.receipts, receipt],
    cursor: { ...book.world.cursor, completed: at },
  })
  return { proposal, next: { book: { world, history: book.history }, settlement } }
}

// Rebuild G04's exact public command rather than interpreting the serialized
// action field. A denied attempt still has a command so G05 can record refusal.
function candidate(ledger: Ledger, intent: Intent, operation: OperationId,
  actor: PersonId): { command: Command; plan: Plan | null } {
  const { book } = ledger
  const permitted = permits(ledger, intent, actor)
  if (intent === 'carry') {
    const command = carryCommand(book, operation, actor)
    return { command, plan: permitted ? carry(book, command) : null }
  }
  const req = request(book, operation, actor, intent, transfers[intent])
  const result = propose(book, req, { permitted })
  if (result.kind === 'replay') return { command: result.prior.command, plan: null }
  if (!result.proposal) throw new Error(result.kind === 'rejected' ? result.reason : 'g08:missing-proposal')
  const { command } = result.proposal
  if (result.kind === 'rejected' || !permitted) return { command, plan: null }
  const settlement = intent === 'gift' ? settlementFor(intent, operation, req.position.event) : null
  return { command, plan: { proposal: result.proposal, next: { book: result.preview, settlement } } }
}

export function commandForGift(ledger: Ledger, intent: Intent, operation: OperationId, actor = actorFor(intent)) {
  return candidate(ledger, intent, operation, actor).command
}

export function allowedIntent(ledger: Ledger, command: Command) {
  const intent = (['loan', 'return', 'gift', 'carry'] as const)
    .find(k => authority[k] === command.authority.basis)
  if (!intent || command.input.subject !== sword || command.input.quantity?.value !== '1' ||
    command.input.quantity.unit !== 'piece' || command.authority.kind !== 'direct') return null
  return permits(ledger, intent, command.actor) ? intent : null
}

export function planGift(ledger: Ledger, raw: Command): Plan | null {
  const command = readCommand(raw)
  const intent = allowedIntent(ledger, command)
  if (!intent) return null
  const expected = candidate(ledger, intent, command.operation, actorFor(intent))
  return JSON.stringify(expected.command) === JSON.stringify(command) ? expected.plan : null
}
