import { afterEach, describe, expect, it, vi } from 'vitest';
import { arenaGauntletOpponents } from '../data/arena';
import { STORY_CHAPTERS } from '../data/mainQuest';
import { ALL_MERIDIANS, EXTRAORDINARY_MERIDIANS, MERIDIAN_NODES, REGULAR_MERIDIANS } from '../data/meridians';
import { REALMS } from '../data/realms';
import { DISCIPLE_TRAITS, SPIRIT_VEINS } from '../data/sect';
import { SIDE_QUESTS } from '../data/sideQuests';
import { specialTowerFloor } from '../data/roguelike';
import { useGameStore } from '../store/useGameStore';
import { inkSynth } from '../audio/inkSynth';
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from '../test/combatHarness';
import type { CombatHudSnapshot, CombatLoot } from '../types/combat';
import { CombatEngine } from './combat/CombatEngine';
import type { GameState } from '../types/game';
import { ArenaGauntlet, duelPlayerStats } from './arenaEngine';
import { canUnlockMeridian, meridianUnlockStatus, setGreaterMeridianRoute } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { chooseStoryPath, claimSideQuestStage, recordStoryVictory, storyChaptersView } from './questEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceSect, appointChiefDisciple, recordSectDefense, sectInvasionOpponent } from './sectEngine';

