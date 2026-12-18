// node docs/development/V8-23B/growth/audit.mjs [--out /absolute/external/directory]
// Fixed numerical world seeds, not a modified Date clock or a human-recognition/win-rate study.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join,isAbsolute } from 'node:path'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
const root=fileURLToPath(new URL('../../../../',import.meta.url)),out=process.argv[2]==='--out'?process.argv[3]:undefined
if(out&&!isAbsolute(out))throw Error('use an absolute external output path')
if(out)await mkdir(out,{recursive:true})
const r=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`
export * from './src/engine/natalCraft/growth'
export * from './src/engine/natalCraft/growth/battle'
export * from './src/engine/natalCraft/growth/smith'
export * from './src/engine/natalCraft/lifetime/core'
export * from './src/engine/natalCraft/lifetime/actions'
export * from './src/engine/natalCraft/combat/formalForge'
export * from './src/store/natalCraft'
export {useGameStore} from './src/store/useGameStore'
export {relicTrail} from './src/engine/towerInk/lifetime'
export {collectRelics} from './src/engine/equipmentCollection'
export {gearSlots,activeGearSets} from './src/engine/gearSetEngine'
export {RELIC_MAP,RELICS} from './src/data/relicsAndTechniques'
export {serializeSave,parseSave,createInitialState} from './src/engine/saveEngine'
export {seededRandom} from './src/utils/random'
export {makeHordeSetup,openInkFloor} from './src/engine/towerFusion'
export {runInkDuel,createArena,stepArena} from './src/engine/towerInk'
export {browserInputs,fixtureTime} from './docs/development/V8-21B/fixtures/browser-inputs'
export {drawTreasurePool} from './src/engine/gachaEngine'
export {calculateOfflineProgress} from './src/engine/offlineEngine'
 `},target:'node24',bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent',define:{'import.meta.env.DEV':'false'}})
