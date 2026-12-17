import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import expected from './fixtures/routes-expected.json';
import { MAIN_QUEST, STORY_CHAPTERS, type MainQuestId } from '../../../src/data/mainQuest';
import { SIDE_QUESTS } from '../../../src/data/sideQuests';
import { MERIDIAN_NODES } from '../../../src/data/meridians';
import { REALMS } from '../../../src/data/realms';
import { HIDDEN_PILLS } from '../../../src/data/pills';
import { IMMORTAL_TALENTS } from '../../../src/data/ascension';
import { LAWS } from '../../../src/data/laws';
import { FIRST_SECT_VEIN } from '../../../src/data/sect';
import { TECHNIQUES } from '../../../src/data/relicsAndTechniques';
import { seededRandom } from '../../../src/utils/random';
import { createInitialState, parseSave, serializeSave, SAVE_KEY } from '../../../src/engine/saveEngine';
import { createStarterCaveGrid } from '../../../src/engine/caveGrid';
import { recordStoryVictory, storyGoalProgress } from '../../../src/engine/questEngine';
import { nextAction } from '../../../src/engine/nextAction';
import { nascentCloneProgress } from '../../../src/engine/questProgressFacts';
import { beginTaskPursuit, readJourneyTasks, resumeTaskPursuit } from '../../../src/engine/journeyGuidance/taskRoutes';
import { sheetForGuide } from '../../../src/components/layout/sheetRouting';
import { useGameStore as store } from '../../../src/store/useGameStore';
import { saveSession } from '../../../src/store/saveSession';
import type { GameState } from '../../../src/types/game';

const TIME=1780000000000, seed=2204;
const storage = new Map<string,string>();
Date.now=()=>TIME; Math.random=seededRandom(seed);
Object.defineProperty(globalThis,'window',{value:{},configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>storage.get(k)??null,
 setItem:(k:string,v:string)=>{storage.set(k,v)},removeItem:(k:string)=>{storage.delete(k)}},configurable:true});
const fresh = (realm=0):GameState=>({...createInitialState(TIME),soundEnabled:false,realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems]});
function load(s:GameState){storage.clear();saveSession.load();store.setState({...s,saveStatus:'ready',saveEpoch:0});}
const get=store.getState;
function reload(){const raw=storage.get(SAVE_KEY);assert(raw,'writer did not produce a save');
 const s=parseSave(raw,TIME);assert(s,'production reader refused a save');store.setState(s);return s;}
