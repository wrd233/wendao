import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { REALM_VERSES, SCENE_LORE } from '../data/lore';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment } from '../test/combatHarness';
import { createInitialState, parseSave, SAVE_KEY } from './saveEngine';
import { firstSceneIntro } from './sceneIntroProgress';

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('初见开卷', () => {
  it('核心系统与独立殿堂各有一句境语和三步指引', () => {
    expect(Object.keys(SCENE_LORE)).toHaveLength(17);
    expect(REALM_VERSES).toHaveLength(REALMS.length);
    for (const lore of Object.values(SCENE_LORE)) {
      expect([...lore.verse].length).toBeLessThanOrEqual(24);
      expect(lore.role.length).toBeGreaterThanOrEqual(12);
      expect(lore.steps).toHaveLength(3);
      expect(lore.tips.length).toBeGreaterThanOrEqual(1);
      for (const [, label] of lore.steps) {
        expect([...label].length).toBeGreaterThanOrEqual(14);
        expect([...label].length).toBeLessThanOrEqual(46);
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
});
