import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { parseSave, SAVE_KEY, createInitialState } from '../engine/saveEngine';
import { readTowerSettlement } from '../engine/lootReceipt';
import { autoSetup, canSprint, type TowerPlan } from '../engine/towerFusion';
import { runInkDuel } from '../engine/towerInk';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { towerActions, type TowerActions } from './towerActions';
import { useGameStore } from './useGameStore';

const get = useGameStore.getState;
const sword: TowerPlan = { form: 'sword', stance: 'A', auto: true };
let epoch = 0;
beforeEach(() => {
  createCombatTestEnvironment();
  const state = createInitialState();
  useGameStore.setState({ ...state, unlockedSystems: [...state.unlockedSystems, 'combat'], saveEpoch: ++epoch });
});
afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});
const saved = () => parseSave(localStorage.getItem(SAVE_KEY)!)!;
const start = (plan: TowerPlan, floor: number) => {
  const setup = get().beginInk(plan, floor)!;
  expect(setup?.floor).toBe(floor);
  expect(get().launchInk(setup)).toBe(true);
  return setup;
};

describe('第一版的锁妖塔 · 同一份修为、背囊和存档', () => {
  it('越层不发战书；只认本局原件和逐刻能复算的结局，不许重领或改写', () => {
    expect(get().beginInk(sword, 2)).toBeNull();
    expect(get().beginInk(sword, .1)).toBeNull();
    const first = start(sword, 1);
    expect(get().beginInk(sword, 1)).toBeNull();
    const original = runInkDuel(first);
    expect(original.won).toBe(true);
    const before = get().spiritStones;
    expect(get().settleInk({ ...first }, original)).toBe(false);
    expect(get().settleInk(first, { ...original, hp: 1 + original.hp })).toBe(false);
    expect(get().settleInk(first, { ...original, tape: [{ tick: original.ticks + 1, input: { type: 'q' } }] })).toBe(false);
    expect(get().bestTowerWave).toBe(0);
    expect(get().spiritStones).toBe(before);
    expect(get().settleInk(first, original)).toBe(true);
    expect(saved().bestTowerWave).toBe(1);
    expect(saved().towerInk).toMatchObject({ started: true, seen: [1], conquered: [1], bouts: 1 });
    const paid = get().spiritStones;
    expect(paid).toBeGreaterThan(before);
    expect(get().settleInk(first, original)).toBe(false);
    expect(get().spiritStones).toBe(paid);
  });

  it('既有四参装配与可选第五个存储接口仍可直接供正式塔场景调用', () => {
    const oldConstructor: TowerActions = towerActions(get, () => {}, () => ({}), () => undefined);
    const durableConstructor: TowerActions = towerActions(get, () => {}, () => ({}), () => undefined, () => true);
    expect(typeof oldConstructor.settleInk).toBe('function');
    expect(typeof durableConstructor.settleInk).toBe('function');
  });

  it('结算只写一次：物权和战法见证一同入盘，可从同一个真回执读到，拒绝第二次写也不误报失败', () => {
    const setup = start(sword, 1), result = runInkDuel(setup), before = get();
    expect(result.won).toBe(true);
    expect(result.lastHit).toBeTruthy();
    let primaryWrites = 0;
    const write = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, bytes) => {
      if (key === SAVE_KEY && ++primaryWrites > 1) throw Error('second primary write refused');
      write(key, bytes);
    });
    expect(get().settleInk(setup, result)).toBe(true);
    expect(primaryWrites).toBe(1);
    expect(get().saveStatus).toBe('ready');
    expect(saved().daoEvidence.weaponForms).toContain('flying_sword');
    expect(readTowerSettlement(before, get(), { floor: 1, won: true })?.leg).toBeTruthy();
  });

  it('结算发布时重开一世：旧档已经实付，新档不承接旧战的见证、回执或重复保存', () => {
    const setup = start(sword, 1), result = runInkDuel(setup), before = get();
    let oldBytes: string | null = null, newBytes: string | null = null;
    const off = useGameStore.subscribe(s => {
      if (oldBytes || !s.towerInk.conquered.includes(1)) return;
      oldBytes = localStorage.getItem(SAVE_KEY);
      get().hardReset();
      newBytes = localStorage.getItem(SAVE_KEY);
    });
    try {
      expect(get().settleInk(setup, result)).toBe(false);
      expect(parseSave(oldBytes!)?.daoEvidence.weaponForms).toContain('flying_sword');
      expect(newBytes).toBe(localStorage.getItem(SAVE_KEY));
      expect(get().daoEvidence).toEqual(parseSave(newBytes!)?.daoEvidence);
      expect(get().daoEvidence.weaponForms ?? []).toEqual([]);
      expect(readTowerSettlement(before, get(), { floor: 1, won: true })).toBeNull();
    } finally { off(); }
  });

  it('翻看、退回和切换存档不算开战；首刻两枚丹仅扣一次，离场不退也不记胜', () => {
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_focus', 'battle_life'], pills: { battle_focus: 1, battle_life: 2 } });
    const preview = get().beginInk(sword, 1)!;
    expect(preview).toMatchObject({ focus: true, revive: .45 });
    expect(preview.pills).toHaveLength(2);
    get().leaveInk(preview);
    expect(get().launchInk(preview)).toBe(false);
    expect(get().pills).toEqual({ battle_focus: 1, battle_life: 2 });
    const first = start(sword, 1);
    expect(get().launchInk(first)).toBe(false);
    expect(saved().pills).toEqual({ battle_focus: 0, battle_life: 1 });
    expect(saved().towerInk.seen).toEqual([]);
    get().leaveInk(first);
    expect(get().settleInk(first, runInkDuel(first))).toBe(false);
    const next = start(sword, 1);
    expect(next.pills).toHaveLength(1);
    useGameStore.setState({ saveEpoch: ++epoch });
    expect(get().settleInk(next, runInkDuel(next))).toBe(false);
    expect(saved().bestTowerWave).toBe(0);
    expect(saved().pills.battle_life).toBe(0);
  });

  it('借用战前丹药或篡改敌方数值不能结算，余一枚不可供两个丹位', () => {
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_life', 'battle_life'], pills: { battle_life: 1 } });
    const setup = get().beginInk(sword, 1)!;
    expect(setup.pills).toHaveLength(1);
    useGameStore.setState({ pills: {} });
    expect(get().launchInk(setup)).toBe(false);
    get().leaveInk(setup);
    const changed = start(sword, 1);
    changed.enemy.hp = 1;
    expect(get().settleInk(changed, runInkDuel(changed))).toBe(false);
    get().leaveInk(changed);
    expect(saved().bestTowerWave).toBe(0);
  });

  it('首见败局停在门前，必须明示方肯托管；托管可收回，不吃丹、不借手战之功', () => {
    useGameStore.setState({ bestTowerWave: 4, towerPeakWave: 4 });
    expect(get().setTrust(5, true)).toBe(false);
    const losing = start({ ...sword, auto: false }, 5);
    const result = runInkDuel(losing);
    expect(result.won).toBe(false);
    expect(get().settleInk(losing, result)).toBe(true);
    expect(saved().towerInk).toMatchObject({ seen: [5], conquered: [], trusted: null, requested: 5 });
    expect(get().setTrust(4, true)).toBe(false);
    expect(get().setTrust(5, true)).toBe(true);
    expect(saved().towerInk.trusted).toBe(5);
    expect(get().setTrust(5, false)).toBe(true);
    expect(saved().towerInk.trusted).toBeNull();
    expect(get().sprintInk(sword, 5)).toBe(false);
    useGameStore.setState({ realmIndex: 4, daoTiers: { alchemy_sage: 2 },
      battlePillSlots: ['battle_life', null], pills: { battle_life: 1 } });
    expect(get().setTrust(5, true)).toBe(true);
    get().tick(2);
    expect(get().bestTowerWave).toBe(5);
    expect(get().towerInk).toMatchObject({ conquered: [5], requested: null, trusted: null });
    expect(get().towerManualFirstClears).not.toContain(5);
    expect(get().pills.battle_life).toBe(1);
  });

  it('神识先过，亲手回头破敌仍可取玄铁重刀；旧战不能反复领取掉落或寻仙令', () => {
    useGameStore.setState({ bestTowerWave: 4, towerPeakWave: 4 });
    const setup = start(sword, 5);
    expect(get().settleInk(setup, runInkDuel(setup))).toBe(true);
    expect(get().bestTowerWave).toBe(5);
    expect(get().towerManualFirstClears).not.toContain(5);
    const duel = start(sword, 5);
    const manual = runInkDuel(duel, [{ tick: 1, input: { type: 'q' } }, { tick: 2, input: { type: 'mode', mode: 'auto' } }]);
    expect(manual).toMatchObject({ won: true, manual: true });
    expect(get().settleInk(duel, manual)).toBe(true);
    expect(saved().ownedRelics).toContain('relic_iron_cleaver');
    expect(saved().towerManualFirstClears).toEqual([5]);
    const { spiritStones, immortalSeekTokens, herbs, daoEssence } = get();
    const retry = start(sword, 5);
    expect(get().settleInk(retry, runInkDuel(retry, manual.tape))).toBe(true);
    expect(saved()).toMatchObject({ spiritStones, immortalSeekTokens, herbs, daoEssence, towerManualFirstClears: [5] });
  });

  it('十层宝物与首次通关同存，复战和熟路只认当下能胜的无丹实力', () => {
    useGameStore.setState({ bestTowerWave: 9, towerPeakWave: 9, realmIndex: 4 });
    const setup = start(sword, 10);
    const result = runInkDuel(setup);
    expect(result.won).toBe(true);
    expect(get().settleInk(setup, result)).toBe(true);
    expect(saved()).toMatchObject({ bestTowerWave: 10, towerRewardWave: 10 });
    const { spiritStones, immortalSeekTokens, herbs, daoEssence } = get();
    expect(canSprint(get(), sword, 10)).toBe(true);
    expect(get().sprintInk(sword, 10)).toBe(true);
    expect(saved()).toMatchObject({ spiritStones, immortalSeekTokens, herbs, daoEssence });
    useGameStore.setState({ realmIndex: 0, battlePillSlots: ['battle_life', null], pills: { battle_life: 2 } });
    const weak = { ...sword, form: 'blade' as const };
    expect(runInkDuel(autoSetup(get(), weak, 10)).won).toBe(false);
    expect(canSprint(get(), weak, 10)).toBe(false);
    expect(get().sprintInk(weak, 10)).toBe(false);
    expect(get().pills.battle_life).toBe(2);
  });
});

