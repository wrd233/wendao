// Full native enumeration + independent replay. Default does not write files.
// --emit requires a *new* external directory, --check rereads all raw evidence.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {isAbsolute,relative,resolve,join} from 'node:path';
import {engine,repo} from './runner.mjs';
const E=await engine(),at=1790000000000,hash=v=>createHash('sha256').update(v).digest('hex');
const clone=x=>structuredClone(x), eq=(a,b,path)=>assert.deepEqual(a,b,path);
// The initial greeting's production makeLog consults host wall time and random for
// its ID even when createInitialState receives a leyline seed. Fix both inputs
// only while constructing this synthetic fixture; do not erase or rehash logs away.
const fresh=()=>{const wall=Date.now,ambient=Math.random;try {
  Date.now=()=>at;Math.random=E.seededRandom(291);return E.createInitialState(at,E.seededRandom(17));
}finally{Date.now=wall;Math.random=ambient;}};
const kArmor='relic_jiuxiao_armor',kJade='relic_hidden_jade';
const controlled=b=>({...b,realmIndex:6,spiritStones:6000,immortalSeekTokens:6,daoTiers:{...b.daoTiers,market_tycoon:2},
  unlockedSystems:[...new Set([...b.unlockedSystems,'market','combat'])]});
const rowsSorted=a=>[...a].sort((l,r)=>l.species<r.species?-1:l.species>r.species?1:0);
function nativeCatalogue(b){
  const published=E.readRelicCatalog27(b,{nowMs:at});eq(published.map(r=>r.species),E.RELICS.map(x=>x.id),'order');
  return rowsSorted(published.map(({species,slot,studyHand,material,sources,knownInCodex,historical,holding,access})=>
    ({species,slot,studyHand,material,sources,knownInCodex,historical,holding,access})));
}
function source(s,k,channel){const x=E.readRelicSources27(s,k,{nowMs:at});assert(x,k);return x.sources.find(o=>o.channel===channel);}
function liveItem(s,k){return E.readLifetime(s).items.filter(o=>o.species===k&&o.phase==='body'&&o.holder==='self').map(o=>({id:o.id,source:o.source}));}
function plantRows(b){
 const curves=[];
 for(const id of ['relic_venom_gourd','relic_silk_sword','relic_iron_cleaver','relic_earth_seal','relic_water_mirror',kArmor]){
  const r=E.readRelicSources27(b,id,{nowMs:at}),route=r.materialSources;
  curves.push({species:id,herb:r.material,stock:route?.owned??null,farm:r.farm,sites:route?.frontier.map(x=>[x.floor,x.basis,x.ifFrontier.min,x.ifFrontier.max])??[],
    patrols:route?.patrol.map(x=>[x.floor,x.count,x.seconds,x.stone,x.dao])??[],letters:route?.letters??[],sweep:route?.sweep??null,arena:r.arenaMaterials.map(q=>({opponent:q.masterId,ready:q.ready,count:q.count,cost:q.stones,first:q.first,net:q.net,reason:q.reason}))});
 }
 return curves;
}
function frontiers(b){
 const rows=[];
 for(const cfg of E.RELICS){
  const floor=E.towerRelicFloor(cfg.id);if(floor===undefined)continue;
  const s={...b,bestTowerWave:floor-1,ascensionCount:cfg.upperRealm?1:0};
  const actual=E.towerFrontierLoot(s,floor,E.excludedTowerRelics(s)).items;
  assert(actual.includes(cfg.id),cfg.id+':native-frontier');
  const closed=E.towerFrontierLoot({...s,bestTowerWave:floor},floor,E.excludedTowerRelics(s));
  eq(closed.items,[],cfg.id+':not-retroactive-frontier');
  rows.push({species:cfg.id,floor,world:cfg.upperRealm?'upper':'mortal',actual,replayed:closed.items});
 }
 eq(rows.length,40,'dated-species');return rows;
}
function awardSamples(b){
 const made=[],record=(sourceId,s,k,action,routeId)=>{
   const offer=source(s,k,routeId),patch=action();
   assert(offer,sourceId+':missing-route');assert(patch,sourceId+':native-rejected');
   const next={...s,...patch},newBody=liveItem(next,k);
   assert(newBody.length>0,sourceId+':no-body');
   assert(offer.state==='available'||offer.state==='opportunity',sourceId+':advertised');
   made.push({id:sourceId,species:k,route:routeId,state:offer.state,rate:offer.probability,before:liveItem(s,k),after:newBody,
      from:{stones:s.spiritStones,tokens:s.immortalSeekTokens,fragments:s.clones.fragments,shards:s.gacha.heavenShards},
      to:{stones:next.spiritStones,tokens:next.immortalSeekTokens,fragments:next.clones.fragments,shards:next.gacha.heavenShards}});
   return next;
 };
 const armor=record('native-storm-armor',b,kArmor,()=>E.synthesizeRecipe(b,'storm_armor'),'synthesis');
 eq([armor.spiritStones,armor.immortalSeekTokens],[0,0],'storm payments');
 for(const delta of [{spiritStones:5999},{immortalSeekTokens:5},{realmIndex:5},{daoTiers:{...b.daoTiers,market_tycoon:1}}]){
   const changed={...b,...delta};
   eq(E.synthesizeRecipe(changed,'storm_armor'),null,'blocked armor');
   eq(source(changed,kArmor,'synthesis').probability,0,'closed.report');
 }
 const frag={...b,clones:{...b.clones,fragments:12}};
 record('native-fragment-seal',frag,'relic_wandering_seal',()=>E.forgeFragmentRelic(frag),'clone-fragments');
 const e=E.JOURNEY_MAP.lot_jade,serial=3,letter={id:'catalog-letter',eventId:'lot_jade',serial,year:1};
 const trip={...b,clones:{...b.clones,notices:[letter]}},bid=E.rivalBid(e,serial)+e.increment;
 record('native-auction-jade',trip,kJade,()=>E.resolveJourney(trip,serial,{bid})?.nextState,'clone-auction');
 assert.equal(source({...trip,clones:{...trip.clones,notices:[]}},kJade,'clone-auction').probability,0,'unopened-notice');
 const quest={...b,sideQuestProgress:{...b.sideQuestProgress,puppet_master:2},sideQuestBest:{...b.sideQuestBest,puppet_master:5}};
 record('native-side-final',quest,'relic_shennian_mask',()=>E.claimSideQuestStage(quest,'puppet_master'),'side-quest');
 assert.equal(source({...quest,sideQuestProgress:{puppet_master:1}},'relic_shennian_mask','side-quest').probability,0,'middle stage not relic');
 const sku=Object.values(E.BAZAAR_PRODUCT_MAP).find(x=>x.category==='relic-blank'&&x.targetId==='relic_thunder_box');
 assert(sku);const slot=E.makeBazaarSlot(sku),shop={...b,spiritStones:slot.price,bazaar:{...b.bazaar,slots:[slot]}};
 const sold=record('native-visible-blank',shop,sku.targetId,()=>E.buyBazaarSlot(shop,0,at,E.seededRandom(17)),'bazaar-stock');
 assert.equal(source(sold,sku.targetId,'bazaar-stock').probability,0,'sold slot');
 const myth=E.RELICS.find(x=>!x.upperRealm&&source(b,x.id,'shard-exchange'))?.id;
 assert(myth);const shards={...b,gacha:{...b.gacha,heavenShards:12}};
 record('native-shard-exchange',shards,myth,()=>E.exchangeHeavenShards(shards,'relic',myth)?.nextState,'shard-exchange');
 const old={...b,pendingCuratedPick:{optionIds:['relic:'+myth]},queuedCuratedPicks:[]};
 record('native-current-choice',old,myth,()=>E.resolveCuratedPick(old,'relic:'+myth,E.seededRandom(17)),'old-choice');
 const fixed=E.ARENA_MASTERS.filter(m=>m.reward.prize?.kind==='relic');
 for(const master of fixed){const id=master.reward.prize.itemId;
   record('native-arena:'+master.id,b,id,()=>E.settleArenaEncounter(b,master.id,[])?.patch,'arena-fixed');}
 const wood='relic_wooden_sword',smith={...b,herbs:{...b.herbs,green_spirit_grass:1}};
 record('native-field-smith',smith,wood,()=>{const v=E.applyGrowth(smith,{kind:'smith',species:wood,method:'field',keep:'all'});return v.ok?v.patch:null;},'smith-field');
 return made;
}
function upperSamples(b){
 const rows=[];
 for(const r of E.RELICS.filter(x=>x.upperRealm&&x.sweepMinWave)){
   const floor=Math.ceil(r.sweepMinWave/5)*5,s={...b,ascensionCount:1,immortalRank:4,bestTowerWave:floor-1},
      seen=E.excludedTowerRelics(s);for(const k of E.towerFrontierLoot(s,floor,seen).items)seen.add(k);
   const offer=source(s,r.id,'upper-king');assert.equal(offer.gate.next,floor);
   const actual=[];
   for(let i=0;i<30;i++){const numbers=[0,(i+.5)/30];actual.push(E.rollUpperRelic(s,floor,seen,.15,()=>numbers.shift())?.id);}
   assert(actual.includes(r.id),r.id+':native upper chance');assert(!E.rollUpperRelic(s,floor,seen,.15,()=>.9999));
   rows.push({species:r.id,floor,gate:offer.gate,forcedGateOpen:actual,forcedGateClosed:null,perLifeOdds:offer.probability});
 }
 return rows;
}
function sweepSamples(b){
 const s={...b,bestTowerWave:10,imprintedSweepWave:10,towerPeakWave:10,towerAuto:{...b.towerAuto,enabled:false},sweepRelicPity:99.7};
 const parts=[240,14399,14161,240,3000,24000,2160],go=(t,secs)=>{const{summary,nextState}=E.calculateOfflineProgress(t,secs);return {
   after:{...t,...nextState,lastSavedAt:t.lastSavedAt+secs*1000},ids:summary.relicDrops};};
 const total=go(s,parts.reduce((n,x)=>n+x,0));let current=s;const ids=[];
 for(const sec of parts){const step=go(current,sec);ids.push(...step.ids);current=E.parseSave(E.serializeSave(step.after,step.after.lastSavedAt));assert(current);}
 eq(ids,total.ids,'native split sweep');eq([...ids].sort(),['relic_moon_bell','relic_star_sail'],'native sweep species');
 return {parts,ids,whole:total.ids,serial:current.sweepSerial,rows:ids.map(id=>source(s,id,'sweep'))};
}
function distributions(b){
 const result=[],pinned=[17,211];
 for(const scenario of ['ordinary','mythic-pity','tracked-miss']){
   const target=E.RELICS.find(x=>!x.upperRealm&&source(b,x.id,'shard-exchange'))?.id;
   assert(target);const state=scenario==='ordinary'?b:{...b,gacha:{...b.gacha,pityMythic:99,
     ...(scenario==='tracked-miss'?{upRelicId:target,upMissRelic:1}:{})}};
   const odds=E.drawDistribution27(state);assert(Math.abs([...odds.values()].reduce((a,x)=>a+x,0)-1)<1e-12);
   let maxResidual=0;const samples=[];
   for(const seed of pinned){
     const count=3072,rng=E.seededRandom(seed),hist={};
     for(let n=0;n<count;n++){const grant=E.drawTreasurePool(state,1,'stones',rng);assert(grant);const id=grant.items[0].itemId;hist[id]=(hist[id]??0)+1;}
     for(const [id,n] of Object.entries(hist))assert(odds.get(id)>0,id+':not-in-native-support '+n);
     for(const [id,p] of odds){const actual=hist[id]??0,res=Math.abs(actual-count*p);maxResidual=Math.max(maxResidual,res);
       assert(res<=7*Math.sqrt(count*p*(1-p))+3,'native rate '+id+':'+actual+'/'+count+' vs '+p);}
     samples.push({seed,count,hist});
   }
   result.push({scenario,conditionalOdds:Object.fromEntries(odds),samples,maxResidual});
 }return result;
}
async function derive(){
 const newborn=fresh(),b=controlled(newborn), table=nativeCatalogue(newborn);
 const all=table.map(x=>x.sources.length),species=table.length,dated=frontiers(b);
 assert.equal(species,49);const noDate=table.filter(r=>!r.sources.some(s=>s.channel==='dated')).map(r=>r.species);
 assert.equal(noDate.length,9);const awards=awardSamples(b),upper=upperSamples(b),sweeps=sweepSamples(newborn),draws=distributions(b);
 const materials=plantRows({...b,bestTowerWave:31,imprintedSweepWave:26});
 const files={'catalog.json':table,'frontier.json':dated,'native-awards.json':awards,'upper-kings.json':upper,'sweeps.json':sweeps,
   'draw-measure.json':draws,'materials.json':materials,'fixture.json':{clock:at,seed:17,ambientGreetingSeed:291,syntheticFixtures:'newborn and explicitly controlled native gates as in audit.mjs',
     newbornSha:hash(E.serializeSave(newborn,at)),controls:['all-dated-frontiers','three-fixed-arena-prizes','sweep-real-58200s','named-mythic-pity','native-liquidity-boundaries']}};
 const totals={species,rows:all.reduce((a,n)=>a+n,0),dated:dated.length,noDate,awardSamples:awards.length,upperOnlySamples:upper.length,
   callsToNativePaidDraw:draws.reduce((n,x)=>n+x.samples.reduce((a,y)=>a+y.count,0),0),channels:[...new Set(table.flatMap(x=>x.sources.map(s=>s.channel)))].sort()};
 return {files:JSON.parse(JSON.stringify(files)),totals};
}
const [flag,out]=process.argv.slice(2);assert([undefined,'--emit','--check','--negative'].includes(flag),'unknown flag');
const {files,totals}=await derive();
const compact=files['catalog.json'].map(x=>({species:x.species,slot:x.slot,
  dated:x.sources.find(r=>r.channel==='dated')?.floor??null,sweep:x.sources.find(r=>r.channel==='sweep')?.floor??null,
  fixedMasters:x.sources.filter(r=>r.channel==='arena-fixed').map(r=>r.enemy),recipes:x.sources.filter(r=>r.channel==='synthesis').map(r=>r.gate.recipeId),
  material:x.material,channels:[...new Set(x.sources.map(r=>r.channel))].sort()}));
