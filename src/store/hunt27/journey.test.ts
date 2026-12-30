import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PILL_MAP } from '../../data/pills';
import { REALMS } from '../../data/realms';
import { createInitialState, parseSave, SAVE_KEY } from '../../engine/saveEngine';
import { huntEncounter27, forgeCost27, reserveAfter27 } from '../../engine/hunt27/encounters';
import { runInkDuel } from '../../engine/towerInk';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { useGameStore as host } from '../useGameStore';
import { inkSynth } from '../../audio/inkSynth';
import { createHuntJourney27 } from './journey';

const get=host.getState,gourd='relic_venom_gourd',sword='relic_silk_sword',armor='relic_jiuxiao_armor';
const plan={form:'sword',stance:'A',auto:true} as const;
const field={method:'field',keep:'all'} as const;
let visit:AbortController;
const journey=()=>createHuntJourney27(get,{signal:visit.signal,subscribe:host.subscribe});
beforeEach(()=>{
  const fresh=createInitialState();createCombatTestEnvironment();visit=new AbortController();
  // Fault/transaction fixture only: fund both deliberate and ordinary bids; real natural saves audited separately.
  host.setState({...fresh,realmIndex:6,bestTowerWave:31,spiritStones:6000,herbs:{corrosive_vine:5},
    historicalRelics:[...fresh.historicalRelics,gourd,sword],unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat' as const])],
    saveStatus:'ready',saveEpoch:get().saveEpoch+1});
});
afterEach(()=>{visit.abort();host.setState(host.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;});
function encounter(j:ReturnType<typeof journey>,species:string){
  expect(j.track(species,'encounter')).toBe(true);
  const h=j.begin(plan)!;expect(h.launch()).toBe(true);const r=runInkDuel(h.setup);
  expect(r.won).toBe(true);expect(h.settle(r)).toBeTruthy();return r;
}
describe('可选定向寻器：来是冒险，去仍是原来的修行',()=>{
  it('原价、物种和原料都只取现有锻造；有生效胜利才可确认一次，不预泄禀赋',()=>{
    const j=journey();expect(j.previewForge()).toEqual({ok:false,reason:'need-fresh-encounter'});
    encounter(j,gourd);
    expect(j.read().primary).toMatchObject({kind:'preview-forge',species:gourd});
    const prior=get(), a=j.previewForge(field), b=j.previewForge({method:'directed',target:'still',keep:'all'});
    expect(a.ok&&b.ok).toBe(true);if(!a.ok||!b.ok)throw Error('quote');
    expect(a.confirm(true)).toEqual({ok:false,reason:'stale-opportunity'});
    expect(b.cost).toEqual({stones:80,units:2,material:'corrosive_vine'});
    expect(b).not.toHaveProperty('trait');expect(b).not.toHaveProperty('ticket');
    expect(b.confirm(false).ok).toBe(false);expect(get()).toBe(prior);
    expect(b.confirm(true).ok).toBe(true);expect(b.confirm(true).ok).toBe(false);
    expect(j.read().primary).toBeNull();expect(j.previewForge().ok).toBe(false);
    expect(get().spiritStones).toBe(prior.spiritStones-80);
    expect(get().herbs.corrosive_vine).toBe(prior.herbs.corrosive_vine-2);
    const made=parseSave(localStorage.getItem(SAVE_KEY)!)!.relicLifetime!.items.filter(x=>x.source.startsWith('smith:'));
    expect(made).toHaveLength(1);expect(made[0]).toMatchObject({species:gourd,source:'smith:directed:1'});
  });
  it('材料另用、换色功、换目标、读档和离场时都不能误扣旧报价',()=>{
    const j=journey();encounter(j,gourd);
    const quote=()=>{const r=j.previewForge();if(!r.ok)throw Error(r.reason);return r;};
    const q=quote();host.setState({herbs:{...get().herbs,corrosive_vine:4}});
    expect(q.confirm(true)).toEqual({ok:false,reason:'price-or-owner-changed'});
    const r=quote();host.setState({saveEpoch:get().saveEpoch+1});
    expect(r.confirm(true).ok).toBe(false);expect(j.selection()).toBeNull();
    encounter(j,gourd);const a=quote();j.track(sword,'encounter');expect(a.confirm(true).ok).toBe(false);
    encounter(j,gourd);const b=quote();visit.abort();expect(b.confirm(true).ok).toBe(false);
    expect(get().relicLifetime?.smith?.n??0).toBe(0);
  });
  it('达成条件是实战事实，不是把报告里的否改成是；未达成依然保留普通战果',()=>{
    const j=journey();host.setState({daoTiers:{alchemy_sage:2},battlePillSlots:['battle_focus',null],pills:{battle_focus:1}});
    encounter(j,gourd);const d=j.details();expect(d?.combat).toMatchObject({achieved:false,observed:{usedPills:[PILL_MAP.battle_focus.name]}});
    if(!d?.combat)throw Error('missing observation');d.combat.achieved=true;
    expect(j.details()?.combat?.achieved).toBe(false);expect(j.previewForge()).toEqual({ok:false,reason:'encounter-condition-not-met'});
    expect(j.read()).toMatchObject({primary:{kind:'review-finished-fight',floor:23}});
    expect(get().pills.battle_focus).toBe(0);expect(get().towerInk.conquered).toContain(23);
  });
  it('已完成普通首获可歇手，三种速度只在详细页，不给摆手玩家发新任务',()=>{
    const j=journey();expect(j.read().primary).toBeNull();expect(j.details()).toBeNull();
    encounter(j,gourd);const d=j.details()!;
    expect(d.natural.changesMainline).toBe(false);expect(d.encounter?.floor).toBe(23);
    expect(d.slow[0]).toMatchObject({floor:5,count:1});expect(d.deliberate[0]?.masterId).toBe('gu_yinpo');
    host.setState({herbs:{corrosive_vine:0}}); j.choosePace('patient');
    expect(j.read().primary).toMatchObject({kind:'choose-patrol',floor:5,unitsMissing:1});
    j.choosePace('natural');expect(j.read().reason).toBe('natural');expect(j.begin(plan)).toBeNull();
    j.choosePace('direct');j.pause();expect(j.read().primary).toBeNull();j.resume();expect(j.previewForge().ok).toBe(false);
    j.backToMain();expect(j.selection()).toBeNull();expect(j.read().primary).not.toMatchObject({kind:'challenge'});
    j.clear();expect(j.read().primary).toBeNull();
  });
  it('六个指定遭遇并非一场换名。雷甲有方仍须识得原件；同世试炼遵守原禁丹而不封整世猎路，巨额余额拒绝免费付款',()=>{
    const specific=[sword,'relic_iron_cleaver',gourd,'relic_earth_seal',armor,'relic_water_mirror'].map(huntEncounter27);
    expect(specific.map(x=>x?.floor)).toEqual([4,5,23,26,29,31]);expect(new Set(specific.map(x=>x?.rule)).size).toBe(6);
    expect(forgeCost27(get(),armor,field)).toMatchObject({
      material:'crimson_ginseng',cost:{stones:40,units:1},reason:'unknown-pattern'
    });
    expect(huntEncounter27('constructor')).toBeNull();
    expect(forgeCost27({...get(),spiritStones:2**62},sword,field)?.reason).toBe('unrepresentable-payment');
    const required=REALMS[2].breakthroughReq!.spiritStones!;
    expect(reserveAfter27({...get(),realmIndex:2,spiritStones:required},80)).toMatchObject({displaced:true,shortfall:80});
    const j=journey();j.track(gourd,'encounter');
    host.setState({trials:{...get().trials,activeId:'no_pills'},daoTiers:{alchemy_sage:2},
      battlePillSlots:['battle_focus',null],pills:{battle_focus:1}});
    const lawful=j.begin(plan)!;expect(lawful.setup.pills).toEqual([]);expect(lawful.launch()).toBe(true);
    expect(lawful.settle(runInkDuel(lawful.setup))).toBeTruthy();expect(get().pills.battle_focus).toBe(1);
    j.close(); j.backToMain(); expect(j.read().reason).toBe('closed');
    expect(j.choosePace('patient')).toBe(false);expect(j.track(gourd)).toBe(false);
  });
});
