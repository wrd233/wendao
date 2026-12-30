import {describe, expect, it} from 'vitest';
import {ARENA_MASTER_MAP, ARENA_MASTERS, type MasterId} from '../../data/arena';
import {REALMS} from '../../data/realms';
import {RELICS} from '../../data/relicsAndTechniques';
import {createInitialState, parseSave, serializeSave} from '../saveEngine';
import {recordMasterVictory} from '../arenaRules';
import {queueCuratedPick, resolveCuratedPick} from '../curatedPickEngine';
import {collectRelics} from '../equipmentCollection';
import {seededRandom} from '../../utils/random';
import {createRewardFork, previewBattleReward, replayBattleRewards, settleBattleReward, type RewardPolicy} from './index';
import type {GameState} from '../../types/game';
const now=1788000000000;
const start=():GameState=>({...createInitialState(now,seededRandom(17)),realmIndex:4,bestTowerWave:39,
  unlockedSystems:[...REALMS[4].unlocksSystems]});
const lu={masterId:'lu_qingsong' as const};
const order: MasterId[]=['lu_qingsong','tang_luoyi','shi_wulei','gu_yinpo','mo_xuanji'];
const policies: RewardPolicy[]=['existing','direct','encounter'];

describe('isolated native victory payout',()=>{
  it('replays baseline from identical draws, including the earned direction, and never mutates inputs',()=>{
    const s=start(), backup=structuredClone(s), one=settleBattleReward(s,lu,'existing',99);
    expect(one.patch).toEqual(recordMasterVictory(s,lu.masterId,[],seededRandom(99)));
    expect(one.draws).toHaveLength(3);
    for(const p of policies){expect(previewBattleReward(s,lu,p)).toEqual(previewBattleReward(s,lu,p));
      expect(settleBattleReward(s,lu,p,99)).toEqual(settleBattleReward(s,lu,p,99));}
    expect(s).toEqual(backup);
  });
  it('matches the actual opening attack; winning too fast or waiting through many turns cannot farm a better target',()=>{
    const s=start();
    const seen={...lu, observedOpening:ARENA_MASTER_MAP.lu_qingsong.patterns[0]};
    expect(previewBattleReward(s,seen,'encounter')).toMatchObject({opening:'blink_slash',openingObserved:true,slot:'weapon'});
    expect(settleBattleReward(s,lu,'encounter',22)).toEqual(settleBattleReward(s,seen,'encounter',22));
    expect(()=>previewBattleReward(s,{...lu,observedOpening:'golden_reflect'},'encounter')).toThrow(/firstTelegraph/);
  });
  it.each(policies)('keeps an old head and its queued direction, then roundtrips and redeems that head with %s',p=>{
    let s=start(); s={...s,...queueCuratedPick(s,'thunder',seededRandom(32))};
    s={...s,...queueCuratedPick(s,'sword')};
    const one=settleBattleReward(s,lu,p,25), a={...s,...one.patch};
    expect(a.pendingCuratedPick).toEqual(s.pendingCuratedPick);
    expect(a.queuedCuratedPicks.slice(0,1)).toEqual(s.queuedCuratedPicks);
    expect(a.queuedCuratedPicks.length).toBe(s.queuedCuratedPicks.length+Number(p==='existing'));
    const back=parseSave(serializeSave(a,now),now)!;
    expect(back.pendingCuratedPick).toEqual(s.pendingCuratedPick);
    const after={...back,...resolveCuratedPick(back,back.pendingCuratedPick!.optionIds[0],seededRandom(7))};
    expect(after.queuedCuratedPicks.length).toBe(back.queuedCuratedPicks.length-1);
    expect(after.pendingCuratedPick).not.toBeNull();
    const again=settleBattleReward(after,lu,p,1);
    expect(again.patch).toBeNull(); expect(again.draws).toEqual([]);
  });
  it.each(policies)('retains every fixed resource, blueprint and prize; non-box pact payments untouched: %s',p=>{
    for(const {id,reward} of ARENA_MASTERS){
      const s={...start(),realmIndex:11,ascensionCount:1,gacha:{...start().gacha,pityEpic:9,pityMythic:49,totalDraws:86}};
      const signed=['no_ultimate'] as const;
      const base={...s,...recordMasterVictory(s,id,signed,seededRandom(0x871205))};
      const cand={...s,...settleBattleReward(s,{masterId:id,pacts:signed},p,0x871205).patch};
      for(const key of ['spiritStones','immortalSeekTokens','reforgeStones','ownedStarCores','spiritFires','defeatedMasters','lifeDefeatedMasters'] as const)
        expect(cand[key],id+':'+key).toEqual(base[key]);
      expect(cand.bazaar.blueprints).toEqual(base.bazaar.blueprints);
      expect(cand.gacha.pityMythic).toBe(49); expect(cand.gacha.pityEpic).toBe(9);
      if(reward.prize?.kind==='relic')expect(cand.ownedRelics).toContain(reward.prize.itemId);
      if(reward.prize?.kind==='technique')expect(cand.unlockedTechniques).toContain(reward.prize.itemId);
      const again=settleBattleReward(cand,{masterId:id,pacts:signed},p,73);
      expect(again.draws).toHaveLength(0);
      expect(again.patch).toEqual(recordMasterVictory(cand,id,signed,()=>{throw Error('rematch rolled');}));
    }
  });
  it('keeps native entitlement rather than assigning cash if no candidate item is legal',()=>{
    const s={...start(),bestTowerWave:0,realmIndex:2,lifeDefeatedMasters:order.slice(0,2)};
    const first=settleBattleReward(s,{masterId:order[2]},'encounter',817,'draft'); // use direct when cadence 4
    expect(first.extra).toBe('materials');
    const rare=settleBattleReward({...s,lifeDefeatedMasters:order.slice(0,3)},{masterId:order[3]},'encounter',817,'draft');
    expect(rare.extra).toBe('old-box-preserved');expect(rare.patch?.pendingCuratedPick?.optionIds).toHaveLength(3);
  });
  it('respects legal duplicate conversion at maximum, training not reset; grants are never auto-equips',()=>{
    let s=start(); const ids=RELICS.filter(r=>!r.upperRealm).map(r=>r.id);
    s={...s,...collectRelics(s,ids),relicStars:Object.fromEntries(ids.map(i=>[i,5])),relicRefineLevels:Object.fromEntries(ids.map(i=>[i,10])),
      gacha:{...s.gacha,pityMythic:49,pityEpic:9},lifeDefeatedMasters:order.slice(0,2)};
    const one=settleBattleReward(s,{masterId:order[2]},'encounter',991);
    expect(one.grant).toMatchObject({isNew:false,fromStar:5,toStar:5,fromRefine:10,toRefine:10});
    const after={...s,...one.patch};expect(after.gacha.heavenShards).toBeGreaterThan(s.gacha.heavenShards);
    expect(after.equippedBySlot).toEqual(s.equippedBySlot);
    expect([after.gacha.pityEpic,after.gacha.pityMythic]).toEqual([9,49]);
  });
  it('never loses an entitlement to a wallet too large to represent the whole material credit',()=>{
    const s={...start(),relicEssence:2**60};
    const step=settleBattleReward(s,lu,'encounter',1713);
    expect(step.reason).toBe('material-precision');expect(step.patch?.relicEssence).toBeUndefined();
    expect(step.patch?.pendingCuratedPick?.optionIds).toHaveLength(3);
    expect(s.pendingCuratedPick).toBeNull();
  });
  it('permits a separate new-life payment but never a second historical prestige or first-prize print',()=>{
    const s={...start(),defeatedMasters:order.slice(),reincarnationCount:2};
    const w={...s,...settleBattleReward(s,{masterId:'mo_xuanji'},'encounter',1).patch};
    expect(w.defeatedMasters).toEqual(s.defeatedMasters);expect(w.bazaar.blueprints).toEqual(s.bazaar.blueprints);
    expect(w.lifeDefeatedMasters).toEqual(['mo_xuanji']);expect(w.spiritStones-s.spiritStones).toBe(ARENA_MASTER_MAP.mo_xuanji.reward.stones);
  });
  it('network retries of a real same-pact payout reuse one receipt in the isolated fork',()=>{
    const s=start(), fork=createRewardFork(s,'encounter');
    const f={...lu,number:1,seed:923,source:'life-1:duel-1'};
    const first=fork.commit(f), after=fork.state();
    expect(first.status).toBe('applied');
    expect(fork.commit(f)).toEqual({status:'replayed',log:first.log});expect(fork.state()).toBe(after);
    expect(fork.commit({...f,seed:924}).status).toBe('conflict');
    expect(fork.commit({...f,source:'late',number:4}).status).toBe('out-of-order');
    const sign={...f,number:2,source:'life-1:duel-2',pacts:['no_ultimate'] as const};
    fork.commit(sign); const paid=fork.state();
    expect(paid.spiritStones-after.spiritStones).toBe(312);
    expect(fork.commit(sign).status).toBe('replayed');expect(fork.state()).toBe(paid);
    const again=fork.commit({...sign,number:3,source:'life-1:duel-3'});
    expect(again.status).toBe('applied');expect(fork.state().spiritStones-paid.spiritStones).toBe(208);
    expect(replayBattleRewards(s,fork.frames(),'encounter').state).toEqual(fork.state());
  });
  it('rejects duplicate or out-of-order ingress, stale paid victory is never a second extra',()=>{
    const frame={...lu,number:1,seed:7,source:'session:1'}, s=start(), saved=structuredClone(s);
    const a=replayBattleRewards(s,[frame,{...frame,source:'session:2',number:2}],'encounter');
    expect(a.receipts[1].earned.amounts).toEqual([]); expect(a.receipts[1].draws).toEqual([]);
    expect(()=>replayBattleRewards(s,[{...frame,number:2}],'direct')).toThrow(/orderOrSource/);
    expect(()=>replayBattleRewards(s,[frame,{...frame,number:2}],'direct')).toThrow(/orderOrSource/);
    expect(()=>settleBattleReward(s,lu,'direct',.2)).toThrow(/seed/);expect(s).toEqual(saved);
  });
});