const e=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'))
const sha=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
const put=async(k,v)=>out&&writeFile(join(out,k),JSON.stringify(v,null,2)+'\n')
const wood='relic_wooden_sword',high='relic_roaring_sword',plan={form:'sword',stance:'A',auto:true}
const tr=(s,cmd)=>{const a=e.applyGrowth(s,cmd);assert(a.ok,JSON.stringify(a));return [{...s,...a.patch},a.receipt]}
const map=e.catalogueFit();assert.equal(map.length,49);await put('catalogue-49.json',map)
const distribution=[],extremes={}
for(const block of ['tuning','unseen']){
 const ledger={field:[],directed:[]}
 for(let i=0;i<200;i++){
  const seed=(block==='tuning'?47717:98124577)+Math.imul(i,2654435761)
  const raw={...e.createInitialState(812,e.seededRandom(seed)),realmIndex:2,spiritStones:960,herbs:{green_spirit_grass:24}}
  for(const method of ['field','directed']){
   let s=structuredClone(raw);const n=method==='field'?24:12,counts={},records=[];let kept=0,twin=0,first=0
   for(let i=0;i<n;i++){
    let a;[s,a]=tr(s,{kind:'smith',species:wood,method,keep:'special',...(method==='directed'&&{target:'twin'})})
    counts[a.trait]=(counts[a.trait]??0)+1;kept+=+(a.target!==null)
    if(a.trait==='twin'){twin++;first||=i+1}
    records.push({n:a.serial,stock:a.trait,oid:a.target,rebate:a.essenceReturned})
   }
   assert.equal(s.spiritStones,0);assert.equal(s.herbs.green_spirit_grass,0)
   assert.equal(e.readLifetime(s).items.length,kept+1);if(method==='directed')assert(twin>0)
   const compact={seed,method,counts,kept,twin,first,essence:s.relicEssence,seq:s.relicLifetime.seq}
   ledger[method].push(compact)
   const ext=method==='field'&&!first?'field-none':method==='directed'&&first===12?'directed-last':method==='directed'&&first===1?'directed-first':''
   if(ext&&!extremes[ext])extremes[ext]={compact,input:JSON.parse(e.serializeSave(raw,812)),transactions:records,after:JSON.parse(e.serializeSave(s,812))}
  }
 }
 const totals=Object.fromEntries(Object.entries(ledger).map(([k,rows])=>[k,{
  worlds:rows.length,medianNew:rows.map(x=>x.kept).sort((a,b)=>a-b)[100],twins:rows.reduce((a,x)=>a+x.twin,0),
  gotTarget:rows.filter(x=>x.twin).length,firstMinimum:Math.min(...rows.map(x=>x.first||Infinity)),firstMaximum:Math.max(...rows.map(x=>x.first))}]))
 assert(totals.directed.gotTarget>totals.field.gotTarget);distribution.push({block,...totals})
 await put('distribution-'+block+'.json',ledger)
}
assert(extremes['field-none']&&extremes['directed-last']&&extremes['directed-first'])
await put('extreme-examples.json',extremes)
// A fresh Node process has no real storage. Keep real Store control and genuine game payments, then encode/parse
// with V21. The browser evidence separately proves the real browser writer. Never open live or user data.
assert.equal(typeof window,'undefined')
const t=e.fixtureTime,read=e.useGameStore.getState,store=e.useGameStore
const cleaned=s=>{const raw=e.serializeSave(s,t),parsed=e.parseSave(raw,t);assert(parsed,'V21 roundtrip');return parsed}
const stable=s=>{const v=cleaned(s);v.logs=[];return v}
function reset(s){store.setState({...structuredClone(s),saveStatus:'ready',saveEpoch:(read().saveEpoch||0)+1,saveNow:()=>{}})}
function tx(request){
 const q=e.previewOriginalAction23(request);if(!q.ok)return q
 const ct=e.commitOriginalAction23(q.ticket,{deliberate:true})
 if(!ct.ok)return ct
 const duplicate=e.commitOriginalAction23(q.ticket,{deliberate:true})
 assert(duplicate.ok&&duplicate.duplicate,'same ticket charged twice')
 return {ok:true,receipt:ct.receipt??null}
}
function witness(){
 const opening=read().beginInk(plan,1);assert(opening,'open fixed floor 1');assert(read().launchInk(opening))
 const res=e.runInkDuel(opening);assert(read().settleInk(opening,res),'official tower rejected')
 const book=e.readLifetime(read());const id=book.slots.weapon
 assert(book.items.find(o=>o.id===id)?.used>=1,'formal paid fit requires actual run')
 return {id,won:res.won,ticks:res.ticks,eligible:book.items.find(o=>o.id===id).used}
}
function fight(s,floors){
 return floors.map(floor=>{
  const setup=e.makeHordeSetup(s,plan,floor),r=e.runInkDuel(setup),a=e.createArena(setup)
  while(a.status==='running')e.stepArena(a)
  return {floor,enterable:e.openInkFloor(s,floor),enemy:setup.enemy.name,t: r.ticks,hp:r.hp,won:r.won,r:r.reason,
   attack:setup.player.attack,firstHit:a.log.find(h=>h.target&&h.actual>0)?.tick,live:sha(a.log),
   links:setup.living?.flatMap(x=>x.link?[x.link]:[])??[],hits:a.log.length,setup:sha(setup),tape:r.tape}
 })
}
function baseWorld(realm){
 const s=realm>=4?e.parseSave(e.browserInputs().gold,t):e.createInitialState(t,e.seededRandom(47))
 // Public synthetic checkpoint: only the realm, access and current purses are changed. Individual experience is not invented.
 // High-grade alternative in late samples was already held in the research V21; unavailable early is retained as a result.
 s.realmIndex=realm;s.unlockedSystems=[...new Set([...s.unlockedSystems,'combat',...(realm>=2?['market']:[])])]
 s.daoTiers=realm>=6?{...s.daoTiers,gear_soul:4}:s.daoTiers
 s.bestTowerWave=realm===0?0:realm===2?9:realm===4?39:62
 s.battlePillSlots=[null,null];s.towerAuto.enabled=false;s.alchemy.autoCraft=false
 reset(s);const original=e.readLifetime(read()).items.find(o=>o.species===wood&&o.phase==='body')
 assert(original)
 if(read().equippedBySlot.weapon!==wood){const x=tx({type:'life',action:{kind:'equip',id:original.id}});assert(x.ok,x.reason)}
 const validation=witness();assert(validation.eligible)
 return {source:stable(read()),validation}
}
const budgets=[],transactions=[],fullInputs=[]
const caps=[
 {id:'early',realm:0,stones:75,essence:0,spirit:10,seconds:120,floors:[1,2,5]},
 {id:'foundation',realm:2,stones:800,essence:26,spirit:120,seconds:600,floors:[4,5,10]},
 {id:'reference-6800',realm:4,stones:6800,essence:80,spirit:260,seconds:1800,floors:[35,40,41]},
 {id:'late',realm:6,stones:24000,essence:245,spirit:620,seconds:3600,floors:[40,61,62]}]
