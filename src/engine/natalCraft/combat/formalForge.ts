// Production transaction, consumed through the Store's save-epoch/battle/write guard.
// Neither quote nor preview changes a save, advances its random source or issues combat rights.
import type { GameState } from '../../../types/game'
import { rememberOriginal24 } from '../lifetime/journal'
import { noteMemory26 } from '../lifetime/memory26'
import { readLifetime, resolveOriginal } from '../lifetime/core'
import type { Original23 } from '../lifetime/types'
import { buildFor23,forgeAuthority23,forgeGeometry23,readFittedBuild } from './fitted'
import { canonicalShape23,forgeKey23,sameForge23,sameHousing24,type FittedShape23 } from './forgeSemantic'
import type { Shape } from './shaping'

export interface QuoteForge23 {
  readonly ok:boolean;readonly reason?:string;readonly requestId:string;readonly object:string;readonly reference:string
  readonly shape:Shape;readonly sources:readonly string[];readonly autoSources:boolean
  readonly fingerprint:string;readonly cost:Readonly<Record<string,number>>;readonly prior:FittedShape23|null
}
export type ForgeResult23={ok:true;patch:Partial<GameState>;duplicate:boolean}|{ok:false;reason:string}
export const activeForge23=(s:GameState,id?:string)=>{
  const build=readFittedBuild(s);return build&&(!id||id===build.objectId)?build:null
}
function accepted(o:Original23|undefined){return o?.scars.filter(x=>x.choice==='taken').map(x=>x.id).sort()??[]}
function price(a:Shape){
  const cost:Record<string,number>={}
  if(a?.branches)cost.green_spirit_grass=a.branches
  if(a?.tether)cost.corrosive_vine=1
  return cost
}
export function quoteForge23(s:GameState,reference:string,shape:Shape,requestId:string,sourceIds?:readonly string[]):QuoteForge23 {
  const b=readLifetime(s),o=resolveOriginal(b,reference)??undefined, rights=accepted(o)
  const sources=Array.isArray(sourceIds)?[...sourceIds].sort():sourceIds===undefined&&shape?.payload==='thunder'?rights:[]
  const prior=o?.installed??null
  // Legacy projection may repair a species-only load. Once an instance ledger exists,
  // a contradictory holder/slot/bond must NEVER be silently repaired into a paid quote.
  const recorded=s.relicLifetime,raw=recorded?.items.find(x=>x.id===o?.id)
  const conflict=recorded?(raw?forgeAuthority23(s,recorded,raw):'unrecorded-original'):null
  const problem=o?forgeGeometry23(o.species,shape,sources):'unknown-or-ambiguous'
  const same=!!(prior&&!problem&&sameForge23(prior,{shape,sources}))
  const cost=problem||prior&&sameHousing24(prior,{shape,sources})?{}:price(shape)
  const reason=!requestId?.trim()||requestId.length>160?'invalid-request':
    sourceIds!==undefined&&!Array.isArray(sourceIds)?'bad-source':
    !o?'unknown-or-ambiguous':
    conflict??forgeAuthority23(s,b,o)??problem??
    (sources.some(id=>!rights.includes(id))?'source-not-taken':
    (s.tribulation||s.ascensionTrial||s.refiningTrial||s.pendingRelicRoll?.relicId===o.species)?'pending-work':
    same?'unchanged':
    shape.tether&&!b.methods.includes('silk-tether')?'unlearned':
    Object.entries(cost).some(([id,n])=>!Number.isSafeInteger(s.herbs[id]??0)||(s.herbs[id]??0)<n)?'material':undefined)
  const terms=problem?null:forgeKey23({shape,sources})
  const fingerprint=JSON.stringify([requestId,reference,o?.id,s.reincarnationCount,s.ascensionCount,
    b.rev,b.contract,o?.owner,o?.holder,o?.form,o?.used,o?.name,rights,b.methods.slice().sort(),
    terms,prior&&forgeKey23(prior),Object.entries(cost).map(([id,n])=>[id,n,s.herbs[id]??0]),reason??null])
  return {ok:!reason,reason,requestId,reference,object:o?.id??reference,shape:problem?structuredClone(shape):canonicalShape23(shape),
    sources,autoSources:sourceIds===undefined,prior:prior&&structuredClone(prior),cost,fingerprint}
}
export function confirmForge23(s:GameState,q:QuoteForge23,deliberate:boolean):ForgeResult23 {
  if(!deliberate)return {ok:false,reason:'not-confirmed'}
  if(!q.ok)return {ok:false,reason:q.reason??'invalid-request'}
  const now=quoteForge23(s,q.reference,q.shape,q.requestId,q.autoSources?undefined:q.sources)
  // Even an identical old receipt cannot reinstall A after an intervening choice B. A freshly
  // requested A is a legitimate replacement of B. Neither path refunds previous embroideries.
  if(now.fingerprint!==q.fingerprint||!now.ok||now.object!==q.object||
    forgeKey23(now)!==forgeKey23(q)||JSON.stringify(Object.entries(now.cost).sort())!==JSON.stringify(Object.entries(q.cost).sort()))return {ok:false,reason:now.reason??'requote'}
  const b=readLifetime(s),o=b.items.find(x=>x.id===now.object)
  if(!o)return {ok:false,reason:'unknown-or-ambiguous'}
  const herbs={...s.herbs}
  for(const [k,n] of Object.entries(now.cost))herbs[k]=(herbs[k]??0)-n
  o.installed={shape:canonicalShape23(now.shape),sources:[...now.sources]}
  const shape=o.installed.shape
  const terms=[shape.trigger,shape.aim,shape.route??'sealed',shape.timing??'steady',now.sources.length,...(shape.edge?[shape.edge]:[])].join(':')
  rememberOriginal24(o,s,'forge',terms)
  noteMemory26(o,s,'forge',{terms})
  return {ok:true,duplicate:false,patch:{herbs,relicLifetime:{...b,rev:b.rev+1}}}
}
// The output is explicitly a simulator candidate, never a persisted fitted plan. Missing source
// rights are not invented. Isolated callers can display the actual reasons before prospective play.
export function previewForge23(s:GameState,reference:string,shape:Shape,sourceIds?:readonly string[]) {
  const q=quoteForge23(s,reference,shape,'preview',sourceIds)
  const b=readLifetime(s),o=resolveOriginal(b,reference)
  const valid=o&&o.owner==='self'&&o.holder==='self'&&o.phase==='body'&&o.form===o.species&&!forgeGeometry23(o.species,shape,q.sources)&&
    q.sources.every(id=>accepted(o).includes(id))
  return {previewOnly:true as const,reason:q.reason,object:q.object,cost:q.cost,
    build:valid?{...buildFor23(o,canonicalShape23(shape),q.sources),signature:'trial:'+o.id}:null}
}
