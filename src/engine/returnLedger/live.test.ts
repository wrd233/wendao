import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/realms';
import { useGameStore as store } from '../../store/useGameStore';
import { createInitialState, encodeSave, parseSave, resumeCultivation, serializeSave, SAVE_KEY } from '../saveEngine';
import { createSaveSession, saveSession } from '../../store/saveSession';
import { currentReturn, dismissSeenReturn } from '../../store/firstJourney/returned';
import { startRefining } from '../refiningEngine';
import type { GameState } from '../../types/game';
import { readReturnLedger, readSettledReturn } from './index';

const T = 1_800_000_000_000, DAY = 86_400;
function garden(stock = 318) {
  const s = createInitialState(T, () => .5);
  return {...s, realmIndex:4, unlockedSystems:[...REALMS[4].unlocksSystems], caveLeylines:[], soundEnabled:false,
    herbs:{green_spirit_grass:stock}, towerAuto:{...s.towerAuto,enabled:false}};
}
const restore = (s:GameState) => {
  const save = parseSave(serializeSave(s,s.lastSavedAt),s.lastSavedAt);
  if (!save) throw new Error('V21');
  return save;
};
function activeStrike() {
  const s = {...garden(0), realmIndex:6, unlockedSystems:[...REALMS[6].unlocksSystems], spirit:2600, spiritStones:80000};
  const pay = startRefining(s, 'relic_wooden_sword','silver','stones',()=>.1);
  if (!pay) throw new Error('real payment refused');
  return {...s, ...pay};
}
const read = () => readSettledReturn(store.getState());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); store.setState(store.getInitialState(),true); });

