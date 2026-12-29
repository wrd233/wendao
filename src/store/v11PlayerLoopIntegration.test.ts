import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCapOverrideCopy } from '../data/v11StoryCopy';
import {
  MAX_WORLD_BOSS_INK_PARTICLES,
  WorldBossCanvasRenderer,
} from '../engine/combat/worldBossRenderer';
import { readFutureHorizonStations } from '../engine/futureHorizonEngine';
import { grandLifeDefaults } from '../engine/grandMigration';
import { getEffectiveCapsWithDao } from '../engine/realmCapEngine';
import { evaluateReincarnationGate } from '../engine/reincarnationArtifactEngine';
import { createInitialState, parseSave, serializeSave } from '../engine/saveEngine';
import { canClaimStarterGuardian } from '../engine/starGuardians/engine';
import { makeWorldBossSetup } from '../engine/towerFusion';
import {
  createWorldBossArena,
  readWorldBossRenderSnapshot,
  stepWorldBossArena,
} from '../engine/towerInk/worldBossArena';
import { readDailyRoutineSummary, readWorldBossState } from '../engine/worldBossMetaEngine';
import { useWorldStore } from './worldStore';

function mockCanvasCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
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
    createRadialGradient: vi.fn(() => grad),
    createLinearGradient: vi.fn(() => grad),
  } as unknown as CanvasRenderingContext2D;
}

