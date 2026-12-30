import { describe, expect, it } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../../saveEngine';
import { collectRelics } from '../../equipmentCollection';
import { equipRelicSlot } from '../../gearSetEngine';
import { calculateOfflineProgress } from '../../offlineEngine';
import { grantTreasure } from '../../gachaEngine';
import { grantCombatTechniqueMastery } from '../../gearDepthEngine';
import { readCraftFacts, readPersonMethods, observeMastery, readV21OriginalFacts, openV21Laboratory, registerV21Object,
  previewChange, confirmChange, participantForBattle, observeRedemption, observeRiteStep, observeRiteStart, interruptRite,
  restoreIdentity, serializeIdentity } from './index';
import { makeRiteFixture, choose, chooseNine, createNineStormRun, hero, ok, wood, woodObject } from '../../../../docs/development/V8-22B/identity/rites';
import type { Ledger } from './index';

describe('isolation: V21 facts are NOT original-object biography',()=>{
  it('reads all 49 registered species, preserves actual ownership/known effects, leaves old encounters unknown',()=>{
    const s=createInitialState(123);
    const raw=serializeSave(s,123),facts=readV21OriginalFacts(s);
    expect(facts).toHaveLength(49);expect(new Set(facts.map(x=>x.speciesId)).size).toBe(49);
    expect(facts.find(x=>x.speciesId===wood)).toMatchObject({owned:true,seen:true,worn:'weapon',natal:false,
      instanceFromV21:null,stormHistoryFromV21:null});
    expect(facts.filter(x=>x.owned)).toHaveLength(1);
    expect(serializeSave(s,123)).toBe(raw); expect(parseSave(raw,123)?.schemaVersion).toBe(21);
  });
  it('rejects unauthorized lab funds, starter replica and duplicated or inflated observations',()=>{
    const s=createInitialState(123);
    expect(()=>openV21Laboratory(s,'s',hero,'archive',{stones:76,essence:0})).toThrow();
    let l=openV21Laboratory(s,'s',hero);
    const arg={objectId:woodObject,speciesId:wood,receipt:'witness-1',from:'starter' as const};
    l=ok(registerV21Object(l,null,s,arg));
    expect(registerV21Object(l,null,s,arg)).toMatchObject({ok:true,duplicate:true});
    expect(registerV21Object(l,s,s,{...arg,objectId:'new',from:'acquisition'}).ok).toBe(false);
    expect(registerV21Object(l,null,s,{...arg,objectId:'new',receipt:'guess'}).ok).toBe(false);
    expect(registerV21Object(l,null,{...s,starterReplicaIds:[wood]},arg).ok).toBe(false);
  });
  it('untraced phantom cannot import biography; type-specific redemption gets a new body; no duplicate copy',()=>{
    const s={...createInitialState(123),phantomRelicIds:[wood]};
    let l=openV21Laboratory(s,'s',hero);
    l=ok(registerV21Object(l,null,s,{objectId:'r',speciesId:wood,receipt:'promise-from-v21',from:'observed-now'}));
    const after={...s,...grantTreasure(s,{kind:'relic',itemId:wood,rarity:'rare'}).nextState};
    expect(observeRedemption(l,s,after,'r','receipt').ok).toBe(false);
    l=ok(observeRedemption(l,s,after,'r','receipt','body#2'));
    expect(readCraftFacts(l,'r')).toMatchObject({phase:'absent',holder:null});
    expect(readCraftFacts(l,'body#2')).toMatchObject({phase:'body',scars:[],thunderSources:[]});
    expect(observeRedemption(l,s,after,'r','receipt','body#2')).toMatchObject({ok:true,duplicate:true});
  });
  it('collection is not practice; an unchanged value or shared vault cannot teach tether',()=>{
    const s=createInitialState(123),held={...s,...collectRelics(s,['relic_silk_sword']),swordVaultLevel:8,
      equippedTechniques:['tech_qingyun_sword'],mainTechniqueId:'tech_qingyun_sword'};
    let l=openV21Laboratory(held,'s',hero);
    l=ok(registerV21Object(l,s,held,{objectId:'silk1',speciesId:'relic_silk_sword',receipt:'silk-award',from:'acquisition'}));
    expect(observeMastery(l,held,held,'tech_qingyun_sword','fake','silk1').ok).toBe(false);
    const main={...held,...grantCombatTechniqueMastery(held,120)};
    l=ok(observeMastery(l,held,main,'tech_qingyun_sword','used-wood','silk1'));
    expect(readPersonMethods(l,hero)).toEqual(['tech_qingyun_sword']);
    const before={...held,...equipRelicSlot(held,'weapon','relic_silk_sword')}, after={...before,...grantCombatTechniqueMastery(before,120),daoEvidence:{...before.daoEvidence,combatMastery:{tech_qingyun_sword:240}}};
    l=ok(observeMastery(l,before,after,'tech_qingyun_sword','used-silk','silk1'));
    expect(readPersonMethods(l,hero)).toContain('silk-tether');expect(readPersonMethods(l,'apprentice')).toEqual([]);
  });
});

