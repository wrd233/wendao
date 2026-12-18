// Capture admitted calls, not reconstructed inventory differences. The audit bundle instruments
// only the three-argument adapters; the Store, duel, offline simulation and two native grants run unchanged.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,isAbsolute,dirname,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {build} from 'esbuild';
const [action,file,...rest]=process.argv.slice(2);
assert(action==='--write' && file && isAbsolute(file) && (rest.length===0 || rest.join()==='--negative'),
  'usage: node docs/development/V8-23A/origin.mjs --write /absolute/path/origin-23.json [--negative]');
const root=resolve('.'); assert(relative(root,file).startsWith('..'+(process.platform==='win32'?'\\':'/')),'evidence belongs outside the checkout');
const temp=await mkdtemp(join(tmpdir(),'wendao-origin23-')), outfile=join(temp,'adapter-observer.cjs');
const imports={
 'src/store/useGameStore':'useGameStore','src/store/saveSession':'saveSession',
 'src/store/firstJourney/arena':'startArenaEncounter',
 'src/engine/saveEngine':'encodeSave,serializeSave,parseSave,SAVE_KEY',
 'src/engine/lootReceipt':'readLootReceipt','src/engine/towerInk':'runInkDuel',
 'src/engine/equipmentCollection':'collectRelics','src/engine/gachaEngine':'grantTreasure',
 'src/utils/random':'seededRandom','docs/development/V8-21B/fixtures/browser-inputs':'browserInputs,fixtureTime',
};
const observer={name:'observe-after-native-award',setup(p){
 p.onLoad({filter:/[/\\]battleRewards[/\\]origin23\.ts$/},async({path})=>{
   let src=await readFile(path,'utf8');
   for(const name of ['collectRelics','grantTreasure']){
     const needle='= '+name+';';assert.equal(src.split(needle).length,2,'one adapter for '+name);
     src=src.replace(needle,'= (...args) => {const value='+name+'(...args); globalThis.observeAward('+JSON.stringify(name)+',args,value); return value;};');
   }
   return {contents:src,loader:'ts',resolveDir:dirname(path)};
 });
}};
await build({stdin:{contents:Object.entries(imports).map(([path,names])=>'export {'+names+'} from "./'+path+'";').join('\n'),resolveDir:root},
 outfile,format:'cjs',platform:'node',bundle:true,target:'node24',plugins:[observer],
 define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
const mem=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
const e=(await import(outfile)).default, raw=e.browserInputs();
let now=e.fixtureTime; Date.now=()=>now; Math.random=e.seededRandom(71822);globalThis.window={};
e.saveSession.load();const store=e.useGameStore.getState, rows=[], outer=[];
function snapshot(s,at=now){const v=JSON.parse(e.serializeSave(s,at));assert.equal(v.schemaVersion,21);return v;}
function install(s){assert.notEqual(store().importSaveBase64(e.encodeSave(typeof s==='string'?s:e.serializeSave(s,now))),false);assert.equal(store().saveStatus,'ready');}
globalThis.observeAward=(method,args,value)=>{
  const [world,payload,origin]=args;assert.equal(world.schemaVersion,21,'adapter must receive complete V21');
  const before=snapshot(world);const patch=method==='grantTreasure'?value.nextState:value;
  const after=snapshot({...world,...patch});
  rows.push({before,origin,grant:method==='collectRelics'?{method,ids:[...payload]}:{method,item:payload},after});
};
function checkpoint(label,before,source,details){const after=store();after.saveNow();const bytes=mem.get(e.SAVE_KEY);
 assert(bytes && e.parseSave(bytes,now),'disk read');
 const last=snapshot(after);assert.deepEqual(JSON.parse(bytes).ownedRelics,last.ownedRelics);
 outer.push({label,before:snapshot(before),after:last,receipt:e.readLootReceipt(before,after,source),...details});
}
install(raw['tower-five']);const beforeTower=store();
const ticket=store().beginInk({form:'sword',stance:'A',auto:false},5);assert(ticket);assert(store().launchInk(ticket));
const fight=e.runInkDuel(ticket);assert(fight.won,'fifth king genuine victory');assert(store().settleInk(ticket,fight));
assert.equal(store().settleInk(ticket,fight),false);checkpoint('first-fifth-king',beforeTower,{kind:'tower',floor:5,won:true},{ticks:fight.ticks});
const sweep=e.parseSave(raw['tower-five'],now);
Object.assign(sweep,{bestTowerWave:10,towerPeakWave:10,imprintedSweepWave:10,sweepRelicPity:100,sweepSerial:0,sweepProgressSec:0});
install(sweep);const beforeSweep=store(), release=now;now+=600000;store().resumeFromBackground(release);
checkpoint('two-four-minute-sweeps',beforeSweep,{kind:'offline'},{seconds:600});
install(raw.gold);const beforeDuel=store(),handle=e.startArenaEncounter('shi_wulei',{receipts:true});assert(handle,'arena: encounter available');
handle.duel.setAssist(true);let ticks=0;while(!handle.duel.getHud().result && ticks<36000){handle.duel.step();ticks++;}
assert.equal(handle.duel.getHud().result,'victory');assert.equal(handle.read().state,'credited');
checkpoint('shi-wulei-first-victory',beforeDuel,{kind:'arena',masterId:'shi_wulei'},{ticks});handle.close();
assert.deepEqual([...new Set(rows.map(r=>r.origin.source))].sort(),['arena','sweep','tower'],'all three real transactions observed');
assert.equal(new Set(rows.map(r=>r.origin.eventKey)).size,rows.length,'batch keys collide');
if(rest.length) rows[0].after.spiritStones+=1;
for(const [i,{before,origin,after,grant}] of rows.entries()){
 const predicted=grant.method==='collectRelics'?e.collectRelics(before,grant.ids,origin):e.grantTreasure(before,grant.item,origin).nextState;
 assert.deepEqual(snapshot({...before,...predicted},before.lastSavedAt),after,'origin.row['+i+'].native-grant-delta');
 assert(typeof origin.eventKey==='string'&&origin.eventKey.length && origin.sourceId.length,'source');}
await mkdir(dirname(file),{recursive:true});await writeFile(file,JSON.stringify(rows)+'\n',{flag:'wx'});
const outerFile=file.replace(/\.json$/,'')+'-outer.json';await writeFile(outerFile,JSON.stringify(outer)+'\n',{flag:'wx'});
console.log(JSON.stringify({file,outerFile,grants:rows.map(r=>({origin:r.origin,grant:r.grant})),outer:outer.map(r=>r.label)}));
