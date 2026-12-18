// Audit-only synthetic host. The game runs with its own real Store and V21 reader. Never import any existing player profile.
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const [root,mode,out,fixtures]=process.argv.slice(2),epoch=1790000000000;
const source=path=>"'"+path+"'";
const exports={
'./src/store/worldStore':'useWorldStore as store','./src/audio/inkSynth':'inkSynth','./src/store/saveSession':'saveSession',
'./src/engine/saveEngine':'createInitialState,parseSave,serializeSave','./src/data/realms':'REALMS',
'./src/data/bazaar':'BAZAAR_PRODUCT_MAP','./src/engine/bazaarEngine':'makeBazaarSlot,rerollBazaar',
'./src/data/natalCraft/lifetimeGrowth/templates':'stocks,ore','./src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23,listOriginals23',
'./src/engine/itemCatalog':'listItemCatalog,ITEM_RESOURCES','./src/engine/itemProvenance/routes':'itemRoutes',
'./src/engine/cloneEngine':'advanceClones','./src/engine/offlineEngine':'settleSideIncome','./src/engine/returnLedger':'readReturnLedger','./src/engine/towerProgress':'towerTreasurePayout',
...(mode==='candidate'?{'./src/engine/firstJourney/materialPursuit':'readMaterialPursuit24',
'./src/store/firstJourney/materialSupply':'materialSupply24','./src/engine/firstJourney/materialFlow':'readMaterialStock24,reconcileMaterialTrace24'}:{})};
const code=await build({stdin:{contents:Object.entries(exports).map(([p,e])=>'export {'+e+'} from '+source(p)).join(';\n'),resolveDir:resolve(root)},bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
const hash=v=>createHash('sha256').update(v).digest('hex'),memory=new Map();
let rng=17,now=epoch;Date.now=()=>now;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const m=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'));m.inkSynth.enabled=false;
const get=m.store.getState,save=(file,data)=>writeFile(join(out,file),JSON.stringify(data)+'\n',{flag:'wx'});
function reset(s,seed=17){rng=seed;now=s.lastSavedAt;memory.clear();m.saveSession.load();m.store.setState({...s,saveEpoch:1,saveStatus:'ready',soundEnabled:false});}
const input=label=>readFile(join(fixtures,'checkpoint-'+label+'.json'),'utf8').then(JSON.parse);
async function checkpoint(label){const c=await input(label);reset(m.parseSave(c.bytes,JSON.parse(c.bytes).lastSavedAt),c.rng);return c;}
function fresh(seed){rng=seed;now=epoch;reset(m.createInitialState(now),seed);}
function stock(){return mode==='candidate'?m.readMaterialStock24(get()):null;}
const allSteps=[];
let steps=[],opening=null,started=epoch;
function start(){steps=[];opening=stock();started=now;}
const line=(key,cause,amount,evidence)=>({key,cause,amount,evidence});
function add(id,before,lines){if(mode==='candidate')steps.push({id,atMs:now,before,after:stock(),lines:lines.filter(l=>l.amount>0)});}
function finish(label){if(mode==='candidate'){const rows=m.reconcileMaterialTrace24(opening,started,steps);
 allSteps.push({label,opening,steps,rows});return rows.filter(x=>x.spend||x.production||x.fixed||x.exchange);}return null;}
function craft(kind){const before=stock(),q=m.previewOriginalAction23({type:'growth',action:kind});assert(q.ok,q.reason);const a=m.commitOriginalAction23(q.ticket,{deliberate:true});assert(a.ok&&!a.duplicate&&a.receipt,a.reason);
 const r=a.receipt;add(r.action+':'+steps.length,before,[line('wallet:spiritStones','spend',r.cost.stones,'growth.receipt.cost.stones'),
 line('wallet:relicEssence','spend',r.cost.essence,'growth.receipt.cost.essence'),...Object.entries(r.cost.herbs).map(([k,n])=>line('herb:'+k,'spend',n,'growth.receipt.cost.herbs')),
 ...(r.action==='smith'&&r.target?[line('original:'+r.target,'exchange',1,'growth.receipt.target')]:[]),
 line('wallet:relicEssence','exchange',r.essenceReturned??0,'growth.receipt.essenceReturned')]);return r;}
const goal={kind:'smith',species:'relic_iron_cleaver',method:'directed',target:'anvil',keep:'all'};
function away(seconds,id){const s=get(),before=stock(),old=now;now+=seconds*1000;get().resumeFromBackground(old);const a=get(),r=a.pendingOfflineSummary;assert(r,'missing settlement');
 const lines=[];
 if(id==='memoir-watch'){
   // In this controlled lane the only job is travel, no sect, no combat, gifts, or preloaded notes.
   // Native side-income settlement converts capped dispatch value to notes. Do not call that stamp a second production.
   assert(s.clones.slots.every(q=>q.job==='travel'||q.job==='idle')&&!s.sect.founded);
   const raw=m.advanceClones(s,r.effectiveSec,1,()=>.5);assert.equal(raw.report.trips,r.clones.trips);
   const tripNotes=raw.nextState.clones.memoirs-s.clones.memoirs,overflow=m.settleSideIncome(s,r.effectiveSec,0,raw.report.stones,0);
   assert.equal(overflow.cloneStones,r.clones.stones);assert.equal(tripNotes+overflow.memoirs,r.travelMemoirsGained);
   lines.push(line('wallet:memoirs','production',tripNotes,'advanceClones.trip-overflow.page'),
     line('wallet:memoirs','exchange',overflow.memoirs,'settleSideIncome.dispatch-overflow-to-page'));
 }
 for(const [k,source] of Object.entries({field:r.herbsHarvested,clones:r.clones.herbs,sect:r.sect.herbs}))
  for(const [h,n] of Object.entries(source??{}))lines.push(line('herb:'+h,'production',n,k+':harvest'));
 const species=m.readReturnLedger(a,r).details.gardenUsedById;
 for(const [h,n] of Object.entries(species??{}))lines.push(line('herb:'+h,'spend',n,'observed.gardenUsedById'));
 for(const [p,n] of Object.entries(r.pillsCrafted))lines.push(line('pill:'+p,'production',n,'receipt.pillsCrafted'));
 const fixed=m.towerTreasurePayout(s.towerRewardWave,a.towerRewardWave,a.ascensionCount>0)?.stones??0;
 for(const [key,n] of Object.entries(r.spiritStonesBreakdown))lines.push(line('wallet:spiritStones','production',key==='towerAuto'?n-fixed:n,'settled.'+key));
 if(fixed)lines.push(line('wallet:spiritStones','fixed',fixed,'fixed.towerTreasurePayout'));
 add(id,before,lines);
 get().dismissOfflineSummary();return {seconds,wallet:a.spiritStones,herbs:a.herbs[goalOre]??0,harvests:r.herbsHarvested,ingredients:species,from:s.towerRewardWave,to:a.towerRewardWave};}
const goalOre=m.ore[goal.species],metrics={mode,natural:{},baselineControls:[],samples:[],offers:[]};
for(const seed of [17,42,73]){
 fresh(seed);start();const a=m.listOriginals23().items.find(x=>x.species==='relic_wooden_sword');assert(a);
 const remained=get().spiritStones;const action={kind:'enhance',objectId:a.id};const q=mode==='candidate'?m.readMaterialPursuit24(get(),action):null;
 const r=craft(action);assert.equal(r.cost.stones,12);assert.equal(get().spiritStones,remained-12);const end=get().spiritStones;
 finish('fresh-'+seed);metrics.samples.push({seed,origin:a.id,waitingSec:0,before:remained,after:end,bill:r.cost,quoted:q?.bill??null});
}
// Both methods use the same naturally reached realm, same opening inventory and original, no test cash.
for(const plan of ['wait-only','target-field']){
 const cp=await checkpoint('realm-2');start();
 let attempts=0;const outputs=[];while((get().herbs[goalOre]??0)>=2){const r=craft(goal);outputs.push({id:r.target,bill:r.cost});if(++attempts>16)throw Error('unexpected stock');}
 if(plan==='target-field'){
   const bytes=m.serializeSave(get(),now),restored=m.parseSave(bytes,now);assert(restored&&outputs.length===2);
   const rows=outputs.map(({id,bill})=>{const o=restored.relicLifetime?.items.find(x=>x.id===id);
     assert(o&&o.species===goal.species&&o.owner==='self'&&o.holder==='self'&&o.phase==='body');
     return {id,bill,source:o.source,originType:o.innate?.type??null,owner:o.owner,holder:o.holder,species:o.species};
   });assert.equal(new Set(rows.map(r=>r.id)).size,2);
   await save(mode+'-two-earned-irons.json',{seed:cp.seed,atMs:cp.atMs,inputSha256:hash(cp.bytes),bytesSha256:hash(bytes),outputs:rows,bytes});
 }
 const trace=[],beforeStones=get().spiritStones,initialStock=get().herbs[goalOre]??0;let ready=null;
 if(mode==='candidate'&&plan==='target-field'){
  for(let i=0;i<3;i++){
   const p=m.readMaterialPursuit24(get(),goal),n=p.next;trace.push(n);
   if(n.type==='build-plot'){
    const before=stock();assert(get().placeCaveBuilding(n.at.row,n.at.col,'herb_plot'));add('build-bed',before,[line('wallet:spiritStones','spend',n.cash,'caveBuildPayment.cash'),line('legacy:stones','spend',n.bound,'caveBuildPayment.bound')]);
   }else if(n.type==='switch-crop'){
    const before=stock();get().selectSeed(n.material);get().clickCaveCell(n.at.row,n.at.col);assert.equal(get().caveGrid[n.at.row][n.at.col].farm?.herbId,n.material);
    add('plant',before,[line('wallet:spiritStones','spend',n.seedStones,'herbSeedPrice')]);break;
   }else if(n.type==='wait-crop')break;else throw Error('unexpected:'+JSON.stringify(n));
  }
 }else if(mode==='base'&&plan==='target-field'){
  // Baseline player who already knows the same strategy: same existing public actions, never new supply.
  const b=get().spiritStones;assert(get().placeCaveBuilding(0,0,'herb_plot'));get().selectSeed(goalOre);get().clickCaveCell(0,0);assert.equal(get().caveGrid[0][0].farm?.herbId,goalOre);
  trace.push({strategy:'known-same-garden',stoneCost:b-get().spiritStones});
 }
 for(let i=0;i<24;i++){const q=m.previewOriginalAction23({type:'growth',action:goal});if(q.ok){ready=(now-started)/1000;break;}
  trace.push(away(600,'return-'+i));
 }
 if(ready!==null)craft(goal);
 const totals=finish(plan);
 metrics.natural[plan]={seed:cp.seed,checkpoint:hash(cp.bytes),realm:2,clockFromNewSec:cp.atMs/1000,knownPattern:true,startingStock:initialStock,
   priorPaidCrafts:attempts,readyAtVisitSec:ready,cutoffSec:(now-started)/1000,beforeStones,endedStones:get().spiritStones,trace,
   totals:totals?.filter(x=>x.key==='wallet:spiritStones'||x.key==='herb:'+goalOre)};
}
// Extreme but valid high-realm supply line. Locked slots are actual Store actions; only comparator startup is staged.
// A clue is an unpurchased protected reservation. Preserve it/five locks, and do not charge for no new stock.
fresh(17);const s=get(),state={...m.createInitialState(epoch),realmIndex:8,unlockedSystems:m.REALMS[8].unlocksSystems,spiritStones:100_000,
 unlockedTalents:['fortune_lock','fortune_broker'],bazaar:{...s.bazaar,freeRerolls:0,
 oddity:{slot:m.makeBazaarSlot(m.BAZAAR_PRODUCT_MAP['reforge-stone:superb']),expiresAt:Number.MAX_SAFE_INTEGER,clueSource:'combat'}}};
reset(state);for(let i=0;i<5;i++)assert(get().toggleLockBazaarSlot(i));const before=get().spiritStones;let paid=0;
for(let i=0;i<5;i++)if(get().rerollBazaar('stones'))paid++;
metrics.locked={fixture:'constructed; 5 actual locks + pending clue',accepted:paid,paid:before-get().spiritStones,
 sameShelves:JSON.stringify(get().bazaar.slots)===JSON.stringify(state.bazaar.slots.map(x=>({...x,locked:true}))),heldClue:get().bazaar.oddity.clueSource};
assert(metrics.locked.sameShelves);assert.equal(paid,mode==='base'?5:0);
assert(get().toggleLockBazaarSlot(2));assert(get().rerollBazaar('stones'),'one open shelf must work');
// Spend REAL memoirs earned by resuming a dispatched clone, not a prefilled allowance. Synthetic realm gate is explicit.
fresh(42);const c=get();m.store.setState({realmIndex:5,unlockedSystems:m.REALMS[5].unlocksSystems,spiritStones:160,herbs:{green_spirit_grass:0},clones:{...c.clones},lastSavedAt:now});
get().assignCloneJob(0,'travel');assert.equal(get().clones.slots[0].job,'travel');start();
away(6*3600,'memoir-watch');const afterTravel=get();assert(afterTravel.clones.memoirs>=4);
const g={kind:'smith',species:'relic_wooden_sword',method:'directed',target:'twin',keep:'all'};
const old=afterTravel.clones.memoirs,oldLotus=afterTravel.herbs.ancient_star_lotus??0,grass=afterTravel.herbs.green_spirit_grass??0,oldCount=afterTravel.clones.memoirExchanges;
let from=stock();if(mode==='base'){get().exchangeMemoirs('herbs');}else {
 const q=m.materialSupply24.offer(g);assert(q.ok,q.reason);assert(m.materialSupply24.confirm(q.ticket,true).ok);
 assert(!m.materialSupply24.confirm(q.ticket,true).ok);assert(!m.materialSupply24.offer(g).ok);
 add('memoir-exchange',from,[line('wallet:memoirs','spend',q.memoirs,'memoir quote'),line('herb:'+q.herb,'exchange',q.count,'substituted existing allowance')]);
}
const x=get();metrics.memoirs={initialRealm:'constructed realm 5 with empty purse of memoirs and grass',hoursWorked:6,earned:old,
 paid:old-x.clones.memoirs,exchanges:x.clones.memoirExchanges-oldCount,lotus:(x.herbs.ancient_star_lotus??0)-oldLotus,
 grass:(x.herbs.green_spirit_grass??0)-grass,ready:m.previewOriginalAction23({type:'growth',action:g}).ok};
assert.equal(metrics.memoirs.paid,4);assert.equal(metrics.memoirs.exchanges,1);if(metrics.memoirs.ready)craft(g);finish('memoirs');
const materials=m.listItemCatalog().filter(({kind})=>['herb','pill','seed','scroll','blueprint','resource','curio','star-core','spirit-fire','technique','relic'].includes(kind)).map(i=>{
 const r=m.itemRoutes(i);return {kind:i.kind,id:i.id,sourceKey:i.sourceKey,mode:r.nature,sources:r.sources,uses:r.declaredUses,conversions:r.related.filter(x=>x.as==='material'||x.as==='converts-to')};
});
await save(mode+'-catalog.json',materials);await save(mode+'-metrics.json',metrics);if(mode==='candidate')await save('material-transactions.json',allSteps);
console.log(JSON.stringify({mode,samples:metrics.samples.map(s=>s.waitingSec),natural:Object.fromEntries(Object.entries(metrics.natural).map(([k,v])=>[k,v.readyAtVisitSec])),
 locked:metrics.locked,memoirs:metrics.memoirs,catalog:materials.length,steps:allSteps.reduce((n,x)=>n+x.steps.length,0)}));
