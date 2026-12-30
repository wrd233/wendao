import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { applyGrowth, enhanceBonusFor, enhanceCapFor } from './natalCraft/growth';
import { trainingPrice24 } from './natalCraft/growth/training';
import { equipmentDisclosure, visibleCurrencies, visibleHerbs } from './equipmentDisclosure';
import { projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { SceneUiContext } from '../components/layout/SceneUi';
import Stage from '../components/relic/Stage';
import { GearPanel } from '../components/panels/GearPanel';
import { DaoBodySheet } from '../components/modals/DaoBodySheet';
import { HubMountain } from '../components/hub/HubMountain';
import { evaluateGameCave } from './caveGrid';
import { computeDerivedStats } from './modifierEngine';
import { cultivationGoal, gameAttention } from './attentionEngine';
import { mainQuestView } from './questEngine';
import { useWorldStore } from '../store/worldStore';
import type { GameState } from '../types/game';

vi.mock('../store/worldStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../store/worldStore')>();
  const store = actual.useWorldStore;
  return {
    ...actual,
    useWorldStore: Object.assign((select = (s: unknown) => s) => select(store.getState()), store),
  };
});
vi.mock('../components/opening', () => ({ useOpening: () => ({}), patchOpening: () => {} }));

const noop = () => {};
const initialStore = useWorldStore.getState();
afterEach(() => useWorldStore.setState(initialStore));

const sceneCtx = {
  memory: { current: new Map() },
  guide: null,
  back: null,
  sheet: null,
  tracking: 'off' as const,
  track: noop,
  openSheet: noop,
  closeSheet: noop,
  navigateTo: noop,
  returnToHub: noop,
  followGuide: noop,
  dismissGuide: noop,
};

function withOriginal(state: GameState, patch: { enhance?: number; stars?: number }): GameState {
  const b = readLifetime(state);
  const o = b.items[0];
  if (patch.enhance !== undefined) o.enhance = patch.enhance;
  if (patch.stars !== undefined) o.stars = patch.stars;
  return { ...state, ...projectLifetime(state, b) };
}

describe('V8-36 每星 20 级强化↔升星长线曲线与 V19 存档兼容', () => {
  it('星级与境界精准决定强化上限：20/40/60/80/100 → 150 → 200', () => {
    const base = createInitialState(101);
    expect(enhanceCapFor({ stars: 1 }, base)).toBe(20);
    expect(enhanceCapFor({ stars: 2 }, base)).toBe(40);
    expect(enhanceCapFor({ stars: 3 }, base)).toBe(60);
    expect(enhanceCapFor({ stars: 4 }, base)).toBe(80);
    expect(enhanceCapFor({ stars: 5 }, base)).toBe(100);
    expect(enhanceCapFor({ stars: 5 }, { realmIndex: 5, ascensionCount: 0 })).toBe(150);
    expect(enhanceCapFor({ stars: 5 }, { realmIndex: 7, ascensionCount: 0 })).toBe(200);
    expect(enhanceCapFor({ stars: 5 }, { realmIndex: 0, ascensionCount: 1 })).toBe(200);
  });

  it('Lv.1 保持 12 灵石，Lv.1 → Lv.200 价格与收益平滑单调递增，且 V19 存档无损往返', () => {
    expect(trainingPrice24('enhance', 1)).toEqual({ stones: 12, essence: 0 });
    let prevPrice = 0;
    let prevBonus = 0;
    for (let lv = 1; lv <= 200; lv++) {
      const p = trainingPrice24('enhance', lv);
      expect(p.essence).toBe(0);
      expect(p.stones).toBeGreaterThan(prevPrice);
      const b = enhanceBonusFor(lv);
      expect(b).toBeGreaterThan(prevBonus);
      prevPrice = p.stones;
      prevBonus = b;
    }

    // 1★ 强化至 20 级满重后拦截，升 2★ 后可继续强化至 40 级
    let s: GameState = { ...createInitialState(202), spiritStones: 50_000_000, relicEssence: 500, realmIndex: 7 };
    const id = readLifetime(s).items[0].id;
    s = withOriginal(s, { enhance: 19, stars: 1 });
    const lv20 = applyGrowth(s, { kind: 'enhance', objectId: id });
    expect(lv20.ok).toBe(true);
    if (!lv20.ok) return;
    s = { ...s, ...lv20.patch };
    expect(applyGrowth(s, { kind: 'enhance', objectId: id })).toEqual({ ok: false, reason: 'enhance-cap' });

    const star2 = applyGrowth(s, { kind: 'star', objectId: id });
    expect(star2.ok).toBe(true);
    if (!star2.ok) return;
    s = { ...s, ...star2.patch };
    const lv21 = applyGrowth(s, { kind: 'enhance', objectId: id });
    expect(lv21.ok).toBe(true);

    // 5★ 飞升破限强化至 200 级并做 V19 存档往返校验
    s = withOriginal(s, { enhance: 199, stars: 5 });
    const lv200 = applyGrowth(s, { kind: 'enhance', objectId: id });
    expect(lv200.ok).toBe(true);
    if (!lv200.ok) return;
    const finalState = { ...s, ...lv200.patch };
    expect(applyGrowth(finalState, { kind: 'enhance', objectId: id })).toEqual({ ok: false, reason: 'enhance-cap' });

    const raw = serializeSave(finalState, 1000);
    const restored = parseSave(raw, 1000);
    expect(restored).not.toBeNull();
    expect(readLifetime(restored!).items[0].enhance).toBe(200);
  });
});

