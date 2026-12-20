import type { GameState } from '../../../types/game'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { gearCombat } from '../../gearSetEngine'
import { relicKey, relicRank, resolveGearMechanisms } from '../../towerInk/attunement'
import { body23, projectLifetime, readLifetime, resolveOriginal } from '../lifetime/core'
import { originalMaturity, wornOriginals23 } from './battle'
import { combineTemper26, temper25 } from './temper'
import { originalEffects26 } from './effects26'
import { trainingPrice24 } from './training'

export function readTraditionalProgress25(s:GameState,objectId:string){
 const b=readLifetime(s),o=resolveOriginal(b,objectId)
 if(!o||o.id!==objectId||!body23(o)||o.form!==o.species)return null
 const species=o.species,slot=RELIC_MAP[species].slot,key=relicKey(species)!
 const wearing=wornOriginals23(s.relicLifetime?s:{...s,relicLifetime:b}).some(x=>x.id===o.id)
 const sourceRank=(stars:number,exp:number)=>relicRank({...s,relicStars:{[species]:stars},relicSpiritExp:{[species]:exp},
   phantomRelicIds:[],starterReplicaIds:[]},species)
 const intrinsic=sourceRank(o.stars,o.spirit),kit=resolveGearMechanisms(s)[key]
 const channel=slot==='weapon'?'opening-echo':slot==='armor'?'on-hit-answer':null
 const rows=originalEffects26(s,b,o)
 const personal=temper25(slot,o),effective=(state:GameState)=>{
  const kit=combineTemper26(gearCombat(state),originalMaturity(state))
  return slot==='weapon'?kit.openingEcho:kit.retaliation
 }
 const active=rows.find(r=>r.key===channel)?.effective??0
 const steps:{kind:'star'|'enhance'|'warmth';field:'stars'|'enhance'|'spirit';from:number;to:number;channel:string;
  price:{stones:number;essence:number};short:{stones:number;essence:number};needsUse:boolean;effectiveNow:boolean;laterValue:number}[]=[]
 const add=(kind:'star'|'enhance'|'warmth',target:number,what:string)=>{
  const field=kind==='star'?'stars':kind==='enhance'?'enhance':'spirit',from=o[field]??0
  if(target<=from)return
  const price={stones:0,essence:0}
  if(kind!=='warmth')for(let n=from+1;n<=target;n++){const p=trainingPrice24(kind,n);price.stones+=p.stones;price.essence+=p.essence}
  const replacement={...b,items:b.items.map(i=>i.id===objectId?{...i,[field]:target}:i)}
  const state={...s,...projectLifetime(s,replacement)}
  const isTemper=what===channel, laterValue=isTemper?effective(state):resolveGearMechanisms(state)[key]
  steps.push({kind,field,from,to:target,channel:what,price,
   short:{stones:Math.max(0,price.stones-s.spiritStones),essence:Math.max(0,price.essence-s.relicEssence)},
   needsUse:false,effectiveNow:wearing&&laterValue>(isTemper?active:kit),laterValue})
 }
 if(channel&&!personal)add('enhance',3,channel)
 if(channel&&personal&&o.stars<5)add('star',o.stars+1,channel)
 // Use the actual rank reader; list only the FIRST change of each route. A high ability from an idle
 // donor, a matching second item, or an already-completed warming route can mask the kit delta.
 for(let n=o.stars+1;n<=5;n++)if(sourceRank(n,o.spirit)>intrinsic){add('star',n,key);break}
 for(let n=1;n<=6;n++)if(25*n*n>o.spirit&&sourceRank(o.stars,25*n*n)>intrinsic){add('warmth',25*n*n,key);break}
 return {objectId,species,wearing,next:steps.find(x=>x.effectiveNow&&(x.kind!=='warmth'))??steps.find(x=>x.effectiveNow)??null,steps,
  effects26:rows,mechanism:{key,intrinsic,kit},personal:{channel,value:personal,active,represented:wearing}}
}