for(const cap of caps){
 const {source,validation}=baseWorld(cap.realm),start={...source,spiritStones:cap.stones,relicEssence:cap.essence,spirit:cap.spirit}
 // The available clock is a ceiling, NOT an immediate currency. Do not credit arbitrary offline time twice.
 fullInputs.push({cap,validation,start:JSON.parse(e.serializeSave(start,t))})
 for(const label of ['keep-material','old-only','stable-reinforcement','try-high','free-ward']){
  reset(start);const b=e.readLifetime(read()),id=b.slots.weapon,steps=[]
  const action=(kind,x={})=>{const req={type:'growth',action:{kind,objectId:id,...x}},outcome=tx(req);steps.push({req,outcome});return outcome.ok}
  if(label==='stable-reinforcement')for(let i=0;i<5&&action('enhance');i++);
  if(label==='old-only'){
   for(let i=0;i<4&&action('star');i++);
   for(let i=0;i<2&&action('enhance');i++);
   action('quality');for(let i=0;i<10&&action('refine');i++);
  }
  if(label==='try-high'){
   let target=b.items.find(o=>o.species===high&&o.phase==='body')
   if(!target&&cap.realm>=2){
    const random=e.seededRandom(33007);let calls=0
    while(read().spiritStones>=300&&calls<10&&!target){
      const paid=e.drawTreasurePool(stable(read()),1,'stones',random);if(!paid)break
      // This isolated economic branch alone applies the native gacha result; only real grants can be selected.
      store.setState(paid.nextState);calls++;steps.push({grant:paid.items.map(o=>[o.itemId,o.rarity]),cost:300})
      target=e.readLifetime(read()).items.find(o=>o.species===high&&o.phase==='body')
    }
   }
   const req={type:'life',action:{kind:'equip',id:target?.id??high}}
   steps.push({req,outcome:target?tx(req):{ok:false,reason:'target-not-obtained'}})
  }
  if(label==='free-ward'){
   const req={type:'life',action:{kind:'bind',id}};steps.push({req,outcome:tx(req)})
   const forge={type:'forge',id,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}}
   steps.push({req:forge,outcome:tx(forge)})
  }
  const end=stable(read()),spent={stones:start.spiritStones-end.spiritStones,essence:start.relicEssence-end.relicEssence,spirit:start.spirit-end.spirit,
   seconds:0,herbs:Object.fromEntries(Object.keys(start.herbs).map(k=>[k,start.herbs[k]-(end.herbs[k]??0)]).filter(x=>x[1]))}
  assert(spent.stones<=cap.stones&&spent.essence<=cap.essence&&spent.spirit<=cap.spirit)
  const battles=fight(end,cap.floors)
  budgets.push({cap:cap.id,label,start:sha(start),spent,steps,battles});transactions.push({cap:cap.id,label,before:sha(start),after:JSON.parse(e.serializeSave(end,t))})
 }
}
await put('budget-before.json',fullInputs);await put('budget-after-and-costs.json',transactions);await put('budget-20x3.json',budgets)
const quality=[]
for(const species of [wood,high]){
 const s={...e.parseSave(e.browserInputs().gold,t),spiritStones:6800,relicEssence:80}
 reset(s);const list=e.listOriginals23(),o=list.items.find(x=>x.species===species&&x.holder==='self')
 assert(o,'original held by public gold fixture')
 if(list.slots.weapon!==o.id)assert(tx({type:'life',action:{kind:'equip',id:o.id}}).ok)
 const use=witness(),fractions=[]
 for(const [kind,n] of [['star',2],['enhance',2]])for(let i=0;i<n;i++){const p=tx({type:'growth',action:{kind,objectId:o.id}});if(!p.ok)break;fractions.push(p.receipt)}
 const before=stable(read()),q=e.previewOriginalAction23({type:'growth',action:{kind:'quality',objectId:o.id}})
 assert(q.ok,q.reason);assert.deepEqual(stable(read()),before)
 assert(e.cancelOriginalAction23(q.ticket));assert.deepEqual(stable(read()),before)
 const success=tx({type:'growth',action:{kind:'quality',objectId:o.id}});assert(success.ok,success.reason)
 const after=stable(read()),one=e.readLifetime(before).items.find(x=>x.id===o.id),two=e.readLifetime(after).items.find(x=>x.id===o.id)
 assert.equal(e.originalGrade(two),e.originalGrade(one)+1);assert.equal(one.id,two.id);assert.equal(one.source,two.source);assert.equal(one.innate,two.innate)
 quality.push({species,use,fractions,receipt:success.receipt,before:JSON.parse(e.serializeSave(before,t)),after:JSON.parse(e.serializeSave(after,t)),
 battlesBefore:fight(before,[35,40]),battlesAfter:fight(after,[35,40])})
}
await put('quality-paid-pairs.json',quality)
// Controlled equal-capacity wardrobe: inventory, forged traits, costs and enemy seed are identical
// across all three choices. Items from the catalogue fixture are explicitly supplied, not claimed as drops.
const sets=['relic_cloud_sword','relic_qingming_robe','relic_qingming_case','relic_qingming_mark']
const mirror='relic_water_mirror',cleaver='relic_iron_cleaver',seal='relic_earth_seal'
const forms=[{form:'sword',stance:'A',auto:true},{form:'blade',stance:'B',auto:true},{form:'sword',stance:'A',auto:false}]
const floors=[5,35,40,41,61,62,75,80,85,90,100],mixes=[],mixInputs=[]
for(const [which,src,one,dst,two] of [['storm-redirect',wood,'storm-knot',mirror,'far'],['wood-ward',wood,'stout',mirror,'near'],['ground-seal',cleaver,'anvil',seal,'field']]){
 const s={...e.parseSave(e.browserInputs().gold,t),realmIndex:6,bestTowerWave:99,daoTiers:{gear_soul:4},spiritStones:1920,
  herbs:{green_spirit_grass:24,crimson_ginseng:24,jade_dew_orchid:24,scorpion_grass:24},battlePillSlots:[null,null]}
 const catalog=e.collectRelics(s,[...new Set([...sets,src,dst])])
 reset({...s,...catalog})
 const bills=[],ids=[]
 for(const [species,target] of [[src,one],[dst,two]]){
  for(let pos=0;pos<12;pos++){
   const x=tx({type:'growth',action:{kind:'smith',species,target,method:'directed',keep:'special'}});assert(x.ok,x.reason)
   bills.push(x.receipt);if(x.receipt.target){ids.push(x.receipt.target);break}
  }
 }
 assert.equal(ids.length,2)
 const pool=stable(read()),setIds=sets.map(k=>e.readLifetime(pool).items.find(o=>o.species===k&&e.body23(o)).id)
 mixInputs.push({which,suppliedSpecies:[...new Set([...sets,src,dst])],forgeReceipts:bills,save:JSON.parse(e.serializeSave(pool,t))})
 for(const mode of ['pure-set','pure-link','mixed']){
  reset(pool)
  for(const id of Object.values(e.readLifetime(read()).slots))assert(tx({type:'life',action:{kind:'unwear',id}}).ok)
  const outfit=mode==='pure-set'?setIds:mode==='pure-link'?ids:ids.concat(dst===mirror?[setIds[2],setIds[3]]:[setIds[1],setIds[3]])
  for(const id of outfit){const c=tx({type:'life',action:{kind:'equip',id}});assert(c.ok,JSON.stringify(c))}
  const equipped=stable(read()),links=e.readGrowthBattle(equipped),fixed=e.activeGearSets(equipped).find(k=>k.id==='qingming')
  assert.equal(fixed?.count??0,mode==='pure-set'?4:mode==='mixed'?2:0)
  assert.equal(links.links.includes(which),mode!=='pure-set')
  if(mode!=='pure-set')assert.deepEqual(links.contributors[which],ids)
  assert.equal(equipped.spiritStones,pool.spiritStones);assert.deepEqual(equipped.herbs,pool.herbs)
  for(const control of forms)for(const floor of floors){
   assert(e.openInkFloor(equipped,floor),'no authority to enter this floor')
   const setup=e.makeHordeSetup(equipped,control,floor),r=e.runInkDuel(setup),a=e.createArena(setup)
   while(a.status==='running')e.stepArena(a)
   const trail=e.relicTrail(a),lane=trail.filter(h=>h.source==='link'),trace=a.living?.find(l=>l.spec.link===which)
   const counts=Object.fromEntries([...new Set(lane.map(x=>x.phase))].map(k=>[k,lane.filter(x=>x.phase===k).length]))
   assert((a.livePeak??0)<=9);if(mode==='pure-set')assert.equal(lane.length,0)
   mixes.push({which,mode,control,floor,enemy:setup.enemy.name,offeredSetup:sha(setup),cost:1920-pool.spiritStones,ids:outfit,
    available:e.openInkFloor(equipped,floor),pureSet:fixed?[fixed.count,fixed.two,fixed.four]:null,links:links.links,parties:trace?.spec.parties??[],
    won:r.won,reason:r.reason,ticks:r.ticks,hp:r.hp,attack:setup.player.attack,peak:a.livePeak??0,counts,first:lane.slice(0,3),hits:sha(a.log),routes:sha(trail)})
  }
 }
}
const mixSummary={}
for(const row of mixes){
 const same=mixes.filter(y=>y.which===row.which&&y.floor===row.floor&&JSON.stringify(y.control)===JSON.stringify(row.control))
 const winners=same.filter(y=>y.won),best=Math.min(...winners.map(y=>y.ticks))
 const k=row.which+':'+row.mode
 const n=mixSummary[k]??=[0,0,0]
 if(row.won)n[0]++
 if(row.won&&row.ticks===best)n[1]++
 if(!row.won)n[2]++
}
assert.equal(mixes.length,3*3*forms.length*floors.length)
for(const q of ['storm-redirect','wood-ward','ground-seal'])assert(mixes.some(x=>x.which===q&&x.mode==='mixed'&&x.first.length),'link never emitted: '+q)
await put('mix-inputs.json',mixInputs);await put('mix-battles.json',mixes)
//
// Actual legacy offline warming reads its real sword pool. A V21 roundtrip between periods must not
// give the unworn sword its sibling's 600 seconds. No wall-clock or real save is changed.
const w={...e.createInitialState(t,e.seededRandom(749)),realmIndex:2}
w.caveGrid[1][0]={...w.caveGrid[1][0],buildingId:'sword_pool',level:1}
reset(w)
const cast=tx({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}});assert(cast.ok)
const id2=cast.receipt.target,old=e.readLifetime(read()).slots.weapon
const nativeWarm=s=>Object.fromEntries(e.readLifetime(s).items.filter(o=>o.species===wood).map(o=>[o.id,o.spirit]))
const startWarm=stable(read()),first=e.calculateOfflineProgress(startWarm,600,e.seededRandom(749),true)
const one=stable({...startWarm,...first.nextState})
assert(nativeWarm(one)[old]>nativeWarm(startWarm)[old]);assert.equal(nativeWarm(one)[id2],0)
reset(one);assert(tx({type:'life',action:{kind:'equip',id:id2}}).ok)
const sw=stable(read()),second=e.calculateOfflineProgress(sw,600,e.seededRandom(750),true),end=stable({...sw,...second.nextState})
assert.equal(nativeWarm(end)[old],nativeWarm(one)[old]);assert(nativeWarm(end)[id2]>0)
const warmHistory=[startWarm,one,sw,end].map(s=>({values:nativeWarm(s),wear:e.readLifetime(s).slots.weapon,input:JSON.parse(e.serializeSave(s,t))}))
await put('warmth-2-bodies.json',{seconds:[600,600],pool:[1,0],towerPaused:true,first:first.summary.relicGrowth,second:second.summary.relicGrowth,history:warmHistory})

