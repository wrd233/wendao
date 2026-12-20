import assert from 'node:assert/strict';
import {epoch,tick,brief,hash,planOf} from './battle-probe.mjs';

/** A zero-purse branch is funded only by real ticks. No fixture credits a target resource mid-run. */
export async function edges26(n,keepFixture){
 const {e,get,install,play,bytes,advance,apply}=n,seed=829,plan={form:'sword',stance:'A',auto:true};
 const setup=(cash,background)=>{
  const s=e.createInitialState(epoch,e.seededRandom(seed));Object.assign(s,{realmIndex:2,bestTowerWave:29,towerPeakWave:29,
    spiritStones:cash,unlockedSystems:[...e.REALMS[2].unlocksSystems]});
  s.towerAuto.enabled=background;s.towerAuto.currentWave=29;return s;
 };
 const branch=async(cash,background,pay)=>{
  const initial=setup(cash,background);install(initial,seed);
  const loss=play(30,plan,[]),coach=e.createBattleCoach26(get),r=await coach.inspect(loss,{preference:'assist',yieldTurn:tick});
  assert(r.ok);let elapsed=0;
  const starting=get().spiritStones,goal=r.primary,offer=r.source,currency=[];
  const before=hash(bytes()),protectedId=goal?.change.id??goal?.change.objectId??null;
  if(!cash&&background){
    assert.equal(goal?.claim,'conditional-investment');assert.equal(offer.action.kind,'allow-background');
    assert.equal(offer.gap.stones,12);assert.equal(get().spiritStones,starting);assert(r.isCurrent());
    while(get().spiritStones<offer.price.stones&&elapsed<7200){
      const was=get().spiritStones;advance(1);elapsed++;
      if(was!==get().spiritStones)currency.push({second:elapsed,before:was,after:get().spiritStones});
    }
    assert(elapsed<7200&&get().spiritStones>=12);assert(!r.isCurrent(),'battle26.obsolete-price');
  }else if(!cash)assert.notEqual(goal?.change.kind,'collect','battle26.never-send-to-same-unwon-door');
  const wallet=get().spiritStones;
  const paid=pay?apply({kind:'enhance',id:protectedId}):null;
  if(pay)assert.deepEqual(paid,{stones:12,essence:0});
  const fight=play(30,plan,[]);r.close();coach.close();
  return {initial,inputHash:hash(initial),loss:brief(loss),inspectedV21:before,goal,offer,starting,elapsed,currency,wallet,paid,retry:brief(fight)};
 };
 const missing=await branch(0,true,true),skip=await branch(0,true,false),funded=await branch(100,true,true),closed=await branch(0,false,false);
 assert.equal(missing.elapsed,skip.elapsed,'battle26.equal-seconds');assert.deepEqual(missing.currency,skip.currency);
 assert(!skip.retry.result.won&&missing.retry.result.won,'battle26.real-resource-then-turn');
 assert(funded.retry.result.won);
 const s=keepFixture;
 install(s.input,s.seed);const ep=play(s.floor,planOf(s.episode.setup),s.inputs),pre=hash(bytes());
 const contract=async keep=>{const c=e.createBattleCoach26(get);const r=await c.inspect(ep,{keepWeapon:keep,preference:'assist',yieldTurn:tick});
  assert(r.ok);const out={primary:r.primary,owned:r.diagnosis.owned};c.close();return out;};
 const swap=await contract(false),keep=await contract(true);assert.equal(swap.primary?.change.kind,'wear');assert.notEqual(keep.primary?.change.kind,'wear');
 assert.equal(hash(bytes()),pre,'battle26.preference-no-equip');
 const choice={floor:s.floor,seed:s.seed,input:s.input,opening:brief(ep),oldWeapon:get().equippedBySlot.weapon,swap,keep};
 // The historical 148+18 were all deaths. An explicit mature stress fixture separates
 // expiring alive against a legal late boss from an early death. No damage stats are set.
 const lateSeed=2819,lateFloor=145,late=e.createInitialState(epoch,e.seededRandom(lateSeed));
 Object.assign(late,{realmIndex:11,ascensionCount:1,immortalRank:5,bestTowerWave:lateFloor-1,towerPeakWave:lateFloor-1,
  immortalTalents:{immortal_vigor:20},unlockedSystems:[...e.REALMS[11].unlocksSystems]});
 install(late,lateSeed);const timed=play(lateFloor,plan,[]),diagnoser=e.createBattleCoach26(get);
 const assessment=await diagnoser.inspect(timed,{preference:'assist',yieldTurn:tick});
 assert(assessment.ok&&assessment.diagnosis.damage.timedOut&&!assessment.diagnosis.survival.fell,'battle26.timeout-is-not-survival');diagnoser.close();
 const timeout={initial:late,seed:lateSeed,floor:lateFloor,original:brief(timed),diagnosis:assessment.diagnosis};
 return {missing,skip,funded,closed,choice,timeout};
}
export function verifyEdges26(e,edge){
 for(const [k,case_] of Object.entries(edge)){
  if(k==='choice'||k==='timeout')continue;
  for(const r of [case_.loss,case_.retry])assert.deepEqual(e.runInkDuel(r.setup,r.result.tape),r.result,'battle26.edge.'+k);
 }
 const t=edge.timeout;
 assert.equal(t.original.result.reason,'timeout');assert(t.original.result.hp>0);
 assert.deepEqual(e.runInkDuel(t.original.setup,t.original.result.tape),t.original.result,'battle26.edge.timeout');
 assert.equal(t.diagnosis.survival.fell,false);assert.equal(t.diagnosis.damage.timedOut,true);
 assert.deepEqual(edge.missing.currency,edge.skip.currency);assert.equal(edge.missing.paid.stones,12);
 assert(!edge.skip.retry.result.won&&edge.missing.retry.result.won);
 assert.equal(edge.funded.goal.change.kind,'enhance');assert.equal(edge.missing.goal.change.kind,'collect');
 assert.notEqual(edge.closed.goal?.change.kind,'collect');assert.notEqual(edge.choice.keep.primary?.change.kind,'wear');
}
