// Deterministic paired panel. Independent boxes, conditional five-win policy trajectories and
// real clocked 120-Hz fights have separate denominators. Never invent a timestamp for a censored run.
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {lab,h,root,patternOf} from './economy-lab.mjs';
const p=JSON.parse(readFileSync(new URL('fixtures/economy-partitions.json',import.meta.url)));
const out=mkdtempSync(join(tmpdir(),'wendao-economy-sim-'));
const e=await lab('existing',out);
const s0=e.createInitialState(e.fixtureTime,e.seededRandom(17));
const gold=e.parseSave(e.browserInputs().gold,e.fixtureTime);assert(gold);
const saturate={...gold,...e.collectRelics(gold,e.RELICS.filter(r=>!r.upperRealm).map(r=>r.id))};
saturate.relicStars=Object.fromEntries(saturate.ownedRelics.map(id=>[id,5]));
const low={...s0,realmIndex:4,unlockedSystems:[...e.REALMS[4].unlocksSystems],bestTowerWave:10};
const profiles={low,golden:gold,saturated:saturate};
const official=JSON.parse(execFileSync(process.execPath,['docs/development/V8-21B/reward-audit.mjs'],{cwd:root}));
const den=official.boxCount;assert.equal(den,12000);assert.equal(official.samples.newWearableBoxes,4464);
const mix=x=>{x=Math.imul(x^x>>>16,0x21f0aaad);x=Math.imul(x^x>>>15,0x735a2d97);return(x^x>>>15)>>>0};
const modes=['existing','direct','encounter'];
const n3=x=>Math.round(x*1000)/1000;
const dist=(vals)=>{const sorted=vals.filter(Number.isFinite).sort((a,b)=>a-b),n=sorted.length;
 return {observed:n,censored:vals.length-n,p50:n?n3(sorted[Math.ceil(n*.5)-1]):null,p95:n?n3(sorted[Math.ceil(n*.95)-1]):null,
   worstObserved:n?n3(sorted[n-1]):null};};
