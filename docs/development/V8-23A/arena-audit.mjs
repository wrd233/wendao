// Rebuilds the same seeded five-first-victory counterfactuals and authentic Store replays.
// No runtime policy switch exists. Inputs are synthetic, never a user's browser profile.
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,writeFileSync,existsSync,readFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const oldAt=process.argv.indexOf('--old-checkout');
const source=oldAt<0?root:resolve(process.argv[oldAt+1]);
const baseline=oldAt>=0;
if (baseline) assert.equal(execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  'ba7ad3c705db2a4af04114c78490096149667cf3','arena.baseline.sha');
else assert(existsSync(join(source,'src/engine/battleRewards/encounter23.ts')),'missing formal encounter source');
const out=mkdtempSync(join(tmpdir(),'v823-arena-evidence-'));
const negative=process.argv.includes('--negative');
const digest=x=>createHash('sha256').update(x).digest('hex');
const oldImports={
  'src/engine/saveEngine':'parseSave,createInitialState,serializeSave,encodeSave,SAVE_KEY',
  'src/engine/treasurePreview':'previewCuratedOption,previewArenaVictory',
  'src/engine/equipmentCollection':'collectRelics','src/engine/curatedPickEngine':'resolveCuratedPick,queueCuratedPick',
  'src/engine/gachaEngine':'grantTreasure','src/engine/gearSetEngine':'equipRelicSlot,activeGearSets',
  'src/engine/progressionUnlocks':'gearReforgeUnlocked','src/engine/sectLegacyEngine':'isSectRelicGifted',
  'src/engine/battleRewards/index':'settleBattleReward','src/engine/arenaRules':'recordMasterVictory,arenaTierUnlocked',
  'src/engine/towerFusion':'makeHordeSetup','src/engine/gearDepthEngine':'natalUpgradeCost,setNatalWeapon,upgradeNatalWeapon,reforgeCost,startRelicReforge,chooseRelicReforge',
  'src/data/arena':'ARENA_MASTER_MAP','src/data/relicsAndTechniques':'RELICS,RELIC_MAP',
  'src/data/realms':'REALMS','src/utils/random':'seededRandom','src/data/refining':'REFINING_TIER_MAP',
  'src/engine/refiningEngine':'refiningCosts,canBeginRefining,startRefining,advanceRefining,guardRefining','src/engine/offlineEngine':'calculateOfflineProgress',
  'src/store/useGameStore':'useGameStore','src/store/saveSession':'saveSession',
  'docs/development/V8-21B/fixtures/browser-inputs':'browserInputs,fixtureTime',
};
if(!baseline)Object.assign(oldImports,{'src/store/firstJourney/arena':'startArenaEncounter,readArenaEntry,readArenaChoice,claimArenaChoice',
  'src/engine/battleRewards/encounter23':'settleArenaEncounter,previewArenaEncounter',
  'src/engine/battleRewards/arenaSources':'readArenaSourceIndex'});
