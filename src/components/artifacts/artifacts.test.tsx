// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REINCARNATION_GATE_SPECS,
  type ReincarnationArtifactState,
  type ReincarnationGateStatus,
} from '../../data/playerLoopContract';
import { ArtifactHallModal } from './ArtifactHallModal';
import { RebirthGateCard } from './RebirthGateCard';
import artifactSrc from './ArtifactHallModal.tsx?raw';
import gateSrc from './RebirthGateCard.tsx?raw';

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

describe('V11 神器殿与轮回四印卫生检查', () => {
  it.each([
    ['ArtifactHallModal', artifactSrc],
    ['RebirthGateCard', gateSrc],
  ])('%s 不使用 details / select / 系统彩色 Emoji', (_name, src) => {
    expect(src.match(/<\s*details/gi) ?? []).toHaveLength(0);
    expect(src).not.toMatch(/<select\b/i);
    expect(src).not.toMatch(/💎|🔥|⚔️|🛡️|✨/);
  });
});

describe('ArtifactHallModal 交互测试', () => {
  it('3 选 1 史诗揭幕仪式：展示 1★ vs 5★ 对比、支持选择并确认入魂', () => {
    const onPick = vi.fn();
    const state: ReincarnationArtifactState = {
      owned: {},
      pendingChoices: ['ten_thousand_swords_box', 'spring_autumn_mirror', 'star_myriad_seal'],
    };

    renderDom(
      <ArtifactHallModal
        asDialog={false}
        artifactState={state}
        crystals={20}
        onPickArtifact={onPick}
        onUpgradeArtifact={vi.fn()}
      />,
    );

    expect(host.querySelector('[data-artifact-mode="ceremony"]')).toBeTruthy();
    expect(host.querySelectorAll('[data-artifact-choice]')).toHaveLength(3);
    expect(host.textContent).toContain('1★ 开局即效');
    expect(host.textContent).toContain('5★ 终极质变');

    // 选择第 2 件「春秋轮回镜」再确认入魂
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-artifact-choice="spring_autumn_mirror"]')!.click();
    });
    expect(
      host.querySelector('[data-artifact-choice="spring_autumn_mirror"]')?.getAttribute('aria-checked'),
    ).toBe('true');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-artifact-confirm]')!.click();
    });
    expect(onPick).toHaveBeenCalledWith('spring_autumn_mirror');
  });

  it('9 件常驻图鉴：3/6/9 羁绊点亮与镇世魂晶升星（含缺晶与满星禁用）', () => {
    const onUpgrade = vi.fn();
    const state: ReincarnationArtifactState = {
      owned: {
        ten_thousand_swords_box: 1,
        spring_autumn_mirror: 2,
        star_myriad_seal: 5,
      },
      pendingChoices: [],
    };

    renderDom(
      <ArtifactHallModal
        asDialog={false}
        artifactState={state}
        crystals={15}
        onPickArtifact={vi.fn()}
        onUpgradeArtifact={onUpgrade}
      />,
    );

    expect(host.querySelector('[data-artifact-mode="codex"]')).toBeTruthy();
    expect(host.querySelectorAll('[data-artifact-item]')).toHaveLength(9);

    // 3 件羁绊亮起，6 件差 3 件
    expect(host.querySelector('[data-artifact-bond="3"]')?.classList.contains('is-active')).toBe(true);
    expect(host.querySelector('[data-artifact-bond="6"]')?.textContent).toContain('差 3 件');

    // 1★->2★ 需 12 魂晶，当前 15 魂晶可升星
    const up1 = host.querySelector<HTMLButtonElement>('[data-artifact-upgrade="ten_thousand_swords_box"]')!;
    expect(up1.disabled).toBe(false);
    act(() => up1.click());
    expect(onUpgrade).toHaveBeenCalledWith('ten_thousand_swords_box');

    // 切到 2★ 春秋轮回镜：升 3★ 需 24 魂晶，当前 15 魂晶缺 9 禁点
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-artifact-item="spring_autumn_mirror"]')!.click();
    });
    const up2 = host.querySelector<HTMLButtonElement>('[data-artifact-upgrade="spring_autumn_mirror"]')!;
    expect(up2.disabled).toBe(true);
    expect(up2.textContent).toContain('缺 9');

    // 切到 5★ 星宿万灵印：已圆满禁用
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-artifact-item="star_myriad_seal"]')!.click();
    });
    const up5 = host.querySelector<HTMLButtonElement>('[data-artifact-upgrade="star_myriad_seal"]')!;
    expect(up5.disabled).toBe(true);
    expect(up5.textContent).toContain('已臻 5★ 圆满');
  });
});

describe('RebirthGateCard 四印总览卡与紧凑徽章测试', () => {
  const baseSpec = REINCARNATION_GATE_SPECS[0];

  it('未满四印支持逐项一键跳转，四印齐备亮起鎏金呼吸「推开轮回天门！」', () => {
    const onJump = vi.fn();
    const onTrigger = vi.fn();
    const partialStatus: ReincarnationGateStatus = {
      spec: baseSpec,
      metCount: 2,
      ready: false,
      hasPendingArtifactChoice: false,
      seals: [
        { id: 'realm', label: '破境印', currentText: '金丹大道', targetText: '金丹大道', met: true, jumpSystem: 'meridian' },
        { id: 'tower', label: '登塔印', currentText: '第 200 关', targetText: '第 200 关', met: true, jumpSystem: 'combat' },
        { id: 'world_boss', label: '镇世印', currentText: '未斩真身', targetText: '赤炉冥渊主', met: false, jumpSystem: 'world_boss' },
        { id: 'rebirth_seals', label: '天命印', currentText: '1 枚', targetText: '3 枚', met: false, jumpSystem: 'world_boss' },
      ],
    };

    renderDom(
      <RebirthGateCard
        gateStatus={partialStatus}
        onJump={onJump}
        onTriggerRebirth={onTrigger}
      />,
    );

    expect(host.querySelectorAll('[data-rebirth-seal]')).toHaveLength(4);
    expect(host.querySelector<HTMLButtonElement>('[data-rebirth-trigger]')!.disabled).toBe(true);

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-rebirth-jump="world_boss"]')!.click();
    });
    expect(onJump).toHaveBeenCalledWith('world_boss');

    // 四印齐备态
    const readyStatus: ReincarnationGateStatus = {
      ...partialStatus,
      metCount: 4,
      ready: true,
      seals: partialStatus.seals.map((s) => ({ ...s, met: true })),
    };

    renderDom(
      <RebirthGateCard
        gateStatus={readyStatus}
        onJump={onJump}
        onTriggerRebirth={onTrigger}
      />,
    );

    const triggerBtn = host.querySelector<HTMLButtonElement>('[data-rebirth-trigger]')!;
    expect(triggerBtn.disabled).toBe(false);
    expect(triggerBtn.classList.contains('glow-gold-ready')).toBe(true);
    expect(triggerBtn.textContent).toContain('推开轮回天门！');
    act(() => triggerBtn.click());
    expect(onTrigger).toHaveBeenCalledOnce();

    // 紧凑徽章形态
    renderDom(
      <RebirthGateCard
        variant="compact"
        gateStatus={readyStatus}
        onJump={onJump}
        onTriggerRebirth={onTrigger}
      />,
    );
    const pill = host.querySelector<HTMLButtonElement>('[data-rebirth-compact]')!;
    expect(pill.getAttribute('data-ready')).toBe('true');
    expect(pill.textContent).toContain('四印齐备');
  });
});
