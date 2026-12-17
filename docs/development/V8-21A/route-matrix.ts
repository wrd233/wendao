import assert from 'node:assert/strict';
import { nextAction } from '@v821a-decision';
import { DAO_LADDER } from '@v821a/src/data/daoLadder';
import * as quest from '@v821a/src/engine/questEngine';
import { storyGoalRoute, sideQuestRoute } from '@v821a/src/components/layout/sceneRouting';
import { sheetForGuide } from '@v821a/src/components/layout/sheetRouting';
import { createInitialState, serializeSave, parseSave } from '@v821a/src/engine/saveEngine';
import { cultivationGoal } from '@v821a/src/engine/attentionEngine';
import { createStarterCaveGrid } from '@v821a/src/engine/caveGrid';
import { MAIN_QUEST, STORY_CHAPTERS, STORY_GOAL_DETAILS, type StoryGoal } from '@v821a/src/data/mainQuest';
import { REALMS } from '@v821a/src/data/realms';
import { SIDE_QUESTS } from '@v821a/src/data/sideQuests';
const now = 1780000000000;
Date.now = () => now;
const typedRoute = Reflect.get(quest, 'storyProgressRoute') as typeof storyGoalRoute | undefined;
const route = typedRoute ?? storyGoalRoute;
const realm = (i: number) => ({
  ...createInitialState(now), realmIndex:i, unlockedSystems:[...REALMS[i].unlocksSystems],
  ...(i>=2 ? {caveGrid:createStarterCaveGrid(5,now)} : {})
});
const profiles={
  new:realm(0), beforeFoundation:realm(1), foundation:realm(2), beforeGold:realm(3),
  gold:realm(4), nascent:realm(5), deity:realm(6), late:realm(10), immortal:realm(11),
  secondLife:{...realm(0),reincarnationCount:1, mainQuest:{meditate:'claimed' as const},
    everDaoTiers:{gear_soul:3,cave_world:3,alchemy_sage:3}},
  richLate:{...realm(11),qi:8e9,spiritStones:4e7,spirit:5e4,realmSubStage:2,bestTowerWave:110,ascensionCount:1},
};
const ids: StoryGoal[] = [...new Set([...MAIN_QUEST.map(x=>x.id), ...STORY_CHAPTERS.flatMap(x=>x.goals)])];
assert.equal(ids.length,49);
const rows = [];
for (const [profile,input] of Object.entries(profiles)) {
  const state=parseSave(serializeSave(input, now),now);
  assert(state);
  for(const id of ids) {
    const [current,required]=quest.storyGoalProgress(state,id);
    const desc=MAIN_QUEST.find(x=>x.id===id) ?? STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS];
    const r=route(state,id);
    const legacy=storyGoalRoute(state,id);
    assert(Number.isFinite(current) && required>0 && r.system);
    const target = {kind:'goal', id} as const;
    const decision = nextAction?.(state,{source:'chapter',target});
    if (decision) {
      assert.deepEqual(nextAction(state,{source:'home',target}).primary,decision.primary,
        'explicit target must not change with scene: '+profile+'/'+id);
      assert.deepEqual(nextAction(state,{source:'offline',target,summary:null}).primary,decision.primary,
        'explicit target must not change on return: '+profile+'/'+id);
      if (decision.primary?.status==='complete') assert.equal(decision.primary.anchor,null);
    }
    rows.push({profile,id,realm:state.realmIndex,current,required,complete:current>=required,
      legacyButtonProjected:current<required&&state.unlockedSystems.includes(desc.system),
      route:r, routeSystemOpen:state.unlockedSystems.includes(r.system),
      legacy, legacySheet:sheetForGuide(legacy),
      chapterIds:STORY_CHAPTERS.filter(x=>x.goals.includes(id)).map(x=>x.id),
      decision:decision ? {primary:decision.primary,focus:decision.focus} : null, dom:'not-inferred'});
  }
}
assert.equal(rows.length,539);
const sword={...realm(3),realmSubStage:2,bestTowerWave:30,qi:2e7,spirit:1000,spiritStones:4000};
const exhausted={...realm(2),bestTowerWave:5,imprintedSweepWave:5};
const controls=[
  ['swordAlreadyReady',sword,'golden_core'],
  ['needTowerBeforeImprint',exhausted,'imprint_ten'],
  ['canImprintTen',{...exhausted,bestTowerWave:10},'imprint_ten'],
  ['alreadyImprintedTen',{...exhausted,bestTowerWave:10,imprintedSweepWave:10},'imprint_ten'],
  ['rankZeroStockedSect',{...realm(6),spiritStones:20000},'found_sect'],
] as const;
assert(cultivationGoal(sword).ready,'sword-proof control must actually be ready');
assert.equal(quest.storyGoalProgress(exhausted,'imprint_ten')[0],5);
assert.equal(quest.storyGoalProgress({...exhausted,bestTowerWave:10,imprintedSweepWave:10},'imprint_ten')[0],10);
const special=controls.map(([id,state,goal])=>({id,goal,progress:quest.storyGoalProgress(state,goal),
  route:route(state,goal),browserLegacyRoute:storyGoalRoute(state,goal),cultivation:cultivationGoal(state)}));
const dao = Object.keys(DAO_LADDER).map(id=>({
  id, statuses: Object.entries(profiles).map(([profile,state])=>({
    profile, decision: nextAction?.(state,{source:'chapter',target:{kind:'dao',id}})?.primary ?? null,
  })), dom:'not-inferred',
}));
const sides=SIDE_QUESTS.map(side=>({id:side.id,metric:side.metric,
  view:quest.sideQuestView(profiles.deity).find(x=>x.id===side.id),
  route:sideQuestRoute(profiles.deity,side.metric),decision:nextAction?.(profiles.deity,{source:'chapter',target:{kind:'side',id:side.id}})?.primary ?? null,dom:'not-inferred'}));
// Independent parity samples: route selection may improve, the production
// cultivation gates themselves must not get easier/harder in this lane.
const gates = REALMS.flatMap((r,i)=>[0,1,2].flatMap(stage=>[0,.4,1,1.5].map((factor,j)=>{
  const state={...realm(i),realmSubStage:stage, qi:(r.breakthroughReq?.qi ?? 0)*factor,
    spirit:500*j, spiritStones:10000*j, bestTowerWave:[0,5,30,60][j], abyssBestWave:[0,101,130,160][j]};
  const g=cultivationGoal(state);
  return {realm:i,stage,factor,ready:g.ready,minor:g.minor,ascension:g.requiresAscension,
    gates:g.gates.map(x=>[x.id,x.current,x.required]),trial:g.trialGate?.id ?? null};
})));
console.log(JSON.stringify({gates,engine:typedRoute?'candidate':'baseline',counts:{goals:ids.length,profiles:Object.keys(profiles).length,rows:rows.length,
  fixed:MAIN_QUEST.length,chapters:STORY_CHAPTERS.length,side:sides.length,dao:dao.length,typedRows:rows.filter(x=>x.decision).length},rows,special,sides,dao},null,2));
