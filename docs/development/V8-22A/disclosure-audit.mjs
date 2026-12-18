// Node 24; isolated memory-only fake Storage, real game Store/actions, and real 120Hz solver.
// stdout is evidence. No screenshot, product bundle, live data or human measurement is implied.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const modules = [
  ['createInitialState,parseSave,serializeSave', 'src/engine/saveEngine'],
  ['saveSession', 'src/store/saveSession'], ['useWorldStore as store', 'src/store/worldStore'],
  ['seededRandom', 'src/utils/random'], ['inscribeOpening', 'src/engine/chronicle/livesPrologue'],
  ['canOpenPrologue', 'src/engine/chronicle/livesClock'],
  ['runInkDuel', 'src/engine/towerInk'], ['readTowerSettlement', 'src/engine/lootReceipt'],
  ['startTeachingVisit,advanceTeachingVisit,teachingObservations', 'src/engine/journeyGuidance/teaching'],
  ['assessTeaching','src/engine/journeyGuidance/disclosure'], ['REALMS', 'src/data/realms'],
  ['DAO_IDS,DAO_LADDER','src/data/daoLadder'], ['readJourneyTasks,beginTaskPursuit,resumeTaskPursuit','src/engine/journeyGuidance/taskRoutes'],
  ['readDaoFrontier','src/engine/firstJourney/diagnosis'],
];
const js = await build({ stdin:{contents:modules.map(([names,source]) => 'export {' + names + '} from "./' + source + '";').join('\n'), resolveDir:root},
  bundle:true, platform:'node', format:'esm', write:false, define:{'process.env.NODE_ENV':'"production"'} });
const memory = new Map();
globalThis.localStorage = {getItem:k=>memory.get(k) ?? null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const g = await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));
const now = 1790000000000, seed = 31;
Date.now=()=>now; Math.random=g.seededRandom(seed);
const get = g.store.getState, set = g.store.setState;
g.saveSession.load(); set({...g.createInitialState(now), saveEpoch:0, saveStatus:'ready',soundEnabled:false});
let v = g.startTeachingVisit(get().saveEpoch,get());
const trace=[];
function frame(label, extra={}) {
  const prev=g.serializeSave(get()), r=g.assessTeaching(get(),v);
  assert.equal(g.serializeSave(get()),prev,'read-does-not-write');
  trace.push({label,seq:v.seq,realm:get().realmIndex,focus:r.focus?.reason??null,next:r.opening.next?.reason??null,
    mute:r.quiet,breakAfterFour:r.opening.invitationBlock,location:v.location,
    sourceBout:v.acquired?.bout??null,seenOrChosen:v.compared?.decision??null,
    retry:v.compared?.retried??null,returned:v.returnedHome,...extra});
  return r;
}
function observe(payload) {
  const u=g.advanceTeachingVisit(v,{...payload,key:v.key,seq:v.seq+1},get()); assert.equal(u.status,'accepted',payload.type);v=u.visit;
}
function place(location) { observe({type:'arrived',location,via:'guide'}); }
function fight(floor, auto) {
  const setup=get().beginInk({form:'sword',stance:'A',auto},floor); assert(setup);assert(get().launchInk(setup));
  observe({type:'bout-start',bout:get().towerInk.bouts,floor,mode:auto?'auto':'manual'});
  frame('battle-start',{floor,auto});
  const result=g.runInkDuel(setup,[]), before=get(); assert(get().settleInk(setup,result));
  const row=g.readTowerSettlement(before,get(),{floor,won:result.won});
  assert(row); observe({type:'bout-end',leg:row.leg});
  frame('battle-finished',{floor,won:result.won,simulatedTicks:result.ticks,received:row.receipt.newRelicIds});
  return result.won;
}
const good = g.canOpenPrologue(get(),null,'?prologue=1',true);
assert(good);observe({type:'native-open',owner:'prologue'}); const opened=v.seq;
assert.equal(frame('prologue-open').focus,null);
set(g.inscribeOpening(get(),'sword')); observe({type:'native-close',openedAt:opened});
assert.equal(frame('prologue-choice').opening.next.reason,'first-breath');
get().manualMeditate(); assert.equal(frame('first-breath').opening.next.reason,'gather-for-node');
get().unlockMeridian('qi_1');assert(!get().unlockedMeridians.includes('qi_1'));frame('insufficient-qi');
let breaths=1;while(!get().unlockedMeridians.includes('qi_1') && breaths<50){get().manualMeditate();get().unlockMeridian('qi_1');breaths++;}
assert(get().unlockedMeridians.includes('qi_1'));frame('first-node',{breaths});
place('combat');
for(let floor=1;floor<=4;floor++) assert(fight(floor,true));
const edge=v.acquired.id, original=get().equippedBySlot.weapon;
assert.equal(edge,'relic_silk_sword');observe({type:'compare',id:edge});
frame('view-only');
observe({type:'decision',choice:'kept',id:edge});frame('keep');
assert(get().equipRelicSlot('weapon',edge));observe({type:'decision',choice:'equipped',id:edge});frame('equip');
assert(get().equipRelicSlot('weapon',original));observe({type:'decision',choice:'reverted',id:edge});frame('undo');
assert.equal(fight(5,false),false);place('hub');frame('return-after-real-defeat');
const saved=g.parseSave(g.serializeSave(get()),now);assert(saved);assert.equal(saved.equippedBySlot.weapon,original);
// A strictly labelled single-variable family. Carry the real ownership/choices/return only;
// levels/resources/this-life floor in this experiment are not a natural ascent.
const q={...saved,realmIndex:2,realmSubStage:0,unlockedSystems:[...g.REALMS[2].unlocksSystems],
  bestTowerWave:15,spirit:10000,spiritStones:10000,qi:0,mainQuest:{},storyChoices:{},storyBossVictories:[]};
