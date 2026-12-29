// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapOverrideBadge, CapOverrideStrip } from './CapOverrideBadge';
import { DailyRoutineBar } from './DailyRoutineBar';
import { FutureHorizonSheet } from './FutureHorizonSheet';
import { StarterGuardianModal } from './StarterGuardianModal';
import { createV11ShowcaseFixtures, V11ShowcaseHarness } from './V11ShowcaseHarness';
import starterSrc from './StarterGuardianModal.tsx?raw';
import routineSrc from './DailyRoutineBar.tsx?raw';
import horizonSrc from './FutureHorizonSheet.tsx?raw';
import capSrc from './CapOverrideBadge.tsx?raw';
import copySrc from '../../data/v11StoryCopy.ts?raw';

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
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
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

describe('V11 玩家循环组件卫生检查', () => {
  it.each([
    ['StarterGuardianModal', starterSrc],
    ['DailyRoutineBar', routineSrc],
    ['FutureHorizonSheet', horizonSrc],
    ['CapOverrideBadge', capSrc],
    ['v11StoryCopy', copySrc],
  ])('%s 不使用 details / select / 系统彩色 Emoji', (_name, src) => {
    expect(src.match(/<\s*details/gi) ?? []).toHaveLength(0);
    expect(src).not.toMatch(/<select\b/i);
    expect(src).not.toMatch(/💎|🔥|⚔️|🛡️|✨/);
  });
});

describe('StarterGuardianModal 开局 10 分钟首发护道人 3 选 1 仪式测试', () => {
  it('展示 3 句引子（可跳过）、10 张请星令徽章与龙公/武庸/薄青 3 选 1 领走回调', () => {
    const onPick = vi.fn();
    renderDom(<StarterGuardianModal asDialog={false} onPickStarterGuardian={onPick} />);

    // 3 句初见引子与跳过按钮
    expect(host.querySelector('[data-starter-intro]')).toBeTruthy();
    expect(host.querySelectorAll('.pl-intro-lines li')).toHaveLength(3);
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-starter-skip-intro]')!.click();
    });
    expect(host.querySelector('[data-starter-intro]')).toBeNull();

    // 首领即赠 10 张请星令高亮徽章 + 3 招牌大白话标签
    expect(host.textContent).toContain('+10 请星令');
    expect(host.textContent).toContain('替你挡子弹');
    expect(host.textContent).toContain('全屏风刃割草');
    expect(host.textContent).toContain('一剑斩杀妖王');

    // 选择武庸并确认迎请
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-starter-choice="wu_yong"]')!.click();
    });
    expect(host.querySelector('[data-starter-choice="wu_yong"]')?.getAttribute('aria-checked')).toBe('true');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-starter-confirm]')!.click();
    });
    expect(onPick).toHaveBeenCalledWith('wu_yong');
  });
});

describe('DailyRoutineBar 每日 15 分钟四拍与 3 日蓄积胶囊测试', () => {
  it('支持极简折叠/展开切换、讨伐令 3 日蓄积直达与单拍跳转', () => {
    const fixtures = createV11ShowcaseFixtures();
    const onJump = vi.fn();
    const onOpenHorizon = vi.fn();

    renderDom(
      <DailyRoutineBar
        summary={fixtures.dailyRoutine}
        onJump={onJump}
        onOpenHorizon={onOpenHorizon}
      />,
    );

    // 默认折叠，展开后显现 4 拍
    expect(host.querySelector('[data-routine-body]')).toBeNull();
    expect(host.textContent).toContain('讨伐令 4/6');
    expect(host.textContent).toContain('3日蓄积');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-routine-toggle]')!.click();
    });
    expect(host.querySelectorAll('[data-routine-beat]')).toHaveLength(4);
    expect(host.querySelector('[data-routine-beat="coffer_harvest"]')?.textContent).toContain('已爽完');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-routine-go="world_boss_raid"]')!.click();
    });
    expect(onJump).toHaveBeenCalledWith('world_boss');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-routine-horizon]')!.click();
    });
    expect(onOpenHorizon).toHaveBeenCalledOnce();
  });
});

describe('FutureHorizonSheet 仙途前瞻 · 未来三站测试', () => {
  it('只展示未来最多 3 站，含开启条件、爽点与囤货可视化进度条', () => {
    const fixtures = createV11ShowcaseFixtures();
    const onJump = vi.fn();

    renderDom(
      <FutureHorizonSheet
        asDialog={false}
        stations={fixtures.horizonStations}
        currentStage={142}
        currentRealmName="筑基圆满"
        onJump={onJump}
      />,
    );

    expect(host.querySelectorAll('[data-horizon-station]')).toHaveLength(3);
    expect(host.textContent).toContain('镇世魂晶预存');
    expect(host.textContent).toContain('18 / 20');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-horizon-jump="horizon_first_world_boss"]')!.click();
    });
    expect(onJump).toHaveBeenCalledWith('world_boss');
  });
});

describe('CapOverrideBadge 境界上限 × 大道破限标牌测试', () => {
  it('准确区分未破限提示与已破限鎏金公式展示', () => {
    const fixtures = createV11ShowcaseFixtures();
    const onSelect = vi.fn();

    renderDom(
      <>
        <CapOverrideBadge
          line={fixtures.capsUnlifted.lines.weapon}
          realmName={fixtures.capsUnlifted.realm.realmName}
        />
        <CapOverrideBadge
          line={fixtures.capsLifted.lines.weapon}
          realmName={fixtures.capsLifted.realm.realmName}
          onClick={onSelect}
        />
      </>,
    );

    const unlifted = host.querySelector('[data-cap-lifted="false"]')!;
    const lifted = host.querySelector<HTMLButtonElement>('[data-cap-lifted="true"]')!;

    expect(unlifted.textContent).toContain('金丹大道 Lv.100');
    expect(unlifted.textContent).toContain('受当前境界限制');

    expect(lifted.textContent).toContain('金丹大道 Lv.100 + 剑道大宗师破限 +42 = Lv.142');
    expect(lifted.textContent).toContain('剑道大宗师破限');

    act(() => lifted.click());
    expect(onSelect).toHaveBeenCalledOnce();

    // 四维总览条渲染全部 4 大场景标牌
    renderDom(<CapOverrideStrip snapshot={fixtures.capsLifted} />);
    expect(host.querySelectorAll('[data-cap-dimension]')).toHaveLength(4);
  });
});

describe('V11ShowcaseHarness 独立演播台集成冒烟测试', () => {
  it('脱离 worldStore 完整切换三大演播分页并响应交互', () => {
    renderDom(<V11ShowcaseHarness />);
    expect(host.querySelector('[data-v11-showcase]')).toBeTruthy();

    // 切至太古神器殿 & 四印页并完成一次三选一
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-showcase-tab="artifacts"]')!.click();
    });
    expect(host.querySelector('[data-artifact-mode="ceremony"]')).toBeTruthy();
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-artifact-confirm]')!.click();
    });
    expect(host.querySelector('[data-artifact-mode="codex"]')).toBeTruthy();

    // 切至玩家循环页并完成首发护道人领取
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-showcase-tab="player_loop"]')!.click();
    });
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-starter-choice="bo_qing"]')!.click();
    });
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-starter-confirm]')!.click();
    });
    expect(host.textContent).toContain('当前已迎请首发护道人：bo_qing');
  });
});
