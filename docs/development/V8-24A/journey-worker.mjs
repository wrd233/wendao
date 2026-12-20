// A scripted player, not another idle/battle/reward engine. A new process = a new world.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {access,readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {policies,realmGaps} from './journey-policies.mjs'

const [engine,dir,role,rawSeed,rawHours,source]=process.argv.slice(2)
// A reviewer may pause scheduling between lives to free CPU for time-sensitive browser/tests.
const batch=join(dir,'..','..');
async function isFile(p){try{await access(p);return true}catch{return false}}
while(await isFile(join(batch,'PAUSE')))await new Promise(ok=>setTimeout(ok,500))
if(await isFile(join(batch,'STOP')))throw new Error('journey.batch-stopped-by-reviewer')
const key=policies[role], seed=Number(rawSeed), hours=Number(rawHours)
const stubborn=role==='expert'&&source==='--same-kit-every-loss'
assert(key||role==='reentry','journey.policy')
const epoch=1790000000000
let now=epoch, stream=seed
const hash=x=>createHash('sha256').update(x).digest('hex')
const ms=()=>now-epoch
Date.now=()=>now
Math.random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
const mem=new Map()
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(engine))
g.inkSynth.enabled=false
const get=g.store.getState
g.saveSession.load()
stream=seed
g.store.setState({...g.createInitialState(now),saveEpoch:1,saveStatus:'ready'})
const write=(name,value)=>writeFile(join(dir,name),JSON.stringify(value)+'\n',{flag:'wx'})
const wallet=s=>({stones:s.spiritStones,spirit:s.spirit,essence:s.relicEssence,qi:s.qi})
const events=[],points=[],waits=[],acquisitions=[],controls=[],seen=new Set(get().ownedRelics),claimed=new Set()
const on={},initial=wallet(get()),income={},outlay={},refused={},counter={}
let episode=null,lastRejected=null,recoveryTries=0,firstLoss=null,commands=0,returns=0,awayTime=0,combat=0,currentVisit=0,lastFp='',visitsUsed=0
function transaction(action,s0,s1,extra={}){
  const before=wallet(s0),after=wallet(s1),change={}
  for(const id in before){
    const delta=after[id]-before[id]
    if(!delta)continue
    change[id]=delta
    if(delta>0)income[id]=(income[id]??0)+delta
    else outlay[id]=(outlay[id]??0)-delta
  }
  const fresh=s1.ownedRelics.filter(id=>!seen.has(id))
  for(const id of fresh){
    seen.add(id);acquisitions.push({ms:ms(),id,grade:g.RELIC_MAP[id]?.rarity,via:action})
  }
  counter[action]=(counter[action]??0)+1
  events.push({ms:ms(),visit:currentVisit,action,realm:s1.realmIndex,sub:s1.realmSubStage,floor:s1.bestTowerWave,
    change,fresh,...extra})
}
function observe(tag){
  const s=get(),r=stream, view=g.observeJourney(s,{source:'home',onboarding:on}), target=view.next
  assert.equal(stream,r,'journey.observer-rng'); assert.equal(s,get(),'journey.observer-state')
  const keys=[
    ...(target?['hint:'+target.target.kind+':'+target.target.id+':'+target.status]:[]),
    ...(view.lesson?['lesson:'+view.lesson]:[]),...(view.pending.fixed?['fixed:'+view.pending.fixed]:[]),
    ...(view.pending.chapters??[]).map(x=>'chapter:'+x.id+':'+x.phase),
    ...(view.pending.sides??[]).map(x=>'side:'+x.id+':'+x.stage),
    ...s.unlockedSystems.map(x=>'open:'+x), ...s.ownedRelics.map(x=>'gear:'+x),
    ...g.affordableMeridians(s).map(n=>'node:'+n.id),
    'ready:'+g.cultivationGoal(s).ready
  ].sort()
  const fp=s.realmIndex+'|'+keys.join('|')
  if(fp!==lastFp)points.push({ms:ms(),realm:s.realmIndex,keys,tag})
  lastFp=fp
}
const command=(action,fn,data={})=>{
  const a=get();commands++;const result=fn(a), b=get()
  if(result===false||b===a){refused[action]=(refused[action]??0)+1;return false}
  transaction(action,a,b,data);return true
}
function tick(sec){
  const a=get(),end=now+Math.max(1,Math.round(sec*1000))
  while(now<end){const dt=Math.min(1000,end-now);now+=dt;get().tick(dt/1000)}
  transaction('foreground-clock',a,get(),{seconds:sec})
}
function away(){
  const a=get(),old=now
  observe('leave'); now+=hours*3600000
  a.resumeFromBackground(old);returns++;awayTime+=hours*3600
  const b=get();transaction('return',a,b,{fromMs:old-epoch,summary:!!b.pendingOfflineSummary})
  if(b.pendingOfflineSummary)b.dismissOfflineSummary()
  waits.push({startMs:old-epoch,endMs:ms(),realmBefore:a.realmIndex,realmAfter:get().realmIndex,stageAfter:get().realmSubStage,
    towerBefore:a.bestTowerWave,towerAfter:get().bestTowerWave})
  observe('return')
}
function fight(floor,{auto=true,blind=false,variant='sword'}={}){
  const a=get(),startedAt=now,preStream=stream,run=new g.TowerRun(get),step=run.enter({form:variant,stance:'A',auto},floor)
  commands++
  if(!step||!run.launch(step)){run.leave();refused.enter=(refused.enter??0)+1;return null}
  const setup=step.setup,result=g.runInkDuel(setup)
  // Counterfactual playback only: same legal setup, enemy, hero & world; no input instead of
  // enabled assist. Neither counterfactual is sent to settleInk; the actual receipt below is.
  if(blind){
    const saved=g.serializeSave(get(),now),noInput=g.runInkDuel({...setup,auto:false})
    assert.equal(g.serializeSave(get(),now),saved,'journey.control-published')
    controls.push({floor,source:hash(saved),enemy:hash(JSON.stringify(setup.enemy)),hero:hash(JSON.stringify(setup.player)),
      assisted:{win:result.won,reason:result.reason,ticks:result.ticks},noInput:{win:noInput.won,reason:noInput.reason,ticks:noInput.ticks}})
  }
  tick(result.ticks/120);combat+=result.ticks/120
  const before=get(),terminal=run.settle(step,result,{auto,hold:false})
  assert(terminal&&terminal.phase!=='blocked','journey.invalid-bout')
  assert(run.leave(terminal));const after=get()
  assert.equal(after.bestTowerWave,before.bestTowerWave+Number(result.won&&floor===before.bestTowerWave+1),'journey.bout-frontier')
  transaction('bout',before,after,{floorFought:floor,won:result.won,ticks:result.ticks,reason:result.reason,form:setup.form,
    enemy:hash(JSON.stringify(setup.enemy)),frontierBefore:before.bestTowerWave})
  episode=result.won?null:{setup,result,saveEpoch:after.saveEpoch,witness:g.witnessTowerDefeat(after,after.saveEpoch,setup,result,true)}
  if(!result.won&&!firstLoss)firstLoss={floor,reason:result.reason,setup:setup.fingerprint,seed,rngAtReceipt:stream,
    beforeMs:startedAt-epoch,rngAtEntry:preStream,pre:g.serializeSave(a,startedAt),post:g.serializeSave(after,now)}
  on.towerAttempt='auto'
  return result.won
}
function clear(){
  if(get().tribulationResult)get().dismissTribulationResult()
  if(get().realmCelebration)get().dismissRealmCelebration()
}
function duel(d){
  if(!d)return false
  g.setBattleActive(d,true);let f=0,last=0
  for(;f<120*150&&!d.getHud().result;f++){
    const a=f/117;d.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)})
    if(f%48===0){d.castUltimate();d.triggerDash()}if(f%63===0)d.castStyleSkill()
    if(f%68===0)d.triggerParry()
    d.step()
    if((f+1)%60===0&&!d.getHud().result){tick(60*g.DUEL_STEP);last=f+1}
  }
  g.setBattleActive(d,false);tick((f-last)*g.DUEL_STEP);combat+=f*g.DUEL_STEP
  return d.getHud().result
}
function advance(){
  if(!g.cultivationGoal(get()).ready||get().ascensionCount)return false
  const a=get(),result=a.attemptBreakthrough();commands++
  if(result==='mirror'||result==='ascension'&&!get().ascensionMirrorCleared){
    if(duel(get().createCultivationDuel('mirror'))!=='victory'){
      transaction('mirror-defeat',a,get());return false
    }
  }
  if(result==='ascension')assert(get().beginAscension())
  let ticks=0
  while(get().tribulation||get().ascensionTrial){
    assert(++ticks<=240,'journey.ritual-liveness')
    const s=get(),tr=s.tribulation??s.ascensionTrial
    if(tr.strikeTimeLeft<=.5&&!tr.guard){
      const guard=tr.strike>5&&tr.relicCharges?'relic':tr.strike>3&&tr.lawCharges?'law':'spirit'
      if(s.tribulation)s.guardTribulation(guard);else s.defendAscension(guard);commands++
    }
    tick(Math.max(.05,tr.strikeTimeLeft>.50000001?tr.strikeTimeLeft-.45:.25))
  }
  clear(); // overlapping combat/clock operations above are accounted individually; end snapshot is authoritative
  events.push({ms:ms(),visit:currentVisit,action:'advance',from:[a.realmIndex,a.realmSubStage],
    to:[get().realmIndex,get().realmSubStage],result:result??'direct'})
  return a.realmIndex!==get().realmIndex||a.realmSubStage!==get().realmSubStage
}
function claim(){
  const s=get(),v=g.mainQuestView(s,g.evaluateGameCave(s))
  if(!v?.ready||!g.previewFixedReward(s,v.step.id).ok)return false
  assert(!claimed.has(v.step.id),'journey.double-fixed')
  if(!command('claim',x=>x.claimMainQuest(v.step.id),{id:v.step.id}))return false
  claimed.add(v.step.id);return true
}
const inspected=new Set(),dipped=new Set()
function collect(){
  const s=get(),id=s.ownedRelics.find(x=>!inspected.has(x)&&x!=='relic_wooden_sword')
  if(id){inspected.add(id);command('inspect',x=>x.inspectRelic(id),{id})
    const slot=g.RELIC_MAP[id]?.slot
    if(slot&&(!s.equippedBySlot[slot]||role==='collector'))command('equip',x=>x.equipRelicSlot(slot,id),{id})
    return true
  }
  const option=s.pendingCuratedPick?.optionIds.find(x=>{
    const [kind,id]=x.split(':')
    return kind==='codex'?!s.discoveredCodex.includes(id):kind==='relic'?!s.ownedRelics.includes(id):false
  })??s.pendingCuratedPick?.optionIds[0]
  if(option)return command('chose-offer',x=>x.resolveCuratedPick(option),{id:option})
  if(s.longevityChests&&s.imprintedSweepWave>0&&!dipped.has(currentVisit)){
    dipped.add(currentVisit)
    return command('open-one-existing-chest',x=>x.openLongevityChest(false))
  }
  return false
}
// Do not treat another paid reroll or repeated identical loss as an improvement. An equipment
// or realm change re-opens the comparison; passive currency alone is not a different combat plan.
function combatKey(s){
  return [s.realmIndex,s.realmSubStage,s.bestTowerWave,s.unlockedMeridians.length,s.ownedRelics.join('/'),s.equippedRelics.join('/'),s.bodyTemperExp].join('|')
}
function mainVisit(v){
  currentVisit=v;visitsUsed++
  const start=ms();let bouts=0,gotNode=false,arranged=false,tempered=false,failed=false,meditated=false
  let choices=0
  while(choices<key.moves&&(ms()-start)<key.foregroundSec*1000){
    clear();const s=get();let acted=false
    if(!meditated&&(v===0||role==='casual'||role==='novice')){
      meditated=true;acted=command('meditate',x=>x.manualMeditate())
    }else if((role==='collector'||role==='novice')&&collect())acted=true
    else if(claim())acted=true
    else if(s.imprintedSweepWave<s.bestTowerWave&&s.bestTowerWave>=1)acted=command('imprint',x=>x.imprintBestWave())
    else if(s.bestTowerWave>0&&!s.towerAuto.enabled)acted=command('allow-auto',x=>x.toggleTowerAuto())
    else if((role!=='casual'||v%3===0)&&g.cultivationGoal(s).ready)acted=advance()
    else {
      const n=g.affordableMeridians(s).find(n=>n.id!=='mingmen'||s.realmIndex>=2)
      if(n&&!gotNode){gotNode=true;acted=command('node',x=>x.unlockMeridian(n.id),{id:n.id})}
      if(!acted&&!arranged&&s.unlockedSystems.includes('cave')&&['casual','collector','expert'].includes(role)){
        arranged=true
        const style=role==='collector'?'herbs':'qi'
        if(!g.evaluateGameCave(s).hasFiveElementCycle||role==='collector'&&v%5===0)
          acted=command('arrange',x=>x.arrangeCaveTemplate(style,true),{style})
      }
      if(!acted&&!tempered&&role==='expert'&&s.qi>=g.REALMS[s.realmIndex].qiCap){
        tempered=true;acted=command('temper',x=>x.temperBody(1))
      }
      if(!acted&&!failed&&bouts<key.battleCap&&s.bestTowerWave<100&&(!s.tribulation&&!s.ascensionTrial)){
        const floor=s.bestTowerWave+1
        if(role==='expert'&&!stubborn&&combatKey(s)===lastRejected)break
        const result=fight(floor,{blind:[5,10,20,60,100].includes(floor)&&!controls.some(x=>x.floor===floor)})
        bouts++;failed=result!==true;acted=result!==null
        if(failed&&role==='expert'&&!stubborn&&episode){
          const proof=g.proveTowerRecovery(get(),episode)
          events.push({ms:ms(),visit:v,action:'inspect-failure',floor,reason:proof.reason,proposed:proof.action??null})
          if(proof.action&&bouts<key.battleCap){
            const a=proof.action
            const ok=!a.weapon||command('free-recovery-equip',u=>u.equipRelicSlot('weapon',a.weapon),{id:a.weapon})
            if(ok){recoveryTries++;bouts++;failed=fight(floor,{variant:a.form})!==true}
          }
          lastRejected=failed?combatKey(get()):null
        }
      }
    }
    if(!acted)break
    choices++;observe('decision')
    // time spent reading and choosing rather than a free unlimited burst
    tick(role==='novice'?3:role==='casual'?2:1)
  }
  return {choices,elapsedSeconds:(ms()-start)/1000}
}

