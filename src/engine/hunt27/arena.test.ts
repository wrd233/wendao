import {afterEach,describe,expect,it,vi} from 'vitest';
import {ARENA_MASTERS,type MasterId} from '../../data/arena';
import {REALMS} from '../../data/realms';
import {startArenaEncounter,readArenaChoice,claimArenaChoice} from '../../store/firstJourney/arena';
import {confirmArenaMaterial27,inspectArenaMaterial27,startArenaMaterial27} from '../../store/hunt27/arenaRoute';
import {useWorldStore} from '../../store/worldStore';
import {useGameStore} from '../../store/useGameStore';
import type {GameState} from '../../types/game';
import {seededRandom} from '../../utils/random';
import {newOriginal,projectLifetime,readLifetime} from '../natalCraft/lifetime/core';
import {readArenaRelicChance27,settleArenaEncounter} from '../battleRewards/encounter23';
import {queueCuratedPick} from '../curatedPickEngine';
import {createInitialState,parseSave,serializeSave} from '../saveEngine';
import {readArenaRoutes27,readArenaMaterial27} from './arenaRoutes';
import type {DuelEngine} from '../combat/DuelEngine';

const now=1790000000000, get=useWorldStore.getState;
function specimen(realm=10):GameState {
  const s=createInitialState(now,seededRandom(73));
  return {...s,herbs:{},realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems]};
}
function mount(s:GameState) {
  useWorldStore.setState({...s,saveStatus:'ready',saveEpoch:get().saveEpoch+1});
  vi.spyOn(Math,'random').mockImplementation(seededRandom(17));
}
function finish(duel:DuelEngine,assist=true) {
  duel.setAssist(assist);
  for(let i=0;i<48000&&!duel.getHud().result;i++)duel.step();
  expect(duel.getHud().result).not.toBeNull();
  return duel.getHud().result;
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()});

