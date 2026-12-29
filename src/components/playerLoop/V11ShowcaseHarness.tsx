import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARTIFACT_UPGRADE_CRYSTAL_COST,
  FUTURE_HORIZON_SYSTEMS,
  MAX_ARTIFACT_STARS,
  REINCARNATION_GATE_SPECS,
  WORLD_BOSS_MAP,
  WORLD_BOSS_SPECS,
  WORLD_BOSS_SWEEP_RATIO,
  type DailyRoutineSummary,
  type EffectiveCapsSnapshot,
  type FutureHorizonStation,
  type ReincarnationArtifactId,
  type ReincarnationArtifactState,
  type ReincarnationGateStatus,
  type StarterGuardianChoiceId,
  type WorldBossBattleOutcome,
  type WorldBossId,
  type WorldBossLiveHud,
  type WorldBossState,
} from '../../data/playerLoopContract';
import { WORLD_BOSS_SHOP_CATALOG } from '../../data/v11StoryCopy';
import {
  createDemoWorldBossFrame,
  WorldBossCanvasRenderer,
} from '../../engine/combat/worldBossRenderer';
import { ArtifactHallModal } from '../artifacts/ArtifactHallModal';
import { RebirthGateCard } from '../artifacts/RebirthGateCard';
import { WorldBossHall } from '../worldBoss/WorldBossHall';
import { WorldBossHud } from '../worldBoss/WorldBossHud';
import { WorldBossReport } from '../worldBoss/WorldBossReport';
import { CapOverrideBadge, CapOverrideStrip } from './CapOverrideBadge';
import { DailyRoutineBar } from './DailyRoutineBar';
import { FutureHorizonSheet } from './FutureHorizonSheet';
import { StarterGuardianModal } from './StarterGuardianModal';
import './playerLoop.css';

export interface V11ShowcaseFixtures {
  worldBoss: WorldBossState;
  liveHud: WorldBossLiveHud;
  outcome: WorldBossBattleOutcome;
  artifactStateCeremony: ReincarnationArtifactState;
  artifactStateCodex: ReincarnationArtifactState;
  gateProgress: ReincarnationGateStatus;
  gateReady: ReincarnationGateStatus;
  dailyRoutine: DailyRoutineSummary;
  horizonStations: readonly FutureHorizonStation[];
  capsUnlifted: EffectiveCapsSnapshot;
  capsLifted: EffectiveCapsSnapshot;
}

