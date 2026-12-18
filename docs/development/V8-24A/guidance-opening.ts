// Bundled twice, resolving SRC against the pinned tree or candidate. True Store, disposable RAM storage.
import assert from 'node:assert/strict';
import {createInitialState,serializeSave,parseSave} from 'SRC/engine/saveEngine';
import {createJourneyGuide} from 'SRC/engine/journeyGuidance/guide';
import {useGameStore as store} from 'SRC/store/useGameStore';
import {saveSession} from 'SRC/store/saveSession';
import {seededRandom} from 'SRC/utils/random';
import {runInkDuel} from 'SRC/engine/towerInk';
import {readTowerSettlement} from 'SRC/engine/lootReceipt';
import {inkSynth} from 'SRC/audio/inkSynth';
import {REALMS} from 'SRC/data/realms';
import {MAIN_QUEST} from 'SRC/data/mainQuest';
const T=1790000000000, RAM=new Map();let now=T,epoch=0;
Object.defineProperty(globalThis,'window',{value:{matchMedia:()=>({matches:true})},configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>RAM.get(k)??null,setItem:(k,v)=>RAM.set(k,v),removeItem:k=>RAM.delete(k)},configurable:true});
inkSynth.enabled=false;Date.now=()=>now;
const get=store.getState;
function reset(seed,level=0){Math.random=seededRandom(seed);now=T;RAM.clear();saveSession.load();
  store.setState({...createInitialState(T,seededRandom(seed)),realmIndex:level,unlockedSystems:[...REALMS[level].unlocksSystems],
    soundEnabled:false,saveEpoch:++epoch,saveStatus:'ready'});return createJourneyGuide(get);}
