import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {readFile,mkdir,readdir,access,open,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {resolve,join,relative,isAbsolute,sep,basename} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {discovery,holdout,policies} from './campaign.mjs'
const arg=process.argv.slice(2),flag=name=>arg.includes(name),option=(name,d)=>flag(name)?arg[arg.indexOf(name)+1]:d
const root=resolve(option('--source',process.cwd())),here=fileURLToPath(new URL('.',import.meta.url)),dir=option('--full',option('--resume',option('--check',option('--one',''))))
assert(isAbsolute(dir)&&relative(root,dir).startsWith('..'+sep),'external absolute evidence dir')
const seeds=option('--set','all')==='holdout'?holdout:option('--set','all')==='discovery'?discovery:[...discovery,...holdout]
const cases=seeds.flatMap(seed=>policies.map(policy=>({seed,policy,name:seed+'-'+policy}))),threads=Number(option('--jobs','3'))
assert(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
const hash=x=>createHash('sha256').update(x).digest('hex'),hobj=x=>hash(JSON.stringify(x)),round=x=>Math.round(x*10000)/10000
const exists=async p=>{try{await access(p);return true}catch{return false}}
const files=['native-tower27.json.gz','native-saves27.json.gz','journey-active-trace.json.gz','native-receipts27.json.gz']
async function receipt(folder){const manifest=JSON.parse(await readFile(join(folder,'run27.json')))
 assert.equal(manifest.format,'v8-27b-natural-rebuilt-2');assert.equal(manifest.seconds,2592000);assert.equal(manifest.files.length,4)
 const data={}
 for(let i=0;i<4;i++){const f=manifest.files[i];assert.equal(f.file,files[i]);const b=await readFile(join(folder,f.file));assert.equal(b.byteLength,f.bytes);assert.equal(hash(b),f.sha);data[files[i]]=JSON.parse(gunzipSync(b))}
 return {manifest,fs:data[files[0]],sv:data[files[1]],trace:data[files[2]],rec:data[files[3]]}}
if(flag('--full')||flag('--resume')){
 if(flag('--full'))await mkdir(dir); const queue=[]
 for(const c of cases){const dst=join(dir,c.name);if(await exists(dst)){if(await exists(join(dst,'run27.json'))){const x=await receipt(dst);assert.equal(x.manifest.seed,c.seed);assert.equal(x.manifest.policy,c.policy);continue}
  // Leave the interrupted exact directory intact under an explicit unique name before retrying that lane.
  const tag=new Date().toISOString().replace(/[:.]/g,'-');await rename(dst,dst+'-interrupted-'+tag)}
  queue.push(c)}
 console.error(JSON.stringify({retained:cases.length-queue.length,pending:queue.length,jobs:threads}))
 let problem=null
 async function worker(){while(queue.length&&!problem){const c=queue.shift(),name=c.name,log=await open(join(dir,name+'.log'),'a')
  const child=spawn(process.execPath,[join(here,'natural.mjs'),'--source',root,'--seed',String(c.seed),'--policy',c.policy,'--out',join(dir,name)],{cwd:root,env:{...process.env,GOMAXPROCS:'2'},stdio:['ignore',log.fd,log.fd]})
  try{const code=await new Promise((r,j)=>{child.once('error',j);child.once('exit',r)});if(code!==0)throw Error(name+' generator status '+code);await receipt(join(dir,name));console.error(new Date().toISOString(),name,'complete');}catch(e){problem=e}finally{await log.close()}}}
 await Promise.all(Array.from({length:threads},worker));if(problem)throw problem
 if(!flag('--and-check'))process.exit(0)
}
const {build}=await import(pathToFileURL(join(root,'node_modules/esbuild/lib/main.js')).href)
const built=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:[
 "export {runInkDuel} from './src/engine/towerInk';","export {parseSave} from './src/engine/saveEngine';",
 "export {tryTreasureChoice27} from './src/engine/treasures27/choice';","export {readLifetime} from './src/engine/natalCraft/lifetime/core';",
 "export {worldSeed27} from './src/engine/treasures27/aspect';","export {smithPrice24} from './src/engine/natalCraft/growth/training';","export {ore} from './src/data/natalCraft/lifetimeGrowth/templates';"].join('\n')},bundle:true,write:false,platform:'node',target:'node24',format:'esm',metafile:true,define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
const closure=Object.keys(built.metafile.inputs).filter(x=>x.startsWith('src/')).sort()
const closureHash=hobj(await Promise.all(closure.map(async p=>[p,hash(await readFile(join(root,p.split('?')[0])))])))
Math.random=()=>.5;const g=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
const owned=o=>o?.phase==='body'&&o.owner==='self'&&o.holder==='self',old='old:relic_wooden_sword'
async function checkOne(folder){
 const {manifest:m,fs,sv,rec:r,trace}=await receipt(folder);if(flag('--negative'))fs[0].digest='0'.repeat(64);assert(Array.isArray(trace)&&trace.length>10);assert.equal(r.checkpoints.at(0).kind,'fresh')
 const states=new Map;for(const o of sv){assert.equal(hash(o.bytes),o.sha);const json=JSON.parse(o.bytes);assert.equal(json.schemaVersion,21)
  const parsed=g.parseSave(o.bytes,json.lastSavedAt);assert(parsed,'native V21 parser rejected '+m.seed+'/'+m.policy+'/'+o.reason)
  states.set(o.sha,parsed)}
 const get=id=>{const state=states.get(id);assert(state,'missing actual V21 for '+id);return state}
 const item=(s,id)=>g.readLifetime(s).items.find(o=>o.id===id)
 const fresh=get(r.checkpoints[0].save),end=get(r.checkpoints.at(-1).save)
 assert.equal(fresh.reincarnationCount,0);assert.equal(fresh.bestTowerWave,0);assert.equal(r.checkpoints.at(-1).at,2592000000)
 assert.equal(end.lastSavedAt-fresh.lastSavedAt,2592000000);assert.equal(end.reincarnationCount,r.turns.length);assert.equal(r.checkpoints[0].world,g.worldSeed27(fresh))
 const terrain=fresh.caveLeylines.slice(0,3).map(p=>[p.row,p.col,p.kind]);assert.deepEqual(terrain,r.checkpoints[0].terrain)
 for(const x of fs){const got=g.runInkDuel(x.opening,x.tape);assert.equal(hobj(got),x.digest,'native tower replay mismatch: '+m.seed+'-'+m.policy+' '+x.index);assert.equal(x.won,got.won);assert.equal(x.ticks,got.ticks);assert.equal(x.floor,x.opening.floor)}
 const realmFloors=new Set
 for(const d of r.drops){const a=get(d.before),b=get(d.after),first=item(a,d.id),o=item(b,d.id)
  assert(owned(o)&&!owned(first));assert.equal(d.oldReference,!!first);assert.equal(o.species,d.species);assert.equal(o.source,d.source);assert.equal(o.aspect27??0,d.aspect)
  assert.equal(o.innate,d.innate);if(d.via==='tower'){const f=fs[d.reference];assert(f.won);assert.equal(d.life,f.life);if(!d.oldReference&&d.source.startsWith('tower:')){assert.equal(Number(d.source.split(':')[1]),f.floor);realmFloors.add(f.floor)}}
  else if(d.via==='paid-smith'){const a=r.actions[d.reference];assert.equal(a.receipt.target,d.id);assert.equal(a.receipt.species,d.species);assert.equal(a.receipt.source,d.source)}
 }
 let trueTrials=0,better=0,realized=0,actualAdvantage=0,worsened=0,neutralTrace=0,winUp=0,winDown=0,novel=new Set,marks=new Set,spent={},forgeSpent={},misses=0,spentTx=0
 const rate=new Set,firstAt=[],dated=[],allMarkedAt=[],rejects={}
 for(const d of r.drops){if(d.oldReference)continue;const key=d.species+':'+d.aspect+':'+d.innate;if(d.aspect||d.innate!=='ordinary'){if(!novel.has(key))dated.push(d.at);novel.add(key);allMarkedAt.push(d.at);if(d.aspect)marks.add(d.species+':'+d.aspect)}}
 for(const [i,d] of r.decisions.entries()){
  if(!d.input){const reason=d.reason??'untried';rejects[reason]=(rejects[reason]??0)+1;continue}
  const before=get(d.currentSave),p={sourceId:d.sourceId,keeperId:d.keeper};const actual=g.tryTreasureChoice27(before,p,'equip',d.input)
  assert(actual.ok,'trial became illegal '+m.seed+'/'+m.policy+': '+JSON.stringify([d.sourceId,actual.reason]));const a=actual.trial
  assert.equal(hobj(a.before.result),d.before.digest);assert.equal(hobj(a.after.result),d.after.digest);assert.equal(hobj(a.before.hits),d.before.traces);assert.equal(hobj(a.after.hits),d.after.traces)
  assert.equal(hobj(a.opening.before),d.openingBefore);assert.equal(hobj(a.opening.after),d.openingAfter)
  const u=a.before,v=a.after,good=!u.result.won&&v.result.won||u.result.won===v.result.won&&(v.result.won?v.result.ticks<u.result.ticks:v.facts.defeated>u.facts.defeated||v.result.enemyHp<u.result.enemyHp)
  assert.equal(d.improved,good);trueTrials++
  if(u.result.won&&!v.result.won)winDown++;if(!u.result.won&&v.result.won)winUp++
  if(hobj(v.hits)===hobj(u.hits))neutralTrace++
  const worse=u.result.won&&!v.result.won||u.result.won===v.result.won&&(u.result.won?v.result.ticks>u.result.ticks:v.facts.defeated<u.facts.defeated||v.result.enemyHp>u.result.enemyHp&&v.facts.defeated===u.facts.defeated)
  if(worse)worsened++
  if(good&&d.changedTrace){better++;firstAt.push(d.at);rate.add(d.species+'/'+d.aspect+'/'+d.innate)}
  if(d.actualFight!==null){const f=fs[d.actualFight];assert(d.equipped&&f.choice===i&&Object.values(f.slots).includes(d.sourceId));const exact=f.digest===d.after.digest&&hobj(f.opening)===d.openingAfter
   assert.equal(d.exactRealization,exact);if(exact){realized++;if(good&&d.changedTrace)actualAdvantage++}}
 }
 const paidByDay=new Map
 for(const a of r.actions){if(!a.changes)continue;spentTx++
  if(a.request?.action?.kind==='smith'){
   const c=a.request.action,price=g.smithPrice24(c.method),material=g.ore[c.species]
   assert(['mixed','directed'].includes(m.policy));assert.equal(c.method,'directed');assert.equal(c.keep,'special');assert(a.beforeWallet.stones>=price.stones+250)
   assert.equal(a.beforeWallet.stones-a.afterWallet.stones,price.stones);assert.equal(a.beforeWallet.herbs[material]-(a.afterWallet.herbs[material]??0),price.units)
   const day=Math.floor(a.at/86400000);paidByDay.set(day,(paidByDay.get(day)??0)+1);assert(paidByDay.get(day)<=(m.policy==='mixed'?1:3))
  }
  for(const x of a.changes){assert.equal(x.after-x.before,x.change)
   if(x.resource==='stones'||x.resource==='essence'){assert.equal(a.beforeWallet[x.resource],x.before);assert.equal(a.afterWallet[x.resource],x.after)}
   if(x.change<0){spent[x.resource]=(spent[x.resource]??0)-x.change;if(a.request?.action?.kind==='smith')forgeSpent[x.resource]=(forgeSpent[x.resource]??0)-x.change}}
  if(a.request?.action?.kind==='smith'&&!a.receipt.target)misses++
 }
 for(const x of r.turns){const a=get(x.from),b=get(x.to);assert.equal(b.reincarnationCount,a.reincarnationCount+1);assert(fs.some(f=>f.life===b.reincarnationCount+1&&f.floor===1),'missing new-life physical battle')}
 const speciesObserved={}
 for(const d of r.drops){if(d.oldReference||d.via!=='tower')continue;const a=speciesObserved[d.species]??={actualOriginals:0,marked:0,mark1:0,mark2:0};a.actualOriginals++;if(d.aspect){a.marked++;a['mark'+d.aspect]++}}
 const o=item(end,old),b=g.readLifetime(end),gap=arr=>{const ts=[0,...arr.slice().sort((a,b)=>a-b),2592000000];return round(Math.max(...ts.slice(1).map((x,i)=>x-ts[i]))/3600000)}
 return {seed:m.seed,policy:m.policy,sha:hash(await readFile(join(folder,'run27.json'))),terrain,world:g.worldSeed27(fresh),worldEnd:g.worldSeed27(end),life:end.reincarnationCount+1,seconds:m.seconds,
  fights:fs.length,won:fs.filter(x=>x.won).length,frontierFloors:[...realmFloors].sort((a,b)=>a-b),freshGains:r.drops.filter(d=>!d.oldReference&&d.via==='tower').length,paidGains:r.drops.filter(d=>d.via==='paid-smith').length,returned:r.drops.filter(d=>d.oldReference).length,otherObservedGains:r.drops.filter(d=>!d.oldReference&&!['tower','paid-smith'].includes(d.via)).length,
  sourceFamilies:[...new Set(r.drops.filter(d=>!d.oldReference&&d.via==='tower').map(d=>d.species))],naturalMarks:r.drops.filter(d=>d.aspect&&!d.oldReference&&d.via==='tower').length,forgedMarks:r.drops.filter(d=>d.aspect&&d.via==='paid-smith').length,
  speciesObserved,novel:novel.size,marks:marks.size,worsened,neutralTrace,winUp,winDown,trials:trueTrials,positivePreviews:better,trialPerWorldHour:rate.size/720,actualRealizedChoices:realized,actualImproved:actualAdvantage,
  firstUsefulHour:firstAt.length?Math.min(...firstAt)/3600000:null,maxNovelGapHours:gap(dated),maxAnyMarkedGapHours:gap(allMarkedAt),maxUsefulGapHours:gap(firstAt),reasonsNotTried:rejects,wallet:spent,forgeWallet:forgeSpent,paidSmiths:r.actions.filter(a=>a.request?.action?.kind==='smith'&&a.changes).length,
  smithBlanks:misses,oldRetainedBody:owned(o),oldRetainedEntitlement:!!o&&(owned(o)||o.phase==='projection'&&o.carryWitness===true),oldWorn:owned(o)&&Object.values(b.slots).includes(old),oldSeatIncludingProjection:Object.values(b.slots).includes(old),oldState:o?.phase??'missing',oldUsed:o?.used??null,
  inventoryPeak:m.highWater,inventoryEnd:b.items.length,saves:sv.length,traceActions:trace.length,actReceipts:spentTx}
}
const rows=[]
for(const c of(flag('--one')?[null]:cases)){const row=await checkOne(c?join(dir,c.name):dir);if(c){assert.equal(row.seed,c.seed);assert.equal(row.policy,c.policy)}rows.push(row)}
if(!flag('--one')){
 const cross=new Set(rows.filter(x=>x.life>=2).map(x=>x.seed))
 assert(cross.size>=Math.min(6,seeds.length),'insufficient naturally crossed worlds')
 for(const seed of seeds){const same=rows.filter(x=>x.seed===seed);assert.equal(same.length,4);assert.equal(new Set(same.map(x=>x.world)).size,1);assert.equal(new Set(same.map(x=>JSON.stringify(x.terrain))).size,1)}
}
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null
const sumDict=(xs,k)=>{const out={};for(const x of xs)for(const [n,v] of Object.entries(x[k]))out[n]=(out[n]??0)+v;return out}
const summary=xs=>({n:xs.length,worlds:new Set(xs.map(x=>x.world)).size,distinctTerrain:new Set(xs.map(x=>JSON.stringify(x.terrain))).size,crossLifeWorlds:new Set(xs.filter(x=>x.life>=2).map(x=>x.seed)).size,
 simulatedHours:xs.length*720,fights:xs.reduce((a,x)=>a+x.fights,0),naturalReceipts:xs.reduce((a,x)=>a+x.freshGains,0),naturalMarkedBodies:xs.reduce((a,x)=>a+x.naturalMarks,0),
 paidSmiths:xs.reduce((a,x)=>a+x.paidSmiths,0),paidMarkedBodies:xs.reduce((a,x)=>a+x.forgedMarks,0),trialConditions:xs.reduce((a,x)=>a+x.trials,0),positiveTrialConditions:xs.reduce((a,x)=>a+x.positivePreviews,0),
 worseTrialConditions:xs.reduce((a,x)=>a+x.worsened,0),sameTraceConditions:xs.reduce((a,x)=>a+x.neutralTrace,0),winUp:xs.reduce((a,x)=>a+x.winUp,0),winDown:xs.reduce((a,x)=>a+x.winDown,0),
 matchedProductionChoice:xs.reduce((a,x)=>a+x.actualRealizedChoices,0),actuallyImprovedOnMatchedChoice:xs.reduce((a,x)=>a+x.actualImproved,0),noPositiveTrial:xs.filter(x=>!x.positivePreviews).length,
 positiveTrialPerWorldHour:xs.reduce((a,x)=>a+x.positivePreviews,0)/(720*xs.length),oldRetainedBody:xs.filter(x=>x.oldRetainedBody).length,oldRetainedOrEligibleProjection:xs.filter(x=>x.oldRetainedEntitlement).length,oldWorn:xs.filter(x=>x.oldWorn).length,
 oldSeatIncludingProjection:xs.filter(x=>x.oldSeatIncludingProjection).length,firstUsefulQ50Hours:q(xs.map(x=>x.firstUsefulHour).filter(x=>x!==null),.5),reasonsNotTried:sumDict(xs,'reasonsNotTried'),spentOnConfirmedActions:sumDict(xs,'wallet'),spentOnSmithingOnly:sumDict(xs,'forgeWallet'),maxDryGapHours:Math.max(...xs.map(x=>x.maxNovelGapHours)),maxDryUsefulHours:Math.max(...xs.map(x=>x.maxUsefulGapHours)),inventoryQ50:q(xs.map(x=>x.inventoryPeak),.5),inventoryQ95:q(xs.map(x=>x.inventoryPeak),.95),inventoryMax:Math.max(...xs.map(x=>x.inventoryPeak)),worst:[...xs].sort((a,b)=>b.maxNovelGapHours-a.maxNovelGapHours).slice(0,3).map(x=>[x.seed,x.policy,x.maxNovelGapHours])})

console.log(JSON.stringify({mode:'full-V21-and-native-combat-replay',sourceModules:closure.length,closureHash,aggregate:summary(rows),byPolicy:Object.fromEntries(policies.map(p=>[p,rows.filter(x=>x.policy===p)]).filter(([,a])=>a.length).map(([p,a])=>[p,summary(a)])),rows},null,2))
