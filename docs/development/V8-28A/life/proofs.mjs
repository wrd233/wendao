// Reopen genuine saved campaigns, not hand-funded fixtures. Alternative windows each start from the same bytes.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {digest} from './host.mjs'
import {H,D} from './campaign.mjs'
const [srcArg,outArg]=process.argv.slice(2),src=resolve(srcArg),out=resolve(outArg),dir=join(out,'proofs')
mkdirSync(dir,{recursive:true})
const read=p=>gunzipSync(readFileSync(p)).toString()
const w=join(out,'world.mjs'),first=join(out,'long/17-main/day-1.v21.json.gz'),later=join(out,'long/17-main/day-7.v21.json.gz')
let time=JSON.parse(read(first)).lastSavedAt,seed=17,disk
Date.now=()=>time;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const io={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};disk=new Map()
const g=await import(pathToFileURL(w));g.inkSynth.enabled=false
const get=g.store.getState
function mount(raw){
 time=JSON.parse(raw).lastSavedAt;seed=17;disk=new Map([[g.SAVE_KEY,raw]])
 const l=g.saveSession.load();assert.equal(l.saveStatus,'ready')
 g.store.setState({...l.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false})
 return digest(raw)
}
const hands=s=>({stage:[s.realmIndex,s.realmSubStage,s.ascensionCount,s.reincarnationCount],personalFloor:s.lifeManualTowerWave,practice:s.towerInk.gearPractice??null,
 contract:s.relicLifetime?.contract,rights:(s.relicLifetime?.items??[]).map(o=>[o.id,o.owner,o.holder,o.phase,o.scars.map(z=>[z.id,z.choice]),o.installed?.shape??null]),destiny:s.pendingDestinyChoices})
const income=s=>({qi:s.qi,spirit:s.spirit,stones:s.spiritStones,herbs:Object.values(s.herbs).reduce((a,b)=>a+b,0),imprint:s.imprintedSweepWave,sweeps:s.sweepSerial})
function wake(dt){
 const start=time,before=get(),a=income(before),h0=hands(before);time+=dt
 before.resumeFromBackground(start);const s=get(),b=income(s),h=hands(s),r=s.pendingOfflineSummary
 assert.deepEqual(h,h0,'wake-took-personal-action')
 const primary=disk.get(g.SAVE_KEY);assert(primary&&g.parseSave(primary,time),'wake-missing-persisted-return')
 // Notifications can arrive twice; the *same hidden interval* may never create a second receipt.
 const originalState=get();get().resumeFromBackground(start);assert.equal(get(),originalState,'same-wake-paid-twice');assert.equal(disk.get(g.SAVE_KEY),primary)
 const compare=g.cultivationGoal(s);const rec={start,end:time,elapsed:dt,elapsedSec:r?.elapsedSec??null,effectiveSec:r?.effectiveSec??null,overflowSec:r?.overflowSec??null,
  before:a,after:b,delta:Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]])),receipt:r?{qi:r.qiGained,spirit:r.spiritGained,stones:r.spiritStonesGained,herbs:r.herbsHarvested,sweeps:r.sweepRuns,action:r.diagnosis.primaryAction.kind,secondary:r.diagnosis.secondaryActions.map(z=>z.guideTarget??z.targetSystem)}:null,
  manualFloor:s.lifeManualTowerWave,autofloor:s.bestTowerWave,boss:s.towerAuto.blockedBossWave,ready:compare.ready,gaps:compare.gates.filter(z=>z.current<z.required).map(z=>[z.id,z.current,z.required]),handsSHA:digest(JSON.stringify(h)),afterSHA:digest(primary),duplicateChanged:false}
 if(r){assert.equal(rec.delta.stones,r.spiritStonesGained);s.dismissOfflineSummary()}return rec
}
const raw=read(first),ret=[]
for(const [label,steps] of [['10m',[H/6]],['2h',[2*H]],['8h',[8*H]],['24h-cross-date',[D]],['24h-eight-sixteen',[8*H,16*H]],['24h-two-ten-twelve',[2*H,10*H,12*H]]]){
 const bytes=mount(raw),stage=[get().realmIndex,get().realmSubStage];ret.push({label,bytes,stage,windows:steps.map(wake)})
}
// First-person condition: a naturally earned near gate stays there without a decision; actual owner click is a separate counterfactual.
const natural=read(later),ticket=mount(natural),old=[get().realmIndex,get().realmSubStage],one=wake(2*D),prior=get(),goal=g.cultivationGoal(prior)
const actual=prior.attemptBreakthrough(),next=[get().realmIndex,get().realmSubStage]
assert(goal.ready&&goal.minor&&old.join()!==next.join(),'earned-minor-gate-must-advance-on-real-action')
const gate={fromDay:7,bytes:ticket,withoutOwner:one,old,afterWaking:[prior.realmIndex,prior.realmSubStage],manual:actual??null,next}
const input=join(dir,'first-defeat.capture.json'),use=join(dir,'first-use.capture.json')
if(!existsSync(input)||!existsSync(use)){
 const temp=join(dir,'genuine-failure-route-'+Date.now()+'-'+process.pid+'-'+(existsSync(input)?1:0))
 const run=spawnSync(process.execPath,[fileURLToPath(new URL('./campaign.mjs',import.meta.url)),src,w,temp,'17','main','short'],{env:{...process.env,LIFE28_CAPTURE_USE:use,...(!existsSync(input)&&{LIFE28_CAPTURE_FAILURE:input})},encoding:'utf8'});assert.equal(run.status,0,run.stderr)
}
const failure=JSON.parse(readFileSync(input,'utf8'));assert(failure.reason!=='victory');mount(failure.raw)
const k=get(),p={form:'sword',stance:'A',auto:true},floor=failure.floor,s0=income(k),pills=k.pills,at=time
const entry=k.beginInk(p,floor,'chosen');assert(entry&&get().launchInk(entry),'retry-unavailable');const up=get(),s1=income(up)
assert.equal(time,at,'retry-needed-wait');const r=g.runInkDuel(entry);assert(get().settleInk(entry,r),'actual-retry-rejected')
const fRaw=disk.get(g.SAVE_KEY),post=get();assert(!get().settleInk(entry,r),'duplicate-retry-settled');assert.equal(get(),post);assert.equal(disk.get(g.SAVE_KEY),fRaw)
const retry={failure:{floor,src:digest(failure.raw),ticks:failure.ticks,reason:failure.reason,enemy:failure.enemy},waitMs:time-at,entryStone:s0.stones-s1.stones,
 usedPills:Object.fromEntries([...new Set([...Object.keys(pills),...Object.keys(up.pills)])].map(k=>[k,(pills[k]??0)-(up.pills[k]??0)]).filter(([,v])=>v)),
 retry:{floor:entry.floor,enemy:digest(JSON.stringify(entry.enemy)),reason:r.reason,ticks:r.ticks,won:r.won,ms:r.ticks*1000/120},save:digest(fRaw),duplicate:false}
