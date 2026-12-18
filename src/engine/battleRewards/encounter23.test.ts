import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARENA_MASTERS, type MasterId } from '../../data/arena';
import { REALMS } from '../../data/realms';
import { RELICS } from '../../data/relicsAndTechniques';
import { queueCuratedPick, resolveCuratedPick } from '../curatedPickEngine';
import { collectRelics } from '../equipmentCollection';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { seededRandom } from '../../utils/random';
import { previewArenaEncounter, settleArenaEncounter } from './encounter23';
import { readArenaItemSource,readArenaSourceIndex } from './arenaSources';
import { claimArenaChoice,readArenaChoice,readArenaEntry,startArenaEncounter } from '../../store/firstJourney/arena';
import { useWorldStore } from '../../store/worldStore';
import { previewArenaVictory, previewCuratedOption } from '../treasurePreview';
import type { GameState } from '../../types/game';
import { fixedMasterAward,recordMasterVictory } from '../arenaRules';

const time=1790000000000, order: MasterId[]=['lu_qingsong','tang_luoyi','shi_wulei','gu_yinpo','mo_xuanji'];
const s0=()=>({...createInitialState(time,seededRandom(23)),realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],bestTowerWave:39});
const apply=(s:GameState,i:MasterId)=>{const step=settleArenaEncounter(s,i,[]); if(!step)throw Error('overflow');return {s:{...s,...step.patch},d:step.detail};};
let epoch=0;
function load(s:GameState) { useWorldStore.setState({...s,saveEpoch:++epoch,saveStatus:'ready'}); }
function finish(id:MasterId){
  const h=startArenaEncounter(id,{receipts:true});expect(h).not.toBeNull();if(!h)throw Error(id);
  h.duel.setAssist(true);for(let i=0;i<36000 && !h.duel.getHud().result;i++)h.duel.step();
  expect(h.duel.getHud().result).toBe('victory');return h;
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('receipt-capable arena, separate from the old fullReward client',()=>{
  it('does not touch RNG or disclose three unrolled choices; keeps the old quote for the old host',()=>{
    const s=s0(),raw=serializeSave(s,time);
    vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('preview advanced a random stream');});
    expect(previewArenaEncounter(s,order[0])).toMatchObject({newBoxes:0,rolledIds:null,opportunity:'material',basis:'opponent-and-distinct-wins'});
    expect(previewArenaVictory(s,order[0])?.newBox?.position).toBe('head');expect(serializeSave(s,time)).toBe(raw);
  });
  it('only emits a new head with independent immediate uses; never rolls and discards options',()=>{
    for (let seed=0;seed<24;seed++) {
      let s={...s0(),caveLeylines:createInitialState(time,seededRandom(seed)).caveLeylines};
      let boxes=0, draws=0;
      for(const id of order){
        const {s:after,d}=apply(s,id);
        if(d.extra==='distinct-choice'){
          boxes++;expect(d.draws).toBe(3);
          expect(after.pendingCuratedPick?.optionIds).toEqual(d.choices);
          const uses=d.choices.map(x=>{const v=previewCuratedOption(after,x)!;
            if(v.kind==='codex'){expect(v.codexAdded).toContain(v.targetId);return 'know';}
            expect(v.newAndWearable || v.equipmentGrant?.brokePhantom).toBeTruthy();
            return v.availabilityIfClaimed?.equip?.native.slot;});
          expect(new Set(uses).size).toBeGreaterThanOrEqual(2);
        } else {expect(d.draws).toBe(Number(d.extra==='linked-relic'));}
        draws+=d.draws;s=after;
      }
      expect(boxes).toBeLessThanOrEqual(1);expect(draws).toBeLessThanOrEqual(4);
      expect(apply(s,order[0]).d).toMatchObject({extra:'none',draws:0,material:0});
    }
  });
  it('preserves actual rolled and deferred rights, fixed blueprints/fires/pacts and expensive duplicates',()=>{
    let s:GameState=s0();Object.assign(s,queueCuratedPick(s,'sword',seededRandom(12)));Object.assign(s,queueCuratedPick(s,'thunder'));
    const old=structuredClone(s.pendingCuratedPick), deferred=s.queuedCuratedPicks.slice();
    for(const id of order){const r=apply(s,id);expect(r.s.pendingCuratedPick).toEqual(old);expect(r.s.queuedCuratedPicks).toEqual(deferred);s=r.s;}
    const re=parseSave(serializeSave(s,time),time)!;expect(re.pendingCuratedPick).toEqual(old);
    expect(resolveCuratedPick(re,old!.optionIds[0],seededRandom(6))?.queuedCuratedPicks).toHaveLength(0);
    expect(s.bazaar.blueprints.taiyin_pool).toBe(1);
    for(const {id,reward} of ARENA_MASTERS){
      const before={...s0(),realmIndex:11,ascensionCount:1};
      const base={...before,...recordMasterVictory(before,id,['no_ultimate'],seededRandom(3))};
      const fresh={...before,...settleArenaEncounter(before,id,['no_ultimate'])?.patch};
      for(const k of ['spiritStones','immortalSeekTokens','reforgeStones','ownedStarCores','spiritFires','defeatedMasters','lifeDefeatedMasters','arenaPactClears'] as const)
        expect(fresh[k],id+':'+k).toEqual(base[k]);
      expect(fresh.bazaar.blueprints).toEqual(base.bazaar.blueprints);
      if(reward.prize?.kind==='relic')expect(fresh.ownedRelics).toContain(reward.prize.itemId);
    }
  });
  it('does not erase a fixed duplicate conversion when a pact simultaneously verifies the +25 soul clue',()=>{
    const raw=s0(), id=order[2], item='relic_cloud_sword';
    const s:GameState={...raw,...collectRelics(raw,[item]),relicStars:{...raw.relicStars,[item]:5},defeatedMasters:[id],
      daoClues:[{source:'arena',dao:'gear_soul',verified:false}]};
    const fixed=fixedMasterAward(s,id,['no_ultimate'])!;
    expect(fixed.patch.relicEssence).toBeGreaterThan(s.relicEssence);
    load(s);expect(useWorldStore.getState().recordMasterVictory(id,['no_ultimate'])).toBe(true);
    const after=useWorldStore.getState();
    expect(after.relicEssence).toBe(fixed.patch.relicEssence!+25);
    expect(after.daoClues.find(c=>c.source==='arena')?.verified).toBe(true);
    expect(after.pendingCuratedPick?.optionIds).toHaveLength(3); // legacy public host still uses fullReward
  });
  it('exposes sources over the original item catalogue without promising a rolled or currently held item',()=>{
    const rows=readArenaSourceIndex();expect(rows).toHaveLength(569);expect(rows.filter(r=>r.kind==='relic')).toHaveLength(49);
    const gift=readArenaItemSource('relic','relic_cloud_sword')!;
    expect(gift.fixedMasters).toContain('shi_wulei');expect(gift.reportedRoll).toBeNull();
    expect(readArenaItemSource('resource','relicEssence')?.newRoutes).toEqual(['material']);
    expect(rows.filter(r=>r.kind==='technique').every(r=>!r.newRoutes.includes('linked-relic'))).toBe(true);
    expect(readArenaItemSource('relic','invalid')).toBeNull();
  });
  it('no sell-to-requalify loop; material taper cannot be removed by emptying an old shelf',()=>{
    let s:GameState=s0();const all=RELICS.filter(x=>!x.upperRealm).map(x=>x.id);
    s={...s,...collectRelics(s,all),ownedRelics:['relic_wooden_sword'],lifeDefeatedMasters:order.slice(0,2)};
    const {s:next,d}=apply(s,order[2]);
    expect(d.extra).toBe('material');expect(d.material).toBe(4);expect(d.draws).toBe(0);
    expect(next.ownedRelics).toEqual(['relic_wooden_sword','relic_cloud_sword']); // separately fixed entitlement
    expect(next.pendingCuratedPick).toBeNull();
    const again=apply(next,order[2]);expect(again.d.material).toBe(0);expect(again.s.relicEssence).toBe(next.relicEssence);
    expect(settleArenaEncounter({...s,relicEssence:2**60},order[2],[])).toBeNull();
  });
  it('settles actual clocked first, repeated victory and reopened save; no state change in preview/close',()=>{
    const s=s0(); load(s);
    expect(readArenaEntry(order[0])?.terms.firstWin).toBe(true);
    const first=finish(order[0]),r=first.read();
    expect(r.state).toBe('credited');if(r.state!=='credited')throw Error(r.state);
    expect(r.receipt).toMatchObject({newBoxes:0,detail:{material:16},entry:{openNewChoice:false,oldHead:null}});
    expect(r.receipt.availability.filter(Boolean)).toHaveLength(4);
    const paid=useWorldStore.getState();expect(paid.spiritStones-s.spiritStones).toBe(520);
    expect(paid.relicEssence-s.relicEssence).toBe(16);expect(paid.immortalSeekTokens-s.immortalSeekTokens).toBe(2);
    const reopened=parseSave(serializeSave(paid,time),time);expect(reopened).not.toBeNull();load(reopened!);
    expect(first.read().state).toBe('session-changed');
    const r2=finish(order[0]);expect(r2.read()).toMatchObject({state:'credited',receipt:{detail:{extra:'none'},newBoxes:0}});
    expect(useWorldStore.getState().spiritStones).toBe(paid.spiritStones);
    r2.close();expect(r2.read().state).toBe('closed');
  });
  it('cancels abandoned, superseded and old-epoch engines even when their delayed win finishes',()=>{
    const s=s0();load(s);
    const old=startArenaEncounter(order[0],{receipts:true})!,newer=startArenaEncounter(order[0],{receipts:true})!;
    expect(old.read().state).toBe('closed');
    newer.close();old.duel.setAssist(true);
    for(let i=0;i<36000&&!old.duel.getHud().result;i++)old.duel.step();
    expect(useWorldStore.getState().lifeDefeatedMasters).toEqual([]);
    const stale=startArenaEncounter(order[0],{receipts:true})!;load(s);stale.duel.setAssist(true);
    for(let i=0;i<36000&&!stale.duel.getHud().result;i++)stale.duel.step();
    expect(stale.read().state).toBe('session-changed');expect(useWorldStore.getState().pendingCuratedPick).toBeNull();
  });
  it('rejects storage quota / stale writers at the payment boundary; never publishes a credited receipt',()=>{
    const s=s0();load(s);
    const h=startArenaEncounter(order[0],{receipts:true})!;
    vi.stubGlobal('window',{});
    vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{throw new Error('synthetic quota exceeded');}});
    h.duel.setAssist(true);
    for(let i=0;i<36000 && !h.duel.getHud().result;i++)h.duel.step();
    expect(h.duel.getHud().result).toBe('victory');expect(h.read().state).toBe('cannot-save');
    const end=useWorldStore.getState();expect(end.lifeDefeatedMasters).not.toContain(order[0]);expect(end.spiritStones).toBe(s.spiritStones);
    expect(end.relicEssence).toBe(s.relicEssence);expect(end.pendingCuratedPick).toBeNull();h.close();
  });
  it('returns no receipt on a real defeat and does not charge or grant the advertised prize',()=>{
    const s=s0();load(s);const h=startArenaEncounter('mo_xuanji',{receipts:true})!;
    h.duel.setAssist(false);for(let i=0;i<48000&&!h.duel.getHud().result;i++)h.duel.step();
    expect(h.duel.getHud().result).toBe('defeat');expect(h.read()).toEqual({state:'defeat'});
    expect(useWorldStore.getState().lifeDefeatedMasters).toEqual([]);expect(useWorldStore.getState().spiritStones).toBe(s.spiritStones);
    h.close();
  });

  it('a stale intent cannot spend an identical id in a second live box or a replacement save',()=>{
    // RNG 0 selects the first legal option, regardless of its weight. Both boxes have the same ids.
    const s=s0(), h=queueCuratedPick(s,'sword',()=>0).pendingCuratedPick!;
    load({...s,pendingCuratedPick:h,queuedCuratedPicks:['sword']});
    vi.spyOn(Math,'random').mockReturnValue(0);
    const viewed=readArenaChoice()!, id=viewed.optionIds[0], delayed=readArenaChoice()!;
    expect(claimArenaChoice(viewed,id).ok).toBe(true);
    const second=readArenaChoice()!;
    expect(second.optionIds).toEqual(viewed.optionIds);
    expect(claimArenaChoice(delayed,id)).toEqual({ok:false,reason:'stale-choice'});
    expect(claimArenaChoice({...second},id)).toEqual({ok:false,reason:'stale-choice'}); // copy isn't a ticket
    const raw=serializeSave(useWorldStore.getState(),time);
    load(parseSave(raw,time)!);
    expect(claimArenaChoice(second,id)).toEqual({ok:false,reason:'stale-choice'});
    expect(claimArenaChoice(readArenaChoice()!,id).ok).toBe(true);
    expect(readArenaChoice()).toBeNull();
  });
  it('attaches a proven same-session new choice origin; after import it never guesses an anonymous head',()=>{
    const s={...s0(),lifeDefeatedMasters:order.slice(0,4),defeatedMasters:order.slice(0,4)};load(s);
    const paid=finish(order[4]), receipt=paid.read();
    expect(receipt.state).toBe('credited');if(receipt.state!=='credited')throw Error(receipt.state);
    expect(receipt.receipt.newBoxes).toBe(1);
    const head=useWorldStore.getState().pendingCuratedPick!;const raw=serializeSave(useWorldStore.getState(),time);
    const id=head.optionIds.find(i=>i.startsWith('relic:'))!;
    const visible=readArenaChoice()!;
    expect(claimArenaChoice(visible,'absent')).toEqual({ok:false,reason:'not-offered'});
    const picked=claimArenaChoice(visible,id);expect(picked).toMatchObject({ok:true,origin:{source:'arena',sourceId:order[4]}});
    expect(claimArenaChoice(visible,id)).toEqual({ok:false,reason:'stale-choice'});
    load(parseSave(raw,time)!); // Same three ids, new epoch; no inferred provenance.
    expect(claimArenaChoice(visible,id)).toEqual({ok:false,reason:'stale-choice'});
    expect(claimArenaChoice(readArenaChoice()!,id)).toMatchObject({ok:true,origin:null});
    expect(useWorldStore.getState().ownedRelics).toContain(id.slice(6));
  });

});
