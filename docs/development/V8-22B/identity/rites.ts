// Isolated, deterministic command inputs. Do not import into the production UI.
import type { GameState } from '../../../../src/types/game';
import { readLives, actLives } from '../../../../src/engine/chronicle/lives';
import { RELIC_MAP } from '../../../../src/data/relicsAndTechniques';
import { REALMS, MAHAYANA_REALM_INDEX } from '../../../../src/data/realms';
import { createInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine';
import { grantTreasure } from '../../../../src/engine/gachaEngine';
import { canReincarnate, resetMortalLife } from '../../../../src/engine/prestigeEngine';
import { collectRelics } from '../../../../src/engine/equipmentCollection';
import { equipRelicSlot } from '../../../../src/engine/gearSetEngine';
import { startRefining } from '../../../../src/engine/refiningEngine';
import { useGameStore } from '../../../../src/store/useGameStore';
import { DuelEngine } from '../../../../src/engine/combat/DuelEngine';
import { duelPlayerStats } from '../../../../src/engine/arenaRules';
import { ARENA_MASTER_MAP } from '../../../../src/data/arena';
import { seededRandom } from '../../../../src/utils/random';
import { confirmChange, observeCarryProjection, observeMastery, observeRedemption, observeRiteStart, observeRiteStep,
  openV21Laboratory, previewChange, readCraftFacts, registerV21Object, restoreIdentity, serializeIdentity } from '../../../../src/engine/natalCraft/identity';
import type { Ledger, Policy, Op, RiteKind, Update } from '../../../../src/engine/natalCraft/identity';

const time=1_798_471_800_000;
export const wood='relic_wooden_sword', hero='researcher', woodObject='old-bamboo';
const safe=()=>{if(typeof window!=='undefined'||typeof localStorage!=='undefined'&&!('__v822bTestOnly' in localStorage))throw Error('requires isolated Node context');};
export function ok(r:Update){if(!r.ok)throw Error(r.reason);return r.ledger;}
export function choose(l:Ledger,key:string,op:Op,actor=l.header.hero){
  return ok(confirmChange(l,previewChange(l,actor,key,op),{scope:l.header.scope,who:actor,deliberate:true}));
}
const clean=() => createInitialState(time,seededRandom(49));
const merge=(s:GameState,p:Partial<GameState>|null) => {if(!p)throw Error('rejected-native-action');return {...s,...p};};
const fresh=(s:GameState) => {const p=parseSave(serializeSave(s,time),time);if(!p)throw Error('invalid-v21-fixture');return p;};
function loadout(s:GameState,species:string){
  const held=merge(s,collectRelics(s,[species]));return merge(held,equipRelicSlot(held,RELIC_MAP[species].slot,species));
}
function mount(s:GameState){useGameStore.setState({...s,soundEnabled:false,saveNow:()=>{},saveEpoch:221});}
export interface RiteInput{kind:RiteKind;guard:'manual'|'none';withReload?:boolean;foreground?:'auto'|'foreground'|'offline';}
interface Stamp{strike:number;hp:number;guard:string|null;spirit:number;remainingSec:number;}
export function performRite(start:GameState,ledger:Ledger,objectId:string,species:string,attempt:string,input:RiteInput){
  safe();const old=useGameStore.getState,backup=old();mount(start);
  const {kind}=input,ctx={scope:ledger.header.scope,attempt,kind},rows:Stamp[]=[];
  const trial=(s:GameState)=>kind==='breakthrough'?s.tribulation:kind==='ascension'?s.ascensionTrial:s.refiningTrial;
  let l=ledger;const mode=input.foreground??'foreground';
  const note=(pre:GameState)=>{l=ok(observeRiteStep(l,pre,old(),{...ctx,mode}));};
  try{
    const begin=old();let beforeStart=begin;
    let mirror:{opponent:string;seed:number;ticks:number;result:string;input:string}|null=null;
    if(kind==='breakthrough'){
      const route=begin.attemptBreakthrough();
      if(route==='mirror'){
        const rng=Math.random,seed=22000+begin.realmIndex;
        Math.random=seededRandom(seed);
        try{
          const duel=old().createCultivationDuel('mirror');if(!duel)throw Error('native mirror refused');
          let ticks=0;
          for(;ticks<22000&&!duel.getHud().result;ticks++){
            beforeStart=old();const angle=ticks/117;
            duel.setPointerTarget({x:470+250*Math.cos(angle),y:260+150*Math.sin(angle)});
            if(ticks%48===0){duel.castUltimate();duel.triggerDash();}
            if(ticks%63===0)duel.castStyleSkill();
            if(ticks%39===0)duel.triggerParry();
            duel.step();
          }
          const result=duel.getHud().result;
          if(result!=='victory')throw Error('required real mirror did not fall at realm '+begin.realmIndex+': '+result);
          mirror={opponent:duel.challenger.id,seed,ticks,result,input:'pointer 470+250cos(t/117),260+150sin(t/117); ultimate+dash/48; skill/63; parry/39; step 120Hz'};
        }finally{Math.random=rng;}
      }
    }else if(kind==='refinery'){
      // Same public engine + fixed RNG, as opposed to overriding a global Math.random.
      const paid=startRefining(begin,species,'violet','stones',seededRandom(4404));
      if(!paid)throw Error('native refinery refused');
      useGameStore.setState(paid);
    }else if(!begin.beginAscension())throw Error('native ascension refused');
    const started=old();
    l=ok(observeRiteStart(l,beforeStart,started,{...ctx,objectId}));
    let lastBefore:GameState=started, midway: {v21:string;sidecar:string}|null=null;
    for(let i=0;i<30;i++){
      const entry=old(),t=trial(entry);if(!t)break;
      if(input.guard==='manual'){
        const wait=t.strikeTimeLeft-.40;if(wait>0){entry.tick(wait);note(entry);}
        const pre=old();
        if(kind==='breakthrough')pre.guardTribulation('spirit');
        else if(kind==='ascension')pre.defendAscension('spirit');
        else pre.defendRefinement('spirit');
        if(trial(old())?.guard!=='spirit')throw Error('real guard missed '+kind+' at '+i);
        note(pre);
      }
      if(input.withReload&&i===2){
        midway={v21:serializeSave(old(),time),sidecar:serializeIdentity(l)};
        const restored=parseSave(midway.v21,time); const sr=restoreIdentity(midway.sidecar,ctx.scope);
        if(!restored||!sr)throw Error('mid-rite persisted state invalid');
        mount(restored);l=sr;
      }
      const pre=old(),state=trial(pre)!;lastBefore=pre;rows.push({strike:state.strike,hp:state.hp,guard:state.guard,spirit:pre.spirit,remainingSec:state.strikeTimeLeft});
      pre.tick(state.strikeTimeLeft+.000001);note(pre);
    }
    const game=fresh(old()); // V21 intentionally strips transient settlement modals. The sidecar keeps the confirmed receipt.
    if(!l.completed.some(x=>x.id===attempt))throw Error('terminal not observed');
    // A repeated real completion and a re-read are idempotent. No second choice or mutation.
    const twice=observeRiteStep(l,lastBefore,old(),{...ctx,mode});if(!twice.ok||!twice.duplicate)throw Error('terminal delivery was not idempotent');
    return {ledger:l,game,attempt,rows,midway,mirror,before:beforeStart,started,paid:begin.spiritStones-started.spiritStones,
      startPath:mirror?'native-action-plus-actual-mirror':'native-action'};
  }finally{useGameStore.setState(backup,true);}
}
export function prepareWorld(s:GameState,kind:RiteKind,realm?:number):GameState{
  const idx=kind==='ascension'?MAHAYANA_REALM_INDEX:kind==='refinery'?Math.max(6,realm??6):realm??1;
  let out:GameState={...s,realmIndex:idx,realmSubStage:2,unlockedSystems:[...REALMS[idx].unlocksSystems],
    unlockedMeridians:[...new Set([...s.unlockedMeridians,'small_cycle'])],bestTowerWave:Math.max(s.bestTowerWave,110),
    towerPeakWave:Math.max(s.towerPeakWave,110),qi:REALMS[idx].qiCap,spirit:Math.max(s.spirit,20_000,REALMS[idx].breakthroughReq.spiritMin??0),
    spiritStones:Math.max(s.spiritStones,200_000,REALMS[idx].breakthroughReq.spiritStones??0),relicEssence:Math.max(s.relicEssence,40),
    pendingDestinyChoices:[],tribulation:null,tribulationResult:null,refiningTrial:null,refiningResult:null,
    ascensionTrial:null,ascensionResult:null,realmCelebration:null,ascensionMirrorCleared:kind==='ascension'};
  if(kind==='ascension'){
    const caveGrid=out.caveGrid.map(row=>row.map(c=>({...c})));
    caveGrid[2][2]={row:2,col:2,buildingId:'pocket_core',pocketCoreId:2};
    out={...out,caveGrid,pocketCores:[{id:2,generation:3,qiPerSec:850,spiritPerSec:44,relicExpPerSec:.6}],
      learnedLaws:['inverted_elements','double_pupil'],equippedLaws:['inverted_elements','double_pupil'],
      daoEvidence:{...out.daoEvidence,verifiedLaws:['inverted_elements','double_pupil']}};
  }
  return out;
}
export function makeRiteFixture(speciesId=wood,kind:RiteKind='refinery',opts:{fail?:boolean;withReload?:boolean;policy?:Policy;mode?:'foreground'|'auto'|'offline'}={}){
  let game=prepareWorld(clean(),kind,opts.fail&&kind==='breakthrough'?5:undefined);
  game=loadout(game,speciesId);
  const objectId=speciesId===wood?woodObject:'original:'+speciesId;
  let l=openV21Laboratory(game,'fixed-'+kind+'-'+speciesId,hero,opts.policy??'archive',{stones:40,essence:15});
  l=ok(registerV21Object(l,null,game,{objectId,speciesId,from:'observed-now',receipt:'observed:'+speciesId}));
  return {...performRite(game,l,objectId,speciesId,'attempt-1',{kind,guard:opts.fail?'none':'manual',
    withReload:opts.withReload,foreground:opts.mode}),objectId,hero};
}
// Nine DISTINCT breakthrough starts through V21's fixed 4 gates per life.
// A constructed checkpoint advances unrelated cultivation between trials. No ninth-slot mechanic exists.
export function createNineStormRun(base?:GameState,existingLedger?:Ledger,objectId=woodObject){
  let game=base??clean();
  // Lab reserves are funded, independent from the submitted V21 state and never written back.
  game={...game,relicEssence:Math.max(40,game.relicEssence),spiritStones:Math.max(500,game.spiritStones)};
  let l=existingLedger??openV21Laboratory(game,'nine-storms',hero,'archive',{stones:40,essence:15});
  if(!existingLedger)l=ok(registerV21Object(l,null,game,{objectId,speciesId:wood,from:base?'observed-now':'starter',receipt:'first-seen:wood'}));
  const actions:{kind:string;id?:string;target?:number;proof:unknown}[]=[];
  const account=l.header.hero;
  // Respect an existing character's attained realm. Never lower it to reuse an earlier gate.
  let gates=[1,3,4,5].filter(index=>index>=game.realmIndex);
  const ids:string[]=[];
  for(let n=0;n<9;n++){
    if(!gates.length){
      game={...game,inheritedRelicIds:[wood],tribulationResult:null,realmCelebration:null,pendingDestinyChoices:[]};
      if(!canReincarnate(game))throw Error('rebirth not available');
      const before=game, after=resetMortalLife(before,clean(),null,0);
      l=choose(l,'crossing-'+n,{kind:'life',carry:[objectId]});
      l=ok(observeCarryProjection(l,before,after,objectId,'packed-'+n));
      const grant=grantTreasure(after,{kind:'relic',itemId:wood,rarity:'rare'});
      game={...after,...grant.nextState};
      l=ok(observeRedemption(l,after,game,objectId,'restored-'+n));
      actions.push({kind:'real-inheritance-and-fixed-candidate-redemption',proof:{life:game.reincarnationCount+1,
        priorOwner:account,projection:after.phantomRelicIds.includes(wood),candidate:grant.result}});
      gates=[1,3,4,5];
    }
    const from=gates.shift()!,attempt='storm-'+(n+1);
    game=prepareWorld(game,'breakthrough',from);
    const run=performRite(game,l,objectId,wood,attempt,{kind:'breakthrough',guard:'manual',withReload:n===2});
    l=run.ledger;game=run.game;ids.push(attempt);
    actions.push({kind:'breakthrough',id:attempt,target:from+1,proof:{startPath:run.startPath,mirror:run.mirror,
      life:l.life,actor:account,original:objectId,inputs:run.rows,terminal:l.completed.at(-1),midSave:!!run.midway}});
  }
  return {ledger:l,game,objectId,hero:account,ids,actions};
}
export function chooseNine(l:Ledger,mask:number,reverse=false){
  if(!Number.isInteger(mask)||mask<0||mask>=512)throw Error('expected-nine-choice-mask');
  const rows=l.evidence.filter(s=>s.kind==='breakthrough');
  if(rows.length!==9)throw Error('expected-nine-independent-breakthroughs');
  const indexed=rows.map((s,i)=>({s,i}));if(reverse)indexed.reverse();
  for(const {s,i} of indexed) l=choose(l,'choice:'+s.rite,{kind:(mask & (1<<i))?'take':'decline',object:s.object,rite:s.rite});
  return l;
}
// Experimental tether is available only after an actual practice delta on an equipped silk blade.
// A demonstration of an instrumented existing V21 action, not a formally approved technique.
export function practiceSilk(l:Ledger,game:GameState,silkId:string){
  const before=merge(game,equipRelicSlot(game,'weapon','relic_silk_sword'));
  const s={...before,mainTechniqueId:'tech_qingyun_sword',equippedTechniques:['tech_qingyun_sword']};
  safe();const backup=useGameStore.getState(),oldRandom=Math.random;
  mount(s);Math.random=seededRandom(12044);
  try{
    const opponent=ARENA_MASTER_MAP.lu_qingsong;
    const duel=new DuelEngine(opponent,duelPlayerStats(s),{screenShakeEnabled:()=>false,
      onTechniqueMastery:(exp)=>useGameStore.getState().gainTechniqueMastery(exp)});
    duel.setAssist(true);let ticks=0;
    for(;ticks<72000&&!duel.getHud().result;ticks++)duel.step();
    const result=duel.getHud().result;
    if(!result)throw Error('actual practice bout did not settle');
    const after=fresh(useGameStore.getState()),proof={opponent:opponent.id,result,ticks,
      experienceBefore:s.techniqueMasteryExp.tech_qingyun_sword??0,experienceAfter:after.techniqueMasteryExp.tech_qingyun_sword??0,
      combatBefore:s.daoEvidence.combatMastery?.tech_qingyun_sword??0,combatAfter:after.daoEvidence.combatMastery?.tech_qingyun_sword??0};
    l=ok(observeMastery(l,s,after,'tech_qingyun_sword','silk-lu-qingsong:'+ticks,silkId));
    return {ledger:l,game:merge(after,equipRelicSlot(after,'weapon',wood)),proof};
  }finally{Math.random=oldRandom;useGameStore.setState(backup,true);}
}
export {readCraftFacts};

/** Both ledgers agree on the pupil's actual stable keepsake receipt.
 * Looking up a keepsake in the next life does not put it back in the player's hand. */
export function giftAcrossLives(l:Ledger,start:GameState,objectId:string){
  safe();
  const old=useGameStore.getState(),actor=l.header.hero,facts=readCraftFacts(l,objectId);
  if(!facts)throw Error('unregistered-original');
  mount(start);
  try{
    const control=useGameStore.getState;
    if(control().inheritedRelicIds.includes(facts.speciesId))control().toggleInheritedRelic(facts.speciesId);
    let s=fresh(control());
    if(s.epochInheritance?.kind==='relic' && s.epochInheritance.id===facts.speciesId){
      control().chooseEpochInheritance(null);s=fresh(control());
    }
    if(!canReincarnate(s))throw Error('expected real reincarnation gate');
    if(facts.soulboundTo===actor)l=choose(l,'release-before-native-gift',{kind:'unbind',object:objectId});
    const existing=readLives(s),p=existing.candidates.find(x=>x.persona==='qingxuan')??existing.students.find(x=>!x.gift);
    if(!p)throw Error('no-eligible-pupil');
    if(!existing.students.some(x=>x.id===p.id))s=merge(s,actLives(s,{type:'admit',id:p.id}));
    if(!s.lives!.students.find(x=>x.id===p.id)?.technique && s.unlockedTechniques.includes('tech_qingyun_sword'))
      s=merge(s,actLives(s,{type:'teach',id:p.id,item:'tech_qingyun_sword'}));
    const pre=fresh(s),q=previewChange(l,actor,'pupil-gift:'+p.id,{kind:'gift',object:objectId,to:p.id});
    if(!q.allowed||!q.loses.includes('ownership:'+objectId))throw Error('unacknowledged losses');
    const nativeGift=actLives(pre,{type:'gift',id:p.id,item:facts.speciesId});
    if(!nativeGift)throw Error('native gift refused');
    const given=fresh(merge(pre,nativeGift)),receipt=given.lives!.students.find(x=>x.id===p.id)!.gift!;
    if(given.ownedRelics.includes(facts.speciesId)||receipt.id!==facts.speciesId||!receipt.uid)throw Error('custody mismatch');
    l=ok(confirmChange(l,q,{scope:l.header.scope,who:actor,deliberate:true}));
    const next=fresh(resetMortalLife(given,clean(),null,0));
    l=choose(l,'life-after-pupil-gift',{kind:'life',carry:[]});
    const active={...next,pendingDestinyChoices:[]}; // fixed lab decision checkpoint; no claim of playing the destiny offers
    const echo=readLives(active).echoes.find(x=>x.student.id===p.id);
    if(!echo)throw Error('known pupil unavailable');
    const met=fresh(merge(active,actLives(active,{type:'visit',id:echo.id})));
    const pupilAfter=met.lives!.history.flatMap(h=>h.students).find(x=>x.id===p.id)?.gift;
    if(pupilAfter?.uid!==receipt.uid||facts.speciesId===wood && !met.starterReplicaIds.includes(wood))throw Error('visit changed material custody');
    const drop=grantTreasure(met,{kind:'relic',itemId:facts.speciesId,rarity:RELIC_MAP[facts.speciesId].rarity});
    const inHand=fresh({...met,...drop.nextState});
    const newId='new-after-real-gift:'+objectId;
    l=ok(registerV21Object(l,met,inHand,{objectId:newId,speciesId:facts.speciesId,
      from:'acquisition',receipt:'true-grant-after-pupil:'+receipt.uid}));
    return {ledger:l,pupil:p.id,receipt,losses:q.loses,proof:{
      visit:echo.id,oldHolder:readCraftFacts(l,objectId),afterVisit:pupilAfter,granted:drop.result,
      otherOriginal:readCraftFacts(l,newId),verifiedRealGrant:true,
    },v21Before:serializeSave(pre,time),v21AfterGift:serializeSave(given,time),v21AfterVisit:serializeSave(met,time),
      v21AfterGrant:serializeSave(inHand,time),sidecarAfter:serializeIdentity(l)};
  }finally{useGameStore.setState(old,true);}
}
