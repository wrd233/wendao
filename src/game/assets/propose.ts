import {
  classify, readProposal, readReceipt, readWorld, type Command, type Proposal, type WorldRecord,
} from '../contracts'
import { commandFor, envelope, lastPosition } from './envelope'
import { verified } from './history'
import type { Book, Decision, Request, Verdict } from './model'
import { record, transition } from './transition'
import { canonical, explain, requireThat } from './values'

function deny(reason: string, proposal?: Proposal): Decision {
  return { kind: 'rejected', reason, facts: [], changes: [], ...(proposal && { proposal }) }
}

function rejection(world: WorldRecord, command: Command, reason: string) {
  return deny(reason, readProposal({ kind: 'proposal', command, result: {
    status: 'rejected', source: command.operation, before: world.version, after: world.version,
    reason, facts: [], changes: [],
  } }))
}

// No writes, queue or clock. preview is the hypothetical result *if* G05 accepts this exact proposal.
export function propose(book: Book, input: Request, proof: Verdict): Decision {
  let command: Command | undefined
  try {
    const request: Request = JSON.parse(canonical(input))
    command = commandFor(request)
    const world = readWorld(book.world)
    const decision = classify(world, command, proof.permitted)
    if (decision.kind === 'replay') return { ...decision, facts: [] }
    if (decision.kind === 'rejected') {
      return decision.reason === 'wrong-world' || decision.reason === 'conflict'
        ? deny(decision.reason) : rejection(world, command, decision.reason)
    }
    const index = verified(book)
    requireThat(request.rules === world.cursor.rules, 'wrong-rules')
    const verdict: Verdict = JSON.parse(canonical(proof))
    const movement = transition(index, request, verdict)
    const proposal = envelope(index, movement)
    const receipt = readReceipt({ ...proposal, kind: 'receipt' })
    record(index, movement)
    const next = readWorld({ ...world, version: proposal.result.after,
      cursor: { ...world.cursor, completed: lastPosition(request) },
      receipts: [...world.receipts, receipt],
      assets: Array.from(index.lots.values(), lot => lot.asset),
    })
    return { kind: 'proposed', proposal, movement, preview: { world: next, history: [...book.history, movement] } }
  } catch (error) {
    const reason = explain(error)
    if (command) {
      try {
        const world = readWorld(book.world)
        if (world.world === command.world && !world.receipts.some(r => r.command.operation === command!.operation)) {
          return rejection(world, command, reason)
        }
      } catch { /* No reliable version for a rejected proposal. */ }
    }
    return deny(reason)
  }
}
