/** Read-only detail on demand. No simulated rewards, concealed affixes, or grants.
 * The quote/commit API remains the authority on affordability and on consent. */
import type {GameState} from '../../../types/game'
import { REFINING_TIERS } from '../../../data/refining'
import { NATAL_FORGE_TIERS } from '../../../data/gearDepth'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { MAX_ITEM_REFINE,MAX_ITEM_STARS } from '../../../data/gacha'
import { refiningCosts } from '../../refiningEngine'
import { natalUpgradeCost,reforgeCost,namedReforgePricing24,immortalReforgeQuote } from '../../gearDepthEngine'
import { relicSpiritLevel,RELIC_MAX_EXP } from '../../progressionEngine'
import { trainingPrice24,qualityWays24,enhanceCapFor,enhanceBonusFor,enhanceStepDelta } from './training'
import { readLifetime,resolveOriginal,body23 } from '../lifetime/core'
import { originalGrade } from './index'

export function traditionalEconomy24(s: GameState, objectId: string) {
 const b=readLifetime(s),o=resolveOriginal(b,objectId)
 if(!o||o.id!==objectId||!body23(o)||o.form!==o.species)return null
 const level=relicSpiritLevel(o.spirit), max=originalGrade(o)-(o.quality??0), slot=RELIC_MAP[o.species].slot
 const prices=<T extends 'enhance'|'star'|'refine'|'quality'>(kind:T,min:number,cap:number)=>
  Array.from({length:cap-min+1},(_,i)=>({level:i+min,...trainingPrice24(kind,i+min)}))
 const subject=namedReforgePricing24(s,o,b.contract)
 return {id:o.id,species:o.species,wearing:Object.values(b.slots).includes(o.id),bound:b.contract===o.id,
  maturity:{channel:slot==='armor'?'ward':'edge',current:enhanceBonusFor(o.enhance??0)+(o.quality??0)*.07,enhancePerLevel:enhanceStepDelta((o.enhance??0)+1),qualityPerLevel:.07},
  thresholds:{nextSpiritExp:o.spirit>=RELIC_MAX_EXP?null:25*(level+1)**2,qualityWays:qualityWays24(o),qualityNeedsUse:!o.used,
   qualityNeedsRealm:s.realmIndex<2,nextStar:o.stars<MAX_ITEM_STARS?o.stars+1:null,refineNeedsStars:o.stars<MAX_ITEM_STARS,enhanceCap:enhanceCapFor(o,s)},
  prices:{enhance:prices('enhance',1,enhanceCapFor(o,s)),star:prices('star',2,MAX_ITEM_STARS),
   refine:prices('refine',1,MAX_ITEM_REFINE),quality:prices('quality',1,3-max),
   consecration:NATAL_FORGE_TIERS.slice(1).map(t=>natalUpgradeCost({...subject,
    weaponForgeTier:{[o.species]:t.tier-1 as 0|1|2}},o.species)),
   wash:{...reforgeCost(o.species,subject),boostConsumes:1,immortal:immortalReforgeQuote(s)},
   inscriptions:REFINING_TIERS.map(t=>({tier:t.id,realm:t.realmIndex,...refiningCosts(s,t)}))}
 }
}

// Optional projection of the *next behaviour*, not a quote or an extra save field.
export {readTraditionalProgress25} from './milestone'
