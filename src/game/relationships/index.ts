// G08 · one witnessed encounter at 芦津. No clock, storage or UI.
// The identity is the original object, never its name, a drawing or the empty sheath.
import {
  draw, ms, pieces, readCommand, readProposal, readWorld, rightsOf, sequence, version,
  type Command, type EventId, type Fact, type OperationId, type PersonId, type Position, type Proposal, type WorldId,
} from '../contracts'
import { inspect, propose, provenance, type Action, type Book, type Request } from '../assets'
import { balance, dividePurse, seedPurse, shen } from './purse'

export { deposit, grant, house, oldPurse, purse, shen } from './purse'
export const sword = 'item:houchao-001'
export const qing = 'person:清玄'
export const source = '芦津领器簿·青竹剑·壹'
export type Path = 'gift' | 'carry'
export type Intent = 'loan' | 'return' | 'give' | Path | 'reclaim' | 'equip' | 'refine'
export type Settlement = Readonly<{
  choice: Path; operation: OperationId; event: EventId; subject: typeof sword
  life: 2; before: number; limit: number; carried: number; medicineHouse: number; allowance: number; stones: number
}>
// book is G04's expanded pure replay, not an independently committed world.
// The G05 adapter publishes the entire decision once, at one root revision.
export type Ledger = Readonly<{ book: Book; settlement: Settlement | null }>
export type Plan = Readonly<{ proposal: Proposal; next: Ledger }>

const home = '沈砚行囊'
const landing = '芦津渡·清玄剑鞘'
const authority = {
  catalogue: '图录·只记形制', receive: '凭首器领剑簿领取原剑',
  battle: '候潮刺过五层的鳞，第一次回锋被盾挡住。',
  loan: '沈砚当面出借', return: '清玄依约自愿归还', give: '沈砚当面赠剑清玄',
  gift: '沈砚落笔·候潮赠清玄', carry: '沈砚落笔·候潮随身', reclaim: '旧主要求强收',
  equip: '查验穿戴候潮的权限', refine: '查验炼魄候潮的权限',
} as const
const transfers = {
  loan: { kind: 'loan', to: qing, site: landing },
  return: { kind: 'return' },
  gift: { kind: 'gift', to: qing, site: landing },
  give: { kind: 'gift', to: qing, site: landing },
} as const

// Synthetic encounter offsets, not real time or a G03 world advancement.
function position(book: Book, operation: OperationId): Position {
  return {
    at: ms(BigInt(book.world.cursor.completed?.at.value ?? '0') + 1000n),
    sequence: sequence(0n), stage: 3, event: `event:g08:${operation.slice(3)}`,
  }
}

function request(book: Book, operation: OperationId, actor: PersonId,
  intent: keyof typeof authority, action: Action): Request {
  return {
    world: book.world.world, seen: book.world.version, operation, actor, position: position(book, operation),
    rules: book.world.cursor.rules, subject: sword, quantity: action.kind === 'catalogue' ? null : pieces(1n),
    authority: { kind: 'direct', basis: authority[intent] }, reason: authority[intent], action,
  }
}

