import { DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch } from '../../daoMasteryEngine'
import { readArtifactAggregateBonuses } from '../../reincarnationArtifactEngine'
export { effectiveWeaponEnhanceCap } from './training'
import { MAX_ITEM_REFINE,MAX_ITEM_STARS } from '../../../data/gacha'
import { matrix,ore,stocks,isStock } from '../../../data/natalCraft/lifetimeGrowth/templates'
import { RELICS,RELIC_MAP } from '../../../data/relicsAndTechniques'
import type { GameState } from '../../../types/game'
import { currentSmith,forgeRoll,hashFurnace } from './smith'
import { mark27,robeHit27 } from '../../treasures27/aspect'
import { body23,newOriginal,projectLifetime,readLifetime,resolveOriginal } from '../lifetime/core'
import type { Original23,Lifetime23 } from '../lifetime/types'
import { trainingPrice24, qualityWays24, smithPrice24, MAX_LIFTED_ENHANCE, enhanceCapFor, enhanceBonusFor, enhanceStepDelta, MAX_ENHANCE_LEVEL } from './training'
export { enhanceCapFor, enhanceBonusFor, enhanceStepDelta, MAX_ENHANCE_LEVEL }
import { gearReforgeUnlocked } from '../../progressionUnlocks'
import { bindSwordSpirit } from '../../swordDaoEngine'
import { SWORD_SPIRITS,type SwordSpiritId } from '../../../data/swordDao'
import { daoTier } from '../../daoLadderEngine'
import { seededRandom } from '../../../utils/random'
import { rememberOriginal24 } from '../lifetime/journal'
import { natalUpgradeCost,natalUpgradeUnlocked,startRelicReforge,namedReforgePricing24,canLockAffix } from '../../gearDepthEngine'
import { startRefining } from '../../refiningEngine'

import { noteTrail28 } from '../lifetime/trail28'
import { exactTransfer28 } from '../lifetime/transfer28'
import { trainTo26, type TargetTraining26, type TargetStep26 } from './target26'

export type GrowthCommand =
 | TargetTraining26
 | {kind:'smith';species:string;method:'plain'|'field'|'directed';target?:string;keep:'all'|'special'}
 | {kind:'enhance'|'star'|'refine'|'quality'|'allocate-star'|'allocate-refine'|'consecrate';objectId:string;donor?:string}
 | {kind:'reclaim';objectId:string}
 | {kind:'lock-affix';objectId:string;index:0|1|null}
 | {kind:'attune';objectId:string;spirit:SwordSpiritId|null}
 | {kind:'wash';objectId:string;boosted:boolean|'immortal'}
 | {kind:'inscribe';objectId:string;tier:'silver'|'violet'|'karmic';payment:'stones'|'karma'}
export interface GrowthReceipt {action:GrowthCommand['kind'];target:string|null;species:string;cost:{stones:number;essence:number;spirit?:number;reforgeStones?:number;karma?:number;fragments?:number;herbs:Record<string,number>};
 critJump?:0|1|2;steps26?:TargetStep26[];channel26?:{goal:string;before:number;after:number};
 aspect27?:1|2;trait?:string;source?:string;serial?:number;forfeited?:Original23;essenceReturned?:number;retainWhenCreditUnrepresentable?:true;before?:number;after?:number}