function returned(){ // Only the handoff to an eligible departure state is constructed.
  if(get().realmIndex<5)store.setState({realmIndex:5,unlockedSystems:[...REALMS[5].unlocksSystems]});
  const success=get().realmIndex===11?get().beginMortalEpoch():get().performReincarnation();
  assert(success,'real mortal reset refused'); return reload();
}
function setRealm(n:number){store.setState({realmIndex:n,unlockedSystems:[...REALMS[n].unlocksSystems]});}
const core={id:1,generation:1,qiPerSec:150,spiritPerSec:1,relicExpPerSec:1};
type Edge={source:'store-action'|'controlled-state'; witness:string; act:()=>void};
const action=(witness:string,act:()=>void):Edge=>({source:'store-action',witness,act});
const observed=(witness:string,act:()=>void):Edge=>({source:'controlled-state',witness,act});
function boundary(id:MainQuestId):Edge {
  const realm:Partial<Record<MainQuestId,number>>={foundation:2,golden_core:4,nascent_soul:5,deity_or_rebirth:6,void_refiner:8,concord_realm:9,mahayana_realm:10};
  const threshold=realm[id];
  if(threshold!==undefined){setRealm(threshold-1);return observed('realmIndex',()=>setRealm(threshold));}
  const floor:Partial<Record<MainQuestId,number>>={tower_two:2,tower_ten:10,tower_twenty:20,abyss_first:101};
  const peak=floor[id]; if(peak!==undefined){
    const key=id==='abyss_first'?'abyssBestWave':'bestTowerWave';
    store.setState({[key]:peak-1});return observed(key,()=>store.setState({[key]:peak}));
  }
  switch(id){
    case 'meditate': return action('manualMeditate',()=>get().manualMeditate());
    case 'first_meridian': store.setState({qi:140});return action('unlockMeridian.qi_1',()=>get().unlockMeridian('qi_1'));
    case 'small_cycle': store.setState({qi:1280,unlockedMeridians:MERIDIAN_NODES.filter(n=>n.id!=='small_cycle'&&n.id!=='mingmen').map(n=>n.id)});
      return action('unlockMeridian.small_cycle',()=>get().unlockMeridian('small_cycle'));
    case 'first_generation': {const grid=createStarterCaveGrid(5,TIME);grid[2][3].buildingId=null;store.setState({caveGrid:grid,spiritStones:3000});return action('placeBuilding.water-next-to-wood',()=>assert(get().placeCaveBuilding(2,3,'spirit_spring')));}
    case 'plant_herb': {const grid=createStarterCaveGrid(5,TIME);delete grid[2][2].farm;store.setState({caveGrid:grid,selectedBuildingId:'herb_plot',spiritStones:300});return action('clickCaveCell.seed',()=>get().clickCaveCell(2,2));}
    case 'inspect_sword':return action('inspectRelic.owned',()=>get().inspectRelic('relic_wooden_sword'));
    case 'imprint_ten': case 'abyss_imprint':{const n=id==='imprint_ten'?10:101;store.setState({bestTowerWave:n,imprintedSweepWave:n-1,abyssBestWave:id==='abyss_imprint'?n:0});
      return action('imprintBestWave',()=>get().imprintBestWave());}
    case 'first_pill':return observed('real inventory, no manual-brewing claim',()=>store.setState({pills:{qi_gathering_pill:1}}));
    case 'hidden_recipe':return observed('learnedRecipes',()=>store.setState({learnedRecipes:[HIDDEN_PILLS[0].id]}));
    case 'new_technique':{const tech=TECHNIQUES.find(t=>t.id!=='tech_qingyun_sword')!;store.setState({unlockedTechniques:[...get().unlockedTechniques,tech.id]});return action('toggleEquipTechnique',()=>get().toggleEquipTechnique(tech.id));}
    case 'dispatch_clone':return action('assignCloneJob (real writer; --clone-fix needs both jobs)',()=>{
      get().assignCloneJob(0,'travel');if(process.argv.includes('--clone-fix'))get().assignCloneJob(1,'tower');});
    case 'journey_letter': return observed('clones.trips',()=>store.setState({clones:{...get().clones,trips:1}}));
    case 'found_sect': store.setState({daoTiers:{sect_court:1},spiritStones:50000});return action('establishSect',()=>get().establishSect('试验山门'));
    case 'recruit_disciple':store.setState({sect:{...get().sect,name:'试验山门'},daoTiers:{sect_court:1},spiritStones:50000});return action('recruitSectDisciple',()=>get().recruitSectDisciple());
    case 'first_vein':return observed('sect.controlledVeins',()=>store.setState({sect:{...get().sect,name:'试验山门',controlledVeins:[FIRST_SECT_VEIN]}}));
    case 'first_inscription':return observed('relicInscriptions',()=>store.setState({relicInscriptions:{relic_wooden_sword:{id:'piercing_etch',tierId:'violet'}}}));
    case 'seal_pocket': return observed('pocketCores[]',()=>store.setState({pocketCores:[core]}));
    case 'place_pocket':store.setState({pocketCores:[core]});return action('installPocket',()=>assert(get().installPocket(1,0,0)));
    case 'weave_law':setRealm(9);store.setState({daoEssence:LAWS[0].cost});return action('comprehendLaw',()=>assert(get().comprehendLaw(LAWS[0].id)));
    case 'nest_pocket':store.setState({pocketCores:[core]});return observed('pocketCore.generation',()=>store.setState({pocketCores:[{...core,generation:2}]}));
    case 'ascend_immortal':return observed('ascensionCount',()=>{setRealm(11);store.setState({ascensionCount:1});});
    case 'immortal_talent':setRealm(11);store.setState({ascensionCount:1,immortalSource:120});return action('learnImmortalTalent',()=>assert(get().learnImmortalTalent(IMMORTAL_TALENTS[0].id)));
    default: throw Error('unmapped fixed edge: '+id);
  }
}
const fields=(s:GameState)=>({stones:s.spiritStones,dew:s.timeDew,grass:s.herbs.green_spirit_grass??0,spirit:s.spirit});
function fixedEdges(){
  return MAIN_QUEST.map((step,i)=>{
    const s=fresh(step.realm);for(const old of MAIN_QUEST.slice(0,i))s.mainQuest[old.id]='claimed';
    load(s);const edge=boundary(step.id),q={source:'chapter',target:{kind:'goal',id:step.id}} as const;
    const pre=nextAction(get(),q).primary;assert(pre?.status!=='claim',step.id+' already earned in pre-state');
    assert.equal(get().claimMainQuest(step.id),false,step.id+' pre-claim');
    edge.act();
    const after=nextAction(get(),q).primary;
    assert.equal(after?.status,'claim',step.id+' boundary did not cross; '+JSON.stringify(after));
    const earned=fields(get());assert(get().claimMainQuest(step.id),step.id+' rejected at boundary');
    const paid=fields(get());assert.equal(paid[step.reward.kind]-earned[step.reward.kind],step.reward.amount,step.id+' wrong payment');
    const saved=reload();assert.equal(saved.mainQuest[step.id],'claimed',step.id+' missing after read');
    assert.equal(get().claimMainQuest(step.id),false,step.id+' double claim');
    const second=returned();assert.equal(second.mainQuest[step.id],'claimed',step.id+' lost on second life');
    const post=nextAction(get(),q);assert.equal(post.primary?.reason,'already-settled','duplicate.fixed: '+step.id);
    return {id:step.id,edge:edge.source,witness:edge.witness,before:pre?.reason,achieved:after.reason,paid:step.reward,
      afterReload:saved.mainQuest[step.id],secondLife:second.reincarnationCount,retry:false};
  });
}

