// On-demand B facts only; never import the UI, a live Store, an action ticket, or start an encounter here.
import type {GameState} from '../../../types/game'
import type {OriginalAction23} from '../../../store/natalCraft'
import {isStock,ore,stocks} from '../../../data/natalCraft/lifetimeGrowth/templates'
import {body23,readLifetime} from './core'
import {readOriginalJourney24} from './journey'
import {choiceCandidates23} from './actions'
import {applyGrowth,type GrowthCommand} from '../growth'
import {trainingPrice24} from '../growth/training'
import {reserveAfter27,forgeCost27} from '../../hunt27/encounters'
import {readMaterialPursuit24} from '../../firstJourney/materialPursuit'
import {quoteForge23} from '../combat/formalForge'
import {readFittedBuild} from '../combat/fitted'
import type {Shape} from '../combat/shaping'

type Facts=Record<string,string|number|boolean>
export function readThunder28(s:GameState,objectId:string){
 const b=readLifetime(s),o=b.items.find(i=>i.id===objectId)
 if(!o)return null
 const installed=new Set(o.installed?.sources??[]),active=new Set(readFittedBuild(s)?.objectId===o.id?o.installed?.sources??[]:[])
 const origin=o.source==='unknown'||o.source.startsWith('pupil-gift:')?{}:{origin:o.source},isHeld=body23(o)
 const rows=o.scars.map(r=>({rite:r.id,kind:r.kind,target:r.target,life:r.life,epoch:Number(r.id.split('/')[1]),
   choice:r.choice,objectId,owner:o.owner,installed:installed.has(r.id),effective:active.has(r.id),
   undoable:isHeld&&(r.choice==='declined'||r.choice==='taken')&&r.undo===b.rites&&!installed.has(r.id)}))
 const count=(choice:string)=>rows.filter(x=>x.choice===choice).length
 return {objectId,species:o.species,...origin,owner:o.owner,...(o.holder&&{holder:o.holder}),phase:o.phase,held:isHeld,
   issued:rows.length,used:count('taken'),open:count('open'),deferred:count('later'),declined:count('declined'),
   remaining:Math.max(0,9-rows.length),legacyExcess:Math.max(0,rows.length-9),installed:installed.size,
   effective:active.size,encounters:rows.length+Object.values(o.afterNinth??{}).reduce((a,r)=>a+r[0],0),
   cost:choiceCandidates23.stones,essence:choiceCandidates23.essence,installsOnTaking:false,rows}
}
/** Stable UID and actual witness id are required, never a species or inferred total. Eligibility and price
 * must be revalidated with the original Store transaction, including after coming back from a preview. */
export function thunderCommand28(s:GameState,objectId:string,rite:string,kind:'refine'|'defer'|'decline'|'undo'):OriginalAction23|null{
 const o=readLifetime(s).items.find(i=>i.id===objectId)
 if(!o||!body23(o)||!o.scars.some(r=>r.id===rite))return null
 if(kind==='decline')return {type:'life',action:{kind:'decline',id:objectId,rite,final:true}}
 if(kind==='defer'||kind==='undo'||kind==='refine')return {type:'life',action:{kind:kind==='refine'?'take':kind,id:objectId,rite}}
 return null
}

export function readLegacy28(s:GameState,objectId:string){
 const b=readLifetime(s),o=b.items.find(i=>i.id===objectId),j=o&&readOriginalJourney24(s,objectId)
 if(!o||!j)return null
 const events:{kind:string;life:number;epoch:number;evidence:string}[]=[...j.events]
 for(const [kind,[life,epoch,evidence]] of Object.entries(o.trail28??{}))events.push({kind,life,epoch,evidence})
 if(j.firstHandForge)events.push({kind:'first-hand-forge',life:j.firstHandForge.life,epoch:j.firstHandForge.epoch,evidence:j.firstHandForge.terms})
 if(j.firstRescue)events.push({kind:'first-rescue',life:j.firstRescue.life,epoch:j.firstRescue.epoch,evidence:['tower',j.firstRescue.floor,j.firstRescue.tick,j.firstRescue.originId].join(':')})
 if(j.firstCarriedAscent)events.push({kind:'carried-ascent',life:j.firstCarriedAscent.life,epoch:j.firstCarriedAscent.epoch,evidence:'epoch:'+j.firstCarriedAscent.toEpoch})
 if(j.firstParting)events.push({kind:'first-parting',life:j.firstParting.life,epoch:j.firstParting.epoch,evidence:j.firstParting.kind})
 if(j.firstVoluntaryRefinement)events.push({kind:'first-voluntary',life:j.firstVoluntaryRefinement.life,epoch:j.firstVoluntaryRefinement.epoch,evidence:j.firstVoluntaryRefinement.rite})
 // No sort within one life implies a precise within-year timestamp. Known sequence remains in its retained source.
 const unknown=['origin','first-win','first-setback','first-hand-forge','bench-and-return','cross-life-reunion'].filter(k=>
   k==='origin'?!j.source:k==='first-win'?!events.some(e=>e.kind==='win'):k==='first-setback'?!o.trail28?.setback:
   k==='first-hand-forge'?!j.firstHandForge:k==='bench-and-return'?!o.trail28?.returned:!events.some(e=>e.kind==='redeem'||e.kind==='reunion'))
 return {objectId,species:o.species,owner:o.owner,...(o.holder&&{holder:o.holder}),phase:o.phase,...(j.source&&{origin:j.source}),
   worn:Object.values(b.slots).includes(o.id),knownOrigin:!!j.source,used:o.used,events,unknown}
}

