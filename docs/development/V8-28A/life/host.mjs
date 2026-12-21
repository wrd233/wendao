// A host for research only. Time is advanced by the actual Store; outcomes by actual arena engines.
// No rule, reward table, resource grant, rite success, or hypothetical damage is implemented here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
export const digest=x=>createHash('sha256').update(x).digest('hex')
const wallet=s=>({qi:s.qi,spirit:s.spirit,stones:s.spiritStones,essence:s.relicEssence,
  ginseng:s.herbs.crimson_ginseng??0,grass:s.herbs.green_spirit_grass??0,vine:s.herbs.corrosive_vine??0,
  loot:Object.values(s.herbs).reduce((a,b)=>a+b,0),pills:Object.values(s.pills).reduce((a,b)=>a+b,0),
  relics:s.ownedRelics.length,meridians:s.unlockedMeridians.length,imprint:s.imprintedSweepWave,
  sweeps:s.sweepSerial,fruits:s.daoFruits,ascensions:s.ascensionCount})
export async function openWorld({source,binary,nativeLate,seed,route,out}) {
  let t=1790000000000+53000*seed,stream=seed,active=0,visits=0,actions=0
  const origin=t,history=[],checkpoints=[],ledger=[],lastHp=new Map()
  Date.now=()=>t
  Math.random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
  const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
  globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};globalThis.localStorage=storage
  const g=await import(pathToFileURL(binary));g.inkSynth.enabled=false
  const {prepare}=await import(pathToFileURL(nativeLate??join(source,'docs/development/V8-25A/lives/late.mjs')))
  g.saveSession.load();stream=seed;g.store.setState({...g.createInitialState(t),saveEpoch:1,saveStatus:'ready'})
  const get=g.store.getState,api=g.createOriginalApi23(get)
  const initial=wallet(get());let last=initial
  const book=()=>api.listOriginals23()
  const weapon=()=>{const b=book();return b.items.find(o=>o.id===b.slots.weapon)??null}
  function emit(event,source,info={}){
    const s=get(),w=wallet(s),delta={},cost={}
    for(const k of Object.keys(w))if(w[k]!==last[k]){delta[k]=w[k]-last[k];if(delta[k]<0)cost[k]=-delta[k]}
    last=w
    // Use the stored named original, never a historical species projection as title to an object.
    const objectId=s.relicLifetime?.slots?.weapon??weapon()?.id??null
    const row={seed,route,life:s.reincarnationCount+1,stage:[s.realmIndex,s.realmSubStage],
      worldMs:t-origin,activeMs:active,floor:s.bestTowerWave,objectId,event,cost,delta,source,...info}
    ledger.push(row);return row
  }
  function act(name,fn,data={}){const before=get(),r=fn(before);actions++;const ok=r!==false&&get()!==before
    emit(name,'native-store',{ok,...data});return ok}
  function confirm(request,data={}) {
    const q=api.previewOriginalAction23(request),label=request.type==='forge'?'forge':request.action.kind
    if(!q.ok){emit('quote:'+label,'original-quote',{ok:false,reason:q.reason,...data});return false}
    // Only the first successful paid growth per life is re-fought for analysis; both
    // counterfactuals use the same floor and same legal automatic tape. These outcomes
    // are never available to decision code and never issue receipts or mastery.
    const sample=request.type==='growth'&&['star','quality','refine','enhance'].includes(label)&&
      !ledger.some(e=>e.life===get().reincarnationCount+1&&e.investmentProbe?.observed)
    const floor=Math.min(100,get().bestTowerWave+1),pre=sample?g.makeHordeSetup(get(),get().towerInk,floor):null
    const result=api.commitOriginalAction23(q.ticket,{deliberate:true});actions++
    let investmentProbe=null
    if(pre&&result.ok){const post=g.makeHordeSetup(get(),get().towerInk,floor)
      const a=g.runInkDuel(pre),b=g.runInkDuel(post)
      investmentProbe={floor,before:{won:a.won,ticks:a.ticks,hp:a.hp,enemyHp:a.enemyHp,atk:pre.player.attack,echo:pre.gear.openingEcho},
        after:{won:b.won,ticks:b.ticks,hp:b.hp,enemyHp:b.enemyHp,atk:post.player.attack,echo:post.gear.openingEcho},
        observed:!a.won&&b.won||a.won===b.won&&(b.enemyHp<a.enemyHp||b.hp>a.hp||(b.won&&b.ticks<a.ticks))}
    }
    emit('confirm:'+label,'original-commit',{ok:result.ok,reason:result.reason??null,selected:request.id??request.action?.id??request.action?.objectId??null,investmentProbe,...data})
    return result.ok
  }
  function tick(ms,source='decision-time'){
    let left=Math.max(0,Math.round(ms))
    while(left>0){const dt=Math.min(1000,left);left-=dt;t+=dt;active+=dt;get().tick(dt/1000)}
    if(ms>0)emit('elapsed',source)
  }
  function leave(ms){
    const dt=Math.round(ms);if(dt<=0)return
    const prior=get(),before=t,realm=prior.realmIndex,life=prior.reincarnationCount;t+=dt;get().resumeFromBackground(before)
    assert.equal(get().realmIndex,realm,'no automatic breakthrough');assert.equal(get().reincarnationCount,life,'no automatic reincarnation')
    const r=get().pendingOfflineSummary,at=get()
    const book=s=>s.relicLifetime, hands=s=>[s.lifeManualTowerWave,s.towerInk.gearPractice??null,s.ascensionCount,s.reincarnationCount,s.realmIndex,s.realmSubStage,
       book(s)?.contract??null,(book(s)?.items??[]).map(o=>[o.id,o.scarCount??null,(o.scars??[]).map(v=>[v.id,v.choice]),o.installed?.shape??null]).filter(v=>v[2].length||v[3]),s.pendingDestinyChoices]
    assert.deepEqual(hands(prior),hands(at),'offline must not make a personal decision')
    emit('return','resumeFromBackground',{elapsedMs:dt,available:r?{elapsed:r.elapsedSec,effective:r.effectiveSec,overflow:r.overflowSec,
      farm:r.towerAutoFromWave,to:r.towerAutoToWave,sweeps:r.sweepRuns,chests:r.longevityChestsGained,action:r.diagnosis.primaryAction.kind,qi:r.qiGained,
      gain:r.spiritStonesGained,herbs:r.herbsHarvested,spirit:r.spiritGained,blocked:r.towerAutoBlockedWave}:null,
      ready:g.cultivationGoal(at).ready,realm,priorRebirth:life})
    if(get().pendingOfflineSummary)get().dismissOfflineSummary()
  }
  function snap(label,save=false) {
    const s=get(),raw=g.serializeSave(s,t),at=stream,loaded=g.parseSave(raw,t);stream=at
    assert(loaded&&loaded.realmIndex===s.realmIndex&&loaded.reincarnationCount===s.reincarnationCount,'v21.readback')
    const wood=g.readLifetime(loaded).items.find(o=>o.id==='old:relic_wooden_sword')
    const v={label,sha:digest(raw),stage:[s.realmIndex,s.realmSubStage],life:s.reincarnationCount+1,activeMs:active,worldMs:t-origin,floor:s.bestTowerWave,wood:wood?{id:wood.id,phase:wood.phase,owner:wood.owner,holder:wood.holder,used:wood.used,stars:wood.stars,enhance:wood.enhance??0,quality:wood.quality??0,scarTaken:wood.scars.filter(x=>x.choice==='taken').length,installed:wood.installed?.shape??null,inscribed:!!wood.inscription}:null}
    checkpoints.push(v);if(save)writeFileSync(join(out,label+'.v21.json'),raw,{flag:'wx'});return v
  }
  function fight(floor,mode='assisted',tag='frontier') {
    const s=get();const run=new g.TowerRun(get),auto=mode==='assisted',entry=run.enter({form:'sword',stance:'A',auto},floor)
    if(!entry||!run.launch(entry)){run.leave();emit('fight-refused','tower-entry',{requested:floor,mode,tag});return false}
    const startMs=t-origin,activeAt=active,atLaunch=get(),launch=Object.fromEntries([...new Set([...Object.keys(s.pills),...Object.keys(atLaunch.pills)])].map(id=>[id,(s.pills[id]??0)-(atLaunch.pills[id]??0)]).filter(([,n])=>n));
    const setup=entry.setup;let r
    if(auto)r=g.runInkDuel(setup)
    else{
      const ar=g.createArena(setup);let j=0
      while(ar.status==='running'&&ar.tick<14400){
        const near=ar.hazards.some(z=>z.end>=ar.tick&&z.end-ar.tick<55)
        if(j%7===0)g.queueInput(ar,{type:'q'})
        if(j%17===0)g.queueInput(ar,{type:'art'})
        if(mode==='responsive'&&near&&j%5===0)g.queueInput(ar,{type:'guard'})
        if(mode==='responsive'&&near&&j%9===2)g.queueInput(ar,{type:'dash'})
        g.stepArena(ar,18);j++
      }
      assert.notEqual(ar.status,'running');r=g.inkResult(ar)
    }
    tick(r.ticks*1000/120,'tower-clock')
    const pre=get(),ending=run.settle(entry,r,{auto,hold:false});assert(ending&&ending.phase!=='blocked','native-tower-settle');assert(run.leave(ending))
    const post=get()
    if(!r.won&&process.env.LIFE28_CAPTURE_FAILURE&&!history.some(x=>!x.won)){
      const raw=g.serializeSave(post,t)
      writeFileSync(process.env.LIFE28_CAPTURE_FAILURE,JSON.stringify({raw,floor,at:t,enemy:digest(JSON.stringify(setup.enemy)),reason:r.reason,ticks:r.ticks}),{flag:'wx'})
    }
    const fresh=post.ownedRelics.filter(id=>!pre.ownedRelics.includes(id)),won=r.won
    const h={requested:floor,tag,mode,won,fresh,ticks:r.ticks,enemyHp:r.enemyHp??r.enemy?.hp??null,
      enemy:digest(JSON.stringify(setup.enemy)),left:r.hp??null,kit:{attack:setup.player.attack,echo:setup.gear.openingEcho}}
    h.fingerprint=setup.fingerprint;h.tickAt=t-origin;h.startMs=startMs;h.activeAt=activeAt;h.launch={stones:s.spiritStones-atLaunch.spiritStones,pills:launch};h.fightWindowStoneDebitNet=s.spiritStones-get().spiritStones;h.reason=r.reason;history.push(h);lastHp.set(floor,h);actions++;emit('tower','verified-TowerRun.settle',h);return won
  }
  function duel(d,label){
    if(!d)return false;g.setBattleActive(d,true);let i=0,last=0
    for(;i<18000&&!d.getHud().result;i++){
      const a=i/117;d.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)})
      if(i%48===0){d.castUltimate();d.triggerDash()}if(i%63===0)d.castStyleSkill();if(i%68===0)d.triggerParry()
      d.step();if((i+1)%120===0&&!d.getHud().result){tick(120*g.DUEL_STEP*1000,label);last=i+1}
    }
    g.setBattleActive(d,false);if(i>last)tick((i-last)*g.DUEL_STEP*1000,label)
    emit(label,'actual-duel',{outcome:d.getHud().result,frames:i});return d.getHud().result==='victory'
  }
  function clear(){if(get().tribulationResult)get().dismissTribulationResult();if(get().realmCelebration)get().dismissRealmCelebration()}
  function advance(){
    clear();const s=get(),stage=s.realmIndex,sub=s.realmSubStage
    if(stage>=11||!g.cultivationGoal(s).ready)return false
    const gate=s.attemptBreakthrough();emit('breakthrough','native-store',{gate:gate??'direct',from:[stage,sub]});actions++
    if(gate==='mirror'||(gate==='ascension'&&!get().ascensionMirrorCleared))if(!duel(get().createCultivationDuel('mirror'),'mirror'))return false
    if(gate==='ascension'&&!act('begin-ascension',x=>x.beginAscension()))return false
    let tries=0;while(get().tribulation||get().ascensionTrial){
      assert(++tries<=260);const a=get(),tr=a.tribulation??a.ascensionTrial
      if(tr.strikeTimeLeft<=.5&&!tr.guard){
        const pick=tr.strike>5&&tr.relicCharges?'relic':tr.strike>3&&tr.lawCharges?'law':'spirit'
        act('guard',s=>s.tribulation?s.guardTribulation(pick):s.defendAscension(pick),{pick,strike:tr.strike})
      }
      tick((tr.strikeTimeLeft>.50000001?tr.strikeTimeLeft-.45:.25)*1000,'rite-clock')
    }
    clear();const changed=get().realmIndex!==stage||get().realmSubStage!==sub
    if(changed)emit('realm-reached','signed-breakthrough',{from:[stage,sub]});return changed
  }
  function claim(){
    const s=get(),view=g.mainQuestView(s,g.evaluateGameCave(s));return !!view?.ready&&g.previewFixedReward(s,view.step.id).ok&&act('claim',s=>s.claimMainQuest(view.step.id),{id:view.step.id})
  }
  function late(){return prepare(g,{get,act,now:()=>t,arena:id=>duel(get().createMasterDuel(id),'arena:'+id)})}
  const w={origin,g,api,get,book,weapon,emit,act,confirm,tick,leave,snap,fight,advance,claim,clear,late,ledger,history,checkpoints,initial,clock:()=>({world:t-origin,active,visits,actions}),visit:()=>visits++,end:()=>wallet(get()),lastHp}
  emit('start','createInitialState');return w
}
