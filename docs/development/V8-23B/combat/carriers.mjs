// Per-original wear and production trait matrix. A constructed veteran controls access and stock; nothing here grants the UI a reward.
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
const e=await engine(`
export * from './src/engine/natalCraft/lifetime/core';export * from './src/engine/natalCraft/lifetime/actions';
export * from './src/engine/natalCraft/growth/index';export * from './src/engine/natalCraft/combat/formalForge';
export * from './src/data/natalCraft/lifetimeGrowth/templates';export {relicTrail,readLiveRelics} from './src/engine/towerInk/lifetime';
export {browserInputs} from './docs/development/V8-21B/fixtures/browser-inputs';
export {grantTreasure} from './src/engine/gachaEngine';
`)
const out=process.argv[2];if(!out)throw Error('Pass an external evidence directory')
await mkdir(out,{recursive:true})
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const txt=(name,data)=>writeFile(join(out,name),JSON.stringify(data,null,2)+'\n')
const now=1997000000000
function patch(s,r){assert(r.ok,r.reason);return {...s,...r.patch}}
function initial(id) {
 const s=e.createInitialState(812,e.seededRandom(69));Object.assign(s,{realmIndex:6,bestTowerWave:110,towerPeakWave:110,
  spiritStones:1e6,relicEssence:8000,spirit:3000,herbs:{...s.herbs,green_spirit_grass:500,corrosive_vine:500,
    jade_dew_orchid:500,scorpion_grass:500,crimson_ginseng:500},daoTiers:{gear_soul:4}})
 const gained=e.grantTreasure(s,{kind:'relic',itemId:id,rarity:e.RELIC_MAP[id].rarity},
   {source:'arena',sourceId:'mo_xuanji',eventKey:'synthetic-matrix-entrance:'+id})
 Object.assign(s,gained.nextState);return s
}
const rows=[],shapes=[]
for(const [species,traits] of Object.entries(e.stocks)){
 const matched=species==='relic_iron_cleaver'?'blade':'sword'
 for(const target of traits){
  let s=initial(species),actual,receipt
  for(let i=0;i<13&&!actual;i++){
   const r=e.applyGrowth(s,{kind:'smith',species,method:'directed',target,keep:'all'});s=patch(s,r)
   const found=s.relicLifetime.items.find(o=>o.species===species&&o.innate===target)
   if(found){actual=found.id;receipt=r.receipt}
  }
  assert(actual,'targeted stock not found within paid guaranteed path')
  s=patch(s,e.applyLifetime(s,{kind:'equip',id:actual}))
  assert.equal(s.relicLifetime.slots[e.RELIC_MAP[species].slot],actual)
  const req={floor:76,plan:{form:matched,stance:'B',auto:true}}
  const r=e.replayTower(s,req),ev=r.trace.filter(ev=>ev.objectId===actual)
  const h=ev.filter(x=>x.phase==='hit'),f=ev.find(x=>x.phase==='launch')
  assert(f&&h.length,species+':'+target+' did not trigger a real impact')
  const sum=x=>x.phase==='hit'&&x.amount>0
  rows.push({species,target,actual,receipt,context:req,worn:s.equippedBySlot,source:s.relicLifetime.items.find(o=>o.id===actual)?.source,
   outcome:r.result.reason,ticks:r.result.ticks,firstWindup:f.tick,firstImpact:h[0].tick,hits:h.length,miss:ev.filter(x=>x.phase==='miss').length,
   hp:r.result.hp,remaining:r.result.enemyHp,nativeHash:hash(r.log),authorizedHash:hash(r.trace),examples:ev.filter(sum).slice(0,2)})
 }
 const pair=rows.filter(x=>x.species===species);assert(new Set(pair.map(x=>x.authorizedHash)).size>=2)
 assert(new Set(pair.map(x=>x.nativeHash)).size>=2,'shape had no distinguishing combat results')
}
const robe='relic_jiuxiao_armor';let carrier=initial(robe)
const book=e.readLifetime(carrier),owned=book.items.find(o=>o.species===robe);assert(owned)
// Use mark is an explicit late-game fixture for this isolated shield sample. Raw guard + independent matched control are measured.
owned.used=1;carrier=patch({...carrier,...e.projectLifetime(carrier,book)},e.applyLifetime({...carrier,...e.projectLifetime(carrier,book)},{kind:'equip',id:owned.id}))
carrier=patch(carrier,e.applyLifetime(carrier,{kind:'bind',id:owned.id}))
const req={floor:85,plan:{form:'sword',stance:'A',auto:false}}
const native=e.replayTower(carrier,req)
assert(native.log.some(h=>h.kind==='来'&&h.actual>0))
const shape={trigger:'rebound',payload:'native',aim:'origin',branches:0,tether:false,hold:0}
carrier=patch(carrier,e.confirmForge23(carrier,e.quoteForge23(carrier,owned.id,shape,'robe'),true))
const dressed=e.replayTower(carrier,req),echo=dressed.trace.filter(e=>e.phase==='launch')
assert(echo.length>0)
for(const launch of echo)assert(dressed.log.some(h=>h.tick===launch.tick&&h.kind==='来'&&h.source===launch.target&&h.damage>0))
assert(dressed.trace.some(e=>e.phase==='hit'&&e.amount>0))
assert(dressed.log.some(h=>h.kind==='反震'&&h.actual>0),'existing armour mechanism must not disappear')
assert(!native.trace.some(e=>e.mechanism==='衣纹原性'))
await txt('carriers.json',{rows,robe:{actual:owned.id,source:owned.source,coreNativeRetaliations:native.log.filter(h=>h.kind==='反震').length,
 fittedRetaliations:dressed.log.filter(h=>h.kind==='反震').length,fittedSeparateLaunches:echo.length,
 firstContact:dressed.trace.find(e=>e.phase==='hit'),native:native.result,fitted:dressed.result,
 nativeTrace:native.log,fittedTrace:dressed.log,relicTrail:dressed.trace}})
console.log(JSON.stringify({traits:rows.length,checks:rows.map(x=>[x.species,x.target,x.firstImpact,x.hits]),robe:echo.length}))