describe('V11 三路合拢全链路集成测试（Codex A + Codex B + Antigravity）', () => {
  beforeEach(() => {
    const base = { ...createInitialState(1_700_000_000_000), ...grandLifeDefaults() };
    useWorldStore.setState({ ...base, saveEpoch: 1, saveStatus: 'ready' });
  });

  it('开局 10 分钟首发护道人 3 选 1：过 1-10 解锁、领走武庸 +10 请星令且 V21 存档幂等', () => {
    expect(canClaimStarterGuardian(useWorldStore.getState())).toBe(false);

    useWorldStore.setState({ bestTowerWave: 10 });
    expect(canClaimStarterGuardian(useWorldStore.getState())).toBe(true);

    const beforeTokens = useWorldStore.getState().immortalSeekTokens;
    expect(useWorldStore.getState().claimStarterGuardian('wu_yong')).toBe(true);

    const after = useWorldStore.getState();
    expect(after.starterGuardianPicked).toBe(true);
    expect(after.starGuardians?.owned.wu_yong).toBeTruthy();
    expect(after.starGuardians?.activeSquad).toContain('wu_yong');
    expect(after.immortalSeekTokens).toBe(beforeTokens + 10);
    expect(after.unlockedSystems).toContain('talents');

    // 幂等防重领 + V21 存档往返保留
    expect(useWorldStore.getState().claimStarterGuardian('long_gong')).toBe(false);
    const restored = parseSave(serializeSave(after))!;
    expect(restored.starterGuardianPicked).toBe(true);
    expect(restored.starGuardians?.owned.wu_yong).toBeTruthy();
  });

  it('世界 BOSS 实机战斗引擎 → Canvas 渲染器 → 局外结算/扫荡/魂晶商店 → 四印轮回 → 太古神器 3 选 1 与升星', () => {
    useWorldStore.setState({
      realmIndex: 4, // 金丹大道
      bestTowerWave: 200, // 4-50
      towerPeakWave: 200,
      worldBoss: {
        tickets: 4,
        lastTicketAt: Date.now(),
        crystals: 20,
        lifeRebirthSeals: 0,
        records: {},
      },
    });

    // 1) Codex B 实时战斗引擎 + Antigravity WorldBossCanvasRenderer 联调
    const setup = makeWorldBossSetup(useWorldStore.getState(), 'red_furnace_lord', 'daily_raid');
    const arena = createWorldBossArena(setup, 42);
    for (let i = 0; i < 180; i++) stepWorldBossArena(arena);
    const snap = readWorldBossRenderSnapshot(arena);

    const renderer = new WorldBossCanvasRenderer();
    const stats = renderer.render(mockCanvasCtx(), 800, 480, {
      worldWidth: snap.worldWidth,
      worldHeight: snap.worldHeight,
      camera: { x: snap.player.x, y: snap.player.y, zoom: 0.56 },
      nowSec: snap.nowSec,
      mode: snap.mode,
      mechanic: snap.mechanic,
      boss: snap.boss,
      player: snap.player,
      mobs: snap.mobs,
      guardians: snap.guardians,
      tethers: snap.tethers,
      pillars: snap.pillars,
      curseFlames: snap.curseFlames,
      orbs: snap.orbs,
      starCore: snap.starCore ?? null,
      dangerZones: snap.dangerZones,
      enemyBullets: snap.enemyBullets,
      pulses: snap.pulses,
    });
    expect(stats.bossId).toBe('red_furnace_lord');
    expect(stats.activeParticles).toBeLessThanOrEqual(MAX_WORLD_BOSS_INK_PARTICLES);

    // 2) 日常 75s 结算 + 90% 一键扫荡 + 120s 真身斩杀
    const raidReceipt = useWorldStore.getState().settleWorldBossBattle({
      bossId: 'red_furnace_lord',
      mode: 'daily_raid',
      victory: true,
      barsBroken: 12,
      totalDamage: 12_000_000,
      hordeKills: 95,
      shieldBreaks: 2,
      pillarsBroken: 0,
      starCoreBlasts: 0,
      durationSec: 75,
      usedManual: true,
    });
    expect(raidReceipt).toBeTruthy();
    expect(raidReceipt!.crystalsEarned).toBeGreaterThan(0);
    expect(raidReceipt!.milestonesUnlocked).toEqual([1, 3, 5, 8, 12]);

    const sweepReceipt = useWorldStore.getState().sweepWorldBoss('red_furnace_lord');
    expect(sweepReceipt).toBeTruthy();
    expect(sweepReceipt!.barsBroken).toBe(10); // floor(12 * 0.9)

    // 每日四拍第二拍在打满 2 次讨伐后自动完成
    const routine = readDailyRoutineSummary(useWorldStore.getState());
    expect(routine.beats.find((b) => b.id === 'world_boss_raid')?.done).toBe(true);

    const killReceipt = useWorldStore.getState().settleWorldBossBattle({
      bossId: 'red_furnace_lord',
      mode: 'true_kill',
      victory: true,
      barsBroken: 0,
      totalDamage: 25_000_000,
      hordeKills: 120,
      shieldBreaks: 3,
      pillarsBroken: 0,
      starCoreBlasts: 0,
      durationSec: 88,
      usedManual: true,
    });
    expect(killReceipt?.firstKillSealLit).toBe(true);

    // 3) 用镇世魂晶兑换 3 枚轮回信物点亮「天命印」
    expect(useWorldStore.getState().buyWorldBossShopItem('rebirth_seal')).toBe(true);
    expect(useWorldStore.getState().buyWorldBossShopItem('rebirth_seal')).toBe(true);
    expect(useWorldStore.getState().buyWorldBossShopItem('rebirth_seal')).toBe(true);

    const gate = evaluateReincarnationGate(useWorldStore.getState());
    expect(gate.metCount).toBe(4);
    expect(gate.ready).toBe(true);

    // 4) 推开第一世轮回天门 → 必出启世三神器 3 选 1 → 自选春秋轮回镜 → 魂晶升至 2★
    expect(useWorldStore.getState().performReincarnation()).toBe(true);
    const postRebirth = useWorldStore.getState();
    expect(postRebirth.reincarnationCount).toBe(1);
    expect(postRebirth.reincarnationArtifacts?.pendingChoices).toEqual([
      'ten_thousand_swords_box',
      'spring_autumn_mirror',
      'star_myriad_seal',
    ]);
    expect(postRebirth.worldBoss?.records.red_furnace_lord?.lifeSlain).toBe(false);
    expect(postRebirth.worldBoss?.lifeRebirthSeals).toBe(0);

    expect(useWorldStore.getState().pickReincarnationArtifact('spring_autumn_mirror')).toBe(true);
    expect(useWorldStore.getState().reincarnationArtifacts?.owned.spring_autumn_mirror).toBe(1);
    expect(useWorldStore.getState().reincarnationArtifacts?.pendingChoices).toEqual([]);

    // 补足魂晶并升至 2★（1★->2★ 需 12 晶）
    const curWb = readWorldBossState(useWorldStore.getState());
    useWorldStore.setState({ worldBoss: { ...curWb, crystals: 20 } });
    expect(useWorldStore.getState().upgradeReincarnationArtifact('spring_autumn_mirror')).toBe(true);
    expect(useWorldStore.getState().reincarnationArtifacts?.owned.spring_autumn_mirror).toBe(2);
    expect(useWorldStore.getState().worldBoss?.crystals).toBe(8);
  });

  it('realmCapEngine 大道破限文案与 formatCapOverrideCopy 无重复拼接，前瞻三站正确读取', () => {
    useWorldStore.setState({
      realmIndex: 4,
      bestTowerWave: 120,
      daoMastery: { exp: { gear_soul: 13_500 }, naturalTier: { gear_soul: 5 } },
    });
    const state = useWorldStore.getState();
    const caps = getEffectiveCapsWithDao(state);
    const formatted = formatCapOverrideCopy(caps.lines.weapon, caps.realm.realmName);

    // 不出现重复的「金丹大道 金丹大道」或重复破限词
    expect(formatted.formula).toBe('金丹大道 Lv.100 + 剑道大宗师破限 +42 = Lv.142');
    expect(formatted.formula.indexOf('金丹大道')).toBe(formatted.formula.lastIndexOf('金丹大道'));

    const stations = readFutureHorizonStations(state, 3);
    expect(stations.length).toBeGreaterThan(0);
    expect(stations.length).toBeLessThanOrEqual(3);
  });
});
