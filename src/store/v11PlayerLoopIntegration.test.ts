import { collectIdleDividend } from '../engine/idleChestEngine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '../types/game';
import { activeDestinies, destinyBonuses } from '../data/destinies';
import { formatCapOverrideCopy } from '../data/v11StoryCopy';
import { buildCaveCell } from '../engine/caveBlueprint';
import { withPlacement } from '../engine/caveFootprint';
import {
  MAX_WORLD_BOSS_INK_PARTICLES,
  WorldBossCanvasRenderer,
} from '../engine/combat/worldBossRenderer';
import { readFutureHorizonStations } from '../engine/futureHorizonEngine';
import { grandLifeDefaults } from '../engine/grandMigration';
import { computeDerivedStats } from '../engine/modifierEngine';
import { advanceIdleProduction, calculateOfflineProgress } from '../engine/offlineEngine';
import { cultivationRate } from '../engine/progressionEngine';
import { getEffectiveCapsWithDao } from '../engine/realmCapEngine';
import { evaluateReincarnationGate } from '../engine/reincarnationArtifactEngine';
import { materialRates } from '../engine/resourceDisclosure';
import { createInitialState, parseSave, serializeSave } from '../engine/saveEngine';
import { advanceDaoDay } from '../engine/daoMasteryEngine';
import { canClaimStarterGuardian, canClaimFirstStarCallGift, claimFirstStarCallGiftPatch, performStarCall } from '../engine/starGuardians/engine';
import { makeWorldBossSetup } from '../engine/towerFusion';
import { mortalBarrier } from '../engine/towerInk/mortalBarrier';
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
    useWorldStore.setState({
      ...base,
      starterGuardianPicked: undefined,
      worldBoss: undefined,
      reincarnationArtifacts: undefined,
      daoMastery: undefined,
      dailyRoutine: undefined,
      saveEpoch: 1,
      saveStatus: 'ready',
    });
  });

  it('开局 10 分钟过 1-10 赠令实抽首位护道人且 V21 存档幂等', () => {
    expect(canClaimStarterGuardian(useWorldStore.getState())).toBe(false);

    useWorldStore.setState({ bestTowerWave: 10 });
    expect(canClaimStarterGuardian(useWorldStore.getState())).toBe(false);
    expect(canClaimFirstStarCallGift(useWorldStore.getState())).toBe(true);

    const beforeTokens = useWorldStore.getState().immortalSeekTokens;
    useWorldStore.setState(claimFirstStarCallGiftPatch(useWorldStore.getState())!);

    const after = useWorldStore.getState();
    expect(after.starterGuardianPicked).toBe(true);
    expect(after.starGuardians?.owned).toEqual({});
    expect(after.starGuardians?.activeSquad).toEqual([]);
    expect(after.immortalSeekTokens).toBe(beforeTokens + 10);
    expect(claimFirstStarCallGiftPatch(after)).toBeNull();

    // 幂等防重领 + V21 存档往返保留
    expect(useWorldStore.getState().claimStarterGuardian('long_gong')).toBe(false);
    const restored = parseSave(serializeSave(after))!;
    expect(restored.starterGuardianPicked).toBe(true);
    expect(restored.starGuardians?.starterGiftClaimed).toBe(true);
    const calls = useWorldStore.getState().performStarCall('standard', 10);
    const first = calls.find(call => call.kind === 'guardian');
    expect(first).toBeDefined();
    expect(useWorldStore.getState().starGuardians?.activeSquad[0]).toBe(first!.guardianId);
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
    expect(formatted.formula).toBe('金丹大道 Lv.100 + 剑道宗师破限 +28 = Lv.128');
    expect(formatted.formula.indexOf('金丹大道')).toBe(formatted.formula.lastIndexOf('金丹大道'));

    const stations = readFutureHorizonStations(state, 3);
    expect(stations.length).toBeGreaterThan(0);
    expect(stations.length).toBeLessThanOrEqual(3);
  });

  it('春秋轮回镜真机实装：挂机灵石与修为倍率生效，旧域速通触发缩地连跳且补齐剑道与心道经验', () => {
    const plain = { ...createInitialState(1_700_000_000_000), ...grandLifeDefaults(), realmIndex: 2, bestTowerWave: 50 };
    const withMirror = {
      ...plain,
      reincarnationArtifacts: { owned: { spring_autumn_mirror: 1 as const }, pendingChoices: [] },
    };

    const ratePlain = materialRates(plain, 50, 0, false);
    const rateMirror = materialRates(withMirror, 50, 0, false);
    expect(rateMirror.stones).toBeCloseTo(ratePlain.stones * 2.0, 5);

    const qiPlain = cultivationRate(plain, computeDerivedStats(plain).qiPerSec);
    const qiMirror = cultivationRate(withMirror, computeDerivedStats(withMirror).qiPerSec);
    expect(qiMirror).toBeCloseTo(qiPlain * 2.0, 5);

    // 旧域缩地成寸连跳（1-1 清关 2 秒 → 连跳 2~6，下关直指 1-7，且同时加剑道与心道经验）
    useWorldStore.setState({
      ...withMirror,
      realmIndex: 4,
      bestTowerWave: 10,
      towerPeakWave: 200,
      saveEpoch: 1,
      saveStatus: 'ready',
    });
    useWorldStore.setState(claimFirstStarCallGiftPatch(useWorldStore.getState())!);
    useWorldStore.setState(performStarCall(useWorldStore.getState(), 'standard', 10, () => .99)!.nextState);
    expect(useWorldStore.getState().starGuardians?.activeSquad).toHaveLength(1);
    useWorldStore.setState({ bestTowerWave: 0 });
    const started = useWorldStore.getState().beginGrandChain({ form: 'sword', stance: 'A', auto: true }, 1);
    expect(started).toBeTruthy();

    const beforeSwordExp = useWorldStore.getState().daoMastery?.exp.gear_soul ?? 0;
    const beforeHeartExp = useWorldStore.getState().daoMastery?.exp.talent_sovereign ?? 0;
    const out = useWorldStore.getState().commitGrandChainStage(1, true, {
      plan: { form: 'sword', stance: 'A', auto: true },
      clearSec: 2.0,
    });
    expect(out).toBeTruthy();
    expect(out!.skippedStages).toEqual([2, 3, 4, 5, 6]);
    expect(out!.highestStage).toBe(6);
    expect(out!.nextSetup?.floor).toBe(7);
    expect(useWorldStore.getState().bestTowerWave).toBe(6);
    expect(useWorldStore.getState().daoMastery?.study?.practiceSeconds).toBe(45 * 6);
    useWorldStore.setState(advanceDaoDay(useWorldStore.getState(), 86400));
    expect((useWorldStore.getState().daoMastery?.exp.gear_soul ?? 0) - beforeSwordExp).toBe(48 * 6);
    expect((useWorldStore.getState().daoMastery?.exp.talent_sovereign ?? 0) - beforeHeartExp).toBe(56 * 6);
  });

  it('噬魔血葫芦真机连闯：战败劫池折损从 50% 降至 15%', () => {
    const baseState = {
      ...createInitialState(1_700_000_000_000),
      ...grandLifeDefaults(),
      realmIndex: 4,
      bestTowerWave: 60,
      heartDemonGauge: 50,
      heartDemonPool: {
        lockedStones: 0,
        unlockedStones: 1000,
        rollingCashMinUsed: 0,
        effectiveMinutes: 10,
        lastGoblinCashMin: -360,
        lastAvatarCashMin: -720,
        qualifiedFrontierClears: 2,
        lastEmbryoMin: -30,
        lastMaterialPackMin: -10,
        pendingBoxes: [],
      },
      reincarnationArtifacts: { owned: { demon_blood_gourd: 1 as const }, pendingChoices: [] },
      saveEpoch: 1,
      saveStatus: 'ready' as const,
    };
    useWorldStore.setState(baseState);
    const res = useWorldStore.getState().finishGrandChain('defeat');
    expect(res).toBeTruthy();
    expect(res!.poolPayout).toBe(850);
  });

  it('练功大阵在线/离线按 8 秒整数槽持续累积阵道自然经验，掌天青瓶加速灵草生长并触发 5★ 每日催熟', () => {
    const seed = createInitialState(1_700_000_000_000);
    let base: GameState = {
      ...seed,
      ...grandLifeDefaults(),
      realmIndex: 2,
      unlockedSystems: [...new Set([...seed.unlockedSystems, 'cave' as const])],
      bestTowerWave: 60,
      reincarnationArtifacts: { owned: { heaven_palm_bottle: 5 }, pendingChoices: [] },
    };
    // 相生阵：水泉旁摆灵田并种青灵草
    let grid = withPlacement(base.caveGrid, buildCaveCell(1, 1, 'spirit_spring', 1_700_000_000_000))!;
    grid = withPlacement(grid, {
      ...buildCaveCell(1, 2, 'herb_plot', 1_700_000_000_000),
      farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: 1_700_000_000_000 },
    })!;
    base = { ...base, caveGrid: grid };

    // 连续 32 次 0.5 秒在线 tick（总计 16 秒），不因短帧小数取整丢经验
    let cur: GameState = base;
    for (let i = 0; i < 32; i++) {
      cur = { ...cur, ...advanceIdleProduction(cur, 0.5) };
    }
    expect(cur.daoMastery?.study?.caveSeconds).toBe(16);
    expect(cur.daoMastery?.exp.cave_world ?? 0).toBe(0);
    expect(advanceIdleProduction(cur, 224).daoMastery?.exp.cave_world).toBe(1);

    // 离线 1 小时同样累积阵道经验 + 掌天青瓶加速灵草收成显著高于无瓶对照组
    // V22 无轮收许可时只生长。比较青瓶产量的两组须持有相同的普通田轮收许可。
    const unapproved = calculateOfflineProgress(base, 3600);
    expect(unapproved.summary.herbsHarvested.green_spirit_grass ?? 0).toBe(0);
    expect(unapproved.nextState.caveGrid?.[1][2].farm?.progressSec).toBeGreaterThan(0);
    const gather: GameState = { ...base, caveCare: { autoGather: true, decor: [], gentleSealUsed: false } };
    const offlineBottle = calculateOfflineProgress(gather, 3600);
    const plainCave = { ...gather, reincarnationArtifacts: { owned: {}, pendingChoices: [] } };
    const offlinePlain = calculateOfflineProgress(plainCave, 3600);
    expect(offlineBottle.nextState.daoMastery?.exp.cave_world).toBe(15);
    expect(offlinePlain.nextState.daoMastery?.exp.cave_world).toBe(15);
    expect(offlineBottle.summary.herbsHarvested.green_spirit_grass ?? 0).toBeGreaterThan(
      (offlinePlain.summary.herbsHarvested.green_spirit_grass ?? 0) * 2,
    );

    // 5★ 掌天青瓶：每日首次收菜自动催熟灵田并直赠变异仙草，当日二次收菜不重复发放
    useWorldStore.setState({
      ...base,
      idleChestBank: { nextUnitSeq: 1, carrySec: 0, carryBaseStones: 0, sealedUnits: [], looseStones: 500, pendingEssence: 0 },
      saveEpoch: 1,
      saveStatus: 'ready',
    });
    const now = Date.now();
    const first = collectIdleDividend(useWorldStore.getState(), now);
    expect(first).toBeTruthy();
    useWorldStore.setState(first!);
    const afterFirst = useWorldStore.getState();
    const mutatedCount1 = afterFirst.herbs.jade_dew_orchid ?? 0;
    expect(mutatedCount1).toBe(1);
    expect(afterFirst.caveGrid[1][2].farm?.progressSec).toBeGreaterThan(0);

    // 同日第二次收菜不再重复催熟发草
    useWorldStore.setState({
      idleChestBank: { nextUnitSeq: 2, carrySec: 0, carryBaseStones: 0, sealedUnits: [], looseStones: 300, pendingEssence: 0 },
    });
    const second = collectIdleDividend(useWorldStore.getState(), now);
    expect(second).toBeTruthy();
    useWorldStore.setState(second!);
    expect(useWorldStore.getState().herbs.jade_dew_orchid ?? 0).toBe(mutatedCount1);
  });

  it('轮回长生录并行保留上一世先天命格（零 V21 存档扩字段）+ 凡胎界壁战前提示正确切换', () => {
    const seedState = createInitialState(1_700_000_000_000);
    const base: GameState = {
      ...seedState,
      ...grandLifeDefaults(),
      realmIndex: 4,
      reincarnationCount: 1,
      activeDestinyId: 'destiny_sword_fetus',
      reincarnationChronicle: [
        {
          lifeNumber: 1,
          ending: 'rebirth',
          doctrine: seedState.lifeDoctrine,
          destinyId: 'destiny_pill_master',
          peakRealmIndex: 4,
          peakTowerWave: 200,
          natalWeaponId: null,
          natalForgeTier: 0,
          awakenedSingularities: [],
          clearedKarmaCount: 0,
          timestamp: 1_700_000_000_000,
        },
      ],
      reincarnationArtifacts: { owned: { eternal_chronicle: 1 }, pendingChoices: [] },
    };

    const list = activeDestinies(base);
    expect(list.map((d) => d.id)).toEqual(['destiny_sword_fetus', 'destiny_pill_master']);
    expect(destinyBonuses(base)?.bonusPills).toBe(1);
    expect(destinyBonuses(base)?.furnaceSpeed).toBe(1.5);

    // 剑胎与丹道宗师修饰同时生效，且 V21 存档往返完全无损
    const withoutChronicle = { ...base, reincarnationArtifacts: { owned: {}, pendingChoices: [] } };
    expect(computeDerivedStats(base).spiritMax).toBeGreaterThan(computeDerivedStats(withoutChronicle).spiritMax);
    expect(parseSave(serializeSave(base))).toBeTruthy();

    // 第 1 世 201 关凡胎界壁生效并返回战前提示；斩杀赤炉冥渊主后解除
    const life1 = { ...createInitialState(1_700_000_000_000), ...grandLifeDefaults(), reincarnationCount: 0 };
    const sealed = mortalBarrier(life1, 201);
    expect(sealed.active).toBe(true);
    expect(sealed.hint).toContain('凡胎界壁');
    const broken = mortalBarrier({
      ...life1,
      worldBoss: {
        tickets: 2,
        lastTicketAt: 1_700_000_000_000,
        crystals: 0,
        lifeRebirthSeals: 0,
        records: { red_furnace_lord: { bestBarsBroken: 10, claimedBarMilestones: [1, 3, 5, 8], everSlain: true, lifeSlain: true, totalRaids: 1 } },
      },
    }, 201);
    expect(broken.active).toBe(false);
    expect(broken.hint).toBeNull();
  });
});
