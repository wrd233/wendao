import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve,isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2),opt=(k,v)=>args.includes(k)?args[args.indexOf(k)+1]:v
const root=resolve(opt('--source',process.cwd())),dir=opt('--input'),out=opt('--out')
assert(isAbsolute(dir)&&(!out||isAbsolute(out)),'external absolute paths')
const m=JSON.parse(await readFile(join(dir,'run27.json')))
const h=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex')
const files={};for(const f of m.files){const b=await readFile(join(dir,f.file));assert.equal(h(b),f.sha);files[f.file]=JSON.parse(gunzipSync(b))}
const rec=files['native-receipts27.json.gz'],all=new Map(files['native-saves27.json.gz'].map(x=>{assert.equal(h(x.bytes),x.sha);return [x.sha,x.bytes]}))
const {build}=await import(pathToFileURL(join(root,'node_modules/esbuild/lib/main.js')).href)
const mod=await build({stdin:{resolveDir:root,contents:[
 "export {useWorldStore as store} from './src/store/worldStore';","export {parseSave,serializeSave,SAVE_KEY} from './src/engine/saveEngine';","export {saveSession} from './src/store/saveSession';",
 "export {readLifetime} from './src/engine/natalCraft/lifetime/core';","export {quoteTreasureChoice27} from './src/store/natalCraft/treasureChoices27';",
 "export {readTreasureChoices27,tryTreasureChoice27} from './src/engine/treasures27/choice';","export {commitOriginalAction23,readOriginalDebit24} from './src/store/natalCraft';",
 "export {runInkDuel} from './src/engine/towerInk';"].join('\n')},bundle:true,format:'esm',platform:'node',target:'node24',write:false,logLevel:'silent',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
let now=1790000000000,rng=0;Date.now=()=>now;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296)
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'))
const get=g.store.getState,old='old:relic_wooden_sword',plan={form:'sword',stance:'A',auto:true}
function mount(raw){now=JSON.parse(raw).lastSavedAt;rng=(m.seed^0x27bd05)>>>0;map.clear();map.set(g.SAVE_KEY,raw)
 const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready');g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 // Market forks use a preregistered independent test input, not the original world's unread future.
 rng=(m.seed^0x27bd05)>>>0
 if(get().ascensionResult)get().dismissAscensionResult();if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
}
const book=()=>g.readLifetime(get()),obj=id=>book().items.find(x=>x.id===id),slim=o=>o&&{id:o.id,species:o.species,phase:o.phase,used:o.used,aspect:o.aspect27??0,scars:o.scars.map(r=>[r.id,r.choice]),holder:o.holder,owner:o.owner,carryWitness:o.carryWitness??false}
const output={format:'27b-earned-save-counterfactual',classification:'separate-paid-branches-not-96-natural-lives-or-drop-odds',seed:m.seed,policy:m.policy,worldReceipt:h(await readFile(join(dir,'run27.json')))}
if(!rec.turns.length)output.study={status:'no-first-ascension-save'}
else {
 // Precommitted retention window: choose the latest pre-ascension, first-life lawfully saved body with at least one physical source, not a branch selected because it wins.
 const eligible=[...all.entries()].map(([sha,bytes])=>({sha,bytes,s:JSON.parse(bytes)})).filter(x=>x.s.reincarnationCount===0&&x.s.realmIndex<11&&x.s.relicLifetime?.contract===old&&x.s.ownedRelics.length>1).sort((a,b)=>b.s.lastSavedAt-a.s.lastSavedAt||a.sha.localeCompare(b.sha))
 const sha=eligible[0]?.sha??rec.turns[0].from,raw=all.get(sha);mount(raw)
 let p;const attempts=[];const order=['relic_water_mirror','relic_jiuxiao_armor','relic_earth_seal','relic_venom_gourd','relic_iron_cleaver','relic_silk_sword']
 for(const species of order){const a=book().items.filter(o=>o.species===species&&o.holder==='self'&&o.phase==='body').sort((a,b)=>a.id.localeCompare(b.id))
  for(const source of a){const choice={sourceId:source.id,keeperId:old},read=g.readTreasureChoices27(get(),choice)
   attempts.push({sourceId:source.id,species,borrow:read.borrow.ok||read.borrow.reason,equip:read.equip.ok||read.equip.reason})
   if(read.borrow.ok&&read.borrow.price.stones===48&&read.borrow.price.essence===4&&read.equip.ok){p=choice;break}}
  if(p)break}
 const study=output.study={sha,attempts,subject:slim(obj(old)),status:p?'tested':'no-legal-paid-choice',cases:[]}
 if(p){study.source=slim(obj(p.sourceId));for(const floor of [...new Set([Math.max(1,Math.min(31,get().bestTowerWave)),Math.max(1,Math.min(100,get().bestTowerWave)),45,55,70,91])].filter(f=>f<=get().bestTowerWave+1))for(const arm of ['keep','equip','borrow']){
  mount(raw);const context={floor,plan,tape:[]},forecast=g.tryTreasureChoice27(get(),p,arm,context)
  if(!forecast.ok){study.cases.push({floor,arm,reason:forecast.reason});continue}
  const before={stones:get().spiritStones,essence:get().relicEssence},q=g.quoteTreasureChoice27(p,arm);assert(q.ok)
  let changes=[];if(q.ticket){const accepted=g.commitOriginalAction23(q.ticket,{deliberate:true});assert(accepted.ok);changes=g.readOriginalDebit24(q.ticket)?.changes??[];assert(g.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate)}
  const after={stones:get().spiritStones,essence:get().relicEssence};assert.equal(before.stones-after.stones,arm==='borrow'?48:0);assert.equal(before.essence-after.essence,arm==='borrow'?4:0)
  const issued=get().beginInk(plan,floor,'chosen');assert(issued&&get().launchInk(issued));const result=g.runInkDuel(issued);const accepted=get().settleInk(issued,result);assert(accepted);get().leaveInk(issued)
  assert.equal(h(result),h(forecast.trial.after.result));assert.equal(h(issued),h(forecast.trial.opening.after))
  study.cases.push({floor,arm,sourceId:p.sourceId,recipient:old,opening:issued,input:result.tape,digest:h(result),won:result.won,hp:result.hp,enemyHp:result.enemyHp,ticks:result.ticks,price:{before,after,changes},postUse:slim(obj(old)),source:slim(obj(p.sourceId))})
 }}
}
const end=rec.checkpoints.at(-1),raw=all.get(end.save);mount(raw);const o=obj(old),recapture=output.recapture={sha:end.save,status:'not-eligible',before:slim(o),rolls:[]}
if(o?.phase==='projection'&&o.carryWitness&&get().unlockedSystems.includes('market')){
 recapture.status='attempted';get().setTreasureUp('relic',o.species)
 for(let j=0;j<3&&obj(old)?.phase!=='body'&&get().spiritStones>=3250;j++){const money=get().spiritStones,next=get().drawTreasurePool(10,'stones');if(!next?.length)break;const spent=money-get().spiritStones
  assert(spent>0);recapture.rolls.push({from:money,to:get().spiritStones,paid:spent,items:next.map(x=>x.itemId),after:slim(obj(old))})}
 recapture.status=obj(old)?.phase==='body'?'exact-uid-returned':recapture.rolls.length?'censored-budget-or-three-draws':'wallet-or-pool-unavailable'
}
recapture.after=slim(obj(old));if(recapture.status==='exact-uid-returned'){assert.equal(recapture.before.id,recapture.after.id);assert.equal(recapture.before.aspect,recapture.after.aspect);assert.deepEqual(recapture.before.scars,recapture.after.scars)}
if(out)await writeFile(out,JSON.stringify(output)+'\n',{flag:'wx'});else console.log(JSON.stringify(output))
