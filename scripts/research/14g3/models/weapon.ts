// W2-C: candidate-only pure functions; no write to a save, no price/receipt authority.
import { GRAND_DOMAINS, grandIdleEssencePerMin } from '../../../../src/data/grandTower'
import { STAGES_PER_DOMAIN } from '../../../../src/data/grandTowerContract'
import { RELIC_MAP } from '../../../../src/data/relicsAndTechniques'
import { enhanceCapFor, enhanceMultiplierFor, historicalEnhanceCap,
  MAX_ENHANCE_LEVEL, MAX_LIFTED_ENHANCE } from '../../../../src/engine/natalCraft/growth/training'
import type { GameState } from '../../../../src/types/game'
import type { Original23 } from '../../../../src/engine/natalCraft/lifetime/types'

export const DEFAULT_SMOOTH_SHARE = .65
/** Reserve ten-level anchors. Scalar slider is a candidate, not an engine knob.
 * A tab can supply raw(n) from the immutable imported source data. */
export function blendWeaponAt(level:number,smoothShare:number,raw:(n:number)=>number):number {
  if (!Number.isSafeInteger(level) || level < 0 || !Number.isFinite(smoothShare) ||
      smoothShare < 0 || smoothShare > 1) throw new RangeError('weapon level/share')
  const v=raw(level)
  if (smoothShare===0 || level<=10 || level>=MAX_ENHANCE_LEVEL || level%10===0) return v
  const lo=Math.floor(level/10)*10, hi=lo+10, t=(level-lo)/10
  // Apply no cap twice. This is solely the amount from the original item before combat routing.
  return Math.exp((1-smoothShare)*Math.log(v)+smoothShare*((1-t)*Math.log(raw(lo))+t*Math.log(raw(hi))))
}
export const weaponMultiplier = (level:number,smoothShare=DEFAULT_SMOOTH_SHARE) =>
  blendWeaponAt(level,smoothShare,enhanceMultiplierFor)
export function weaponConstitution(s:GameState,o:Pick<Original23,'stars'|'species'|'enhance'>,
  combatDomain:number,smoothShare=DEFAULT_SMOOTH_SHARE) {
  if (!o.species || RELIC_MAP[o.species]?.slot!=='weapon' || s.grandTowerScale!==600)
    throw new RangeError('V15 quote requires a physical grand-tower weapon')
  const historicalLimit=historicalEnhanceCap(s,o), stored=o.enhance??0
  if (!Number.isSafeInteger(stored) || stored<0 || stored>historicalLimit) throw new RangeError('invalid historical training')
  if (!Number.isSafeInteger(combatDomain) || combatDomain<1) throw new RangeError('combat domain')
  const cap=enhanceCapFor(o,s), domain=Math.min(GRAND_DOMAINS.length,combatDomain)
  const proved=Math.min(domain,Math.max(0,Math.floor((s.legacyMigrationFloorCap??0)/STAGES_PER_DOMAIN)))
  const migrationFloor=GRAND_DOMAINS[proved-1]?.endLevel??0, spineCeiling=GRAND_DOMAINS[domain-1].endLevel
  const spineLevel=Math.min(Math.max(stored,migrationFloor),spineCeiling)
  const mainSpine=weaponMultiplier(spineLevel,smoothShare), itemMult=weaponMultiplier(stored,smoothShare)
  // excessRaw is a single optional-channel INPUT. Not a second main-spine multiplier.
  return {purchaseCap:cap,historyLimit:historicalLimit,stored,spineCeiling,migrationFloor,spineLevel,mainSpine,itemMult,
    excessRaw:Math.max(0,itemMult/mainSpine-1),nextAllowed:stored<cap,curveKnee:MAX_ENHANCE_LEVEL,
    absoluteCurveLimit:MAX_LIFTED_ENHANCE}
}
/** Prospective C15 global-base envelope, using the V13 gate and rates, with the extra
 * production exposed for economy review. No inventory, retroactive compensation or ledger write. */
export function weaponEssencePolicy(state:GameState,stage:number) {
  if(!Number.isSafeInteger(stage)||stage<0) throw new RangeError('stage')
  const old=grandIdleEssencePerMin(state,stage)
  if(old===0)return {old,monotone:0,surplus:0}
  // Finite horizon: scan price/source milestones on the mortal spine. Beyond it the
  // checked V13 source is constant; use the current abyss row too. New AB slope: check sweep.
  const mortalMax=GRAND_DOMAINS.length*STAGES_PER_DOMAIN
  let floor=old
  for(let i=1;i<=Math.min(stage,mortalMax);i++)floor=Math.max(floor,grandIdleEssencePerMin(state,i))
  return {old,monotone:floor,surplus:floor-old}
}
/** Rejected as full monotonic fix. A symmetric local transition spreads a down-step
 * across 2h stages without changing the sum under equal residence per stage.
 * Reads actual source on both sides. No bridge across visibility gates. */
export function bridgedEssenceRate(s:GameState,stage:number,h=8) {
  if(!Number.isSafeInteger(h)||h<1||h>16||!Number.isSafeInteger(stage)||stage<0)
    throw new RangeError('essence bridge parameters')
  const current=grandIdleEssencePerMin(s,stage)
  if(!current)return 0
  for(let c=Math.max(2,stage-h+1);c<=stage+h;c++) {
    const a=grandIdleEssencePerMin(s,c-1),b=grandIdleEssencePerMin(s,c)
    if(!(a>b && b>0))continue
    if(grandIdleEssencePerMin(s,c-h)!==a||grandIdleEssencePerMin(s,c+h-1)!==b)continue
    return a+(b-a)*(stage-(c-h)+.5)/(2*h)
  }
  return current
}
