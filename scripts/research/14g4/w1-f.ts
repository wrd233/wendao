// Frozen-cohort desk study, no save, network, storage or live player. See w1-f.md.
import { createGrandInitialState } from '../../../src/engine/saveEngine'
import { seededRandom } from '../../../src/utils/random'
import { PUZZLES } from '../../../src/data/swordDeck/puzzles'
import { createTrial } from '../../../src/engine/swordDeck/trials'
import { legalActions, stepBattle } from '../../../src/engine/swordDeck/battle'
import { counter, fight, exam } from '../../../src/engine/swordDeck/audit'
import { pilgrimage } from '../../../src/engine/swordDeck/auditTomb'
import { createBattle } from '../../../src/engine/swordDeck/battle'
import { swordDeckPermanentBonuses, swordCombat, bindSwordSpirit, toggleGrimoire } from '../../../src/engine/swordDaoEngine'
import { SWORD_GRIMOIRE } from '../../../src/data/swordDao'
import { activeGearSets, gearCombat } from '../../../src/engine/gearSetEngine'
import { GEAR_SETS } from '../../../src/data/gearSets'
import { REFORGE_AFFIXES } from '../../../src/data/gearDepth'
import { REFINING_TIERS, INSCRIPTIONS } from '../../../src/data/refining'
import { reforgeCost, rollRelicAffixes, startRelicReforge, chooseRelicReforge, natalUpgradeCost, upgradeNatalWeapon, immortalReforgeQuote } from '../../../src/engine/gearDepthEngine'
import { startRefining, guardRefining, advanceRefining, refiningCosts } from '../../../src/engine/refiningEngine'
import { displayCurio, curioSlots, activeCurioResonances, reconcileCurios, CODEX_MILESTONES, curioModifiers } from '../../../src/engine/curioEngine'
import { CURIO_RESONANCES, CURIOS } from '../../../src/data/curios'
import { CONSTELLATIONS } from '../../../src/data/constellations'
import { STAR_CORE_REALMS, STAR_CORES } from '../../../src/data/starCores'
import { TALENT_MAP } from '../../../src/data/talents'
import { constellationSlots, lightConstellation, setConstellationActive, grantStarCore, socketStarCore, constellationCombat } from '../../../src/engine/constellationEngine'
import { readResonanceView, resonancePatch } from '../../../src/engine/resonanceEngine'
import { readLifetime, projectLifetime } from '../../../src/engine/natalCraft/lifetime/core'
import { enhanceMultiplierFor } from '../../../src/engine/natalCraft/growth/training'
import { computeDerivedStats } from '../../../src/engine/modifierEngine'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { createArena, stepArena, inkResult, ARENA_HZ, ARENA_LIMIT } from '../../../src/engine/towerInk'
import { GRAND_DOMAINS, grandIdleStonesPerMin, grandIdleEssencePerMin } from '../../../src/data/grandTower'
import { REALMS } from '../../../src/data/realms'
import { MORTAL_MASTERS } from '../../../src/data/arena'
import { MERIDIAN_NODES } from '../../../src/data/meridians'
import type { GameState } from '../../../src/types/game'
import type { BattleAction } from '../../../src/engine/swordDeck/types'

import { IMMORTAL_RANKS, rankGateWave } from '../../../src/data/heartDemon'
import { IMMORTAL_REALM_INDEX } from '../../../src/data/realms'
import { DISCLOSURE_NODE_MAP } from '../../../src/data/fiveDomainsContract'