export type GrowthWay28={id:string;kind:'care'|'save'|'shape'|'seek';command:OriginalAction23;enabled:boolean;reason?:string;facts:Facts}
export function readGrowth28(s:GameState,objectId:string):GrowthWay28[]{
 const b=readLifetime(s),o=b.items.find(i=>i.id===objectId)
 if(!o||!body23(o))return []
 const ways:GrowthWay28[]=[]
 const entry=(id:string,kind:GrowthWay28['kind'],command:OriginalAction23,stones:number,essence:number,reason:string|undefined,facts:Facts={})=>{
  const budget=reserveAfter27(s,stones)
  ways.push({id,kind,command,enabled:!reason,...(reason&&{reason}),facts:{species:o.species,objectId,unit:'spiritStones',cost:stones,essence,
    reserve:budget.required,balanceAfter:budget.remaining,shortfallBefore:budget.previousShortfall,shortfallAfter:budget.shortfall,
    displaced:budget.displaced,oldRetained:true,...facts}})
 }
 const h=o.enhance??0
 const growth=(id:string,kind:'care'|'save',axis:'enhance'|'star'|'refine',from:number,to:number)=>{
  const action={kind:'train-to',objectId,axis,to,credits:'preserve',goal:'own'} as const,result=applyGrowth(s,action)
  let stones=0,essence=0
  for(let k=from+1;k<=to;k++){const z=trainingPrice24(axis,k);stones+=z.stones;essence+=z.essence}
  entry(id,kind,{type:'growth',action},stones,essence,result.ok?undefined:result.reason,
   {axis,before:from,after:to,consumedBodies:0,retainsOldCredits:true,
    nextSource:result.ok?'ready':s.spiritStones<stones?'earn-stones':s.relicEssence<essence?'relic-essence':'inspect-rule'})
 }
 if(h<5)growth('care','care','enhance',h,h+1)
 if(o.stars<5)growth('stockpile','save','star',o.stars,5)
 else if(o.refine<10)growth('stockpile','save','refine',o.refine,Math.min(10,o.refine+3))
 if(!isStock(o.species))return ways
 const species=o.species,mat=ore[species]
 for(const target of [undefined,...stocks[species]]){
  const method=target?'directed':'field',action:Extract<GrowthCommand,{kind:'smith'}>={kind:'smith',species,method,target,keep:'all'}
  const f=forgeCost27(s,species,{method,target,keep:'all'})
  if(!f)continue
  // No fortune/trait result is returned before the existing paid transaction. The official material seeker
  // returns future work/plot requirements, not a grant or a simulator-created original.
  const needMaterial=(s.herbs[mat]??0)<f.cost.units
  const next=needMaterial?readMaterialPursuit24(s,action).next:undefined
  entry(target?'directed:'+target:'field','seek',{type:'growth',action},f.cost.stones,0,f.reason??undefined,
    {material:mat,units:f.cost.units,stock:s.herbs[mat]??0,chance:true,...(target&&{target}),
      nextSource:next?.type==='blocked'?next.reason:next?.type??(f.reason?'inspect-rule':'ready'),
      increasedInventory:true,previewRevealsRoll:false})
 }
 if(species==='relic_wooden_sword'||species==='relic_silk_sword'){
  const designs:[string,Shape][]=[
   ['return',{payload:'native',trigger:'return',aim:'origin',branches:0,tether:false,hold:0}],
   ['split',{payload:'native',trigger:'outward',aim:'crowd',branches:1,tether:false,hold:0,route:'crossing'}],
   ['thread',{payload:'native',trigger:'return',aim:'relay',branches:0,tether:true,hold:0,route:'fold'}],
  ]
  for(const [name,shape] of designs){
   const q=quoteForge23(s,objectId,shape,'28-read',[]),mat=name==='thread'?'corrosive_vine':'green_spirit_grass'
   entry('shape:'+name,'shape',{type:'forge',id:objectId,shape,sourceIds:[]},0,0,q.reason,
     {material:mat,units:q.cost[mat]??0,stock:s.herbs[mat]??0,trigger:shape.trigger,aim:shape.aim,installedThunder:0,
      refundableMaterials:false,replacesFitting:!!o.installed})
  }
 }
 return ways
}