function chapterEdges(){
  return STORY_CHAPTERS.flatMap(c=>(['resolve','mercy'] as const).map(choice=>{
    const s=fresh(c.realm); if(c.realm===11)s.ascensionCount=1;
    const isFixed=(id:string):id is MainQuestId=>MAIN_QUEST.some(q=>q.id===id);
    const missing=c.goals.find(id=>{const [n,r]=storyGoalProgress(s,id);return n<r;});
    assert(missing,c.id+' has no measurable missing predicate');
    const remember=(s:GameState,id:typeof c.goals[number])=>{
      if(isFixed(id))s.mainQuest[id]='complete';else s.storyMarks.push(id);
    };
    for(const id of c.goals) if(id!==missing) remember(s,id);
    load(s);const target={kind:'chapter',id:c.id} as const;
    const pre=nextAction(get(),{source:'chapter',target});assert.deepEqual(pre.journal?.remaining.map(x=>x.id),[missing]);
    assert.equal(get().chooseStoryPath(c.id,choice),false,c.id+' one step short');
    remember(s,missing);store.setState(s);
    const ready=nextAction(get(),{source:'chapter',target});assert.equal(ready.primary?.reason,'chapter-choice',c.id);
    assert(get().chooseStoryPath(c.id,choice),c.id+' choice rejected');
    const read=reload();const paid=nextAction(read,{source:'chapter',target});assert.equal(paid.primary?.reason,'chapter-boss','receipt.is-not-victory: '+c.id);
    assert.equal(get().chooseStoryPath(c.id,choice),false,c.id+' double choice');
    let result:string='budget'; const duel=get().createStoryDuel(c.id,{onEnd:r=>{result=r}});assert(duel,c.id+' opponent absent');
    duel.setAssist(true);let ticks=0;while(ticks<28_800&&result==='budget'){duel.step();ticks++;}
    assert.notEqual(result,'budget',c.id+' needs more than 240 seconds');
    const won=get().storyBossVictories.includes(c.id);assert.equal(won,result==='victory',c.id+' fabricated victory');
    if(won){assert.equal(recordStoryVictory(get(),c.id),null);assert.equal(get().createStoryDuel(c.id),null);}
    const life=returned();assert.equal(life.storyChoices[c.id],choice);
    assert.equal(life.storyBossVictories.includes(c.id),won,c.id+' lost result across life');
    return {id:c.id,choice,controlledPreState:'all other chapter goals were established facts',last:missing,
      pre:pre.primary?.reason,achieved:ready.primary.reason,afterPayment:paid.primary.reason,result,ticks,secondLife:life.reincarnationCount};
  }));
}

