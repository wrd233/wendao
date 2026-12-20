// All prices and confirmations below are laboratory candidates. No V21 write, save key, or gameplay import.
import type { GameState } from '../../../types/game'
import { headOf,participantForBattle,readCraftFacts,readPersonMethods } from '../identity/index'
import type { Ledger } from '../identity/types'
import { checkBuild,previewShape,type CraftBuild,type Shape } from './shaping'
import { replayTower,type ReplayRequest } from './replay'
import { canonicalShape23, forgeKey23, sameForge23 } from './forgeSemantic'

const herbs=['green_spirit_grass','corrosive_vine'] as const
type Amounts=Record<string,number>
interface Binding { readonly object:string; readonly madeBy:string; readonly build:CraftBuild; readonly debited:Amounts }
interface Entry {id:string; who:string; object:string; shape:Shape; fingerprint:string; before:Binding|null; after:Binding}
export interface Workshop {
  schema:'natal-shapes/1'; scope:string; budget:Amounts; spent:Amounts
  items:Record<string,Binding>; log:Entry[]
}
export function openWorkshop(s:GameState,l:Ledger):Workshop {
  const budget:Amounts={}
  for(const id of herbs){const n=s.herbs[id]??0;if(!Number.isSafeInteger(n)||n<0)throw Error('材料数有误');budget[id]=n}
  return {schema:'natal-shapes/1',scope:l.header.scope,budget,spent:{},items:{},log:[]}
}
export function shapeFromLedger(s:GameState,l:Ledger,who:string,object:string,shape:Shape,prior?:CraftBuild){
  return previewShape(s,participantForBattle(l,s,object,who)?readCraftFacts(l,object):null,who,readPersonMethods(l,who),shape,prior)
}
export interface ShapeProposal {id:string;who:string;object:string;shape:Shape;fingerprint:string;prior:CraftBuild|null; cost:Amounts; gain:CraftBuild|null; issues:readonly string[]}
export function quoteShape(s:GameState,l:Ledger,w:Workshop,who:string,object:string,choice:Shape,id:string):ShapeProposal {
  const prior=(Object.hasOwn(w.items,object)?w.items[object]?.build:null)??null
  const v=shapeFromLedger(s,l,who,object,choice,prior??undefined)
  const rights=readCraftFacts(l,object)?.activeThunderSources??[]
  // A shape already installed is not a purchase, even when its last herb has been used.
  const same=!!(prior && (v.ok || v.issues.every(x=>x==='material')) &&
    sameForge23(prior,{shape:choice,sources:choice.payload==='thunder'?rights:[]}))
  const issues:string[]=same?['unchanged']:v.ok?[]:[...v.issues]
  const cost=same?{}:v.required
  if(l.header.scope!==w.scope||!id.trim()||id.length>160)issues.push('scope-or-key')
  if(w.log.some(x=>x.id===id))issues.push('key-used')
  for(const [herb,n] of Object.entries(cost)){
    if((w.budget[herb]??0)-(w.spent[herb]??0)<n)issues.push('spent:'+herb)
  }
  // Fingerprints also bind ownership, branch and live resources. A canonical material quote must not
  // confuse a transaction reordering with a changed material, source right, target, or transaction.
  const workshopHead=w.log.map(entry=>[entry.id,entry.who,entry.object,forgeKey23(entry.after.build),entry.after.debited])
  const fingerprint=JSON.stringify([w.scope,workshopHead,headOf(l),who,object,id,
    choice ? [choice.payload,choice.trigger,choice.aim,choice.hold,choice.branches,choice.tether,choice.route??'sealed',choice.timing??'steady',...(choice.edge?[choice.edge]:[])] : null,
    prior&&forgeKey23(prior),v.ok?[v.build.signature,forgeKey23(v.build)]:null,
    cost,herbs.map(k=>[s.herbs[k]??0,w.budget[k],w.spent[k]??0]),issues])
  return {id,who,object,shape:v.ok?canonicalShape23(choice):structuredClone(choice),fingerprint,prior,cost:{...cost},gain:v.ok?v.build:null,issues}
}
export type BindResult={ok:true;workshop:Workshop;duplicate:boolean}|{ok:false;workshop:Workshop;reason:string}
export function confirmShape(s:GameState,l:Ledger,w:Workshop,q:ShapeProposal,consent:{scope:string;who:string;deliberate:boolean},commit?:(before:Workshop,after:Workshop)=>boolean):BindResult{
  const no=(reason:string):BindResult=>({ok:false,workshop:w,reason})
  if(!consent.deliberate||consent.scope!==l.header.scope||w.scope!==l.header.scope||consent.who!==q.who)return no('not-confirmed')
  const done=w.log.find(x=>x.id===q.id)
  if(done)return done.fingerprint===q.fingerprint && done.who===q.who && done.object===q.object && q.shape &&
    sameForge23(done.after.build,{shape:q.shape,sources:done.after.build.sources})?{ok:true,workshop:w,duplicate:true}:no('key-collision')
  const latest=quoteShape(s,l,w,q.who,q.object,q.shape,q.id)
  if(latest.fingerprint!==q.fingerprint||latest.issues.length||!latest.gain)return no(latest.issues[0]??'stale')
  const after:Binding={object:q.object,madeBy:q.who,build:latest.gain,debited:latest.cost}
  const spent={...w.spent}
  for(const [id,n] of Object.entries(latest.cost))spent[id]=(spent[id]??0)+n
  const successor:Workshop={...w,spent,items:{...w.items,[q.object]:after},
    log:[...w.log,{id:q.id,who:q.who,object:q.object,shape:structuredClone(q.shape),fingerprint:q.fingerprint,
      before:Object.hasOwn(w.items,q.object)?w.items[q.object]:null,after}]}
  try{if(commit&&!commit(w,successor))return no('write-not-committed')}catch{return no('write-not-committed')}
  return {ok:true,duplicate:false,workshop:successor}
}
export function activeShape(s:GameState,l:Ledger,w:Workshop,who:string,object:string):CraftBuild|null{
  const held=readCraftFacts(l,object)
  if(w.scope!==l.header.scope||!held||!participantForBattle(l,s,object,who)||held.form!==held.speciesId||!Object.hasOwn(w.items,object))return null
  const stored=w.items[object].build
  if(!stored||stored.objectId!==object || stored.species!==held.speciesId ||
    !stored.sources.every(src=>held.activeThunderSources.includes(src)))return null
  // Refined paths remain on the original. Do not require a recipient to inherit the maker's method or pay the herb again.
  const checked=previewShape(s,held,who,[],{payload:'native',trigger:stored.shape.trigger,aim:'origin',hold:0,tether:false,branches:0})
  if(!checked.ok)return null
  const value={...stored,person:who,signature:checked.build.signature};checkBuild(s,value);return Object.freeze(value)
}
export function replayBoundTower(s:GameState,l:Ledger,w:Workshop,who:string,object:string,request:Omit<ReplayRequest,'build'>){
  const build=activeShape(s,l,w,who,object)
  if(!build)throw Error('原物不在场、失去炼雷来历或已易形')
  return replayTower(s,{...request,build})
}
