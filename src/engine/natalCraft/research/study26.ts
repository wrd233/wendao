import type { GameState } from '../../../types/game'
import { body23, projectLifetime, readLifetime } from '../lifetime/core'
import type { Lifetime23, Original23 } from '../lifetime/types'
import { CARRIERS } from '../combat/carriers'
import { compareOriginalTrial23, type OriginalTrialInput23 } from '../../equipmentJourney/lifetime/trial'
import { forgeAuthority23 } from '../combat/fitted'
import { readFittedStudy26, sourceKey26, type StudyKey26, type StudySource26 } from './fitted26'

export type StudyCommand26 =
  | {kind:'learn';objectId:string;sourceId:string;fit?:boolean}
  | {kind:'fit';objectId:string;key:StudyKey26}
  | {kind:'unfit';objectId:string}
export const STUDY_PRICE26 = Object.freeze({stones:48,essence:4})
const refuse = (reason: string) => ({ok:false,reason} as const)
function affordability(s:GameState) {
  const {stones,essence}=STUDY_PRICE26
  if (!Number.isFinite(s.spiritStones) || !Number.isFinite(s.relicEssence)) return 'invalid-balance'
  if (s.spiritStones<stones || s.relicEssence<essence) return 'materials'
  // In a large old world a finite IEEE-754 balance can round a small debit to
  // zero (or to the wrong larger unit). Never call that a paid lesson.
  return s.spiritStones-(s.spiritStones-stones)===stones && s.relicEssence-(s.relicEssence-essence)===essence ?
    null : 'unrepresentable-payment'
}
const pending = (s: GameState, species: string) =>
  s.pendingRelicRoll?.relicId === species || s.lives?.plan.gift?.item === species
const rite = (s: GameState) => s.tribulation || s.refiningTrial || s.ascensionTrial ||
  s.tribulationResult || s.refiningResult || s.ascensionResult || s.pendingDestinyChoices.length > 0

function receiverIssue(s: GameState, b: Lifetime23, o: Original23) {
  if (rite(s) || pending(s,o.species)) return 'pending-operation'
  if (!Object.hasOwn(CARRIERS,o.species)) return 'unknown-carrier'
  return forgeAuthority23(s,b,o)
}
function offer(s: GameState, b: Lifetime23, o: Original23, sourceId: string,
  source = b.items.find(i => i.id === sourceId), receiver?: string|null) {
  // Never resolve a species alias into an original, even when there is only one.
  const key = source && sourceKey26(source.species)
  const reason = !source ? 'missing-source' :
    !body23(source) || source.form !== source.species || !s.ownedRelics.includes(source.species) ? 'source-not-held' :
    Object.entries(s.sectTeaching).some(([to,t]) => t.relicId === source.species &&
      !b.items.some(i => i.id !== source.id && i.species === source.species && i.holder === 'sect:'+to)) ? 'loan-unresolved' :
    pending(s,source.species) ? 'pending-operation' :
    source.id === o.id || source.species === o.species ? 'native-hand' :
    !key ? 'no-study-source' :
    (receiver === undefined ? receiverIssue(s,b,o) : receiver) ?? (o.study26?.lessons.some(l => l.key === key) ? 'already-learned' :
      affordability(s))
  return {id:sourceId,species:source?.species ?? null,key:key ?? null,originSource:source?.source ?? null,
    price:STUDY_PRICE26,canLearn:reason === null,reason,retainsSource:true as const}
}
/** On-demand, no writes; selected fit and effective fight permission are distinct. */
export function readStudy26(s: GameState, objectId: string, sourceId?: string) {
  const b = readLifetime(s), o = b.items.find(i => i.id === objectId)
  if (!o) return null
  const fitted = o.study26?.fitted ?? null
  return {objectId,learned:o.study26?.lessons ?? [],fitted,
    active:readFittedStudy26({...s,relicLifetime:b},objectId),
    source:sourceId === undefined ? null : offer(s,b,o,sourceId)}
}
/** For an explicitly opened workshop; no scans per render tick or from the first screen. */
export function listStudySources26(s: GameState, objectId: string) {
  const b = readLifetime(s), o = b.items.find(i => i.id === objectId)
  if (!o) return []
  // The index already supplies each exact row; don't search all originals and
  // re-evaluate the same combat seat separately for every identical spare.
  const receiver=receiverIssue(s,b,o)
  return b.items.filter(i => body23(i) && i.id !== objectId && !!sourceKey26(i.species))
    .map(i => offer(s,b,o,i.id,i,receiver))
}

