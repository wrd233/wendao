import { afterEach, describe, expect, it } from 'vitest';
import { CRAFTABLE_PILLS, HIDDEN_PILLS, PILL_MAP } from '../../../src/data/pills';
import { REALMS } from '../../../src/data/realms';
import {
  advanceFurnace, alchemyPlan, alchemyPrivileges, canAutoWarm, canInscribe, canSuppress,
  evaluatePillConsume, furnaceReserveStop, isKnownRecipe, setEntrusted, startExperiment,
} from '../../../src/engine/alchemyEngine';
import { daoPaths } from '../../../src/engine/attentionEngine';
import { evaluateGameCave } from '../../../src/engine/caveGrid';
import { createInitialState, parseSave, serializeSave } from '../../../src/engine/saveEngine';
import { useWorldStore as store } from '../../../src/store/worldStore';
import type { GameState, RecipeSignature } from '../../../src/types/game';

const simple = 'qi_gathering_pill';
const grass = 'green_spirit_grass';
const name: RecipeSignature = { name: '芦津夜暖', note: 'warm' };
const now = 1_790_000_000_000;
function world(amount = 22): GameState {
  return {
    ...createInitialState(now, () => .5), realmIndex: 4, spirit: 500, unlockedSystems: [...REALMS[4].unlocksSystems],
    herbs: { [grass]: amount }, pills: {},
    alchemy: { fireMode: 'fierce', selectedRecipeId: simple, batch: null, autoCraft: false },
  };
}

function plan(amount = 22) {
  const state = world(amount);
  state.alchemy = setEntrusted({ ...state.alchemy, reserve: 20, mastered: { [simple]: 'fierce' } }, true);
  return state;
}

function options(seconds: number) {
  return { enabled: true, autoGuard: false, seconds, spiritRate: 0, spiritReference: 500, quality: 0, cave: evaluateGameCave(world()) };
}

function pressGold() {
  const kiln = store.getState().alchemy;
  const batch = kiln.batch!;
  const hot = { ...batch, elapsedSec: batch.durationSec * .65 };
  expect(canSuppress(hot, store.getState().spirit)).toBe(true);
  store.setState({ alchemy: { ...kiln, batch: hot } });
  store.getState().suppressFurnaceWithSpirit();
}

afterEach(() => store.setState(store.getInitialState(), true));

describe('丹房 · 炉火传授', () => {
  it('亲手压炉授印，再按不重发；换方不替新方授权，旧印不消失', () => {
    const state = world();
    expect(setEntrusted(state.alchemy, true)).toBe(state.alchemy);
    store.setState(state);
    store.getState().craftPillNow(name);
    expect(store.getState().herbs).toEqual(state.herbs);
    store.getState().craftPillNow();
    expect(store.getState().alchemy.mastered).toBeUndefined();
    pressGold();
    store.getState().suppressFurnaceWithSpirit();
    const s = store.getState();
    expect(s.herbs).toEqual({ [grass]: 20 });
    expect(s.pills).toEqual({ qi_gathering_pill_fine: 2 });
    expect(s.alchemy.mastered).toEqual({ [simple]: 'fierce' });
    store.setState({ alchemy: setEntrusted(s.alchemy, true) });
    store.getState().selectRecipe('spirit_focus_pill');
    expect(store.getState().alchemy).toMatchObject({ entrusted: false, autoCraft: false, mastered: { [simple]: 'fierce' } });
  });

  it('成丹才学会，温炉、炸炉、分身代压不算亲炼', () => {
    const source = world();
    const conditions = options(105);
    source.alchemy.batch = alchemyPlan(PILL_MAP[simple], 'demonic', 0, conditions.cave);
    expect(advanceFurnace(source, conditions, () => .99).state.alchemy.mastered).toEqual({ [simple]: 'demonic' });
    expect(advanceFurnace(source, conditions, () => 0).state.alchemy.mastered).toBeUndefined();
    const guarded = advanceFurnace(source, { ...conditions, autoGuard: true }, () => 0);
    expect(guarded.produced[0].suppression).toBe(true);
    expect(guarded.state.alchemy.mastered).toBeUndefined();
    const legacy = world();
    legacy.alchemy = { ...legacy.alchemy, fireMode: 'gentle', autoCraft: true };
    const warm = advanceFurnace(legacy, conditions, () => .99);
    expect(warm.produced).toHaveLength(1);
    expect(warm.state.alchemy.mastered).toBeUndefined();
  });

  it('实投两味试出古方，记入熟路；托管沿用药引，副产物只给一次', () => {
    const original = world(2);
    const conditions = options(10);
    const trial = startExperiment('snowbell', grass, 'fierce', { snowbell: 2, [grass]: 2 }, 0, conditions.cave)!;
    const first = advanceFurnace({ ...original, herbs: trial.herbs, alchemy: { ...original.alchemy, batch: trial.batch } }, conditions, () => .99);
    const id = 'hidden_frost_breath';
    expect(first.usedHerbs).toBe(0);
    expect(first.state.learnedRecipes).toContain(id);
    expect(first.state.alchemy.mastered).toEqual({ [id]: 'fierce' });
    const alchemy = setEntrusted({ ...first.state.alchemy, selectedRecipeId: id }, true);
    const entrusted = advanceFurnace({ ...first.state, alchemy }, options(105), () => .99);
    expect(entrusted.state.herbs).toEqual({ snowbell: 0, [grass]: 0, frost_pollen: 2 });
    expect(entrusted.usedHerbs).toBe(2);
    expect(entrusted.state.pills[id]).toBe(2);
    expect(entrusted.produced[0].discovery).toBe(false);
  });
});

