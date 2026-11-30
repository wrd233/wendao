import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { CODEX_ENTRIES } from '../data/codex';
import { REALMS } from '../data/realms';
import { MERIDIAN_NODES } from '../data/meridians';
import { CombatEngine } from '../engine/combat/CombatEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState, encodeSave, serializeSave, SAVE_KEY } from '../engine/saveEngine';
import { TRIBULATION_GUARD_WINDOW } from '../engine/tribulationEngine';
import type { CombatHudSnapshot } from '../types/combat';
import type { GameState } from '../types/game';
import { useGameStore } from './useGameStore';

const get = useGameStore.getState;
const meridians = MERIDIAN_NODES.filter((node) => node.parents.length > 0);
const towerGoals = [2, 2, 5, 10, 20, 35, 100];
const caveLoop = [
  [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'], [0, 2, 'pill_furnace_node'], [0, 3, 'meditation_mat'],
  [1, 3, 'sword_pool'], [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'], [2, 1, 'pill_furnace_node'],
  [2, 0, 'meditation_mat'], [1, 0, 'sword_pool'],
] as const;

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

function stubEnvironment() {
  // Keep the game clock and canvas independent of the test runner's wall time.
  let milliseconds = 0;
  let nextFrame: FrameRequestCallback | null = null;
  vi.stubGlobal('performance', { now: () => milliseconds });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { nextFrame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { nextFrame = null; });
  const context = new Proxy({}, {
    get: (_, property) => property === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
  });
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('window', { devicePixelRatio: 1, matchMedia: () => ({ matches: true }) });
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => storage.set(key, value), getItem: (key: string) => storage.get(key) ?? null });
  vi.spyOn(Date, 'now').mockImplementation(() => 1_790_000_000_000 + Math.floor(milliseconds));
  inkSynth.enabled = false;
  return {
    canvas, storage,
    frame() {
      milliseconds += 1000 / 30;
      const callback = nextFrame;
      nextFrame = null;
      callback?.(milliseconds);
    },
  };
}

function simulateFirstLife(seed: number) {
  const { canvas, frame } = stubEnvironment();
  let value = seed;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
  useGameStore.setState(createInitialState());
  const milestones = [0];
  let hud: CombatHudSnapshot | undefined;
  let plannedRelic = '';
  let stats = computeDerivedStats(get());
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => get().pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({
      archetypes: ['sword'], realmIndex: get().realmIndex, spirit: get().spirit, spiritStones: get().spiritStones,
    }),
    spendEncounterStones: (cost) => get().spendEncounterStones(cost),
    onHudUpdate: (snapshot) => { hud = snapshot; },
    onRunEnd: (wave, loot) => get().recordCombatProgress(wave, loot),
    onWaveClear: (wave, loot) => get().recordCombatProgress(wave, loot),
  });
  engine.setControlMode('auto_pilot');

  for (let i = 0; i < 30 * 1800 && get().realmIndex < 5; i++) {
    if (i % 3 === 0) {
      get().tick(.1);
      if (get().realmIndex !== milestones.length - 1) milestones.push(i / 30);
      const trial = get().tribulation;
      if (trial && trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges > 0 ? 'relic' : 'spirit');
      }
    }
    if (i % 30 === 0) {
      const state = get();
      if (state.tribulationResult) state.dismissTribulationResult();
      for (const node of meridians) state.unlockMeridian(node.id);
      if (state.realmIndex >= 2) {
        const position = caveLoop.find(([row, col]) => !state.caveGrid[row][col].buildingId);
        if (position) {
          const [row, col, building] = position;
          state.selectBuilding(building);
          state.clickCaveCell(row, col);
        }
        const equip = ['relic_cloud_sword', 'relic_silk_sword'].find((id) => get().ownedRelics.includes(id));
        if (equip && equip !== plannedRelic) {
          if (plannedRelic) state.toggleEquipRelic(plannedRelic);
          state.toggleEquipRelic(equip);
          plannedRelic = equip;
        }
      }
      if (state.realmIndex === 4) {
        state.unlockTechnique('tech_sword_rain_intent');
        state.unlockTechnique('tech_ember_script');
      }
      const goal = towerGoals[state.realmIndex];
      if (hud?.running && state.bestTowerWave >= goal) engine.stopRun();
      if (!hud?.running && state.bestTowerWave < goal && get().unlockedMeridians.includes('sword_1')) {
        engine.startRun(Math.floor(state.bestTowerWave / 5) * 5 + 1);
      }
      state.setMeridianFlowFocus(hud?.running ? 'sword' : 'qi');
      if (!hud?.running) state.attemptBreakthrough();
    }
    if (i % 5 === 0) stats = computeDerivedStats(get());
    frame();
  }
  engine.destroy();
  return { milestones, reached: get().realmIndex, tower: get().bestTowerWave, grade: get().goldenCoreGrade };
}