describe('锁妖塔第三层 · 机制兵刃', () => {
  function clearThird(bestTowerWave = 2) {
    useGameStore.setState({ realmIndex:2, bestTowerWave, towerPeakWave:bestTowerWave })
    const setup=start(sword,3)
    const result=runInkDuel(setup)
    expect(result.won).toBe(true)
    expect(get().settleInk(setup,result)).toBe(true)
  }
  it.each(['relic_silk_sword','relic_iron_cleaver'])('首胜落盘，择取 %s 后重打不再发放', async id=>{
    const {readArenaChoice, claimArenaChoice}=await import('./firstJourney/arena')
    clearThird()
    expect(saved().pendingCuratedPick?.optionIds).toEqual(['tower:relic_silk_sword','tower:relic_iron_cleaver'])
    const ticket=readArenaChoice()!
    expect(claimArenaChoice(ticket,'tower:'+id).ok).toBe(true)
    expect(claimArenaChoice(ticket,'tower:'+id).ok).toBe(false)
    expect(saved().ownedRelics).toContain(id)
    clearThird(3)
    expect(saved().pendingCuratedPick).toBeNull()
  })
  it('旧档、两件俱全均不发放',()=>{
    clearThird(4)
    expect(saved().pendingCuratedPick).toBeNull()
    useGameStore.setState({ownedRelics:[...get().ownedRelics,'relic_silk_sword','relic_iron_cleaver']})
    clearThird()
    expect(saved().pendingCuratedPick).toBeNull()
  })
})