function panel(state){
  let wearable=0,fresh=0,equipmentOptions=0,duplicates=0;const views=new Map();
  for(let i=0;i<p.pairedScreen.count;i++){
    const rng=e.seededRandom(mix(p.pairedScreen.start+i)), head=e.queueCuratedPick(state,'sword',rng).pendingCuratedPick;
    let w=false,f=false;
    for(const id of head.optionIds){
      if(!views.has(id))views.set(id,e.previewCuratedOption({...state,pendingCuratedPick:head},id));
      const v=views.get(id);
      if(v.kind==='relic'){equipmentOptions++;const equip=v.availabilityIfClaimed.equip.native.canEquip;w||=equip;f||=equip && v.equipmentGrant.isNew;
        duplicates+=Number(!v.equipmentGrant.isNew);}
    }wearable+=Number(w);fresh+=Number(f);
  }
  return {boxes:p.pairedScreen.count,options:p.pairedScreen.count*3,wearableBoxes:wearable,newWearableBoxes:fresh,
    duplicateRelicOptions:duplicates,allRelicOptions:equipmentOptions};
}
// Deterministic disclosed choice rule, not a claim about human behavior or that the chooser is optimal.
function choose(s){
  const head=s.pendingCuratedPick?.optionIds;if(!head)return null;
  const opts=head.map(id=>e.previewCuratedOption(s,id));
  const score=v=> v.newAndWearable?3 : v.equipmentGrant && v.availabilityIfClaimed?.equip?.native.canEquip && v.equipmentGrant.fromStar<5?2 :
    (v.stockBefore||v.equipmentGrant && !v.equipmentGrant.isNew)?0:1;
  return opts.reduce((a,b)=>score(a)>=score(b)?a:b).optionId;
}
function one(base,policy,revision,seed){
  let s=base,newAt=null,shapeAt=null,draws=0,decisions=0,dup=0,gear=0,fixed=0,extraUnits=0;
  const channels={};
  let baseEquipment=s;const baseStats=e.computeDerivedStats(s);let maxAtk=baseStats.swordDamage;
  for(const [idx,id] of p.conditionalVictories.entries()){
    const k=mix(seed+Math.imul(idx,0x9e3779b9));
    const step=e.settleBattleReward(s,{masterId:id},policy,k,revision);
    channels[step.extra]=(channels[step.extra]??0)+1;draws+=step.draws.length;
    const prior=s;s={...s,...step.patch}; if(e.ARENA_MASTER_MAP[id].reward.prize)fixed++;
    let grant=step.grant,chosen=null; if(s.pendingCuratedPick){
      chosen=choose(s);decisions++;const card=e.previewCuratedOption(s,chosen);
      grant=card.equipmentGrant??grant;s={...s,...e.resolveCuratedPick(s,chosen,e.seededRandom(k))};
    }
    extraUnits+=step.extra!=='no-extra'?1:0;
    if(grant){gear++;if(!grant.isNew)dup++;}
    for(const item of s.ownedRelics.filter(i=>!prior.ownedRelics.includes(i))){
      const equip=e.equipRelicSlot(s,e.RELIC_MAP[item].slot,item);if(!equip)continue;
      newAt??=idx+1; const worn={...s,...equip};
      // Test the actual loadout, including meaningful mechanical changes; rarity/stat gain alone never qualifies.
      if(shapeAt===null){
        const before=e.makeHordeSetup(s,{form:'sword',stance:'A',auto:true},40);
        const after=e.makeHordeSetup(worn,{form:'sword',stance:'A',auto:true},40);
        if(patternOf(before)!==patternOf(after))shapeAt=idx+1;
      }
      maxAtk=Math.max(maxAtk,e.computeDerivedStats(worn).swordDamage);
    }
    baseEquipment=s;
  }
  const current=e.computeDerivedStats(baseEquipment);
  assert.equal(s.gacha.totalDraws,base.gacha.totalDraws); assert.equal(s.gacha.pityEpic,base.gacha.pityEpic);
  assert.equal(s.gacha.pityMythic,base.gacha.pityMythic);
  assert.deepEqual(s.equippedBySlot,base.equippedBySlot);
  return {seed,newAt,shapeAt,decisions,dup,gear,draws,fixed,extraUnits,channels,
    wallet:s.spiritStones-base.spiritStones,tokens:s.immortalSeekTokens-base.immortalSeekTokens,
    essence:s.relicEssence-base.relicEssence,newOwned:s.ownedRelics.length-base.ownedRelics.length,
    actualAttackRatio:n3(current.swordDamage/baseStats.swordDamage),availableAttackRatio:n3(maxAtk/baseStats.swordDamage)};
}
const boxes=Object.fromEntries(Object.entries({newGame:s0,...profiles}).map(([name,s])=>[name,panel(s)]));
const raw=[],comparisons=[];
for(const phase of ['tuning','frozenEvaluation']){
 const batch=p[phase],revs=batch.revisions??[batch.revision];
 for(const [profile,base] of Object.entries(profiles))for(const rev of revs)for(const mode of modes){
   if(mode==='existing'&&rev==='refit')continue;
   const rows=Array.from({length:batch.count},(_,i)=>one(base,mode,rev,mix(batch.start+i)));
   raw.push(...rows.map((r,i)=>({...r,phase,profile,revision:rev,policy:mode,sampleIndex:i})));
   const channel={};for(const r of rows)for(const[k,v]of Object.entries(r.channels))channel[k]=(channel[k]??0)+v;
   const firstMissing=rows.find(r=>r.newAt===null),late=[...rows].sort((a,b)=>(b.newAt??6)-(a.newAt??6))[0];
   comparisons.push({phase,profile,policy:mode,revision:rev,samples:batch.count,victories:batch.count*5,channel,
     firstUsableNewAtVictory:dist(rows.map(r=>r.newAt)),firstMechanismAlternativeAtVictory:dist(rows.map(r=>r.shapeAt)),
     lateOrCensoredSeed:late.seed,firstNoNewSeed:firstMissing?.seed??null,
     appliedDecisions:dist(rows.map(r=>r.decisions)),newOwned:dist(rows.map(r=>r.newOwned)),
     duplicateSelectedEquipment:[rows.reduce((a,r)=>a+r.dup,0),rows.reduce((a,r)=>a+r.gear,0)],
     wallet:dist(rows.map(r=>r.wallet)),tokens:dist(rows.map(r=>r.tokens)),essence:dist(rows.map(r=>r.essence)),
     actualAttackRatioKeepingKit:dist(rows.map(r=>r.actualAttackRatio)),availableAttackRatioIfFitted:dist(rows.map(r=>r.availableAttackRatio))});
 }
}
// A frontier+sweep are never new arena box opportunities. This real source replay covers fifth double weapon,
// 25/39/45 threshold catch-up vs background, and an exact-pity directed 600s sweep.
const towerSource=JSON.parse(execFileSync(process.execPath,['docs/development/V8-21B/loot-audit.mjs'],{cwd:root}));
const away=p.isolatedWaitSeconds.map(t=>{
 const state={...low,imprintedSweepWave:10,sweepRelicPity:100};const seen=e.readOfflineLoot(state,e.calculateOfflineProgress(state,t,e.seededRandom(19)));
 return {seconds:t,sweep:seen.production.sweep,net:seen.receipt.amounts.filter(a=>a.delta!==0),new:seen.receipt.newRelicIds,curated:seen.receipt.curated.added};
});
const report={schema:1,baseline:'619534ce44add5ab9bba6cecfd4fa71db82fb5f4',partitions:p,
 original12000:official,boxes,comparisons,away,towerSource,
 rawDigest:h(JSON.stringify(raw))};
writeFileSync(join(out,'extra-trajectories.jsonl'),raw.map(r=>JSON.stringify(r)).join('\n')+'\n');
writeFileSync(join(out,'economy-simulation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({out,conditionalHistories:raw.length,conditionalVictories:raw.length*5,rawDigest:report.rawDigest,boxes,summary:comparisons.filter(x=>x.profile==='golden')}));