/** 构造一套脱离 worldStore、与 playerLoopContract 100% 对齐的真实预览与单测样例 */
export function createV11ShowcaseFixtures(): V11ShowcaseFixtures {
  const worldBoss: WorldBossState = {
    tickets: 4,
    lastTicketAt: Date.now() - 3 * 3600 * 1000,
    crystals: 26,
    lifeRebirthSeals: 2,
    records: {
      red_furnace_lord: {
        bestBarsBroken: 14,
        claimedBarMilestones: [1, 3, 5, 8, 12],
        everSlain: true,
        lifeSlain: false,
        totalRaids: 7,
      },
      nether_bone_emperor: {
        bestBarsBroken: 9,
        claimedBarMilestones: [1, 3, 5, 8],
        everSlain: false,
        lifeSlain: false,
        totalRaids: 3,
      },
    },
    shopPurchases: {
      rebirth_seal: 2,
      star_tokens_pack: 1,
    },
  };

  const liveHud: WorldBossLiveHud = {
    bossId: 'red_furnace_lord',
    mode: 'daily_raid',
    mechanic: 'horde_shield_shatter',
    timeRemainingSec: 46.8,
    timeLimitSec: 75,
    barsBroken: 12,
    maxBars: 30,
    currentBarRatio: 0.62,
    bossHpRatio: 0.62,
    phase: 2,
    shieldActive: true,
    shieldRatio: 0.44,
    vulnerableSec: 0,
    frenzyStacks: 0,
    frenzyMax: 20,
    pillarsAlive: 0,
    nirvanaCastRatio: 0,
    starCoreRatio: 0,
    hordeKills: 86,
    totalDamage: 18_420_000,
    bannerText: '冥渊厚壳展开 · 速割小妖引煞火炸盾！',
  };

  const outcome: WorldBossBattleOutcome = {
    bossId: 'red_furnace_lord',
    mode: 'daily_raid',
    victory: true,
    barsBroken: 17,
    totalDamage: 31_650_000,
    hordeKills: 142,
    shieldBreaks: 3,
    pillarsBroken: 0,
    starCoreBlasts: 0,
    durationSec: 75,
    usedManual: true,
  };

  const artifactStateCeremony: ReincarnationArtifactState = {
    owned: {},
    pendingChoices: ['ten_thousand_swords_box', 'spring_autumn_mirror', 'star_myriad_seal'],
  };

  const artifactStateCodex: ReincarnationArtifactState = {
    owned: {
      ten_thousand_swords_box: 2,
      spring_autumn_mirror: 1,
      star_myriad_seal: 3,
    },
    pendingChoices: [],
  };

  const spec1 = REINCARNATION_GATE_SPECS[0];
  const gateProgress: ReincarnationGateStatus = {
    spec: spec1,
    metCount: 2,
    ready: false,
    hasPendingArtifactChoice: false,
    seals: [
      { id: 'realm', label: '破境印', currentText: '金丹大道', targetText: '金丹大道', met: true, jumpSystem: 'meridian' },
      { id: 'tower', label: '登塔印', currentText: '第 200 关', targetText: '第 200 关', met: true, jumpSystem: 'combat' },
      { id: 'world_boss', label: '镇世印', currentText: '未斩真身', targetText: '斩杀赤炉冥渊主', met: false, jumpSystem: 'world_boss' },
      { id: 'rebirth_seals', label: '天命印', currentText: '2 枚信物', targetText: '3 枚轮回信物', met: false, jumpSystem: 'world_boss' },
    ],
  };

  const gateReady: ReincarnationGateStatus = {
    spec: spec1,
    metCount: 4,
    ready: true,
    hasPendingArtifactChoice: false,
    seals: [
      { id: 'realm', label: '破境印', currentText: '金丹大道', targetText: '金丹大道', met: true, jumpSystem: 'meridian' },
      { id: 'tower', label: '登塔印', currentText: '第 200 关', targetText: '第 200 关', met: true, jumpSystem: 'combat' },
      { id: 'world_boss', label: '镇世印', currentText: '本世已斩', targetText: '斩杀赤炉冥渊主', met: true, jumpSystem: 'world_boss' },
      { id: 'rebirth_seals', label: '天命印', currentText: '3 枚信物', targetText: '3 枚轮回信物', met: true, jumpSystem: 'world_boss' },
    ],
  };

  const dailyRoutine: DailyRoutineSummary = {
    dayKey: '2026-12-29',
    doneCount: 1,
    unlockedCount: 4,
    worldBossTickets: 4,
    worldBossTicketCap: 6,
    beats: [
      { id: 'coffer_harvest', title: '收菜开奖', subtitle: '聚宝匣金光 + 洞府灵草练功阵一键入袋', estMinutes: 2, done: true, unlocked: true, jumpSystem: 'hub' },
      { id: 'world_boss_raid', title: '世界 BOSS 讨伐', subtitle: '打完 75s 割草讨伐或 90% 扫荡领镇世魂晶', estMinutes: 4, done: false, unlocked: true, jumpSystem: 'world_boss' },
      { id: 'core_upgrade_push', title: '三核砸资源推塔', subtitle: '资源砸境界/护道人/武器，进塔无缝连闯', estMinutes: 5, done: false, unlocked: true, jumpSystem: 'combat' },
      { id: 'star_dao_craft', title: '抽卡丹阵看前路', subtitle: '十连请星、压炉上品丹、核对下阶段囤货', estMinutes: 4, done: false, unlocked: true, jumpSystem: 'talents' },
    ],
  };

  const horizonStations: readonly FutureHorizonStation[] = [
    {
      ...FUTURE_HORIZON_SYSTEMS[2],
      hoardResourceLabel: '镇世魂晶预存',
      hoardCurrent: 16,
      hoardRecommended: 24,
    },
    {
      ...FUTURE_HORIZON_SYSTEMS[3],
      hoardResourceLabel: '青灵草 / 赤阳草',
      hoardCurrent: 18,
      hoardRecommended: 20,
    },
    {
      ...FUTURE_HORIZON_SYSTEMS[4],
      hoardResourceLabel: '轮回信物进度',
      hoardCurrent: 2,
      hoardRecommended: 3,
    },
  ];

  const goldenRealm = {
    realmIndex: 4,
    realmName: '金丹大道',
    weaponLevelCap: 100,
    weaponStarCap: 5,
    guardianRankCap: 5,
    guardianSlots: 3,
    guardianGuCap: 20,
    guardianApertureCap: 0,
    guardianEngraveCap: 0,
    formationPracticeCap: 3.8,
    caveGridCap: 5 as const,
    pillTierCap: 3,
    battlePillSlotsCap: 2,
  };

  const capsUnlifted: EffectiveCapsSnapshot = {
    realm: goldenRealm,
    weaponLevelCap: 100,
    weaponSealDecayRelief: 0,
    guardianRankCap: 5,
    guardianSlots: 3,
    guardianGuCap: 20,
    guardianApertureCap: 0,
    guardianEngraveCap: 0,
    guardianPowerCapBonus: 0,
    formationPracticeCap: 3.8,
    caveGridCap: 5,
    pillTierCap: 3,
    alchemyDoseCapMult: 1,
    meridianCapBonus: 0,
    sectSlotLift: 0,
    marketRealmLift: 0,
    lines: {
      weapon: { dimension: 'weapon', dao: 'gear_soul', daoTier: 0, baseLabel: 'Lv.100', overrideLabel: null, effectiveLabel: 'Lv.100', baseValue: 100, effectiveValue: 100, lifted: false },
      guardian: { dimension: 'guardian', dao: 'talent_sovereign', daoTier: 1, baseLabel: '七转巅峰', overrideLabel: null, effectiveLabel: '七转巅峰', baseValue: 5, effectiveValue: 5, lifted: false },
      formation: { dimension: 'formation', dao: 'cave_world', daoTier: 0, baseLabel: '×3.8', overrideLabel: null, effectiveLabel: '×3.8', baseValue: 3.8, effectiveValue: 3.8, lifted: false },
      alchemy: { dimension: 'alchemy', dao: 'alchemy_sage', daoTier: 2, baseLabel: '三品金丹药', overrideLabel: null, effectiveLabel: '三品金丹药', baseValue: 3, effectiveValue: 3, lifted: false },
      meridian: { dimension: 'meridian', dao: 'meridian_innate', daoTier: 0, baseLabel: '基础承载', overrideLabel: null, effectiveLabel: '基础承载', baseValue: 1, effectiveValue: 1, lifted: false },
      sect: { dimension: 'sect', dao: 'sect_court', daoTier: 0, baseLabel: '常规席位', overrideLabel: null, effectiveLabel: '常规席位', baseValue: 0, effectiveValue: 0, lifted: false },
      market: { dimension: 'market', dao: 'market_tycoon', daoTier: 0, baseLabel: '同境货架', overrideLabel: null, effectiveLabel: '同境货架', baseValue: 0, effectiveValue: 0, lifted: false },
    },
  };

  const capsLifted: EffectiveCapsSnapshot = {
    realm: goldenRealm,
    weaponLevelCap: 142,
    weaponSealDecayRelief: 0.68,
    guardianRankCap: 8,
    guardianSlots: 4,
    guardianGuCap: 30,
    guardianApertureCap: 9,
    guardianEngraveCap: 30,
    guardianPowerCapBonus: 0.62,
    formationPracticeCap: 8.17,
    caveGridCap: 6,
    pillTierCap: 5,
    alchemyDoseCapMult: 2.2,
    meridianCapBonus: 0.88,
    sectSlotLift: 1,
    marketRealmLift: 1,
    lines: {
      weapon: { dimension: 'weapon', dao: 'gear_soul', daoTier: 5, baseLabel: 'Lv.100', overrideLabel: '+42', effectiveLabel: 'Lv.142', baseValue: 100, effectiveValue: 142, lifted: true },
      guardian: { dimension: 'guardian', dao: 'talent_sovereign', daoTier: 7, baseLabel: '七转巅峰', overrideLabel: '+4 阶', effectiveLabel: '九转尊位全开', baseValue: 5, effectiveValue: 11, lifted: true },
      formation: { dimension: 'formation', dao: 'cave_world', daoTier: 5, baseLabel: '×3.8', overrideLabel: '+115%', effectiveLabel: '×8.2（6×6阵盘）', baseValue: 3.8, effectiveValue: 8.17, lifted: true },
      alchemy: { dimension: 'alchemy', dao: 'alchemy_sage', daoTier: 5, baseLabel: '三品金丹药', overrideLabel: '+2 大境', effectiveLabel: '五品化神丹', baseValue: 3, effectiveValue: 5, lifted: true },
      meridian: { dimension: 'meridian', dao: 'meridian_innate', daoTier: 5, baseLabel: '基础承载', overrideLabel: '+88%', effectiveLabel: '×1.88 肉身神识', baseValue: 1, effectiveValue: 1.88, lifted: true },
      sect: { dimension: 'sect', dao: 'sect_court', daoTier: 4, baseLabel: '常规席位', overrideLabel: '+1 席', effectiveLabel: '提前亲传助战', baseValue: 0, effectiveValue: 1, lifted: true },
      market: { dimension: 'market', dao: 'market_tycoon', daoTier: 4, baseLabel: '同境货架', overrideLabel: '+1 境', effectiveLabel: '元婴极品客卿', baseValue: 0, effectiveValue: 1, lifted: true },
    },
  };

  return {
    worldBoss,
    liveHud,
    outcome,
    artifactStateCeremony,
    artifactStateCodex,
    gateProgress,
    gateReady,
    dailyRoutine,
    horizonStations,
    capsUnlifted,
    capsLifted,
  };
}