const base = (realmIndex = 6): GameState => ({ ...createInitialState(1000), daoTiers: { sect_court: 2 }, realmIndex, qi: 500000,
  unlockedSystems: REALMS[realmIndex].unlocksSystems });

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('V6.4 长生志与江湖', () => {
  it('十二章有独立题词、步点、道心和可实战的宿敌，前卷实绩直接读取', () => {
    expect(STORY_CHAPTERS).toHaveLength(12);
    expect(SIDE_QUESTS).toHaveLength(12);
    for (const chapter of STORY_CHAPTERS) {
      expect(chapter.goals.length).toBeGreaterThanOrEqual(4);
      expect(chapter.goals.length).toBeLessThanOrEqual(5);
      expect(chapter.choices.resolve).not.toEqual(chapter.choices.mercy);
    }
    expect(STORY_CHAPTERS.slice(0, 3).flatMap(({ choices }) => [choices.resolve.type, choices.mercy.type]))
      .toEqual(Array(6).fill('supplies'));
    const state = { ...base(2), mainQuest: { meditate: 'claimed', first_meridian: 'archived', tower_two: 'claimed',
      small_cycle: 'claimed', foundation: 'claimed' } as GameState['mainQuest'] };
    expect(storyChaptersView(state)[0].ready).toBe(true);
    const chosen = { ...state, ...chooseStoryPath(state, 'awakening', 'resolve') };
    expect(chooseStoryPath({ ...state, storyJournal: { seenActs: [], sageChoices: {}, skipStoryBeats: true } }, 'awakening', 'resolve'))
      .toEqual(chooseStoryPath(state, 'awakening', 'resolve'));
    expect(chosen).toMatchObject({ ownedStarCores: [], ownedCurios: [], relicEssence: 60, spiritStones: state.spiritStones + 120 });
    expect(chooseStoryPath(chosen, 'awakening', 'mercy')).toBeNull();
    useGameStore.setState(chosen);
    const duel = useGameStore.getState().createStoryDuel('awakening')!;
    expect(duel.challenger.name).toBe('执律使·沈律');
    const victory = { ...chosen, ...recordStoryVictory(chosen, 'awakening') };
    expect(victory.storyBossVictories).toEqual(['awakening']);
    expect(recordStoryVictory(victory, 'awakening')).toBeNull();
  });

  it('支线按阶段领奖，终赏只收录一次', () => {
    let state: GameState = { ...base(), discoveredSpiritFires: ['lotus', 'thunder', 'moon', 'nether', 'chaos'] };
    for (let stage = 1; stage <= 3; stage++) {
      state = { ...state, ...claimSideQuestStage(state, 'five_fires') };
      expect(state.sideQuestProgress.five_fires).toBe(stage);
    }
    expect(state.discoveredCodex).toContain('codex_side_five_fires');
    expect(state.ownedStarCores).toContain('alchemy_core');
    expect(claimSideQuestStage(state, 'five_fires')).toBeNull();
  });

  it('进阶经脉需要境界和前置，路线动到实际属性', () => {
    expect(MERIDIAN_NODES).toHaveLength(9);
    expect(REGULAR_MERIDIANS).toHaveLength(6);
    expect(EXTRAORDINARY_MERIDIANS).toHaveLength(4);
    const early = { ...base(1), unlockedMeridians: ['small_cycle'] };
    expect(canUnlockMeridian(early, REGULAR_MERIDIANS[0])).toBe(false);
    expect(meridianUnlockStatus({ ...early, realmIndex: 2, daoTiers: { meridian_innate: 1 } }, 'taiyin_hand')?.id).toBe('taiyin_hand');
    expect(setGreaterMeridianRoute(base(5), 'body')).toBeNull();
    const state = { ...base(5), daoTiers: { meridian_innate: 2 }, unlockedMeridians: ALL_MERIDIANS.map(({ id }) => id) };
    const bodied = { ...state, ...setGreaterMeridianRoute(state, 'body') };
    expect(computeDerivedStats(bodied).playerHealthMultiplier).toBeGreaterThan(computeDerivedStats(state).playerHealthMultiplier);
    expect(parseSave(serializeSave(bodied, 1000), 1000)?.greaterMeridianRoute).toBe('body');
  });

  it('灵脉生成来犯，亲传护法进入战斗属性，守山奖励只结算一次', () => {
    expect(SPIRIT_VEINS).toHaveLength(16);
    expect(Object.keys(DISCIPLE_TRAITS)).toHaveLength(12);
    const state = base();
    state.sect = { ...state.sect, name: '青川宗', controlledVeins: ['jade_spring'], disciples: [
      { id: 1, name: '江月', rank: 4, root: 'fire', trait: 'thunder_child', job: 'guard', progressSec: 0 },
    ] };
    expect(appointChiefDisciple(state, 3)).toBeNull();
    const appointed = { ...state, ...appointChiefDisciple(state, 1), ...advanceSect(state, 1).nextState };
    expect(computeDerivedStats(appointed).chief).toMatchObject({ name: '江月', style: 'thunder' });
    expect(sectInvasionOpponent(appointed)).toMatchObject({ id: 'sect_invasion_1' });
    const loaded = parseSave(serializeSave(appointed, 1000), 1000)!;
    expect(loaded.sectInvasion).toEqual(appointed.sectInvasion);
    const next = { ...loaded, ...recordSectDefense(loaded, 1) };
    expect(next.sectDefenseWins).toBe(1);
    expect(next.ownedCurios).toContain('vein_globe');
    expect(recordSectDefense(next, 1)).toBeNull();
  });

  it('连斩实际运行五场 1v1，继承血量与怒气并于胜后三选一悟道签', () => {
    const rivals = arenaGauntletOpponents(4).map((enemy) => ({ ...enemy, damage: 0, speed: 0, maxHp: 100 }));
    const clear = vi.fn();
    const gauntlet = new ArenaGauntlet(rivals, { ...duelPlayerStats(createInitialState()), primaryStyle: 'sword', maxHp: 100, swordDamage: 200,
      swordInterval: .1, ultimateDamage: 24, damageReduction: 0 }, clear, undefined);
    for (let stage = 0; stage < 5; stage++) {
      const duel = gauntlet.nextDuel()!;
      duel.setAssist(true);
      expect(duel.getHud().playerHp).toBe(stage === 1 ? 67 : stage === 2 ? 89 : 100);
      if (stage === 0) {
        const source = duel.getView().opponent;
        (duel as unknown as { hitPlayer(damage: number, from: typeof source): void }).hitPlayer(55, source);
      }
      for (let frame = 0; frame < 240 && !duel.getHud().result; frame++) duel.step();
      expect(duel.getHud().result).toBe('victory');
      const pending = gauntlet.getView().pendingBoons;
      if (stage < 4) {
        expect(pending).toHaveLength(3);
        expect(gauntlet.pickBoon(pending[0].id)).toBe(true);
      }
    }
    expect(clear).toHaveBeenCalledOnce();
    expect(gauntlet.getView()).toMatchObject({ result: 'victory', stage: 5 });
    expect(gauntlet.nextDuel()).toBeNull();
  });

  it('特殊层只在对应实绩发一次碎片和珍品', () => {
    expect([23, 37, 45].map(specialTowerFloor)).toEqual(['treasure', 'altar', 'twin_kings']);
    const store = useGameStore.getState;
    useGameStore.setState(base());
    const loot = { specialFloor: 'altar' as const, spiritStones: 0, herbs: {}, newCodexIds: [] };
    store().recordCombatProgress(36, loot);
    expect(store().starCoreShards).toBe(0);
    store().recordCombatProgress(37, loot);
    store().recordCombatProgress(37, loot);
    expect(store().starCoreShards).toBe(2);
    expect(store().ownedStarCores).toContain('boundary_core');
    expect(store().clearedSpecialFloors).toEqual([37]);
  });

  it('塔战引擎在双妖王层同场生成两名妖王，双双打倒才进入结算', () => {
    const { canvas, frame } = createCombatTestEnvironment();
    seedCombatRandom(42);
    const stats = { ...computeDerivedStats(base(10)), swordDamage: 2e8, playerHealthMultiplier: 100 };
    let lastHud: CombatHudSnapshot | undefined;
    let dualRoster: string[] = [];
    let loot: CombatLoot | undefined;
    const defeated = vi.fn();
    const engine = new CombatEngine(canvas, {
      getStats: () => stats, getToxicity: () => 0, screenShakeEnabled: () => false,
      getProfile: () => ({ archetypes: ['sword'], realmIndex: 10, spirit: 500, spiritStones: 5000 }),
      spendEncounterStones: () => false, onRunEnd: () => {},
      onWaveClear: (wave, cleared) => { if (wave === 45) loot = cleared; },
      onBossDefeat: defeated,
      onHudUpdate: (hud) => {
        lastHud = hud;
        if (hud.bosses?.length === 2) dualRoster = hud.bosses.map(({ name }) => name);
      },
    });
    try {
      engine.startRun(45);
      chooseOpeningBoons(engine, () => lastHud);
      for (let i = 0; i < 1500 && !loot; i++) frame();
      expect(dualRoster).toHaveLength(2);
      expect(new Set(dualRoster).size).toBe(2);
      expect(loot).toMatchObject({ specialFloor: 'twin_kings', daoEssence: 2 });
      expect(defeated).toHaveBeenCalledExactlyOnceWith(45, true, false);
    } finally {
      engine.destroy();
    }
  });
});