describe('real source edges: realm, paid refining, ascension remain distinct',()=>{
  it.each(['breakthrough','refinery','ascension'] as const)('passes %s with native guards; checkpoint roundtrip and duplicate delivery count once',kind=>{
    const r=makeRiteFixture(wood,kind,{withReload:true});
    expect(r.rows).toHaveLength(9);expect(r.midway).not.toBeNull();expect(r.ledger.evidence).toHaveLength(1);
    expect(r.ledger.evidence[0]).toMatchObject({kind,object:woodObject,choice:'open'});expect(r.ledger.completed[0].strikes).toBe(9);
    expect(readCraftFacts(r.ledger,woodObject)?.thunderSources).toEqual([]);
    if(kind==='refinery')expect(r.paid).toBe(13600);
    if(kind==='ascension')expect(r.game.ascensionCount).toBe(1);
    const side=restoreIdentity(r.midway!.sidecar,r.ledger.header.scope)!;
    expect(parseSave(r.midway!.v21)).not.toBeNull();expect(side.active?.strike).toBe(2);
    expect(restoreIdentity(r.midway!.sidecar,'some-other-game')).toBeNull();
  });
  it.each(['breakthrough','refinery','ascension'] as const)('failed %s logs a loss, not a deferred entitlement',kind=>{
    const r=makeRiteFixture(wood,kind,{fail:true});
    expect(r.ledger.completed).toMatchObject([{result:'failure',qualified:false}]);expect(r.ledger.evidence).toEqual([]);
  });
  it('offline/a closing screen cannot choose thunder; an unknown completion is never inferred',()=>{
    const r=makeRiteFixture(wood,'refinery',{mode:'offline',withReload:true});
    expect(r.ledger.completed[0].result).toBe('success');expect(r.ledger.evidence).toHaveLength(0);
    const automated=makeRiteFixture(wood,'refinery',{mode:'auto'});
    expect(automated.ledger.evidence.map(s=>s.choice)).toEqual(['open']);
    const begin=restoreIdentity(r.midway!.sidecar,r.ledger.header.scope)!;
    const stop=ok(interruptRite(begin,begin.header.scope,r.attempt));expect(stop.evidence).toHaveLength(0);
    const offline=calculateOfflineProgress(r.started,300);
    expect(observeRiteStart(stop,r.game,{...r.started,...offline.nextState},{scope:stop.header.scope,attempt:'invented',kind:'refinery',objectId:woodObject}).ok).toBe(false);
  });
  it('switching equipment before the terminal edge disqualifies a sword, including a switch back',()=>{
    const r=makeRiteFixture(wood,'breakthrough',{withReload:true});
    const l=restoreIdentity(r.midway!.sidecar,r.ledger.header.scope)!,s=parseSave(r.midway!.v21)!;
    const off={...s,...equipRelicSlot(s,'weapon',null)};
    const ctx={scope:l.header.scope,attempt:r.attempt,kind:'breakthrough' as const,mode:'foreground' as const};
    const n=ok(observeRiteStep(l,s,off,ctx));
    expect(n.active?.continuous).toBe(false);
    expect(ok(observeRiteStep(n,off,s,ctx)).active?.continuous).toBe(false);
    const unrelated={...s,tribulation:{...s.tribulation!,strike:6}};
    expect(observeRiteStep(l,unrelated,s,ctx).ok).toBe(false);
  });
});
describe('identity, authorization, and atomic explicit choices',()=>{
  const take=(l:Ledger,o=woodObject,r='attempt-1')=>previewChange(l,hero,'take',{kind:'take',rite:r,object:o});
  const req=(l:Ledger)=>({scope:l.header.scope,who:hero,deliberate:true});
  it('stale/tampered preview, wrong scope, no confirmation, failed write and retry cannot debit twice',()=>{
    const {ledger:l}=makeRiteFixture(),q=take(l),before=serializeIdentity(l);
    for(const r of [confirmChange(l,q,{...req(l),deliberate:false}),confirmChange(l,q,{...req(l),scope:'another'}),
      confirmChange(l,{...q,essence:0},req(l)),confirmChange(l,q,req(l),()=>false),confirmChange(l,q,req(l),()=>{throw Error();})]){
      expect(r.ok).toBe(false);expect(r.ledger).toBe(l);
    }
    const changed=choose(l,'name',{kind:'rename',object:woodObject,name:'候潮'});expect(confirmChange(changed,q,req(l)).ok).toBe(false);
    const n=ok(confirmChange(l,q,req(l),()=>true)); expect(n.budget).toEqual({stones:38,essence:14});
    expect(confirmChange(n,q,req(n))).toMatchObject({ok:true,duplicate:true});expect(serializeIdentity(l)).toBe(before);
    expect(confirmChange(n,{...q,op:{kind:'decline',object:woodObject,rite:'attempt-1'}},req(l)).ok).toBe(false);
  });
  it('loans, returning, gifting, same-kind new body, changed form and real holder keep an irreversible loss preview',()=>{
    const r=makeRiteFixture(); let l=ok(confirmChange(r.ledger,take(r.ledger),req(r.ledger)));
    l=choose(l,'name',{kind:'rename',object:woodObject,name:'候潮'});l=choose(l,'bond',{kind:'bind',object:woodObject});
    const loan=choose(l,'loan',{kind:'loan',object:woodObject,to:'pupil'});
    expect(participantForBattle(loan,r.game,woodObject,hero)).toBe(false);
    expect(previewChange(loan,'pupil','sink',{kind:'reshape',object:woodObject,form:'crucible'}).allowed).toBe(false);
    l=choose(loan,'back',{kind:'return',object:woodObject},'pupil');
    expect(readCraftFacts(l,woodObject)?.soulboundTo).toBe(hero);
    const q=previewChange(l,hero,'reshape',{kind:'reshape',object:woodObject,form:'crucible'});
    expect(q.loses).toContain('shape-specific-triggers:'+wood);
    l=ok(confirmChange(l,q,req(l)));
    expect(readCraftFacts(l,woodObject)).toMatchObject({form:'crucible',scars:['attempt-1'],thunderSources:['attempt-1'],activeThunderSources:[]});
    expect(previewChange(l,hero,'gift',{kind:'gift',object:woodObject,to:'pupil'}).allowed).toBe(false);
    l=choose(l,'release',{kind:'unbind',object:woodObject});l=choose(l,'gift',{kind:'gift',object:woodObject,to:'pupil'});
    const noWood={...r.game,ownedRelics:r.game.ownedRelics.filter(x=>x!==wood)},newSword={...noWood,...collectRelics(noWood,[wood])};
    l=ok(registerV21Object(l,noWood,newSword,{objectId:'new',speciesId:wood,receipt:'distinct-award',from:'acquisition'}));
    expect(readCraftFacts(l,woodObject)).toMatchObject({name:'候潮',owner:'pupil',scars:['attempt-1']});
    expect(readCraftFacts(l,'new')).toMatchObject({owner:hero,scars:[],thunderSources:[]});
  });
  it('two policies have different deliberate undo and cross-life consequences; no time-based expiry',()=>{
    const a=makeRiteFixture().ledger,b=makeRiteFixture(wood,'refinery',{policy:'life-vow'}).ledger;
    const old=choose(a,'defer',{kind:'defer',object:woodObject,rite:'attempt-1'});
    const kept=choose(old,'rebirth',{kind:'life',carry:[woodObject]});
    expect(kept.evidence[0].choice).toBe('later');
    const q=previewChange(b,hero,'rebirth',{kind:'life',carry:[woodObject]});expect(q.loses).toContain('opportunity:attempt-1');
    expect(ok(confirmChange(b,q,req(b))).evidence[0].choice).toBe('lapsed');
    const incorporated=ok(confirmChange(b,take(b),req(b)));
    expect(choose(incorporated,'undo',{kind:'undo',object:woodObject,rite:'attempt-1'}).budget).toEqual(b.budget);
    expect(previewChange(choose(a,'decline',{kind:'decline',object:woodObject,rite:'attempt-1'}),hero,'undo',
      {kind:'undo',object:woodObject,rite:'attempt-1'}).allowed).toBe(false);
  });
  it('nine different ordinary trials across real inheritance/redemption; nine strikes each, zero/middle/all keep exact provenance',()=>{
    const r=createNineStormRun();
    expect(r.ledger.evidence).toHaveLength(9);expect(r.ledger.completed.every(x=>x.strikes===9&&x.qualified&&x.kind==='breakthrough')).toBe(true);
    expect(new Set(r.ids).size).toBe(9);expect(new Set(r.ledger.evidence.map(s=>s.life)).size).toBe(3);
    for(const mask of [0,16,511]){
      const l=chooseNine(r.ledger,mask),f=readCraftFacts(l,woodObject)!;
      expect(f.scars).toEqual(r.ids);expect(f.thunderSources).toEqual(r.ids.filter((_,i)=>mask&(1<<i)));
      expect(restoreIdentity(serializeIdentity(l),l.header.scope)).toEqual(l);
    }
  });
});

