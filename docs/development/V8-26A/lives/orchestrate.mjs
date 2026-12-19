import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {readFile,readdir,mkdir,mkdtemp,writeFile,copyFile,realpath} from 'node:fs/promises'
import {resolve,join,relative,isAbsolute,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {checkRun,checkBatch,legacyPair,compare,decisionFingerprint} from './check.mjs'
import {profiles,seeds,holdouts} from './policies.mjs'
const args=process.argv.slice(2),v=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d
const source=resolve(v('--source',process.cwd())),peer=resolve(v('--base-source',process.env.V826_BASE_SOURCE??join(source,'../wendao-v826-base')))
const root=fileURLToPath(new URL('../',import.meta.url)),driver=join(root,'lives/batch.mjs'),workers=v('--workers','2')
async function spawnOne(script,flags){await new Promise((ok,no)=>{const child=spawn(process.execPath,[script,...flags],{stdio:'inherit'});child.on('error',no);child.on('exit',c=>c===0?ok():no(Error(script+': '+c)))})}
const read=async(p,k)=>JSON.parse(await readFile(join(p,k),'utf8'))
async function checkTables(out,create=false){
 for(const [name,extra] of [['paired-worlds.csv',['--csv']],['life-tables.json',[]]]){
   const r=spawnSync(process.execPath,[join(root,'lives/tables.mjs'),out,...extra],{encoding:'utf8',maxBuffer:32*1024*1024})
   assert.equal(r.status,0,'lives26.tables.'+name+': '+r.stderr)
   if(create)await writeFile(join(out,name),r.stdout,{flag:'wx'})
   else assert.equal(await readFile(join(out,name),'utf8'),r.stdout,'lives26.recomputed-table.'+name)
 }
}
async function evidence(out,negative=false){
 const groups={}
 const fingerprints=[]
 for(const k of ['base','adopt','ignore']){const dir=join(out,'cohort-'+k);groups[k]=await checkBatch(dir,negative&&k==='base');fingerprints.push(await decisionFingerprint(dir))}
 assert.deepEqual(fingerprints[0],fingerprints[1],'lives26.base-adopt-same-decisions');assert.deepEqual(fingerprints[1],fingerprints[2],'lives26.ignore-adopt-same-decisions')
 const p=compare(groups),routes=await checkBatch(join(out,'routes-adopt')),before=await checkBatch(join(out,'routes-base')),decades=await checkBatch(join(out,'decade'))
 assert.equal(routes.length,18);assert.equal(before.length,18);assert.equal(decades.length,1)
 const expectedTracks=['traditional','free','adaptive'].flatMap(k=>[17,42,73,...holdouts].map(seed=>k+'-'+seed)).sort()
 for(const side of [routes,before])assert.deepEqual(side.map(r=>r.route+'-'+r.seed).sort(),expectedTracks,'lives26.exact-route-and-held-seed-coverage')
 for(const names of [['cohort-base','routes-base','law-base'],['cohort-adopt','cohort-ignore','routes-adopt','decade','pilot','omitted-bag','path-switch','law-adopt']]){
   const native=await Promise.all(names.map(x=>read(join(out,x),'native-manifest.json')))
   assert(native.every(x=>x.sourceInputSHA===native[0].sourceInputSHA&&x.binarySHA===native[0].binarySHA),'lives26.one-native-revision-for-'+names[0])
 }
 for(const r of routes){const b=before.find(v=>v.seed===r.seed&&v.route===r.route);assert.deepEqual(r.start,b.start);assert(r.checkpointCount>=4)}
 const legacy=await legacyPair(join(out,'legacy-base'),join(out,'legacy-final'))
 const pilot=await checkBatch(join(out,'pilot'))
 assert.equal(pilot.length,10);assert(pilot.every(q=>q.seed===17&&q.phase==='pilot'),'lives26.tune-on-training-only')
 assert.deepEqual(pilot.map(q=>q.profile).sort(),Object.keys(profiles).sort())
 const firstRound=pilot.map(x=>{const q=groups.adopt.find(v=>v.seed===x.seed&&v.profile===x.profile);assert(q)
   return {profile:x.profile,seed:x.seed,before:{stage:x.stage,floor:x.floor,losses:x.losses,stones:x.final.stones,spent:x.gross.stones,events:x.eventsSHA},
     after:{stage:q.stage,floor:q.floor,losses:q.losses,stones:q.final.stones,spent:q.gross.stones,events:q.eventsSHA}}
 })
 // This matched calibration remains visible even when the current game has removed the old cost.
 const carry=await checkRun(join(out,'carry-control'))
 const named=routes.find(x=>x.route==='traditional'&&x.seed===17);assert.equal(carry.life,2)
 const switched=(await checkBatch(join(out,'path-switch')))[0];assert.equal(switched.afterReturnRoute,'adaptive')
 const arrival=async(dir)=>(await read(dir,'checkpoints.json')).find(x=>x.label==='life-2-arrival')
 const fixedDir=join(out,'routes-adopt/traditional-17'),switchDir=join(out,'path-switch/traditional-17')
 assert.deepEqual(await arrival(fixedDir),await arrival(switchDir),'lives26.switch-shared-real-prefix')
 const laws={}
 for(const side of ['base','adopt']){
   const dir=join(out,'law-'+side),old=await read(dir,'audit.json')
   const cmd=spawnSync(process.execPath,[join(root,'lives/law-control.mjs'),'--check',dir],{encoding:'utf8'})
   if(cmd.status!==0)throw Error('lives26.third-life.'+side+': '+cmd.stderr)
   const check=JSON.parse(cmd.stdout);assert.deepEqual(check,old,'lives26.legacy-law-recomputed');laws[side]=check
 }

 const singleCarry=await read(join(out,'single-carry'),'audit.json')
 const carryCheck=spawnSync(process.execPath,[join(root,'lives/carry-control.mjs'),'--check',join(out,'single-carry'),'--route-batch',join(out,'routes-adopt')],{encoding:'utf8'})
 if(carryCheck.status!==0)throw Error('lives26.single-variable-carry: '+carryCheck.stderr)
 assert.deepEqual(singleCarry,JSON.parse(carryCheck.stdout))
 const collector=await read(join(out,'collector-continuation'),'audit.json')
 const hunter=spawnSync(process.execPath,[join(root,'lives/collector-hunt.mjs'),'--check',join(out,'collector-continuation'),'--cohort',join(out,'cohort-adopt'),'--source',source],{encoding:'utf8'})
 if(hunter.status!==0)throw Error('lives26.post-horizon-collector: '+hunter.stderr)
 assert.deepEqual(collector,JSON.parse(hunter.stdout))
 const language=spawnSync(process.execPath,[join(root,'lives/format-replay.mjs'),'--check',join(out,'format-proof'),'--batches',out],{encoding:'utf8'})
 if(language.status!==0)throw Error('lives26.historical-policy-source: '+language.stderr)
 const formatProof=JSON.parse(language.stdout);assert.equal(formatProof.replays,10)
 return {version:2,formatProof,collector,singleCarry,thirdLifeLaw: laws,switchedLife:{from:'traditional',to:'adaptive',prefix:(await arrival(fixedDir)).sha,unchanged:{ending:named.terminal.sha,wood:named.terminal.wood,world:named.wallMs,active:named.activeMs},changed:{ending:switched.terminal.sha,wood:switched.terminal.wood,world:switched.wallMs,active:switched.activeMs}},profiles:p.stats,paired:p.paired,holdout:p.holdout,raw:p.edges,
   positiveHeld:p.heldBenefits.map(x=>({role:x.role,seed:x.seed,achievements:x.achievements,...x.delta})),
   milestoneHeld:p.milestoneHeld.map(x=>({role:x.role,seed:x.seed,which:x.milestoneBenefits,terminalVerdict:x.verdict,...x.delta})),tradeoffs:p.tradeoffs.map(x=>({role:x.role,seed:x.seed,...x.delta})),
   realmComparisons:routes.map(q=>({route:q.route,seed:q.seed,life:q.life,world:q.wallMs,active:q.activeMs,wood:q.terminal.wood,losses:q.losses,firstFailure:q.firstLossCause,provenNaturalRetry:q.confirmedRecovery,milestones:q.milestones,firstEffectiveInvestment:q.firstEffectiveInvestment,suggestions:q.suggestions,adopted:q.adopted})),
   decade:decades.map(q=>({seed:q.seed,world:q.wallMs,active:q.activeMs,transitions:q.transitions,stage:q.stage,life:q.life,actualLives:q.lives})),
   legacy:{count:legacy.length,ledgerEqual:legacy.filter(x=>x.ledger).length,V21Equal:legacy.filter(x=>x.V21).length,differences:legacy.filter(x=>!x.ledger||!x.V21)},
   pilot:{paired:firstRound,refusedTransfer:[carry.terminal.wood,named.terminal.wood]}}
}
if(args.includes('--check')||args.includes('--negative')||args.includes('--report')){
 const isBad=args.includes('--negative'),report=args.includes('--report'),out=resolve(v(isBad?'--negative':report?'--report':'--check'))
 const r=await evidence(out,isBad)
 const heldPairs=new Set([...r.positiveHeld,...r.milestoneHeld].map(x=>x.role+':'+x.seed));assert(heldPairs.size>=3,'lives26.at-least-three-audited-held-benefits')
 if(report)await writeFile(join(out,'comparison.json'),JSON.stringify(r,null,2)+'\n',{flag:'wx'})
 else assert.deepEqual(r,await read(out,'comparison.json'),'lives26.recomputed-comparison')
 await checkTables(out,report)
 console.log(JSON.stringify({paired:r.paired,held:r.holdout,legacy:r.legacy.count,eligibleHeld:r.positiveHeld.length,allRoutes:r.realmComparisons.length}));process.exit(0)
}
const destination=v('--out'),out=destination?resolve(destination):await mkdtemp(join(tmpdir(),'wendao26-lives-'))
assert(!destination||isAbsolute(destination));assert(relative(source,out).startsWith('..'+sep),'output external only');if(destination)await mkdir(out)
const batch=(where,path,options)=>spawnOne(driver,['--source',where,'--out',join(out,path),'--workers',workers,...options])
if(!args.includes('--full')){
 await batch(source,'smoke',['--mode','cohort','--arm','adopt','--seed','17','--profile','traditional']);const actual=await checkBatch(join(out,'smoke'))
 await spawnOne(join(root,'routes.mjs'),['--source',source,'--seed','17','--route','traditional','--out',join(out,'route')]);const life=await checkRun(join(out,'route'))
 console.log(JSON.stringify({out,realCohort:actual[0].terminal.sha,completeRoute:life.eventsSHA}));process.exit(0)
}
console.log('OUTPUT='+out)
for(const [where,label] of [[peer,'legacy-base'],[source,'legacy-final']]){
 const start=await readdir(out)
 // Native baseline-V25 driver produces its own fresh directory and is never modified here.
 await spawnOne(join(where,'docs/development/V8-25A/lives/audit.mjs'),['--source',where,'--full','--workers',workers,'--out-parent',out])
 const actual=(await readdir(out)).find(x=>x.startsWith('v825-lives-')&&!start.includes(x));assert(actual)
 const {rename}=await import('node:fs/promises');await rename(join(out,actual),join(out,label))
}
for(const [arm,where] of [['base',peer],['ignore',source],['adopt',source]])await batch(where,'cohort-'+arm,['--mode','cohort','--arm',arm])
await spawnOne(join(root,'lives/collector-hunt.mjs'),['--source',source,'--cohort',join(out,'cohort-adopt'),'--out',join(out,'collector-continuation')])
for(const [arm,where] of [['base',peer],['adopt',source]])await batch(where,'routes-'+arm,['--mode','route','--arm',arm])
await spawnOne(join(root,'lives/carry-control.mjs'),['--route-batch',join(out,'routes-adopt'),'--out',join(out,'single-carry')])
await batch(source,'decade',['--mode','decade','--route','traditional','--seed','17','--arm','adopt'])
await batch(source,'pilot',['--mode','cohort','--seed','17','--arm','adopt','--phase','pilot'])
await batch(source,'path-switch',['--mode','route','--route','traditional','--after-return-route','adaptive','--seed','17','--arm','adopt'])
for(const [where,label] of [[peer,'law-base'],[source,'law-adopt']])await spawnOne(join(root,'lives/law-control.mjs'),['--source',where,'--out',join(out,label)])
await batch(source,'omitted-bag',['--mode','route','--route','traditional','--seed','17','--arm','adopt','--phase','pre-carry'])
// Retain both the authenticated batch and its convenient direct test-run counterpart.
const {cp}=await import('node:fs/promises');await cp(join(out,'omitted-bag/traditional-17'),join(out,'carry-control'),{recursive:true,errorOnExist:true})
await spawnOne(join(root,'lives/format-replay.mjs'),['--batches',out,'--out',join(out,'format-proof')])
const r=await evidence(out)
const heldPairs=new Set([...r.positiveHeld,...r.milestoneHeld].map(x=>x.role+':'+x.seed));assert(heldPairs.size>=3,'lives26.at-least-three-audited-held-benefits')
await writeFile(join(out,'comparison.json'),JSON.stringify(r,null,2)+'\n',{flag:'wx'})
await checkTables(out,true)
console.log(JSON.stringify({out,paired:r.paired,legacy:r.legacy,positiveHeld:r.positiveHeld.length,completeRoutes:r.realmComparisons.length}))
