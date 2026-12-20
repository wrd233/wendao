import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EXTRAORDINARY_MERIDIANS, MERIDIAN_NODES, REGULAR_MERIDIANS } from '../../../data/meridians';
import { createInitialState } from '../../../engine/saveEngine';
import type { GameState } from '../../../types/game';
import { SceneUiContext } from '../../layout/SceneUi';
import { sheetForGuide } from '../../layout/sceneRouting';
import { MeridianPanel } from '../MeridianPanel';

const fixture = vi.hoisted(() => ({} as { current?: GameState }));
vi.mock('../../../store/worldStore', async (importOriginal) => {
  // The shared journey reads the initial snapshot before the first server render.
  const { useWorldStore } = await importOriginal<typeof import('../../../store/worldStore')>();
  const getState = () => fixture.current ?? useWorldStore.getState();
  return {
    useWorldStore: Object.assign(
      (select?: (state: GameState) => unknown) => select ? select(getState()) : getState(),
      { getState },
    ),
  };
});

const first = MERIDIAN_NODES.map(n => n.id);
const second = [...first, ...REGULAR_MERIDIANS.map(n => n.id)];
const all = [...second, ...EXTRAORDINARY_MERIDIANS.map(n => n.id)];
const idle = () => {};
function draw(patch: Partial<GameState>, options: { layer?: string; guide?: string; details?: boolean } = {}) {
  fixture.current = { ...createInitialState(1_790_000_000_000), ...patch };
  const route = { system: 'meridian' as const, anchor: options.guide ?? '', hint: '指引' };
  const guide = options.guide ? { ...route, sheet: sheetForGuide(route), epoch: 1 } : null;
  return renderToStaticMarkup(
    <SceneUiContext.Provider value={{
      back: null, memory: { current: new Map([['pulse-layer', options.layer ?? 'small']]) },
      tracking: 'main', track: idle, sheet: options.details ? 'meridian:map' : guide?.sheet ?? null,
      guide, openSheet: idle, closeSheet: idle, returnToHub: idle, navigateTo: idle,
      followGuide: idle, dismissGuide: idle,
    }}>
      <MeridianPanel onGuide={idle} onBreakthrough={idle} />
    </SceneUiContext.Provider>,
  );
}

describe('内经图 · 只收屏，不收路', () => {
  it('入门先有丹田、三条基础脉、六试和手记，连详情都不摊开后期词条', () => {
    const page = draw({}, { details: true });
    for (const name of ['dantian', 'meridian-map', 'meridian-qi_1', 'meridian-sword_1', 'meridian-spirit_1', 'meridian-spirit', 'breakthrough']) {
      expect(page).toContain(`data-guide="${name}"`);
    }
    expect(page).toContain('data-inner-open="trials"');
    expect(page).toContain('data-inner-open="journal"');
    expect(page).not.toMatch(/十二正经|奇经八脉|大周天行气|淬体|灵纹/);
  });

  it('通百会后可选正经；二阶可从图内进入奇经，避免须先升三阶才能完成三阶条件', () => {
    const firstStep = draw({ unlockedMeridians: first, realmIndex: 1, daoTiers: { meridian_innate: 1 } });
    expect(firstStep).toContain('十二正经');
    expect(firstStep).toContain('淬体');
    expect(firstStep).not.toContain('奇经八脉');
    const secondStep = { unlockedMeridians: second, realmIndex: 5, daoTiers: { meridian_innate: 2 } };
    expect(draw(secondStep)).not.toContain('奇经八脉');
    expect(draw(secondStep, { layer: 'regular' })).toContain('去冲奇经八脉');
    expect(draw(secondStep, { details: true })).toContain('奇经八脉');
    const node = draw({ ...secondStep, qi: 20000 }, { layer: 'extraordinary' });
    expect(node).toContain('data-guide="meridian-extraordinary"');
    expect(node).toContain('冲开冲脉·带脉');
  });

  it('旧档已有任督但本世阶位不足，可以看原图和四路，不能借披露越阶', () => {
    const page = draw({ unlockedMeridians: all, qi: 100_000, realmIndex: 1 }, { layer: 'extraordinary', details: true });
    expect(page).toContain('data-guide="meridian-great_cycle"');
    expect(page).toContain('data-guide="meridian-routes"');
    expect(page).not.toContain('data-inner-act="unseal"');
    expect(page).toContain('已通 · 筑基、脉道二阶生效');
    expect(page).not.toMatch(/还差\s*[-−]/u);
    expect(page.match(/<button[^>]*disabled[^>]*class="meridian-route-pill"/g)).toHaveLength(4);
  });

  it('直接引路时，缺少原游戏许可也能找到淬体、灵纹和行气，而非空白抽屉', () => {
    for (const guide of ['meridian-temper', 'meridian-overclock', 'meridian-routes']) {
      expect(draw({}, { guide }).match(new RegExp(`data-guide="${guide}"`, 'g'))).toHaveLength(1);
    }
  });
});
