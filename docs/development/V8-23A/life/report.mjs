// Independent reader: replay-produced states + receipts, never a time-to-realm look-up.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
export const seeds=[2,11,17,39,61,105,217], holdouts=[811,1201];
export const modes=['active','keep','explore','tower','passive'];
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
function proofs(s){
  assert.equal(s.realmIndex,10,'journey.ascension.realm');
  assert(s.caveGrid.flat().some(v=>v.buildingId==='pocket_core' && s.pocketCores.some(p=>p.id===v.pocketCoreId&&p.generation>=2)),'journey.ascension.installedGeneration');
  assert(new Set(s.equippedLaws.filter(l=>s.learnedLaws.includes(l)&&s.daoEvidence.verifiedLaws?.includes(l))).size>=2,'journey.ascension.verifiedEquipped');
}
function statistic(values){
  const a=values.toSorted((x,y)=>x-y), q=n=>a[Math.ceil(n*a.length)-1]??null;
  return {n:a.length,min:a[0]??null,p50:q(.5),p95:q(.95),max:q(1)};
}
async function row(dir,role){
  const r=await read(join(dir,'journey-'+role+'.json')), trace=await read(join(dir,'journey-'+role+'-trace.json'));
  assert.equal(r.traceHash,hash(JSON.stringify(trace)),'journey.trace.digest');
  const x=r.end, before=r.hundredBattles.filter(b=>!b.won), bouts=trace.filter(e=>e.action==='bout'), away=trace.filter(e=>e.action==='away-return');
  const firstHundred=trace.find(e=>(e.action==='bout' && e.floor===100&&e.win)||(e.action==='away-return'&&e.towerBefore<100&&e.towerAfter>=100));
  const presented=r.frames.find(f=>f.label==='first-comparable');
  return {seed:r.seed,role,policy:r.policy,returnHours:r.visitHours,time:x.time,realm:x.realm,stage:x.ss,best:x.best,gaps:x.gaps,ascended:x.realm===11,
    floor100:{losses:before.length,foregroundWins:r.hundredBattles.filter(b=>b.won).length,firstArrival:firstHundred?[firstHundred.t,firstHundred.action]:null},
    opening:{firstCompare:presented?.t??null,firstItem:r.frames.find(f=>f.label==='first-drop')?.t??null,firstWinItemIds:bouts.filter(b=>b.win&&b.floor<=19).flatMap(b=>b.newIds??[])},
    realInvestment:r.investment??0,shops:r.counters['browse-market']??0,shopSpirit:r.shopSpirit,shopBought:r.counters['buy-wonder']??0,earnedBlueprint:r.counters['check-blueprint-earned']??0,hostAway:r.waitSeconds,ritualTimer:r.stageTimerSeconds,
    longestBetweenProgress:r.longestNoProgress,actionsAtEnd:r.frames.at(-1)?.hostActions??null,awayVisits:away.length,
    scheduledWaitWithoutConfirmedActionSeconds:null,trace:r.traceHash};
}
async function branchChecks(dir,role,negative=false){
  const before=await read(join(dir,'journey-'+role+'-fork.json')), upper=await read(join(dir,'journey-'+role+'-upper.json')), y=await read(join(dir,'endings.json'));
  assert.equal(hash(before.bytes),before.sha);assert.equal(hash(upper.bytes),upper.sha);const s=JSON.parse(before.bytes);
  if(negative){s.equippedLaws=[];proofs(s);throw Error('disabled negative escaped');}
  proofs(s);assert.equal(y.reincarnate.from,before.sha);assert.equal(y.return.from,upper.sha);
  for(const [key,bs,as] of [['reincarnate',[10,0,0],[0,1,0]],['return',[11,0,1],[0,1,1]]]){
    const after=await read(join(dir,'branch-'+key+'-save.json'));
    assert.deepEqual(y[key].before,bs);assert.deepEqual(y[key].after,as);assert.deepEqual([after.realmIndex,after.reincarnationCount,after.ascensionCount],as);
    assert.equal(hash(JSON.stringify(after)),y[key].to,'journey.branch.freeze');
  }
  return Object.keys(y).length;
}
export async function summarize(out,{smoke=false,negative=false}={}){
  const rr=[], ctl=[], variants=[], roles=[], decisions=[], market=[];
  const core=smoke?[2]:[...seeds,...holdouts], hours=smoke?[12]:[2,12];
  let checkedBranches=0;
  for(const h of hours)for(const seed of core){
    const dir=join(out,'current','active-'+seed+'-'+h), r=await row(dir,'active');
    assert(r.ascended,'journey.active.ascension.seed.'+seed+'.'+h);
    assert.equal(r.shops,0,'journey.active.market-grind');assert.equal(r.earnedBlueprint,1,'journey.active.blueprint');
    checkedBranches+=await branchChecks(dir,'active',negative);rr.push(r);
  }
  for(const h of hours)for(const role of (smoke?['keep','passive']:modes.slice(1))){
    const dir=join(out,'current',role+'-17-'+h),r=await row(dir,role),d=await read(join(dir,'journey-'+role+'.json'));
    if(role==='passive'){assert.equal(r.best,0);assert.equal(r.realm,0);assert.equal(d.counters.claim??0,0);assert(d.frames.every(f=>f.hostActions===0));}
    else if(role==='tower'){assert.equal(r.best,100);assert(!r.ascended);assert(r.gaps.some(([id])=>id==='pocket')&&r.gaps.some(([id])=>id==='laws'));}
    else {assert(r.ascended);checkedBranches+=await branchChecks(dir,role);}
    if(role==='keep'){const ev=await read(join(dir,'journey-keep-trace.json'));const choice=ev.find(e=>e.action==='gear-decision');
      assert.equal(choice.decision,'kept');assert.equal(choice.equipped,'relic_wooden_sword');
      assert.equal(d.counters.equip??0,0);assert.equal(d.counters['opt-in-natal']??0,0);assert.equal(d.investment,0);}
    roles.push(r);
  }
  if(!smoke){
    for(const policy of ['existing','sparse','material'])for(const seed of seeds){
      const r=await row(join(out,'cohorts',policy+'-'+seed),'active');ctl.push(r);
      assert.equal(r.floor100.losses>0,policy!=='existing','journey.hundred.paired.'+policy+'.'+seed);
    }
    for(const seed of seeds){
      const h=await read(join(out,'hundred',seed+'.json'));assert(!h.initial.won && h.recovery?.won,'journey.hundred.recovery.'+seed);
      assert(h.trials.every(t=>t.source===h.source&&t.enemyDigest===h.initial.enemyDigest&&t.stonesSpent===0&&t.essenceSpent===0),'journey.hundred.sameEnemy');
      decisions.push({seed,attempts:h.trials.length-1,wins:h.trials.filter(t=>t.won).length,recovery:h.recovery.id,
        failedFrames:h.initial.ticks,winFrames:h.recovery.ticks,enemy:h.initial.enemyDigest,source:h.source});
    }
    for(const p of ['existing','sparse','material','recommended']){const r=await row(join(out,'isolated',p),'active');market.push(r);}
    const blocked=ctl.find(x=>x.seed===2&&x.policy==='sparse');
    assert(!blocked.ascended&&blocked.shops===312&&blocked.gaps.some(([id])=>id==='pocket'),'journey.seed2.stalled');
    const rescueDir=join(out,'rescued'),r=await row(rescueDir,'rescued');
    const stalled=await read(join(out,'cohorts','sparse-2','journey-active-save.json'));
    const restored=await read(join(rescueDir,'journey-rescued.json'));assert.equal(restored.source,hash(JSON.stringify(stalled)),'journey.rescue.original-archive');
    assert(r.ascended && r.shops===0);checkedBranches+=await branchChecks(rescueDir,'rescued');variants.push(r);
  }
  const activeStats=hours.map(h=>{const group=rr.filter(r=>r.returnHours===h);return {h,n:group.length,failed:group.filter(r=>!r.ascended).length,
    toAscension:statistic(group.filter(r=>r.ascended).map(r=>r.time)),hostAway:statistic(group.map(r=>r.hostAway)),
    longestBetweenProgress:statistic(group.map(r=>r.longestBetweenProgress)),ritualTimer:statistic(group.map(r=>r.ritualTimer))};});
  return {format:1,smoke,comparisonSeeds:smoke?null:seeds,holdouts:smoke?[]:holdouts,activeStats,checkedBranches,originalAndLab:ctl,recommended:rr,otherRoles:roles,sameEnemy:decisions,independentMarket:market,rescued:variants,
    timeUnit:'simulated seconds; p95 nearest rank; scheduled return intervals are a host policy, never evidence of a forced empty game'};
}