/** For every membership attempt to leave only that predicate unsatisfied at its chapter's first legal realm.
 * Some earlier realm milestones are already implied: inventing a paid/blocked state for them would be dishonest. */
function membershipEdges(){
  return STORY_CHAPTERS.flatMap(c=>c.goals.map(id=>{
    const s=fresh(c.realm);if(c.realm===11)s.ascensionCount=1;
    const record=(g:typeof c.goals[number])=>{
      const fixed=MAIN_QUEST.find(step=>step.id===g);
      if(fixed)s.mainQuest[fixed.id]='complete';else s.storyMarks.push(g);
    };
    for(const g of c.goals)if(g!==id)record(g);
    load(s);const q={source:'chapter',target:{kind:'chapter',id:c.id}} as const;
    const pre=nextAction(get(),q);const [v,n]=storyGoalProgress(get(),id);
    if(v>=n){
      assert.equal(pre.primary?.reason,'chapter-choice');
      return {chapter:c.id,last:id,sample:'implied-by-eligible-fixture',before:[v,n],source:'constructed'};
    }
    assert.deepEqual(pre.journal?.remaining.map(x=>x.id),[id]);
    assert(!get().chooseStoryPath(c.id,'resolve'),c.id+'/'+id+' premature reward');
    record(id);store.setState(s);const qualified=nextAction(get(),q);assert.equal(qualified.primary?.reason,'chapter-choice');
    assert(get().chooseStoryPath(c.id,'resolve'));const loaded=reload();
    assert.equal(nextAction(loaded,q).primary?.reason,'chapter-boss');assert(!get().chooseStoryPath(c.id,'mercy'));
    const next=returned();assert.equal(next.storyChoices[c.id],'resolve');assert(!next.storyBossVictories.includes(c.id));
    return {chapter:c.id,last:id,sample:'independent',before:[v,n],qualified:'choice',paid:'resolve',reload:'boss-awaiting',secondLife:next.reincarnationCount,
      source:'constructed-predicate-and-real-settlement'};
  }));
}

function sideEdges(){
  return SIDE_QUESTS.flatMap(q=>q.goals.map((need,i)=>{
    const s=fresh(11);s.ascensionCount=1;s.sideQuestProgress[q.id]=i;s.sideQuestBest[q.id]=need-1;load(s);
    const target={kind:'side',id:q.id} as const;
    const pre=nextAction(get(),{source:'chapter',target});assert(!pre.pending.sides.some(z=>z.id===q.id),q.id+' pre claim');
    assert(!get().claimSideQuestStage(q.id));
    store.setState({sideQuestBest:{...get().sideQuestBest,[q.id]:need}});
    assert(nextAction(get(),{source:'chapter',target}).pending.sides.some(z=>z.id===q.id));
    assert(get().claimSideQuestStage(q.id)); const read=reload();assert.equal(read.sideQuestProgress[q.id],i+1);
    assert(!get().claimSideQuestStage(q.id)); const life=returned();assert.equal(life.sideQuestProgress[q.id],i+1);
    return {id:q.id,stage:i+1,before:need-1,reached:need,afterReload:i+1,secondLife:life.reincarnationCount};
  }));
}

