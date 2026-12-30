/** W1-F: contrast only what the frozen game actually grants. No combat/time/RNG projection. */
import assert from 'node:assert/strict';
import { createInitialState } from '../../../../src/engine/saveEngine';
import { readArtifactAggregateBonuses, rollArtifactChoices } from '../../../../src/engine/reincarnationArtifactEngine';
import { DISCLOSURE_NODE_MAP as nodes } from '../../../../src/data/fiveDomainsContract';
import { STRONG_TUTORIALS } from '../../../../src/data/strongTutorials';
import { offlineReturnFacts } from '../../../../src/engine/offlineReturnEngine';
import { recoverOldDomainPatch } from '../../../../src/engine/prestigeEngine';
import { readFutureHorizonStations } from '../../../../src/engine/futureHorizonEngine';
const base = createInitialState(1704067200000, () => 0.375);
const identities = rollArtifactChoices(base, () => 0.375);
const firstChoice = identities.map(id => {
  const a = readArtifactAggregateBonuses({ ...base, reincarnationArtifacts: { owned: { [id]: 1 }, pendingChoices: [] } });
  return { id, stride: a.oldStageStride, oldStageDamage: a.oldStageDamageMult, allyLift: a.guardianRankLift };
});
assert.deepEqual(firstChoice.map(x=>x.stride),[1,5,1]);
assert.deepEqual(firstChoice.map(x=>x.oldStageDamage),[2.5,1,1]);
assert.deepEqual(firstChoice.map(x=>x.allyLift),[0,0,2]);
const hooks = (['core_tower_cultivation','tower_auto_push','gear_enhance_main','star_call_altar','gear_form_compare'] as const).map(id=>{
  const n=nodes[id], s=STRONG_TUTORIALS.find(t=>t.id===id);
  return {id,stage:n.unlockStage,realmIndex:n.unlockRealmIndex,gate:n.unlockKind,teaching:n.teachingTier,steps:s?.steps.length??0};
});
assert.deepEqual(hooks.map(x=>x.stage),[0,5,10,10,13]);
const stations=readFutureHorizonStations(base).map(({id,unlockStage})=>({id,unlockStage}));
const returnWithoutReceipt=offlineReturnFacts(base,null);
assert.equal(returnWithoutReceipt.source,'unrecorded');
assert.equal(returnWithoutReceipt.events,null);
assert.equal(returnWithoutReceipt.ledger,null);
assert.equal(recoverOldDomainPatch(base),null);
console.log(JSON.stringify({scope:'确定性源码探针；非自然通关、非真人分钟数。',clockMs:1704067200000,fixedRandom:0.375,hooks,firstChoice,stations,returnWithoutReceipt:returnWithoutReceipt.source,firstLifeRecoveryGranted:false},null,2));
