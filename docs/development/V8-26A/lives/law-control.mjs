// Two real continuations of one (not two) independently retained natural third-life stop.
// Each choice has a separate process, Store, durable-byte map, RNG and V21 re-read.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,isAbsolute,relative,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {prepareGame} from './prepare-game.mjs'
import {fulfillRite} from '../../V8-25A/lives/finish-rite.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex'),S=process.argv.slice(2),v=(k,d)=>S.includes(k)?S[S.indexOf(k)+1]:d
const src=resolve(v('--source',process.cwd())),dest=v('--out')
if(S.includes('--child')){
 const bag=resolve(v('--child')),opt=v('--policy'),f=v('--fixture'),kit=v('--engine'),raw=await readFile(f,'utf8'),fixture=JSON.parse(raw),seed=17
 let t=fixture.lastSavedAt,r=seed;Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
 const disk=new Map([['wendao_changsheng_save_v1',raw]])
 globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,x)=>disk.set(k,x),removeItem:k=>disk.delete(k)}
 globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
 const g=await import(pathToFileURL(kit));g.inkSynth.enabled=false;const get=g.store.getState
 const events=[],state=()=>{const x=get(),q=g.readAscensionRecovery(x,t);return {life:x.reincarnationCount+1,stage:[x.realmIndex,x.realmSubStage],ascensions:x.ascensionCount,
      active:[...x.equippedLaws],verified:q?.facts.verifiedEquipped??[],missing:q?.facts.missingGates??[],installedGeneration:q?.facts.installedGeneration??null,stones:x.spiritStones,daoEssence:x.daoEssence}}
 const emit=(kind,data={})=>events.push({kind,wallMs:t-fixture.lastSavedAt,at:state(),...data})
 const first=state();assert.equal(first.life,3);assert.deepEqual(first.stage,[10,2]);assert.deepEqual(first.missing,[{id:'laws',current:0,required:2}])
 assert.equal(first.installedGeneration,2);emit('opening',{v21:hash(raw)})
 if(opt==='accept')for(let n=0;n<2;n++){
     const s=get(),special=g.readAscensionRecovery(s,t)?.step?.equipBeforeWitness,choice=g.readRealmChoice26?.(s,{pace:'active',skipClaim:true})?.primary
     // Keep the already public, truthful target-specific route when the general reader points elsewhere.
     const isGeneral=choice?.action.method==='changeLaw'&&typeof choice.action.args[0]==='string'&&choice.action.args[0]===special?.id
     const id=isGeneral?choice.action.args[0]:special?.id;assert(id&&s.learnedLaws.includes(id)&&!s.equippedLaws.includes(id),'laws.existing-choice')
     assert(s.changeLaw(id),'laws.signed-choice');emit('voluntary-equip',{id,from:isGeneral?'realm-reader-26':'readAscensionRecovery',declined:'do-not-change'})
     assert.equal(state().verified.length,0,'laws.equip-not-witness')
   }
 const past=t;t+=28800000;get().resumeFromBackground(past);emit('eight-hour-return')
 if(opt==='accept'){
   assert.equal(state().missing.length,0,'laws.true-witness');assert.deepEqual([...state().verified].sort(),['emerald_rebirth','mirror_imprint'])
   const rite=fulfillRite(g,ms=>{const d=Math.max(1,Math.round(ms));t+=d;get().tick(d/1000)});emit('voluntary-rite',{rite})
 }else{assert.deepEqual(state().stage,[10,2]);assert.deepEqual(state().missing,[{id:'laws',current:0,required:2}]);assert.equal(state().ascensions,first.ascensions)}
 const bytes=g.serializeSave(get(),t),back=g.parseSave(bytes,t);assert(back&&back.realmIndex===get().realmIndex&&back.reincarnationCount===2)
 const log=events.map(e=>JSON.stringify(e)+'\n').join('')
 await writeFile(join(bag,'events.jsonl'),log,{flag:'wx'});await writeFile(join(bag,'terminal.v21.json'),bytes,{flag:'wx'})
 await writeFile(join(bag,'reading.json'),JSON.stringify({policy:opt,fixture:hash(raw),events:hash(log),ending:hash(bytes)})+'\n',{flag:'wx'})
}else if(S.includes('--check')){
 console.log(JSON.stringify(await verifyLaw(resolve(v('--check')))))
}else{
 assert(dest&&isAbsolute(dest)&&relative(src,dest).startsWith('..'+sep),'fresh external directory required')
 const out=resolve(dest);await mkdir(out);const bin=join(out,'native-engine.mjs'),fixture=join(src,'docs/development/V8-25A/lives/law-stall-seed17.v21.json')
 await prepareGame(src,bin);await writeFile(join(out,'source.v21.json'),await readFile(fixture),{flag:'wx'})
 for(const p of ['ignore','accept']){
   const d=join(out,p);await mkdir(d);const done=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',d,'--fixture',fixture,'--engine',bin,'--policy',p],{stdio:'inherit'});assert.equal(done.status,0,'laws.child.'+p)
 }
 const result=await verifyLaw(out);await writeFile(join(out,'audit.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result))
}
export async function verifyLaw(dir){
 const bytes=await readFile(join(dir,'source.v21.json')),sha=hash(bytes)
 assert.equal(sha,'2236404476c7dd585c4c9204e418f61a1d8d59c73193282725e47b5aba380909','laws.natural-third-life-input')
 const native=JSON.parse(await readFile(join(dir,'native-manifest.json')))
 assert.equal(hash(await readFile(join(dir,'native-engine.mjs'))),native.binarySHA)
 const out={}
 for(const p of ['ignore','accept']){
   const d=join(dir,p),text=await readFile(join(d,'events.jsonl'),'utf8'),end=await readFile(join(d,'terminal.v21.json')),v=JSON.parse(end),events=text.trimEnd().split('\n').map(JSON.parse),r=JSON.parse(await readFile(join(d,'reading.json')))
   assert.equal(r.events,hash(text));assert.equal(r.ending,hash(end));assert.equal(r.fixture,sha);assert.equal(events[0].v21,sha)
   const visit=events.find(x=>x.kind==='eight-hour-return'),put=events.filter(x=>x.kind==='voluntary-equip'),rite=events.find(x=>x.kind==='voluntary-rite')
   assert.equal(visit.wallMs,28800000);assert.equal(v.reincarnationCount,2)
   assert.equal(put.length,p==='accept'?2:0);assert(put.every(x=>x.at.verified.length===0));assert.equal(visit.at.verified.length,p==='accept'?2:0)
   assert.equal(v.realmIndex,p==='accept'?11:10);assert.equal(v.ascensionCount,events[0].at.ascensions+Number(p==='accept'))
   if(p==='accept'){assert(rite?.rite.actual.some(x=>x.result==='victory'));assert.equal(rite.rite.actual.filter(x=>x.guard).length,9)}else assert.equal(rite,undefined)
   out[p]={inputSHA:sha,actions:put.map(x=>({id:x.id,from:x.from})),hours:8,verified:visit.at.verified,realm:v.realmIndex,ascensions:v.ascensionCount,mirrorTicks:rite?.rite.actual.find(x=>x.mirrorTicks)?.mirrorTicks??null,terminalSHA:r.ending}
 }
 return out
}