it('第三层固定匣排在旧队尾，重读后依次领取，不重抽固定选项', async () => {
  const { readArenaChoice, claimArenaChoice } = await import('./firstJourney/arena');
  const { inspectSettlement } = await import('../engine/natalCraft/receipts/inspect');
  const { queueCuratedPick, resolveCuratedPick } = await import('../engine/curatedPickEngine');
  const { previewCuratedPick } = await import('../engine/treasurePreview');
  const head = queueCuratedPick(get(), 'sword', () => .5).pendingCuratedPick!;
  useGameStore.setState({ realmIndex: 2, bestTowerWave: 2, towerPeakWave: 2,
    pendingCuratedPick: head, queuedCuratedPicks: [null, 'thunder'] });
  const setup = start(sword, 3);
  const before = get();
  const stale = readArenaChoice()!;
  expect(before.settleInk(setup, runInkDuel(setup))).toBe(true);
  const after = get();
  const witness = { kind: 'tower', floor: 3, won: true } as const;
  expect(after.pendingCuratedPick).toBe(head);
  expect(saved().queuedCuratedPicks).toEqual([null, 'thunder', 'tower-weapons']);
  expect(inspectSettlement(before, after, witness)).toMatchObject({
    issues: [], boxes: { issued: 1, headOrigin: 'prior-stock' },
  });
  expect(inspectSettlement(before, { ...after, queuedCuratedPicks: [null, 'tower-weapons', 'thunder'] }, witness)
    .phase).toBe('invalid');

  useGameStore.setState({ ...saved(), saveEpoch: ++epoch });
  expect(claimArenaChoice(stale, head.optionIds[0]).ok).toBe(false);
  for (const remaining of [3, 2, 1]) {
    const ticket = readArenaChoice()!;
    const current = get();
    expect(ticket.optionIds).toHaveLength(3);
    const optionId = ticket.optionIds[0];
    if (remaining === 1) {
      const rng = vi.fn(() => .5);
      expect(resolveCuratedPick(current, optionId, rng)?.pendingCuratedPick?.optionIds).toHaveLength(2);
      expect(rng).not.toHaveBeenCalled();
    }
    expect(claimArenaChoice(ticket, optionId).ok).toBe(true);
    expect(inspectSettlement(current, get(), { kind: 'choice', optionId }).issues).toEqual([]);
    expect(saved().queuedCuratedPicks).toHaveLength(remaining - 1);
  }
  const pair = ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'];
  expect(saved().pendingCuratedPick?.optionIds).toEqual(pair);
  expect(previewCuratedPick(get()).options.map(o => o?.optionId)).toEqual(pair);
  const current = get();
  expect(claimArenaChoice(readArenaChoice()!, pair[1]).ok).toBe(true);
  expect(inspectSettlement(current, get(), { kind: 'choice', optionId: pair[1] }).issues).toEqual([]);
  expect(saved().pendingCuratedPick).toBeNull();
  expect(saved().ownedRelics).toContain('relic_iron_cleaver');
  expect(get().sprintInk(sword, 3)).toBe(true);
  expect(saved().pendingCuratedPick).toBeNull();
});

