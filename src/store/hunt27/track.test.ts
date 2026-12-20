import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, parseSave } from '../../engine/saveEngine';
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
