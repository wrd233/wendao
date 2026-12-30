import type { GameState } from '../../../types/game'
import { forgeAuthority23 } from '../combat/fitted'
import type { Lifetime23, Original23 } from '../lifetime/types'

import { CARRIERS, type Species } from '../combat/carriers'

/** The source→hand relation lives with the existing seven carrier geometries.
 * A single learned hand is not the donor's body, stats, trait or thunder. */
export type StudySource26 = Exclude<Species,'relic_wooden_sword'>
export type StudyKey26 = typeof CARRIERS[StudySource26]['study']
export interface StudyLesson26 {
  key: StudyKey26
  originId: string
  originSpecies: StudySource26
  /** Birth evidence as it actually read at confirmation. 'unknown' stays unknown. */
  originSource: string
  recipientId: string
  life: number
  epoch: number
}
export interface StudyMemory26 {
  lessons: StudyLesson26[]
  fitted?: StudyKey26
}
export const sourceKey26 = (species: string): StudyKey26 | null =>
  Object.hasOwn(CARRIERS,species) ? CARRIERS[species as Species].study : null

function describes(b:Lifetime23,o:Original23,l:StudyLesson26 | undefined) {
  if (!l?.key || l.recipientId !== o.id || l.originId === o.id || l.originSpecies === o.species ||
      sourceKey26(l.originSpecies) !== l.key) return false
  const known=b.items.find(x=>x.id===l.originId)
  if (known) return known.species===l.originSpecies && known.source===l.originSource
  // The only original removed from the old book outright is a spent plain smith blank;
  // both monotone serials still bound its claimed evidence. No missing unique loot is inferred.
  return /^r[1-9]\d*$/.test(l.originId) && Number(l.originId.slice(1))<=b.seq &&
    /^smith:plain:[1-9]\d*$/.test(l.originSource) && Number(l.originSource.slice(12))<=(b.smith?.n ?? 0)
}

/** Called once when sealing a real bout. One immutable origin-row check, no workshop
 * import or book cloning. The donor need not still be owned; giving one away cannot
 * unteach a paid hand. No lookup happens during the battle's frame loop. */
export function readFittedStudy26(s: GameState, objectId: string) {
  const b = s.relicLifetime
  if (!b || b.contract !== objectId) return null
  const o = b.items.find(x => x.id === objectId), m = o?.study26
  if (!o || !m?.fitted || !Array.isArray(m.lessons) || forgeAuthority23(s, b, o)) return null
  const l = m.lessons.find(x => x?.key === m.fitted)
  return l && describes(b,o,l) ? {key:l.key,originId:l.originId,originSpecies:l.originSpecies,recipientId:o.id} : null
}

/** Structural provenance in a V21 backup, not a signature or an anti-cheat claim.
 * Named losers/gifts are retained by the old ledger. Its only destructive source
 * paths consume a plain smith blank; the reserved (never recycled) serial survives. */
export function validStudy26(o: Original23, s: GameState,
  text:(v:unknown,limit:number)=>boolean, integer:(v:unknown,min:number,max:number)=>boolean) {
  const m = o.study26
  if (m === undefined) return true
  if (!o.bonded || o.used < 1 || !Object.hasOwn(CARRIERS,o.species) ||
      !m || !Array.isArray(m.lessons) || !m.lessons.length || m.lessons.length > 6 ||
      Object.keys(m).some(k => k !== 'lessons' && k !== 'fitted')) return false
  const b = s.relicLifetime!, seen = new Set<StudyKey26>()
  for (const l of m.lessons) {
    if (!describes(b,o,l) || Object.keys(l).length !== 7 || seen.has(l.key) || !text(l.originId,150) ||
        !text(l.originSource,256) || !integer(l.life,1,s.reincarnationCount+1) || !integer(l.epoch,0,s.ascensionCount)) return false
    seen.add(l.key)
  }
  return m.fitted === undefined || seen.has(m.fitted)
}