describe('host handoff and the deliberately unbounded event stream',()=>{
  it('a second name for the very same recorded start edge does not create a tenth or a second chance',()=>{
    const r=makeRiteFixture();
    const fork=observeRiteStart(r.ledger,r.before,r.started,{scope:r.ledger.header.scope,kind:'refinery',attempt:'duplicate-under-a-new-key',objectId:woodObject});
    expect(fork).toMatchObject({ok:false,reason:'observed-start-already-consumed'});
  });
  it('rejects changed native slot, native gift, insufficient allocation and stale epoch at confirmation, not just on initial preview',async()=>{
    const r=makeRiteFixture(),{previewLiveChange,confirmLiveChange}=await import('./confirmation');
    const session={scope:r.ledger.header.scope,who:hero,epoch:401};
    const q=previewLiveChange(r.ledger,r.game,session,'take-on-live',{kind:'take',object:woodObject,rite:r.attempt});
    expect(q.quote.allowed).toBe(true);
    expect(confirmLiveChange(r.ledger,{...r.game,...equipRelicSlot(r.game,'weapon',null)},session,q,true).ok).toBe(false);
    expect(confirmLiveChange(r.ledger,{...r.game,ownedRelics:[]},session,q,true).ok).toBe(false);
    expect(confirmLiveChange(r.ledger,r.game,{...session,epoch:402},q,true).ok).toBe(false);
    const l=ok(confirmLiveChange(r.ledger,r.game,session,q,true));
    expect(confirmLiveChange(l,r.game,session,q,true)).toMatchObject({ok:true,duplicate:true});
    const thin=openV21Laboratory(r.game,'empty',hero);
    expect(thin.budget).toEqual({stones:0,essence:0});
  });
  it('keeps the real disciple keepsake and later visit separate from a new same-type V21 draw',async()=>{
    const {giftAcrossLives}=await import('../../../../docs/development/V8-22B/identity/rites');
    const r=makeRiteFixture(),l=choose(r.ledger,'absorb',{kind:'take',object:woodObject,rite:r.attempt});
    const g=giftAcrossLives(l,r.game,woodObject);
    expect(g.proof.oldHolder).toMatchObject({owner:g.pupil,scars:[r.attempt],activeThunderSources:[r.attempt]});
    expect(g.proof.afterVisit?.uid).toBe(g.receipt.uid);
    expect(g.proof.otherOriginal).toMatchObject({owner:hero,scars:[],thunderSources:[]});
    expect(parseSave(g.v21AfterVisit)?.lives?.history.flatMap(h=>h.students).find(p=>p.id===g.pupil)?.gift?.uid).toBe(g.receipt.uid);
    expect(restoreIdentity(g.sidecarAfter,l.header.scope)).toEqual(g.ledger);
  });
  it('the tenth is another actual rite; 9 is neither a mandatory quest nor an absorption cap',async()=>{
    const {performRite,prepareWorld}=await import('../../../../docs/development/V8-22B/identity/rites');
    const r=createNineStormRun(),l=chooseNine(r.ledger,511);
    const tenth=performRite(prepareWorld(r.game,'breakthrough',3),l,woodObject,wood,'storm-10',{kind:'breakthrough',guard:'manual'});
    expect(tenth.ledger.evidence).toHaveLength(10);
    expect(readCraftFacts(tenth.ledger,woodObject)?.thunderSources).toHaveLength(9);
    const accepted=choose(tenth.ledger,'take-10',{kind:'take',object:woodObject,rite:'storm-10'});
    expect(readCraftFacts(accepted,woodObject)?.thunderSources).toHaveLength(10);
  });
});

