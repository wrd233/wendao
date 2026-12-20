// One Node process, one seeded world, one isolated save. These are host choices, not a second simulator.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {DAY,HORIZON,policies,alternate} from './policies.mjs'
import {prepare} from './late.mjs'
const [engine,out,role,seedText,scenario='cohort']=process.argv.slice(2)
const seed=Number(seedText),key=role==='alternating'?alternate:policies[role]
assert(key)
let triadCommon=false
let t=1_790_000_000_000,origin=t,stream=seed
Date.now=()=>t
Math.random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(engine));g.inkSynth.enabled=false
g.saveSession.load();stream=seed
g.store.setState({...g.createInitialState(t),saveEpoch:1,saveStatus:'ready'})
const get=g.store.getState,api=g.createOriginalApi23(get)
const hash=x=>createHash('sha256').update(x).digest('hex'), at=()=>t-origin
const snap=s=>({qi:s.qi,spirit:s.spirit,stones:s.spiritStones,essence:s.relicEssence,
  grass:s.herbs.green_spirit_grass??0,feather:s.herbs.phoenix_feather_grass??0,
  herbs:Object.values(s.herbs).reduce((a,b)=>a+b,0),pills:Object.values(s.pills).reduce((a,b)=>a+b,0),
  sweeps:s.sweepSerial,gear:s.ownedRelics.length,history:s.historicalRelics.length,fruits:s.daoFruits,chests:Object.values(s.longevityChests).reduce((a,b)=>a+b,0)})
let last=snap(get()),lastStage='',lastProgress='',lastProgressAt=0,maxGap=0,active=0,bouts=0,earned=0,nativeInputs=0,visits=0,closings=0
const initial={...last},ledger=[],stages=[],wealth=[],wins=[],transitions=[],v21=[],stops=[],gapByStage={},rejections={},milestones={},snapshots=[]
const bases=Object.keys(initial)
function capture(label,extra={}){
  const s=get(),w=snap(s),diff={}
  for(const k of bases){if(w[k]!==last[k])diff[k]=w[k]-last[k]}
  const stage=[s.reincarnationCount+1,s.realmIndex,s.realmSubStage],name=stage.join('/')
  if(lastStage!==name){stages.push({at:at(),active,stage});lastStage=name}
  const p=[name,s.bestTowerWave,s.daoTiers.cave_world,g.verifiedActiveLaws(s).length,s.pocketCores.map(c=>c.generation).join('/'),s.ownedRelics.length,s.unlockedMeridians.length].join(':')
  if(p!==lastProgress){if(lastProgress){maxGap=Math.max(maxGap,at()-lastProgressAt);gapByStage[lastProgress.split(':')[0]]=Math.max(gapByStage[lastProgress.split(':')[0]]??0,at()-lastProgressAt)}
    lastProgressAt=at();lastProgress=p}
  if(Object.keys(diff).length||Object.keys(extra).length)ledger.push({ms:at(),active,stage,kind:label,d:diff,...extra})
  last=w
}
function act(name,fn,data={}){
  const before=get();nativeInputs++
  const r=fn(before),ok=r!==false&&before!==get()
  if(!ok){rejections[name]=(rejections[name]??0)+1;return false}
  capture(name,data);return true
}
function snapView(){const s=get();return {worldMs:at(),activeMs:active,stage:[s.reincarnationCount+1,s.realmIndex,s.realmSubStage],
  floor:s.bestTowerWave,wallet:snap(s),gear:s.equippedBySlot.weapon,drops:[earned,bouts],nativeInputs}}
function save(label){const bytes=g.serializeSave(get(),t),rng=stream,p=g.parseSave(bytes,t);stream=rng
  assert(p&&p.realmIndex===get().realmIndex&&p.reincarnationCount===get().reincarnationCount,'lives.v21-roundtrip')
  const sha=hash(bytes);v21.push({label,sha,...snapView()})
  writeFileSync(join(out,label+'.json'),bytes,{flag:'wx'});return sha}
function clock(ms,reason){
  let left=Math.max(1,Math.round(ms))
  while(left>0){const target=[60000,180000,600000].find(x=>x>active);const dt=Math.min(1000,left,(target??Infinity)-active);left-=dt;t+=dt;active+=dt;get().tick(dt/1000);if(target===active)snapshots.push({axis:'foreground',budget:target,observed:reason,...snapView()})}
  capture(reason)
}
function leave(ms){if(ms<=0)return;const before=t;t+=ms;get().resumeFromBackground(before);closings++;capture('away',{elapsed:ms})
  if(get().pendingOfflineSummary)get().dismissOfflineSummary();if(at()%DAY===0)snapshots.push({axis:'calendar',budget:at(),observed:'after-return-before-commands',...snapView()})}