if(role==='reentry'){
  const state=JSON.parse(await readFile(source,'utf8'))
  assert.equal(state.schemaVersion,21);assert.equal(state.reincarnationCount,1);assert.equal(state.realmIndex,0)
  now=state.lastSavedAt
  const original=JSON.stringify(state);assert(get().importSaveBase64(g.encodeSave(original)))
  stream=seed;const before=get(),floor=Math.max(1,Math.min(before.bestTowerWave+1,1)), result=fight(floor)
  assert.notEqual(result,null);assert.equal(get().reincarnationCount,before.reincarnationCount);assert.equal(get().ascensionCount,before.ascensionCount)
  await write('reentry.json',{seed,source:hash(original),generation:[before.reincarnationCount,before.ascensionCount],
    floor,won:result,trace:events.at(-1),after:hash(g.serializeSave(get(),now)),randomRestart:seed})
} else {
  assert(role!=='active','active uses the untouched V8-23A input tape')
  observe('birth')
  const visits=[]
  if(role==='idle'){
    // Opt in on a fresh save. No spending/realm confirmation on the player's behalf during absence.
    const win=fight(1);assert.equal(win,true,'journey.idle-consent-first-floor')
    if(get().imprintedSweepWave<get().bestTowerWave)command('imprint',s=>s.imprintBestWave())
    if(!get().towerAuto.enabled)command('allow-auto',s=>s.toggleTowerAuto())
    const at=commands
    for(let i=0;i<key.visits;i++){currentVisit=i+1;visitsUsed++;away()}
    assert.equal(commands,at,'journey.passive-issued-player-command')
  }else{
    for(let i=0;i<key.visits;i++){visits.push(mainVisit(i));if(get().realmIndex===11)break;away()}
  }
  observe('stop')
  const s=get(), bytes=g.serializeSave(s,now), restored=g.parseSave(bytes,now)
  assert(restored&&restored.realmIndex===s.realmIndex&&restored.bestTowerWave===s.bestTowerWave,'journey.terminal-v21')
  const end={ms:ms(),realm:s.realmIndex,sub:s.realmSubStage,floor:s.bestTowerWave,wallet:wallet(s),
    owned:s.ownedRelics.length,activeLaws:s.equippedLaws.filter(id=>s.learnedLaws.includes(id)&&s.daoEvidence.verifiedLaws?.includes(id)),gaps:g.cultivationGoal(s).gates.filter(x=>x.current<x.required).map(x=>({id:x.id,current:x.current,required:x.required}))}
  const history=waits.map(w=>[w.realmAfter,w.stageAfter,w.towerAfter].join('/'));let unchanged=0
  for(let i=history.length-1;i>0&&history[i]===history[i-1];i--)unchanged++
  const stop=end.realm===11?'ascended':role==='idle'?'no-additional-active-consent':'visit-budget'
  const row={version:1,role,seed,hours,policy:key,end,stop,recoveryTries,consecutiveReturnsWithoutRealmStageOrFloor:unchanged,visits:visitsUsed,returns,commands,initial,terminalSave:hash(bytes),
    currencyNet:Object.fromEntries(Object.keys(initial).map(k=>[k,end.wallet[k]-initial[k]])),
    firstRare:acquisitions.find(x=>['rare','epic','mythic'].includes(x.grade))??null,firstEpic:acquisitions.find(x=>['epic','mythic'].includes(x.grade))??null,
    repeatableCosts:{paidRerolls:0},noNewDecision:realmGaps(points,end),awaySeconds:awayTime,combatSeconds:combat,
    outcomes:{won:events.filter(x=>x.action==='bout'&&x.won).length,lost:events.filter(x=>x.action==='bout'&&!x.won).length},refused,controls,
    observations:points.length,trace:hash(JSON.stringify(events)),sampledDecisionBasis:'available choices at each action and return',
    payoffs:{acquiredRelics:acquisitions.length,claimed:[...claimed],levelsReached:[s.realmIndex,s.realmSubStage],owned:s.ownedRelics.length}}
  await write('row.json',row);await write('terminal.json',JSON.parse(bytes))
  await write('raw.json',{events,points,waits,visits,acquisitions})
  if(firstLoss)await write('loss.json',firstLoss)
}
