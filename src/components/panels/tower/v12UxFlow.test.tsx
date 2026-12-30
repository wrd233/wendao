// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, encodeSave, serializeSave } from '../../../engine/saveEngine';
import { openStudy } from '../../../engine/progressionEconomy/daoStudy';
import { createStarGuardiansState, grantGuardianCopy } from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';
import { readDaoMasteryView } from '../../layout/daoMasteryView';
import { pickGrandMilestoneBeatForClear } from './GrandMilestoneBanner';
import milestoneBannerSrc from './GrandMilestoneBanner.tsx?raw';
import { CuratedPickModal } from '../../modals/CuratedPickModal';
import { QuestScrollSheet } from '../../modals/QuestScrollSheet';
import { SceneUiContext } from '../../layout/SceneUi';
import { GlossaryProvider } from '../../glossary/GlossaryContext';

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderDom = (node: ReactNode) => {
  act(() => {
    root.render(node);
  });
};

function wrapScene(children: ReactNode, closeSheet = vi.fn()) {
  const ui = {
    back: null,
    memory: { current: new Map<string, unknown>() },
    tracking: 'main' as const,
    track: vi.fn(),
    sheet: 'shell:curated' as const,
    guide: null,
    openSheet: vi.fn(),
    closeSheet,
    returnToHub: vi.fn(),
    navigateTo: vi.fn(),
    followGuide: vi.fn(),
    dismissGuide: vi.fn(),
  };
  return (
    <GlossaryProvider onNavigate={vi.fn()} onOpenSheet={vi.fn()}>
      <SceneUiContext.Provider value={ui}>{children}</SceneUiContext.Provider>
    </GlossaryProvider>
  );
}