assert.equal(retry.retry.floor,floor);assert.equal(retry.failure.enemy,retry.retry.enemy);assert.equal(retry.entryStone,0)
writeFileSync(join(dir,'retry-after.v21.json.gz'),gzipSync(fRaw))
const u=JSON.parse(readFileSync(use)),ub=[]
for(const arm of ['keep','equip']){
 mount(u.raw);const start=get(),beforeBook=g.readLifetime(start),o=beforeBook.items.find(z=>z.id===u.id);
 assert(o&&o.species===u.species&&o.phase==='body')
 const api=g.createOriginalApi23(get)
 if(arm==='equip'){
   const q=api.previewOriginalAction23({type:'life',action:{kind:'equip',id:u.id,slot:g.RELIC_MAP[u.species].slot}});assert(q.ok)
   const receipt=api.commitOriginalAction23(q.ticket,{deliberate:true});assert(receipt.ok&&Object.values(g.readLifetime(get()).slots).includes(u.id),'first-actual-equip')
 }
 const s=get(),gear=g.readLifetime(s),from=gear.items.find(z=>z.id===u.id).used,e=s.beginInk(p,u.floor,'chosen');assert(e&&get().launchInk(e))
 const rr=g.runInkDuel(e);assert(get().settleInk(e,rr),'actual-first-item-fight-refused')
 const real=[rr.won,rr.ticks,rr.hp,rr.enemyHp??null],to=g.readLifetime(get()).items.find(z=>z.id===u.id).used
 assert.deepEqual(real,arm==='keep'?u.b:u.a,'first-use-real-outcome-differs');assert.equal(to-from,arm==='keep'?0:1,'first-use-original-not-recorded')
 ub.push({arm,enemy:digest(JSON.stringify(e.enemy)),real,useCredit:to-from,afterSHA:digest(disk.get(g.SAVE_KEY))})
}
assert.equal(ub[0].enemy,ub[1].enemy)
const birth=1790000000000+53000*17;time=birth;const newborn=g.serializeSave(g.createInitialState(birth),birth)
mount(newborn);const noOwnerFresh=wake(30*D)
mount(raw);const noOwnerEarned=wake(30*D)
const passive={description:'two parallel thirty-day real unattended returns, no owner visits between',fresh:noOwnerFresh,earned:noOwnerEarned}
const firstUse={sourceSHA:digest(u.raw),earnedMs:u.ms,floor:u.floor,id:u.id,species:u.species,actual:ub}
writeFileSync(join(dir,'results.json'),JSON.stringify({ret,gate,retry,firstUse,passive},null,2)+'\n')
console.log(JSON.stringify({profiles:ret.length,gate:gate.old.join('.')+'>'+gate.next.join('.'),retry}))
