// Controlled inputs. No live browser history. Each is re-admitted by the V21 parser.
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
const {outputFiles}=await build({stdin:{resolveDir:resolve('src'),contents:`
export {createInitialState,serializeSave,parseSave} from './engine/saveEngine'
export {seededRandom} from './utils/random'
export {collectWithOrigin,awardOrigin23} from './engine/battleRewards/origin23'
export {readHuntCapacity27} from './engine/battleRewards/recovery27'
export {applyLifetime} from './engine/natalCraft/lifetime/actions'
export {applyGrowth} from './engine/natalCraft/growth'
export {newOriginal,readLifetime} from './engine/natalCraft/lifetime/core'
export {readOriginalJourney24} from './engine/natalCraft/lifetime/journey'
export {startRite23,finishRite23} from './engine/natalCraft/lifetime/rites'
export {startTribulation} from './engine/tribulationEngine'
export {resetMortalLife} from './engine/prestigeEngine'
export {aspect27} from './engine/treasures27/aspect'
export {forgeCost27} from './engine/hunt27/encounters'
`},platform:'node',bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const time=1798471800000,species='relic_jiuxiao_armor';
function fresh(){return api.createInitialState(time,api.seededRandom(8))}
function act(s,a){const r=api.applyLifetime(s,a);assert(r.ok,r.reason);return {...s,...r.patch}}
function record(key,s){
 const raw=api.serializeSave(s,time);
 const restored=api.parseSave(raw,time);
 assert(restored,'parser rejected '+key);
 fs.writeFileSync(out+'/'+key+'.json',raw);
 return restored;
}
const initial=fresh();
let state={...initial,realmIndex:4,realmSubStage:2,bestTowerWave:29,spiritStones:3000,relicEssence:100,
 unlockedSystems:[...new Set([...initial.unlockedSystems,'gear','combat','prestige'])],sceneIntrosSeen:['gear','combat','prestige'],
 herbs:{...initial.herbs,crimson_ginseng:3}};
state={...state,...api.collectWithOrigin(state,[species],api.awardOrigin23(state,'tower','29','frontier'))};
const original=state.relicLifetime.items.find(o=>o.species===species);
const id=original.id;
assert.equal(api.aspect27(original),2);
state=act(state,{kind:'equip',id});
for(let i=0;i<9;i++){
 const w=api.startRite23(state,'breakthrough','5').companion23;
 const during={...state,tribulation:{...api.startTribulation(state),companion23:w}};
 const paid=api.finishRite23(during,w,true);
 assert.deepEqual(api.finishRite23({...during,...paid},w,true),{});
 state={...state,...paid};
}
const report={id,aspect:api.aspect27(original),rights:[]};
for(const count of [0,4,9]){
 let s=state;
 for(const [i,scar] of state.relicLifetime.items.find(o=>o.id===id).scars.entries()){
  if(i<count)s=act(s,{kind:'take',id,rite:scar.id});
  else if(count===4)s=act(s,{kind:i===4?'defer':'decline',id,rite:scar.id});
 }
 const restored=record('thunder'+count,s);
 const {rights}=api.readOriginalJourney24(restored,id);
 assert.equal(rights.issued,9);assert.equal(rights.taken,count);
 report.rights.push(rights);
}
const price=api.forgeCost27(state,species,{method:'field',keep:'all'});
assert.equal(price.material,'crimson_ginseng');report.material=price.material;
const b=api.readLifetime(state);
while(b.items.length<512){
 const o=api.newOriginal(b,'relic_wooden_sword','unknown');
 b.seq++;b.items.push(o);
}
report.full=api.readHuntCapacity27(record('full',{...state,relicLifetime:b}),30);
assert.equal(report.full.free,0);
const next=record('return',api.resetMortalLife({...state,inheritedRelicIds:[species]},fresh(),null,0));
report.after=api.readOriginalJourney24(next,id)?.phase;
assert.equal(report.after,'projection');
fs.writeFileSync(out+'/cases.json',JSON.stringify(report,null,2));
console.log(report);
let earned=JSON.parse(fs.readFileSync(new URL('fixtures/lessonUsed.json',import.meta.url)));
earned={...earned,realmIndex:3,relicEssence:12,spiritStones:4000};
const wood='old:relic_wooden_sword';
earned=act(earned,{kind:'equip',id:wood});
earned=act(earned,{kind:'bind',id:wood});
assert.equal(record('arms',earned).relicLifetime.contract,wood);
const oldV21=JSON.parse(fs.readFileSync(new URL('fixtures/sword.v21.json',import.meta.url)));
const patrol={...oldV21,lastSavedAt:time,bestTowerWave:4,sceneIntrosSeen:oldV21.unlockedSystems,tracking:'main',
 herbs:{...oldV21.herbs,green_spirit_grass:10},unlockedSystems:[...new Set([...oldV21.unlockedSystems,'gear','combat'])]};
patrol.sceneIntrosSeen=patrol.unlockedSystems;
const plain=api.applyGrowth(patrol,{kind:'smith',species:'relic_wooden_sword',method:'plain',keep:'all'});
assert(plain.ok,plain.reason);
let spare={...patrol,...plain.patch};
const duplicate=spare.relicLifetime.items.find(o=>o.source.startsWith('smith:plain:'));
assert(duplicate);assert(api.applyGrowth(spare,{kind:'reclaim',objectId:duplicate.id}).ok);
spare=act(spare,{kind:'lock',id:duplicate.id});
assert(!api.applyGrowth(spare,{kind:'reclaim',objectId:duplicate.id}).ok);
record('detour',spare);