describe('V8-36 运行时渐进披露与零剧透守卫', () => {
  it('炼气开局新档：藏剑阁、仙山与行囊绝对不出现未解锁术语与零数量器魄', () => {
    const fresh = createInitialState(303);
    const d = equipmentDisclosure(fresh);
    expect(d.showForgeHall).toBe(false);
    expect(d.showInscribeHall).toBe(false);
    expect(d.showAnnalsHall).toBe(false);
    expect(d.showEssenceCurrency).toBe(false);
    expect(d.showSwordDeckInGates).toBe(false);
    expect(visibleCurrencies(fresh).map((c) => c.id)).not.toContain('relicEssence');

    useWorldStore.setState(fresh);
    const stageHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <Stage />
      </SceneUiContext.Provider>,
    );
    const gearHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <GearPanel />
      </SceneUiContext.Provider>,
    );
    const bagHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <DaoBodySheet onNavigate={noop} />
      </SceneUiContext.Provider>,
    );
    const cave = evaluateGameCave(fresh);
    const stats = computeDerivedStats(fresh, cave);
    const goal = cultivationGoal(fresh, stats.caveQiPerSec);
    const hubHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <HubMountain
          state={{ ...useWorldStore.getState(), ...fresh }}
          cave={cave}
          stats={stats}
          goal={goal}
          quest={mainQuestView(fresh, cave, goal.gates)}
          attention={gameAttention(fresh, stats, goal.ready, cave)}
          pendingChests={0}
          pendingPicks={0}
          canWarp={false}
          onTowerChallenge={noop}
          onEnterScene={noop}
          onOpenWorld={noop}
          onOpenSheet={noop}
          onGuide={noop}
          onBreakthrough={noop}
        />
      </SceneUiContext.Provider>,
    );

    const forbidden = ['器魄', '器灵修为', '闲置炼魄', '另铸', '铭纹', '器传', '入塔试剑', '问剑牌局'];
    for (const term of forbidden) {
      expect(stageHtml).not.toContain(term);
      expect(gearHtml).not.toContain(term);
      expect(bagHtml).not.toContain(term);
    }
    expect(hubHtml).not.toContain('铸剑炉');
    expect(hubHtml).not.toContain('铭纹殿');
    expect(hubHtml).not.toContain('器传阁');
    expect(hubHtml).not.toContain('闭关意向');
  });

  it('炼气圆满刚得第 2 件兵器：不提前炸出铸剑炉、器魄与闭关意向，保住单焦点首屏', () => {
    const base = createInitialState(304);
    const qiFull: GameState = {
      ...base,
      realmIndex: 1,
      realmSubStage: 1,
      qi: 1859,
      spiritStones: 431,
      bestTowerWave: 3,
      unlockedSystems: ['meridian', 'combat', 'gear'],
      ownedRelics: [...base.ownedRelics, 'relic_qingyun_sword'],
    };
    const d = equipmentDisclosure(qiFull);
    expect(d.showForgeHall).toBe(false);
    expect(d.showEssenceCurrency).toBe(false);
    expect(d.showInscribeHall).toBe(false);
    expect(d.showAnnalsHall).toBe(false);

    useWorldStore.setState(qiFull);
    const cave = evaluateGameCave(qiFull);
    const stats = computeDerivedStats(qiFull, cave);
    const goal = cultivationGoal(qiFull, stats.caveQiPerSec);
    const hubHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <HubMountain
          state={{ ...useWorldStore.getState(), ...qiFull }}
          cave={cave}
          stats={stats}
          goal={goal}
          quest={mainQuestView(qiFull, cave, goal.gates)}
          attention={gameAttention(qiFull, stats, goal.ready, cave)}
          pendingChests={0}
          pendingPicks={0}
          canWarp={false}
          onTowerChallenge={noop}
          onEnterScene={noop}
          onOpenWorld={noop}
          onOpenSheet={noop}
          onGuide={noop}
          onBreakthrough={noop}
        />
      </SceneUiContext.Provider>,
    );
    expect(hubHtml).not.toContain('铸剑炉');
    expect(hubHtml).not.toContain('闭关意向');
    expect(hubHtml).not.toContain('聚灵宝匣');
  });

  it('阶段推进：Lv.20 满重自动变形【升星突破】，三大殿堂按阶段浮现，5★ 破限至 150/200', () => {
    // 1) Lv.20 满重 -> 铸剑炉开启 + 藏剑阁主按钮变形为升星突破
    const atLv20 = withOriginal({ ...createInitialState(404), spiritStones: 5000 }, { enhance: 20, stars: 1 });
    expect(equipmentDisclosure(atLv20).showForgeHall).toBe(true);
    useWorldStore.setState(atLv20);
    const lv20Html = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <Stage />
      </SceneUiContext.Provider>,
    );
    expect(lv20Html).toContain('升星突破 · 1★ → 2★');
    expect(lv20Html).toContain('强化 20 / 20');

    // 2) 金丹/元婴/化神阶段：三大殿堂依次浮现
    const core = { ...createInitialState(405), realmIndex: 3 };
    expect(equipmentDisclosure(core).showForgeHall).toBe(true);
    expect(equipmentDisclosure(core).showInscribeHall).toBe(true);
    expect(equipmentDisclosure(core).showAnnalsHall).toBe(false);

    const nascent = { ...createInitialState(406), realmIndex: 4 };
    expect(equipmentDisclosure(nascent).showAnnalsHall).toBe(true);

    const cave = evaluateGameCave(nascent);
    const stats = computeDerivedStats(nascent, cave);
    const goal = cultivationGoal(nascent, stats.caveQiPerSec);
    const hubMidHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <HubMountain
          state={{ ...useWorldStore.getState(), ...nascent }}
          cave={cave}
          stats={stats}
          goal={goal}
          quest={mainQuestView(nascent, cave, goal.gates)}
          attention={gameAttention(nascent, stats, goal.ready, cave)}
          pendingChests={0}
          pendingPicks={0}
          canWarp={false}
          onTowerChallenge={noop}
          onEnterScene={noop}
          onOpenWorld={noop}
          onOpenSheet={noop}
          onGuide={noop}
          onBreakthrough={noop}
        />
      </SceneUiContext.Provider>,
    );
    expect(hubMidHtml).toContain('铸剑炉');
    expect(hubMidHtml).toContain('铭纹殿');
    expect(hubMidHtml).toContain('器传阁');

    // 3) 5★ Lv.100 凡阶圆满 vs 飞升 200 级破限
    const mortalCap = withOriginal({ ...createInitialState(407), realmIndex: 4 }, { enhance: 100, stars: 5 });
    useWorldStore.setState(mortalCap);
    const mortalHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <Stage />
      </SceneUiContext.Provider>,
    );
    expect(mortalHtml).toContain('凡阶圆满');

    const immortalBreak = withOriginal(
      { ...createInitialState(408), realmIndex: 11, ascensionCount: 1, spiritStones: 9_999_999 },
      { enhance: 120, stars: 5 },
    );
    useWorldStore.setState(immortalBreak);
    const immortalHtml = renderToStaticMarkup(
      <SceneUiContext.Provider value={sceneCtx}>
        <Stage />
      </SceneUiContext.Provider>,
    );
    expect(immortalHtml).toContain('强化 120 / 200');
    expect(immortalHtml).toContain('强化');
  });
});

