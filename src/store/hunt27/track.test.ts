import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, parseSave } from '../../engine/saveEngine';
import { collectWithOrigin, awardOrigin23 } from '../../engine/battleRewards/origin23';
import { newOriginal, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { runInkDuel } from '../../engine/towerInk';
import { isTowerPaused } from '../../engine/combat/battleActivity';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { inkSynth } from '../../audio/inkSynth';
import { useGameStore as store } from '../useGameStore';
import { createHuntTracker27 } from './track';

const get = store.getState, plan = {form:'sword',stance:'A',auto:true} as const;
const gourd = 'relic_venom_gourd';
let controller: AbortController;
const tracker = () => createHuntTracker27(get,{signal:controller.signal,subscribe:store.subscribe});
beforeEach(() => {
  createCombatTestEnvironment(); controller = new AbortController();
  const fresh = createInitialState();
  // Controlled near-frontier specimen; the separate natural seed-17 replay covers old crossing.
  store.setState({...fresh, realmIndex:6, bestTowerWave:22, unlockedSystems:[...new Set([...fresh.unlockedSystems,'combat' as const])],
    saveStatus:'ready', saveEpoch:get().saveEpoch+1});
});
afterEach(() => {
  controller.abort(); store.setState(store.getInitialState(),true);
  vi.restoreAllMocks(); vi.unstubAllGlobals(); inkSynth.enabled = true;
});
describe('一条当前追猎，结算只认正在同一世的实战', () => {
  it('只列可做的一步，暂停改追、退出或未支付的开战不改变档', () => {
    const t = tracker(), prior = get().towerInk;
    expect(t.track('__proto__')).toBe(false); expect(t.read().primary).toBeNull();
    expect(t.track(gourd)).toBe(true);
    expect(t.read().primary).toEqual({kind:'challenge',floor:23,species:gourd,intent:'first'});
    t.pause(); expect(t.begin(plan)).toBeNull(); t.resume();
    const h = t.begin(plan)!; expect(isTowerPaused()).toBe(true);
    t.track('relic_water_mirror');
    expect(h.launch()).toBe(false); expect(isTowerPaused()).toBe(false);
    expect(t.read().primary).toBeNull(); expect(get().towerInk).toBe(prior);
    t.clear(); expect(t.selection()).toBeNull();
  });
  it('准确报告真实新编号，中途造胜或同战重交都不能发奖', () => {
    const t = tracker(); t.track(gourd);
    const failed = t.begin(plan)!; expect(failed.launch()).toBe(true);
    const exact = runInkDuel(failed.setup); expect(exact.won).toBe(true);
    expect(failed.settle({...exact,ticks:exact.ticks+1})).toBeNull();
    expect(t.lastWin()).toBeNull(); expect(get().ownedRelics).not.toContain(gourd);
    const h = t.begin(plan)!; expect(h.launch()).toBe(true);
    const win = runInkDuel(h.setup), accepted = h.settle(win);
    expect(accepted?.originals).toEqual(expect.arrayContaining([expect.objectContaining({species:gourd,kind:'new'})]));
    const uid = accepted!.originals.find(o=>o.species === gourd)!.objectId;
    expect(parseSave(localStorage.getItem(SAVE_KEY)!)?.relicLifetime?.items).toEqual(
      expect.arrayContaining([expect.objectContaining({id:uid,species:gourd})]));
    expect(t.read().primary).toBeNull(); expect(t.lastWin()?.bout).toBe(get().towerInk.bouts);
    expect(h.settle(win)).toBeNull();
    t.track(gourd,'encounter'); const again = t.begin(plan)!;
    expect(again.launch()).toBe(true); expect(again.settle(runInkDuel(again.setup))?.originals).toEqual([]);
  });
  it('其他途径先得、同码来回换档、离开已开战场景都不会复活旧请求', () => {
    const t = tracker(); t.track(gourd);
    const h = t.begin(plan)!;
    store.setState({ownedRelics:[...get().ownedRelics,gourd]});
    expect(h.launch()).toBe(false); expect(t.read().reason).toBe('held');
    t.track(gourd,'encounter'); const a = t.begin(plan)!;
    const e = get().saveEpoch; store.setState({saveEpoch:e+1}); store.setState({saveEpoch:e});
    expect(a.launch()).toBe(false); expect(t.selection()).toBeNull();
    t.track(gourd,'encounter'); const b = t.begin(plan)!;
    expect(b.launch()).toBe(true); controller.abort();
    expect(b.settle(runInkDuel(b.setup))).toBeNull(); expect(t.track(gourd)).toBe(false);
    expect(isTowerPaused()).toBe(false); expect(get().towerInk.conquered).not.toContain(23);
  });
  it('容量已满时不劝开一场必不能入账的回猎，同场两件也不能拆价', () => {
    const before = get();
    // Only storage capacity is synthetic. The same native receipt shape witnessed at floor 4
    // establishes a current archive using original accounting, not just an unbacked best floor.
    store.setState({...collectWithOrigin(before, ['relic_silk_sword'], awardOrigin23(before,'tower','4','frontier')),
      bestTowerWave:24,towerInk:{...before.towerInk,started:true}});
    const b = readLifetime(get());
    const fill = (cap: number) => {
      const book = {...b, items:[...b.items]};
      while(book.items.length < cap){
        const o = newOriginal(book, 'relic_silk_sword', 'fixture:unrelated-retired');
        book.items.push({...o,phase:'absent',holder:null});
        book.seq++;
      }
      store.setState({relicLifetime:book});
    };
    const t = tracker();
    fill(512); t.track(gourd);
    expect(t.read()).toMatchObject({primary:null,reason:'original-capacity',capacity:{free:0,required:1}});
    expect(t.begin(plan)).toBeNull();
    fill(511);t.track('relic_thunder_box');
    expect(t.read()).toMatchObject({primary:null,reason:'original-capacity',capacity:{free:1,required:2}});
    expect(t.begin(plan)).toBeNull();
    fill(510);
    expect(t.read()).toMatchObject({primary:{kind:'challenge',floor:24}});
    expect(get().towerInk.bouts).toBe(before.towerInk.bouts);
  });
  it('已落盘的真战果不被同步卸载抹掉，但离场后不得继续消费该胜利', () => {
    const t = tracker(); t.track(gourd); const h = t.begin(plan)!; expect(h.launch()).toBe(true);
    const off = store.subscribe(s => { if (s.towerInk.conquered.includes(23)) controller.abort(); });
    try {
      const result = h.settle(runInkDuel(h.setup));
      expect(result?.originals.some(o=>o.species===gourd)).toBe(true);
      expect(t.lastWin()).toBeNull();
    } finally { off(); }
  });
});
