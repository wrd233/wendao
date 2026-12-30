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
import { CAVE_LOOP, fightMirror, simulateFirstFoundation } from '../test/lifeSimulation';
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from '../test/combatHarness';

const get = useGameStore.getState;

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

function measureFight(state: GameState, wave: number) {
  const { canvas, frame } = createCombatTestEnvironment();
  seedCombatRandom(3109);
  let maxDps = 0;
  let poisonDamage = 0;
  let trueDamage = 0;
  let maxIntent = 0;
  let hud: CombatHudSnapshot | undefined;
  const stats = computeDerivedStats(state);
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => state.pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({ archetypes: [], realmIndex: state.realmIndex, spirit: state.spirit, spiritStones: 0 }),
    spendEncounterStones: () => false, onWaveClear: () => {}, onRunEnd: () => {},
    onEnemyDamage(damage, _, kind) { if (kind === 'poison') poisonDamage += damage;
      if (kind === 'true') trueDamage += damage; },
    onHudUpdate(snapshot) {
      hud = snapshot;
      maxDps = Math.max(maxDps, snapshot.dpsEstimate);
      maxIntent = Math.max(maxIntent, snapshot.swordIntentStacks);
    },
  });
  engine.startRun(wave);
  chooseOpeningBoons(engine, () => hud);
  for (let i = 0; i < 30 * 22; i++) {
    const angle = i / 120 * Math.PI * 2;
    engine.setCursorTarget({ x: 400 + 190 * Math.cos(angle), y: 240 + 145 * Math.sin(angle) });
    frame();
  }
  engine.destroy();
  return { maxDps, maxIntent, poisonDamage, trueDamage };
}