const contents=Object.entries(oldImports).map(([file,names])=>'export {'+names+'} from "./'+file+'";').join('\n');
const outfile=join(out,'audit-only.cjs');
await build({stdin:{contents,resolveDir:source},absWorkingDir:source,outfile,bundle:true,format:'cjs',
  platform:'node',target:'node24',define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
const e=(await import(outfile)).default, now=e.fixtureTime;
const mix=x=>{x=Math.imul(x^x>>>16,0x21f0aaad);x=Math.imul(x^x>>>15,0x735a2d97);return(x^x>>>15)>>>0;};
const order=['lu_qingsong','tang_luoyi','shi_wulei','gu_yinpo','mo_xuanji'];
const gold=e.parseSave(e.browserInputs().gold,now), initial=e.createInitialState(now,e.seededRandom(17));
assert(gold && gold.ownedRelics.length===26 && gold.bestTowerWave===39);
const low={...initial,realmIndex:4,unlockedSystems:[...e.REALMS[4].unlocksSystems],bestTowerWave:10};
const saturated={...gold,...e.collectRelics(gold,e.RELICS.filter(x=>!x.upperRealm).map(x=>x.id))};
saturated.relicStars=Object.fromEntries(saturated.ownedRelics.map(i=>[i,5]));
const profiles={low,golden:gold,saturated};
const sets=[{phase:'tune',start:27181,n:80},{phase:'holdout',start:83671001,n:400}];
const policies=baseline?['existing','direct','v22-encounter']:['existing','direct','encounter'];
const number=(x)=>Math.round(x*1000)/1000;
const median=xs=>{const a=[...xs].sort((a,b)=>a-b);return a[Math.ceil(a.length/2)-1];};
function choose(s){
 const opts=s.pendingCuratedPick.optionIds.map(id=>e.previewCuratedOption(s,id));
 const score=v=>v.newAndWearable?3:v.equipmentGrant && v.availabilityIfClaimed?.equip?.native.canEquip && v.equipmentGrant.fromStar<5?2:
    (v.stockBefore||v.equipmentGrant && !v.equipmentGrant.isNew)?0:1;
 return opts.reduce((a,b)=>score(a)>=score(b)?a:b);
}
const signature=setup=>JSON.stringify([setup.form,setup.stance,Object.entries(setup.mechanisms??{}).filter(([,rank])=>rank>0).map(([k])=>k).sort(),!!setup.natalSpirit]);
function one(base,policy,seed){
  // Match the original paired sample by inventory and sample seed. The same natural
  // initial terrain is passed to ALL three policies; only the new rule reads its birth marks.
  let s={...base,caveLeylines:e.createInitialState(now,e.seededRandom(seed)).caveLeylines};
  const rows=[];let fresh=false,shape=false,decisions=0,star=0,refines=0,known=0;
  for(const [k,id] of order.entries()){
    const before=s, roll=mix(seed+Math.imul(k,0x9e3779b9));
    const step=policy==='encounter'?e.settleArenaEncounter(s,id,[]):e.settleBattleReward(s,{masterId:id},policy==='v22-encounter'?'encounter':policy,roll);
    assert(step,'proposal');s={...s,...step.patch};
    const box=s.pendingCuratedPick, oldFree={stones:s.spiritStones-before.spiritStones,tokens:s.immortalSeekTokens-before.immortalSeekTokens};
    const chosen=box?choose(s):null;
    if(chosen){decisions++;s={...s,...e.resolveCuratedPick(s,chosen.optionId,e.seededRandom(roll))};}
    const getGains=(key,max)=>Object.keys(s[key]).reduce((n,i)=>n+Math.max(0,Math.min(max,s[key][i])-Math.max(key==='relicStars'?1:0,before[key][i]??0)),0);
    star+=getGains('relicStars',5);refines+=getGains('relicRefineLevels',10);
    const wearable=[];
    for(const newId of s.ownedRelics.filter(i=>!before.ownedRelics.includes(i))){
      const equip=e.equipRelicSlot(s,e.RELIC_MAP[newId].slot,newId);if(!equip)continue;
      fresh=true;wearable.push(newId);
      const x=e.makeHordeSetup(s,{form:'sword',stance:'A',auto:true},40),y=e.makeHordeSetup({...s,...equip},{form:'sword',stance:'A',auto:true},40);
      shape||=signature(x)!==signature(y);
    }
    const ren=e.ARENA_MASTER_MAP[id];known+=Number(!!ren.reward.prize);
    rows.push({id,receipt:step.detail?.extra??step.extra,draws:step.detail?.draws??step.draws.length,wearable,
      offered:box?.optionIds??null,chosen:chosen?.optionId??null,forfeited:box?.optionIds.filter(v=>v!==chosen?.optionId)??[],
      fixed:ren.reward.prize??null,bonusBlueprint:ren.reward.bonusBlueprint??null,spiritFire:ren.reward.spiritFire??null,
      money:oldFree,netEssence:s.relicEssence-before.relicEssence,shards:s.gacha.heavenShards-before.gacha.heavenShards});
    assert.deepEqual(s.equippedBySlot,base.equippedBySlot);
  }
  return {s,row:{seed,fresh,shape,decisions,star,refines,fixed:known,details:rows,stones:s.spiritStones-base.spiritStones,
    essence:s.relicEssence-base.relicEssence,tokens:s.immortalSeekTokens-base.immortalSeekTokens,spirit:s.spirit-base.spirit,shards:s.gacha.heavenShards-base.gacha.heavenShards}};
}
const summary=[],all=[],matches={};
for(const batch of sets) for(const [profile,s] of Object.entries(profiles))for(const policy of policies){
  const rows=[];for(let k=0;k<batch.n;k++){
    const seed=mix(batch.start+k), r=one(s,policy,seed);rows.push(r.row);
    if(k===0&&batch.phase==='holdout')matches[profile+'-'+policy]=r.s;
  }
  all.push(...rows.map(r=>({...r,profile,policy,phase:batch.phase})));
  summary.push({profile,policy,...batch,newWearable:rows.filter(r=>r.fresh).length,changedMechanics:rows.filter(r=>r.shape).length,
    meanChoices:number(rows.reduce((v,r)=>v+r.decisions,0)/batch.n),medianEssence:median(rows.map(r=>r.essence)),medianStones:median(rows.map(r=>r.stones)),
    medianTokens:median(rows.map(r=>r.tokens)),medianShards:median(rows.map(r=>r.shards)),medianNewStars:median(rows.map(r=>r.star)),medianRefinements:median(rows.map(r=>r.refines))});
}
const frozen=summary.filter(x=>x.phase==='holdout');
const save=(n,x)=>writeFileSync(join(out,n),JSON.stringify(x,null,2)+'\n');
writeFileSync(join(out,'paired-seeds.jsonl'),all.map(x=>JSON.stringify(x)).join('\n')+'\n');save('economy-summary.json',summary);
function guardedInscriptions(start,id,payment){
  // A separate, voluntarily repeated action lane. Pay and guard each stroke through the
  // actual engine; the ordinary Store dismisses its result without a cost or extra reward.
  // Never confuse affix replacement with an additional inscription slot.
  const saveRandom=Math.random, random=e.seededRandom(60231); Math.random=random;
  let s=start,attempts=0,succeeded=0,seconds=0,guards=0;
  try {
    for (;attempts<10000 && !e.isSectRelicGifted(s,id);attempts++){
      const opened=e.startRefining(s,id,'silver',payment,random);if(!opened)break;
      s={...s,...opened};
      while(s.refiningTrial){
        const wait=Math.max(0,s.refiningTrial.strikeTimeLeft-.20);
        s={...s,...e.advanceRefining(s,wait).nextState};seconds+=wait;
        const guard=e.guardRefining(s,'spirit');if(guard){s={...s,...guard};guards++;}
        const remaining=s.refiningTrial.strikeTimeLeft, tick=e.advanceRefining(s,remaining);
        s={...s,...tick.nextState};seconds+=remaining;
        if(tick.result?.inscription)succeeded++;
      }
    }
    assert(attempts<10000,'unexpected no-cost improvement loop');
    return {payment,attempts,succeeded,guards,paidStones:start.spiritStones-s.spiritStones,paidKarma:start.heartDemon-s.heartDemon,
      paidSpirit:start.spirit-s.spirit,spentSeconds:number(seconds),slotsOnSameItem:Number(!!s.relicInscriptions[id])};
  } finally {Math.random=saveRandom;}
}
function budgets(s,id,incomeSource='conditional-five-different-ren-wins'){
  const start=s,quote=e.reforgeCost(id,s),natal=e.natalUpgradeCost(s,id),silver=e.refiningCosts(s,e.REFINING_TIER_MAP.silver);
  // Count actual accepted actions until blocked, not total currency / a displayed price.
  let cur=s,n=0,paidSpirit=0,paidStones=0;
  for(;n<10000 && e.gearReforgeUnlocked(cur,id) && !e.isSectRelicGifted(cur,id);n++){
    const p=e.startRelicReforge(cur,id,false,e.seededRandom(n),now); if(!p)break;
    const next={...cur,...p};paidStones+=cur.spiritStones-next.spiritStones;paidSpirit+=cur.spirit-next.spirit;
    cur={...next,...e.chooseRelicReforge(next,false)};
  }
  assert(n<10000); // never imply an unbounded no-cost loop
  let bound={...s,...e.setNatalWeapon(s,id)},natalTimes=0;
  for(;natalTimes<3;natalTimes++){const p=e.upgradeNatalWeapon(bound,id);if(!p)break;bound={...bound,...p};}
  const away=e.calculateOfflineProgress({...start,towerAuto:{...start.towerAuto,enabled:false}},600,e.seededRandom(643),true);
  return {walletBefore:{stones:s.spiritStones,spirit:s.spirit,essence:s.relicEssence},incomeSource,
    reforge:{quote,acceptedOnSeparateFork:n,paidStones,paidSpirit,declinedEachRoll:true},
    natal:{quote:natal,acceptedOnSeparateFork:natalTimes,paidEssence:s.relicEssence-bound.relicEssence,paidStones:s.spiritStones-bound.spiritStones,
      actualExperience:s.relicSpiritExp[id]??0},inscription:{quote:silver,canBegin:!e.isSectRelicGifted(s,id)&&e.canBeginRefining(s,id,e.REFINING_TIER_MAP.silver,'stones'),
      fullNineSpiritGuard:silver.guardCost*9,stoneLane:guardedInscriptions(s,id,'stones'),karmaLane:guardedInscriptions(s,id,'karma')},sets:{active:e.activeGearSets(s).map(x=>[x.id,x.count,x.four]),buyCount:null},
    warmingTrial:{seconds:600,heldAndEquipped:s.ownedRelics.includes(id)&&s.equippedRelics.includes(id),
      expBefore:s.relicSpiritExp[id]??0,expAfter:away.nextState.relicSpiritExp?.[id]??s.relicSpiritExp[id]??0},
    competition:'forks-not-additive',promotion:'star/refine native duplicate actions in paired-seeds; never bought twice',
    refusal:'realm/training/slot/stock/cash/spirit according to native actions, not a price conversion'};
}
if(!baseline){
  const index=e.readArenaSourceIndex();
  assert.equal(index.length,569,'arena.catalogue.count');assert.equal(index.filter(x=>x.kind==='relic').length,49);
  save('arena-sources-23.json',index);
}
const currentPolicy=baseline?'v22-encounter':'encounter';
const expense=Object.entries(matches).map(([key,s])=>({profilePolicy:key,...budgets(s,s.equippedBySlot.weapon??'relic_wooden_sword')}));
save('heldout-spend.json',expense);
const realmIncome=e.REALMS.map(realm=>{
 const s={...low,realmIndex:realm.index,unlockedSystems:[...realm.unlocksSystems],ascensionCount:realm.index===11?1:0};
 const eligible=!!e.previewArenaVictory(s,order[0]);
 const seed=mix(83671001), sample=eligible?Object.fromEntries(policies.map(p=>[p,one(s,p,seed)])):{};
 const row=sample[currentPolicy]??null;
 return {realmIndex:realm.index,realm:realm.name,source:'controlled constant inventory; actual eligibility, first five pay and native spend probes',seed,
   oldRule:'fixed entitlement plus one existing three-choice right per full win',
   recommended:{ordinaryEssence:16,taperAtHistoricalCount:32,saturatedEssence:4,linkedAtDistinctRung:3,tierCompletionMaxChoices:1},
   comparisons:Object.fromEntries(Object.entries(sample).map(([policy,x])=>[policy,{extraEssence:x.row.essence,stones:x.row.stones,
     tokens:x.row.tokens,spirit:x.row.spirit,shards:x.row.shards,starGain:x.row.star,refineGain:x.row.refines,
     decisions:x.row.decisions,fresh:x.row.fresh,maximumSpendOnNativeForks:budgets(x.s,s.equippedBySlot.weapon??'relic_wooden_sword')}])),

   eligible,earned:row?{stones:row.row.stones,spirit:row.row.spirit,tokens:row.row.tokens,essence:row.row.essence,shards:row.row.shards}:null,
   history:row?.row.details??[],costs:budgets(row?.s??s,s.equippedBySlot.weapon??'relic_wooden_sword',eligible?'conditional-five-different-ren-wins':'not-yet-eligible')};
});
save('arena-realm-budget.json',realmIncome);
// On the normal candidate verification, compare native spends on authentic play milestones,
// not the intentionally low-reserve laboratory inventories. Every cash quote is conditional,
// and the parallel forks cannot spend the same currency simultaneously.
if(!baseline && !negative){
  const i=process.argv.indexOf('--life-dir');
  let dir=i<0?join(out,'life17'):resolve(process.argv[i+1]);
  if(i<0)execFileSync(process.execPath,[join(root,'docs/development/V8-23A/life/runner.mjs'),'active','--life'],{
    cwd:root,encoding:'utf8',env:{...process.env,JOURNEY_SOURCE:root,JOURNEY_POLICY:'recommended',JOURNEY_OUTPUT:dir,JOURNEY_RETURN_HOURS:'12',JOURNEY_SEED:'17'}});
  const rows=[{label:'new',elapsedMs:0,seed:17,realm:initial.realmIndex,sourceSaveSha256:digest(e.serializeSave(initial,now)),costs:budgets(initial,initial.equippedBySlot.weapon,'continuous-life')}];
  for(const n of readdirSync(dir).filter(n=>/^checkpoint-((realm-\d+)|(5|15|30|60)min)\.json$/.test(n))){
    const c=JSON.parse(readFileSync(join(dir,n),'utf8')),s=e.parseSave(c.bytes,JSON.parse(c.bytes).lastSavedAt);
    assert(s&&c.seed===17&&c.policy==='recommended',n+' is not the requested continuous life');
    rows.push({label:c.label,elapsedMs:c.atMs,seed:c.seed,realm:s.realmIndex,sourceSaveSha256:digest(c.bytes),
      costs:budgets(s,s.equippedBySlot.weapon??'relic_wooden_sword','continuous-life')});
  }
  assert(rows.length>=12,'missing natural realm checkpoints');
  rows.sort((a,b)=>a.elapsedMs-b.elapsedMs);
  save('natural-time-to-budget.json',rows);
}
const persistent=new Map();Object.defineProperty(globalThis,'window',{configurable:true,value:{}});
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>persistent.get(k)??null,setItem:(k,v)=>persistent.set(k,v)}});
const live=e.useGameStore.getState;let stamp=now; Date.now=()=>stamp;Math.random=e.seededRandom(1526081);
e.saveSession.load();const transactions=[];
const load=s=>assert(live().importSaveBase64(e.encodeSave(typeof s==='string'?s:e.serializeSave(s,stamp))));
function fight(id,pacts=[],useNew=!baseline,assist=true){
 const before=live(),preview=useNew?e.readArenaEntry(id,pacts):e.previewArenaVictory(before,id,pacts);
 const handle=useNew?e.startArenaEncounter(id,{receipts:true},pacts):null;
 const duel=useNew?handle?.duel:before.createMasterDuel(id,{},pacts);assert(duel);
 duel.setAssist(assist);let ticks=0;for(;!duel.getHud().result&&ticks<48000;ticks++)duel.step();
 const outcome=duel.getHud().result;assert(outcome);duel.stop();
 const receipt=handle?.read()??null,after=live();after.saveNow();const bytes=persistent.get(e.SAVE_KEY);assert(bytes);
 if(useNew&&outcome==='victory')assert.equal(receipt.state,'credited');
 const ix=transactions.length,dir=join(out,'live');mkdirSync(dir,{recursive:true});
 const beforeRaw=e.serializeSave(before,stamp);
 writeFileSync(join(dir,ix+'-before.json'),beforeRaw);writeFileSync(join(dir,ix+'-after.json'),bytes);
 const wallet=s=>({stones:s.spiritStones,spirit:s.spirit,essence:s.relicEssence,tokens:s.immortalSeekTokens,head:s.pendingCuratedPick?.optionIds??null,queue:s.queuedCuratedPicks,core:s.ownedStarCores});
 const rec={id,pacts,outcome,ticks,seconds:ticks/120,assist,code:useNew?'receipt-aware-store':'legacy-ui-store',before:wallet(before),after:wallet(after),
   raw:[digest(beforeRaw),digest(bytes)],preview,receipt};
 writeFileSync(join(dir,ix+'-receipt.json'),JSON.stringify(rec)+'\n');transactions.push(rec);
 load(bytes);assert.deepEqual(wallet(live()),rec.after);
 return rec;
}
load(gold);
for(const id of order)assert.equal(fight(id).outcome,'victory',id);
const repeat=fight(order[0]);assert.equal(repeat.after.essence,repeat.before.essence);
const pact=fight(order[0],['no_ultimate']), repeatPact=fight(order[0],['no_ultimate']);
assert.equal(pact.after.stones-pact.before.stones,312);assert.equal(repeatPact.after.stones-repeatPact.before.stones,208);
const withOld={...gold,...e.queueCuratedPick(gold,'sword',e.seededRandom(13))};Object.assign(withOld,e.queueCuratedPick(withOld,'thunder'));
load(withOld);const old=fight(order[0]);assert.deepEqual(old.before.head,old.after.head);
if(baseline)assert(live().resolveCuratedPick(old.before.head[0]));
else {
  const t=e.readArenaChoice();assert.deepEqual(t.optionIds,old.before.head);
  const claim=e.claimArenaChoice(t,old.before.head[0]);assert(claim.ok);assert.equal(claim.origin,null,'old box provenance unknown');
}
live().saveNow();load(persistent.get(e.SAVE_KEY));
assert.equal(live().queuedCuratedPicks.length,old.after.queue.length-1);
const oldClaim={before:old.after,option:old.before.head[0],reopenedHead:live().pendingCuratedPick?.optionIds,reopenedDeferred:live().queuedCuratedPicks};
save('old-head-claim.json',oldClaim);
if(!baseline){
 load(gold);const legacy=fight(order[0],[],false);
 assert(legacy.after.head);assert.equal(legacy.after.essence,legacy.before.essence);
 const real=transactions[0];
 assert.equal(real.after.head,negative?['this-head-never-existed']:null,'arena.lu.first.new-box');
 const proposed=frozen.find(v=>v.profile==='golden'&&v.policy==='encounter'),native=frozen.find(v=>v.profile==='golden'&&v.policy==='existing');
 assert(proposed.newWearable>=native.newWearable,'gold.new-wearable');
 assert(proposed.changedMechanics>=native.changedMechanics,'gold.changed-mechanism');
 for(const r of frozen.filter(x=>x.policy==='encounter'))assert(r.meanChoices<=1,'decision budget');
 const sat=(p)=>frozen.find(v=>v.profile==='saturated'&&v.policy===p).medianEssence;
 assert(sat('encounter')<=sat('existing')+20,'saturated.material-premium');
}
const clocked=[];let elapsed=0;
for(const v of transactions.slice(0,5)){elapsed+=v.seconds;clocked.push({master:v.id,seconds:v.seconds,elapsedSeconds:elapsed,money:v.after.stones-v.before.stones,essence:v.after.essence-v.before.essence});}
save('first-five-clock.json',clocked);
save('manifest.json',{conditionalTracks:all.length,conditionalWins:all.length*5,oldCheckout:baseline,liveTransactions:transactions.length,clocked,
 classification:'conditional payoffs vs actual 120Hz assisted fights; constructed cohorts, not human win rate',frozen,rawSha256:digest(readFileSync(join(out,'paired-seeds.jsonl')))});
console.log(JSON.stringify({out,frozen,liveTransactions:transactions.length,clocked}));