describe('V23 live return observation', () => {
  it('accounts for old grass, 24 productive hours, 43 banked minutes and no grants on reviewing or repeated wake', () => {
    const s = garden();
    const end = T+(DAY+43*60)*1000;
    vi.spyOn(Date,'now').mockReturnValue(end);
    store.setState(s); store.getState().resumeFromBackground(T);
    const r = read();
    expect(r.context).toBe('same-settlement');
    expect(r.herbs).toMatchObject({start:318, gross:0, gardenPicked:0, used:318, end:0, unexplained:0});
    expect(r.details.gardenUsedById).toEqual({green_spirit_grass:318});
    expect(r.timeBudget).toMatchObject({cap:DAY,productive:DAY,overflow:2580,bankedBefore:0,bankedAfter:2580,chestsEarned:0});
    expect(r.stones.snapshotResidual).toBe(0);
    const raw = serializeSave(store.getState(),end);
    expect(readSettledReturn(store.getState(),{tracking:'off'}).action).toBeNull();
    vi.spyOn(Date,'now').mockReturnValue(end+1000); // duplicate callback arrives late
    store.getState().resumeFromBackground(T);
    expect(serializeSave(store.getState(),end)).toBe(raw);
    expect(read().herbs).toEqual(r.herbs);
    store.getState().dismissOfflineSummary();
    expect(read()).toMatchObject({context:'unrecorded',herbs:{used:null,start:null}});
    expect(serializeSave(store.getState(),end)).toBe(raw);
  });
  it('distinguishes an already earned chest actually opened after return, never harvests it or mixes in unrelated spending', () => {
    const s = garden(0);
    const after = resumeCultivation(s,T+(DAY+4*3600)*1000);
    store.setState(after);
    const receipt = read(), before = store.getState().spiritStones;
    const reward = store.getState().openLongevityChest(true,'essence');
    if (!reward) throw Error('chest not paid');
    expect(reward.count).toBe(1);
    expect(store.getState().spiritStones-before).toBe(reward.spiritStones);
    expect(store.getState().openLongevityChest(true,'essence')).toBeNull();
    store.getState().spendEncounterStones(1);
    expect(read()).toMatchObject({chestRedemptionsAfterReturn:[reward],timeBudget:receipt.timeBudget,
      herbs:receipt.herbs,stones:receipt.stones,issues:[]});
    expect(receipt.chestRedemptionsAfterReturn).toEqual([]); // prior view isn't mutated
    const next=restore(store.getState());
    expect(readSettledReturn(next)).toMatchObject({observed:false, important:null, chestRedemptionsAfterReturn:null});
  });
  it('durable writer refuses stale maps or a full disk before exposing a chest or an offline receipt', () => {
    const data = new Map<string,string>();
    let diskFull = false;
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem:(k:string)=>data.get(k) ?? null,
      setItem:(k:string,v:string)=>{if(diskFull)throw Error('quota'); data.set(k,v);},
    });
    const write = createSaveSession();
    vi.spyOn(saveSession,'write').mockImplementation(write.write);
    const s=garden(0), end=T+(DAY+4*3600)*1000;
    const original=serializeSave(s,T);
    data.set(SAVE_KEY,original);
    write.load();
    store.setState(s);
    vi.spyOn(Date,'now').mockReturnValue(end);
    diskFull=true;
    store.getState().resumeFromBackground(T);
    expect(store.getState().saveStatus).toBe('unavailable');
    expect(store.getState().lastSavedAt).toBe(T); expect(read().context).toBe('unrecorded');
    expect(data.get(SAVE_KEY)).toBe(original);
    diskFull=false;store.getState().resumeFromBackground(T);
    const returned=data.get(SAVE_KEY)!;
    expect(returned).not.toBe(original); expect(read().context).toBe('same-settlement');
    const wallet=store.getState().spiritStones, chests={...store.getState().longevityChests};
    data.set(SAVE_KEY,original); // another writer has replaced the store
    expect(store.getState().openLongevityChest(true)).toBeNull();
    expect(store.getState().saveStatus).toBe('stale');
    expect(read().chestRedemptionsAfterReturn).toEqual([]);
    expect(store.getState().longevityChests).toEqual(chests);
    expect(store.getState().spiritStones).toBe(wallet);
    expect(data.get(SAVE_KEY)).toBe(original);
    data.set(SAVE_KEY,returned); diskFull=true;
    expect(store.getState().openLongevityChest(true)).toBeNull();
    expect(read().chestRedemptionsAfterReturn).toEqual([]);
    diskFull=false;
    const award=store.getState().openLongevityChest(true);
    expect(award?.count).toBe(1); expect(read().chestRedemptionsAfterReturn).toEqual([award]);
    const saved=parseSave(data.get(SAVE_KEY)!,end);
    expect(saved?.spiritStones).toBe(wallet+award!.spiritStones);
    expect(saved?.longevityChests).toEqual({});
  });
  it('closes only the observed Store receipt; old epoch, late close, double close never collect or discard the new visit', () => {
    const first=resumeCultivation(garden(),T+600000);
    store.setState({...first,saveEpoch:24});
    const {ticket} = currentReturn();
    const second=resumeCultivation(first,T+1200000);
    store.setState(second); expect(dismissSeenReturn(ticket)).toEqual({ok:false,reason:'different-receipt'});
    store.setState({...second,saveEpoch:25}); expect(dismissSeenReturn(ticket)).toEqual({ok:false,reason:'different-file'});
    const live=currentReturn(); expect(live.journal.timeBudget.elapsed).toBe(600);
    const bytes=serializeSave(store.getState(),T+1200000);
    expect(dismissSeenReturn(live.ticket)).toEqual({ok:true});
    expect(dismissSeenReturn(live.ticket)).toEqual({ok:false,reason:'different-receipt'});
    expect(serializeSave(store.getState(),T+1200000)).toBe(bytes);
  });
  it('only the historical same gate is shown once; the two successive stages remain distinct despite sharing a route', () => {
    const base=createInitialState(T);
    const s={...base,realmIndex:1,unlockedSystems:[...REALMS[1].unlocksSystems]};
    const readings=([0,1] as const).map(stage=>{
      const a=resumeCultivation({...s,realmSubStage:stage},T+7200000), journal=readSettledReturn(a);
      const diagnosis=a.pendingOfflineSummary!.diagnosis;
      expect(diagnosis.primaryAction.kind).toBe('breakthrough_ready');
      expect(diagnosis.goalDelta?.beforePct).not.toBe(diagnosis.goalDelta?.afterPct);
      expect(diagnosis.subline).toBe(diagnosis.primaryAction.label); // existing modal suppresses equal subline
      expect(diagnosis.goalDelta?.label).not.toBe(diagnosis.subline);
      return {anchor:diagnosis.primaryAction.guideTarget,phase:journal.recordedAt?.stage,label:diagnosis.goalDelta!.label};
    });
    expect(readings[0].anchor).toBe(readings[1].anchor);
    expect(readings[0].phase).not.toBe(readings[1].phase); expect(readings[0].label).not.toBe(readings[1].label);
  });
  it('does not trust a copied modal object to recover a before snapshot or post-return redemptions', () => {
    const after=resumeCultivation(garden(),T+600000);
    const r=readSettledReturn({...after,pendingOfflineSummary:{...after.pendingOfflineSummary!}});
    expect(r).toMatchObject({context:'retained-only',observed:false, coverage:{fixedAward:false}, herbs:{start:null,net:null},
      chestRedemptionsAfterReturn:null});
  });
  it('keeps events unknown for incomplete historic evidence instead of reporting that nothing happened', () => {
    const s=garden(0);
    expect(readReturnLedger(s,{elapsedSec:600})).toMatchObject({coverage:{events:'none'},important:null});
    expect(readReturnLedger(s,{elapsedSec:600,relicGrowth:[]})).toMatchObject({coverage:{events:'partial'},important:null});
    expect(readReturnLedger(s,{urgentDispatchSpawned:true})).toMatchObject({coverage:{events:'partial'},important:[{kind:'dispatch'}]});
    expect(readSettledReturn(resumeCultivation(s,T+600000)).coverage.events).toBe('recorded');
  });
  it('full wallet plus historic unpaid milestone distinguishes the fixed gift from passive income; proof is never a manual win', () => {
    const s=garden(0); Object.assign(s,{realmIndex:5,unlockedSystems:[...REALMS[5].unlocksSystems],
      bestTowerWave:54,towerPeakWave:54,imprintedSweepWave:54,timeDew:120,qi:REALMS[5].qiCap,reincarnationCount:1});
    s.towerAuto.enabled=true; s.clones.slots[0].job='travel'; s.caveGrid[1][0].buildingId='sword_pool';
    const r=readSettledReturn(resumeCultivation(s,T+3*DAY*1000));
    expect(r.fixedAward?.dew).toBe(45);
    expect(r.dew.chargeRoomNow).toBe(0);
    expect(r.tower.blockedAt).not.toBeNull();
    expect(r.important).toContainEqual({kind:'dispatch'});
    expect(r.tower.manualVictoriesDuringAbsence).toBeNull();
    expect(r.issues).toEqual([]);
  });
  it('distinguishes asking a blocked patrol to try again from paying to strengthen and actually crossing the old door', () => {
    const base=createInitialState(T,()=>.5), realm=4;
    const veteran={...base,realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems],
      qi:REALMS[realm].qiCap*1.2,bestTowerWave:4,towerPeakWave:4,imprintedSweepWave:4,soundEnabled:false,
      towerAuto:{...base.towerAuto,enabled:true}};
    const blocked=resumeCultivation(veteran,T+600000);
    expect(readSettledReturn(blocked).tower).toMatchObject({blockedAt:45,autoRetried:false});
    vi.spyOn(Date,'now').mockReturnValue(blocked.lastSavedAt);
    store.setState(restore(blocked));
    store.getState().retryTowerAuto();
    const same=resumeCultivation(store.getState(),T+1200000);
    expect(same.bestTowerWave).toBe(44);
    expect(readSettledReturn(same).tower).toMatchObject({blockedAt:45,autoRetried:false,manualVictoriesDuringAbsence:null});
    store.setState(restore(blocked));
    expect(store.getState().temperBody(1)).toBe(true);
    const invested=store.getState();
    expect(invested.qi).toBeLessThan(blocked.qi);
    const b=resumeCultivation(invested,T+1200000);
    expect(b.bestTowerWave).toBe(49);
    expect(readSettledReturn(b).tower).toMatchObject({blockedAt:50,autoRetried:true,manualVictoriesDuringAbsence:null});
  });
  it('does not reset the cap or give an unsigned estimate when a complete recorded overnight is re-opened after a short visit', () => {
    const s=garden(9), first=resumeCultivation(s,T+600000), r=readSettledReturn(first);
    const short=resumeCultivation(first,T+605000);
    expect(short.pendingOfflineSummary).toBe(first.pendingOfflineSummary);
    expect(readSettledReturn(short).timeBudget.elapsed).toBe(600);
    expect(readSettledReturn(short).herbs).toEqual(r.herbs);
    expect(readSettledReturn(restore(short)).timeBudget.elapsed).toBeNull();
  });
  it.each([
    {ms:10, parts:[5,5], strike:0,left:1.84},
    {ms:1000,parts:[500,500],strike:0,left:.85},
    {ms:1001,parts:[999,1,1],strike:0,left:.849},
    {ms:1849,parts:[1000,849],strike:0,left:.001},
    {ms:1850,parts:[500,500,850],strike:1,left:1.85},
    {ms:1851,parts:[1849,2],strike:1,left:1.849},
    {ms:5550,parts:[1850,1850,1850],strike:3,left:1.65},
  ])('paid interrupted strike at $ms ms using true V21 roundtrips', ({ms,parts,strike,left}) => {
    const before = activeStrike();
    expect(before.spiritStones).toBe(73200);
    let split:GameState=restore(before);
    for (const delta of parts) split=restore(resumeCultivation(split,split.lastSavedAt+delta));
    store.setState(restore(before)); for (const delta of parts) store.getState().tick(delta/1000);
    for (const result of [store.getState(),split,resumeCultivation(before,T+ms)]) {
      const trial=result.refiningTrial!;
      expect(trial.strike).toBe(strike); expect(trial.strikeTimeLeft).toBeCloseTo(left,10);
      expect(result.spiritStones).toBe(73200); expect(trial.hp).toBe(split.refiningTrial?.hp);
    }
  });
  it.each(['raw','base64-utf8-bom'])('a manually imported V20 (%s) uses its historical strike clock only once, even when the V21 retains privileges', format => {
    const contents = new Map<string,string>();
    vi.stubGlobal('localStorage',{getItem:(k:string)=>contents.get(k) ?? null,setItem:(k:string,v:string)=>contents.set(k,v)});
    vi.spyOn(saveSession,'write').mockImplementation(createSaveSession().write);
    const s=activeStrike();
    const raw20=JSON.stringify({...JSON.parse(serializeSave(s,T)),schemaVersion:20});
    const now=vi.spyOn(Date,'now').mockReturnValue(T+500);
    expect(store.getState().importSaveBase64(format==='raw' ? raw20 : encodeSave('\ufeff'+raw20))).toBe(true);
    const migrated=store.getState();
    expect(migrated.legacyV20Privileges).not.toBeNull();
    expect(migrated.refiningTrial?.strikeTimeLeft).toBe(1.85);
    // Half a second of ordinary cultivation was not rounded away with the V20 strike.
    expect(migrated.qi).toBeGreaterThan(s.qi);
    const v21=serializeSave(migrated,T+500);
    now.mockReturnValue(T+1000);
    expect(store.getState().importSaveBase64(v21)).toBe(true);
    expect(store.getState().refiningTrial?.strikeTimeLeft).toBeCloseTo(1.35,10);
    const saved=contents.get(SAVE_KEY)!;
    now.mockReturnValue(T+1010);
    expect(store.getState().importSaveBase64(saved)).toBe(true);
    expect(store.getState().refiningTrial?.strikeTimeLeft).toBeCloseTo(1.34,10);
    expect(store.getState().spiritStones).toBe(73200);
  });
  it('resolves the already paid ritual across the cap without minting a second payment or an award on reopen', () => {
    const before=activeStrike(), first=resumeCultivation(before,T+3*DAY*1000);
    expect(first.refiningTrial).toBeNull();
    expect(first.pendingOfflineSummary?.refining?.relicId).toBe('relic_wooden_sword');
    const stamp=first.lastSavedAt;
    const raw=serializeSave(first,stamp);
    const reopened=resumeCultivation(restore(first),stamp);
    expect(reopened.pendingOfflineSummary).toBeNull(); expect(serializeSave(reopened,stamp)).toBe(raw);
  });
});