/** A calculation, never authorization to publish. Store freezes the full quote and
 * rechecks this inside its existing write-before-publish transaction. */
function calculate(s: GameState, a: StudyCommand26, rehearsal: boolean):
  {ok:true;patch:Partial<GameState>} | ReturnType<typeof refuse> {
  if (!a || typeof a.objectId !== 'string' ||
      !['learn','fit','unfit'].includes(a.kind)) return refuse('invalid-study')
  const allowed = a.kind === 'learn' ? ['kind','objectId','sourceId','fit'] :
    a.kind === 'fit' ? ['kind','objectId','key'] : ['kind','objectId']
  if (Object.keys(a).some(k => !allowed.includes(k))) return refuse('invalid-study')
  const b = readLifetime(s), o = b.items.find(i => i.id === a.objectId)
  if (!o) return refuse('missing-recipient')
  let payment: Partial<GameState> = {}
  if (a.kind === 'learn') {
    if (typeof a.sourceId !== 'string' || a.fit !== undefined && typeof a.fit !== 'boolean') return refuse('invalid-study')
    const q = offer(s,b,o,a.sourceId)
    if ((q.reason && !(rehearsal && (q.reason === 'materials' || q.reason === 'unrepresentable-payment'))) || !q.key || !q.species || !q.originSource) return refuse(q.reason ?? 'no-study-source')
    const memory = o.study26 ??= {lessons:[]}
    memory.lessons.push({key:q.key,originId:q.id,originSpecies:q.species as StudySource26,originSource:q.originSource,
      recipientId:o.id,life:s.reincarnationCount + 1,epoch:s.ascensionCount})
    if (a.fit === true) memory.fitted = q.key
    if (!rehearsal) payment = {spiritStones:s.spiritStones - q.price.stones,relicEssence:s.relicEssence - q.price.essence}
  } else if (a.kind === 'fit') {
    const stop = receiverIssue(s,b,o)
    if (stop) return refuse(stop)
    if (!o.study26?.lessons.some(l => l.key === a.key)) return refuse('not-learned')
    if (o.study26.fitted === a.key) return refuse('unchanged')
    o.study26.fitted = a.key
  } else {
    // A player may remove an inactive fitting from her unworn original, but not
    // operate on a projection, loan, disciple's keepsake, or pending transaction.
    if (rite(s) || pending(s,o.species)) return refuse('pending-operation')
    if (!body23(o) || !s.ownedRelics.includes(o.species)) return refuse('not-held-body')
    if (!o.study26?.fitted) return refuse('unchanged')
    delete o.study26.fitted
  }
  return {ok:true,patch:{...projectLifetime(s,b),...payment}}
}

export const applyStudy26 = (s: GameState, a: StudyCommand26) => calculate(s,a,false)

/**
 * Only the isolated observation leaves this module. There is no mutable state
 * patch, ticket, actual participant, creditor, or reward in the return value.
 */
export function forecastStudy26(s:GameState, objectId:string, sourceId:string, input:OriginalTrialInput23) {
  const rule=calculate(s,{kind:'learn',objectId,sourceId,fit:true},true)
  if (!rule.ok) return rule
  const withheld=affordability(s)
  try {
    return {mode:'unpaid-forecast' as const,price:STUDY_PRICE26,withheld,
      result:compareOriginalTrial23(s,{...s,...rule.patch},structuredClone(input))}
  } catch { return refuse('invalid-scenario') }
}