describe('V12 前端体验闭环与边界测试', () => {
  it('GrandMilestoneBanner 符合水墨组件卫生红线（无 details / select / 系统彩色 Emoji）', () => {
    expect(milestoneBannerSrc.match(/<\s*details/gi) ?? []).toHaveLength(0);
    expect(milestoneBannerSrc).not.toMatch(/<select\b/i);
    expect(milestoneBannerSrc).not.toMatch(/💎|🔥|⚔️|🛡️|✨/);
  });

  it('剑道自然修习视图：炼气圆满允许高肝跨 1 阶至 2 阶（绝不越境至 4 阶宗师），破境金丹后自动释出溢出经验', () => {
    const base = createInitialState(1700000000000);
    const qiPeak = {
      ...base,
      realmIndex: 1,
      daoTiers: {},
      daoMastery: { exp: { gear_soul: 5_200 }, naturalTier: { gear_soul: 4 } },
    };
    const vQi = readDaoMasteryView(qiPeak, 'gear_soul');
    expect(vQi.realmCap).toBe(2);
    expect(vQi.effectiveTier).toBe(2);
    expect(vQi.cappedByRealm).toBe(true);
    expect(vQi.achievedViaNatural).toBe(true);

    const goldenCore = { ...qiPeak, realmIndex: 4 };
    const vCore = readDaoMasteryView(goldenCore, 'gear_soul');
    expect(vCore.realmCap).toBe(4);
    expect(vCore.effectiveTier).toBe(4);
    expect(vCore.cappedByRealm).toBe(false);
  });

  it('600 关塔内剧情与机制播报精准触发 1-1 / 1-5 / 1-10 / 1-25 / 1-50，已阅后不重复弹出', () => {
    const s = { ...createInitialState(1700000000000), grandTowerScale: 600 as const };
    expect(pickGrandMilestoneBeatForClear(s, 1)?.id).toBe('beat_first_tower_win');
    expect(pickGrandMilestoneBeatForClear(s, 5)?.id).toBe('beat_tower_two_shenlv');
    expect(pickGrandMilestoneBeatForClear(s, 10)?.id).toBe('beat_star_altar_open');
    expect(pickGrandMilestoneBeatForClear(s, 25)?.id).toBe('beat_heart_demon_open');
    expect(pickGrandMilestoneBeatForClear(s, 50)?.id).toBe('beat_small_cycle_boss5');
    expect(pickGrandMilestoneBeatForClear(s, 12)).toBeNull();

    const seen = {
      ...s,
      storyJournal: {
        seenActs: [],
        seenBeats: ['beat_star_altar_open' as never],
        sageChoices: {},
        skipStoryBeats: false,
      },
    };
    expect(pickGrandMilestoneBeatForClear(seen, 10)).toBeNull();
  });

  it('请星台首十连：1-10 只发 10 请星令（不白送角色），首次十连必随机出 1 位护道人并自动编入出战席', () => {
    const fresh = {
      ...createInitialState(1700000000000),
      grandTowerScale: 600 as const,
      realmIndex: 1,
      bestTowerWave: 10,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(fresh);

    expect(useWorldStore.getState().claimFirstStarCallGift()).toBe(true);
    const afterGift = useWorldStore.getState();
    expect(afterGift.immortalSeekTokens).toBe(10);
    expect(afterGift.unlockedSystems).toContain('talents');
    expect(Object.keys(afterGift.starGuardians?.owned ?? {})).toHaveLength(0);
    // 幂等，不可重复领取
    expect(useWorldStore.getState().claimFirstStarCallGift()).toBe(false);

    // 即使随机值故意全给 0.99（不触发普通出率），首十连仍保底出 1 位核心五转护道人并自动入阵
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const outcomes = useWorldStore.getState().performStarCall('standard', 10);
    expect(outcomes).toHaveLength(10);
    const heroes = outcomes.filter((o) => o.kind === 'guardian');
    expect(heroes.length).toBeGreaterThanOrEqual(1);
    const afterCall = useWorldStore.getState();
    expect(Object.keys(afterCall.starGuardians?.owned ?? {}).length).toBeGreaterThanOrEqual(1);
    expect(afterCall.starGuardians?.activeSquad.length).toBe(1);
  });

  it('1-15 神兵二选一：选定后不卡死，显示「已收入行囊」确认卡且可一键佩戴', () => {
    const closeSheet = vi.fn();
    const s = {
      ...createInitialState(1700000000000),
      grandTowerScale: 600 as const,
      realmIndex: 1,
      bestTowerWave: 15,
      unlockedSystems: ['meridian', 'combat', 'gear'] as const,
      pendingCuratedPick: { optionIds: ['tower:relic_silk_sword', 'tower:relic_iron_cleaver'] as [string, string] },
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState({ ...s, unlockedSystems: [...s.unlockedSystems] });

    renderDom(wrapScene(<CuratedPickModal />, closeSheet));
    expect(host.textContent).toContain('1-15 首通');

    const pickBtn = host.querySelector<HTMLButtonElement>('[data-item-id="relic_silk_sword"] .curated-choose-btn');
    expect(pickBtn).toBeTruthy();
    act(() => {
      pickBtn!.click();
    });

    // 成功提交并展示「神兵入鞘 · 已获得」确认态（未静默关窗、未报错卡死）
    expect(useWorldStore.getState().pendingCuratedPick).toBeNull();
    expect(useWorldStore.getState().ownedRelics).toContain('relic_silk_sword');
    expect(host.querySelector('[data-curated-claimed="relic_silk_sword"]')).toBeTruthy();
    expect(host.textContent).toContain('已收入行囊');

    // 支持一键佩戴
    const equipBtn = host.querySelector<HTMLButtonElement>('[data-curated-equip-now]');
    expect(equipBtn).toBeTruthy();
    act(() => {
      equipBtn!.click();
    });
    expect(useWorldStore.getState().equippedBySlot.weapon).toBe('relic_silk_sword');
    expect(host.textContent).toContain('已佩戴出战');
  });

  it('任务栏支线与故事分页：彻底隐藏所有未解锁先贤星影，不提前剧透陌生人物', () => {
    const s = {
      ...createInitialState(1700000000000),
      grandTowerScale: 600 as const,
      realmIndex: 1,
      bestTowerWave: 10,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(s);

    renderDom(wrapScene(<QuestScrollSheet onStartStoryDuel={vi.fn()} />));
    const sideTab = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('支线与故事'));
    expect(sideTab).toBeTruthy();
    act(() => {
      sideTab!.click();
    });

    expect(host.querySelector('.sage-echo-section')).toBeNull();
    expect(host.textContent).not.toContain('东方长凡');
    expect(host.textContent).not.toContain('凤九歌');
    expect(host.textContent).not.toContain('龙公');
    expect(host.textContent).not.toContain('红莲魔尊');
  });

  it('导入新档与重开新档不会残留旧档的护道人、剑道修为或首礼状态（可选字段归零防串档）', () => {
    const sg = grantGuardianCopy(createStarGuardiansState(), 'long_gong').sg;
    const oldSave = {
      ...createInitialState(1700000000000),
      grandTowerScale: 600 as const,
      realmIndex: 1,
      bestTowerWave: 49,
      starterGuardianPicked: true,
      daoMastery: {
        exp: { gear_soul: 9999 }, naturalTier: { gear_soul: 4 },
        study: { ...openStudy(), first: { gear_soul: ['1'] } },
      },
      starGuardians: { ...sg, activeSquad: ['long_gong' as const], starterGiftClaimed: true },
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(oldSave);

    const fresh = { ...createInitialState(1700000001000), grandTowerScale: 600 as const, realmIndex: 1, bestTowerWave: 10 };
    const clock = vi.spyOn(Date, 'now').mockReturnValue(fresh.lastSavedAt);
    const code = encodeSave(serializeSave(fresh, fresh.lastSavedAt));
    expect(useWorldStore.getState().importSaveBase64(code)).toBe(true);

    const imported = useWorldStore.getState();
    expect(imported.starGuardians?.owned ?? {}).toEqual({});
    expect(imported.starGuardians?.activeSquad ?? []).toEqual([]);
    expect(imported.daoMastery).toBeUndefined();
    expect(imported.starterGuardianPicked).toBeUndefined();

    // 同一份新卷隔天导入，结算一日学额，但不能继承旧档的经验、首证或护道人。
    useWorldStore.setState(oldSave);
    clock.mockReturnValue(fresh.lastSavedAt + 86400000);
    expect(useWorldStore.getState().importSaveBase64(code)).toBe(true);
    const rested = useWorldStore.getState();
    expect(rested.daoMastery).toEqual({ exp: {}, naturalTier: {}, study: { ...openStudy(), opening: 1920 } });
    expect(rested.starGuardians?.owned ?? {}).toEqual({});
    expect(rested.starGuardians?.activeSquad ?? []).toEqual([]);
    expect(rested.starterGuardianPicked).toBeUndefined();

    // hardReset 同样彻底清空旧档残留护道人与剑道经验
    useWorldStore.setState(oldSave);
    useWorldStore.getState().hardReset();
    const reset = useWorldStore.getState();
    expect(reset.starGuardians?.owned ?? {}).toEqual({});
    expect(reset.starGuardians?.activeSquad ?? []).toEqual([]);
    expect(reset.daoMastery).toBeUndefined();
    expect(reset.starterGuardianPicked).toBeUndefined();
  });
});
