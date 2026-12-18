import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { relative, resolve, sep } from 'node:path';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const js=await build({stdin:{contents:`
export {useGameStore as store} from './src/store/useGameStore';
export {saveSession} from './src/store/saveSession'; export {inkSynth} from './src/audio/inkSynth';
export {createInitialState,parseSave,serializeSave,encodeSave,SAVE_KEY} from './src/engine/saveEngine';
export {diagnoseJourneyBlock,witnessTowerDefeat} from './src/engine/firstJourney/diagnosis'; export {cultivationGoal} from './src/engine/attentionEngine'; export {observeJourney,checkJourneyClaim} from './src/engine/firstJourney/replay';
export {TowerRun} from './src/components/panels/tower/towerRun'; export {DUEL_STEP} from './src/engine/combat/DuelEngine'; export {setBattleActive} from './src/engine/combat/battleActivity'; export {runInkDuel} from './src/engine/towerInk'; export {affordableMeridians} from './src/engine/meridianEngine';
export {evaluateGameCave} from './src/engine/caveGrid';
export {HERB_MAP} from './src/data/herbs'; export {canPlantHerb,herbSeedPrice} from './src/engine/farmEngine';
export {daoTierStatus} from './src/engine/daoLadderEngine'; export {mainQuestView} from './src/engine/questEngine';
export {REALMS} from './src/data/realms'; export {RELIC_MAP} from './src/data/relicsAndTechniques';
export {previewFixedReward} from './src/engine/chapterRewards';
export {inspectPocketSeal} from './src/engine/pocketCosmosEngine';
export {ODDITY_SLOT_INDEX} from './src/data/bazaar';
`,resolveDir:root},bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
let now=1790000000000, rng=17, epoch=now;
Date.now=()=>now;
Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const memory=new Map(); globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
const g=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));g.inkSynth.enabled=false;
const get=g.store.getState, h=t=>createHash('sha256').update(t).digest('hex'), t=()=>Math.round((now-epoch)/1000);
const dir=process.env.JOURNEY_OUTPUT;
if(dir){
  const outside=relative(root,resolve(dir));
  assert(outside==='..' || outside.startsWith('..'+sep),'evidence must be outside the checkout');
  await mkdir(dir,{recursive:true});
}
const write=async(k,v)=>{if(dir)await writeFile(dir+'/'+k,JSON.stringify(v)+'\n',{flag:'wx'})};
const role=process.argv[2]??'active';
const long=process.argv.includes('--life'),seed=Number(process.env.JOURNEY_SEED??17);
const visitHours=Number(process.env.JOURNEY_RETURN_HOURS??12);
assert([2,12].includes(visitHours),'supported host check intervals: 2 or 12 hours');
const counters={},frames=[],events=[],earliest=new Set();let on={},fightSeconds=0,waitSeconds=0,foregroundSeconds=0,hostActions=0;
const times=[300,900,1800,3600];let ti=0, startStones,prevObservation,seedBranch=null,lastWitness=null,fork=null;const claimed=new Set();
const mutants={}, trackingEvents=[], goalTransitions=[], refused={}, emptyAfter={};
let goalReads=0, lastProposal=null, ritualSeconds=0, firstHome=false, warWitnesses=0;
const namedTargets=new Set(['goal','chapter','side','dao','system','cultivation']);
/** Compress identical consecutive proposals but evaluate on each accepted command and return. */
function readProposal(action){
  const r=rng,view=g.observeJourney(get(),{source:'home',onboarding:on});
  assert.equal(rng,r,'reading a recommendation cannot consume game random');
  const proposal={next:view.next,lesson:view.lesson,muted:view.muted,tracking:view.tracking,
    pending:view.pending.fixed,chapterChoices:view.pending.chapters.map(c=>[c.id,c.phase]),sideReady:view.pending.sides.length};
  const key=JSON.stringify(proposal);goalReads++;
  if(!view.next){const reason=view.tracking==='off'?'tracking-off':(view.muted??'no-actionable-target');emptyAfter[reason]=(emptyAfter[reason]??0)+1;}
  if(!lastProposal||lastProposal.key!==key){
    const last=lastProposal?.next?.target;
    const old=last&&namedTargets.has(last.kind)?g.observeJourney(get(),{source:'home',target:last}).next:null;
    goalTransitions.push({step:goalReads,atMs:now-epoch,after:action,previousTarget:last??null,rechecked:old?{status:old.status,reason:old.reason}:null,...proposal});
    lastProposal={key,next:view.next};
  }
}
const approvedRoles=['active','idle','tower','explore','keep','revert','second','returned','fork-ascend'];
assert(approvedRoles.includes(role),'unknown role');assert(Number.isSafeInteger(seed)&&seed>=0);
function track(id){const before=get().tracking;if(id!==before){g.store.setState({tracking:id});get().saveNow();hostActions++;record('track',{before,after:id});trackingEvents.push({t:t(),before,after:id});}}