describe('丹房 · 托管与留草', () => {
  it.each([20, 50, 100])('保留每味 %i 株，不跳过辅药；差一株时整单不扣', reserve => {
    const s = plan();
    const id = 'spirit_focus_pill';
    s.alchemy = { ...s.alchemy, reserve, selectedRecipeId: id, mastered: { [id]: 'demonic' } };
    s.herbs = { [grass]: reserve + 2, crimson_ginseng: reserve };
    expect(furnaceReserveStop(s.alchemy, s.herbs)).toBe(true);
    expect(advanceFurnace(s, options(600)).state.herbs).toEqual(s.herbs);
    s.herbs.crimson_ginseng++;
    const done = advanceFurnace(s, options(600), () => .99);
    expect(done.produced).toHaveLength(1);
    expect(done.state.herbs).toEqual({ [grass]: reserve, crimson_ginseng: reserve });
    expect(done.state.spirit).toBe(s.spirit);
    expect(done.state.alchemy.batch).toBeNull();
  });

  it('0.1 秒分段、整段、转存恢复同账，恰到末点不预付下一炉', () => {
    const state = plan(26);
    state.alchemy.signatures = { [simple]: name };
    const conditions = { ...options(210), autoGuard: true, spiritFire: 'moon' as const };
    const run = (s: GameState, seconds: number) => ({ ...s, ...advanceFurnace(s, { ...conditions, seconds }, () => .99).state });
    const all = run(state, 210);
    expect(all.herbs).toEqual({ [grass]: 22 });
    expect(all.pills).toEqual({ qi_gathering_pill_warm: 2 });
    expect(all.alchemy.batch).toBeNull();
    let split = state;
    for (let step = 0; step < 2100; step++) split = run(split, .1);
    expect(split).toEqual(all);
    const first = run(state, 53);
    expect(first.alchemy.batch).toMatchObject({ fireMode: 'fierce', entrusted: true, signature: name, elapsedSec: 53 });
    const mid = parseSave(serializeSave(first, now), now)!;
    expect(mid.alchemy).toEqual(first.alchemy);
    const restored = run(mid, 157);
    expect(restored.alchemy).toEqual(all.alchemy);
    expect(restored.herbs).toEqual(all.herbs);
    expect(restored.pills).toEqual(all.pills);
    expect(run(restored, 0).pills).toEqual(restored.pills);
  });

  it('保留已付在制，关闭后可接火手炼，不二次扣料；有天赋只按实际费用停炉', () => {
    const s = plan(21);
    const conditions = { ...options(9), privileges: { ...alchemyPrivileges(s), saveHerb: true } };
    expect(furnaceReserveStop(s.alchemy, s.herbs)).toBe(true);
    expect(furnaceReserveStop(s.alchemy, s.herbs, true)).toBe(false);
    const first = advanceFurnace(s, conditions);
    expect(first.usedHerbs).toBe(1);
    const paid = first.state;
    expect(paid.herbs[grass]).toBe(20);
    store.setState({ ...s, ...paid, alchemy: setEntrusted(paid.alchemy, false) });
    store.getState().craftPillNow(name);
    expect(store.getState().alchemy.batch).toMatchObject({ signature: name, elapsedSec: 0 });
    expect(store.getState().herbs[grass]).toBe(20);
    pressGold();
    expect(store.getState().alchemy.signatures).toEqual({ [simple]: name });
    expect(store.getState().alchemy.autoCraft).toBe(false);

    // A single saved main herb need only be present; it is never debited.
    const id = 'star_breakthrough_pill';
    s.alchemy = { ...s.alchemy, selectedRecipeId: id, mastered: { [id]: 'gentle' } };
    s.herbs = { ancient_star_lotus: 1, crimson_ginseng: 21 };
    const kept = advanceFurnace(s, { ...conditions, seconds: 300 }, () => .99);
    expect(kept.usedHerbs).toBe(1);
    expect(kept.produced).toHaveLength(1);
    expect(kept.state.herbs).toEqual({ ancient_star_lotus: 1, crimson_ginseng: 20 });
  });

  it('未授权的普通方不会偷偷启动武火，异火只用于手炼', () => {
    const s = plan();
    expect(canAutoWarm({ ...s.alchemy, entrusted: false })).toBe(false);
    expect(canAutoWarm({ ...s.alchemy, entrusted: false, fireMode: 'gentle' }, 'moon')).toBe(false);
    expect(canAutoWarm({ ...s.alchemy, mastered: {} })).toBe(false);
    expect(canAutoWarm(s.alchemy, 'moon')).toBe(true);
    expect(advanceFurnace(plan(21), { ...options(105), spiritFire: 'moon' }).produced).toHaveLength(0);
  });
});