function check(v:unknown,msg='audit assertion'): asserts v { if (!v) throw Error(msg) }
function equal(a:unknown,b:unknown) { if (JSON.stringify(a)!==JSON.stringify(b)) throw Error('different: '+JSON.stringify([a,b])) }
const n = 10_000, seed = 0x14f047, epoch = 1_738_368_000_000
const round = (x: number) => Number(x.toPrecision(8))
const sum = (a: number[]) => a.reduce((x,y) => x + y, 0)
function stats(a: number[]) {
  const ord = [...a].sort((x,y)=>x-y), mean=sum(a)/a.length
  const q = (p:number)=>ord[Math.ceil(a.length*p)-1]
  return {n:a.length,min:ord[0],p01:q(.01),p10:q(.1),p25:q(.25),p50:q(.5),p75:q(.75),p90:q(.9),p99:q(.99),max:ord.at(-1),mean:round(mean),variance:round(sum(a.map(x=>(x-mean)**2))/a.length),worstCost1pctMean:round(sum(ord.slice(-Math.ceil(.01*a.length)))/Math.ceil(.01*a.length))}
}
const patch = (s: GameState, p: Partial<GameState> | null, label='action'): GameState => {
  check(p,label+' rejected'); return {...s,...p}
}
const wood='relic_wooden_sword', silk='relic_silk_sword', cs='relic_cloud_sword'
function fixture(domain: number, slot: number, ids: string[]=[wood], seats: string[]=[ids[0]], level?: number): GameState {
  const g=GRAND_DOMAINS[domain-1], wave=50*(domain-1)+slot-1, r=g.realmIndex
  const s = {...createGrandInitialState(epoch),bestTowerWave:wave,towerPeakWave:wave,realmIndex:r,domainSegment:g.domainSegment,realmSubStage:1 as const,minorSubStage:1 as const,unlockedSystems:[...REALMS[r].unlocksSystems],unlockedMeridians:MERIDIAN_NODES.map(m=>m.id),ownedRelics:ids,equippedRelics:seats,equippedBySlot:{weapon:seats[0],armor:seats[1]??null,artifact:seats[2]??null,ornament:seats[3]??null,natal:null}} as GameState
  const b=readLifetime(s), main=b.items.find(o=>o.id===b.slots.weapon)!
  main.enhance=level??(domain>1?GRAND_DOMAINS[domain-2].endLevel:0)
  main.stars=Math.min(g.stars, Math.max(1, 1+Math.floor(main.enhance/20)))
  return {...s,...projectLifetime(s,b)}
}
const activity = () => {
  const puzzles=PUZZLES.map(p=>{
    let b=createTrial(p.id)
    for(const token of p.solution){
      const a:BattleAction=token==='end'||token==='switch'?{type:token}:{type:'play',uid:b.hand.find(c=>c.id===token)!.uid}
      check(legalActions(b).some(x=>JSON.stringify(x)===JSON.stringify(a)))
      b=stepBattle(b,a)
    }
    const idle=stepBattle(stepBattle(createTrial(p.id),{type:'end'}),{type:'end'})
    equal(b.result,'won'); equal(idle.result,'lost')
    return [p.id,p.solution.length,b.result,idle.result]
  })
  const examRows=[1,4,7].map(rank=>{const c=counter();const b=fight(createBattle(exam('flying_sword',rank,seed+rank)), 'read',c)
    return {rank,seed:seed+rank,result:b.result,turns:c.turns}})
  const tomb=[6,15].map(depth=>{const rows=Array.from({length:depth},counter),r=pilgrimage('flying_sword',seed+depth,depth as 6|15,'read',rows)
    return {depth,seed:seed+depth,outcome:r.phase,fights:sum(rows.map(x=>x.fights)),turns:sum(rows.map(x=>x.turns))}})
  return {puzzles,examRows,tomb} // fixed witnesses only, not statistical forecasts.
}
const ttl=(s:GameState)=>s.bestTowerWave+1
function bout(s:GameState){
  const full=computeDerivedStats(s), setup=makeHordeSetup(s,{form:'sword',stance:'A',auto:true,ecology:true},ttl(s))
  const a=createArena(setup)
  stepArena(a,5*ARENA_HZ)
  const hit5=a.log.reduce((n,h)=>n+(h.target>0&&h.kind!=='爆蛊反噬'?h.actual:0),0)
  stepArena(a,ARENA_LIMIT); const z=inkResult(a)
  return {panelSword:round(full.swordDamage),targetDps:round(setup.budget!.targetDps),panelSpeed:round(full.swordAttackSpeed),hit5:round(hit5),terminal:z.reason,ticks:z.ticks,ownHp:round(z.hp),enemyHp:round(z.enemyHp),stage:ttl(s)}
}
function vs(label:string,a:GameState,b:GameState){
  equal(ttl(a),ttl(b)); const x=bout(a),y=bout(b)
  const delta=(v:number,w:number)=>v===0?null:round(w/v-1)
  return {label,a:x,b:y,panelDelta:delta(x.panelSword,y.panelSword),dpsDelta:delta(x.targetDps,y.targetDps),first5Delta:delta(x.hit5,y.hit5)}
}
function simulations() {
  const s=fixture(8,16); s.spirit=1e8;s.spiritStones=1e8
  const count = (code:number, draw:(random:()=>number)=>boolean) => {
    const random=seededRandom(seed+code), sample:number[]=[]
    for(let i=0;i<n;i++) {let wait=1; while(!draw(random)){if(++wait>20000)throw Error('simulation censored')}sample.push(wait)}
    return stats(sample)
  }
  const trials=([false,true] as const).map((cleared,i)=>{
    const t={...s,clearedKarmaRealms:cleared?['thunder_pool' as const]:[]}
    // Use the paid-start engine for EVERY roll. The budget below is conditional on completing a rite.
    const waits=count(100+i,r=>{const p=startRefining(t,wood,'silver','stones',r); check(p?.refiningTrial); return p.refiningTrial.affixId==='set_wildcard'})
    return {thunderPool:cleared,attempts:waits,pity:'none',stonesP50:waits.p50*refiningCosts(s,REFINING_TIERS[0]).stones,stonesP99:waits.p99*refiningCosts(s,REFINING_TIERS[0]).stones}
  })
  const grades=([false,true] as const).flatMap((boosted,i)=>([false,true] as const).map((locked,j)=>{
    const waits=count(200+i*3+j,r=>rollRelicAffixes(r,boosted,1,locked?{index:0,affix:{id:'keen',grade:2}}:undefined).some(x=>x.id==='hunter'&&x.grade===2))
    return {boosted,locked,attempts:waits,pity:'none'}
  }))
  // On the immortal route the actual engine keeps the higher sum of two rolls, NOT a selected affix.
  const rank=IMMORTAL_RANKS.length
  const imm=patch(s,{realmIndex:IMMORTAL_REALM_INDEX,immortalRank:rank,abyssBestWave:rankGateWave(rank),reforgeStones:1000,spirit:1e12,spiritStones:1e12})
  const imq=immortalReforgeQuote(imm,epoch);check(imq)
  const immWaits=count(220,r=>{
    const result=startRelicReforge(imm,wood,'immortal',r,epoch)
    check(result?.pendingRelicRoll);return result.pendingRelicRoll.affixes.some(a=>a.id==='hunter'&&a.grade===2)
  })
  let daily=imm
  for(let i=0;i<3;i++){
    const paid=patch(daily,startRelicReforge(daily,wood,'immortal',seededRandom(seed+i),epoch))
    daily=patch(paid,chooseRelicReforge(paid,false))
  }
  equal(immortalReforgeQuote(daily,epoch)?.left,0)
  equal(startRelicReforge(daily,wood,'immortal',seededRandom(seed),epoch),null)
  const nextDay=immortalReforgeQuote(daily,epoch+86_400_000);check(nextDay);equal(nextDay.left,3)
  const immortal={attempts:immWaits,stonePerAttempt:imq.stones,itemPerAttempt:1,attemptsPerDay:3,daysP50:Math.ceil(immWaits.p50/3),daysP99:Math.ceil(immWaits.p99/3),pity:'none'}
  const payment=REFINING_TIERS.map(t=>({tier:t.id,realm:t.realmIndex,...refiningCosts(s,t),nineHits:t.lightning.length,strength:t.strength}))
  const guardRuns=REFINING_TIERS.flatMap(t=>([false,true] as const).map(guard=>{
    let st={...s,realmIndex:Math.max(s.realmIndex,t.realmIndex)}
    st=patch(st,startRefining(st,wood,t.id,'stones',seededRandom(seed+2)))
    let result=null,guarded=0,seconds=0
    for(let i=0;i<9&&!result;i++){
      const wait=st.refiningTrial!.strikeTimeLeft-.1;
      st=patch(st,advanceRefining(st,wait).nextState)
      if(guard){st=patch(st,guardRefining(st,'spirit'));guarded++}
      const advance=st.refiningTrial!.strikeTimeLeft
      const h=advanceRefining(st,advance);st=patch(st,h.nextState);result=h.result;seconds+=wait+advance
    }
    check(result)
    return {tier:t.id,guarded,seconds:round(seconds),stoneDebit:s.spiritStones-st.spiritStones,spiritDebit:s.spirit-st.spirit,earned:result.inscription?.id??null}
  }))
  const costs=[2,4,6,8,10,12].map(d=>{const f=fixture(d,16);const stage=ttl(f)-1
    return {domain:d,at:stage,stoneRateMinute:round(grandIdleStonesPerMin(stage)),essenceRateHour:round(60*grandIdleEssencePerMin(f,stage)),reforgeRare:reforgeCost(wood,f),reforgeEpic:reforgeCost(cs,f),silverStoneMinutes: d>=8?round(refiningCosts(f,REFINING_TIERS[0]).stones/grandIdleStonesPerMin(stage)):null}
  })
  const price=reforgeCost(wood,s)
  const wash=patch({...s,reforgeStones:6},startRelicReforge({...s,reforgeStones:6},wood,true,seededRandom(seed)))
  const kept=patch(wash,chooseRelicReforge(wash,false))
  const canceled={debit:{stones:s.spiritStones-kept.spiritStones,spirit:s.spirit-kept.spirit,item:6-kept.reforgeStones},rerollPending:!!kept.pendingRelicRoll}
  equal(canceled.debit.stones,price.stones);equal(canceled.debit.item,1)
  return {inscriptions:INSCRIPTIONS.length,affixTypes:Object.keys(REFORGE_AFFIXES).length,inscriptionTries:trials,reforgeTries:grades,immortal,payment,guardRuns,stagePrices:costs,declinedWash:canceled}
}
function equipment() {
  const stage=fixture(10,15)
  const pairs:ReturnType<typeof vs>[]=[]
  const decks=[['none',{}],['fivePuzzles',{puzzlesCleared:PUZZLES.map(p=>p.id)}],['shallow6',{shallowBestStage:6}],['sevenExams',{examinersCleared:[1,2,3,4,5,6,7]}],['deepFirst',{deepClearedCount:1}],['deepSecond',{deepClearedCount:2}]] as const
  const intent=decks.map(([id,extra])=>({id,...swordDeckPermanentBonuses({...stage,swordTrials:{...stage.swordTrials,...structuredClone(extra)} as GameState['swordTrials']})}))
  equal(Object.values(intent.at(-2)!).slice(1),Object.values(intent.at(-1)!).slice(1))
  for(const d of [4,10]){
    const f=fixture(d,15), b=patch(f,{swordTrials:{...f.swordTrials,puzzlesCleared:[1,2,3,4,5]}})
    pairs.push(vs('识剑五试 D'+d,f,b))
    if(d===10){
      pairs.push(vs('浅潭六关 单独',f,patch(f,{swordTrials:{...f.swordTrials,shallowBestStage:6}})))
      const full=patch(b,{swordTrials:{...b.swordTrials,shallowBestStage:6,examinersCleared:[1,2,3,4,5,6,7],deepClearedCount:1}})
      pairs.push(vs('剑匣全部首通',f,full))
      const legacy= createGrandInitialState(epoch+1,full)
      equal(swordDeckPermanentBonuses(legacy),swordDeckPermanentBonuses(full))
      const next=patch(full,{swordTrials:{...full.swordTrials,deepClearedCount:2}})
      equal(bout(full),bout(next))
    }
  }
  const fam=GEAR_SETS.find(q=>q.id==='qingming')!
  const pieces=fam.pieces.map(([id])=>'relic_'+id)
  const setState=(n:number)=>({...fixture(10,15,pieces,pieces.slice(0,n)),daoTiers:{gear_soul:6 as const}})
  const three=setState(3),four=setState(4)
  function inscribe(s:GameState,id:string){
    const book=readLifetime(s);book.items.find(o=>o.id===book.slots.weapon)!.inscription={tierId:'silver',id}
    return {...s,...projectLifetime(s,book)}
  }
  const threeW=inscribe(three,'set_wildcard')
  const setStages=[setState(1),setState(2),three,threeW,four].map(s=>({pieces:activeGearSets(s).map(x=>[x.id,x.count,x.two,x.four]),dragon:gearCombat(s).swordDragon}))
  equal(setStages[2].dragon,false);equal(setStages[3].dragon,true)
  pairs.push(vs('三件青冥 原位刻万象',three,threeW),vs('三件青冥 增加第四件',three,four))
  const f=patch(stage,{daoTiers:{gear_soul:6},swordGrimoire:['lake','echo','heart'],tamedSwordSpirits:['lone']})
  const bound=bindSwordSpirit(f,wood,'lone');check(bound)
  const fg=patch(f,{boundSwordSpirits:bound})
  let sg=fg
  const scrollLayers=[swordCombat(f).layer,swordCombat(fg).layer]
  for(const k of Object.keys(SWORD_GRIMOIRE) as (keyof typeof SWORD_GRIMOIRE)[]){
    const r=toggleGrimoire(sg,k);check(r);sg=patch(sg,{equippedGrimoire:r});scrollLayers.push(swordCombat(sg).layer)
  }
  pairs.push(vs('T6 单兵孤鸿携三谱',f,sg))
  const breakStart=patch(four,{tamedSwordSpirits:['breaker']});const bind=bindSwordSpirit(breakStart,cs,'breaker');check(bind)
  const breakEnd=patch(breakStart,{boundSwordSpirits:bind,swordBreakerStance:true})
  check(swordCombat(breakEnd).breaker); pairs.push(vs('四件青冥折锋开关',patch(breakEnd,{swordBreakerStance:false}),breakEnd))
  const m=patch(stage,{daoTiers:{market_tycoon:2},defeatedMasters:[MORTAL_MASTERS[0].id]})
  const find=patch(m,reconcileCurios(m))
  const display=patch(find,displayCurio(find,'sword_rubbing',true))
  const display2=patch(display,displayCurio(display,'hero_tassel',true))
  check(activeCurioResonances(display2).some(x=>x.id==='sword_tomb'))
  pairs.push(vs('剑冢遗韵双珍 上架',find,display2))
  const e=patch(stage,{daoTiers:{talent_sovereign:1},talentPoints:16,talentPointsEarned:16})
  // A six-rank sword investment is held identical; no comparison to a character without the investment.
  const line=Object.values(TALENT_MAP).filter(t=>t.branch==='sword'&&t.minRealm<=e.realmIndex).slice(0,6)
  const st=patch(e,{ownedStarCores:grantStarCore(e,'constellation_core'),unlockedTalents:line.map(t=>t.id),talentRanks:Object.fromEntries(line.map(t=>[t.id,1]))})
  const lit=patch(st,lightConstellation(st,'pojun'))
  const active=patch(lit,setConstellationActive(lit,'pojun',true))
  const fast=patch(active,socketStarCore(active,0,'constellation_core'))
  const when=[lit,active,fast].map(s=>constellationCombat(s,0,0).swordRainInterval)
  equal(when[0],0);check(when[1]>when[2])
  pairs.push(vs('破军只点亮 对 已装配',lit,active),vs('破军 加装加速核',active,fast))
  const makeDonor=(lv:number,mainEnh=0)=>{
    const z=fixture(1,16,[wood,silk],[wood],lv)
    const book=readLifetime(z)
    book.items.find(o=>o.species===silk)!.enhance=mainEnh
    const src=patch(z,projectLifetime(z,book))
    const next=patch(src,resonancePatch(src,silk))
    return {src,next}
  }
  const donor=makeDonor(20), noDonor=makeDonor(0), self=makeDonor(20,19)
  equal(readResonanceView(donor.next).effective,18);equal(readResonanceView(self.next).extraEdge,0)
  const back=patch(donor.next,resonancePatch(donor.next,wood))
  equal(readResonanceView(back).level,20)
  pairs.push(vs('同纸鸢剑 借木剑20级',noDonor.next,donor.next),vs('换剑前后 20级木→0级借18纸鸢',donor.src,donor.next))
  const cash=(s:GameState)=>[s.spiritStones,s.relicEssence,s.reforgeStones,s.spirit]
  equal(cash(donor.src),cash(back))
  const body=(s:GameState)=>readLifetime(s).items.map(o=>[o.id,o.species,o.enhance??0,o.stars,o.refine])
  equal(body(donor.src),body(back))
  let forge=patch(stage,{relicLifetime:undefined,daoTiers:{gear_soul:6},natalWeaponId:wood,relicEssence:100000,spiritStones:100000,relicSpiritExp:{[wood]:900}})
  const forgeCosts=[]
  for(let k=0;k<3;k++){
    const next=natalUpgradeCost(forge,wood);check(next)
    const before=forge;forge=patch(forge,upgradeNatalWeapon(forge,wood),'forge '+k)
    forgeCosts.push({tier:next.nextTier,gateSpiritExp:next.spiritExp,actuallySpentSpiritExp:before.relicSpiritExp[wood]-forge.relicSpiritExp[wood],stoneDebit:before.spiritStones-forge.spiritStones,essenceDebit:before.relicEssence-forge.relicEssence})
  }
  const lockState=patch(forge,{relicAffixes:{[wood]:[{id:'keen',grade:2},{id:'hunter',grade:1}]},relicLockedAffix:{[wood]:0}})
  const curioDiscovery=Array.from({length:3},(_,i)=>{const t=[10,20,40][i]
    return {wave:t,found:reconcileCurios(patch(m,{bestTowerWave:t,towerPeakWave:t,defeatedMasters:[]})).ownedCurios}})
  const gates=Object.fromEntries((['gear_form_compare','sword_deck_practice','gear_affix_reforge','gear_thunder_inscribe'] as const).map(k=>[k,DISCLOSURE_NODE_MAP[k].unlockConditionLabel]))
  return {gates,intent,gearFamilies:GEAR_SETS.length,setStages,scrollLayers:scrollLayers.map(round),forgeCosts,
    lockedPrice:reforgeCost(wood,lockState),freePrice:reforgeCost(wood,{...lockState,relicLockedAffix:{}}),
    codex:{curios:CURIOS.length,resonances:CURIO_RESONANCES.length,first:CODEX_MILESTONES[0],last:CODEX_MILESTONES.at(-1),discovery:curioDiscovery,rackSlots:[[],[20],[20,40],[20,40,60],[20,40,60,80]].map(ms=>curioSlots({...m,claimedCodexMilestones:ms})),selected:display2.equippedCurios,mods:curioModifiers(display2).map(x=>[x.stat,x.bucket,x.value])},
    sky:{constellations:CONSTELLATIONS.length,cores:STAR_CORES.length,socketRealms:STAR_CORE_REALMS,slots:constellationSlots(st),intervals:when.map(round),lightPointCost:st.talentPoints-lit.talentPoints},
    resonance:{price:cash(donor.src).map((x,i)=>x-cash(back)[i]),bodiesBefore:body(donor.src),bodiesAfter:body(back),loan:readResonanceView(donor.next),self:readResonanceView(self.next),back:readResonanceView(back),level18Multiplier:enhanceMultiplierFor(18),level20Multiplier:enhanceMultiplierFor(20)},pairs}
}
const act=activity(), eq=equipment(), rng=simulations()
console.log(JSON.stringify({seed,n,epoch,method:'最近秩分位；方差除 N；最黑 1% 为最高成本的 100 人；各概率场景独立、流内连续，不截断。',activity:act,equipment:eq,random:rng},null,2))
