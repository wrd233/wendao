import assert from 'node:assert/strict';
import {engine} from '../../V8-22B/combat/api.mjs';
export const E=await engine("export {useWorldStore as host} from './src/store/worldStore';export {SAVE_KEY} from './src/engine/saveEngine';export {saveSession} from './src/store/saveSession';export {readHuntRoutes28,actHuntRoute28} from './src/store/hunt27/routes28';export {quoteTrail28} from './src/engine/hunt27/field28';export {witnessedTechnique28} from './src/store/hunt27/fieldAdmission28';export {createHuntJourney27} from './src/store/hunt27/journey';export {createOriginalApi23} from './src/store/natalCraft';export {readLifetime} from './src/engine/natalCraft/lifetime/core';export {ore} from './src/data/natalCraft/lifetimeGrowth/templates'");
export const get=E.host.getState, clock=1798471800000, plan={form:'sword',stance:'A',auto:true};
export let now=clock;
export function setNow(t){now=t;}
Date.now=()=>now;
const disk=new Map;let bad=false;
globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem(k,v){if(bad)throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});disk.set(k,v)}};
globalThis.window={localStorage};
export function byteSave(){return disk.get(E.SAVE_KEY)}
export function failWrite(x){bad=x;}
export function reload(bytes){bad=false;disk.set(E.SAVE_KEY,bytes);const q=E.saveSession.load();assert.equal(q.saveStatus,'ready');E.host.setState({...q.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready',soundEnabled:false,pendingOfflineSummary:null,realmCelebration:null,tribulationResult:null});return get();}
export function seedSave(seed,realm=10,best=31,change={}){
  now=clock;Math.random=E.seededRandom(seed);const s=E.createInitialState(clock,E.seededRandom(seed));
  return E.serializeSave({...s,realmIndex:realm,bestTowerWave:best,towerPeakWave:best,spiritStones:1000,
    unlockedSystems:[...new Set([...s.unlockedSystems,'combat','gear'])],...change},clock);
}
export function routes(k){return E.readHuntRoutes28(get(),k);}
export function row(k,kind){const found=routes(k).rows.find(x=>x.facts.source===kind);assert(found,kind+'/'+k);return found;}
export async function watch(k,kind,consent=false){const r=row(k,kind);return E.actHuntRoute28(E.host,r.id,r.actions[0].id,consent);}
export function policy(setup,mode=setup.auto?'auto':'idle') {
 const a=E.createArena(setup);let warned=0;
 while(a.status==='running'){
  for(const h of a.hazards){const left=h.end-a.tick;if(left===10){
    warned++;
    if(mode==='dodge'||mode==='first-hit'&&warned>1){
      E.queueInput(a,{type:'move',x:a.player.x<=0?1:-1,y:a.player.y<=0?.5:-.5});E.queueInput(a,{type:'dash'});
    }else if(mode==='guard'||mode==='late-guard'&&warned>1)E.queueInput(a,{type:'guard'});
  }}
  if(mode==='attack'&&a.tick%360===0)E.queueInput(a,{type:'q'});
  E.stepArena(a);
 }
 const result=E.inkResult(a), incoming=a.log.filter(h=>h.kind==='来'&&h.actual>0).map(h=>[h.tick,h.actual]);
 return {result,skill:E.witnessedTechnique28(a),manual:result.manual,incoming,defence:a.log.filter(h=>['避','极闪','化解','闪避'].includes(h.kind)).map(h=>[h.tick,h.kind]),name:setup.enemy.name};
}
export function fight(f,{auto=true,mode,abort=false,fake=false,quota=false,repeat=false}={}){
 const s=get(),setup=s.beginInk({...plan,auto},f);assert(setup,'begin:'+f);
 assert(get().launchInk(setup),'launch:'+f);const issuedDisk=byteSave();
 const {result,skill,manual,incoming,defence,name}=policy(setup,mode);if(abort){get().leaveInk(setup);return {accepted:false,result,skill,manual,incoming,defence,name};}
 if(fake){assert.equal(get().settleInk(setup,{...result,ticks:result.ticks+1}),false);assert.equal(byteSave(),issuedDisk);}
 if(quota)failWrite(true);
 const accepted=get().settleInk(setup,result);if(quota){failWrite(false);assert(!accepted);assert.equal(byteSave(),issuedDisk);}
 else {assert(accepted,'settle:'+f);if(repeat)assert(!get().settleInk(setup,result));}
 return {accepted,result,skill,manual,incoming,defence,name};
}
