/** Run the demonstration via node docs/development/V8-21A/verify-contract.mjs. No store writes unless caller explicitly uses confirm. */
import assert from 'node:assert/strict';
import type { GameState } from '../../../src/types/game';
import { REALMS } from '../../../src/data/realms';
import { nextAction, type NextQuery } from '../../../src/engine/nextAction';
import { previewChapterReward } from '../../../src/engine/chapterRewards';
import type { GameActions } from '../../../src/store/worldStore';
import { createInitialState } from '../../../src/engine/saveEngine';

export function inspectThreeEntrances(state: GameState) {
  return {
    home: nextAction(state, {source:'home',tracking:state.tracking}),
    chapter: nextAction(state, {source:'chapter',target:{kind:'chapter',id:'awakening'}}),
    offline: nextAction(state, {source:'offline',summary:state.pendingOfflineSummary}),
  };
}

export function prepareMercyChoice(state: GameState, epoch: number,
  settle: GameActions['settleQuestReward']) {
  const request = {kind:'chapter',id:'awakening',choice:'mercy'} as const;
  return {
    quote: previewChapterReward(state, request.id, request.choice),
    // UI invokes only on a deliberate confirming click. No preselected alternative.
    confirm: () => settle(request,epoch),
  };
}

function check() {
  const state={...createInitialState(1780000000000),realmIndex:2,bestTowerWave:5,imprintedSweepWave:5,
    unlockedSystems:[...REALMS[2].unlocksSystems]};
  const query: NextQuery = {source:'chapter',target:{kind:'goal',id:'imprint_ten'}};
  const need=nextAction(state,query);
  assert.equal(need.primary?.reason,'needs-tower-record');
  assert.equal(need.primary?.anchor,'tower-enter');
  assert.equal(need.focus,'unverified');
  assert.equal(nextAction(state,{...query,mounted:{system:'combat',anchors:[]}}).focus,'not-mounted');
  const can=nextAction({...state,bestTowerWave:10},query);
  assert.equal(can.primary?.anchor,'tower-imprint');
  const done=nextAction({...state,bestTowerWave:10,imprintedSweepWave:10},query);
  assert.equal(done.primary?.status,'complete');
  assert.equal(done.primary?.anchor,null);
  assert.equal(nextAction(state,{source:'home',tracking:'off'}).primary,null);
  assert.equal(inspectThreeEntrances(state).offline.offline?.source,'unrecorded');
  console.log('contract: tiered imprint, real focus probe, free tracking, missing return receipt');
}
check();
