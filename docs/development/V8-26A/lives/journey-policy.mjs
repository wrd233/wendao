// Decisions consume only the present Store view, its quotes, and the preceding ledger.
// Never query a future seed/draw or pre-roll a battle. No preference is written to V21.
import {day} from './policies.mjs'
const wood='old:relic_wooden_sword'
export function makePolicy(w,p,opt) {
  const {g,get,act,confirm,emit,advance,tick,claim,fight,book,weapon}=w
  const {arm,phase}=opt
  let reads=0,decisions=0,lastGoal='',turn=0,lastStage='',firstWin=null,rememberedLoss=0,pulse=0,shadowTries=0
  let reproved=false,lastFailure=null,freeBeats=0,lastProof=null
  const notes=[], goals=new Set(), goalsActual=[], observed=new Set()
  const add=(name,obj)=>{const row=emit(name,'behaviour',obj);notes.push(row);return row}
  const own=(kind,id,extra)=>confirm({type:'life',action:{kind,id,...extra}})
  function train(kind,id,extra={}){return confirm({type:'growth',action:{kind,objectId:id,...extra}})}
  function knownCost(){const s=get(),b=book();return {stones:s.spiritStones,essence:s.relicEssence,
    availableOriginals:b.items.filter(o=>o.owner==='self'&&o.holder==='self'&&o.phase==='body').map(o=>o.id),
    room:s.realmIndex,frontier:s.bestTowerWave+1}}
  function latest(){return w.history.at(-1)}
  function resolveSuggestion(){
    const s=get(),o=weapon(),floor=Math.min(100,s.bestTowerWave+1);reads++
    const r=g.readRealmChoice26?.(s,{pace:p.retain?'idle':p.manual?'active':'mixed',originalId:p.route==='adaptive'?undefined:wood,sectName:p.retain?undefined:'青山'})?.primary
    const kind=p.aim==='material'?'star':'enhance'
    const q=o?g.deriveGrowthGoal25(s,{kind:'train',objectId:o.id,method:kind,targetLevel:kind==='star'?5:5,floor}).primary:null
    const h = latest()
    // Deliberate plans, not automatic execution by the guide. A player can decline both forever.
    const options=[]
    if(phase==='tuned'&&r?.action.method==='inspect'){
      // Following a map pin is a separate, freely confirmed player choice, not a claim
      // that showing the pin completes a fight or a breakthrough. Read the real gate again.
      const pass=g.cultivationGoal(s),tower=pass.gates.find(x=>x.id==='tower'&&x.current<x.required)
      if(!p.retain&&r.action.args[0]==='combat'&&tower&&s.bestTowerWave<100&&(!h||h.won||h.requested!==floor))
        options.push({origin:'follow-visible-gate',key:'challenge-visible-floor',args:[floor],reason:'native-tower-gate',gap:{tower:tower.required-tower.current},price:{},receipt:{field:'bestTowerWave',when:'action',expected:floor}})
      if(!p.retain&&pass.ready&&!pass.requiresAscension&&r.action.args[0]==='meridian'&&r.action.args[1]==='breakthrough')
        options.push({origin:'confirm-visible-breakthrough',key:'take-earned-pass',args:[],reason:'native-pass-ready',gap:{requirements:pass.gates.map(k=>({id:k.id,need:k.required,visible:k.current}))},price:null,receipt:{field:'realm',when:'review',expected:'native-rites-and-mirror'}})
    }
    if(r?.action?.method)options.push({origin:'realm-reader-26',key:r.action.method,args:r.action.args??[],reason:r.reason,gap:r.gap,price:r.cost,receipt:r.receipt})
    if(q?.action.kind==='preview-training')options.push({origin:'exact-body-reader',key:'train',args:[q.action.method,q.action.objectId],reason:q.evidence.kind,gap:q.gap,price:q.price??null})
    if(h&&!h.won&&!reproved)options.push({origin:'observed-last-defeat',key:'retry-manual',args:[h.requested],reason:'try-a-visible-guard'})
    const handle=x=>['challenge-visible-floor','take-earned-pass','train','retry-manual','manualMeditate','unlockMeridian','claimMainQuest','imprintBestWave','toggleTowerAuto','changeLaw','comprehendLaw','retryTowerAuto','assignClone','startCloneTrip','buyBazaarSlot','selectDaoProof','advanceDaoTier','cultivateDisciple','foundSect','recruitDisciple','collectHerbs','harvestAllHerbs','placeCaveBuilding','selectBuilding','clickCaveCell','craftPillNow','assignCloneJob','establishSect','ensureSectRecruitPool','installPocket','sealPocket'].includes(x.key)
    // Prioritise native signed action for this actual game. No guessed implementation for unknown advice.
    const a=options.find(handle);if(!a)return false
    const stamp=[a.key,JSON.stringify(a.args),s.reincarnationCount,s.realmIndex,s.bestTowerWave].join('/')
    if(stamp===lastProof)return false
    const accepts=arm==='adopt'&&reads>(p.skipRead??0)&&(!p.retain||a.key==='imprintBestWave')&&(!p.returnLater||s.realmIndex>=2)
    const gate=g.cultivationGoal(s),fee=g.REALMS[s.realmIndex]?.breakthroughReq.spiritStones??0
    const guard=phase!=='tuned'?null:a.key==='retry-manual'&&gate.ready?'confirm-earned-pass-before-retry':
      a.key==='train'&&s.realmIndex<2&&s.spiritStones-(a.price?.stones??0)<fee?'keep-current-breakthrough-fund':
      a.key==='train'&&p.aim==='catch-up'&&(!h||h.won)?'no-observed-need-for-extra-purchase':null
    const accepted=accepts&&!guard
    add('suggestion',{goal:stamp,origin:a.origin,action:a.key,args:a.args,accepted,reason:a.reason,price:a.price??null,detail:a.gap??null,
      declinedBecause:!accepts?'preference-or-skipped':guard,alternative:accepted?'keep-current-plan':'follow-available-proposal',proof:a.receipt??null})
    lastProof=stamp
    if(!accepted)return false
    let ok=false
    if(a.key==='take-earned-pass')ok=advance()
    else if(a.key==='challenge-visible-floor')ok=fight(a.args[0],p.manual?'responsive':'assisted','followed-native-gate')
    else if(a.key==='train')ok=train(...a.args)
    else if(a.key==='clickCaveCell') {
      const cell=s.caveGrid[a.args[0]]?.[a.args[1]]
      if(cell?.buildingId==='herb_plot'&&!cell.farm?.herbId&&s.selectedBuildingId==='herb_plot')ok=act('accepted:clickCaveCell',x=>x.clickCaveCell(...a.args))
    }
    else if(a.key==='retry-manual'){reproved=true;ok=fight(a.args[0],'responsive','accepted-retry')}
    else if(a.key==='toggleTowerAuto'){ok=!get().towerAuto.enabled&&act('accepted:'+a.key,x=>x.toggleTowerAuto())}
    else if(typeof get()[a.key]==='function')ok=act('accepted:'+a.key,x=>x[a.key](...a.args))
    let witnessed=null
    if(a.receipt?.when==='action'){
      const tokens=a.receipt.field.split('.'),op=tokens.at(-1)
      let actual=get()
      for(const part of ['includes','nonempty'].includes(op)?tokens.slice(0,-1):tokens){actual=actual?.[part]}
      if(op==='includes'&&Array.isArray(actual))witnessed=actual.includes(a.receipt.expected)
      else if(op==='nonempty'&&Array.isArray(actual))witnessed=actual.length>0
      else if(actual!==undefined)witnessed=actual===a.receipt.expected
    }
    add('adoption',{goal:stamp,origin:a.origin,ok,witnessed,expected:a.receipt??null,paid:!!(a.price?.stones||a.price?.essence)})
    if(ok){goals.add(stamp);lastGoal=stamp;decisions++}
    return ok
  }
  function craft(){const s=get(),o=weapon(),b=book();if(!o||o.phase!=='body'||o.holder!=='self')return false
    if(p.route==='adaptive'&&o.species==='relic_wooden_sword'&&s.ownedRelics.includes('relic_silk_sword')&&s.unlockedSystems.includes('gear')){
      const twin=b.items.find(x=>x.species==='relic_silk_sword'&&x.phase==='body'&&x.holder==='self')
      if(twin&&!observed.has('switch-'+s.reincarnationCount)){observed.add('switch-'+s.reincarnationCount);return own('equip',twin.id,{slot:'weapon'})}
    }
    if(p.route==='adaptive'&&p.aim==='try-several'&&latest()&&!latest().won&&o.species!=='relic_wooden_sword'&&!observed.has('regret')){
      observed.add('regret');const old=b.items.find(x=>x.id===wood&&x.holder==='self'&&x.phase==='body')
      if(old){add('regret',{reason:'loss-after-switch',chosen:old.id,declined:o.id});return own('equip',old.id,{slot:'weapon'})}
    }
    if(s.realmIndex>=2&&o.used&&b.contract!==o.id)return own('bind',o.id)
    if(p.route==='free'&&b.contract===o.id){
      if(!o.installed)return confirm({type:'forge',id:o.id,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}})
      const scar=o.scars.find(x=>x.choice==='open')
      if(scar&&p.aim!=='oath')return own('take',o.id,{rite:scar.id})
      const ids=o.scars.filter(x=>x.choice==='taken').map(x=>x.id)
      if(ids.length&&o.installed.sources.length!==ids.length)return confirm({type:'forge',id:o.id,sourceIds:ids,shape:{payload:'thunder',trigger:'return',aim:'origin',branches:1,hold:0,tether:false}})
    }
    if(!p.retain&&(s.realmIndex>=2||s.spiritStones>=350)){
      for(const [k,v,cap] of [['enhance',o.enhance??0,5],['star',o.stars,5],['quality',o.quality??0,3]]){
        if(v>=cap)continue
        if(train(k,o.id))return true
      }
      if(s.realmIndex>=6&&!o.inscription&&s.spiritStones>=6800&&s.spirit>=260&&
        train('inscribe',o.id,{tier:'silver',payment:'stones'})){
        let n=0;while(get().refiningTrial&&n++<14){
          const rem=get().refiningTrial.strikeTimeLeft;tick(Math.max(0,rem-.25)*1000,'inscription-clock')
          act('inscription-guard',x=>x.defendRefinement('spirit'));tick((get().refiningTrial.strikeTimeLeft+.01)*1000,'inscription-clock')
        }
        if(get().refiningResult)get().dismissRefinementResult();return true
      }
    }
    if(s.realmIndex>=8&&!s.inheritedRelicIds.includes(o.species)&&opt.phase!=='pre-carry'){if(own('carry',o.id))return true}
    if(s.realmIndex>=8&&!s.epochInheritance){return own('epoch',o.id)}
    return false
  }
  function checkReunion(){
    const s=get(),o=book().items.find(x=>x.id===wood)
    if(p.route==='adaptive'||!o||o.phase!=='projection'||s.reincarnationCount===0||!s.unlockedSystems.includes('market')||s.spiritStones<6000||shadowTries>=3)return false
    shadowTries++;s.setTreasureUp('relic','relic_wooden_sword')
    // A decision to pay a maximum of three ten-pulls. Every miss is recorded; no roll preview.
    const before=s.spiritStones,draw=s.drawTreasurePool(10,'stones'),state=get(),after=book().items.find(x=>x.id===wood)
    emit('seek-old-original','native-drawTreasurePool',{ok:draw.length>0,before:o.phase,after:after?.phase??null,
      paid:before-state.spiritStones,pulled:draw.map(x=>x.itemId),oldId:o.id,observedId:after?.id??null});return draw.length>0
  }
  function chooseNode(){
    const s=get(),node=g.affordableMeridians(s).find(n=>n.id!=='mingmen'||s.realmIndex>=2)
    return !!node&&act('open-node',x=>x.unlockMeridian(node.id),{id:node.id})
  }
  function care(){const s=get();if(!s.unlockedSystems.includes('cave'))return false
    const c=g.evaluateGameCave(s)
    if(!c.hasFiveElementCycle&&s.realmIndex<8)return act('cave-cycle',x=>x.arrangeCaveTemplate('qi',true))
    if(c.totalQiPerSec<600){const cell=s.caveGrid.flat().find(k=>k.buildingId&&k.level<5)
      if(cell)return act('cave-upgrade',x=>x.upgradeCaveCell(cell.row,cell.col),{row:cell.row,col:cell.col})}
    return false
  }
  function actVisit({limit=16,fights=3,consent=true,roomBudget=Infinity,isLife=false}={}){
    w.visit();turn++;w.clear();const begin=w.clock().active,boutsOnArrival=w.history.length
    let prepared=false,arranged=false,crafted=0,clashes=0,lastN=0,offered=false
    const s0=get()
    if(s0.pendingOfflineSummary)s0.dismissOfflineSummary()
    if(turn===1||s0.reincarnationCount+':'+s0.realmIndex!==lastStage){
      lastStage=s0.reincarnationCount+':'+s0.realmIndex
      const aim=s0.realmIndex===0?'first-tower':s0.realmIndex===1?(p.retain?'idle-imprint':'small-cycle'):
        s0.realmIndex<5?(p.route==='adaptive'?'compare-loot':'train-original'):
        s0.realmIndex<8?(p.route==='free'?'revise-shape':'next-realm'):'pocket-and-law'
      if(goalsActual.at(-1)?.aim!==aim){
        const mark=add('selected-goal',{aim,reason:'present-stage-and-player-preference',available:knownCost()})
        goalsActual.push({aim,worldMs:mark.worldMs,life:mark.life,stage:mark.stage})
      }
      add('visible-opportunities',{room:lastStage,retention:p.retain??false,info:knownCost()})
    }
    if(turn===1){act('breath',s=>s.manualMeditate());tick(1000);chooseNode();tick(1000)}
    while(lastN++<limit&&w.clock().active-begin+125000<=roomBudget){
      w.clear();const s=get();if(s.realmIndex===11)break
      let ok=false
      if(s.reincarnationCount&&checkReunion())ok=true
      if(!ok&&consent&&!offered&&s.bestTowerWave>=1){offered=true;ok=resolveSuggestion()}
      if(!ok)ok=claim()
      if(!ok&&s.bestTowerWave>0&&s.bestTowerWave>s.imprintedSweepWave)ok=act('imprint',x=>x.imprintBestWave())
      if(!ok&&s.bestTowerWave>0&&!s.towerAuto.enabled)ok=act('permit-background',x=>x.toggleTowerAuto())
      if(!ok&&!p.retain&&s.bestTowerWave>=4&&crafted<3){crafted++;ok=craft()}
      if(!ok&&s.realmIndex>=8&&!prepared){prepared=true;ok=w.late()}
      if(!ok)ok=advance()
      if(!ok)ok=chooseNode()
      if(!ok&&!arranged){arranged=true;ok=care()}
      if(!ok&&s.qi>g.REALMS[s.realmIndex].qiCap&&get().bodyTemperExp<20000)ok=act('temper',x=>x.temperBody(1))
      clashes=Math.max(clashes,w.history.length-boutsOnArrival) // adopting a retry does not buy another attempt
      if(!ok&&clashes<fights&&s.bestTowerWave<100){
        clashes++;const floor=s.bestTowerWave+1,h=latest(),again=h&&!h.won&&h.requested===floor
        const mode=again?'responsive':p.manual||p.route==='adaptive'&&turn%3===1?'responsive':'assisted'
        ok=fight(floor,mode,again?'same-floor-retry':'open-frontier')
        if(!firstWin&&ok)firstWin=floor
        if(!ok){rememberedLoss++;lastFailure=floor;break}
      }
      if(!ok&&s.towerAuto.blockedBossWave&&s.bestTowerWave<100)ok=act('retry-background',x=>x.retryTowerAuto())
      if(!ok)break;tick(1200)
    }
    return {visited:lastN,offered}
  }
  const progress=()=>({goals:[...goals],goalsActual,firstWin,lastFailure,rememberedLoss,reads,accepted:decisions})
  return {actVisit,craft,notes,progress,checkReunion}
}