q.caveGrid=structuredClone(q.caveGrid);q.caveGrid[0][0].buildingId='spirit_spring';
const synthetic={};function check(name,s,visit,kind) {
  const r=g.assessTeaching(s,visit);
  const row=synthetic[name]={focus:r.focus?.reason??null,block:r.quiet??r.opening.invitationBlock,gap:r.opening.nextSystem?.qiGap??null};
  assert.equal(row.focus==='cave-qi',kind,name); return row;
}
check('eligible',q,v,true);check('not-returned',q,{...v,returnedHome:false},false);
check('no-cave-income',{...q,caveGrid:g.createInitialState(now).caveGrid},v,false);
check('more-than-qi',{...q,spiritStones:0},v,false);check('no-qi-deficit',{...q,qi:1e10},v,false);
check('pending-confirmation',q,{...v,confirmation:v.seq},false);
check('tracking-off',{...q,tracking:'off'},v,false);check('player-exploring',q,{...v,exploring:'cave'},false);
check('dismissed',q,{...v,dismissed:true},false);
check('new-load',{...q,saveEpoch:1},v,false);check('old-character',{...q,reincarnationCount:1},g.startTeachingVisit(1,{...q,reincarnationCount:1}),false);

const variants=[];
const mutant = process.argv.find(x=>x.startsWith('--mutant='))?.slice(9);
const allowed=['infer-practice','forget-explicit','reuse-visit'];
if(mutant && !allowed.includes(mutant)) throw Error('Unknown evidence mutant');
const fromInitial=g.createInitialState(now);
const intro=g.assessTeaching({...fromInitial,sceneIntrosSeen:['gear']},g.startTeachingVisit(0,fromInitial)).systems.find(x=>x.system==='gear');
assert.deepEqual(mutant==='infer-practice' ? ['sword-deck'] : intro.finishedPractice,[], 'intro.receipt-not-skill');
const pending=g.assessTeaching(fromInitial,g.startTeachingVisit(0,fromInitial),mutant==='forget-explicit'?undefined:{source:'chapter',target:{kind:'goal',id:'tower_two'}});
assert.equal(pending.focus,null,'explicit.pursuit-not-opening');
const stale=g.assessTeaching({...q,saveEpoch:9},v);
assert.equal(mutant==='reuse-visit'?g.assessTeaching(q,v).focus:stale.focus,null,'save.epoch-cutoff');
for (const realm of [0,2,5,9,11]) for(const id of g.DAO_IDS) for(const end of [false,true]) {
  const s={...g.createInitialState(now),realmIndex:realm,unlockedSystems:[...g.REALMS[realm].unlocksSystems],
    daoTiers:end?{[id]:g.DAO_LADDER[id].maxTier}:{},tracking:'main'};
  const fresh=g.startTeachingVisit(0,s), target={kind:'dao',id},query={source:'chapter',target};
  const r=g.assessTeaching(s,fresh,query),d=g.readDaoFrontier(s,id),t=g.readJourneyTasks(s,query);
  const p=r.daos.find(x=>x.id===id);
  assert.deepEqual(r.pendingTask,t.primary,'same-target-through-snapshot-gate');
  assert.deepEqual(d.route,t.primary,'same-route-across-diagnosis');
  assert.equal(r.focus,null,'passive-opening-must-not-replace-path');
  assert.equal(p.mayAdvance,d.canAdvance,'first-journey-and-teaching-consistent');
  assert.equal(p.mayTakeExam,d.canExam);
  if(end || d.proofSource==='familiar') assert.equal(p.nextProof,null,'waived-or-terminal-proof');
  if(end) assert.equal(p.recommended,false,'no-completed-path-light');
  variants.push([realm,id,end?'terminal':'entry',t.primary?.reason,p.nextProof,p.recommended]);
}
// A later request must beat an older request for local help, even before the scene has mounted.
// This precondition is synthetic. The transitions and saveEpoch bump below are actual Store actions.
set({...g.createInitialState(now),realmIndex:5,unlockedSystems:[...g.REALMS[5].unlocksSystems],saveEpoch:3,soundEnabled:false});
v=g.startTeachingVisit(get().saveEpoch,get(),1);
observe({type:'request-help',system:'gear'});
const goal={kind:'goal',id:'tower_two'}, ticket=g.beginTaskPursuit(get().saveEpoch,goal);
assert.equal(g.assessTeaching(get(),v).focus?.system,'gear');
const requested=g.assessTeaching(get(),v,{source:'chapter',target:goal});
assert.equal(requested.focus,null,'old-help-does-not-preempt-explicit-pursuit');
observe({type:'pursuit-selected'});assert.notEqual(g.assessTeaching(get(),v).focus?.kind,'requested-help');
const oldEpoch=get().saveEpoch,wasLife=get().reincarnationCount;
assert(get().performReincarnation(),'real-mortal-reset');
const closed=g.assessTeaching(get(),v), staleTicket=g.resumeTaskPursuit(get(),oldEpoch,ticket);
assert.deepEqual(g.teachingObservations(v,get()),{dismissed:true},'old-projection-does-not-carry-events');
assert.equal(closed.quiet,'wrong-visit');assert.deepEqual(staleTicket,{ok:false,reason:'session-changed'});
const nextVisit=g.startTeachingVisit(get().saveEpoch,get());
assert.equal(g.assessTeaching(get(),nextVisit).quiet,'confirmation');
const choice=get().pendingDestinyChoices[0];assert(choice);get().chooseDestiny(choice);
assert.equal(g.assessTeaching(get(),nextVisit).quiet,'returning');
const liveBoundary={precondition:'constructed realm 5',action:'performReincarnation + chooseDestiny',oldEpoch,newEpoch:get().saveEpoch,
  beforeLife:wasLife,afterLife:get().reincarnationCount,retiredHelp:requested.quiet,oldVisit:closed.quiet,
  oldTicket:staleTicket.reason,postConfirmation:g.assessTeaching(get(),nextVisit).quiet};
const version=1;
console.log(JSON.stringify({version,seed,origin:'production actions/memory storage, synthetic boundary labelled separately',
  firstLife:trace,counterfactuals:synthetic,liveBoundary,pipeline:{columns:['realm','dao','boundary','routeReason','nextProof','recommended'],rows:variants},
  mutantControls:allowed},null,2));