type ShowcaseTab = 'world_boss' | 'artifacts' | 'player_loop';

/**
 * 独立开发演播台：零 worldStore 依赖，支持桌面 1280×800 与手机 390×844 切换，
 * 用于在 Round 1 实机预览、验收与交互测试全部 V11 界面与 5 尊巨兽 Canvas 渲染器。
 */
export function V11ShowcaseHarness() {
  const initial = useMemo(() => createV11ShowcaseFixtures(), []);
  const [tab, setTab] = useState<ShowcaseTab>('world_boss');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [eventLog, setEventLog] = useState('就绪：点击任意控件或触发 Canvas 特效验证完整 V11 交互。');

  // 世界 BOSS 状态
  const [worldBoss, setWorldBoss] = useState<WorldBossState>(initial.worldBoss);
  const [previewBossId, setPreviewBossId] = useState<WorldBossId>('red_furnace_lord');
  const [controlMode, setControlMode] = useState<'auto' | 'manual'>('auto');
  const [pulseKind, setPulseKind] = useState<'none' | 'shieldShatter' | 'barBreak' | 'starBlast' | 'trueKill'>('none');
  const [hudBars, setHudBars] = useState(12);
  const [reportOpen, setReportOpen] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<WorldBossBattleOutcome>(initial.outcome);
  const [lastSweep, setLastSweep] = useState(false);

  // 太古神器 & 轮回天门状态
  const [artifactState, setArtifactState] = useState<ReincarnationArtifactState>(initial.artifactStateCeremony);
  const [gateReadyMode, setGateReadyMode] = useState(false);

  // 每日四拍 & 首发护道人
  const [routine, setRoutine] = useState<DailyRoutineSummary>(initial.dailyRoutine);
  const [pickedStarter, setPickedStarter] = useState<StarterGuardianChoiceId | null>(null);

  // 实时 Canvas 渲染预览
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldBossCanvasRenderer | null>(null);

  useEffect(() => {
    if (tab !== 'world_boss') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!rendererRef.current) rendererRef.current = new WorldBossCanvasRenderer();

    let raf = 0;
    const start = performance.now();
    const drawFrame = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const frame = createDemoWorldBossFrame(previewBossId, elapsedSec, {
        mode: 'daily_raid',
        reducedMotion,
        pulseKind,
      });
      rendererRef.current?.render(ctx, canvas.width, canvas.height, frame);
      if (!reducedMotion) {
        raf = window.requestAnimationFrame(drawFrame);
      }
    };
    drawFrame(start);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [tab, previewBossId, reducedMotion, pulseKind]);

  const activeSpec = WORLD_BOSS_MAP[previewBossId];
  const liveHud: WorldBossLiveHud = {
    ...initial.liveHud,
    bossId: previewBossId,
    mechanic: activeSpec.mechanic,
    barsBroken: hudBars,
    shieldActive: activeSpec.mechanic === 'horde_shield_shatter' && pulseKind !== 'shieldShatter',
    shieldRatio: 0.42,
    vulnerableSec: pulseKind === 'shieldShatter' ? 7.4 : 0,
    frenzyStacks: activeSpec.mechanic === 'bone_tide_snowball' ? 14 : 0,
    pillarsAlive: activeSpec.mechanic === 'fire_pillars_nirvana' ? 2 : 0,
    nirvanaCastRatio: activeSpec.mechanic === 'fire_pillars_nirvana' ? 0.58 : 0,
    starCoreRatio: activeSpec.mechanic === 'bullet_star_core' ? (pulseKind === 'starBlast' ? 1 : 0.78) : 0,
    bannerText: pulseKind === 'shieldShatter' ? '破壳 · 2.8× 易伤！全队火力灌爆！' : null,
  };

  function handleBuyShop(itemId: string) {
    const item = WORLD_BOSS_SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item || worldBoss.crystals < item.costCrystals) return;
    setWorldBoss((prev) => ({
      ...prev,
      crystals: prev.crystals - item.costCrystals,
      lifeRebirthSeals: itemId === 'rebirth_seal' ? prev.lifeRebirthSeals + 1 : prev.lifeRebirthSeals,
      shopPurchases: {
        ...prev.shopPurchases,
        [itemId]: (prev.shopPurchases?.[itemId] ?? 0) + 1,
      },
    }));
    setEventLog(`已兑换「${item.name}」，消耗 ${item.costCrystals} 镇世魂晶。`);
  }

  function handlePickArtifact(id: ReincarnationArtifactId) {
    setArtifactState((prev) => ({
      owned: { ...prev.owned, [id]: Math.max(1, prev.owned[id] ?? 0) },
      pendingChoices: [],
    }));
    setEventLog(`已选定太古神器「${id}」入魂（1★ 永久生效）！`);
  }

  function handleUpgradeArtifact(id: ReincarnationArtifactId) {
    const cur = artifactState.owned[id] ?? 0;
    const cost = ARTIFACT_UPGRADE_CRYSTAL_COST[cur] ?? 0;
    if (cur <= 0 || cur >= MAX_ARTIFACT_STARS || worldBoss.crystals < cost) return;
    setWorldBoss((prev) => ({ ...prev, crystals: prev.crystals - cost }));
    setArtifactState((prev) => ({
      ...prev,
      owned: { ...prev.owned, [id]: cur + 1 },
    }));
    setEventLog(`神器「${id}」已升至 ${cur + 1}★（消耗 ${cost} 魂晶）！`);
  }

  return (
    <div className="pl-showcase" data-v11-showcase>
      <header className="pl-showcase-toolbar">
        <div>
          <span className="pl-eyebrow">V11 Round 1 · 独立组件演播台（零 worldStore 依赖）</span>
          <h1>问鼎长生录 · V11 高审美视觉验收台</h1>
        </div>

        <nav className="pl-showcase-tabs" role="tablist" aria-label="演播台模块切换">
          {(
            [
              ['world_boss', '世界 BOSS & Canvas'],
              ['artifacts', '太古神器殿 & 轮回四印'],
              ['player_loop', '首发护道人 / 四拍 / 前瞻 / 破限'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className="pl-showcase-tab"
              data-showcase-tab={id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="pl-showcase-controls">
          <button
            type="button"
            className={`pl-showcase-tab ${viewport === 'desktop' ? 'is-active' : ''}`}
            onClick={() => setViewport('desktop')}
          >
            桌面 1280
          </button>
          <button
            type="button"
            className={`pl-showcase-tab ${viewport === 'mobile' ? 'is-active' : ''}`}
            onClick={() => setViewport('mobile')}
          >
            手机 390
          </button>
          <button
            type="button"
            className={`pl-showcase-tab ${reducedMotion ? 'is-active' : ''}`}
            onClick={() => setReducedMotion((v) => !v)}
          >
            {reducedMotion ? '减少动态：开' : '减少动态：关'}
          </button>
        </div>
      </header>

      <div className="pl-showcase-log" role="status" data-showcase-log>
        {eventLog}
      </div>

      <main className={`pl-showcase-viewport ${viewport === 'mobile' ? 'is-mobile' : ''}`}>
        {tab === 'world_boss' && (
          <>
            <div className="pl-showcase-canvas-card">
              <WorldBossHud
                hud={liveHud}
                controlMode={controlMode}
                onToggleControlMode={() =>
                  setControlMode((m) => (m === 'auto' ? 'manual' : 'auto'))
                }
                onRetreat={() => setEventLog('点击撤出世界 BOSS 战场。')}
              />
              <canvas
                ref={canvasRef}
                width={800}
                height={480}
                className="pl-showcase-canvas"
                aria-label="世界 BOSS 水墨战场实时预览"
              />
              <div className="pl-showcase-controls">
                {WORLD_BOSS_SPECS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`pl-showcase-tab ${previewBossId === b.id ? 'is-active' : ''}`}
                    onClick={() => {
                      setPreviewBossId(b.id);
                      setPulseKind('none');
                    }}
                  >
                    {b.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="pl-showcase-tab"
                  onClick={() => {
                    setPulseKind('shieldShatter');
                    setHudBars((n) => Math.min(30, n + 1));
                    setEventLog('触发「破壳 · 2.8× 易伤」冲击波与碎管爆闪！');
                  }}
                >
                  模拟破壳 + 碎管
                </button>
                <button
                  type="button"
                  className="pl-showcase-tab"
                  onClick={() => {
                    setPulseKind('starBlast');
                    setEventLog('触发「反噬星核」满能清屏水墨环！');
                  }}
                >
                  模拟星核反噬
                </button>
                <button
                  type="button"
                  className="pl-showcase-tab"
                  onClick={() => setReportOpen((v) => !v)}
                >
                  {reportOpen ? '收起战报预览' : '预览战果卷轴'}
                </button>
              </div>
            </div>

            {reportOpen && (
              <WorldBossReport
                asDialog={false}
                outcome={lastOutcome}
                previousBestBars={worldBoss.records[lastOutcome.bossId]?.bestBarsBroken ?? 0}
                crystalsEarned={lastSweep ? 6 : 9}
                milestonesUnlocked={lastSweep ? [] : [18]}
                isSweep={lastSweep}
                remainingTickets={worldBoss.tickets}
                extraLoot={[{ id: 'gu', label: '仙阶仙蛊精粹', amountText: '+18', highlight: true }]}
                onRetry={() => setEventLog('从战报触发再来一战。')}
                onReturnHome={() => setReportOpen(false)}
              />
            )}

            <WorldBossHall
              worldBoss={worldBoss}
              bestTowerStage={260}
              selectedBossId={previewBossId}
              onSelectBoss={setPreviewBossId}
              nextTicketInSec={14520}
              onStartRaid={(id) => {
                setWorldBoss((prev) => ({ ...prev, tickets: Math.max(0, prev.tickets - 1) }));
                setLastOutcome({ ...initial.outcome, bossId: id, mode: 'daily_raid' });
                setLastSweep(false);
                setReportOpen(true);
                setEventLog(`已发起「${WORLD_BOSS_MAP[id].name}」75 秒日常割草讨伐。`);
              }}
              onSweep={(id) => {
                const best = worldBoss.records[id]?.bestBarsBroken ?? 10;
                const bars = Math.max(1, Math.floor(best * WORLD_BOSS_SWEEP_RATIO));
                setWorldBoss((prev) => ({
                  ...prev,
                  tickets: Math.max(0, prev.tickets - 1),
                  crystals: prev.crystals + 6,
                }));
                setLastOutcome({ ...initial.outcome, bossId: id, barsBroken: bars });
                setLastSweep(true);
                setReportOpen(true);
                setEventLog(`一键 90% 扫荡「${WORLD_BOSS_MAP[id].name}」：瞬结 ${bars} 管，魂晶 +6！`);
              }}
              onStartTrueKill={(id) => {
                setLastOutcome({ ...initial.outcome, bossId: id, mode: 'true_kill', victory: true });
                setLastSweep(false);
                setReportOpen(true);
                setEventLog(`发起「${WORLD_BOSS_MAP[id].name}」120 秒真身斩杀战！`);
              }}
              onBuyShopItem={handleBuyShop}
            />
          </>
        )}

        {tab === 'artifacts' && (
          <>
            <div className="pl-showcase-controls">
              <button
                type="button"
                className={`pl-showcase-tab ${!gateReadyMode ? 'is-active' : ''}`}
                onClick={() => setGateReadyMode(false)}
              >
                四印 2/4 进度态
              </button>
              <button
                type="button"
                className={`pl-showcase-tab ${gateReadyMode ? 'is-active' : ''}`}
                onClick={() => setGateReadyMode(true)}
              >
                四印齐备亮金态
              </button>
              <button
                type="button"
                className="pl-showcase-tab"
                onClick={() => setArtifactState(initial.artifactStateCeremony)}
              >
                切换 3 选 1 揭幕仪式
              </button>
              <button
                type="button"
                className="pl-showcase-tab"
                onClick={() => setArtifactState(initial.artifactStateCodex)}
              >
                切换 9 件收藏升星图鉴
              </button>
            </div>

            <div className="pl-showcase-controls">
              <RebirthGateCard
                variant="compact"
                gateStatus={gateReadyMode ? initial.gateReady : initial.gateProgress}
                onJump={(t) => setEventLog(`紧凑徽章跳转至：${t}`)}
                onTriggerRebirth={() => {
                  setArtifactState(initial.artifactStateCeremony);
                  setEventLog('推开轮回天门！进入太古轮回神器 3 选 1 仪式。');
                }}
              />
            </div>

            <RebirthGateCard
              variant="full"
              gateStatus={gateReadyMode ? initial.gateReady : initial.gateProgress}
              onJump={(t) => setEventLog(`天门四印跳转至：${t}`)}
              onTriggerRebirth={() => {
                setArtifactState(initial.artifactStateCeremony);
                setEventLog('推开轮回天门！进入太古轮回神器 3 选 1 仪式。');
              }}
              onOpenArtifactHall={() => setArtifactState(initial.artifactStateCodex)}
            />

            <ArtifactHallModal
              asDialog={false}
              artifactState={artifactState}
              crystals={worldBoss.crystals}
              onPickArtifact={handlePickArtifact}
              onUpgradeArtifact={handleUpgradeArtifact}
            />
          </>
        )}

        {tab === 'player_loop' && (
          <>
            <DailyRoutineBar
              summary={routine}
              defaultExpanded
              onJump={(target) => {
                setRoutine((prev) => ({
                  ...prev,
                  beats: prev.beats.map((b) =>
                    b.jumpSystem === target ? { ...b, done: true } : b,
                  ),
                  doneCount: Math.min(prev.unlockedCount, prev.doneCount + 1),
                }));
                setEventLog(`每日四拍跳转至：${target}`);
              }}
              onOpenHorizon={() => setEventLog('查看仙途前瞻 · 未来三站。')}
            />

            <CapOverrideStrip
              snapshot={initial.capsLifted}
              theme="parchment"
              onSelectDimension={(dim) => setEventLog(`查看大道破限详情：${dim}`)}
            />

            <CapOverrideBadge
              line={initial.capsUnlifted.lines.weapon}
              realmName={initial.capsUnlifted.realm.realmName}
              theme="ink"
            />

            <FutureHorizonSheet
              asDialog={false}
              stations={initial.horizonStations}
              currentStage={142}
              currentRealmName="筑基圆满"
              onJump={(sys) => setEventLog(`前瞻三站跳转至：${sys}`)}
            />

            <StarterGuardianModal
              asDialog={false}
              onPickStarterGuardian={(id) => {
                setPickedStarter(id);
                setEventLog(`首发护道人已迎请：${id}，同时获赠 10 张请星令！`);
              }}
            />

            {pickedStarter && (
              <div className="pl-showcase-log">当前已迎请首发护道人：{pickedStarter}</div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
