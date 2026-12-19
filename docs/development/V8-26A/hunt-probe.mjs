// Isolated recording only. This sampler shares the previous native spoils export; it never replaces a roll in the game.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const stamp=1790000000000, plan={form:'sword',stance:'A',auto:true};
export const sites=[[5,'corrosive_vine'],[10,'crimson_ginseng'],[15,'scorpion_grass'],[25,'thunder_fungus'],[30,'ancient_star_lotus'],[40,'snowbell'],[105,'heaven_reed'],[120,'cloud_lotus']];
export const owner=m=>({signal:new AbortController().signal,subscribe:m.store.subscribe});
export async function load(dir,extended=false){
 const ex={
 './src/store/worldStore':'useWorldStore as store','./src/audio/inkSynth':'inkSynth','./src/store/saveSession':'saveSession',
 './src/store/towerActions':'spoils26','./src/engine/battleRewards/tower':'targetTowerGathering',
 './src/engine/towerFusion':'makeHordeSetup,towerRegion','./src/engine/modifierEngine':'computeDerivedStats',
 './src/engine/attentionEngine':'meetsPathRequirements','./src/engine/towerInk':'runInkDuel','./src/engine/towerSuppression':'suppressionYield',
 './src/engine/saveEngine':'createInitialState,serializeSave,parseSave,SAVE_KEY',
 './src/data/realms':'REALMS','./src/utils/random':'seededRandom','./src/data/herbs':'HERB_MAP',
 './src/engine/natalCraft/lifetime/core':'readLifetime','./src/store/natalCraft':'previewOriginalAction23,commitOriginalAction23',
 './src/store/firstJourney/materialSupply':'materialSupply24','./src/engine/firstJourney/materialFlow':'readMaterialStock24,reconcileMaterialTrace24',
 './src/engine/lootReceipt':'readTowerSettlement','./src/engine/curatedPickEngine':'queueCuratedPick',
 './src/engine/battleRewards/sources25':'readMaterialRoutes25,inspectEncounter25','./src/engine/itemCatalog':'listItemCatalog',
 './src/engine/itemProvenance/routes':'itemRoutes',
 ...(extended?{'./src/engine/battleRewards/hunt26':'readHunt26,readForgeSources26','./src/store/firstJourney/hunt26':'openHunt26'}:{})};
 const o=await build({stdin:{resolveDir:resolve(dir),contents:Object.entries(ex).map(([p,items])=>'export {'+items+'} from '+JSON.stringify(p)).join(';\n')},bundle:true,write:false,format:'esm',platform:'node',target:'node24',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','process.env.NODE_ENV':'"production"'},
 plugins:[{name:'read-native-forage-only',setup(b){b.onLoad({filter:/\/src\/store\/towerActions\.ts$/},a=>({contents:readFileSync(a.path,'utf8')+'\nexport {spoils as spoils26}',loader:'ts'}));}}]});
 return import('data:text/javascript;base64,'+Buffer.from(o.outputFiles[0].contents).toString('base64'));
}
export function frames(m){
 const raw=m.createInitialState(stamp,m.seededRandom(17));
 return sites.map(([base,target])=>({base,target,points:Array.from({length:8},(_,i)=>{
   const floor=base+i, ascended=base>100,state={...raw,bestTowerWave:floor-1,ascensionCount:+ascended,realmIndex:ascended?11:4,unlockedSystems:m.REALMS[ascended?11:4].unlocksSystems};
   const stats=m.computeDerivedStats(state),setup=m.makeHordeSetup(state,plan,floor,stats);
   return {state,setup,rate:stats.dropRateMultiplier};})}));
}
export function sample(m,site,life){
 return site.points.map(({state,setup,rate})=>{
   const drops=m.spoils26({...state,reincarnationCount:life},setup,rate);
   const paid=m.targetTowerGathering(setup.floor,drops.herbs,drops.spiritStones>0?state.herbs:undefined);
   return paid[site.target]??0;});
}
export function hosted(m){
 const disk=new Map(), get=m.store.getState;let epoch=1,now=stamp,breakOn=null;
 globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem(k,v){if(breakOn?.(k))throw Error('controlled quota');disk.set(k,v);},removeItem:k=>disk.delete(k)};
 globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
 Date.now=()=>now;m.inkSynth.enabled=false;
 const reset=(s)=>{disk.clear();m.saveSession.load();m.store.setState({...s,saveEpoch:++epoch,saveStatus:'ready',soundEnabled:false});};
 const fixture=(f,seed=17)=>{Math.random=m.seededRandom(seed);const raw=m.createInitialState(stamp,m.seededRandom(seed)),upper=f>100;
   // An indicated battle-capacity and access fixture, not a natural trajectory. Currency and herb deltas are native.
   const realm=upper?11:8;
   return {...raw,realmIndex:realm,unlockedSystems:m.REALMS[realm].unlocksSystems,bestTowerWave:f,towerPeakWave:f,
     ascensionCount:+upper,immortalRank:upper?4:0,bodyTemperExp:upper?1e12:2e6,
     towerAuto:{...raw.towerAuto,enabled:false},battlePillSlots:[null,null]};};
 const tick=(n)=>{now+=Math.ceil(n*1000);get().tick(n);};
 const v21=()=>{const raw=m.serializeSave(get(),now),s=m.parseSave(raw,now);assert(s,'hunt26.v21');return {s,sha:createHash('sha256').update(raw).digest('hex')};};
 const away=n=>{const prior=now;now+=n*1000;get().resumeFromBackground(prior);const result=get().pendingOfflineSummary;if(result)get().dismissOfflineSummary();return result;};
 return {disk,get,reset,tick,away,v21,fixture,setFault:fn=>{breakOn=fn;},get now(){return now;}};
}
export function exercise(m,extended=true){
 const h=hosted(m),{get,reset,fixture,tick,v21}=h, rows=[];
 for(const [floor,id] of sites){
   for(const seed of [17,42,73]){
     reset(fixture(floor,seed));assert(get().setSuppression(floor));const start=get().herbs[id]??0;
     tick(225);const pre=get(),stock=pre.herbs[id]??0,q=extended?m.readHunt26(pre,floor):null;
     const native=extended?m.openHunt26(get,floor,plan,owner(m)):null,setup=native?.setup??pre.beginInk(plan,floor);
     assert(setup&&(!extended||native),'hunt26.actual-offer.'+floor);assert(native?native.launch():get().launchInk(setup));
     const r=m.runInkDuel(setup);tick(r.ticks/120);const before=get(), was=m.readMaterialStock24(before),sBefore=before.spiritStones;
     const end=native?native.settle(r):{battle:get().settleInk(setup,r),harvest:null};assert(end.battle);
     const post=get(),next=m.readMaterialStock24(post),herbs=post.herbs[id]??0;
     const duplicate=native?native.settle(r).battle:get().settleInk(setup,r);assert.equal(duplicate,false);
     const d=herbs-(before.herbs[id]??0);const state=v21();const restored=state.s.herbs[id]??0;
     const receipt={...end,harvest:end.harvest??null};
     rows.push({case:'patrol',seed,floor,id,fixture:floor>100?'upper-4-temper-1e12':'realm-8-temper-2e6',enemy:setup.enemy.name,
       opening:start,stock,postFightStock:before.herbs[id]??0,won:r.won,ticks:r.ticks,seconds:225,delta:d,remaining:post.towerInk.suppressionSeconds,
       cost:{stones:post.spiritStones-sBefore,dao:post.daoEssence-before.daoEssence},receipt,bookSha:state.sha,restored,
       foregone:m.suppressionYield(floor),changed:Object.keys({...was,...next}).filter(k=>was[k]!==next[k]).map(k=>[k,was[k]??0,next[k]??0])});
     reset(fixture(floor,seed));assert(get().setSuppression(floor));const first=get().herbs[id]??0;
     tick(225);const idle=get().herbs[id]??0;tick(75);const full=get().herbs[id]??0;
     rows.push({case:'passive',seed,floor,id,first,idle,full,remaining:get().towerInk.suppressionSeconds});
   }
 }
 return rows;
}
/** A physical write denial in the isolated storage, rather than a stub returning "no". */
export function economicFaults(m) {
 const h=hosted(m),{get,reset,fixture,tick,disk,v21}=h,rows=[];
 for(const mode of ['settle-write','harvest-write','switch','cancel','forged']) {
   reset(fixture(10,17));assert(get().setSuppression(10));tick(225);
   const t=m.openHunt26(get,10,plan,owner(m));assert(t&&t.launch());const r=m.runInkDuel(t.setup),b=get(),
    start={stock:b.herbs.crimson_ginseng??0,elapsed:b.towerInk.suppressionSeconds,bouts:b.towerInk.bouts};
   let denied=0;
   if(mode==='settle-write')h.setFault(k=>k===m.SAVE_KEY&&(denied++,true));
   if(mode==='harvest-write'){
     // The first main-save write actually passed: reject the main write for the optional harvest only.
     const existing=globalThis.localStorage.setItem;
     globalThis.localStorage.setItem=(k,v)=>{if(k===m.SAVE_KEY && JSON.parse(v).towerInk.suppressionSeconds===0){denied++;throw Error('controlled included-harvest quota');}existing(k,v);};
   }
   if(mode==='switch')assert(get().setSuppression(null));
   if(mode==='cancel')t.cancel();
   const reported=t.settle(mode==='forged'?{...r,ticks:r.ticks+1}:r);
   const saved=JSON.parse(disk.get(m.SAVE_KEY)),live=get();
   assert.equal(reported.harvest,null,'hunt26.fault.grant.'+mode);
   if(mode.endsWith('write'))assert(denied>0,'hunt26.fault.did-fail.'+mode);
   assert.equal(saved.herbs.crimson_ginseng??0,start.stock,'hunt26.fault.disk.'+mode);
   assert.equal(live.herbs.crimson_ginseng??0,start.stock,'hunt26.fault.live.'+mode);
   const expected=mode==='harvest-write'||mode==='switch';
   assert.equal(reported.battle,expected,'hunt26.fault.which-write.'+mode);
   rows.push({case:mode,battle:reported.battle,harvest:null,initial:start,denied,diskStock:saved.herbs.crimson_ginseng??0,
      diskElapsed:saved.towerInk.suppressionSeconds,liveElapsed:live.towerInk.suppressionSeconds,status:live.saveStatus});
   h.setFault(null);
   // Re-create the host per fault when installing a filtering fault below, never modify unrelated windows.
   if(mode==='harvest-write'){const clean=(k,v)=>disk.set(k,v);globalThis.localStorage.setItem=clean;}
 }
 return rows;
}
