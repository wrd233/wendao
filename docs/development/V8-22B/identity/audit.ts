import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createInitialState,parseSave,serializeSave} from '../../../../src/engine/saveEngine';
import { readV21OriginalFacts, splitThunderSources, readCraftFacts, readPersonMethods, restoreIdentity, serializeIdentity, registerV21Object,
  previewChange, openV21Laboratory } from '../../../../src/engine/natalCraft/identity';
import { makeRiteFixture, createNineStormRun, chooseNine, choose, ok, giftAcrossLives, practiceSilk, hero, wood, woodObject } from './rites';
import {runOldGearJourney,silk,blade} from '../equipment/old-journey';
const hash=(o:unknown)=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
export function runIdentityAudit(){
  const r=createNineStormRun(), base=restoreIdentity(serializeIdentity(r.ledger),r.ledger.header.scope)!;
  assert.deepEqual(base,r.ledger);const matrix=[];
  assert.equal(base.evidence.length,9);
  for(let mask=0;mask<512;mask++){
    const a=chooseNine(base,mask),b=chooseNine(base,mask,true),f=readCraftFacts(a,woodObject)!;
    const ids=r.ids.filter((_,i)=>(mask&(1<<i))!==0);
    assert.deepEqual(f.thunderSources,ids);
    assert.deepEqual(f,readCraftFacts(b,woodObject));
    assert.equal(new Set(f.scars).size,9);assert.equal(a.evidence.filter(s=>s.choice==='declined').length,9-ids.length);
    assert.equal(a.budget.essence+ids.length,base.budget.essence);
    assert.equal(a.budget.stones+2*ids.length,base.budget.stones);
    assert.deepEqual(restoreIdentity(serializeIdentity(a),base.header.scope),a);
    matrix.push({mask,sourceIds:ids,declined:9-ids.length,owner:f.owner,essenceRemaining:a.budget.essence,
      stonesRemaining:a.budget.stones,itemDigest:hash(f)});
  }
  assert.equal(new Set(matrix.map(m=>m.itemDigest)).size,512);
  const immediate=chooseNine(base,16),deferred=base.evidence.reduce((l,s)=>choose(l,'wait:'+s.rite,
    {kind:'defer',object:s.object,rite:s.rite}),base);
  const decided=chooseNine(restoreIdentity(serializeIdentity(deferred),base.header.scope)!,16);
  assert.deepEqual(readCraftFacts(immediate,woodObject),readCraftFacts(decided,woodObject));
  const statuses=[];
  for(const kind of ['breakthrough','refinery','ascension'] as const)for(const fail of [false,true]){
    const s=makeRiteFixture(wood,kind,{fail,withReload:true});
    statuses.push({kind,requested:fail?'unprotected':'manual-guard',terminal:s.ledger.completed[0],actualStrikes:s.rows.length,paidStones:s.paid,
      costOfAllGuards:s.rows.map(x=>x.spirit),midV21:hash(s.midway!.v21),midEvidence:hash(s.midway!.sidecar)});
  }
  const archive=makeRiteFixture(),vow=makeRiteFixture(wood,'refinery',{policy:'life-vow'});
  const options=[archive,vow].map(f=>{
    const held=choose(f.ledger,'later',{kind:'defer',object:woodObject,rite:f.attempt});
    const summary={kind:'life' as const,carry:[woodObject]};
    const preview=previewChange(held,hero,'new-life',summary);
    const carried=choose(held,'new-life',summary);
    const selected=choose(f.ledger,'select',{kind:'take',object:woodObject,rite:f.attempt});
    const undo=previewChange(selected,hero,'undo',{kind:'undo',object:woodObject,rite:f.attempt});
    return {policy:f.ledger.header.policy,pendingAtDecision:held.evidence.map(x=>x.choice),explicitCrossLifeLosses:preview.loses,
      afterDeliberateCarry:carried.evidence.map(s=>s.choice),undoAllowed:undo.allowed,undoPrice:[undo.stones,undo.essence]};
  });
  const owed=runOldGearJourney(),ss={...owed.after,relicEssence:Math.max(15,owed.after.relicEssence)};
  let l=openV21Laboratory(ss,'identity-joined-control',hero,'archive',{stones:30,essence:15});
  l=ok(registerV21Object(l,null,owed.before,{objectId:woodObject,speciesId:wood,from:'observed-now',receipt:'known-wood'}));
  for(const id of [silk,blade]){
    const a=owed.acquisitions.find(x=>x.newRelicIds.includes(id))!;
    l=ok(registerV21Object(l,a.before,a.after,{speciesId:id,objectId:id,from:'acquisition',receipt:'floor:'+a.floor}));
  }
  l=choose(l,'old-binding',{kind:'bind',object:woodObject});
  const practice=practiceSilk(l,ss,silk);assert(readPersonMethods(practice.ledger,hero).includes('silk-tether'));
  const shared=createNineStormRun(practice.game,practice.ledger,woodObject);
  const one=chooseNine(shared.ledger,16),pupil=giftAcrossLives(one,shared.game,woodObject);
  assert.equal(pupil.proof.oldHolder?.owner,pupil.pupil);assert.equal(pupil.proof.oldHolder?.thunderSources.length,1);
  assert.equal(pupil.proof.otherOriginal?.scars.length,0);
  assert(parseSave(pupil.v21AfterGift));assert(parseSave(pupil.v21AfterVisit));
  const catalog=readV21OriginalFacts(parseSave(serializeSave(createInitialState(1000),1000),1000)!);
  return {summary:{types:catalog.length,rows:matrix.length,inputEvents:r.ids,countByType:r.ledger.completed.reduce((acc,x)=>{
    acc[x.kind]=(acc[x.kind]||0)+1;return acc;},{} as Record<string,number>),stableOriginal:woodObject,
    realNinePerEvent:r.actions.filter(a=>a.kind==='breakthrough').length,scars:9,distinctItemDigests:new Set(matrix.map(m=>m.itemDigest)).size,
    sequenceChecksum:hash(r.actions),matrixChecksum:hash(matrix),reversedOrderAndRestored:512,stablePolicyResults:options,
    sameHeroMastery:practice.proof,giftReceipt:pupil.receipt,variant:'cross-life plus witnessed fixed-candidate shadow redemption; prepared cultivation checkpoints'},
    matrix,statuses,policies:options,independentSources:{
      baseline:splitThunderSources({...r.game,equippedTechniques:[],relicInscriptions:{}},chooseNine(base,0),hero,woodObject),
      preexisting:splitThunderSources({...r.game,equippedTechniques:['tech_qingyun_sword'],relicInscriptions:{[wood]:{id:'storm_etch',tierId:'silver'}}},chooseNine(base,0),hero,woodObject),
      taken:splitThunderSources({...r.game,equippedTechniques:[],relicInscriptions:{}},immediate,hero,woodObject)},
    recordedInputs:r.actions,startingTypes:catalog,sidecarBefore:serializeIdentity(base),
    sidecarOne:serializeIdentity(immediate),sidecarAll:serializeIdentity(chooseNine(base,511)),sidecarNone:serializeIdentity(chooseNine(base,0)),
    pupil};
}