it('a protagonist V21 slot cannot prove that the pupil was the combatant or lend a finished sword by lookup',()=>{
  const r=makeRiteFixture(),l=choose(r.ledger,'gift',{kind:'gift',object:woodObject,to:'pupil'});
  expect(participantForBattle(l,r.game,woodObject,'pupil')).toBe(false);
  expect(participantForBattle(l,r.game,woodObject,hero)).toBe(false);
  const loan=choose(l,'pupils-consent',{kind:'loan',object:woodObject,to:hero},'pupil');
  expect(participantForBattle(loan,r.game,woodObject,hero)).toBe(true);
  expect(previewChange(loan,hero,'query-not-permission',{kind:'take',object:woodObject,rite:r.attempt}).allowed).toBe(false);
});

it('after an explicit crossing it refuses a past-life start replay even with a fresh caller key; the game has no trustworthy implicit account ID',()=>{
  const r=makeRiteFixture(wood,'refinery');
  const next=choose(r.ledger,'cross',{kind:'life',carry:[woodObject]});
  expect(observeRiteStart(next,r.before,r.started,{scope:next.header.scope,kind:'refinery',attempt:'old-world-rewrapped',objectId:woodObject}).ok).toBe(false);
});

it('V21 lightning registrations may be live on a ZERO-thunder original; disabling native sources leaves none; diagnostics do not emit a shot',async()=>{
  const {splitThunderSources}=await import('./sourceSplit');
  const r=makeRiteFixture();
  const independent={...r.game,equippedTechniques:['tech_qingyun_sword'],
    relicInscriptions:{[wood]:{id:'storm_etch',tierId:'silver'}}};
  const seen=splitThunderSources(independent,r.ledger,hero,woodObject);
  expect(seen.laboratory).toEqual([]);expect(seen.actuallyFired).toBeNull();
  expect(seen.derivedRegistrations.some(x=>x.effect==='crit_spawn_thunder')).toBe(true);
  expect(seen.derivedRegistrations.some(x=>x.effect==='inscribed_thunder')).toBe(true);
  const quiet={...r.game,equippedTechniques:[],relicInscriptions:{}};
  const isolated=splitThunderSources(quiet,r.ledger,hero,woodObject);
  expect(isolated.derivedRegistrations).toEqual([]);expect(isolated.laboratory).toEqual([]);
  const charged=choose(r.ledger,'take',{kind:'take',object:woodObject,rite:r.attempt});
  const after=splitThunderSources(quiet,charged,hero,woodObject);
  expect(after.derivedRegistrations).toEqual([]);expect(after.laboratory).toEqual([r.attempt]);
});