export type GrowthResult26={ok:true;patch:Partial<GameState>;receipt:GrowthReceipt}|{ok:false;reason:string}
type Result=GrowthResult26
const reject=(reason:string):Result=>({ok:false,reason})
const zero=():GrowthReceipt['cost']=>({stones:0,essence:0,herbs:{} as Record<string,number>})
function wallet(s:GameState,c:GrowthReceipt['cost']){
 return exactTransfer28(s.spiritStones,-c.stones)&&exactTransfer28(s.relicEssence,-c.essence)&&Object.entries(c.herbs).every(([k,n])=>exactTransfer28(s.herbs[k]??0,-n))
}
function paid(s:GameState,c:GrowthReceipt['cost']):Partial<GameState>{
 const herbs={...s.herbs}
 for(const [k,n] of Object.entries(c.herbs)) herbs[k]-=n
 return {spiritStones:s.spiritStones-c.stones,relicEssence:s.relicEssence-c.essence,...(Object.keys(c.herbs).length?{herbs}:{})}
}
function getSmith(s:GameState,b:Lifetime23,cmd:Extract<GrowthCommand,{kind:'smith'}>):Result{
 const {species,method,target,keep}=cmd
 if(!isStock(species)||!['plain','field','directed'].includes(method)||!['all','special'].includes(keep)||
    (method==='directed'?!(stocks[species] as readonly string[]).includes(target??''):target!==undefined))return reject('invalid-recipe')
 // A bamboo stock needs no catalogue yet. Other patterns require actual past ownership, not a lookup table entry.
 if(species!=='relic_wooden_sword'&&!s.historicalRelics.includes(species)&&!s.ownedRelics.includes(species))return reject('unknown-pattern')
 if(s.pendingRelicRoll?.relicId===species)return reject('unsettled-reforge')
 if(method==='directed'&&s.realmIndex<2)return reject('realm')
 const cost=zero()
 const price=smithPrice24(method);cost.stones=price.stones;cost.herbs[ore[species]]=price.units
 if(!wallet(s,cost))return reject('materials')
 const f=currentSmith(s,b)
 if(f.n>=1_000_000_000)return reject('smith-limit')
 // Reserve before peeking: even the refusal to open a full furnace must not reveal the roll.
 if(b.items.length>=384||b.seq>=1_000_000_000)return reject('collection-full')
 if(!Number.isSafeInteger(Math.floor(s.spiritStones))||!Number.isSafeInteger(s.herbs[ore[species]]))return reject('materials')
 // Decide BEFORE the roll; neither rejection nor changing the available quote can leak which body comes next.
 // The already reserved slot receives the paid original if a blank's automatic salvage cannot actually credit it.
 const retainWhenFull=keep==='special'&&method!=='plain'&&!exactTransfer28(s.relicEssence,2)
 const rolled=forgeRoll(f,species,method,target),robe=species==='relic_jiuxiao_armor',aim=method==='directed'
 const dir=aim?(stocks[species] as readonly string[]).indexOf(target!)+1:0
 const trait=robe?'ordinary':rolled.trait, state=robe?{...f,n:f.n+1}:rolled.state
 // The new forge can be ignored until a player has actually ventured out. A plain recipe never hunts.
 let aspect=method==='plain'||(!s.bestTowerWave&&!robe)?0:mark27(s,b,species,state.n,dir)
 let proof=''
 if(aim){
  delete state.armor27
  if(robe){
   // A V26 client may have started another directed pursuit without knowing this optional tuple.
   const attempt=!f.target&&f.armor27?.[0]===dir?f.armor27[1]+1:1
   if(robeHit27(f.seed,state.n,attempt))aspect=dir===1?1:2
   state.armor27=[dir,aspect===dir?0:attempt]
   delete state.species;delete state.target;delete state.misses
   proof=':'+dir+':'+attempt
  }
 }
 // "keep special" reserves a newly made blank as loose tempering material BEFORE it enters the inventory.
 // Only an unmarked new blank can be auto-salvaged; even a missed target's marked body is retained.
 const unfamiliar=trait!=='ordinary'&&!b.items.some(o=>body23(o)&&o.species===species&&o.innate===trait)
 const kept=retainWhenFull||aspect||method==='plain'||keep==='all'||(method==='directed'?trait===target:unfamiliar||trait==='twin')
 const source='smith:'+method+':'+state.n+proof
 const o=kept?newOriginal(b,species,source,trait):null
 if(o){if(aspect)o.aspect27=aspect;rememberOriginal24(o,s,'acquire',o.source);b.seq++;b.items.push(o)}
 b.smith=state
 const rebate=kept?0:2, patch={...projectLifetime(s,b),...paid(s,cost),relicEssence:s.relicEssence+rebate}
 if(kept){
  patch.historicalRelics=[...new Set([...s.historicalRelics,species])]
  patch.discoveredCodex=[...new Set([...s.discoveredCodex,RELIC_MAP[species].codexId])]
 }
 return {ok:true,patch,receipt:{action:'smith',target:o?.id??null,species,cost,trait,...(aspect&&{aspect27:aspect}),source,serial:state.n,essenceReturned:rebate,...(retainWhenFull&&{retainWhenCreditUnrepresentable:true})}}
}
export function sacrificeBarriers(s:GameState,b:Lifetime23,o:Original23):string[]{
 const reasons:string[]=[]
 if(!body23(o))reasons.push('not-owned-body')
 if(Object.values(b.slots).includes(o.id))reasons.push('worn')
 if(b.contract===o.id||o.bonded)reasons.push('contract')
 if(o.name||o.locked)reasons.push('named-or-locked')
 if(o.used||o.scars.length||o.installed)reasons.push('history')
 if(o.aspect27||o.innate!=='ordinary'||RELIC_MAP[o.species]?.rarity!=='rare'||!o.source.startsWith('smith:plain:'))reasons.push('source')
 if(o.stars!==1||o.refine||o.forge||o.spirit||o.enhance||o.quality||o.inscription||o.affixes||o.lockedAffix!==undefined||o.swordSpirit)reasons.push('invested')
 const otherTag=(id:string|undefined)=>id!==o.id&&!!b.items.find(x=>x.id===id&&x.species===o.species&&body23(x))
 if(b.epochOriginal===o.id||o.carryWitness||Object.values(b.carry??{}).includes(o.id)||s.inheritedRelicIds.includes(o.species)&&!otherTag(b.carry?.[o.species]))reasons.push('legacy')
 if(s.trials.activeId||s.pendingRelicRoll?.relicId===o.species||s.refiningTrial?.relicId===o.species||s.epochInheritance?.id===o.species&&!otherTag(b.epochOriginal)||
    s.lives?.plan.gift?.item===o.species||Object.values(s.sectTeaching).some(x=>x.relicId===o.species))reasons.push('outstanding')
 return reasons
}
export function originalGrade(o:Pick<Original23,'species'|'quality'>){
 const source=RELIC_MAP[o.species]?.rarity
 return ({rare:0,epic:1,mythic:2}[source]??0)+(o.quality??0)
}
export const enhancementJump = (roll:number):0|1|2 => roll < .015 ? 2 : roll < .10 ? 1 : 0

