import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { useGameStore as store } from '../../store/useGameStore';
import { createSaveSession, saveSession } from '../../store/saveSession';
import { createInitialState, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../saveEngine';
import { queueCuratedPick } from '../curatedPickEngine';
import { offlineEfficiencyCap } from '../offlineEngine';
import { seededRandom } from '../../utils/random';
import { watchJourneyReturn } from './continuity';
import { claimArenaChoice, readArenaChoice } from '../../store/firstJourney/arena';

const T=1_820_000_000_000,HOUR=3_600_000;
let epoch=4800;
function origin() {
  const s=createInitialState(T,seededRandom(17));
  s.realmIndex=4;s.unlockedSystems=[...REALMS[4].unlocksSystems];s.soundEnabled=false;
  // Prepared legacy rights. Real queuing rolls the actual head and ordered directions.
  Object.assign(s,queueCuratedPick(s,'sword',seededRandom(42)));
  Object.assign(s,queueCuratedPick(s,'formation',seededRandom(73)));
  s.longevityChests={0:1,3:2};
  return s;
}
function disk() {
  const s=origin(),raw=serializeSave(s,T),data=new Map([[SAVE_KEY,raw]]);
  let full=false;
  vi.stubGlobal('localStorage',{getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>{if(full)throw Error('quota');data.set(key,value);}});
  const now=vi.spyOn(Date,'now').mockReturnValue(T);
  vi.stubGlobal('window',{});
  const d=createSaveSession();d.load();
  vi.spyOn(saveSession,'write').mockImplementation(d.write);
  store.setState({...s,saveEpoch:++epoch,saveStatus:'ready'});
  return {now,raw,data,full:(value:boolean)=>{full=value;}};
}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();store.setState(store.getInitialState(),true);});
describe('observed return respects player intent and inherited rights',()=>{
  it('keeps both box types and the pre-leave choice; opening them later cannot change an earlier report',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    store.getState().trackDao('gear_soul');
    const old=readArenaChoice();
    now.mockReturnValue(T+8*HOUR);
    store.getState().resumeFromBackground(T);
    const result=w.read();
    expect(result).toMatchObject({status:'observed',atReturn:{whenLeft:{tracking:'dao',dao:'gear_soul'},
      before:{choice:{count:2},longevity:{count:3}},choiceAdded:0,longevityAdded:0,queuePreserved:true},
      journal:{action:{target:{kind:'dao',id:'gear_soul'}}}});
    expect(result.atReturn!.before.choice).toEqual(result.atReturn!.after.choice);
    expect(w.read({tracking:'off'}).journal.action).toBeNull();
    if(!old)throw Error('old head missing');
    expect(claimArenaChoice(old,old.optionIds[0]).ok).toBe(true);
    expect(claimArenaChoice(old,old.optionIds[0])).toMatchObject({ok:false,reason:'stale-choice'});
    expect(store.getState().openLongevityChest(false)?.count).toBe(1);
    expect(w.read()).toMatchObject({atReturn:result.atReturn,current:{inventory:{choice:{count:1},longevity:{count:2}}}});
    result.atReturn!.before.choice.head!.pop();
    expect(w.read().atReturn?.before.choice.head).toHaveLength(3);
    w.stop();w.stop();
  });
  it.each(['copied','extended'] as const)('does not mistake a %s head for the same prior entitlement',variant=>{
    const {now}=disk(),w=watchJourneyReturn(store),start=store.getState(),end=T+8*HOUR;
    now.mockReturnValue(end);
    // Intentionally corrupt the incoming transition: this receipt is real but a fabricated
    // Store write replaced the old head. Identical labels or a matching prefix are not rights.
    const after=resumeCultivation(start,end),other=structuredClone(start.pendingCuratedPick!);
    if(variant==='extended')other.optionIds.push(other.optionIds[0]);
    store.setState({...after,pendingCuratedPick:other});
    expect(w.read().atReturn).toMatchObject({queuePreserved:false,choiceAdded:null});
    w.stop();
  });
  it('reopening, replacing with an identical save, dismissing, and a detached listener cannot recover a previous witness',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    now.mockReturnValue(T+8*HOUR);store.getState().resumeFromBackground(T);
    const tooLate=watchJourneyReturn(store);
    expect(tooLate.read()).toMatchObject({status:'current-only',atReturn:null,current:{inventory:{choice:{count:2}}}});
    tooLate.stop();expect(tooLate.read().status).toBe('closed');
    const raw=serializeSave(store.getState(),T+8*HOUR);
    expect(store.getState().importSaveBase64(raw)).toBe(true);
    expect(w.read()).toMatchObject({status:'current-only',atReturn:null});
    now.mockReturnValue(T+9*HOUR);store.getState().resumeFromBackground(T+8*HOUR);
    expect(w.read().status).toBe('observed');
    store.getState().dismissOfflineSummary();expect(w.read().atReturn).toBeNull();
    expect(parseSave(raw,T+8*HOUR)?.queuedCuratedPicks).toEqual(['formation']);w.stop();
  });
  it('counts only the matured realm-specific chest beyond the cap, separately from the existing three and two choice boxes',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    const end=T+offlineEfficiencyCap(store.getState())*1000+4*HOUR;
    now.mockReturnValue(end);store.getState().resumeFromBackground(T);
    expect(w.read()).toMatchObject({atReturn:{before:{longevity:{byRealm:{0:1,3:2}}},after:{longevity:{byRealm:{0:1,3:2,4:1}}},
      choiceAdded:0,longevityAdded:1},journal:{timeBudget:{chestsEarned:1}}});
    const raw=serializeSave(store.getState(),end);
    now.mockReturnValue(end+514);store.getState().resumeFromBackground(T);
    expect(serializeSave(store.getState(),end)).toBe(raw);
    expect(w.read().atReturn?.longevityAdded).toBe(1);w.stop();
  });
  it('does not report a blocked write; retries once and leaves the original recovery copy intact',()=>{
    const {full,now,data,raw}=disk(),w=watchJourneyReturn(store);
    full(true);now.mockReturnValue(T+8*HOUR);store.getState().resumeFromBackground(T);
    expect(w.read()).toMatchObject({status:'current-only',atReturn:null});
    expect(data.get(SAVE_KEY)).toBe(raw);expect(store.getState().saveStatus).toBe('unavailable');
    full(false);store.getState().resumeFromBackground(T);
    expect(w.read().status).toBe('observed');expect(data.get(SAVE_KEY+':previous')).toBe(raw);
    w.stop();
  });
  it('a clock rollback followed by autosave cannot make an already-paid background interval payable again',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    now.mockReturnValue(T+8*HOUR);store.getState().resumeFromBackground(T);
    const original=store.getState().pendingOfflineSummary;
    const first=serializeSave(store.getState(),T+8*HOUR);
    now.mockReturnValue(T+7*HOUR);store.getState().saveNow();
    now.mockReturnValue(T+8*HOUR+1);store.getState().resumeFromBackground(T);
    expect(store.getState().pendingOfflineSummary===original,
      'return.duplicate.afterClockRollback').toBe(true);
    expect(serializeSave(store.getState(),T+8*HOUR)).toBe(first);w.stop();
  });
  it('a consequential write during a wall rollback does not reopen the paid interval either',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    now.mockReturnValue(T+8*HOUR);store.getState().resumeFromBackground(T);
    const original=store.getState().pendingOfflineSummary;
    now.mockReturnValue(T+7*HOUR);
    expect(store.getState().openLongevityChest(false)?.count).toBe(1); // paid through keepMoment
    const raw=serializeSave(store.getState(),T+8*HOUR);
    now.mockReturnValue(T+8*HOUR+1);store.getState().resumeFromBackground(T);
    expect(store.getState().pendingOfflineSummary).toBe(original);
    expect(serializeSave(store.getState(),T+8*HOUR)).toBe(raw);w.stop();
  });
  it('a fresh import with an ahead-of-wall timestamp preserves its original rights without paying a negative interval',()=>{
    const {now}=disk(),w=watchJourneyReturn(store),old=store.getState();
    now.mockReturnValue(T);
    expect(store.getState().importSaveBase64(serializeSave(old,T+HOUR))).toBe(true);
    const opened=store.getState();
    expect(opened.lastSavedAt).toBe(T);expect(opened.pendingOfflineSummary).toBeNull();
    expect(opened.longevityChests).toEqual(old.longevityChests);
    expect(opened.pendingCuratedPick).toEqual(old.pendingCuratedPick);
    expect(w.read().atReturn).toBeNull();w.stop();
  });
  it('accepts a valid commit finishing after the interval end; ignores an old copied receipt on the same life',()=>{
    const {now}=disk(),w=watchJourneyReturn(store);
    let count=0;
    now.mockImplementation(()=>T+8*HOUR+count++);
    store.getState().resumeFromBackground(T);
    const real=w.read();expect(real.status).toBe('observed');
    expect(store.getState().lastSavedAt).toBeGreaterThan(real.journal.recordedAt!.endMs);
    store.setState({pendingOfflineSummary:{...store.getState().pendingOfflineSummary!}});
    expect(w.read().atReturn).toBeNull();w.stop();
  });
});
