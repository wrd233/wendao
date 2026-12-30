// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WORLD_BOSS_SPECS,
  type WorldBossBattleOutcome,
  type WorldBossLiveHud,
  type WorldBossState,
} from '../../data/playerLoopContract';
import {
  createDemoWorldBossFrame,
  MAX_WORLD_BOSS_INK_PARTICLES,
  WorldBossCanvasRenderer,
} from '../../engine/combat/worldBossRenderer';
import { WorldBossHall } from './WorldBossHall';
import { WorldBossHud } from './WorldBossHud';
import { WorldBossReport } from './WorldBossReport';
import hallSrc from './WorldBossHall.tsx?raw';
import hudSrc from './WorldBossHud.tsx?raw';
import reportSrc from './WorldBossReport.tsx?raw';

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

const baseWorldBoss: WorldBossState = {
  tickets: 4,
  lastTicketAt: 0,
  crystals: 12,
  lifeRebirthSeals: 1,
  records: {
    red_furnace_lord: {
      bestBarsBroken: 15,
      claimedBarMilestones: [1, 3, 5, 8, 12],
      everSlain: false,
      lifeSlain: false,
      totalRaids: 5,
    },
    nether_bone_emperor: {
      bestBarsBroken: 0,
      claimedBarMilestones: [],
      everSlain: false,
      lifeSlain: false,
      totalRaids: 0,
    },
  },
  shopPurchases: { rebirth_seal: 1 },
};

describe('V11 世界 BOSS UI 规范卫生检查', () => {
  it.each([
    ['WorldBossHall', hallSrc],
    ['WorldBossHud', hudSrc],
    ['WorldBossReport', reportSrc],
  ])('%s 不使用 details / select / 系统彩色 Emoji', (_name, src) => {
    expect(src.match(/<\s*details/gi) ?? []).toHaveLength(0);
    expect(src).not.toMatch(/<select\b/i);
    expect(src).not.toMatch(/💎|🔥|⚔️|🛡️|✨/);
  });
});

describe('WorldBossHall 交互测试', () => {
  it('展示 5 尊巨兽、3 日蓄积讨伐令，支持 75s 讨伐 / 90% 扫荡 / 120s 真身斩杀三态切换', () => {
    const onStartRaid = vi.fn();
    const onSweep = vi.fn();
    const onStartTrueKill = vi.fn();
    const onBuyShopItem = vi.fn();

    renderDom(
      <WorldBossHall
        worldBoss={baseWorldBoss}
        bestTowerStage={260}
        onStartRaid={onStartRaid}
        onSweep={onSweep}
        onStartTrueKill={onStartTrueKill}
        onBuyShopItem={onBuyShopItem}
      />,
    );

    // 5 尊巨兽卷轴卡全量渲染
    expect(host.querySelectorAll('[data-boss-tab]')).toHaveLength(5);
    expect(host.textContent).toContain('4/6');
    expect(host.textContent).toContain('最多蓄 3 日');

    // 默认选中最高已解锁的 2 号（九幽万骨皇，250关解锁，暂无纪录故扫荡禁用，350关真身未开故真身禁用）
    const sweepBtn2 = host.querySelector<HTMLButtonElement>('[data-wb-action="sweep"]')!;
    const killBtn2 = host.querySelector<HTMLButtonElement>('[data-wb-action="true_kill"]')!;
    expect(sweepBtn2.disabled).toBe(true);
    expect(killBtn2.disabled).toBe(true);

    // 切回 1 号赤炉冥渊主（100关讨伐 + 200关真身 + 历史15管纪录）
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-boss-tab="red_furnace_lord"]')!.click();
    });
    expect(host.textContent).toContain('别硬刮铁壳');

    const raidBtn = host.querySelector<HTMLButtonElement>('[data-wb-action="raid"]')!;
    const sweepBtn = host.querySelector<HTMLButtonElement>('[data-wb-action="sweep"]')!;
    const killBtn = host.querySelector<HTMLButtonElement>('[data-wb-action="true_kill"]')!;
    expect(raidBtn.disabled).toBe(false);
    expect(sweepBtn.disabled).toBe(false);
    expect(sweepBtn.textContent).toContain('13 管'); // floor(15 * 0.9) = 13
    expect(killBtn.disabled).toBe(false);

    act(() => raidBtn.click());
    act(() => sweepBtn.click());
    act(() => killBtn.click());
    expect(onStartRaid).toHaveBeenCalledWith('red_furnace_lord');
    expect(onSweep).toHaveBeenCalledWith('red_furnace_lord');
    expect(onStartTrueKill).toHaveBeenCalledWith('red_furnace_lord');

    // 打开镇世魂晶商店抽屉并验证购买与缺晶禁用
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-wb-shop-open]')!.click();
    });
    const buySeal = host.querySelector<HTMLButtonElement>('[data-shop-buy="rebirth_seal"]')!;
    const buyVenerable = host.querySelector<HTMLButtonElement>('[data-shop-buy="venerable_jade_pack"]')!;
    expect(buySeal.disabled).toBe(false); // 12 >= 8
    expect(buyVenerable.disabled).toBe(true); // 12 < 14
    expect(buyVenerable.textContent).toContain('缺 2 魂晶');

    act(() => buySeal.click());
    expect(onBuyShopItem).toHaveBeenCalledWith('rebirth_seal');
  });

  it('讨伐令为 0 时禁用日常讨伐与扫荡，但免费真身斩杀仍可点击', () => {
    renderDom(
      <WorldBossHall
        worldBoss={{ ...baseWorldBoss, tickets: 0 }}
        bestTowerStage={210}
        selectedBossId="red_furnace_lord"
        onStartRaid={vi.fn()}
        onSweep={vi.fn()}
        onStartTrueKill={vi.fn()}
        onBuyShopItem={vi.fn()}
      />,
    );
    expect(host.querySelector<HTMLButtonElement>('[data-wb-action="raid"]')!.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('[data-wb-action="sweep"]')!.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('[data-wb-action="true_kill"]')!.disabled).toBe(false);
  });
});