function routeExamples(){
  const scenarios:unknown[]=[];
  const sample=(s:GameState,id:MainQuestId,verify:() => void)=>{
    load(s);const ticket=beginTaskPursuit(get().saveEpoch,{kind:'goal',id});
    const ask=(obs?:{system:GameState['activeTab'];sheet:string|null;anchors:readonly string[]})=>{
      const r=resumeTaskPursuit(get(),get().saveEpoch,ticket,{sheetFor:scene=>sheetForGuide({...scene,hint:''}),observed:obs});
      assert(r.ok);return r.result;
    };
    const start=ask();const p=start.primary;assert(p);
    const wrong=ask({system:'meridian',sheet:null,anchors:[]});
    verify();get().saveNow();reload();const after=ask();
    scenarios.push({id,initial:{status:p.status,reason:p.reason,system:p.system,sheet:start.route.sheet,anchor:p.anchor,focus:start.focus},
      absentControl:wrong.route.step,observedKind:'headless no fake mounted DOM',after:{status:after.primary?.status,reason:after.primary?.reason,
      system:after.primary?.system,sheet:after.route.sheet,anchor:after.primary?.anchor},staleEpochRejected:!resumeTaskPursuit(get(),get().saveEpoch+1,ticket).ok});
  };
  const rank=fresh(6);rank.daoEvidence={journeyChoice:true,cloneService:true};rank.spiritStones=50000;
  sample(rank,'found_sect',()=>{assert(!get().sect.name);get().establishSect('试验山门');assert(!get().sect.name);
    assert(get().advanceDaoTier('sect_court'));get().establishSect('试验山门');assert.equal(get().sect.name,'试验山门');});
  for(const wave of [5,10]){
    const s=fresh(2);s.bestTowerWave=wave;s.imprintedSweepWave=5;sample(s,'imprint_ten',()=>{get().imprintBestWave();assert.equal(get().imprintedSweepWave,wave);});
  }
  const cycle=fresh(1);cycle.unlockedMeridians=MERIDIAN_NODES.filter(n=>n.id!=='mingmen').map(n=>n.id);
  sample(cycle,'small_cycle',()=>{const n=get().qi;get().unlockMeridian('qi_2');assert.equal(n,get().qi);});
  const sword=fresh(3);Object.assign(sword,{realmSubStage:2,bestTowerWave:30,qi:20_000_000,spirit:1000,spiritStones:4000});
  sample(sword,'golden_core',()=>{const n=get().spiritStones;assert.equal(get().attemptBreakthrough(),'mirror');assert.equal(get().spiritStones,n);});
  const early=fresh(0);sample(early,'foundation',()=>{get().attemptBreakthrough();assert.equal(get().realmIndex,0);});
  const minor=fresh(3);minor.qi=20_000_000;sample(minor,'golden_core',()=>{get().attemptBreakthrough();assert.equal(get().realmSubStage,1);});
  const ripe=fresh(1);Object.assign(ripe,{realmSubStage:2,qi:10_000,spirit:140,spiritStones:300,bestTowerWave:10,unlockedMeridians:cycle.unlockedMeridians});
  sample(ripe,'foundation',()=>{get().attemptBreakthrough();assert(get().tribulation);});
  const missed=fresh(2);for(const x of MAIN_QUEST.slice(1,5))missed.mainQuest[x.id]='claimed';
  sample(missed,'meditate',()=>{assert.equal(get().mainQuest.meditate,undefined);get().manualMeditate();assert.equal(get().mainQuest.meditate,'complete');});
  return scenarios;
}