// Independent supply proof, not a catalogue as authority. The H1 battle
// is a witnessed historical note about THIS sword, not a new G09 win.
export function beginGift(id: WorldId): Ledger {
  const empty: Book = {
    world: readWorld({
      schema: 1, world: id, version: version(0n), assets: [], receipts: [], cursor: {
        rules: 'rule:g08-houchao-v2', completed: null, carries: [],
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
  const battle = propose(issue.preview, request(issue.preview, 'op:fifth', shen, 'battle',
    { kind: 'catalogue', site: '锁妖塔·五层' }), { permitted: true })
  if (battle.kind !== 'proposed') throw new Error('g08:missing-battle')
  return { book: seedPurse(battle.preview, position(battle.preview, 'op:purse')), settlement: null }
}

// G08 checks the physical precondition, not an equipment or crafting system.
// In E3 the carried item is sealed for disposal, though its owner may use it.
export function swordRights({ book, settlement }: Ledger, actor: PersonId) {
  const rights = rightsOf(book.world.assets, sword, actor)
  const mayUse = rights.holder && rights.use
  const mayDispose = rights.owner && rights.holder && rights.dispose && settlement?.choice !== 'carry'
  return { equip: mayUse, refine: mayDispose, transfer: mayDispose }
}

export function describeGift(ledger: Ledger) {
  const { book, settlement } = ledger
  const self = inspect(book, sword, shen)
  const friend = rightsOf(book.world.assets, sword, qing)
  const lot = self.lot
  if (!lot || lot.asset.title.kind !== 'sole') throw new Error('g08:missing-original')
  const borrowed = lot.placement.kind === 'loan'
  const free = !settlement && self.owner && self.holder && self.dispose && lot.placement.kind === 'stock'
  return {
    subject: sword, owner: lot.asset.title.owner, holder: lot.asset.holder, site: lot.site,
    self, friend, borrowed, canLend: free, canChoose: free, canReturn: borrowed && friend.holder,
    history: provenance(book, sword), settlement, stones: balance(book, { kind: 'sole', owner: shen }),
    abilities: swordRights(ledger, shen), givenNow: !settlement && friend.owner,
  }
}

function actorFor(intent: Intent): PersonId {
  return intent === 'return' ? qing : shen
}

// Qingxuan's scripted return is his own act, never an owner recall.
function permits(ledger: Ledger, intent: Intent, actor: PersonId) {
  const { book, settlement } = ledger
  if (settlement || actor !== actorFor(intent)) return false
  const owner = rightsOf(book.world.assets, sword, shen)
  const asset = book.world.assets.find(a => a.subject === sword)
  if (!owner.owner || asset?.title.kind !== 'sole' || asset.quantity.value !== '1') return false
  if (intent === 'return') return asset.state === 'loan' && asset.holder === qing && !owner.holder
  if (intent === 'reclaim' || intent === 'equip' || intent === 'refine') return false
  return owner.holder && owner.dispose && asset.state === 'stock'
}

function commandFor(book: Book, operation: OperationId, actor: PersonId, intent: Intent): Command {
  return readCommand({
    world: book.world.world, seen: book.world.version, operation, actor,
    authority: { kind: 'direct', basis: authority[intent] },
    input: { action: 'G08/2:' + intent, subject: sword, at: position(book, operation).at, quantity: pieces(1n) },
  })
}

// G04 accepts one movement at a time. A mirror decision is one G05
// transaction: fold the G04 proposals in event order, rebinding only
// the source to the parent operation. Keep the original G04 movements
// (and no secondary balance) for independent replay on every read.
function mirror(book: Book, command: Command, intent: Path): Plan {
  const { operation } = command
  const at = position(book, operation)
  const facts: Fact[] = []
  const proposals: Proposal[] = []
  let next = book
  if (intent === 'gift') {
    const swordTransfer = propose(book, request(book, operation, shen, intent, transfers.gift), { permitted: true })
    if (swordTransfer.kind !== 'proposed') throw new Error('g08:invalid-transfer')
    proposals.push(swordTransfer.proposal)
    next = swordTransfer.preview
  } else {
    // Neutral control only. The sword does not change hands or duplicate.
    facts.push({
      ...at, source: operation, kind: 'control', actor: shen, subject: sword, knownBy: [shen],
      cause: book.world.assets.find(a => a.subject === sword)!.custody, rules: book.world.cursor.rules,
      where: '因果镜', action: '携剑', condition: '一格行囊，原剑在手',
      effect: '原剑随身，真身封护', cost: '旧财不能随身',
    })
  }
  const money = dividePurse(next, at, operation, intent === 'gift')
  proposals.push(...money.proposals)
  for (const { result } of proposals) {
    for (const fact of result.facts) facts.push({ ...fact, source: operation })
  }
  const proposal = readProposal({
    kind: 'proposal', command, result: {
      status: 'accepted', source: operation, before: command.seen,
      after: version(BigInt(command.seen.value) + 1n), facts,
      changes: proposals.flatMap(p => p.result.changes), stop: null,
    },
  })
  const settlement: Settlement = {
    choice: intent, operation, event: at.event, subject: sword, life: 2, ...money.account,
  }
  return { proposal, next: { book: money.book, settlement } }
}

export function commandForGift(ledger: Ledger, intent: Intent, operation: OperationId, actor = actorFor(intent)) {
  // Equip/refine are refusal probes only. Successful equipment or forging
  // must go to their own systems, not a fabricated G08 transaction.
  if ((intent === 'equip' || intent === 'refine') && swordRights(ledger, actor)[intent]) {
    throw new Error('g08:outside-encounter')
  }
  return commandFor(ledger.book, operation, actor, intent)
}

export function allowedIntent(ledger: Ledger, command: Command) {
  const intent = (['loan', 'return', 'give', 'gift', 'carry'] as const)
    .find(k => authority[k] === command.authority.basis)
  if (!intent || command.input.subject !== sword || command.input.quantity?.value !== '1' ||
    command.input.quantity.unit !== 'piece' || command.authority.kind !== 'direct') return null
  return permits(ledger, intent, command.actor) ? intent : null
}

export function planGift(ledger: Ledger, raw: Command): Plan | null {
  const command = readCommand(raw)
  const intent = allowedIntent(ledger, command)
  if (!intent || ledger.book.world.receipts.some(r => r.command.operation === command.operation)) return null
  const { book } = ledger
  const expected = commandFor(book, command.operation, actorFor(intent), intent)
  if (JSON.stringify(expected) !== JSON.stringify(command)) return null
  if (intent === 'gift' || intent === 'carry') return mirror(book, command, intent)
  const req = request(book, command.operation, command.actor, intent, transfers[intent])
  const result = propose(book, req, { permitted: true })
  if (result.kind !== 'proposed') return null
  // The host command names the relationship action, the proposal's effects
  // (including every timestamp and event) are exactly G04's.
  const proposal = readProposal({ ...result.proposal, command })
  return { proposal, next: { book: result.preview, settlement: null } }
}