describe('WorldBossHud 交互与机制胶囊测试', () => {
  const baseHud: WorldBossLiveHud = {
    bossId: 'red_furnace_lord',
    mode: 'daily_raid',
    mechanic: 'horde_shield_shatter',
    timeRemainingSec: 42.5,
    timeLimitSec: 75,
    barsBroken: 6,
    maxBars: 30,
    currentBarRatio: 0.55,
    bossHpRatio: 0.55,
    phase: 1,
    shieldActive: true,
    shieldRatio: 0.65,
    vulnerableSec: 0,
    frenzyStacks: 0,
    frenzyMax: 20,
    pillarsAlive: 0,
    nirvanaCastRatio: 0,
    starCoreRatio: 0,
    hordeKills: 48,
    totalDamage: 2_350_000,
    bannerText: '冥渊厚壳展开！',
  };

  it('正确展示护盾、破壳易伤、杀意叠层、妖柱涅槃、星核充能及手操切换', () => {
    const onToggle = vi.fn();
    renderDom(<WorldBossHud hud={baseHud} controlMode="auto" onToggleControlMode={onToggle} />);
    expect(host.querySelector('[data-wb-capsule="shield"]')?.textContent).toContain('65%');
    expect(host.textContent).toContain('已碎 6/30 管');
    expect(host.textContent).toContain('AI 全托管');

    act(() => {
      host.querySelector<HTMLButtonElement>('[data-wb-control-toggle]')!.click();
    });
    expect(onToggle).toHaveBeenCalledOnce();

    // 切换破壳易伤 + 碎管递增
    renderDom(
      <WorldBossHud
        hud={{ ...baseHud, barsBroken: 7, shieldActive: false, vulnerableSec: 6.4 }}
        controlMode="manual"
        onToggleControlMode={onToggle}
      />,
    );
    expect(host.querySelector('[data-wb-capsule="vulnerable"]')?.textContent).toContain('2.8× 易伤 6.4s');
    expect(host.querySelector('.wb-hud')?.classList.contains('is-shatter-flash')).toBe(true);
    expect(host.textContent).toContain('手操走位中');

    // 验证其余 3 套机制胶囊
    renderDom(
      <WorldBossHud
        hud={{
          ...baseHud,
          bossId: 'vermilion_phoenix',
          mechanic: 'fire_pillars_nirvana',
          pillarsAlive: 2,
          nirvanaCastRatio: 0.7,
        }}
        controlMode="auto"
        onToggleControlMode={onToggle}
      />,
    );
    expect(host.querySelector('[data-wb-capsule="pillars"]')?.textContent).toContain('2/3');
    expect(host.querySelector('[data-wb-capsule="pillars"]')?.textContent).toContain('70%');

    renderDom(
      <WorldBossHud
        hud={{
          ...baseHud,
          bossId: 'abyss_kun',
          mechanic: 'bullet_star_core',
          starCoreRatio: 1,
        }}
        controlMode="auto"
        onToggleControlMode={onToggle}
      />,
    );
    expect(host.querySelector('[data-wb-capsule="starcore"]')?.textContent).toContain('满能反炸');
  });
});

