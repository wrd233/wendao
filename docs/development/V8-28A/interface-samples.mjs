// Machine-readable examples from the same Store and optional adapter C will use.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { engine } from '../V8-22B/combat/api.mjs';

const [mode, destination] = process.argv.slice(2);
assert(!mode || mode==='--emit' && destination || mode==='--check');
const E = await engine(`
export {useGameStore} from './src/store/useGameStore';
export {saveSession} from './src/store/saveSession';
export {SAVE_KEY} from './src/engine/saveEngine';
export {create28} from './src/store/hunt27/guide28';
`);
const host = E.useGameStore, get = host.getState;
const at=1797753600000;
Date.now=()=>at;
Math.random=E.seededRandom(17);
let fail=false, disk=new Map();
globalThis.localStorage = {get length(){return disk.size;}, key:i=>[...disk.keys()][i]??null,
  getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(fail&&k===E.SAVE_KEY)throw Error('quota');disk.set(k,String(v));},removeItem:k=>disk.delete(k)};
globalThis.window={localStorage};
function load(s) {
  disk=new Map([[E.SAVE_KEY,E.serializeSave(s,at)]]);
  const l=E.saveSession.load();
  assert.equal(l.saveStatus,'ready');
  host.setState({...l.state,soundEnabled:false,saveStatus:'ready',saveEpoch:get().saveEpoch+1});
}
const initial=E.createInitialState(at,E.seededRandom(17));
load(initial);
const guide=E.create28(host);
const rows={};
function take(key,q,project=x=>x) {
  const state=get(), bytes=disk.get(E.SAVE_KEY), page=guide.read(q);
  assert.equal(get(),state);assert.equal(disk.get(E.SAVE_KEY),bytes);
  assert.deepEqual(JSON.parse(JSON.stringify(page)),page);
  const {revision,rows: all}=page;
  rows[key]={q,revisionBoundToActualRead:typeof revision==='string'&&revision.length>0,rows:project(all)};
  return page;
}
const first=take('opening-new',{view:'next'});
assert.equal(first.rows[0]?.facts.reason,'first-breath');
const qi=first.rows[0], action=qi.actions[0];
rows['first-route']=await guide.act({q:{view:'next'},revision:first.revision,rowId:qi.id,actionId:action.id});
assert.deepEqual(rows['first-route'],{ok:true,target:'meridian',guide:'dantian',objectId:'meditate'});
take('mirror-before-source-unlocks',{view:'hunt',objectId:'relic_water_mirror'},xs=>xs.filter(r=>['dated','smith-field'].includes(r.facts.source)));
take('absence-of-receipt',{view:'after'});
for(let i=0;i<200&&get().qi<140;i++)get().manualMeditate();
assert(get().qi>=140);
get().unlockMeridian('qi_1');
for(let floor=1; floor<=4; floor++){
  const setup=get().beginInk({form:'sword',stance:'A',auto:true},floor,'chosen');
  assert(setup&&get().launchInk(setup));
  const r=E.runInkDuel(setup);
  assert(r.won&&get().settleInk(setup,r));
}
const o=get().relicLifetime.items.find(o=>o.species==='relic_silk_sword');
assert(o);
const after=take('actual-f4-new-body',{view:'after',objectId:o.id,floor:4});
assert.equal(after.rows[0].objectId,o.id);
take('opening-after-physical-loot',{view:'next'});
rows['stale-opening']=await guide.act({q:{view:'next'},revision:first.revision,rowId:qi.id,actionId:action.id});
assert.equal(rows['stale-opening'].reason,'stale-revision');

load({...initial,bestTowerWave:9,towerPeakWave:9,spiritStones:270});
let setup=get().beginInk({form:'sword',stance:'A',auto:false},10,'chosen');assert(setup&&get().launchInk(setup));
let result=E.runInkDuel(setup,[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}]);assert(!result.won);
fail=true;assert(!get().settleInk(setup,result));fail=false;
assert.equal(take('quota-rejected-coach',{view:'coach'}).rows.length,0);

load({...initial,bestTowerWave:9,towerPeakWave:9,spiritStones:270});
setup=get().beginInk({form:'sword',stance:'A',auto:false},10,'chosen');assert(setup&&get().launchInk(setup));
result=E.runInkDuel(setup,[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}]);
assert(!result.won&&get().settleInk(setup,result));
const q={view:'coach',floor:10}, coach=take('accepted-f10-defeat-unreviewed',q);
assert.equal(coach.rows[0].facts.category,'unassessed');
const c=coach.rows[0], req={q,revision:coach.revision,rowId:c.id,actionId:c.actions[0].id};
const old=disk.get(E.SAVE_KEY), running=guide.act(req);
rows['concurrent-review']=await guide.act(req);
assert.equal(rows['concurrent-review'].reason,'busy');
rows['review-return']=await running;assert.deepEqual(rows['review-return'],{ok:true});
assert.equal(disk.get(E.SAVE_KEY),old);
take('accepted-f10-defeat-reviewed',q);
const output=JSON.stringify({at,mode:'native opening and explicitly controlled F10 snapshot',cases:rows},null,2)+'\n';
if(mode==='--emit')writeFileSync(destination,output,{flag:'wx'});
else if(mode==='--check')assert.equal(output,readFileSync(new URL('./interface-samples.json',import.meta.url),'utf8'));
else process.stdout.write(output);
console.log(mode?JSON.stringify({ok:true,samples:Object.keys(rows).length}):'');
