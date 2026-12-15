import { CODEX_MAP, getActiveSynergies } from '../../data/codex'
import { readWorld, rightsOf, type PersonId, type Subject, type WorldRecord } from '../contracts'

export interface Exhibit {
  readonly subject: string
  readonly codexId: string
  readonly usable: boolean
  readonly use: 'idle' | 'equipped' | 'furnace'
}

// Q1: a catalogue is evidence for reading, never a grant of ownership.
// The caller supplies the codex mapping from the actual items in its book.
export function exhibitShelf(seen: readonly string[], realm: number, items: readonly Exhibit[]) {
  if (items.length > 6 || !Number.isSafeInteger(realm) || realm < 0) throw new Error('展架限六格，请核对境界')
  const slots: (string | null)[] = Array(6).fill(null)
  const physical = new Set<string>()
  for (const [i, item] of items.entries()) {
    if (!item.usable || item.use !== 'idle' || !item.subject || physical.has(item.subject) ||
      !Object.hasOwn(CODEX_MAP, item.codexId) || !seen.includes(item.codexId)) {
      throw new Error('实物不明、重号、不可用或另有用途')
    }
    physical.add(item.subject)
    slots[i] = item.subject
  }
  const read = getActiveSynergies(seen, realm).map(s => s.id)
  const active = getActiveSynergies(items.map(i => i.codexId), realm).map(s => ({
    id: s.id,
    modifiers: (s.modifiers ?? []).map(modifier => ({
      stat: modifier.stat, bucket: modifier.bucket,
      // Multipliers scale the increment above unity, not the whole multiplier.
      value: modifier.bucket === 'more' ? 1 + (modifier.value - 1) / 4 : modifier.value / 4,
    })),
  }))
  return { slots, read, active }
}

export function exhibitFromRecord(raw: WorldRecord, actor: PersonId, seen: readonly string[], realm: number,
  pieces: readonly { subject: Subject; codexId: string; use: Exhibit['use'] }[]) {
  const { assets } = readWorld(raw)
  return exhibitShelf(seen, realm, pieces.map(piece => {
    const rights = rightsOf(assets, piece.subject, actor)
    return { ...piece, usable: rights.holder && rights.use }
  }))
}

export type EditionLicense = { kind: 'private' | 'public' } | { kind: 'personal' | 'copy'; person: string }

export interface Edition {
  readonly id: string
  readonly by: string
  readonly original: string
  readonly title: string
  readonly license: EditionLicense
  readonly learned: readonly string[]
  readonly retainsSecret: boolean
  readonly parent?: string
  readonly restriction?: EditionLicense
  readonly evidence?: EditionEvidence
}

export interface EditionEvidence {
  readonly id: string
  readonly by: string
  readonly change: string
  readonly principle: string
  readonly material: readonly string[]
  readonly trial: string
  readonly applicable: string
  readonly counterexample: string
  readonly withoutSecret: boolean
  readonly independentTrial?: string
}

export function learnEdition(book: Edition, student: string): Edition {
  if (book.learned.includes(student)) return book
  const license = book.license
  if (!student.trim() || (license.kind !== 'public' && !('person' in license && license.person === student))) {
    throw new Error('无本次授法许可')
  }
  return { ...book, learned: [...book.learned, student] }
}

export function authorizeCopy(book: Edition, actor: string, license: EditionLicense): Edition {
  if (!actor || actor !== book.by) throw new Error('不能改别人的授权或署名')
  if ('person' in license && !license.person.trim()) throw new Error('授权须指明对象')
  if (book.restriction && license.kind !== 'private') {
    const old = book.restriction
    if (old.kind !== 'public' && (old.kind !== 'copy' || old.person !== actor || license.kind !== 'personal')) {
      throw new Error('秘授段未获转抄或公开许可')
    }
  }
  return { ...book, license: { ...license } }
}

export function examineEdition(parent: Edition, proof: EditionEvidence): Edition {
  const fields = [proof.id, proof.by, proof.change, proof.principle, proof.applicable, proof.counterexample]
  if (!parent.learned.includes(proof.by) || proof.id === parent.id || !proof.material.length ||
    fields.some(v => !v.trim()) || proof.material.some(v => !v.trim()) || !/^event:\S+$/.test(proof.trial)) {
    throw new Error('须亲历试作并保留原理、实料、改处和反例')
  }
  const independent = proof.withoutSecret && !!proof.independentTrial &&
    /^event:\S+$/.test(proof.independentTrial) && proof.independentTrial !== proof.trial
  if (proof.withoutSecret && !independent) throw new Error('另证撤去秘授段仍能独立复演')
  const retainsSecret = parent.retainsSecret && !independent
  return {
    id: proof.id, by: proof.by, original: parent.original, title: parent.title, parent: parent.id,
    learned: [proof.by], license: { kind: 'private' }, retainsSecret,
    ...(retainsSecret ? { restriction: { ...(parent.restriction ?? parent.license) } } : {}),
    evidence: { ...proof, material: [...proof.material] },
  }
}

export function passArtifact(item: { kind: 'key' | 'ticket' | 'named' | 'original'; owner: string; transferred: boolean },
  actor: string, to: string) {
  if (!actor || item.owner !== actor || !to.trim() || to === actor || item.kind === 'named' ||
    (item.kind === 'ticket' && item.transferred)) throw new Error('此件不可转交')
  return { ...item, owner: to, transferred: true }
}

// Q4 local boundary only. Never sends a request, executes a string, or writes
// an event. The host must repeat its authority/condition checks at commit.
export interface DraftProposal {
  readonly kind: 'choice' | 'remote'
  readonly body: string
  readonly outcome: string
  readonly options: readonly string[]
  readonly evidence: readonly string[]
}

export function assessDrafts(candidates: unknown, eligible: (draft: DraftProposal) => boolean) {
  const fallback = { fallback: true, proposals: [] as DraftProposal[] }
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 3) return fallback
  const proposals: DraftProposal[] = []
  const endings = new Set<string>()
  for (const draft of candidates) {
    if (!draft || typeof draft !== 'object' || Object.keys(draft).sort().join() !== 'body,evidence,kind,options,outcome' ||
      !['choice', 'remote'].includes(draft.kind) || !Array.isArray(draft.options) || !Array.isArray(draft.evidence) ||
      !draft.evidence.length || draft.evidence.some((ref: unknown) => typeof ref !== 'string' || !/^event:\S+$/.test(ref)) ||
      (draft.kind === 'choice' ? ![2, 3].includes(draft.options.length) : draft.options.length !== 0) ||
      new Set(draft.options).size !== draft.options.length) return fallback
    const words = [draft.body, draft.outcome, ...draft.options]
    if (words.some(v => typeof v !== 'string' || !v.trim()) || Array.from(words.join('')).length > 600 ||
      endings.has(draft.outcome.trim()) || !eligible(draft)) return fallback
    endings.add(draft.outcome.trim())
    proposals.push({ kind: draft.kind, body: draft.body, outcome: draft.outcome,
      options: [...draft.options], evidence: [...draft.evidence] })
  }
  return { fallback: false, proposals }
}