// A late learned behavior is an alternative to hunting for the rare birth property, not its transferable clone.
const alternative=[],a0={...baseWorld(4).source,spiritStones:960,bestTowerWave:61,
 herbs:{green_spirit_grass:24,jade_dew_orchid:24}},oldBody=e.readLifetime(a0).slots.weapon
for(const option of ['old-unaltered','new-born-stout','old-learned-native-ward']){
 reset(a0);const steps=[]
 if(option==='new-born-stout'){
  let raw
  for(let n=0;n<12&&!raw;n++){
   const x=tx({type:'growth',action:{kind:'smith',species:wood,method:'directed',target:'stout',keep:'special'}});assert(x.ok,x.reason)
   steps.push(x.receipt);raw=x.receipt.target
  }
  assert(raw);assert(tx({type:'life',action:{kind:'equip',id:raw}}).ok)
 }else if(option==='old-learned-native-ward'){
  const bind=tx({type:'life',action:{kind:'bind',id:oldBody}});assert(bind.ok,bind.reason);steps.push({action:'bind',id:oldBody})
  const offer=tx({type:'forge',id:oldBody,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}})
  assert(offer.ok,offer.reason);steps.push({action:'install',shape:e.readLifetime(read()).items.find(o=>o.id===oldBody).installed})
 }
 const s=stable(read()),id=e.readLifetime(s).slots.weapon,obj=e.readLifetime(s).items.find(o=>o.id===id)
 alternative.push({option,body:obj,steps,stones:960-s.spiritStones,leaves:24-s.herbs.green_spirit_grass,
  old:e.readLifetime(s).items.find(o=>o.id===oldBody).innate,battles:fight(s,[40,61,62]),after:JSON.parse(e.serializeSave(s,t))})
}
assert(alternative.every(x=>x.old==='ordinary'))
await put('birth-or-later.json',{before:JSON.parse(e.serializeSave(a0,t)),cases:alternative})

const report={distribution,mixSummary,mixBattles:mixes.length,warmth:nativeWarm(end),budgetRows:budgets.length,battles:budgets.flatMap(x=>x.battles).length,
 qualityPurchases:quality.map(x=>({species:x.species,before:x.receipt.before,after:x.receipt.after,cost:x.receipt.cost})),
 coldNote:'only equipment snapshots and setup evidence; cold and real UI are separately measured'}
await put('summary.json',report);console.log(JSON.stringify(report,null,2))