function mixedQueue(){
  const s=fresh(6);s.bestTowerWave=30;s.imprintedSweepWave=10;s.sideQuestBest.journey_letters=6;
  const fixedIds=MAIN_QUEST.map(m=>m.id);
  s.storyChoices.awakening='resolve';
  // One fixed reward, an unopened chapter, a recorded choice awaiting its foe, and a side reward coexist.
  for(const c of STORY_CHAPTERS.slice(0,2))for(const id of c.goals)if(fixedIds.some(g=>g===id))s.mainQuest[id as MainQuestId]='complete';
  load(s);const active=readJourneyTasks(get(),{source:'home'});assert(active.pending.fixed);
  assert.deepEqual(active.pending.chapters.slice(0,2),[{id:'awakening',phase:'boss'},{id:'foundation_sword',phase:'choice'}]);
  assert.deepEqual(nextAction(get(),{source:'home',tracking:'off',target:{kind:'side',id:'journey_letters'}}).primary?.target,
      {kind:'side',id:'journey_letters'},'held.intent');
  const held=active.pending.fixed;const localBalance=fields(get());
  assert(active.pending.sides.some(q=>q.id==='journey_letters'));
  // A refusal/cancellation means no dispatch: a named side remains reachable and pays once.
  assert(get().claimSideQuestStage('journey_letters'));const next=readJourneyTasks(reload(),{source:'home',tracking:'off'});
  assert.equal(next.primary,null);assert.equal(next.pending.fixed,held);
  assert.equal(get().storyChoices.foundation_sword,undefined);
  const nextSnapshotStones=get().spiritStones;
  const ticket=beginTaskPursuit(get().saveEpoch,{kind:'goal',id:'found_sect'});
  assert(get().performReincarnation(),'eligible synthetic departure refused');
  assert.equal(resumeTaskPursuit(get(),ticket.epoch,ticket).ok,false,'old epoch alongside a new live snapshot');
  assert.equal(resumeTaskPursuit(get(),get().saveEpoch,ticket).ok,false,'old ticket accepted by the second life');
  return {held,staleTicketRejected:true,alsoFound:active.pending.chapters,sides:active.pending.sides,sidePaid:next.history.sides,
    fixedAndChapterStillHeld:true,stonesOnlySideDelta:(nextSnapshotStones-localBalance.stones)};
}
function cloneBug(){
  const s=fresh(5);load(s);get().assignCloneJob(0,'travel');
  const first={distinctJobs:nascentCloneProgress(get()),mark:get().mainQuest.dispatch_clone,steps:storyGoalProgress(get(),'dispatch_clone')};
  const patched=process.argv.includes('--clone-fix');
  assert.equal(first.distinctJobs,1);assert.equal(first.mark,patched?undefined:'complete');
  assert.deepEqual(first.steps,patched?[1,2]:[1,1]);
  get().assignCloneJob(1,'tower');assert.equal(get().mainQuest.dispatch_clone,'complete');
  const restored=reload();assert.equal(restored.mainQuest.dispatch_clone,'complete');
  return {first,twoJobs:nascentCloneProgress(restored),action:'assignCloneJob',productionFix:patched?'temporary-bundle-only':'outside whitelist'};
}

const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function main(){
  const raw=spawnSync('bash',['docs/development/V8-21A/route-matrix.sh','.'],{encoding:'utf8',maxBuffer:20*1024*1024});
  assert.equal(raw.status,0,raw.stderr);const matrix=JSON.parse(raw.stdout);
  assert.equal(matrix.rows.length,539);assert.equal(matrix.gates.length,144);
  // Compare the complete 144 gate vectors to a pinned fingerprint, not just the count.
  const digest=hash(matrix.gates);
  assert.equal(seed,expected.seed);assert.equal(TIME,expected.clock);
  assert.equal(digest,expected.gates,'gate matrix bytes');
  assert.equal(hash(matrix.rows),expected.candidateRows,'route matrix decisions');
  const rows=fixedEdges(), chapters=chapterEdges(),sides=sideEdges(),memberships=membershipEdges(), examples=routeExamples(),coexist=mixedQueue(),miscredited=cloneBug();
  const report={seed,clock:TIME,profiles:matrix.counts.profiles,queryCount:matrix.rows.length,gateCount:matrix.gates.length,
      gateDigest:digest,fixedRows:rows,chapterRows:chapters,sideRows:sides,memberships,examples,coexist,miscredited};
  const resultDigest=hash(report);
  assert.equal(resultDigest,process.argv.includes('--clone-fix')?expected.cloneCandidateReport:expected.report,'semantic route report');
  const output=process.argv.indexOf('--output');if(output!==-1)writeFileSync(resolve(process.argv[output+1]),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({seed,queryCount:539,gates:144,gateDigest:digest,fixedEdges:rows.length,storeFixedTriggers:rows.filter(x=>x.edge==='store-action').length,
    chapterPayments:chapters.length,realStoryDuels:chapters.reduce((a,x)=>(a[x.result]=(a[x.result]??0)+1,a),{} as Record<string,number>),sideStages:sides.length,chapterMemberEdges:memberships.length,independentMemberEdges:memberships.filter(x=>x.sample==="independent").length,
    examples:examples.length,held:coexist.held,cloneBug:miscredited,resultDigest}));
}
main();
