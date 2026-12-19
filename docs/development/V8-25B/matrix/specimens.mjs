// Sealed synthetic V21 comparison lab; no storage/user account. No edits to hostile/player combat stats.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {specs,ids,sha} from './protocol.mjs'
const fixtures=process.env.MATRIX_ENGINE_ROOT?pathToFileURL(resolve(process.env.MATRIX_ENGINE_ROOT,'docs/development/V8-24B/combat/fixtures.mjs')):new URL('../../V8-24B/combat/fixtures.mjs',import.meta.url)
export const F=await import(fixtures)
export const {E,now,reset,common,get,life,tx,wear,snapshot,plan}=F
const gold=s=>[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0,s.herbs.corrosive_vine??0]
export function specimens(tier,mode){
 assert(!globalThis.localStorage);Date.now=()=>now;Math.random=E.seededRandom(250010)
 const world=common(),local=new Map(),records=[]
 // Same cap at fork and same explicitly controlled character, rank, donors, body and F1 spoils.
 world.spiritStones=tier===0?18:126;world.relicEssence=9
 world.herbs={...world.herbs,green_spirit_grass:1,corrosive_vine:0}
 reset(world);const original=wear('wooden_sword')
 if(E.readLifetime(get()).contract!==original)life('bind',original)
 for(let i=0;i<tier;i++)tx({type:'growth',action:{kind:'enhance',objectId:original}})
 const funded=snapshot(),openingWallet=gold(funded),originalBefore=E.resolveOriginal(E.readLifetime(funded),original)
 // Exact same counterfactual initial state. Observed inherited rights are not free synthetic lightning.
 assert.equal(originalBefore.scars.length,9);assert.equal(originalBefore.innate,'ordinary')
 for(const b of specs){
  reset(funded);const start=gold(get()),since=F.commands.length,id=original
  const rites=originalBefore.scars.map(v=>v.id),accrued=b.take??9
  for(let i=0;i<rites.length;i++)life(i<accrued?'take':'decline',id,{rite:rites[i]})
  if(b.plus)tx({type:'growth',action:{kind:'enhance',objectId:id}})
  const shape=b.shape?{...b.shape}:null
  if(mode==='pre'&&shape)delete shape.edge
  if(shape)tx({type:'forge',id,shape,sourceIds:rites.slice(0,b.count??0)})
  const s=snapshot(),o=E.resolveOriginal(E.readLifetime(s),id),p=plan(b.form??'sword',b.stance??'A'),ap=E.swordForms(s)[E.inkForms[p.form]]
  assert(ap.learned&&(p.stance!=='B'||ap.second))
  const fits=E.makeHordeSetup(s,p,1).living?.find(x=>x.objectId===id&&!x.source),remaining=gold(s)
  assert.equal(o.scars.filter(x=>x.choice==='taken').length,accrued)
  assert.equal(fits?.sources.length??0,b.count??0)
  if(shape?.edge)assert.equal(fits.shape.edge,shape.edge,'new wedge not physically installed')
  assert(E.RELIC_MAP[o.species].rarity==='rare'&&o.id===original&&o.innate==='ordinary')
  assert(remaining.every(n=>n>=0));const spent=start.map((v,i)=>v-remaining[i])
  if(ids.includes(b.id)||b.id==='unwedged')assert.deepEqual(spent,[18,9,1,0])
  if(b.id.startsWith('installed'))assert.deepEqual(spent,[18,9,0,0])
  const entry={id:b.id,tier,original:o.id,species:o.species,grade:E.RELIC_MAP[o.species].rarity,innate:o.innate,p,shape:fits?.shape??null,
   sources:fits?.sources??[],taken:accrued,enhancement:o.enhance??0,realm:s.realmIndex,start,spent,remaining,ledger:s.relicLifetime.slots,
   input:sha(s),commands:F.commands.slice(since),save:JSON.parse(E.serializeSave(s,now))}
  local.set(b.id,{g:s,p,entry});records.push(entry)
 }
 return {local,records,openingWallet,root:sha(funded)}
}
