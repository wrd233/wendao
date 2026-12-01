import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { REALM_VERSES, SCENE_LORE } from '../data/lore';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from './saveEngine';
import { firstSceneIntro } from './sceneIntroProgress';

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('初见开卷', () => {
  it('十四个核心系统各有一句境语和三步指引', () => {
    expect(Object.keys(SCENE_LORE)).toHaveLength(14);
    expect(REALM_VERSES).toHaveLength(REALMS.length);
    for (const lore of Object.values(SCENE_LORE)) {
      expect([...lore.verse].length).toBeLessThanOrEqual(24);
      expect(lore.steps).toHaveLength(3);
      for (const [, label] of lore.steps) {
        expect([...label].length).toBeGreaterThanOrEqual(14);
        expect([...label].length).toBeLessThanOrEqual(22);
      }
    }
  });

  it('新档首访逐场景落档，重复打开、切页、刷新与兵解不重复标记', () => {
    const { storage } = createCombatTestEnvironment();
    const get = useGameStore.getState;
    useGameStore.setState({ ...createInitialState(), realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems });
    expect(firstSceneIntro(get())).toBe('meridian');
    get().rememberSceneIntro('combat');
    expect(get().sceneIntrosSeen).toHaveLength(0);
    get().rememberSceneIntro('meridian');
    get().rememberSceneIntro('meridian');
    get().setActiveTab('combat');
    expect(firstSceneIntro(get())).toBe('combat');
    get().rememberSceneIntro('combat');
    get().setActiveTab('meridian');
    expect(firstSceneIntro(get())).toBeNull();
    const restored = parseSave(storage.get(SAVE_KEY)!)!;
    expect(restored.sceneIntrosSeen).toEqual(['meridian', 'combat']);
    expect(firstSceneIntro(restored)).toBeNull();
    get().performReincarnation();
    expect(get().sceneIntrosSeen).toEqual(['meridian', 'combat']);
  });

  it('V9 按已有实绩补录已阅，尚未使用的系统仍可首访', () => {
    const old = { ...createInitialState(1000), schemaVersion: 9, realmIndex: 9, activeTab: 'combat',
      sceneIntrosSeen: undefined, bestTowerWave: 55, learnedLaws: ['wall_word'] };
    old.caveGrid[0][0].buildingId = 'spirit_spring';
    const state = parseSave(JSON.stringify(old), 1000)!;
    expect(state.sceneIntrosSeen).toEqual(['combat', 'meridian', 'cave', 'laws']);
    expect(firstSceneIntro(state)).toBeNull();
    expect(firstSceneIntro({ ...state, activeTab: 'clones' })).toBe('clones');
    expect(firstSceneIntro({ ...state, activeTab: 'codex' })).toBeNull();
    expect(parseSave(serializeSave(state, 1000), 1000)?.sceneIntrosSeen).toEqual(state.sceneIntrosSeen);
  });

  it('V10 仅保存已知、去重的开卷标记', () => {
    const raw = JSON.stringify({ ...createInitialState(), sceneIntrosSeen: ['meridian', 'meridian', 'codex', 'unknown', 6, 'laws'] });
    expect(parseSave(raw)?.sceneIntrosSeen).toEqual(['meridian', 'laws']);
  });
});