function record(action,data={}){counters[action]=(counters[action]??0)+1;events.push({t:t(),atMs:now-epoch,action,...data});readProposal(action);}
function sample(label){
  readProposal('sample:'+label);
  const view=g.observeJourney(get(),{source:'home',onboarding:on});
  const block=label==='first-defeat' ? g.diagnoseJourneyBlock(get(),{
    target:{kind:'system',id:'combat'},subject:'tower-defeat',battle:lastWitness,session:get().saveEpoch,
  }) : g.diagnoseJourneyBlock(get(),{target:{kind:'cultivation'}});
  const sect=g.daoTierStatus(get(),'sect_court');
  frames.push({label,t:t(),...view,sect:{open:get().unlockedSystems.includes('sect'),rank:sect.tier,requirementsReady:sect.ready},block:block.kind,blockSubject:label==='first-defeat'?'settled-fight':'cultivation',failureRetry:block.retry?.floor??null,forcedWaitSec:block.waitSeconds,explicitIntent:get().tracking,
    emptyReason:view.next?null:(get().tracking==='off'?'tracking-off':view.muted??'no actionable target'),
    trackingChanges:trackingEvents.length,stageTimerSeconds:ritualSeconds,proposalReads:goalReads,declinedCalls:{...refused},netStones:view.stones-startStones,waitSeconds,combatSeconds:Math.round(fightSeconds),onlineSeconds:Math.round(foregroundSeconds),hostActions,
    actionCounts:{...counters},previousGoal:prevObservation?.next??null,oldTargetStatus:prevObservation?.next&&!['opening','return','invitation'].includes(prevObservation.next.target.kind)?g.observeJourney(get(),{source:'home',target:prevObservation.next.target}).next?.status??null:null});
  prevObservation=view;
}
function first(label){if(earliest.has(label))return;earliest.add(label);sample(label)}
function pass(sec,mode){const end=now+Math.round(sec*1000);
  while(now<end){const next=times[ti]!==undefined?epoch+times[ti]*1000:Infinity;
    const old=now;now=Math.min(next,end,mode==='away'?Infinity:old+1000);const s=(now-old)/1000;
    if(mode==='away'){
      waitSeconds+=s;
      const prev=get(),stone=prev.spiritStones,tower=prev.bestTowerWave;
      prev.resumeFromBackground(old);
      const saw=!!get().pendingOfflineSummary;
      if(saw)get().dismissOfflineSummary();
      record('away-return',{elapsedSeconds:s,hasSummary:saw,netStones:get().spiritStones-stone,towerBefore:tower,towerAfter:get().bestTowerWave});
    } else {
      if(mode==='combat')fightSeconds+=s;else foregroundSeconds+=s;
      if(mode==='ritual')ritualSeconds+=s;
      get().tick(s);
    }
    if(now===next){sample(times[ti]/60+'min');ti++;}
  }
}
function move(name,fn,args={}){hostActions++;const s=get();const v=fn(s); if(v!==false && get()!==s)record(name,args);else refused[name]=(refused[name]??0)+1;return v;}
function fight(floor,kind='target',auto=true){
  const a=get(),run=new g.TowerRun(get),step=run.enter({form:'sword',stance:'A',auto},floor);
  if(!step||!run.launch(step)){run.leave();return false;}
  const setup=step.setup,result=g.runInkDuel(setup);
  pass(result.ticks/120,'combat');
  // Replayed fight is synchronous: no background income is credited inside the reward envelope.
  const b=get(),before=g.observeJourney(b);const settled=run.settle(step,result,{auto,hold:false});assert(settled&&settled.phase!=='blocked');const c=get();assert(run.leave(settled));
  const claim={elapsedMs:result.ticks*1000/120,previousLife:a.reincarnationCount+1,life:c.reincarnationCount+1,beforeFloor:b.bestTowerWave,afterFloor:c.bestTowerWave,foughtFloor:floor,won:result.won,newFixed:0,fixedBefore:before.fixed,fixedAfter:g.observeJourney(c).fixed};assert.equal(g.checkJourneyClaim(claim),null);
  // Negative implementations run against the SAME observed receipts: never write poisoned state into the real Store.
  if(result.won&&floor===b.bestTowerWave+1){
    const wrong={loseFrontier:{...claim,afterFloor:b.bestTowerWave},reuseOldLife:{...claim,previousLife:claim.life+1},autoAward:{...claim,newFixed:1,fixedAfter:claim.fixedAfter+1}};
    for(const [id,delta] of Object.entries(wrong)){const path=g.checkJourneyClaim(delta);assert(path,id);mutants[id]=path;}
  }
  lastWitness=g.witnessTowerDefeat(c,c.saveEpoch,setup,result,true);
  if(lastWitness){const diagnosis=g.diagnoseJourneyBlock(c,{target:{kind:'system',id:'combat'},battle:lastWitness,session:c.saveEpoch});assert.equal(diagnosis.retry.floor,floor);
    warWitnesses++;record('recovery',{subject:floor,observation:result.reason,cause:diagnosis.certainCause,offeredAction:diagnosis.retry.expected,proof:setup.fingerprint});}
  const newIds=c.ownedRelics.filter(id=>!b.ownedRelics.includes(id));hostActions+=2;
  on={...on,towerAttempt:auto?'auto':'manual',...(on.gear?{gear:{...on.gear,retriedTower:auto?'auto':'manual'}}:{})};
  if(newIds.length)on.acquiredRelicId=newIds[0];
  record('bout',{floor,kind,auto,win:result.won,ticks:result.ticks,weapon:c.equippedRelics.find(i=>g.RELIC_MAP[i]?.slot==='weapon'),delta:c.spiritStones-b.spiritStones,newIds,reason:result.reason});
  if(newIds.length)first('first-drop');
  if(on.gear?.retriedTower&&!firstHome){firstHome=true;on.returnedHome=true;record('navigate-home',{source:'scripted-after-retry'});}
  if(!result.won)first('first-defeat');
  return result.won;
}
function closeRites(){if(get().realmCelebration)move('closeRealm',s=>s.dismissRealmCelebration());if(get().tribulationResult)move('closeLightning',s=>s.dismissTribulationResult());}
function guard(){let n=0;while(get().tribulation||get().ascensionTrial){if(++n>200)throw Error('lightning loop');
  const a=get(),tr=a.tribulation??a.ascensionTrial;
  if(!earliest.has('first-rite-timer')&&g.diagnoseJourneyBlock(a,{target:{kind:'cultivation'}}).waitSeconds>0)first('first-rite-timer');
  if(tr.strikeTimeLeft<=.5&&!tr.guard){let k=tr.strike>5&&tr.relicCharges?'relic':(tr.strike>3&&tr.lawCharges?'law':'spirit');
    if(a.tribulation)a.guardTribulation(k);else a.defendAscension(k);record('guard',{k,strike:tr.strike}); hostActions++;}
  pass(Math.max(.05,tr.strikeTimeLeft>(.5+1e-8)?tr.strikeTimeLeft-.45:.25),'ritual');}
}
function duel(d,encounter='mirror-fight'){if(!d)return null;g.setBattleActive(d,true);let f=0,last=0;for(;f<120*150&&!d.getHud().result;f++){
  const a=f/117;
  d.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)});
  if(f%48===0){d.castUltimate();d.triggerDash();}
  if(f%63===0)d.castStyleSkill();if(f%68===0)d.triggerParry();d.step();if((f+1)%60===0&&!d.getHud().result){pass(60*g.DUEL_STEP,'combat');last=f+1;}
}g.setBattleActive(d,false);
  // The store may resolve the duel on a partial final batch. Timestamp the receipt AFTER accounting for those ticks.
  pass((f-last)*g.DUEL_STEP,'combat');record(encounter,{frames:f,result:d.getHud().result});return d.getHud().result;
}
function breakthrough(){const a=get(),goal=g.cultivationGoal(a);if(!goal.ready)return false;
  if(a.realmIndex===10&&a.realmSubStage===2&&!fork){const bytes=g.serializeSave(a,now);assert(g.parseSave(bytes,now));fork={bytes,sha:h(bytes),rng,now,at:t()};}
  const ret=a.attemptBreakthrough(); hostActions++;record('attempt',{realm:a.realmIndex,sub:a.realmSubStage,ret:ret??'direct'});
  if(ret==='mirror'||(ret==='ascension'&&!get().ascensionMirrorCleared)){if(duel(get().createCultivationDuel('mirror'))!=='victory')return false;}
  if(ret==='ascension')assert(get().beginAscension());guard();closeRites();
  const b=get();if(a.realmIndex!==b.realmIndex){first('realm-'+b.realmIndex);if(b.realmIndex===2)first('first-major');if(b.realmIndex===4)first('golden-core');if(b.realmIndex===11)first('ascension');}
  return a.realmIndex!==b.realmIndex||a.realmSubStage!==b.realmSubStage;
}
function fixed(){const s=get(),v=g.mainQuestView(s,g.evaluateGameCave(s));if(v?.ready&&g.previewFixedReward(s,v.step.id).ok){
  assert(move('claim',a=>a.claimMainQuest(v.step.id),{id:v.step.id}));assert(!claimed.has(v.step.id));claimed.add(v.step.id);
}}
function nodes(){for(const n of g.affordableMeridians(get())){if(n.id==='mingmen'&&get().realmIndex<2)continue;move('node',a=>a.unlockMeridian(n.id),{id:n.id});}}
async function started(){rng=seed;now=epoch;memory.clear();g.saveSession.load();
  g.store.setState({...g.createInitialState(now),saveEpoch:1,saveStatus:'ready'});if(role==='second'||role==='returned'||role==='fork-ascend'){
    const sourceFile=process.env.JOURNEY_BRANCH;assert(sourceFile,'set JOURNEY_BRANCH to the replay-generated branch file');
    const source=JSON.parse(await readFile(sourceFile,'utf8'));assert.equal(source.format,'v8-22a-synthetic-checkpoint-1','only replay-generated checkpoints may be branched');assert.equal(source.seed,seed);assert.equal(h(source.bytes),source.sha);
    epoch=now=source.now;rng=source.rng;
    assert(get().importSaveBase64(g.encodeSave(source.bytes)));g.inkSynth.enabled=false;
    // The engine's seeded encounters travel in V21. Host Math.random is experimental input:
    // restart that stream at the same position AFTER parsing the common fork.
    rng=source.rng;seedBranch=source.sha;
    if(role==='fork-ascend'){
      assert.equal(get().realmIndex,10);assert.equal(get().realmSubStage,2);assert(g.cultivationGoal(get()).ready);
      // The recorded snapshot has ALREADY been validated once. Repeating parseSave to
      // create the same fork a second time consumes Math.random in the V21 parser.
      fork=source;startStones=get().spiritStones;sample('fork-restored');return;
    }
    if(role==='second'){assert.equal(get().realmIndex,10);assert.equal(get().realmSubStage,2);assert(get().performReincarnation());}
    else{assert.equal(get().realmIndex,11);if(get().ascensionResult)get().dismissAscensionResult();assert(get().beginMortalEpoch());}
    const choices=get().pendingDestinyChoices;assert(choices.length);get().chooseDestiny(choices[0]);assert.equal(get().reincarnationCount,1);
    record('rebirth',{branch:role,from:source.sha,chosen:choices[0]});
  }
  startStones=get().spiritStones;sample('new');if(role==='tower')track('combat');if(role==='keep')track('off');
  if(!['idle','tower','second','returned'].includes(role))move('meditate',s=>s.manualMeditate());
}
function openings(){
  const wantsEquip=role==='revert'||role==='explore'||role==='active', old='relic_wooden_sword';
  let lastFloorWin=true;let attempts=0;
  while(now<epoch+3600000){const s=get();closeRites();if(s.bestTowerWave>s.imprintedSweepWave)move('imprint',u=>u.imprintBestWave());fixed();nodes();
    if(s.unlockedSystems.includes('gear')&&s.ownedRelics.length>1&&!on.gear){const id=role==='revert'?(s.ownedRelics.includes('relic_iron_cleaver')?'relic_iron_cleaver':null):s.ownedRelics.find(i=>i!==old&&g.RELIC_MAP[i]?.slot==='weapon');
      if(id){move('inspect',a=>a.inspectRelic(id),{id}); on.gear={id,comparison:'seen'};record('compare',{id,was:old});first('first-comparable');
        const did=wantsEquip&&move('equip',a=>a.equipRelicSlot('weapon',id),{id});
        on.gear={id,comparison:did?'equipped':'kept'}; if(role==='revert'&&did){move('revert',a=>a.equipRelicSlot('weapon',old),{id:old});on.gear.comparison='reverted';}
        record('gear-decision',{id,decision:on.gear.comparison,equipped:get().equippedRelics.find(i=>g.RELIC_MAP[i]?.slot==='weapon')});
      }}
    let q=breakthrough();if(q)continue;
    if(role==='explore'&&s.realmIndex>=2&&!trackingEvents.length)track('gates');
    if(role==='explore'&&s.realmIndex>=2&&!s.storyChoices.awakening){if(move('chapter-choice',a=>a.chooseStoryPath('awakening','resolve'))){duel(get().createStoryDuel('awakening'),'chapter-fight');}}
    if(role==='tower'&&!earliest.has('first-defeat')&&s.bestTowerWave>=10&&s.realmIndex<=1){lastFloorWin=fight(s.bestTowerWave+1,'empty-input',false);attempts++;if(!lastFloorWin){fight(s.bestTowerWave+1,'retry-after-empty');}continue;}

    if(role==='idle'&&s.bestTowerWave===0&&now<epoch+300000){pass(Math.min((epoch+300000-now)/1000,60),'away');continue;}
    if((s.bestTowerWave<(role==='tower'?40:20))&&(!attempts||lastFloorWin||attempts<28&&s.realmIndex>0)){
      lastFloorWin=fight(s.bestTowerWave+1);attempts++;if(lastFloorWin)continue;
    }
    if(!s.towerAuto.enabled&&s.bestTowerWave>0)move('auto',a=>a.toggleTowerAuto());
    if(role==='explore'&&s.unlockedSystems.includes('cave'))move('arrange',a=>a.arrangeCaveTemplate('herbs',true));
    if(s.pendingCuratedPick&&role==='explore')move('choose',a=>a.resolveCuratedPick(s.pendingCuratedPick.options[0].id));
    const step=Math.min((epoch+3600000-now)/1000,role==='idle'?300:30);if(step>0)pass(step,role==='idle'?'away':'active');
  }
}
function snapshots(){const s=get();return {time:t(),realm:s.realmIndex,ss:s.realmSubStage,best:s.bestTowerWave,qi:Math.round(s.qi),spirit:s.spirit,stones:Math.round(s.spiritStones),body:s.bodyTemperExp,
  dao:s.daoTiers,sect:{realm:s.realmIndex,tier:s.daoTiers.sect_court??0,rankAvailable:g.daoTierStatus(s,'sect_court').ready,opened:s.unlockedSystems.includes('sect'),historicalTowers:s.bestTowerWave},gaps:g.cultivationGoal(s).gates.filter(x=>x.current<x.required).map(x=>[x.id,Math.floor(x.current),x.required]),
  clue:s.daoClues.find(x=>x.dao==='cave_world'),form:s.daoEvidence.formations,cores:s.pocketCores,learned:s.learnedLaws,lawProof:s.daoEvidence.verifiedLaws,coreProof:s.daoEvidence.secondaryCycle,oddity:s.bazaar.oddity?.slot.productId,blueprints:s.bazaar.blueprints};}