it('收据仅承认第三层首胜的指定兵刃对，不接受替换、漏发、借普通匣增发', async () => {
  const { inspectSettlement } = await import('../engine/natalCraft/receipts/inspect');
  useGameStore.setState({ realmIndex: 2, bestTowerWave: 2, towerPeakWave: 2 });
  const setup = start(sword, 3);
  const before = get();
  expect(before.settleInk(setup, runInkDuel(setup))).toBe(true);
  const after = get();
  const witness = { kind: 'tower', floor: 3, won: true } as const;
  expect(inspectSettlement(before, after, witness)).toMatchObject({
    issues: [], boxes: { issued: 1, headOrigin: 'newly-issued' },
  });
  expect(inspectSettlement(before, { ...after, pendingCuratedPick: null }, witness).phase).toBe('invalid');
  expect(inspectSettlement(before, { ...after, pendingCuratedPick: {
    optionIds: ['tower:relic_silk_sword', 'relic:relic_jiuxiao_armor'],
  } }, witness).phase).toBe('invalid');
  expect(inspectSettlement(before, { ...before, pendingCuratedPick: after.pendingCuratedPick },
    { kind: 'enqueue' }).phase).toBe('invalid');
});

it('自然集齐双兵仅撤下未展示的引导，保留前后旧匣及已展示的二选一', async () => {
  const { inspectSettlement } = await import('../engine/natalCraft/receipts/inspect');
  const { queueCuratedPick, towerWeaponOffer } = await import('../engine/curatedPickEngine');
  const head = queueCuratedPick(get(), null, () => .5).pendingCuratedPick!;
  useGameStore.setState({ realmIndex: 2, bestTowerWave: 2, towerPeakWave: 2,
    pendingCuratedPick: head, queuedCuratedPicks: ['sword'] });
  for (const floor of [3, 4, 5]) {
    if (floor === 4) useGameStore.setState({ queuedCuratedPicks: [...get().queuedCuratedPicks, null] });
    const setup = start(sword, floor);
    const before = get();
    const result = runInkDuel(setup);
    expect(result.won).toBe(true);
    expect(before.settleInk(setup, result)).toBe(true);
    const after = get();
    const witness = { kind: 'tower', floor, won: true } as const;
    expect(inspectSettlement(before, after, witness).issues).toEqual([]);
    expect(saved().pendingCuratedPick).toEqual(head);
    if (floor === 4) expect(saved().queuedCuratedPicks).toEqual(['sword', 'tower-weapons', null]);
    if (floor === 5) {
      expect(saved().queuedCuratedPicks).toEqual(['sword', null]);
      expect(inspectSettlement(before, { ...after, queuedCuratedPicks: [null] }, witness).phase).toBe('invalid');
      expect(towerWeaponOffer({ ...before, queuedCuratedPicks: [], pendingCuratedPick: {
        optionIds: ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'],
      } }, after, floor)).toBeNull();
    }
    get().leaveInk(setup);
  }
});