describe('WorldBossReport 结算卷轴测试', () => {
  it('展示碎管对比新高、首破箱与归山/再战回调', () => {
    const onRetry = vi.fn();
    const onReturnHome = vi.fn();
    const outcome: WorldBossBattleOutcome = {
      bossId: 'red_furnace_lord',
      mode: 'daily_raid',
      victory: true,
      barsBroken: 16,
      totalDamage: 18_000_000,
      hordeKills: 112,
      shieldBreaks: 3,
      pillarsBroken: 0,
      starCoreBlasts: 0,
      durationSec: 75,
      usedManual: true,
    };

    renderDom(
      <WorldBossReport
        asDialog={false}
        outcome={outcome}
        previousBestBars={12}
        crystalsEarned={8}
        milestonesUnlocked={[12]}
        remainingTickets={2}
        onRetry={onRetry}
        onReturnHome={onReturnHome}
      />,
    );

    expect(host.textContent).toContain('破新纪录');
    expect(host.textContent).toContain('刷新新高 +4 管');
    expect(host.textContent).toContain('+8');
    expect(host.textContent).toContain('炸盾 3 次');

    act(() => host.querySelector<HTMLButtonElement>('[data-wb-report-retry]')!.click());
    act(() => host.querySelector<HTMLButtonElement>('[data-wb-report-home]')!.click());
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onReturnHome).toHaveBeenCalledOnce();
  });
});

describe('WorldBossCanvasRenderer 水墨渲染器与 96 墨粒预算测试', () => {
  function createMockCtx(): CanvasRenderingContext2D {
    const gradient = { addColorStop: vi.fn() };
    const noop = vi.fn();
    return {
      save: noop,
      restore: noop,
      translate: noop,
      rotate: noop,
      scale: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      ellipse: noop,
      rect: noop,
      bezierCurveTo: noop,
      quadraticCurveTo: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      fillText: noop,
      setLineDash: noop,
      createRadialGradient: vi.fn(() => gradient),
      createLinearGradient: vi.fn(() => gradient),
    } as unknown as CanvasRenderingContext2D;
  }

  it('五尊巨兽全机制稳定绘制，墨粒严格不超过 96，reducedMotion 零粒子静态兜底', () => {
    const renderer = new WorldBossCanvasRenderer();
    const ctx = createMockCtx();

    for (const spec of WORLD_BOSS_SPECS) {
      const frame = createDemoWorldBossFrame(spec.id, 3.2, { pulseKind: 'shieldShatter' });
      const stats = renderer.render(ctx, 800, 480, frame);
      expect(stats.bossId).toBe(spec.id);
      expect(stats.activeParticles).toBeLessThanOrEqual(MAX_WORLD_BOSS_INK_PARTICLES);
    }

    // 连续高频爆发依然锁死 <= 96
    for (let i = 0; i < 6; i++) {
      renderer.spawnBurst(400, 240, 40, '#f0be52');
    }
    expect(renderer.particleCount).toBeLessThanOrEqual(MAX_WORLD_BOSS_INK_PARTICLES);

    // reducedMotion 静态降级自动清零动态粒子
    const reducedFrame = createDemoWorldBossFrame('abyss_kun', 5.0, {
      reducedMotion: true,
      pulseKind: 'starBlast',
    });
    const reducedStats = renderer.render(ctx, 800, 480, reducedFrame);
    expect(reducedStats.reducedMotion).toBe(true);
    expect(reducedStats.activeParticles).toBe(0);
  });
});