function fight(floor){
  const s=get(),run=new g.TowerRun(get),step=run.enter({form:'sword',stance:'A',auto:!(key.manual||triadCommon)},floor)
  nativeInputs++;if(!step||!run.launch(step)){run.leave();return false}
  nativeInputs++;capture('tower-entry',{floor})
  const setup=step.setup;let r
  if(key.manual||triadCommon){
    const ar=g.createArena(setup);let count=0
    // Fixed 150 ms reaction cadence; no lookahead or perfect-frame script.
    while(ar.status==='running'&&ar.tick<14400){
      const beat=count++,near=ar.hazards.some(z=>z.end>=ar.tick&&z.end-ar.tick<55)
      if(beat%7===0)g.queueInput(ar,{type:'q'})
      if(beat%17===0)g.queueInput(ar,{type:'art'})
      if(near&&beat%6===0)g.queueInput(ar,{type:'guard'})
      if(near&&beat%9===2)g.queueInput(ar,{type:'dash'})
      g.stepArena(ar,18)
    }
    assert.notEqual(ar.status,'running','lives.true-combat-must-finish')
    r=g.inkResult(ar);assert(!setup.auto&&r.tape.every(x=>x.input.type!=='mode'),'lives.manual-no-assist')
  }else r=g.runInkDuel(setup)
  clock(r.ticks*1000/120,'tower-clock');const pre=get();const ending=run.settle(step,r,{auto:!(key.manual||triadCommon),hold:false})
  assert(ending&&ending.phase!=='blocked','lives.tower-commit')
  assert(run.leave(ending));const post=get();nativeInputs++;bouts++
  const fresh=post.ownedRelics.filter(id=>!pre.ownedRelics.includes(id)),newResource=Object.keys(post.herbs).filter(k=>(post.herbs[k]??0)>(pre.herbs[k]??0))
  const effective=!!fresh.length||newResource.length>0
  if(effective)earned++
  const b={floor,won:r.won,auto:setup.auto,frames:r.ticks,inputs:r.tape.length,fresh,herbCredit:newResource,frontier:pre.bestTowerWave,enemy:hash(JSON.stringify(setup.enemy)).slice(0,16)}
  wins.push({...b,ms:at(),life:post.reincarnationCount+1});capture('tower-settlement',b)
  return r.won
}
function liveDuel(d,tag){if(!d)return false;g.setBattleActive(d,true);let n=0,end=0
  for(;n<18000&&!d.getHud().result;n++){
    const a=n/117;d.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)})
    if(n%48===0){d.castUltimate();d.triggerDash()}if(n%63===0)d.castStyleSkill();if(n%68===0)d.triggerParry()
    d.step();if((n+1)%120===0&&!d.getHud().result){clock(120*g.DUEL_STEP*1000,tag);end=n+1}
  }
  g.setBattleActive(d,false);if(n>end)clock((n-end)*g.DUEL_STEP*1000,tag)
  capture(tag+'-end',{outcome:d.getHud().result,frames:n});return d.getHud().result==='victory'
}
function clear(){if(get().tribulationResult)get().dismissTribulationResult();if(get().realmCelebration)get().dismissRealmCelebration()}
function advance(){
  const s=get(),from=[s.realmIndex,s.realmSubStage]
  if(s.realmIndex>=11||s.realmIndex===key.holdAt||!g.cultivationGoal(s).ready)return false
  nativeInputs++;const result=s.attemptBreakthrough();capture('breakthrough',{from,ticket:result??'direct'})
  if(result==='mirror'||(result==='ascension'&&!get().ascensionMirrorCleared)){
    if(!liveDuel(get().createCultivationDuel('mirror'),'mirror'))return false
  }
  if(result==='ascension')assert(act('begin-ascension',s=>s.beginAscension()))
  let n=0
  while(get().tribulation||get().ascensionTrial){
    assert(++n<=260,'lives.ritual-liveness')
    const s=get(),tr=s.tribulation??s.ascensionTrial
    if(tr.strikeTimeLeft<=.5&&!tr.guard){const k=tr.strike>5&&tr.relicCharges?'relic':tr.strike>3&&tr.lawCharges?'law':'spirit'
      act('guard',s=>s.tribulation?s.guardTribulation(k):s.defendAscension(k),{guard:k,strike:tr.strike})}
    clock((tr.strikeTimeLeft>.50000001?tr.strikeTimeLeft-.45:.25)*1000,'ritual-clock')
  }
  clear();capture('new-stage');return get().realmIndex!==from[0]||get().realmSubStage!==from[1]
}
function claim(){const s=get(),v=g.mainQuestView(s,g.evaluateGameCave(s));return !!v?.ready&&g.previewFixedReward(s,v.step.id).ok&&act('fixed-claim',s=>s.claimMainQuest(v.step.id),{id:v.step.id})}
function equip(){const s=get();if(!s.unlockedSystems.includes('gear')||s.equippedBySlot.weapon!=='relic_wooden_sword'||!s.ownedRelics.includes('relic_silk_sword'))return false
  return act('equip',s=>s.equipRelicSlot('weapon','relic_silk_sword'),{species:'relic_silk_sword'})}