eq(compact,JSON.parse(await readFile(new URL('register.json',import.meta.url),'utf8')),'register.json by species vs live providers');
function compare(name,actual){assert.deepEqual(actual,files[name],name+': native replay disagreement');}
if(flag==='--negative'){
 const broken=clone(files['native-awards.json']);broken[0].to.stones++;
 assert.throws(()=>compare('native-awards.json',broken),/native-awards.json: native replay disagreement/);
 const quantity=clone(files['catalog.json']);quantity.find(x=>x.species==='relic_moon_bell').sources.push({channel:'dated',floor:4});
 assert.throws(()=>compare('catalog.json',quantity),/catalog.json: native replay disagreement/);
 console.log(JSON.stringify({detected:['native-awards.json/storm_armor/to/stones','catalog.json/relic_moon_bell/false-dated']}));process.exit(0);
}
if(flag){
 assert(out&&isAbsolute(out),'specify absolute external path');const folder=resolve(out);
 assert(relative(repo,folder).startsWith('..'),'output must be outside checkout');
 const manifest={format:1,totals,files:Object.keys(files).sort()};
 if(flag==='--emit'){
   await mkdir(folder);for(const [name,value] of Object.entries(files))await writeFile(join(folder,name),JSON.stringify(value)+'\n',{flag:'wx'});
   await writeFile(join(folder,'catalog-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 }else {
   eq((await readdir(folder)).sort(),[...manifest.files,'catalog-manifest.json'].sort(),'contents');
   eq(JSON.parse(await readFile(join(folder,'catalog-manifest.json'),'utf8')),manifest,'manifest');
   for(const name of Object.keys(files))compare(name,JSON.parse(await readFile(join(folder,name),'utf8')));
 }
}
console.log(JSON.stringify(totals));