describe('修仙主线与存档动作', () => {
  it.each([17, 88])('随机种子 %s 开局亲斩塔五并渡劫筑基', (seed) => {
    const result = simulateFirstFoundation(seed);
    const { state, milestones } = result;
    expect(state.realmIndex, JSON.stringify({ milestones, tower: state.bestTowerWave, qi: state.qi, spirit: state.spirit, stones: state.spiritStones })).toBe(2);
    expect(milestones[2]).toBeGreaterThanOrEqual(10 * 60);
    expect(milestones[2]).toBeLessThanOrEqual(15 * 60);
    expect(state.towerManualFirstClears).toContain(5);
    expect(state.imprintedSweepWave).toBeGreaterThanOrEqual(5);
    expect(state.caveGrid.flat().filter(({ buildingId }) => buildingId)).toMatchObject([
      { row: 2, col: 2, buildingId: 'herb_plot', farm: { herbId: 'green_spirit_grass', progressSec: 240 } },
      { row: 2, col: 3, buildingId: 'spirit_spring' },
    ]);
  });

  it('金丹三套实战构筑均能在适配的塔域兑现爆发', () => {
    const gold = {
      ...createInitialState(), realmIndex: 4, goldenCoreGrade: 5, spirit: 350,
      meridianFlowFocus: 'sword' as const, unlockedMeridians: MERIDIAN_NODES.map((node) => node.id),
    };
    for (const [row, col, id] of CAVE_LOOP) gold.caveGrid[row][col].buildingId = id;
    const baseline = measureFight(gold, 36);
    const swordBaseline = measureFight(gold, 50);
    const poison = measureFight({
      ...gold, pillToxicity: 500,
      equippedTechniques: ['tech_qingyun_sword', 'tech_poison_sutra', 'tech_toad_codex'],
      equippedRelics: ['relic_spider_ring', 'relic_venom_gourd'],
    }, 36);
    const sword = measureFight({
      ...gold, equippedTechniques: ['tech_qingyun_sword', 'tech_sword_rain_intent'],
      equippedRelics: ['relic_roaring_sword', 'relic_qingming_robe'],
    }, 50);
    const formation = measureFight({
      ...gold, equippedTechniques: ['tech_five_elements_cannon', 'tech_earth_manual'],
      equippedRelics: ['relic_wooden_sword', 'relic_star_cannon'],
    }, 36);
    expect(sword.maxIntent).toBeGreaterThan(0);
    const peaks = { base: baseline.maxDps, poison: poison.maxDps, sword: sword.maxDps, formation: formation.maxDps, swordBase: swordBaseline.maxDps };
    console.info(peaks);
    console.info({ baselinePoison: baseline.poisonDamage, buildPoison: poison.poisonDamage });
    expect(poison.poisonDamage).toBeGreaterThan(baseline.poisonDamage * 1.2);
    expect(formation.trueDamage).toBeGreaterThan(0);
    expect(sword.maxDps).toBeGreaterThan(swordBaseline.maxDps * .8);
  });

  it('化神构筑从第 76 层打通第 80 层，满足宗门门槛后渡劫炼虚', () => {
    const { canvas, frame } = createCombatTestEnvironment();
    seedCombatRandom(729);
    const state = {
      ...createInitialState(), realmIndex: 7, realmSubStage: 2 as const, goldenCoreGrade: 1, qi: REALMS[7].qiCap, spirit: 11_400, spiritStones: 250_000,
      bestTowerWave: 75, imprintedSweepWave: 75, tribulationFoundation: 22,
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
    state.sectRts.firstClearedVeins = [...state.sect.controlledVeins];
    for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col].buildingId = id;
    for (const row of state.caveGrid) for (const cell of row) cell.buildingId ??= 'spirit_spring';
    useGameStore.setState(state);
    let current: CombatHudSnapshot | undefined;
    const stats = computeDerivedStats(state);
    const engine = new CombatEngine(canvas, {
      getStats: () => stats, getToxicity: () => 0, screenShakeEnabled: () => false,
      getProfile: () => ({ archetypes: ['sword', 'formation'], realmIndex: 7, spirit: state.spirit, spiritStones: get().spiritStones, manualFirstClears: get().towerManualFirstClears }),
      spendEncounterStones: (cost) => get().spendEncounterStones(cost),
      onWaveClear: (wave, loot, manual) => get().recordCombatProgress(wave, loot, manual),
      onBossDefeat: (wave, manual, breaks) => get().recordTowerBossDefeat(wave, manual, breaks),
      onRunEnd: (wave, loot) => get().recordCombatProgress(wave, loot),
      onHudUpdate: (snapshot) => { current = snapshot; },
    });
    engine.startRun(76);
    for (let i = 0; i < 30 * 900 && (current as CombatHudSnapshot | undefined)?.running && get().bestTowerWave < 80; i++) {
      const options = (current as CombatHudSnapshot | undefined)?.pendingBoonChoices ?? [];
      if (options.length) {
        const suitable = options.find((boon) => boon.archetype === 'sword' || boon.archetype === 'formation');
        engine.pickBoon((suitable ?? options[0]).id);
      }
      const angle = i / 160 * Math.PI * 2;
      engine.setCursorTarget({ x: 400 + 190 * Math.cos(angle), y: 240 + 140 * Math.sin(angle) });
      engine.castUltimate();
      frame();
    }
    engine.stopRun();
    engine.destroy();
    expect(get().bestTowerWave).toBeGreaterThanOrEqual(80);
    expect(get().daoEssence).toBeGreaterThan(0);
    const sect = get().sect;
    useGameStore.setState({ sect: { ...sect, faith: 0 } });
    get().attemptBreakthrough();
    expect(get().tribulation).toBeNull();
    useGameStore.setState({ sect });
    expect(get().attemptBreakthrough()).toBe('mirror');
    expect(fightMirror()).toBe('victory');
    expect(get().tribulation?.targetRealmIndex).toBe(8);
    for (let tick = 0; tick < 200 && get().tribulation; tick++) {
      const trial = get().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges > 0 ? 'relic' : 'spirit');
      }
      get().tick(.1);
    }
    expect(get().realmIndex).toBe(8);
    expect(get().realmCelebration?.after).toBeGreaterThan(get().realmCelebration!.before);
    expect(get().sect.controlledVeins).toEqual(sect.controlledVeins);
  });

  it('完整转生只保留选择的法宝经验，限制重复兵解与非法命格', () => {
    createCombatTestEnvironment();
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
      realmIndex: 0, bestTowerWave: 0, lifeStartCodexCount: 3, reincarnationCount: 1,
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
    const { storage } = createCombatTestEnvironment();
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
