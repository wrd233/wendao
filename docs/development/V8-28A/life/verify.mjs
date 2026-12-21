import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {gunzipSync,gzipSync} from 'node:zlib'
import {audit,checkRow,compactCheck} from './audit.mjs'
import {digest} from './host.mjs'
import {checkCrown,retainedR2} from './crown-check.mjs'
const here=dirname(fileURLToPath(import.meta.url)),src=resolve(here,'../../../..'),fixed='7b56af1abd1c46eb0532b5cd1229b96af355169a'
const [op='--quick',arg]=process.argv.slice(2)
const root=arg?resolve(arg):op==='--check'?null:mkdtempSync(join(tmpdir(),'journey28-life-')),sealed=join(here,'sealed')
if(root){assert(root!==src&&!root.startsWith(src+'/'),'run audits outside git checkout');mkdirSync(root,{recursive:true})}
const cmd=(exe,args,cwd=src,extra={})=>{const b=spawnSync(exe,args,{cwd,env:{...process.env,...extra},stdio:'inherit'});if(b.status!==0)throw Error(exe+': '+args[0]+' failed '+b.status)}
const node=(f,...args)=>cmd(process.execPath,[join(here,f),...args])
const bcode=(dir,src)=>node('batch.mjs','--build',src,dir)
const load=p=>JSON.parse(gunzipSync(readFileSync(p)))
function sealedCheck(){
 const s=JSON.parse(readFileSync(join(sealed,'index.json')))
 const dir=join(sealed,'example'),e=load(join(dir,'row.json.gz')),r=checkRow(e,{k:e.length,seed:e.seed,policy:e.policy,dir})
 assert.equal(r.rawSHA,s.exampleSHA);assert.equal(digest(readFileSync(join(sealed,'metrics.json'))),s.metricsSHA)
 const p=JSON.parse(readFileSync(join(sealed,'metrics.json')));const ledger=load(join(sealed,'world-facts.json.gz'));compactCheck(ledger,p);assert.equal(p.base,fixed);assert.equal(p.manifestSHA,s.manifestSHA)
 for(const ver of ['base','candidate']){const z=p.versions[ver],v=z.profiles;assert.equal(v.ret.length,6);assert.equal(v.retry.waitMs,0);assert.equal(v.firstUse.actual[1].useCredit,1)
   for(const k of ['short','long'])for(const a of Object.values(z.strategies[k]))assert.equal(a.n,k==='long'?32:128)}
 const c=checkCrown(join(sealed,'crown'),p.versions.base.engine.binary,p.versions.candidate.engine.binary,ledger.base.long.find(v=>v.seed===17&&v.policy==='hunter').saves[3]);assert.deepEqual(c,p.crown)
 const hist=JSON.parse(readFileSync(join(sealed,'history/results.json')));assert.equal(digest(readFileSync(join(sealed,'history/results.json'))),s.historicalSHA)
 for(const h of hist.records){const disk=gunzipSync(readFileSync(join(sealed,'history',h.policy,'terminal.v21.json.gz')));assert.equal(digest(disk),h.sha);const state=JSON.parse(disk);assert.deepEqual([state.realmIndex,state.realmSubStage],h.from);assert.deepEqual(h.to,[8,2])}
 return r
}
if(op==='--check'){
 if(!root){console.log('1280 recomputed per-world results plus archived V21s and example native transactions:',sealedCheck().rawSHA,'(full raw recomputation: --check <existing full raw dir>)')}
 else {const z=audit(root,{checkAgainst:existsSync(join(sealed,'metrics.json'))?join(sealed,'metrics.json'):join(root,'metrics.json')})
   const history=JSON.parse(readFileSync(join(root,'historical/results.json')));assert.equal(digest(readFileSync(join(root,'historical/results.json'))),digest(readFileSync(join(sealed,'history/results.json'))));assert.equal(history.records.length,2)
   for(const h of history.records){assert.equal(digest(gunzipSync(readFileSync(join(root,'historical',h.policy,'terminal.v21.json.gz')))),h.sha)
     assert.equal(digest(gunzipSync(readFileSync(join(root,'historical',h.policy,'row.json.gz')))),digest(gunzipSync(readFileSync(join(sealed,'history',h.policy,'row.json.gz')))))}
   const published=JSON.parse(readFileSync(join(root,'manifest.json')));assert.deepEqual(z.manifest,published);console.log('full raw on disk',z.manifest.length,z.result.manifestSHA)}
}else if(op==='--negative'){
 const source=existsSync(join(sealed,'example','row.json.gz'))?join(sealed,'example'):arg&&existsSync(join(root,'candidate','long','17-hunter','row.json.gz'))?join(root,'candidate','long','17-hunter'):null
 assert(source,'expected signed representative (or supplied raw)')
 const base=load(join(source,'row.json.gz')),work=mkdtempSync(join(tmpdir(),'journey28-damaged-'))
 const meta={k:base.length,seed:base.seed,policy:base.policy,dir:source}
 const mut=(name,fn,expected)=>{const r=structuredClone(base);fn(r)
  const file=join(work,name+'.json.gz');writeFileSync(file,gzipSync(JSON.stringify(r)))
  let got='DID NOT REJECT';try{checkRow(load(file),meta)}catch(e){got=e.message}
  assert.equal(got,expected,name+': '+got);console.log('expected refusal',name,got)}
 mut('time-label-not-native',r=>{r.births.seedTime+=100},'world-not-native-terrain')
 mut('event-divergence',r=>{r.ledger.find(e=>e.event==='tower').ticks+=1},'event-payload-fingerprint')
 mut('invented-stone-fee',r=>{r.fights[0].launch.stones++},'launch-fee-or-missing-evidence')
 mut('pretend-positive-equipment',r=>{r.trials[0].better=!r.trials[0].better},'trial-not-better')
 mut('invented-field-gift',r=>{r.attempts[0].result[1]++},'hunt-not-in-accepted-stream')
 mut('missing-saved-world',r=>{r.snapshots.pop()},'absent-checkpoints')
 mut('pretend-crown-from-auto',r=>{
   const v=r.attempts.find(z=>z.crown),e=r.events.find(z=>z.k==='accepted-new-hunt'&&z.crown)
   assert(v&&e);v.crown.manual=false;e.crown.manual=false
 },'auto-cannot-claim-personal-crown')
}else if(op==='--full'){
 assert(root);const frozen=join(root,'source-control')
 if(!existsSync(join(frozen,'.git'))){cmd('git',['clone','--local','--no-checkout',src,frozen]);cmd('git',['-C',frozen,'checkout','--detach',fixed])}
 assert.equal(spawnSync('git',['rev-parse','HEAD'],{cwd:frozen,encoding:'utf8'}).stdout.trim(),fixed)
 assert.equal(spawnSync('git',['status','--porcelain','--untracked-files=no'],{cwd:frozen,encoding:'utf8'}).stdout.trim(),'')
 // No writable link, package/config edit, remote dependency or user save required: copy installed lock-pinned modules in the outside control.
 if(!existsSync(join(frozen,'node_modules','esbuild'))){
   if(process.platform==='linux'&&digest(readFileSync(join(frozen,'package-lock.json')))===digest(readFileSync(join(src,'package-lock.json')))){const cp=spawnSync('cp',['-al',join(src,'node_modules'),join(frozen,'node_modules')]);if(cp.status!==0)cmd('npm',['ci','--no-audit','--no-fund'],frozen)}
   else cmd('npm',['ci','--no-audit','--no-fund'],frozen)
 }
 for(const [side,s] of [['base',frozen],['candidate',src]]){
   const dir=join(root,side);bcode(dir,s);node('batch.mjs','--run',s,dir,'--jobs',process.env.LIFE28_JOBS??'2');node('proofs.mjs',s,dir)
 }
 node('historical.mjs',root);node('ignore-fields.mjs',src,join(root,'candidate/world.mjs'),join(root,'ignore-fields'))
 const coro=join(root,'crown');mkdirSync(coro,{recursive:true});for(const f of retainedR2)copyFileSync(join(sealed,'crown',f),join(coro,f))
 const common=join(root,'base/long/17-hunter/day-14.v21.json.gz');
 for(const [side,key] of [['base','base'],['candidate','r3']])node('crown.mjs',join(root,side,'world.mjs'),common,join(coro,key+'-fifth.json'))
 const x=audit(root);writeFileSync(join(root,'metrics.json'),JSON.stringify(x.result)+'\n');writeFileSync(join(root,'manifest.json'),JSON.stringify(x.manifest)+'\n');console.log('full',x.manifest.length,x.result.manifestSHA,root)
}else if(op==='--quick'){
 const dir=join(root,'quick'),rowdir=mkdtempSync(join(root,'signed-17-'));bcode(dir,src)
 node('campaign.mjs',src,join(dir,'world.mjs'),rowdir,'17','hunter','short')
 const r=checkRow(load(join(rowdir,'row.json.gz')),{k:'short',seed:17,policy:'hunter',dir:rowdir})
 console.log('signed 2h track',JSON.stringify({fights:r.fights,hunts:r.hunts,given:r.awards,foundation:r.foundation,newHunt:r.src}),rowdir)
}else throw Error('expected --quick / --full / --check / --negative')