it('旧档有草仍可查，未开星盘的累计悟道点与未开仙坊的令牌隐藏', () => {
  const s = { ...createInitialState(), talentPoints: 3, immortalSeekTokens: 2 };
  expect(visibleHerbs(s)).toEqual([]);
  expect(visibleHerbs({ ...s, herbs: { green_spirit_grass: 1, corrosive_vine: 0 } }))
    .toMatchObject([{ id: 'green_spirit_grass', amount: 1 }]);
  expect(visibleCurrencies(s).map(c => c.id)).toEqual(['qi', 'spiritStones', 'spirit', 'timeDew']);
  expect(visibleCurrencies({ ...s, realmIndex: 3 }).map(c => c.id)).toContain('immortalSeekTokens');
  expect(visibleCurrencies({ ...s, realmIndex: 5 }).map(c => c.id)).toContain('talentPoints');
});

it('炼气圆满开放问剑，功法与兵刃入口平级，背包按真实库存出图', () => {
  const s = createInitialState(808);
  s.realmIndex = 1;
  s.unlockedSystems = ['meridian','combat','gear'];
  s.herbs = { green_spirit_grass: 9 };
  s.pills = { qi_gathering_pill: 5 };
  s.bazaar.seeds = { crimson_ginseng: 3 };
  s.bazaar.blueprints = { wind_bell_pavilion: 1 };
  s.bazaar.scrolls = { tech_wind_edge: 2 };
  s.ownedCurios = ['bronze_mirror'];
  s.ownedStarCores = ['sword_core'];
  s.reforgeStones = 7;
  s.clones.fragments = 11;
  s.longevityChests = { 1: 1 };
  expect(equipmentDisclosure(s).showSwordDeckInGates).toBe(true);
  useWorldStore.setState(s);
  const view = renderToStaticMarkup(<SceneUiContext.Provider value={sceneCtx}>
    <GearPanel/><DaoBodySheet onNavigate={noop}/>
  </SceneUiContext.Provider>);
  for (const label of ['兵刃法宝','功法秘籍','长生宝匣','运转中','2/3 卷','洗炼石','古宝碎片','照妖铜镜','剑道星核']) expect(view).toContain(label);
  for (const asset of ['relic:relic_wooden_sword','technique:tech_qingyun_sword','seed:crimson_ginseng',
    'herb:green_spirit_grass','pill:qi_gathering_pill','scroll:tech_wind_edge','blueprint:wind_bell_pavilion','resource:reforgeStones','resource:fragments','curio:bronze_mirror','star-core:sword_core']) {
    expect(view.split('data-asset="' + asset + '"')[1]?.split('</button>')[0]).toContain('<img');
  }
});
