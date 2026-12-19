import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
export const key='wendao_changsheng_save_v1',t=1800000000000,H=3600000;
export const sum=x=>createHash('sha256').update(x).digest('hex');
export function read(p){return JSON.parse(fs.readFileSync(p,'utf8'))}
export function json(p,v){fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n')}
export function argument(){
 const [phase,distPath,parent]=process.argv.slice(2); assert(['baseline','round1','round2'].includes(phase)&&distPath&&parent,'PHASE DIST EVIDENCE');
 const dir=path.resolve(parent,phase);assert(path.relative(process.cwd(),dir).startsWith('..'+path.sep),'storage must be outside package');fs.mkdirSync(dir,{recursive:true});return {phase,dist:path.resolve(distPath),dir};
}
// Never reseed a candidate: the native first log has a non-gameplay Date.now/Math.random id.
export function pairedInput(phase,tag,native){
 if(phase==='baseline')return native;
 const baseline=process.env.V825_BASE_INPUTS;
 assert(baseline,'V825_BASE_INPUTS must be the captured baseline phase directory');
 const saved=fs.readFileSync(path.resolve(baseline,tag,'input.v21.json'),'utf8');
 const normalize=raw=>{const s=JSON.parse(raw);s.logs=s.logs.map(({id,timestamp,...fact})=>fact);return s};
 assert.deepEqual(normalize(saved),normalize(native),tag+' native generator drift outside log clock/id');
 return saved;
}
export function makeDir(dir,n){const p=path.join(dir,n);fs.mkdirSync(p,{recursive:false});return p}
export async function serving(dist){
 const s=await preview({configFile:false,publicDir:false,build:{outDir:path.resolve(dist)},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
 return {server:s,origin:'http://127.0.0.1:'+s.httpServer.address().port};
}
export const pw=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
export const launchOptions={headless:true,executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-background-networking','--disable-component-update']};
export async function inputs(){
 const r=await build({stdin:{contents:`import {createInitialState,serializeSave} from './src/engine/saveEngine';import {REALMS} from './src/data/realms';import {seededRandom} from './src/utils/random';export function fresh(seed){ const t=${t};return serializeSave(createInitialState(t,seededRandom(seed)),t)}; export function old(){const t=${t};const s=createInitialState(t,seededRandom(17));s.realmIndex=4;s.unlockedSystems=[...REALMS[4].unlocksSystems];s.towerAuto.enabled=false;s.soundEnabled=false;s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=s.imprintedSweepWave=10;s.herbs={green_spirit_grass:15};return serializeSave(s,t)}`,resolveDir:process.cwd(),loader:'ts'},format:'esm',platform:'node',target:'node24',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
 return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'));
}
export const snapshot=s=>({bouts:s.towerInk?.bouts,frontier:s.bestTowerWave,paid:s.towerRewardWave,serial:s.sweepSerial,stones:s.spiritStones,herbs:s.herbs,quest:s.mainQuest,meridian:s.meridianLevels,choice:s.relicLifetime?.slots?.weapon,originals:s.relicLifetime?.items?.map(x=>({id:x.id,species:x.species,source:x.source,obtained:x.obtained})),head:s.pendingCuratedPick?.optionIds??null,queue:s.queuedCuratedPicks});
export async function gpuIndependentSetup(p,{seed,at}){
 await p.addInitScript(({seed,at})=>{let n=seed;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);const Real=Date;window.Date=new Proxy(Real,{get:(target,prop)=>prop==='now'?()=>at:Reflect.get(target,prop),construct:(target,args)=>Reflect.construct(target,args.length?args:[at]),apply:()=>new Real(at).toString()});},{seed,at});
}
export function errorsFor(p,log){p.on('pageerror',e=>log.errors.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))log.console.push({type:m.type(),text:m.text().slice(0,450)})})}
export const pngData=p=>fs.readFileSync(p);