describe('ranked material alternatives use the true duel and a single payment',()=>{
  const ids=['gu_yinpo','tang_luoyi','shi_wulei','ning_jizhen'] as const;
  it.each(ids)('%s: no tower progress, real first win, full-purse control, direct material versus an old unopened queue',id=>{
    const fixture=specimen();
    let s={...fixture,...queueCuratedPick(fixture,'sword',seededRandom(42))};
    s={...s,...queueCuratedPick(s,'poison',seededRandom(43))};
    expect(s.bestTowerWave).toBe(0);
    const q=readArenaMaterial27(s,id)!;
    expect(q).toMatchObject({first:true,ready:true,pacts:[],stock:0,limit:2});
    mount(s);
    expect(startArenaMaterial27(id,'wrong')).toBeNull();
    const h=confirmArenaMaterial27(inspectArenaMaterial27(id)!)!;
    expect(finish(h.duel)).toBe('victory');
    const r=h.read();expect(r.state).toBe('credited');if(r.state!=='credited')throw Error(r.state);
    expect(r.receipt.exchange).toMatchObject({masterId:id,count:1,material:q.material,stones:q.stones,gross:q.gross,net:q.net});
    expect(r.receipt.ledger.amounts).toContainEqual({kind:'herb',id:q.material,before:0,after:1,delta:1});
    expect(get().herbs[q.material]).toBe(1);
    expect(get().spiritStones).toBe(s.spiritStones+q.net);
    expect(get().queuedCuratedPicks).toEqual(s.queuedCuratedPicks);
    expect(get().pendingCuratedPick).toEqual(s.pendingCuratedPick);
    const persisted=parseSave(serializeSave(get(),now),now)!;
    expect(persisted.herbs[q.material]).toBe(1);
    mount(persisted);expect(h.read().state).toBe('session-changed');
    const repeat=startArenaEncounter(id,{receipts:true})!;
    expect(finish(repeat.duel)).toBe('victory');
    expect(get().herbs[q.material]).toBe(1);expect(get().spiritStones).toBe(persisted.spiritStones);
    expect(repeat.read()).toMatchObject({state:'credited',receipt:{exchange:null,newBoxes:0,detail:{draws:0}}});
    const old=readArenaChoice()!;expect(claimArenaChoice(old,old.optionIds[0])).toMatchObject({ok:true,origin:null});
    expect(claimArenaChoice(old,old.optionIds[0]).ok).toBe(false);
    mount(s);
    const native=startArenaEncounter(id,{receipts:true})!;
    expect(finish(native.duel)).toBe('victory');expect(get().herbs[q.material]??0).toBe(0);
    expect(get().spiritStones).toBe(s.spiritStones+q.gross);
  });
  it('one signed rematch pays one genuine extra stem, then stops silently at the existing directed recipe amount',()=>{
    const id='gu_yinpo', m='corrosive_vine';mount(specimen());
    for(let i=0;i<2;i++){
      const q=readArenaMaterial27(get(),id)!, old=get().spiritStones;
      const accepted=inspectArenaMaterial27(id)!;
      const h=confirmArenaMaterial27(accepted)!;
      expect(confirmArenaMaterial27(accepted)).toBeNull();
      expect(h.duel.getHud().forbidUltimate).toBe(i===1);
      expect(finish(h.duel)).toBe('victory');
      expect(h.read()).toMatchObject({state:'credited',receipt:{exchange:{first:i===0,pacts:i?['no_ultimate']:[],stockAfter:i+1}}});
      expect(get().spiritStones-old).toBe(q.gross-q.stones);
    }
    expect(readArenaMaterial27(get(),id)).toMatchObject({ready:false,reason:'already-enough'});
    expect(startArenaMaterial27(id,m)).toBeNull();expect(get().arenaPactClears[id]).toBe(1);
  });
  it('legacy ranked constructor no longer forces a routine box or creates a second entitlement; old standalone compatibility receipt is unrelated',()=>{
    mount(specimen());const original=get().spiritStones;
    const a=useGameStore.getState().createMasterDuel('lu_qingsong')!;
    expect(finish(a)).toBe('victory');expect(get().spiritStones).toBe(original+520);
    expect(get().pendingCuratedPick).toBeNull();
    expect(finish(useGameStore.getState().createMasterDuel('lu_qingsong')!)).toBe('victory');
    expect(get().spiritStones).toBe(original+520);expect(get().queuedCuratedPicks).toEqual([]);
  });
  it('only authorizes the quote seen: wrong material, copied/replayed ticket, stale stock and cross-save intent are refused',()=>{
    const s=specimen(),id='gu_yinpo';mount(s);
    const t=inspectArenaMaterial27(id)!;
    expect(confirmArenaMaterial27({...t})).toBeNull();
    useWorldStore.setState({herbs:{...s.herbs,corrosive_vine:1}});
    expect(confirmArenaMaterial27(t)).toBeNull();
    const old=inspectArenaMaterial27(id)!;mount(s);expect(confirmArenaMaterial27(old)).toBeNull();
    const fresh=inspectArenaMaterial27(id)!, h=confirmArenaMaterial27(fresh)!;
    useWorldStore.setState({herbs:{...s.herbs,corrosive_vine:1}});
    expect(finish(h.duel)).toBe('victory');
    expect(h.read()).toMatchObject({state:'credited',receipt:{exchange:null}});
    expect(get().herbs.corrosive_vine).toBe(1);expect(get().spiritStones-s.spiritStones).toBe(2400);
  });
  it('shows a displaced breakthrough without enforcing a savings rule; changed economic terms are not silently accepted',()=>{
    const s=specimen(4),id='gu_yinpo';s.spiritStones=(REALMS[4].breakthroughReq.spiritStones??0)-2400;
    mount(s);expect(readArenaMaterial27(s,id)).toMatchObject({ready:true,breakthroughBudget:{displaced:true}});
    const t=inspectArenaMaterial27(id)!;useWorldStore.setState({spiritStones:s.spiritStones+1000});
    expect(confirmArenaMaterial27(t)).toBeNull();
    expect(readArenaMaterial27({...s,spiritStones:2**60},id)).toMatchObject({ready:false,reason:'purse-cannot-pay'});
  });
  it('real loss, abandonment and disk failure never grant an exchange',()=>{
    const id='gu_yinpo',m='corrosive_vine',s=specimen(2);mount(s);
    const closed=startArenaMaterial27(id,m)!;closed.close();expect(closed.read().state).toBe('closed');
    const stopped=startArenaMaterial27(id,m)!;stopped.duel.stop();
    finish(stopped.duel);expect(stopped.read().state).toBe('closed');expect(get().lifeDefeatedMasters).not.toContain(id);
    const loss=startArenaMaterial27(id,m)!;expect(finish(loss.duel,false)).toBe('defeat');expect(loss.read().state).toBe('defeat');
    expect(get().herbs[m]??0).toBe(0);
    const hi=specimen();mount(hi);const h=startArenaMaterial27(id,m)!;
    vi.stubGlobal('window',{});vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{throw Error('synthetic quota')}});
    expect(finish(h.duel)).toBe('victory');expect(h.read().state).toBe('cannot-save');
    expect(get().herbs[m]??0).toBe(0);expect(get().spiritStones).toBe(hi.spiritStones);expect(get().lifeDefeatedMasters).not.toContain(id);
  });
  it.each([511,512])('a fixed original and its optional herb are atomic at %s physical rows',n=>{
    const s=specimen(),b=readLifetime(s),id='shi_wulei',m='scorpion_grass';
    while(b.items.length<n){
      const o=newOriginal(b,'relic_wooden_sword','synthetic:arena-capacity:'+b.seq);b.seq++;b.items.push(o);
    }
    mount({...s,...projectLifetime(s,b)});
    const h=startArenaMaterial27(id,m)!;
    expect(finish(h.duel)).toBe('victory');
    if(n===512){
      expect(h.read()).toMatchObject({state:'cannot-save',reason:'invalid-original-book'});
      expect(get().lifeDefeatedMasters).not.toContain(id);expect(get().herbs[m]??0).toBe(0);
      expect(get().spiritStones).toBe(s.spiritStones);
    } else {
      expect(h.read()).toMatchObject({state:'credited',receipt:{exchange:{stockAfter:1}}});
      expect(get().relicLifetime?.items.at(-1)?.species).toBe('relic_cloud_sword');
      expect(parseSave(serializeSave(get(),now),now)?.relicLifetime?.items).toHaveLength(512);
    }
  });
  it('rewards and old special choices are different from passive source sightings, unknown availability or a free probability promise',()=>{
    const s=specimen(), id:MasterId='shi_wulei';
    vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('preview advanced random')});
    expect(readArenaRelicChance27(s,id,'relic_cloud_sword')).toMatchObject({kind:'fixed',probability:1});
    expect(readArenaRelicChance27({...s,lifeDefeatedMasters:[id]},id,'relic_cloud_sword').kind).toBe('none');
    expect(readArenaRelicChance27(s,id,'bogus').kind).toBe('none');
    const near={...s,bestTowerWave:22,lifeDefeatedMasters:['lu_qingsong','tang_luoyi'] as MasterId[]};
    const answer=settleArenaEncounter(near,id,[])!;
    expect(answer.detail.extra).toBe('linked-relic');
    const item=answer.detail.additionalGrant!.itemId, c=readArenaRelicChance27(near,id,item);
    expect(c.kind).toBe('weighted');expect(c.probability).toBe(c.numerator/c.denominator);
    const end={...near,lifeDefeatedMasters:ARENA_MASTERS.filter(m=>m.tier==='ren'&&m.id!==id).map(m=>m.id)};
    const pick=settleArenaEncounter(end,id,[])!;
    expect(pick.detail.extra).toBe('distinct-choice');
    for(const seat of pick.detail.choices.filter(x=>x.startsWith('relic:')))
      expect(readArenaRelicChance27(end,id,seat.slice(6))).toMatchObject({kind:'choice',probability:null});
    expect(readArenaRoutes27({...s,realmIndex:0}).every(q=>!q.ready)).toBe(true);
  });
});
