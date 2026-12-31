// Node 24 only. No installs, checkout, settlement, user saves, RNG clock dependence or writes.
// stdout JSON by default; --check recomputes then compares the published JSON byte for byte.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { posix, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const D = ROOT + '/docs/design/v15-combat/';
const M4 = '4a612569ba40081e0611ea85f02bc8b771068287', M4TREE = 'd6e74c1f896b2f646e0f45dc638e7f111b0d106f';
const DESIGN = 'b27da9d301a039604cabcf44ab885f6afb556ddf';
assert.equal(process.versions.node.split('.')[0], '24', 'Node 24 required');
const git = (...args:string[]) => execFileSync('git',['-C',ROOT,...args],{encoding:'utf8',maxBuffer:32*1024*1024});
assert.equal(git('rev-parse',M4+':src').trim(),M4TREE,'fetch exact v15/codex-combat object first');
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const designs:Record<string,string>={};
const json=(f:string)=>{const s=readFileSync(D+f,'utf8'); const original=git('show',DESIGN+':docs/design/v15-combat/'+f);assert.equal(s,original,'R15 design bytes changed: '+f); designs[f]=digest(s);return JSON.parse(s);};
const c1=json('c1-guardians-105-nodes.json'), c3=json('c3-interactive-windows.json'), c4=json('c4-48-exams-and-fixes.json');
const b=new Map(git('ls-tree','-r',M4,'src').trim().split('\n').map(line=>{const m=line.match(/^\d+ blob ([a-f0-9]{40})\t(.+)$/)!;return[m[2],m[1]] as const;}));
const scheme='r16-m4-source://fixed/', seen=new Set<string>();
const hooks=registerHooks({
  resolve(s,ctx,next){if(s.startsWith(scheme))return{url:s,shortCircuit:true};if(!ctx.parentURL?.startsWith(scheme))return next(s,ctx);
    assert(s.startsWith('.'),'No external imports from pinned modules');const scene=s.endsWith('?scene'),p=posix.normalize(posix.join(posix.dirname(ctx.parentURL.slice(scheme.length)),scene?s.slice(0,-6):s));
    const f=[p,p+'.ts',p+'/index.ts'].find(k=>b.has(k));assert(f?.startsWith('src/')&&/\.(ts|js)$/.test(f));return{url:scheme+f+(scene?'?scene':''),shortCircuit:true};},
  load(url,ctx,next){if(!url.startsWith(scheme))return next(url,ctx);const f=url.slice(scheme.length).replace(/\?scene$/,'');assert(b.has(f)&&f.startsWith('src/'));
    seen.add(f);return{format:'module',source:stripTypeScriptTypes(git('cat-file','blob',b.get(f)!),{mode:'transform'}),shortCircuit:true};}
});
const imp=(s:string)=>import(scheme+s);
type Row=Record<string,any>;
const near=(a:number,b:number)=>assert(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),a+' != '+b);
const rnd=(n:number)=>+n.toFixed(8);
const claim=(eventID:string,axis:string,value:number,active?:boolean)=>({eventID,axis,value,...(active===undefined?{}:{active})});
const claims=[claim('h/p','p',.3),claim('h/w','w',.8),claim('h/u','equipment',2.6),claim('h/c','c',1.1,true),claim('h/e','e',1.5),claim('h/penalty','world',-.1)];
const seeds=[17,42,73], cases=[
  [15,1,'wu_yong','star','A'],[65,2,'chu_du','blade','A'],[165,4,'zi_shan','thunder','A'],
  [300,5,'long_gong','sword','B'],[600,10,'lu_weiyin','thunder','B']
] as const;
const kind:Record<string,string>={nativeAttack:'attack',nativeHitTaken:'hit',nativeCast:'cast',nativeProjectile:'projectile'};
const keys=['primitiveId','family','rootTrigger','cooldownTicks','hardLockTicks','maxChargesPerBattle','maxTargets','windowTicks','permanentMultiplierAdded','producesRoot','energyRefund','observationType'] as const;
function c1profile(id:string,k:string){return c1.nodes.find((v:Row)=>v.guardianId===id&&v.nodeKey===k);}
const allRanges=c1.guardians.map((g:Row)=>{
  const n=c1profile(g.guardianId,'G0'),u=c1profile(g.guardianId,'G20');
  for(const k of keys)assert.deepEqual(n[k],u[k],g.guardianId+':'+k);
  assert.equal(u.operation.parameter,'maxRangeWorld');assert.equal(u.operation.from,n.maxRangeWorld);assert.equal(u.operation.to,u.maxRangeWorld);
  assert.equal(u.unlockRealmIdx,4);assert.equal(n.permanentMultiplierAdded,0);assert(u.maxRangeWorld>n.maxRangeWorld);
  return {guardianId:g.guardianId,fromWU:n.maxRangeWorld,toWU:u.maxRangeWorld,radialGainWU:rnd(u.maxRangeWorld-n.maxRangeWorld),outerCost:u.costOrTradeoff};
});
assert.equal(allRanges.length,15);
// Each offer is a separate native contact or proposed director sample. The paired arm sees identical geometry/time.
// Scene-specific semantic preflight below is a fixture, not implemented gameplay. Generic ticket transport is actual M4.
function ledger(L:any,n:Row,range=n.maxRangeWorld){
  return new L('r16.sample','p0',{[n.family]:{limit:Math.min(c1.familyLimits[n.family].maxChargesPerBattle,n.maxChargesPerBattle),hardLockTicks:n.hardLockTicks,
    actionTicks:1,maxTargets:n.maxTargets,range}});
}
function offer(l:any,n:Row,t:number,dist:number,phase='p0',uid='one',count=1,requestTick=t,extra:Row={}){
  const targetUIDs=Array.from({length:count},(_,i)=>'a'+i);
  const rt=l.issueRootEvent('native','world',t,{eventUID:uid,kind:kind[n.rootTrigger],phaseID:phase,sourceHp:100,actorUID:n.guardianId,targetUIDs,open:t,close:t+1});
  const req={rootEventID:rt,origin:'native',tick:requestTick,family:n.family,actor:{uid:n.guardianId,hp:60,phaseID:phase},
    targets:targetUIDs.map(s=>({uid:s,hp:100,phaseID:phase,distance:dist,lineOfSight:true,hit:true})),...extra};
  const res=l.consumeTicket(req);if(res.accepted){assert.equal(res.energy,0);assert.equal(res.origin,'derived');}return {res,req};
}
function geometry(L:any,e:Row,id:string){
  const n=c1profile(id,'G0'),u=c1profile(id,'G20'),g=c1.guardians.find((x:Row)=>x.guardianId===id),w=c3.windows.find((x:Row)=>x.examId===e.questionId);
  const open=e.timing.firstTellTick+w.openTick, close=e.timing.firstTellTick+w.closeTick;
  const isImpact=id==='chu_du'||id==='lu_weiyin';
  const contact=id==='chu_du'?e.timing.firstTellTick+e.primaryParams.resolveAtOffsetsTicks[0]:
    id==='lu_weiyin'?e.timing.firstTellTick+e.primaryParams.optionalHeavy.offsetTicks:null;
  // Instant hit can be precisely at the closing boundary of the input window (F65).
  // Other offered ticks are hypotheses for the matching native contact, NOT held roots or game drop frequencies.
  const ticks=isImpact?[contact!-1,contact!,contact!+1]:
    [...new Set([open-1,open,close-49,close-48,close-1,close])].sort((a,b)=>a-b);
  // Favorable/unfavorable physical setup. Values come from each selected G0/G20 contract.
  const grades:Record<string,number[]>={wu_yong:[1,2],chu_du:[17,18,23,24],zi_shan:[11,12],long_gong:[0,1],lu_weiyin:[1,2]};
  const fixed:Row=id==='chu_du'?{actualRecipientUID:'chu_du',targetHP:60,hpDebitAfterOtherShields:70,syntheticSource:'independent-native-self-hit-only; NOT the first hero-locked Q4 lunge',onExamRoot:false}:
    id==='lu_weiyin'?{wallOnIncomingSide:true,heroMaxHp:1000,hpDebitAfterOtherMitigation:280}:{}; // independent native heavy, not receipt of Q5 exposure
  const q=(profile:Row,dist:number,t:number,grade:number,overrides:Row={})=>{
    const outside=dist>n.maxRangeWorld, plus=profile.nodeKey==='G20'&&outside, p=u.operation.coupledParameters;
    const facts={...fixed,...overrides};
    const bad=(code:string)=>({accepted:false,effect:null,code});
    if(id==='chu_du'&&(facts.actualRecipientUID!==id || facts.targetHP<=0 || facts.hpDebitAfterOtherShields<facts.targetHP))return bad('NOT_LETHAL_SELF_HIT');
    if(id==='lu_weiyin'&&(!facts.wallOnIncomingSide || facts.heroMaxHp<=0 || facts.hpDebitAfterOtherMitigation<g.defaultProfile.shieldedHpLossThresholdRatio*facts.heroMaxHp))return bad('WRONG_WALL_OR_SMALL_DEBIT');
    if(isImpact?t!==contact:t<open||t>=close)return bad('NO_MATCHING_CONTACT');
    if(id==='wu_yong'&&grade<g.defaultProfile.minimumMobileTargets)return bad('MISSING_SECOND_MOBILE');
    if(id==='chu_du'&&grade<(plus?p.stanceWarmupTicks:g.defaultProfile.stanceWarmupTicks))return bad('NOT_PLANTED_ON_LETHAL_SELF_HIT');
    if(id==='zi_shan'&&(close-t>g.defaultProfile.nearCastMaxRemainingTicks || (plus&&grade<p.stationaryTicks)))return bad('CAST_TOO_EARLY_OR_MOVING');
    if(id==='long_gong'&&grade!==1)return bad('UNBLOCKABLE');
    if(id==='lu_weiyin'&&grade<(plus?p.minWallDurability:1))return bad('WALL_DURABILITY');
    const {res}=offer(ledger(L,profile),profile,t,dist,'p0','one',id==='wu_yong'?2:1);
    if(!res.accepted)return bad(res.rejection);
    // Only local consequence; never count it as a victory or an automatic exam pass.
    const effect=id==='wu_yong'?(plus?p.pullWorld:g.defaultProfile.pullWorld):
      id==='chu_du'?g.defaultProfile.holdTicks:id==='zi_shan'?1:id==='long_gong'?(plus?p.selfPlantTicks:g.defaultProfile.selfPlantTicks):.5;
    return {accepted:true,effect,code:'PAID'};
  };
  const flags={both:0,g0Only:0,g20Only:0,neither:0}, reasons:Record<string,number>={},bands:Row[]=[];
  const unit=100, lo=Math.round((n.maxRangeWorld-.20)*unit), hi=Math.round((u.maxRangeWorld+.20)*unit);let N=0;
  for(let d=lo;d<=hi;d+=5){const dist=d/unit;let inner=0,outer=0;
    for(const t of ticks)for(const grade of grades[id]){N++;const a=q(n,dist,t,grade),b=q(u,dist,t,grade);
      const col=a.accepted?(b.accepted?'both':'g0Only'):(b.accepted?'g20Only':'neither');flags[col]++;
      if(a.accepted)inner++;if(b.accepted)outer++;if(!b.accepted)reasons[b.code]=(reasons[b.code]??0)+1;
      if(dist<=n.maxRangeWorld)assert.deepEqual(a,b,'base inner semantics');
      if(dist>u.maxRangeWorld)assert(!a.accepted&&!b.accepted);
    }
    bands.push({distanceWU:dist,g0Accepted:inner,g20Accepted:outer});
  }
  assert.equal(flags.g0Only,0);assert(flags.g20Only>0&&flags.neither>0&&flags.both>0);
  const t=contact??(close-1),best=grades[id].at(-1)!;
  const delta=rnd(u.maxRangeWorld-n.maxRangeWorld);
  const local=[{d:n.maxRangeWorld-0.0001,pos:'inside'}, {d:n.maxRangeWorld,pos:'base edge'},
    {d:n.maxRangeWorld+0.0001,pos:'outer start'}, {d:u.maxRangeWorld,pos:'upgrade edge'}, {d:u.maxRangeWorld+.0001,pos:'beyond'}].map(x=>({
      label:x.pos,distanceWU:rnd(x.d),tick:t,condition:best,g0:q(n,x.d,t,best),g20:q(u,x.d,t,best)}));
  assert.equal(local[1].g0.accepted,true);assert.equal(local[2].g20.accepted,true);assert.equal(local[4].g20.accepted,false);
  const probes:Row={};
  if(id==='chu_du'){for(const k of [n,u]){assert(!q(k,1,t,best,{actualRecipientUID:'player'}).accepted);assert(!q(k,1,t,best,{hpDebitAfterOtherShields:59}).accepted);assert(q(k,1,t,best,{hpDebitAfterOtherShields:60}).accepted);}assert(e.encounterDirection.includes('第一道锁主角'));assert.equal(e.timing.firstTellTick+e.primaryParams.resolveAtOffsetsTicks[0],t);
    const canonical=[n,u].map(k=>q(k,1,t,best,{actualRecipientUID:'player',syntheticSource:'C4.first-native-lunge',onExamRoot:true}).code);
    assert.deepEqual(canonical,['NOT_LETHAL_SELF_HIT','NOT_LETHAL_SELF_HIT']);Object.assign(probes,{canonicalFirstTargetUID:'player',uncoveredFirstLungeG0:canonical[0],uncoveredFirstLungeG20:canonical[1],
      canonicalFirstLungePaidByChu:0,noExamClearFromExtraSelfHit:true,wrongActorRefused:true,nonlethal59At60Refused:true,lethal60At60Admitted:true});}
  if(id==='lu_weiyin'){for(const k of [n,u]){assert(!q(k,1,t,best,{wallOnIncomingSide:false}).accepted);assert(!q(k,1,t,best,{hpDebitAfterOtherMitigation:249}).accepted);assert(q(k,1,t,best,{hpDebitAfterOtherMitigation:250}).accepted);}Object.assign(probes,{wrongWallRefused:true,postShield249At1000Refused:true,postShield250At1000Admitted:true});}
  if(id==='zi_shan'){const d=(w.geometry.maxLineWorld+u.maxRangeWorld)/2;assert(q(u,d,t,best).accepted && d>w.geometry.maxLineWorld);Object.assign(probes,{acceptedAtWU:rnd(d),manualWitnessMaxLineWU:w.geometry.maxLineWorld,canCreditManualWitness:false});}
  const native=e.routeIds.map((r:string)=>c4.routes.find((x:Row)=>x.routeId===r)).filter((r:Row)=>r.requiredGuardians.length===0&&r.requiresGu===0);
  assert(new Set(native.map((r:Row)=>r.tacticId)).size>=2);
  return {designAdmissionOnly:true,examWindowAbsolute:[open,close],sampleNativeContactTicks:ticks,contactPointFixture:contact,
    primitive:n.primitiveId,family:n.family,fixedSemanticFixture:fixed,semanticControls:probes,range0WU:n.maxRangeWorld,range20WU:u.maxRangeWorld,deltaWU:delta,unitGridWU:.05,
    fullDiskFootprintUpperRatio:rnd((u.maxRangeWorld/n.maxRangeWorld)**2),rank20OuterConstraint:u.costOrTradeoff,
    effectUnit:({wu_yong:'max pull WU',chu_du:'self hold ticks',zi_shan:'one native cast canceled',long_gong:'self plant ticks (cost)',lu_weiyin:'absorbed part of one eligible debit'} as Row)[id],
    conditionGrid:grades[id],conditionName:({wu_yong:'mobile targets',chu_du:'self stationary ticks',zi_shan:'stationary ticks with native pending cast',long_gong:'blockable crossing, 0/1',lu_weiyin:'front-wall durability after other mitigations'} as Row)[id],
    trials:N,paired:flags,byRadius:bands,refusalsG20:reasons,local,rawKeyIndependentNativeRoutes:native.map((r:Row)=>r.routeId)};
}
try{
  const [pricing,stage,grand,sv,sg,ff,pr,ledgerMod,cap,quote]=await Promise.all([
    'src/engine/combatBudget/pricing.ts','src/data/grandTowerContract.ts','src/data/grandTower.ts','src/engine/saveEngine.ts',
    'src/engine/starGuardians/engine.ts','src/engine/towerFusion.ts','src/engine/towerInk/practiceArena.ts','src/engine/towerInk/ticketLedger.ts',
    'src/engine/realmCapEngine.ts','src/engine/combatBudget/quote.ts'].map(imp));
  const L=ledgerMod.TicketLedger;
  const make=(e:Row,id:string,rank:number,gu:number)=>{
    const s=sv.createGrandInitialState(100),dom=grand.GRAND_DOMAINS[e.domain-1];
    s.realmIndex=dom.realmIndex;s.domainSegment=dom.domainSegment;s.bestTowerWave=s.towerPeakWave=e.floor-1;
    const roster=sg.grantGuardianCopy(sg.readStarGuardians(s),id).sg;
    roster.owned[id]={...roster.owned[id],rank,natalGuLevel:gu,apertureCount:0,engraveLevel:0};
    roster.activeSquad=[id];s.starGuardians=roster;return s;
  };
  const anchors=[];
  for(const [floor,realm,id,form,stance] of cases){
    const e=c4.exams.find((x:Row)=>x.floor===floor), dom=grand.GRAND_DOMAINS[e.domain-1];
    assert.equal(dom.realmIndex,realm);assert.equal(stage.toGrandStageRef(floor).domain,e.domain);assert.equal(stage.grandStageTimeLimitSec(e.slot)*120,e.timing.deadlineTicks);
    const p0=pricing.domainBudget(e.domain,claims),p1=pricing.domainBudget(e.domain,structuredClone(claims)), noE=pricing.domainBudget(e.domain,claims.filter(x=>x.axis!=='e'));
    assert.deepEqual(p0,p1);assert.equal(p0.spread,noE.spread);assert.equal(noE.survival,1);
    const l=p0.L;near(p0.spread,Math.exp(-.1)*(1+.5*(l**.88-1))*(1+.5*(l**.12-1)));near(p0.survival,1+.5*(Math.sqrt(l)-1));assert(p0.spread<l);
    assert.throws(()=>pricing.domainBudget(e.domain,[...claims,{...claims[0],axis:'world'}]),RangeError);
    const hpcoef=stage.grandStageHpBudget(e.slot,e.domain),tw=stage.grandStageTimeLimitSec(e.slot);
    const native=geometry(L,e,id), arm0=make(e,id,0,0), referenceState=JSON.stringify(arm0);
    // Use the same initial object INCLUDING log, items and UID origin; only the two owned progression fields differ.
    const states=[[0,0],[4,0],[4,20]].map(([rank,gu])=>{const s=structuredClone(arm0);s.starGuardians.owned[id].rank=rank;s.starGuardians.owned[id].natalGuLevel=gu;return s;});
    const plan={auto:true,ecology:true,form,stance}, frozenTape:any[]=[];
    const frontier=states.map(s=>{const projected=quote.quoteCombatInvestment(s,s,plan,floor);assert(projected.available);assert(!projected.reasons.includes('OLD_STAGE'));return {price:projected.before,reasons:projected.reasons};});
    const naturalQuote=quote.quoteCombatInvestment(states[1],states[2],plan,floor);
    const nativeArms=states.map((s,i)=>{
      const owned=s.starGuardians.owned[id], eff=sg.effectiveGuardianProgression(s,owned);
      const caps=cap.getEffectiveCapsWithDao(s);const untouched=JSON.stringify(s),save=sv.serializeSave(s,9);
      const setup=ff.makeHordeSetup(s,plan,floor,undefined,undefined,false,seeds[0]), mem=setup.starSquad.members.find((x:Row)=>x.id===id);
      assert.deepEqual([mem.effectiveRank,mem.guLevel],[eff.rank,eff.guLevel]);assert.equal(setup.eventSeed,seeds[0]);
      const runs=seeds.map(seed=>{
        const trial=pr.runPracticeEncounter(s,plan,floor,{seed,tape:frozenTape,attemptID:'b16/F'+floor+'/'+seed+'/arm'+i,sourceSHA:M4,srcTree:M4TREE,saveEpoch:'fixture'});
        assert.equal(trial.seed,seed);assert.equal(trial.hz,120);assert.deepEqual(trial.guardians,[id]);assert.equal(trial.observations.filter((r:Row)=>r.terminal).length,1);
        assert.equal(trial.observations.at(-1).type,({won:'win',slain:'lose',timeout:'timeout'} as Row)[trial.summary.reason]);assert.equal(JSON.stringify(s),untouched);assert.equal(sv.serializeSave(s,9),save);
        return {seed,...trial.summary,observationCount:trial.observations.length,inputTapeHash:trial.observations.at(-1).inputTapeHash};
      });
      return {arm:['naked','sameRankG0','ownedG20'][i],ownedRank:owned.rank,ownedGu:owned.natalGuLevel,effectiveRank:eff.rank,effectiveGu:eff.guLevel,
        actualCaps:{rank:caps.guardianRankCap,gu:caps.guardianGuCap},g20Equippable:eff.rank>=4&&eff.guLevel>=20,rawExistingGuScale:rnd(1+.022*eff.guLevel),
        memberAttack:rnd(mem.attack),memberMaxHp:mem.maxHp,playerAttack:rnd(setup.player.attack),quoteTargetDps:frontier[i].price.targetDps,quoteTargetEhp:frontier[i].price.targetEhp,runs};
    });
    assert.equal(JSON.stringify(arm0),referenceState);const [,r0,r20]=nativeArms;
    assert.equal(r20.g20Equippable,realm>=4);assert.equal(r0.effectiveRank,r20.effectiveRank);
    for(let i=0;i<seeds.length;i++){for(const a of nativeArms)assert.equal(a.runs[i].inputTapeHash,r0.runs[i].inputTapeHash);}
    const armCounterfactual=!r20.g20Equippable;if(armCounterfactual){assert.deepEqual(r0.runs,r20.runs);near(r0.memberAttack,r20.memberAttack);}
    anchors.push({floor,questionId:e.questionId,guardianId:id,realmFixture:{playerRealm:realm,domain:e.domain,slot:e.slot,sameDomainSegment:dom.domainSegment,towerPeakWave:floor-1,form,stance,otherGuardianCount:0,noExtraDaoOrSeal:true,g20Equippable:r20.g20Equippable,
      candidateG20Reading:armCounterfactual?'counterfactual-range-only; current neutral fixture resolves to G0':'unsealed when owned; fixed-price candidate range arm'},
      price:{domain:e.domain,L:l,HNormalized:1,spread0:p0.spread,spread20:p1.spread,survival0:p0.survival,survival20:p1.survival,addedPermanentMultiplier:0,
        deltaPureDps:p1.spread/p0.spread-1,deltaPureSurvival:p1.survival/p0.survival-1,hpBudgetSeconds:hpcoef,deadlineTicks:tw*120},
      frontier:{native0:frontier[0],rank4Gu0:frontier[1],rank4Gu20:frontier[2],sameRankRealQuoteGainDps:naturalQuote.targetDpsGain,sameRankRealQuoteGainEhp:naturalQuote.targetEhpGain},
      geometry:native,trial:{label:'real M4 legacy mechanics; controlled low-investment, no new C1–C4 hookup',arms:nativeArms,
        distinctEndpointTuplesPerArm:nativeArms.map(a=>new Set(a.runs.map(r=>JSON.stringify([r.reason,r.ticks,r.hp,r.enemyHp,r.casts,r.interrupts]))).size),
        g20WonOnly:nativeArms[2].runs.filter((r,i)=>r.won&&!r0.runs[i].won).length,g0WonOnly:r0.runs.filter((r,i)=>r.won&&!r20.runs[i].won).length}});
  }
  const checks:Row={};const green=(name:string,fact:boolean)=>{assert(fact,name);checks[name]=true;};
  const e=c4.exams.find((x:Row)=>x.floor===65),state=make(e,'chu_du',4,20),own=state.starGuardians.owned.chu_du;
  const get=(r:number,t:number,seal=false)=>sg.effectiveGuardianProgression({...state,realmIndex:r,daoTiers:{talent_sovereign:t},...(seal?{reincarnationArtifacts:{owned:{star_myriad_seal:1},pendingChoices:[]}}:{})},own);
  const accessTests=[
    {name:'R2-neutral',effective:get(2,0),expected:0},{name:'R3-neutral',effective:get(3,0),expected:0},
    {name:'R3-starT4',effective:get(3,4),expected:20},{name:'R2-starT7',effective:get(2,7),expected:20},
    {name:'R2-star-seal',effective:get(2,0,true),expected:20},{name:'R4-stored19',effective:sg.effectiveGuardianProgression({...state,realmIndex:4},{...own,natalGuLevel:19}),expected:19},
    {name:'R10-owned-rank3',effective:sg.effectiveGuardianProgression({...state,realmIndex:10},{...own,rank:3}),expected:0}];
  for(const t of accessTests)green(t.name,t.effective.guLevel===t.expected);
  // Widening the first catch can waste a scarce root on a soon-vanishing phase.
  // Native projectile/part identity and phase change are synthetic fixtures; only the ledger runs real M4.
  const qh=(profile:string,skip:boolean)=>{
    const n=c1profile('qihai_laozu',profile),l=ledger(L,n);
    const first=skip?'HELD':offer(l,n,100,2.35,'p0','outer-first').res;assert(l.enterPhase('p1',101));
    const second=offer(l,n,104,2.0,'p1','useful-second').res;
    const norm=(v:any)=>v==='HELD'?v:v.accepted?'ACCEPTED':v.rejection;
    return {first:norm(first),second:norm(second),firstDelivery:0,
      // The first core moved phases before arrival. For the second, a same-phase synthetic hit at 110 is stipulated.
      usefulDeliveries:second.accepted?1:0};
  };
  const twoCasts=(profile:string,holdOuter:boolean)=>{
    const n=c1profile('zi_shan',profile),l=ledger(L,n);
    // Two visible, interruptible sources, distinct immutable casts, no blocked path. Accepted outer
    // cast is useful locally, not the designated second. Independent ordinary cooldown would further
    // restrict the same actor; transport returns FAMILY_LOCK first regardless.
    const norm=(v:any)=>typeof v==='string'?v:v.accepted?'ACCEPTED':v.rejection;
    const first=holdOuter?'HELD':offer(l,n,272,5.3,'p0','other-live-cast').res;
    const second=offer(l,n,300,4.9,'p0','designated-live-cast').res;
    return {first:norm(first),second:norm(second),designatedCancellations:Number(second.accepted)};
  };
  const competingCasts={g0FirstEligible:twoCasts('G0',false),g20FirstEligible:twoCasts('G20',false),g20Prioritize:twoCasts('G20',true)};
  green('F165RangeExtensionCanSpendBeforePriorityCast',competingCasts.g0FirstEligible.first==='RANGE'&&competingCasts.g0FirstEligible.second==='ACCEPTED'&&
    competingCasts.g20FirstEligible.first==='ACCEPTED'&&competingCasts.g20FirstEligible.second==='FAMILY_LOCK'&&competingCasts.g20Prioritize.second==='ACCEPTED');
  const trap={g0Greedy:qh('G0',false),g20Greedy:qh('G20',false),g20Wait:qh('G20',true)};
  green('noUniversalOneTap',trap.g0Greedy.first==='RANGE'&&trap.g0Greedy.second==='ACCEPTED'&&trap.g20Greedy.first==='ACCEPTED'&&trap.g20Greedy.second==='FAMILY_LOCK'&&trap.g20Wait.second==='ACCEPTED');
  for(const k of ['G0','G20']){
    const n=c1profile('zi_shan',k),l=ledger(L,n),x=offer(l,n,285,n.maxRangeWorld);
    green(k+'singleRoot',x.res.accepted&&l.consumeTicket(x.req).rejection==='SPENT');
    green(k+'closeExclusive',offer(ledger(L,n),n,285,1,'p0','late',1,286).res.rejection==='OUTSIDE_WINDOW');
    green(k+'noWallBypass',offer(ledger(L,n),n,285,1,'p0','obstructed',1,285,{targets:[{uid:'a0',hp:1,phaseID:'p0',distance:1,lineOfSight:false,hit:true}]}).res.rejection==='MISS');
    green(k+'noDerived',offer(ledger(L,n),n,285,1,'p0','derived',1,285,{origin:'derived'}).res.rejection==='DERIVED');
    const distinct=offer(l,n,286,1,'p0','distinct').res;green(k+'lock',distinct.rejection==='FAMILY_LOCK');
  }
  const result={source:{designSHA:DESIGN,codex2SHA:M4,srcTree:M4TREE,inputSHA256:designs,productionModulesRead:seen.size},
    methodology:{hz:120,seeds,schemeIConstantClaims:claims,priceUnit:'H=1 comparison, not absolute character DPS',
      arms:['ownedR0-G0','ownedR4-G0','ownedR4-G20'],practiceRuns:anchors.reduce((s,x)=>s+x.trial.arms.reduce((i,a)=>i+a.runs.length,0),0),
      designGridInterpretation:'deterministic near-edge eligible contact counts, not a distribution, pass rate, DPS or win probability; for F65/F600 test independent impact timestamp, not manual red-circle input',
      independentBranch:'M4 implements pricing, legacy guardian progression and trial; individual V15 G0/G20 and exam producers not wired'},
    anchors,controls:{all15IsolatedRadiusProfiles:allRanges,thumbprint:keys,accessTests,antiGreedy:trap,competingCasts,checks}};
  assert.equal(result.methodology.practiceRuns,45);
  const expected=JSON.stringify(result,null,2)+'\n';
  if(process.argv.slice(2).join(' ')==='--check'){assert.equal(readFileSync(D+'r16-balance-sensitivity.json','utf8'),expected,'checked-in results differ');console.log('PASS 5 anchors / 15 profile pairs / '+result.methodology.practiceRuns+' M4 practice fights / '+anchors.reduce((s,x)=>s+x.geometry.trials,0)+' paired candidate geometry cells / '+Object.keys(checks).length+' controls. '+digest(expected));}
  else {assert.equal(process.argv.length,2,'usage: node r16-balance-sensitivity.ts [--check]');process.stdout.write(expected);}
}finally{hooks.deregister();}