describe('丹房 · 留名与药效', () => {
  it.each(['warm', 'clear'] as const)('%s 实炼、存读、黄金压火和服丹，旧瓶不改、原方不增', note => {
    const source = plan();
    const entry = { name: '松窗春色', note };
    store.setState(source);
    store.getState().craftPillNow(entry);
    const started = store.getState();
    expect(started.alchemy.signatures).toBeUndefined();
    expect(parseSave(serializeSave(started, now), now)!.alchemy.batch?.signature).toEqual(entry);
    const failed = advanceFurnace(started, options(10), () => 0);
    expect(failed.state.alchemy.signatures).toBeUndefined();
    expect(failed.produced[0].pillId).toBe('waste_pill');
    pressGold();
    const id = `${simple}_${note}_fine`;
    const before = store.getState();
    expect(before.pills).toEqual({ [id]: 2 });
    expect(before.alchemy.signatures).toEqual({ [simple]: entry });
    // At the two-proof gate, the gold press alone is insufficient; this
    // actual inscription from the store supplies the other proof.
    const progress = (alchemy: GameState['alchemy']) => daoPaths({ ...before, realmIndex: 5, alchemy })
      ?.seals.find(seal => seal.id === 'alchemy')?.progress;
    expect(progress({ ...before.alchemy, signatures: {} })).toBe(.5);
    expect(progress(before.alchemy)).toBe(1);
    expect(isKnownRecipe(PILL_MAP[id], [])).toBe(false);
    expect(CRAFTABLE_PILLS.some(p => p.id === id)).toBe(false);
    expect(HIDDEN_PILLS).toHaveLength(5);
    const changed = evaluatePillConsume(before, id)!;
    const original = evaluatePillConsume(before, simple + '_fine', 1, { ignoreInventory: true })!;
    expect(changed.totalQi).toEqual(original.totalQi);
    expect(changed.totalSpirit).toBeCloseTo(note === 'warm' ? 18 * 1.2 : 0);
    expect(changed.toxicityDelta).toBe(note === 'clear' ? 4 : 12);
    store.getState().consumePill(id);
    expect(store.getState().spirit).toBeCloseTo(before.spirit + changed.totalSpirit);
    expect(store.getState().pillToxicity).toBe(changed.nextToxicity);
    expect(store.getState().pills).toEqual({ [id]: 1 });
  });

  it('伪托管、变造留草档及方名不产生扣料授权', () => {
    const s = plan();
    for (const patch of [{ mastered: {} }, { reserve: -1 }, { reserve: 4.5 }, { reserve: '50' },
      { mastered: { [simple]: 'ice' } }, { signatures: { [simple]: { note: 'warm', name: '<b>' } } }]) {
      expect(parseSave(JSON.stringify({ ...s, alchemy: { ...s.alchemy, ...patch } }), now)).toBeNull();
    }
    for (const bad of ['', '长过六字的丹方', '<script>', '\n']) expect(canInscribe(s.alchemy, { ...name, name: bad })).toBe(false);
    const id = 'battle_fury';
    expect(canInscribe({ ...s.alchemy, selectedRecipeId: id, mastered: { [id]: 'gentle' } }, name)).toBe(false);
  });
});
