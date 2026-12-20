/** Narrow 1-hour counterfactual. For each completed keep world, compare the identical
 * authenticated 30-day input prefix with the older steward who permits passive tower
 * progression after floor 1 and does not deliberately seek foreground floors 21–31.
 * This changes actions, not game code/eligibility, and is not a 30-day replacement. */
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,access} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {join,resolve,isAbsolute} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const args=process.argv.slice(2),val=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d
const game=resolve(val('--source',process.cwd())),input=val('--input'),out=val('--out'),here=fileURLToPath(new URL('.',import.meta.url));assert(isAbsolute(input)&&isAbsolute(out))
await mkdir(out)
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=async dir=>{const m=JSON.parse(await readFile(join(dir,'run27.json'))),read=async key=>{const f=m.files.find(f=>f.file===key);assert(f);const b=await readFile(join(dir,key));assert.equal(hash(b),f.sha);return JSON.parse(gunzipSync(b))};return {m,events:await read('native-receipts27.json.gz'),bouts:await read('native-tower27.json.gz')}}
const prod=await raw(input);assert.equal(prod.m.policy,'keep');assert.equal(prod.m.seconds,2592000)
let generator=await readFile(join(here,'natural.mjs'),'utf8')
const prior=generator
generator=generator.split('\n').filter(l=>!l.startsWith('one("s.bestTowerWave<(role')&&!(l.startsWith('one("if(!s.towerAuto.enabled')&&l.includes("move('auto',a"))).join('\n')
assert(generator!==prior)
generator=generator.replace("new URL('./campaign.mjs',import.meta.url).href",JSON.stringify(pathToFileURL(join(here,'campaign.mjs')).href))
const start=generator.indexOf("src=src.slice(0,src.indexOf('await started();'))"),end=generator.indexOf("const generated=join(out,'native-route-host.mjs')")
assert(start!==-1&&end>start)
generator=generator.slice(0,start)+
 "src=src.slice(0,src.indexOf('await started();'))+\"await started();natural27.begin();openings();const final=natural27.end();assert.equal((now-epoch)/1000,3600);await saveBundle(dir,{...final,trace:events,seconds:(now-epoch)/1000,hostActions,foregroundSeconds,fightSeconds,waitSeconds,policy:'keep',seed});\";\n"+
 generator.slice(end)
const script=join(out,'one-hour-older-steward.mjs');await writeFile(script,generator,{flag:'wx'})
const old=join(out,'ordinary-player-action');const child=spawnSync(process.execPath,[script,'--source',game,'--seed',String(prod.m.seed),'--policy','keep','--out',old],{encoding:'utf8',cwd:game,env:{...process.env,GOMAXPROCS:'2'}})
if(child.status!==0)throw Error((child.stderr??'').replace(/data:text\/javascript;base64,[\w+/=]+/g,'<compiled>').slice(-2000))
const control=await raw(old);assert.equal(control.m.seconds,3600)
const {build}=await import(pathToFileURL(join(game,'node_modules/esbuild/lib/main.js')).href);
const mod=await build({stdin:{resolveDir:game,contents:"export {runInkDuel} from './src/engine/towerInk';export {parseSave} from './src/engine/saveEngine';export {readLifetime} from './src/engine/natalCraft/lifetime/core';"},bundle:true,write:false,platform:'node',format:'esm',target:'node24',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
const G=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'));Math.random=()=>.5
for(const [r,dir] of [[control,old],[prod,input]]){
 const source=JSON.parse(gunzipSync(await readFile(join(dir,'native-saves27.json.gz')))),sav=new Map(source.map(x=>[x.sha,x.bytes]));
 for(const row of r.bouts.filter(x=>x.life===1&&x.at<=3600000))assert.equal(hash(JSON.stringify(G.runInkDuel(row.opening,row.tape))),row.digest)
 for(const row of r.events.drops.filter(x=>x.life===1&&x.at<=3600000&&!x.oldReference&&x.via==='tower')){
  const raw=sav.get(row.after);assert.equal(hash(raw),row.after);const s=G.parseSave(raw,JSON.parse(raw).lastSavedAt);assert(s);const o=G.readLifetime(s).items.find(x=>x.id===row.id);assert(o);assert.equal(o.source,row.source);assert.equal(o.species,row.species);assert.equal(o.aspect27??0,row.aspect)
 }}
const summary=(r)=>({seed:r.m.seed,world:r.events.checkpoints[0].world,terrain:r.events.checkpoints[0].terrain,
 nativeFights:r.bouts.filter(f=>f.life===1&&f.at<=3600000).map(x=>[x.floor,x.won,x.ticks,x.digest]),
 sources:r.events.drops.filter(x=>x.life===1&&x.at<=3600000&&!x.oldReference&&x.via==='tower').map(x=>({id:x.id,species:x.species,source:x.source,aspect:x.aspect,at:x.at,fullRawV21:x.after}))})
const a=summary(control),b=summary(prod);assert.equal(a.world,b.world);assert.deepEqual(a.terrain,b.terrain)
const report={scope:'one-hour-real-store-foreground-provenance-not-drop-odds',priorSteward:a,activeFrontier:b}
await writeFile(join(out,'comparison.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({seed:a.seed,old:a.sources.map(x=>x.species),deliberate:b.sources.map(x=>x.species)}))
