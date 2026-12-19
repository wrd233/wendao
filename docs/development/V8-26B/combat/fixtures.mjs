// Reuse the real multigenerational rites and accepted Store fixtures. No historical entitlement is assigned here.
import assert from 'node:assert/strict'
import {E,commands,get,plan,reset,snapshot,tx,field,now,sha} from '../../V8-24B/combat/fixtures.mjs'
import {world,make} from '../../V8-25B/battle/recipes.mjs'
export {E,get,plan,reset,snapshot,tx,field,now,sha}
export const wood='old:relic_wooden_sword'
export const sources={
 'silk-recall':'relic_silk_sword','iron-set':'relic_iron_cleaver','seal-pin':'relic_earth_seal',
 'mirror-turn':'relic_water_mirror','gourd-cache':'relic_venom_gourd','robe-answer':'relic_jiuxiao_armor'}
export const shape={payload:'thunder',trigger:'outward',aim:'crowd',branches:1,tether:false,hold:0}
export const cmd=(kind,extra={})=>({type:'study',action:{kind,objectId:wood,...extra}})
export const wallet=s=>[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0,s.herbs.corrosive_vine??0]
export const oOf=s=>s.relicLifetime.items.find(o=>o.id===wood)
export function commonStudy26(n=3){
 const b=world()
 // Additional high-floor controlled loot is explicitly marked; the separate seed-17 F1–31 acquisition
 // audit obtains every one of the same species from actual accepted rewards.
 const s={...b,...E.collectRelics(b,Object.values(sources).filter(id=>!b.ownedRelics.includes(id)),{
   source:'unknown',sourceId:'controlled-wardrobe',eventKey:'v826-combat-bench'})}
 const recipe={name:'shared-'+n,sp:'wooden_sword',form:'sword',stance:'A',count:n,active:n,
              shape:{...shape,payload:n?'thunder':'native'}}
 const start=make(s,recipe).s
 const mark=commands.length
 const sourceIds={}
 for(const [key,species] of Object.entries(sources)){
  const donor=E.listOriginals23().items.find(o=>o.species===species&&o.holder==='self'&&o.phase==='body');assert(donor,species)
  sourceIds[key]=donor.id;tx(cmd('learn',{sourceId:donor.id,fit:true}))
 }
 tx(cmd('unfit'))
 const paid=snapshot(),cost=wallet(start).map((x,i)=>x-wallet(paid)[i])
 assert.deepEqual(cost,[288,24,0,0]);assert.equal(oOf(paid).scars.filter(x=>x.choice==='taken').length,n)
 return {start,paid,sourceIds,commands:commands.slice(mark),cost}
}
export function fitted(paid,key){
 reset(paid)
 if(key!=='off')tx(cmd('fit',{key}))
 const s=snapshot()
 assert.deepEqual(wallet(s),wallet(paid));return s
}
