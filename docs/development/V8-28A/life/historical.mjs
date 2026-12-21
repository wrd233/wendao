// The source that produced the OLD 0/64 (not a replay at the newer frozen base).
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {digest} from './host.mjs'
const here=dirname(fileURLToPath(import.meta.url)),src=resolve(here,'../../../..'),output=resolve(process.argv[2]),dst=join(output,'historical'),copy=join(dst,'V8-27A-signed-source')
assert(output!==src&&!output.startsWith(src+'/'));mkdirSync(dst,{recursive:true})
const source='0e62121282c7d0de69a3d24eb3858504cbc0f9c4',oldApproval='e8dc577553e918858b405c21e6634076e20a2d66'
const run=(p,a,cwd=src,env={})=>{const r=spawnSync(p,a,{cwd,env:{...process.env,...env},stdio:'inherit'});assert.equal(r.status,0,p+' '+a.join(' '))}
if(!existsSync(join(copy,'.git'))){run('git',['clone','--no-checkout','--local',src,copy]);run('git',['checkout','--detach',source],copy)}
assert.equal(spawnSync('git',['rev-parse','HEAD'],{cwd:copy,encoding:'utf8'}).stdout.trim(),source)
assert.equal(spawnSync('git',['diff','--name-only',source,oldApproval,'--','src'],{cwd:src,encoding:'utf8'}).stdout,'')
if(!existsSync(join(copy,'node_modules','esbuild'))){
 const sameLock=digest(readFileSync(join(copy,'package-lock.json')))===digest(readFileSync(join(src,'package-lock.json')))
 const cp=sameLock&&process.platform==='linux'&&spawnSync('cp',['-al',join(src,'node_modules'),join(copy,'node_modules')]);if(!cp||cp.status!==0)run('npm',['ci','--no-audit','--no-fund'],copy)
}
const old=join(src,'docs/development/V8-27A/lives'),bin=join(dst,'world.mjs')
run(process.execPath,[join(old,'engine.mjs'),copy,bin],src,{LIFE27_EXPORTS:join(old,'candidate-exports.mjs')})
for(const policy of ['natural','dedicated']){
 const out=join(dst,policy);mkdirSync(out,{recursive:true})
 run(process.execPath,[join(old,'world.mjs'),JSON.stringify({mode:'pair',pace:'away',policy,arm:'candidate',seed:17,source:copy,binary:bin,out})])
}
let t=1790000000000,R=17,disk=new Map();Date.now=()=>t;Math.random=()=>((R=(Math.imul(R,1664525)+1013904223)>>>0)/4294967296)
const io={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(bin));const records=[]
for(const policy of ['natural','dedicated']){
 const r=JSON.parse(gunzipSync(readFileSync(join(dst,policy,'row.json.gz')))),raw=gunzipSync(readFileSync(join(dst,policy,'terminal.v21.json.gz'))).toString();t=JSON.parse(raw).lastSavedAt;R=17
 disk=new Map([[g.SAVE_KEY,raw]]);const l=g.saveSession.load();assert.equal(l.saveStatus,'ready');const get=g.store.getState;g.store.setState({...l.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 const before=get(),goal=g.cultivationGoal(before),from=[before.realmIndex,before.realmSubStage],last=r.daily.at(-1).day,response=before.attemptBreakthrough(),after=get(),to=[after.realmIndex,after.realmSubStage]
 assert.deepEqual(from,[8,1],'OLD stop changed');assert.deepEqual(to,[8,2],'OLD counterfactual did not advance');assert(goal.ready&&last===7&&r.clock.world===8*86400000)
 records.push({policy,seed:17,visits:r.clock.visits,lastActiveDay:last,horizonDay:r.clock.world/86400000,sha:digest(raw),from,to,ready:goal.ready,response:response??null,ascensionBefore:before.ascensionCount})
}
const archived=JSON.parse(readFileSync(join(src,'docs/development/V8-27A/LIFE_SUMMARY.json')))
writeFileSync(join(dst,'results.json'),JSON.stringify({oldSource:source,oldAcceptance:oldApproval,recordedAway:64,recordedAsc:0,
 independentlyReplayed:records.length,heldOutPreviously:archived.heldOut.candidate.byPace.away,records,engine:JSON.parse(readFileSync(bin+'.json'))},null,2)+'\n')
console.log('two original-version terminal files, actual next clicks',records)