function invest(){
  const b=api.listOriginals23(),id=b.slots.weapon,object=b.items.find(o=>o.id===id);if(!object)return false
  const kind=key.focus==='contract'&&!b.contract?'bind':key.focus==='contract'?'enhance':'star'
  const q=api.previewOriginalAction23(kind==='bind'?{type:'life',action:{kind,id}}:{type:'growth',action:{kind,objectId:id}})
  if(!q.ok){rejections['quote-'+kind+':'+q.reason]=(rejections['quote-'+kind+':'+q.reason]??0)+1;return false}
  nativeInputs++;const r=api.commitOriginalAction23(q.ticket,{deliberate:true});if(!r.ok)return false
  capture('original-'+kind,{id,price:q.preview?.wallet??r.receipt?.cost??null});return true
}
function care(){
  const s=get();if(!s.unlockedSystems.includes('cave'))return false
  const cv=g.evaluateGameCave(s)
  if(!cv.hasFiveElementCycle&&s.realmIndex<8)return act('qi-template',s=>s.arrangeCaveTemplate('qi',true))
  if(cv.totalQiPerSec<600){const f=s.caveGrid.flat().find(c=>c.buildingId&&c.level<5)
    if(f)return act('upgrade-cell',s=>s.upgradeCaveCell(f.row,f.col),{r:f.row,c:f.col})}
  return false
}
const third=scenario==='lineage', focusFirst=scenario==='lineage'&&role==='daily', ends=third?60: HORIZON
const declined=new Set(),sampleGates=s=>g.cultivationGoal(s).gates.filter(x=>x.current<x.required).map(x=>[x.id,x.current,x.required])
function reenter(kind){if((get().daoTiers.cave_world??0)>=3)act('choose-earned-proof',s=>s.selectDaoProof('cave_world'),{id:'cave_world'})
  const a=get(),from=save('life-'+(a.reincarnationCount+1)+'-'+kind+'-before')
  if(a.ascensionResult)a.dismissAscensionResult()
  assert(act(kind,s=>kind==='return'?s.beginMortalEpoch():s.performReincarnation()),'lives.accepted-transition')
  const b=get();assert(b.reincarnationCount===a.reincarnationCount+1&&b.ascensionCount===a.ascensionCount,'lives.transition-counters')
  assert(b.pendingDestinyChoices.length,'lives.must-select-destiny');const choice=b.pendingDestinyChoices[0]
  act('choose-destiny',s=>s.chooseDestiny(choice),{choice});assert.equal(get().activeDestinyId,choice)
  const to=save('life-'+(b.reincarnationCount+1)+'-arrival')
  transitions.push({ms:at(),kind,from,to,life:b.reincarnationCount+1,ascensions:b.ascensionCount,choice})
}
function visit(v){
  let k=0,fights=0,tempered=false,invested=false,prepared=false,arranged=false,meditated=false,failed=false,targeted=false
  const start=at(),amt=key.actions[v%key.actions.length],sec=key.seconds[v%key.seconds.length]
  while(k++<amt&&at()-start<sec*1000){
    clear();const s=get();let acted=false
    if(s.realmIndex===11){
      if(third&&s.reincarnationCount===0){reenter('return');break}
      return 'ascended'
    }
    if(third&&s.reincarnationCount===1&&s.realmIndex>=10&&(s.daoTiers.cave_world??0)>=3){reenter('reincarnate');break}
    if(!meditated&&(v===0||key.focus==='frontier'&&key.manual)){meditated=true;acted=act('meditate',s=>s.manualMeditate())}
    if(!acted&&(key.focus==='realm'||focusFirst)&&advance())acted=true
    if(!acted)acted=claim()
    if(!acted&&s.bestTowerWave>0&&!s.towerAuto.enabled)acted=act('allow-away-tower',s=>s.toggleTowerAuto())
    if(!acted&&s.bestTowerWave>s.imprintedSweepWave)acted=act('imprint',s=>s.imprintBestWave())
    if(!acted&&key.focus!=='bank'&&key.focus!=='enhance'&&key.focus!=='contract')acted=equip()
    if(!acted&&['contract','enhance'].includes(key.focus)&&!invested){invested=true;acted=invest()}
    if(!acted)acted=advance()
    const node=g.affordableMeridians(get()).find(n=>n.id!=='mingmen'||get().realmIndex>=2)
    if(!acted&&node)acted=act('unlock-node',s=>s.unlockMeridian(node.id),{id:node.id})
    if(!acted&&!prepared&&get().realmIndex>=8){prepared=true;acted=prepare(g,{get,act,now:()=>t,arena:id=>liveDuel(get().createMasterDuel(id),'arena:'+id)})}
    if(!acted&&!arranged){arranged=true;acted=care()}
    if(!acted&&Object.values(s.longevityChests).some(n=>n>0)&&s.imprintedSweepWave>0)acted=act('open-earned-chests',s=>s.openLongevityChest(true))
    if(!acted&&!tempered&&s.qi>g.REALMS[s.realmIndex].qiCap){tempered=true;acted=act('temper',s=>s.temperBody(1))}
    if(!acted&&key.focus==='target'&&!targeted&&s.bestTowerWave>=5){targeted=true;fights++;acted=fight(5)}
    if(!acted&&!failed&&fights<key.fights&&s.bestTowerWave<100){fights++;acted=fight(s.bestTowerWave+1);failed=!acted}
    if(!acted&&s.towerAuto.blockedBossWave&&s.bestTowerWave<100)acted=act('retry-tower',s=>s.retryTowerAuto())
    if(!acted)break
    clock(1200,'choice-clock')
  }
  if(get().realmIndex===key.holdAt)declined.add('advance-past-'+key.holdAt)
  return null
}
capture('new')
let next=0,lastDay=-1,stop='calendar-budget'
if(scenario==='triad'){
  // All policies spend exactly 900 foreground seconds plus the rest of the same 24-hour wall window away.
  // A player who opts out of input while the window is open is never charged with a manual action.
  const windowMs=DAY,quota=900000
  triadCommon=true;assert(fight(1));triadCommon=false
  if(get().bestTowerWave>get().imprintedSweepWave)act('imprint',s=>s.imprintBestWave())
  if(!get().towerAuto.enabled)act('allow-away-tower',s=>s.toggleTowerAuto())
  const common={...snapView(),rng:stream,sha:hash(g.serializeSave(get(),t))};snapshots.push({axis:'paired-start',...common})
  for(let j=0;j<3;j++){
    if(role==='manual'||role==='alternating'&&j===1)visit(j)
    const target=(j+1)*quota/3
    assert(active<=target,'lives.scenario-active-budget')
    clock(target-active,'foreground-observe');
    // Same attention and wall time; a single long absence, a split day, or three visits.
    const endpoint=role==='idle'?(j===2?windowMs:null):role==='alternating'?[null,windowMs/2,windowMs][j]:Math.round((j+1)*windowMs/3)
    if(endpoint!==null)leave(endpoint-at())
  }
  stop='matched-time';assert.equal(active,quota);assert.equal(at(),windowMs)
}else{
  const end=ends*DAY
  for(let i=0;i<1000&&at()<=end;i++){
    visits++;const verdict=visit(i)
    if(third&&i%24===0)console.log(JSON.stringify({visit:i,life:get().reincarnationCount+1,stage:get().realmIndex,floor:get().bestTowerWave,gates:sampleGates(get()),step:g.readAscensionRecovery(get(),t)?.step?.action??null}))
    const day=Math.floor(at()/DAY)
    if(day!==lastDay){wealth.push(snapView());lastDay=day}
    if(verdict){stop=verdict;break}
    if(at()>=end)break
    next+=key.hours[i%key.hours.length]*3600000;next=Math.max(next,at())
    leave(Math.min(next,end)-at())
    if(at()===end){wealth.push(snapView());break}
  }
}
const final=get();capture('stop')
maxGap=Math.max(maxGap,at()-lastProgressAt);gapByStage[lastStage]=Math.max(gapByStage[lastStage]??0,at()-lastProgressAt)
const endView=snapView(),saved=save('terminal')
const row={version:1,role,seed,scenario,policy:key,initial,stop,end:endView,stages,wealth,visits,closings,refused:[...declined],rejections,
  stopGates:sampleGates(final),terminal:saved,transitions,v21,snapshots,longestWitnessGapMs:maxGap,gapsMs:gapByStage,stream,sha256Ledger:hash(JSON.stringify(ledger)),
  forcedInputsIssuedWithoutConsent:0,consent:'only scripted allowed actions; no action during absence; never advance a retained realm',balances:'gross observed per source operation, not hidden internal production'}
writeFileSync(join(out,'row.json'),JSON.stringify(row)+'\n',{flag:'wx'})
writeFileSync(join(out,'ledger.json'),JSON.stringify(ledger)+'\n',{flag:'wx'})
writeFileSync(join(out,'bouts.json'),JSON.stringify(wins)+'\n',{flag:'wx'})