export function applyGrowth(s:GameState,cmd:GrowthCommand):Result {
 return growStep(s,cmd)
}
function growStep(s:GameState,cmd:GrowthCommand,target=MAX_LIFTED_ENHANCE):Result {
 if(!cmd||typeof cmd!=='object')return reject('invalid-command')
 if(s.pendingDestinyChoices.length||s.tribulation||s.refiningTrial||s.ascensionTrial||s.tribulationResult||s.refiningResult||s.ascensionResult)return reject('rite-in-progress')
 if(cmd.kind==='train-to')return trainTo26(s,cmd,growStep)
 const b=readLifetime(s)
 if(cmd.kind==='smith')return getSmith(s,b,cmd)
 const o=resolveOriginal(b,cmd.objectId)
 if(!o)return reject('unknown-or-ambiguous')
 if(!body23(o)||o.form!==o.species)return reject('not-your-current-body')
 if(s.pendingRelicRoll?.relicId===o.species)return reject('unsettled-reforge')
 const cost=zero(),r:GrowthReceipt={action:cmd.kind,target:o.id,species:o.species,cost}
 if(cmd.kind==='reclaim'){
  // Species aliases aren't consent to consume a body. Distinct unencumbered, identifiably plain
  // spare only: never a one-off dungeon drop, projection, borrowed copy, or invested original.
  if(o.id!==cmd.objectId||sacrificeBarriers(s,b,o).length||
     !/^smith:plain:[1-9]\d*$/.test(o.source)||o.form!==o.species||o.guardedNine||o.journal?.some(row=>row[0]!=='acquire')||
     !b.items.some(x=>x.id!==o.id&&x.species===o.species&&x.form===x.species&&body23(x)))
   return reject('protected-original')
  const returned=Math.round(2*readArtifactAggregateBonuses(s).salvageMult)
  if(!exactTransfer28(s.relicEssence,returned))return reject('unrepresentable-payment')
  b.items=b.items.filter(x=>x.id!==o.id)
  if(b.focus?.[o.species]===o.id)delete b.focus[o.species]
  r.forfeited=structuredClone(o);r.essenceReturned=returned
  return {ok:true,patch:{...projectLifetime(s,b),relicEssence:s.relicEssence+r.essenceReturned},receipt:r}
 }
 if(cmd.kind==='lock-affix'){
  if(cmd.index!==null&&cmd.index!==0&&cmd.index!==1)return reject('invalid-command')
  if((o.lockedAffix??null)===cmd.index)return reject('unchanged')
  if(cmd.index!==null&&!canLockAffix(namedReforgePricing24(s,o,b.contract),o.species))return reject('affix-lock-unavailable')
  if(cmd.index===null)delete o.lockedAffix;else o.lockedAffix=cmd.index
  return {ok:true,patch:projectLifetime(s,b),receipt:r}
 }
 if(cmd.kind==='attune'){
  const spirit=cmd.spirit
  if(spirit!==null&&!Object.hasOwn(SWORD_SPIRITS,spirit))return reject('invalid-command')
  if((o.swordSpirit??null)===spirit)return reject('unchanged')
  if(spirit!==null){
   if(!Object.values(b.slots).includes(o.id))return reject('unworn')
   const other=b.items.filter(x=>x.id!==o.id&&x.swordSpirit&&x.owner==='self'&&x.phase!=='absent')
   if(other.some(x=>x.swordSpirit===spirit)||other.length>=(daoTier(s,'gear_soul')>=6?2:1))return reject('spirit-occupied')
  }
  // Losing access to a high-tier Art does not trap an old spirit on this owned body.
  // Unbinding grants no spirit, does not refund training, and never needs another body's right.
  if(spirit!==null&&!bindSwordSpirit(s,o.species,spirit))return reject('spirit-unavailable')
  if(spirit)o.swordSpirit=spirit;else delete o.swordSpirit
  return {ok:true,patch:{...projectLifetime(s,b),...(spirit&&!s.tamedSwordSpirits.includes(spirit)&&{tamedSwordSpirits:[...s.tamedSwordSpirits,spirit]})},receipt:r}
 }
 if(cmd.kind==='wash'){
  if(typeof cmd.boosted!=='boolean'&&cmd.boosted!=='immortal')return reject('invalid-command')
  if(!gearReforgeUnlocked({...s,natalWeaponId:b.contract===o.id?o.species:null},o.species))return reject('realm')
  const f=currentSmith(s,b)
  if(f.n>=1_000_000_000)return reject('smith-limit')
  // The paid furnace serial, not a ticket, rename, or clock, determines the native roll.
  // Ordinary recipe / directed misses stay untouched. Nothing already in inventory can be consumed.
  const p=startRelicReforge(s,o.species,cmd.boosted,seededRandom(hashFurnace(f.seed,f.n+1,'wash:'+o.id)),cmd.boosted==='immortal'?Date.now():0,o.id)
  if(!p)return reject('wash-unavailable')
  b.smith={...f,n:f.n+1}
  cost.stones=s.spiritStones-p.spiritStones;cost.spirit=s.spirit-p.spirit
  if(cmd.boosted)cost.reforgeStones=1
  // The native pending roll names the recipient, and is revealed only by commit; accepting or discarding is free.
  return {ok:true,patch:{...p,...projectLifetime(s,b)},receipt:r}
 }
 if(cmd.kind==='inscribe'){
  if(!['silver','violet','karmic'].includes(cmd.tier)||!['karma','stones'].includes(cmd.payment))return reject('invalid-command')
  const f=currentSmith(s,b),serial=b.rites+1
  // The native weighted affix stays tied to this actual world's rite and the original, not the confirmation nonce.
  const seed=hashFurnace(f.seed,serial,o.id),rune=()=>seed/4294967296
  const p=startRefining(s,o.species,cmd.tier,cmd.payment,rune,false,o.id)
  if(!p)return reject('ritual-unavailable')
  cost.stones=s.spiritStones-p.spiritStones
  if(p.heartDemon!==s.heartDemon)cost.karma=s.heartDemon-p.heartDemon
  return {ok:true,patch:{...projectLifetime(s,b),...p},receipt:r}
 }
 if(!['enhance','star','refine','quality','consecrate','allocate-star','allocate-refine'].includes(cmd.kind))return reject('invalid-command')
 if(cmd.donor&&cmd.kind!=='star'&&cmd.kind!=='refine')return reject('unexpected-donor')
 let extra:Partial<GameState>={}
 let value:number,field:'enhance'|'stars'|'refine'|'quality'|'forge'
 switch(cmd.kind){
  case 'enhance':
   field='enhance';value=(o.enhance??0)+1
   if(value>enhanceCapFor(o,s))return reject('enhance-cap')
   Object.assign(cost,trainingPrice24('enhance',value));break
  case 'star':case 'allocate-star':
   field='stars';value=o.stars+1
   if(value>MAX_ITEM_STARS)return reject('star-cap')
   if(cmd.kind==='allocate-star'){
    const n=b.legacyStars?.[o.species]??0;if(n<=0)return reject('no-credit')
    b.legacyStars={...b.legacyStars,[o.species]:n-1}
   }else Object.assign(cost,trainingPrice24('star',value));break
  case 'refine':case 'allocate-refine':
   if(o.stars!==MAX_ITEM_STARS)return reject('requires-five-stars')
   field='refine';value=o.refine+1
   if(value>MAX_ITEM_REFINE)return reject('refine-cap')
   if(cmd.kind==='allocate-refine'){
    const n=b.legacyRefine?.[o.species]??0;if(n<=0)return reject('no-credit')
    b.legacyRefine={...b.legacyRefine,[o.species]:n-1}
   }else Object.assign(cost,trainingPrice24('refine',value));break
  case 'quality':
   field='quality';value=(o.quality??0)+1
   if(originalGrade(o)>=3)return reject('grade-cap')
   // Grade expresses acquired mastery, not a rewrite of catalogue rarity, material, source, stars or name.
   if(!o.used||s.realmIndex<2||!qualityWays24(o).length)return reject('grade-not-ready')
   Object.assign(cost,trainingPrice24('quality',value));break
  case 'consecrate': {
   if(b.contract!==o.id||s.realmIndex<2)return reject('no-active-contract')
   const v=natalUpgradeCost({...s,weaponForgeTier:{[o.species]:o.forge as 0|1|2|3}},o.species)
   if(!v||!natalUpgradeUnlocked(s,v.nextTier)||o.spirit<v.spiritExp)return reject('forge-not-ready')
   field='forge';value=v.nextTier;cost.stones=v.stones;cost.essence=Math.max(0,v.essence)
   if(v.boundFragments){cost.fragments=v.boundFragments;extra={sectLegacySupplies:{...s.sectLegacySupplies,fragments:s.sectLegacySupplies.fragments-v.boundFragments}}}
   break
  }
 }
 if(cmd.donor){
  const d=b.items.find(i=>i.id===cmd.donor)
  if(!d||d.id===o.id||d.species!==o.species||sacrificeBarriers(s,b,d).length)return reject('protected-donor')
  cost.essence=Math.ceil(cost.essence/2);r.forfeited=structuredClone(d)
  b.items=b.items.filter(i=>i!==d)
  if(b.focus?.[d.species]===d.id)delete b.focus[d.species]
 }
 if(!wallet(s,cost))return reject('materials')
 // The V21 trail records just the paid step. The receipt also shows any free levels.
 const paidLevel=value
 if(cmd.kind==='enhance'&&s.grandTowerScale===600){
  const f=currentSmith(s,b)
  if(f.n>=1_000_000_000)return reject('smith-limit')
  const jump=enhancementJump(hashFurnace(f.seed,f.n+1,'enhance:'+o.id)/4294967296/readArtifactAggregateBonuses(s).forgeJumpChanceMult)
  b.smith={...f,n:f.n+1}
  value=Math.min(value+jump,enhanceCapFor(o,s),target)
  r.critJump=(value-paidLevel) as 0|1|2
 }
 r.before=o[field]??0;r.after=value;o[field]=value
 if(!cmd.kind.startsWith('allocate-'))noteTrail28(o,s,'trained',[cmd.kind,r.before,paidLevel].join(':'))
 const practice = s.grandTowerScale === 600 && RELIC_MAP[o.species].slot === 'weapon' &&
   (cmd.kind === 'enhance' || cmd.kind === 'star')
   ? grantDaoPracticeExpPatch(s, 'gear_soul', DAO_PRACTICE_XP_EVENTS.gear_soul[cmd.kind], cmd.kind) : {}
 return {ok:true,patch:{...projectLifetime(s,b),...paid(s,cost),...extra,...practice},receipt:r}
}
export function catalogueFit(){
 return RELICS.map(r=>({species:r.id,name:r.name,slot:r.slot,rarity:r.rarity,archetype:r.archetype,set:r.gearSet??null,
  material:isStock(r.id)?matrix[r.id]:'catalogued-material-unknown',traits:isStock(r.id)?stocks[r.id]:[],
  reuse:r.id==='relic_jiuxiao_armor'?'native-retaliation':isStock(r.id)?'native-trajectory':r.slot==='armor'?'passive-protection':r.slot==='ornament'?'native-ornament':'native-effects-only',
  reason:isStock(r.id)?'measured-carrier':r.slot==='armor'||r.slot==='ornament'?'no-independent-weapon-path':'no-validated-trajectory',
  existing:r.legendaryEffect??r.archetype,mechanics:{rules:(r.triggers??[]).map(t=>t.effectKey),bridge:r.bridgeEffect??null,
   modifiers:r.modifiers.map(m=>[m.stat,m.bucket,m.value]),legendary:r.legendaryEffect??null},
  nativePartner:r.legendaryEffect==='thunder_echo'?'storm-send':r.legendaryEffect==='chain'?'storm-receive':
    r.legendaryEffect==='kill_shield'||r.legendaryEffect==='pulse'?'ward-receive':r.legendaryEffect==='stone_rain'?'ground-receive':null,
  // Its catalogue already supplies genuine rules, not a new moving weapon. Ward example is an ordinary armor's native rule.
  plateStudy:r.legendaryEffect==='retaliation'?'native-retaliation-not-sword':null,
  canDevelop:true}))
}
