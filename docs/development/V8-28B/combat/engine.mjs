import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {join,resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';import {gzipSync,gunzipSync} from 'node:zlib';
export const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..');
export const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const imports=`export * from './src/engine/towerInk'; export {readAspectCombat27,readAspectRule27} from './src/engine/treasures27/fieldFacts'; export {readTreasureChoices27,tryTreasureChoice27} from './src/engine/treasures27/choice';export {makeHordeSetup,openInkFloor} from './src/engine/towerFusion';export {readLifetime} from './src/engine/natalCraft/lifetime/core';export {trialBattleFacts24} from './src/engine/equipmentJourney/lifetime/battleFacts';export {relicTrail} from './src/engine/towerInk/lifetime';export {createInitialState,serializeSave,parseSave,SAVE_KEY} from './src/engine/saveEngine';export {useWorldStore as store} from './src/store/worldStore';export {saveSession} from './src/store/saveSession';export {seededRandom} from './src/utils/random';export * from './src/store/natalCraft';`;
const b=await build({stdin:{contents:imports,resolveDir:root},absWorkingDir:root,metafile:true,bundle:true,write:false,platform:'node',target:'node24',format:'esm',define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
export const sources=Object.fromEntries(Object.keys(b.metafile.inputs).filter(k=>k.startsWith('src/')).sort().map(k=>[k,hash(readFileSync(join(root,k.split('?')[0])))]));
export const engineHash=hash(sources);export const E=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64')),get=E.store.getState;
export const wood='old:relic_wooden_sword',epoch=1798471800000, families=['silk_sword','iron_cleaver','venom_gourd','earth_seal','jiuxiao_armor','water_mirror'];
export const shape=Object.freeze({payload:'native',trigger:'outward',aim:'crowd',branches:1,tether:false,hold:0});
export const cmd={type:'forge',id:wood,sourceIds:[],shape};
export function put(p,x){mkdirSync(dirname(p),{recursive:true});const buf=typeof x==='string'?x:JSON.stringify(x);writeFileSync(p,p.endsWith('.gz')?gzipSync(buf,{level:4}):buf)}
export const read=p=>JSON.parse(p.endsWith('.gz')?gunzipSync(readFileSync(p)):readFileSync(p));
export const held=o=>o&&o.phase==='body'&&o.owner==='self'&&o.holder==='self';
export function mount(raw,rng){const meta=JSON.parse(raw);Date.now=()=>meta.lastSavedAt; Math.random=E.seededRandom(rng);
 const disk=new Map([[E.SAVE_KEY,raw]]),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 globalThis.localStorage=storage;globalThis.window={localStorage:storage};
 const s=E.saveSession.load();assert.equal(s.saveStatus,'ready');E.store.setState({...s.state,saveStatus:'ready',saveEpoch:(get().saveEpoch??0)+1,soundEnabled:false});
 return ()=>disk.get(E.SAVE_KEY)}
export const snap=()=>E.serializeSave(get(),Date.now());
export const check=(x,xtra='')=>{assert(x?.ok,String(x?.reason??'refused')+' '+xtra);return x};
export function tx(op){const p=check(E.previewOriginalAction23(op),JSON.stringify(op));const r=check(E.commitOriginalAction23(p.ticket,{deliberate:true}));return {op,receipt:r.receipt??null,debit:E.readOriginalDebit24(p.ticket)}}
export const item=(s,id)=>E.readLifetime(s).items.find(o=>o.id===id);
export const purse=s=>[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0];
export function collect(arena,uid){
 const fact=E.readAspectCombat27(arena,uid),z=E.inkResult(arena),f=E.trialBattleFacts24(arena),ev=E.relicTrail(arena);
 const body=arena.living?.filter(l=>l.spec.objectId===uid).map(l=>({id:l.spec.objectId,...(l.spec.source?{source:l.spec.source}:{}),facet:l.spec.aspect27??0,events:l.channel.log.filter(q=>q.phase==='hit'&&q.amount>0).length,damage:l.channel.log.filter(q=>q.phase==='hit'&&q.amount>0).reduce((s,q)=>s+q.amount,0)}))??[];
 const sum={result:hash(z),won:z.won,reason:z.reason,ticks:z.ticks,hp:z.hp,enemyHp:z.enemyHp,damage:f.damage,received:f.damageTaken,hits:f.hits,defeated:f.defeated,nativeTrace:hash(arena.log),flights:hash(ev),body,
 fact:fact.ok?{id:uid,release:fact.releaseCount,contacts:fact.contacts.length,actual:fact.actualHealthDebited,interrupted:fact.interrupts,turned:fact.turnedProjectiles,ward:fact.actualWardAdded,push:fact.displacements,targets:fact.positiveTargets,why:fact.observation,stance:fact.stanceEvents.map(e=>[e.tick,e.target,e.why,e.amount]),first:fact.contacts.filter(e=>e.amount>0).slice(0,2).map(e=>[e.tick,e.target,e.amount,e.why])}:null,acceptedTape:hash(z.tape)};
 return sum
}
export function tape(p,f,rep=0){if([0,1,4,5].includes(p))return [];
 const tape=[];const offsets=rep%12,period=[72,108,144][Math.floor(rep/12)%3];
 // Only early fixed commands: all three receive identical inputs; missed/unused actions stay observable.
 const point=(x,y)=>({type:'point',x,y});const events=p===2||p===6?[[1,{type:'q'}],[72+offsets,{type:'guard'}],[126+offsets,{type:'art'}],[178+offsets,{type:'guard'}]]:[[1,point(1+.1*(rep%8),.25)],[31+offsets,{type:'dash'}],[period+33+offsets,{type:'guard'}],[period+76+offsets,{type:'q'}],[period+108+offsets,{type:'art'}]];
 return events.map(([tick,input])=>({tick,input}));
}
export const plan=p=>({form:'sword',stance:p<4?'A':'B',auto:[0,2,3,4,6,7].includes(p)});
export const roster=s=>hash(E.createArena(s).enemies.map(e=>[e.id,e.name,e.role,e.x,e.y,e.maxHp,e.maxPoise,e.spawnTick,e.wave??1]));
export function play(s,t,uid){const a=E.createArena(s);let n=0;while(a.status==='running'){const next=a.tick+1;while(t[n]?.tick===next)E.queueInput(a,t[n++].input);E.stepArena(a)}const final=E.inkResult(a);return {sample:collect(a,uid),final}}