function measureFight(state: GameState, wave: number) {
  const { canvas, frame } = stubEnvironment();
  let value = 3109;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
  let maxDps = 0;
  let maxIntent = 0;
  const stats = computeDerivedStats(state);
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => state.pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({ archetypes: [], realmIndex: state.realmIndex, spirit: state.spirit, spiritStones: 0 }),
    spendEncounterStones: () => false, onWaveClear: () => {}, onRunEnd: () => {},
    onHudUpdate(snapshot) {
      maxDps = Math.max(maxDps, snapshot.dpsEstimate);
      maxIntent = Math.max(maxIntent, snapshot.swordIntentStacks);
    },
  });
  engine.startRun(wave);
  for (let i = 0; i < 30 * 22; i++) {
    const angle = i / 120 * Math.PI * 2;
    engine.setCursorTarget({ x: 400 + 190 * Math.cos(angle), y: 240 + 145 * Math.sin(angle) });
    frame();
  }
  engine.destroy();
  return { maxDps, maxIntent };
}

describe('修仙主线与存档动作', () => {
  it.each([17, 88])('随机种子 %s 从新档经托管、建阵与渡劫抵达元婴', (seed) => {
    const result = simulateFirstLife(seed);
    console.info(`种子 ${seed} · 各境界抵达秒数 ${result.milestones.join(" / ")}`);
    expect(result.reached, JSON.stringify(result)).toBe(5);
    expect(result.milestones[2]).toBeLessThan(240);
    expect(result.milestones[4]).toBeLessThan(600);
    expect(result.milestones[5]).toBeGreaterThan(result.milestones[4] + 420);
    expect(result.tower).toBeGreaterThanOrEqual(20);
  });

  it('金丹三套实战构筑均能在适配的塔域兑现爆发', () => {
    const gold = {
      ...createInitialState(), realmIndex: 4, goldenCoreGrade: 5, spirit: 350,
      meridianFlowFocus: 'sword' as const, unlockedMeridians: MERIDIAN_NODES.map((node) => node.id),
    };
    for (const [row, col, id] of caveLoop) gold.caveGrid[row][col].buildingId = id;
    const baseline = measureFight(gold, 26);
    const swordBaseline = measureFight(gold, 31);
    const poison = measureFight({
      ...gold, pillToxicity: 500,
      equippedTechniques: ['tech_qingyun_sword', 'tech_poison_sutra'],
      equippedRelics: ['relic_wooden_sword', 'relic_venom_gourd'],
    }, 26);
    const sword = measureFight({
      ...gold, equippedTechniques: ['tech_qingyun_sword', 'tech_sword_rain_intent'],
      equippedRelics: ['relic_wooden_sword', 'relic_cloud_sword'],
    }, 31);
    const formation = measureFight({
      ...gold, equippedTechniques: ['tech_five_elements_cannon', 'tech_earth_manual'],
      equippedRelics: ['relic_wooden_sword', 'relic_star_cannon'],
    }, 26);
    expect(sword.maxIntent).toBeGreaterThan(0);
    const peaks = { base: baseline.maxDps, poison: poison.maxDps, sword: sword.maxDps, formation: formation.maxDps, swordBase: swordBaseline.maxDps };
    console.info(peaks);
    expect(poison.maxDps).toBeGreaterThan(baseline.maxDps * 1.4);
    expect(formation.maxDps).toBeGreaterThan(baseline.maxDps * 1.4);
    expect(sword.maxDps).toBeGreaterThan(swordBaseline.maxDps * 1.4);
  });

  it('化神构筑从第 31 层打通第 50 层，满足宗门门槛后渡劫炼虚', () => {
    const { canvas, frame } = stubEnvironment();
    let value = 729;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    });
    const state = {
      ...createInitialState(), realmIndex: 7, goldenCoreGrade: 1, qi: 90_000_000, spirit: 4100, spiritStones: 100_000,
      bestTowerWave: 30, imprintedSweepWave: 30, tribulationFoundation: 22,
      unlockedSystems: REALMS[7].unlocksSystems, discoveredCodex: CODEX_ENTRIES.slice(0, 38).map((entry) => entry.id),
      unlockedMeridians: MERIDIAN_NODES.map((node) => node.id), daoUpgrades: { dao_sword_mult: 5 },
      meridianFlowFocus: 'sword' as const,
      equippedTechniques: ['tech_qingyun_sword', 'tech_sword_rain_intent', 'tech_earth_manual'],
      equippedRelics: ['relic_roaring_sword', 'relic_star_cannon'], ownedRelics: ['relic_roaring_sword', 'relic_star_cannon'],
      relicSpiritExp: { relic_roaring_sword: 2500, relic_star_cannon: 2500 },
      relicInscriptions: { relic_roaring_sword: { id: 'piercing_etch', tierId: 'violet' }, relic_star_cannon: { id: 'storm_etch', tierId: 'violet' } },
    };
    state.sect = { ...state.sect, name: '听松宗', faith: 9000, controlledVeins: ['jade_spring', 'ember_valley'],
      disciples: [{ id: 1, name: '陆承松', root: 'metal', trait: 'blade_bone', rank: 5, job: 'guard', progressSec: 0 }] };
    for (const [row, col, id] of caveLoop) state.caveGrid[row][col].buildingId = id;
    for (const row of state.caveGrid) for (const cell of row) cell.buildingId ??= 'spirit_spring';
    useGameStore.setState(state);
    let current: CombatHudSnapshot | undefined;
    const stats = computeDerivedStats(state);
    const engine = new CombatEngine(canvas, {
      getStats: () => stats, getToxicity: () => 0, screenShakeEnabled: () => false,
      getProfile: () => ({ archetypes: ['sword', 'formation'], realmIndex: 7, spirit: state.spirit, spiritStones: get().spiritStones }),
      spendEncounterStones: (cost) => get().spendEncounterStones(cost),
      onWaveClear: (wave, loot) => get().recordCombatProgress(wave, loot),
      onRunEnd: (wave, loot) => get().recordCombatProgress(wave, loot),
      onHudUpdate: (snapshot) => { current = snapshot; },
    });
    engine.setControlMode('auto_pilot');
    engine.startRun(31);
    for (let i = 0; i < 30 * 900 && (current as CombatHudSnapshot | undefined)?.running && get().bestTowerWave < 50; i++) {
      const options = (current as CombatHudSnapshot | undefined)?.pendingBoonChoices ?? [];
      if (options.length) {
        const suitable = options.find((boon) => boon.archetype === 'sword' || boon.archetype === 'formation');
        engine.pickBoon((suitable ?? options[0]).id);
      }
      frame();
    }
    engine.stopRun();
    engine.destroy();
    expect(get().bestTowerWave).toBeGreaterThanOrEqual(50);
    const sect = get().sect;
    useGameStore.setState({ sect: { ...sect, faith: 0 } });
    get().attemptBreakthrough();
    expect(get().tribulation).toBeNull();
    useGameStore.setState({ sect });
    get().attemptBreakthrough();
    expect(get().tribulation?.targetRealmIndex).toBe(8);
    for (let tick = 0; tick < 200 && get().tribulation; tick++) {
      const trial = get().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges > 0 ? 'relic' : 'spirit');
      }
      get().tick(.1);
    }
    expect(get().realmIndex).toBe(8);
    expect(get().tribulationResult?.success).toBe(true);
    expect(get().sect.controlledVeins).toEqual(sect.controlledVeins);
  });

  it('完整转生只保留选择的法宝经验，限制重复兵解与非法命格', () => {
    stubEnvironment();
    const base = createInitialState();
    const ownedRelics = ['relic_wooden_sword', 'relic_star_cannon', 'relic_venom_gourd'];
    useGameStore.setState({
      ...base, realmIndex: 5, bestTowerWave: 23, goldenCoreGrade: 3, daoFruits: 10,
      relicSpiritExp: { relic_wooden_sword: 100, relic_star_cannon: 232, relic_venom_gourd: 500 },
      ownedRelics, discoveredCodex: [...base.discoveredCodex, 'codex_relic_star_cannon'],
    });
    get().toggleInheritedRelic('relic_star_cannon');
    get().performReincarnation();
    expect(get()).toMatchObject({
      realmIndex: 0, bestTowerWave: 0, lifeStartCodexCount: 4, reincarnationCount: 1,
      ownedRelics: ownedRelics.slice(0, 2), relicSpiritExp: { relic_wooden_sword: 0, relic_star_cannon: 232 },
    });
    const fruits = get().daoFruits;
    get().performReincarnation();
    expect(get().daoFruits).toBe(fruits);
    get().chooseDestiny('unknown');
    expect(get().pendingDestinyChoices).toHaveLength(3);
    get().chooseDestiny(get().pendingDestinyChoices[0]);
    expect(get().pendingDestinyChoices).toHaveLength(0);
    expect(get().activeDestinyId).not.toBeNull();
    expect(get().activeTab).toBe('meridian');
  });

  it('拒绝坏档时当前与持久化状态保持一致，导入即保存并切断旧战斗归属', () => {
    const { storage } = stubEnvironment();
    get().saveNow();
    const before = storage.get(SAVE_KEY);
    expect(get().importSaveBase64('bad code')).toBe(false);
    expect(storage.get(SAVE_KEY)).toBe(before);
    expect(get().saveEpoch).toBe(0);
    const safe = { ...createInitialState(), realmIndex: 4, qi: 1234, soundEnabled: false };
    expect(get().importSaveBase64(encodeSave(serializeSave(safe)))).toBe(true);
    expect(JSON.parse(storage.get(SAVE_KEY)!).qi).toBe(1234);
    expect(get()).toMatchObject({ qi: 1234, saveEpoch: 1, soundEnabled: false });
  });
});
