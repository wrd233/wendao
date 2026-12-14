import {
  readCommand, readProposal, version, type Change, type Command, type Fact, type Position, type Proposal,
} from '../contracts'
import type { Leg, Lot, Movement, Request } from './model'
import { control, type Index } from './transition'
import { amount, canonical, same } from './values'

export function commandFor(req: Request): Command {
  const { world, operation, seen, actor, authority, subject, quantity, action, reason, rules, position } = req
  const identity = 'G04/1:' + canonical({ action, reason, rules, position })
  return readCommand({
    world, operation, seen, actor, authority,
    input: { action: identity, subject, at: position.at, quantity },
  })
}

function sole(lot: Lot | null) {
  return lot?.asset.title.kind === 'sole' ? lot.asset.title.owner : null
}

function changesOf({ before, after, quantity, event, subject }: Leg): Change[] {
  const ref = { event, subject }
  const changes: Change[] = []
  if (sole(before) !== sole(after)) {
    changes.push({ ...ref, field: 'owner', before: sole(before), after: sole(after) })
  }
  const from = before?.asset.holder ?? null
  const to = after?.asset.holder ?? null
  if (from !== to) changes.push({ ...ref, field: 'holder', before: from, after: to })
  const zero = amount(quantity.unit, 0n)
  const old = before?.asset.quantity ?? zero
  const current = after?.asset.quantity ?? zero
  if (!same(old, current)) changes.push({ ...ref, field: 'quantity', before: old, after: current })
  return changes
}

export function lastPosition(req: Request): Position {
  const action = req.action
  if (action.kind === 'finish') return action.product.position
  if ('split' in action && action.split) return action.split.position
  return req.position
}

export function envelope(index: Index, movement: Movement): Proposal {
  const { request, legs } = movement
  const { action, operation, actor, position, reason, seen, rules, subject } = request
  const base = { source: operation, actor, rules, action: action.kind, knownBy: [actor], condition: reason }
  const changes = legs.flatMap(changesOf)
  const facts: Fact[] = legs.map(({ before, after, subject: id, quantity }, i) => ({
    ...base, ...(i === 0 ? position : lastPosition(request)),
    kind: 'asset', subject: id, where: (after ?? before)!.site,
    cause: i === 0 ? before?.asset.custody ?? null : position.event,
    effect: (before?.site ?? legs[0].before?.site ?? '来源') + ' → ' + (after?.site ?? '注销') +
      '（' + quantity.value + ' ' + quantity.unit + '）',
    cost: before && ['consume', 'destroy', 'finish'].includes(action.kind)
      ? '耗损 ' + quantity.value + ' ' + quantity.unit : '无实际耗损',
  }))
  if (action.kind === 'catalogue') {
    facts.push({ ...base, ...position, kind: 'knowledge', cause: null, subject, where: action.site,
      effect: '记录见闻，不增加实物', cost: '无' })
  }
  if (action.kind === 'consign' || action.kind === 'withdraw') {
    const { prior, site, cause } = control(index, request, movement.verdict)
    const enabled = !!prior
    const after = action.kind === 'consign'
    if (enabled !== after) changes.push({ subject, event: position.event, field: 'enabled', before: enabled, after })
    facts.push({ ...base, ...position, kind: 'control', cause, subject, where: site,
      effect: after ? '允许托卖' : '撤回托卖', cost: '不占库存' })
  }
  return readProposal({
    kind: 'proposal', command: commandFor(request),
    result: { status: 'accepted', source: operation, before: seen, after: version(BigInt(seen.value) + 1n),
      facts, changes, stop: null },
  })
}
