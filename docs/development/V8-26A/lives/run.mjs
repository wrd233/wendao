import assert from 'node:assert/strict'
import {writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {openWorld,digest} from './world.mjs'
import {makePolicy} from './journey-policy.mjs'
import {day,profiles} from './policies.mjs'
export async function run(o) {
  const {source,binary,out,seed,route,profile,arm,phase,mode}=o
  const p=profile?profiles[profile]:{route,aim:route==='free'?'shape':route==='traditional'?'old-weapon':'frontier',minutes:40,visits:3,manual:route==='adaptive'}
  const w=await openWorld({source,binary,nativeLate:o.nativeLate,seed,route,out})
  const q=makePolicy(w,p,{arm,phase})
  const {get,act,snap}=w
  const start=snap('opening');let why='time-limit',transitions=0
  function nextLife(kind) {
    const a=get(),seen=a.reincarnationCount+1
    if(a.ascensionResult)a.dismissAscensionResult()
    if((get().daoTiers.cave_world??0)>=3)act('chosen-earned-proof',s=>s.selectDaoProof('cave_world'))
    const before=snap('life-'+seen+'-out',true)
    const ok=act(kind,s=>kind==='mortal-return'?s.beginMortalEpoch():s.performReincarnation())
    if(!ok)return false
    assert.equal(get().reincarnationCount+1,seen+1);assert(get().pendingDestinyChoices.length)
    const d=get().pendingDestinyChoices[0];assert(act('choose-destiny',s=>s.chooseDestiny(d),{choice:d}))
    // Only buy the real memory if the earned permanent currency covers the real cost.
    act('memory',s=>s.buyDaoUpgrade('dao_auto_meridian'))
    const after=snap('life-'+(seen+1)+'-arrival',true);transitions++
    if(kind==='mortal-return'&&o.afterReturnRoute){
      const then=o.afterReturnRoute,prior=p.route;Object.assign(p,{route:then,aim:then==='free'?'shape':then==='traditional'?'old-weapon':'frontier',manual:then==='adaptive'})
      w.emit('change-life-preference','voluntary-no-store-action',{before:prior,after:then,declined:'continue-prior-preference',prefixSHA:after.sha})
    }
    w.emit('cross-life','paired-native-V21',{previous:before.sha,current:after.sha,
      oldBefore:before.wood?.phase??null,oldAfter:after.wood?.phase??null,
      automaticMeridians:get().daoUpgrades.dao_auto_meridian??0});return true
  }
  if(mode==='cohort'){
    // Fixed wall and foreground windows in each arm, including declined/unused attention as actual
    // observation time (never counted as a deliberate action). A long return misses yesterday's
    // opportunity by choice, with exactly the same schedule for the three arms.
    const days=8,windows=p.returnLater?[0,2,4,6]:Array.from({length:days},(_,i)=>i)
    for(const d of windows)for(let j=0;j<p.visits;j++){
      const t=d*day+Math.round(day*j/p.visits)
      w.leave(t-w.clock().world);const budget=Math.floor(60000*p.minutes/p.visits),startAt=w.clock().active
      q.actVisit({limit:p.aim==='background'?5:p.aim==='frontier'?24:16,fights:p.aim==='background'?1:p.aim==='frontier'?6:3,roomBudget:budget})
      const used=w.clock().active-startAt;assert(used<=budget,'behaviour.window-budget.'+profile)
      w.tick(budget-used,'available-unspent-attention')
      w.emit('attendance','schedule',{allotted:budget,actedMs:used,day:d,visit:j});snap('d'+d+'v'+j)
    }
    w.leave(days*day-w.clock().world);why='paired-budget'
    assert.equal(w.clock().active,windows.length*p.minutes*60000)
    assert.equal(w.clock().world,days*day)
  }else{
    const generations=mode==='decade'?10:2,maxVisits=mode==='decade'?1000:230
    for(let i=0;i<maxVisits;i++){
      w.clear();const s=get(),life=s.reincarnationCount+1
      // All three finish life one by actual ascension. Only subsequent returns to a new mortal
      // life may use the paid/earned native rebirth gate. No fabricated multi-life age stamps.
      if(s.realmIndex===11&&life===1){
        if(!nextLife('mortal-return'))break
      }else if(life<generations&&life>1&&s.realmIndex>=5){
        if(!nextLife('earned-rebirth'))break
      }else if(life>=generations&&s.realmIndex>=2){
        const old=w.book().items.find(x=>x.id==='old:relic_wooden_sword')
        if(p.route!=='adaptive'&&life===2&&old?.phase==='projection'&&!s.unlockedSystems.includes('market')){}
        else{if(p.route!=='adaptive')q.checkReunion();why='new-life-reopened';break}
      }
      const startWindow=w.clock().active; q.actVisit({limit:30,fights:5,roomBudget:40*60000,isLife:true})
      assert(w.clock().active-startWindow<=40*60000,'common-route.equal-visit-budget')
      const next=(i+1)*2*3600000
      w.leave(next-w.clock().world)
    }
  }
  const terminal=snap('terminal',true),events=w.ledger,selected=q.notes.filter(x=>x.event==='suggestion'),invested=events.filter(x=>x.ok&&x.event.startsWith('confirm:'))
  const opportunities=events.filter(x=>x.event==='visible-opportunities')
  const active=w.clock().active,span=w.clock().world
  const beats=events.filter(x=>x.event==='tower'),bouts=w.history
  const firstFailure=beats.find(x=>!x.won),gross={};for(const e of events)for(const [k,d] of Object.entries(e.delta))if(d<0)gross[k]=(gross[k]??0)-d
  const row={...Object.fromEntries(Object.entries(o).filter(([k])=>!['source','binary','out','nativeLate'].includes(k))),start,terminal,initial:w.initial,final:w.end(),
    life:terminal.life,floor:terminal.floor,stop:why,stage:terminal.stage,wallMs:span,activeMs:active,
    encounters:bouts.length,losses:beats.filter(x=>!x.won).length,retries:bouts.filter(x=>x.tag==='same-floor-retry'||x.tag==='accepted-retry').length,
    firstEffectiveInvestment:invested.find(x=>x.investmentProbe?.observed)?.worldMs??null,
    paidWithoutObservedImmediateChange:invested.filter(x=>x.investmentProbe&&!x.investmentProbe.observed).map(x=>({at:x.worldMs,method:x.event,cost:x.cost})),

    firstBlock:firstFailure?.worldMs??null,unspentAttention:events.filter(e=>e.event==='attendance').reduce((n,e)=>n+e.allotted-e.actedMs,0),
    suggestions:selected.length,adopted:selected.filter(x=>x.accepted).length,failedCommands:events.filter(x=>x.ok===false).length,
    regret:events.filter(e=>e.event==='regret').length,adoptedGoals:q.progress().goals,ownGoals:q.progress().goalsActual,secondGoal:q.progress().goalsActual[1]??null,
    checkpointCount:w.checkpoints.length,transitions,stageProgress:opportunities.map(x=>[x.life,x.stage,x.worldMs,x.activeMs]),gross,steps:events.length,
    firstLossCause:firstFailure?{floor:firstFailure.requested,enemy:firstFailure.enemy,enemyHp:firstFailure.enemyHp}:null}
  const raw=events.map(x=>JSON.stringify(x)+'\n').join('')
  row.eventsSHA=digest(raw)
  writeFileSync(join(out,'route.jsonl'),raw,{flag:'wx'});writeFileSync(join(out,'summary.json'),JSON.stringify(row)+'\n',{flag:'wx'})
  writeFileSync(join(out,'checkpoints.json'),JSON.stringify(w.checkpoints)+'\n',{flag:'wx'})
  return row
}