/** Chart exactly one legal sowing. The null building brush is DEMOLITION in V21. */
function sowAt(row,col,herbId){
  const start=get(),cell=start.caveGrid[row]?.[col],herb=g.HERB_MAP[herbId];
  if(cell?.buildingId!=='herb_plot'||cell.farm?.keptSec!==undefined||cell.farm?.herbId===herbId||!g.canPlantHerb(herb,start))return null;
  const price=g.herbSeedPrice(herb,start);if(start.spiritStones<price)return null;
  start.selectBuilding('herb_plot');get().selectSeed(herbId);assert.equal(get().selectedBuildingId,'herb_plot');
  const before=get(),geometry=before.caveGrid.map(line=>line.map(c=>[c.buildingId,c.level]));
  before.clickCaveCell(row,col);
  const after=get();
  assert.equal(after.caveGrid[row][col].farm?.herbId,herbId,'the target seed must be planted');
  assert.deepEqual(after.caveGrid.map(line=>line.map(c=>[c.buildingId,c.level])),geometry,'sowing cannot demolish a plot');
  assert.equal(before.spiritStones-after.spiritStones,price,'one seed at its actual price');
  const bound=herbId==='green_spirit_grass'&&before.sectLegacySupplies.grass>0;
  assert.equal(before.sectLegacySupplies.grass-after.sectLegacySupplies.grass,Number(bound));
  assert.equal((before.bazaar.seeds[herbId]??0)-(after.bazaar.seeds[herbId]??0),Number(!bound&&price===0));
  return {at:[row,col],previous:cell.farm?.herbId??null,herbId,price,fromBound:bound};
}
function milestones(){
  let s=get();
  if(s.realmIndex<8)return;
  for(const law of ['emerald_rebirth','mirror_imprint'])if(!get().learnedLaws.includes(law))move('learn-law',a=>a.comprehendLaw(law),{law});
  // Collect one's own ordinary farm to witness a real law; the other law needs an actual echoing sweep.
  if(s.realmIndex>=9&&!s.daoEvidence.verifiedLaws?.includes('emerald_rebirth')&&!s.caveGrid.flat().some(c=>c.farm?.herbId)){
    const plot=s.caveGrid.flat().find(c=>c.buildingId==='herb_plot');
    if(plot){
      const planted=sowAt(plot.row,plot.col,'green_spirit_grass');
      if(planted){hostActions+=3;record('sow',planted);}
    }
  }
  if((s.daoTiers.cave_world??0)<1){
    move('plan-herbs',a=>a.arrangeCaveTemplate('herbs',true));
    move('plan-qi',a=>a.arrangeCaveTemplate('qi',true));
    move('rank-cave-1',a=>a.advanceDaoTier('cave_world'));
  }
  s=get();
  if(s.daoTiers.cave_world===1){
    let clue=s.daoClues.find(x=>x.dao==='cave_world');if(!clue){
      for(let k=0;k<4&&!get().daoClues.some(x=>x.dao==='cave_world');k++){
        move('plan-herbs',a=>a.arrangeCaveTemplate('herbs',true));
        move('plan-qi',a=>a.arrangeCaveTemplate('qi',true));
      }
      clue=get().daoClues.find(x=>x.dao==='cave_world');
    }
    if(clue&&!get().daoEvidence.placedWonder){
      // Earn a genuine blueprint, not a fabricated inventory entry. Pay normal per-reroll and purchase costs.
      for(let k=0;k<12&&!get().bazaar.blueprints.taiji_pool;k++){
        const slot=get().bazaar.oddity?.slot;
        if(slot&&!slot.sold&&slot.productId==='blueprint:taiji_pool'){move('buy-wonder',a=>a.buyBazaarSlot(g.ODDITY_SLOT_INDEX),{id:slot.productId});break;}
        if(!move('browse-market',a=>a.rerollBazaar('spirit')))break;
      }
      if(get().bazaar.blueprints.taiji_pool){
        const {row,col}=clue.anchor;
        // Build a participating water/wood formation at the marked crossing.
        for(const c of get().caveGrid.flat())if(c.buildingId)move('remove-building',a=>a.demolishCaveCell(c.row,c.col),{at:[c.row,c.col]});
        assert(move('place-wonder',a=>a.placeCaveBuilding(row,col,'taiji_pool'),{at:[row,col]}));
        for(const [r,c] of [[row-1,col],[row-1,col+1]])assert(move('plant-bed',a=>a.placeCaveBuilding(r,c,'herb_plot'),{at:[r,c]}));
        assert(get().daoEvidence.placedWonder,'two beds participate in the marked water formation');
      }
    }
    move('rank-cave-2',a=>a.advanceDaoTier('cave_world'));
  }
  s=get();
  if(s.daoTiers.cave_world>=2&&(!s.pocketCores.length||s.pocketCores.some(x=>x.generation<2))){
    let cave=g.evaluateGameCave(s);if(!cave.hasFiveElementCycle){
      for(const c of s.caveGrid.flat().filter(c=>c.buildingId==='taiji_pool'))move('retire-wonder',a=>a.demolishCaveCell(c.row,c.col),{at:[c.row,c.col]});
      move('plan-qi',a=>a.arrangeCaveTemplate('qi',true));cave=g.evaluateGameCave(get());
    }
    const current=get().pocketCores[0];
    if(!current&&!g.inspectPocketSeal(get()).reason)move('seal-first',a=>a.sealPocket(undefined,true));
    const core=get().pocketCores[0];
    if(core&&!get().caveGrid.flat().some(c=>c.pocketCoreId===core.id)&&cave.hasFiveElementCycle){
      const pos=cave.cycle[0],{row,col}=pos;
      move('make-core-seat',a=>a.demolishCaveCell(row,col),{at:[row,col]});
      assert(move('install-core',a=>a.installPocket(core.id,row,col),{at:[row,col]}));
    }
    move('rank-cave-3',a=>a.advanceDaoTier('cave_world'));
    if(get().daoTiers.cave_world>=3&&core&&core.generation===1&&!g.inspectPocketSeal(get()).reason){
      const seat=get().caveGrid.flat().find(c=>c.pocketCoreId===core.id);
      assert(seat);assert(move('seal-second',a=>a.sealPocket(undefined,true)));
      assert(move('install-second',a=>a.installPocket(get().pocketCores[0].id,seat.row,seat.col)));
    }
  }
}
async function lifetime(){
  for(let i=0;i<260&&get().realmIndex<11;i++){const s=get();closeRites();fixed();nodes();
    if(breakthrough())continue;
    if(role==='tower'&&get().realmIndex===10&&get().realmSubStage===2&&get().bestTowerWave>=100&&g.cultivationGoal(get()).gates.some(x=>x.current<x.required&&(x.id==='pocket'||x.id==='laws'))){
      first('voluntary-scope-stop');
      const before=snapshots();pass(43200,'away');const after=snapshots();
      for(const id of ['laws','pocket']) assert.deepEqual(before.gaps.find(x=>x[0]===id),after.gaps.find(x=>x[0]===id),'another return must not learn '+id);
      record('scope-control',{elapsedSeconds:43200,before:before.gaps,after:after.gaps,decision:'declined-non-tower-proofs'});
      first('scope-after-extra-return');break;
    }
    if(role!=='tower')milestones();
    if(role!=='tower'&&s.unlockedSystems.includes('cave')){
      if(!g.evaluateGameCave(s).hasFiveElementCycle)move('qi-template',u=>u.arrangeCaveTemplate('qi',true));
      const c=g.evaluateGameCave(get());if(c.totalQiPerSec<600){for(const f of get().caveGrid.flat().filter(c=>c.buildingId&&c.level<5))move('upgrade',u=>u.upgradeCaveCell(f.row,f.col),{at:[f.row,f.col]});}
    }
    if(!s.towerAuto.enabled&&s.bestTowerWave>0)move('auto',u=>u.toggleTowerAuto());
    if(s.bestTowerWave>s.imprintedSweepWave)move('imprint',u=>u.imprintBestWave());
    if(s.qi>g.REALMS[s.realmIndex].qiCap)move('temper',u=>u.temperBody(1));
    if(s.imprintedSweepWave>0&&s.longevityChests)move('chests',u=>u.openLongevityChest(true));
    if(s.towerAuto.blockedBossWave&&i%6===0&&s.bestTowerWave<100){fight(s.bestTowerWave+1);move('retry',u=>u.retryTowerAuto());}
    pass(visitHours*3600,'away');
  }
}
await started();
if(role==='fork-ascend'){
  assert(breakthrough());assert.equal(get().realmIndex,11);assert.equal(get().ascensionCount,1);
} else {
  openings();
  assert(!times.slice(ti).length, 'missing wall-clock checkpoint');
  if(long)await lifetime();
}
if(long&&role!=='tower'){assert.equal(get().realmIndex,11,'natural branch failed to reach ascension');assert.equal(get().ascensionCount,1);assert(fork);}
if(long&&role==='tower'){assert(earliest.has('voluntary-scope-stop'),'strict tower route must expose its blocked gate');}
if(fork)await write('journey-'+role+'-fork.json',{format:'v8-22a-synthetic-checkpoint-1',seed,...fork});
if(get().realmIndex===11){const bytes=g.serializeSave(get(),now);await write('journey-'+role+'-upper.json',{format:'v8-22a-synthetic-checkpoint-1',seed,bytes,sha:h(bytes),rng,now,at:t()});}
const end=snapshots(), missingMarks={};
for(const key of ['first-drop','first-comparable','first-defeat','first-major','golden-core','ascension']){
  if(!earliest.has(key))missingMarks[key]=role==='fork-ascend'?'late fork only':
    key==='first-defeat'?'no settled defeat in this run':
    role==='tower'?'declined non-tower gates':role==='second'||role==='returned'?'past the one-hour observation window or already inherited':'not observed';
}
const observed={seed,role,end,missingMarks,visitHours,fork:fork?.sha??null,source:seedBranch,mutants,trackingEvents,frames,counters,combatSeconds:fightSeconds,foregroundSeconds,waitSeconds,
  stageTimerSeconds:ritualSeconds,goalReads,goalTransitionCount:goalTransitions.length,emptyAfter,declinedCalls:refused,warWitnesses,
  traceHash:h(JSON.stringify(events)),goalHash:h(JSON.stringify(goalTransitions)),events:events.length};await write('journey-'+role+'-goals.json',goalTransitions);await write('journey-'+role+'-save.json',JSON.parse(g.serializeSave(get(),now)));await write('journey-'+role+'.json',observed);await write('journey-'+role+'-trace.json',events);
if(role==='fork-ascend'){
  // Independent counterexample, run ONLY after capturing the complete upper save.
  // The natural seed-17 route already has crops; do not label these extra actions as part of it.
  assert(get().importSaveBase64(g.encodeSave(fork.bytes)));
  const plot=get().caveGrid.flat().find(c=>c.buildingId==='herb_plot'&&c.farm?.keptSec===undefined);assert(plot);
  const alternate=Object.values(g.HERB_MAP).find(x=>x.id!=='green_spirit_grass'&&g.canPlantHerb(x,get())&&g.herbSeedPrice(x,get())<=get().spiritStones);assert(alternate);
  const change=sowAt(plot.row,plot.col,alternate.id);assert(change);
  const restore=sowAt(plot.row,plot.col,'green_spirit_grass');assert(restore);
  const snapshot=g.serializeSave(get(),now);assert.equal(sowAt(plot.row,plot.col,'green_spirit_grass'),null);
  assert.equal(g.serializeSave(get(),now),snapshot,'identical seed clicks cannot charge twice or move a building');
  await write('journey-sowing-control.json',{syntheticFork:fork.sha,change,restore,noChargeOnRepeat:true,geometryUnchanged:true});
}
console.log(JSON.stringify(observed));