function trace(seed,policy){
  const g=reset(seed), events=[],snap=[], flags={}; let at=0, silence=0, maxSilent=0;
  const old=()=>{const v=g.read();const op=v.primary;
    return {at,primary:op?.target.kind??null,reason:op?.reason??null,focus:op?.system??null,
      qty:Number(!!op),open:get().unlockedSystems.length,entrances:v.teaching.systems.filter(s=>s.normalEntrance).length,
      fixed:v.pending.fixed,comp:v.pending.meditationCandidate,seen:g.read().evidence.opening.comparison?.comparison??null,
      retried:g.read().evidence.opening.comparison?.retriedTower??null,realm:get().realmIndex,floor:get().bestTowerWave,
      gear:get().ownedRelics.slice(),worn:get().equippedBySlot.weapon,qi:Math.round(get().qi*1000)/1000};};
  const send=g.bind();const act=(name,fn)=>{const before=old();fn();events.push({name,at,before,after:old()})};
  function fight(floor,auto){const b=get().beginInk({form:'sword',stance:'A',auto},floor);
    if(!b||!get().launchInk(b))return 'not-issued';
    const pre=get(),r=runInkDuel(b), bout=pre.towerInk.bouts;
    assert.equal(send({type:'bout-start',bout,floor,mode:auto?'auto':'manual'}).status,'accepted');
    assert.equal(get().settleInk(b,r),true);
    const leg=readTowerSettlement(pre,get(),{won:r.won,floor}).leg;assert.equal(send({type:'bout-end',leg}).status,'accepted');
    events.push({name:'settlement',at,floor,bout,won:r.won,ticks:r.ticks,owned:leg.newRelicIds,mode:auto?'auto':'manual'});
    return r.won?'won':'lost';}
  const idle=policy==='idle',quiet=policy==='dismiss',explore=policy==='explore';
  for(at=0;at<=1800;at++){
    now=T+at*1000;
    if(at) get().tick(1);
    if(at===0&&quiet)act('dismiss',()=>send({type:'dismiss'}));
    if(at===0&&explore)act('explore',()=>send({type:'arrived',location:'combat',via:'chosen'}));
    if(!idle&&!quiet&&!explore){
      if(at===1)act('manualMeditate',()=>get().manualMeditate());
      if(at===5)act('open-node',()=>{for(let i=0;i<60&&!get().unlockedMeridians.includes('qi_1');i++){get().manualMeditate();get().unlockMeridian('qi_1')}assert(get().unlockedMeridians.includes('qi_1'))});
      if(at===12)act('enter-tower',()=>send({type:'arrived',location:'combat',via:'guide'}));
      if([15,32,50,68,90].includes(at)){
        const f=[15,32,50,68,90].indexOf(at)+1;
        act('attempt:'+f,()=>{flags['floor'+f]=fight(f,policy!=='loss'&&policy!=='missing')});
      }
      if(policy==='early'&&at===75)act('early-pass',()=>{get().attemptBreakthrough();if(get().realmCelebration)get().dismissRealmCelebration()});
      if(at===110)act('select-owned-or-none',()=>{
        // In "missing" search for a deliberately never-obtained exotic: fall back to real available item, not a quest gate.
        const item=(policy==='missing'?'relic_taichu_edge':'relic_silk_sword');
        const id=get().ownedRelics.includes(item)?item:get().ownedRelics.find(k=>!get().equippedRelics.includes(k));
        flags.wanted=item;flags.available=id??null;if(!id)return;
        assert.equal(send({type:'compare',id}).status,'accepted');
        const change=policy==='equip'; if(change)assert.equal(get().equipRelicSlot('weapon',id),true);
        assert.equal(send({type:'decision',id,choice:change?'equipped':'kept'}).status,'accepted');});
      if(at===135)act('retry-under-original-choice',()=>{flags.retry=fight(5,true)});
      if(at===140 && !flags.available)act('compare-after-first-retry-reward',()=>{
        const id=get().ownedRelics.find(k=>!get().equippedRelics.includes(k));flags.laterCandidate=id??null;
        if(id){assert.equal(send({type:'compare',id}).status,'accepted');assert.equal(send({type:'decision',id,choice:'kept'}).status,'accepted')}
      });
      if(at===145 && flags.laterCandidate)act('retry-after-first-real-comparison',()=>{flags.afterCompare=fight(5,true)});
      if(at===150)act('return-home',()=>send({type:'arrived',location:'hub',via:'guide'}));
    }
    if(at===180||at===600||at===1200||at===1800||at===0)snap.push(old());
    if(at%30===0){
      if(!old().primary){silence+=30;maxSilent=Math.max(silence,maxSilent)}else silence=0;
    }
  }
  const changes=events.filter(e=>e.before&&JSON.stringify(e.before)!==JSON.stringify(e.after)).length;
  const actionTimes=[0,...events.map(e=>e.at),1800];
  return {seed,policy,snap,events,flags,changedObservations:changes,largestPolicyInputGap:Math.max(...actionTimes.slice(1).map((n,i)=>n-actionTimes[i])),
    maxQuietSampleSpan:Math.min(1800,maxSilent),saveReadable:!!parseSave(serializeSave(get(),now),now)};
}
const rows=[];for(const seed of [17,42,73])for(const policy of ['keep','equip','loss','missing','early','idle','dismiss','explore'])rows.push(trace(seed,policy));
async function oldRoute(comp){const guide=reset(17,4);
 const progress={};for(const q of MAIN_QUEST.slice(1,5))progress[q.id]='claimed';store.setState({mainQuest:progress});
 const start=get(), initial=guide.read({source:'chapter',target:{kind:'chapter',id:'awakening'}}).primary;
 let res;if(comp) res=await get().settleQuestReward({kind:'mastered-meditation'},get().saveEpoch);
 else{get().manualMeditate();res=await get().settleQuestReward({kind:'fixed',id:'meditate'},get().saveEpoch)}
 const credited=get(), raw=serializeSave(credited,T);
 store.setState({...parseSave(raw,T),saveEpoch:++epoch});get().manualMeditate();
 const other=await get().settleQuestReward(comp?{kind:'fixed',id:'meditate'}:{kind:'mastered-meditation'},get().saveEpoch);
 return {comp,before:start.mainQuest.meditate??null,initial:{reason:initial.reason,step:initial.step,anchor:initial.anchor},
   paid:res.ok,delta:credited.spiritStones-start.spiritStones,mark:credited.mainQuest.meditate,afterReopen:get().mainQuest.meditate,
   secondPaid:other.ok,secondReason:other.reason,otherDelta:get().spiritStones-credited.spiritStones};}
async function main(){const older=[await oldRoute(false),await oldRoute(true)];console.log(JSON.stringify({clock:T,seeds:[17,42,73],
 clockPolicy:'fixed wall; one real Store.tick(1) per second; renderer not invoked. Battle ticks recorded separately; policy scheduling is not elapsed human playtime.',rows,older}));}
main().catch(e=>{console.error(e);process.exitCode=1});
