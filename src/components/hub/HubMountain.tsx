import { useHoldRepeat } from '../gameUi/useHoldRepeat';
import { AnimatedNumber } from '../gameUi/AnimatedNumber';
import { RealmBadge } from '../visuals/Badges';
import type { StoryChapterId } from '../../data/mainQuest';
import { questBadges } from '../../engine/uxSignals';
import { LaterDock } from './LaterDock';
import { GlossaryButton } from '../glossary/GlossaryButton';
import { hasLivesMail } from '../../engine/chronicle/livesClock';
import { shouldLightTiandao } from '../../engine/chronicle/tiandaoRead';
import '../chronicle/StoryLamp.css';
import { greaterBreakthroughGates } from '../../engine/tribulationEngine';
import { meditationMastered } from '../../engine/questProgressFacts';
import { useEffect } from 'react';
import { patchOpening, useOpening } from '../opening';
import { lazy, Suspense, useRef, useState, type CSSProperties } from 'react';
import {
  Activity, Compass, DoorOpen, Eye, ArrowRight, BookMarked, Hammer, Sparkles, Star, Swords, Zap,
} from 'lucide-react';
import {
  BagIcon, BreakthroughBoltIcon, ChronicleBookIcon, CofferChestIcon, CompassSealIcon,
  CuratedStarIcon, DispatchSlipIcon, MountainGateIcon, QiOrbIcon, ScrollMapIcon,
  SpiritStoneIcon, StoryBookIcon, TemperFlameIcon, TimeDewIcon,
} from '../visuals/GameIcons';
import { AmbientMotes, emitJuiceFly } from '../gameUi/GameJuice';
import { HandCoach, PowerBadge, RedDotBadge } from '../gameUi';
import { battlePower } from '../../engine/arenaRules';
import { equipmentDisclosure } from '../../engine/equipmentDisclosure';
import { diagnosePrimaryBottleneck } from '../../engine/bottleneckDiagnosis';
import { affordableMeridians } from '../../engine/meridianEngine';
import { pickSmartNextAction } from '../../engine/smartNextAction';
import { towerWorldLimit } from '../../engine/combat/runRules';
import { towerChallengeLabel, towerPowerBlock } from '../../engine/towerAutoEngine';
import { ARENA_UNLOCK_REALM } from '../../data/arena';
import { inkSynth } from '../../audio/inkSynth';
import { SoundSeal } from '../../audio/SoundSeal';
import soundSealStyles from '../../audio/SoundSeal.css?inline';

import { immortalRankName, isGreaterPass, rankGateWave, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { pathRealm, type cultivationGoal, type gameAttention } from '../../engine/attentionEngine';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { type mainQuestView, type QuestRoute } from '../../engine/questEngine';
import type { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SystemId } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import type { SceneSheet } from '../layout/sceneRouting';
import { InkSheet } from '../modals/InkSheet';
import { useSceneUi } from '../layout/SceneUi';
import { CueText } from '../visuals/CueText';
import { grandCultivationBarView } from '../../data/grandTower';
import { WORLD_BOSS_SPECS } from '../../data/playerLoopContract';
import { resolveUnifiedAsset } from '../../data/unifiedArtManifest';
import { readHorizonMilestones } from '../../engine/horizonMilestones';
import { evaluateReincarnationGate } from '../../engine/reincarnationArtifactEngine';
import { readStarGuardians } from '../../engine/starGuardians/engine';
import { readDailyRoutineSummary } from '../../engine/worldBossMetaEngine';
import { requestStarHallTab } from '../panels/star/starTabIntent';
import { GrandLootBoxModal, HorizonBar } from '../panels/tower/GrandTowerWidgets';
import { CloudSeat, Peak, MountainAir, landscapes } from './CloudSeat';

// A failed optional scene must leave the mountain usable.
const StoryTheatreModal = lazy(() => import('../modals/StoryTheatreModal').then(m => ({ default: m.StoryTheatreModal })));
const StoryHub = lazy(() => import('../chronicle/StoryHub'));
const ChronicleBook = lazy(() => import('../chronicle/ChronicleBook'));
const DaoPathSheet = lazy(() => import('../modals/DaoBodySheet').then(m => ({ default: m.DaoPathSheet })));
const FirstGate = lazy(()=>import('../swordDeck/SpotlightCoach').then(m=>({default:m.SpotlightCoach})));
const RetreatSealCase = lazy(() => import('../layout/RetreatActions').then(m => ({ default: m.RetreatSealCase })));
const GatheringCoffer = lazy(() => import('./GatheringCoffer').then(m => ({ default: m.GatheringCoffer })));

const MountainRoutes = lazy(() => import('../world/MountainRoutes'));
const SwordPractice = lazy(() => import('../swordDeck/SwordDeck'));

interface FloatingNote {
  id: number;
  text: string;
  tone: 'qi' | 'gold';
  dx: number;
}

function formatAttrDelta(val: number): string {
  if (val === 0) return '不变';
  if (val < 0.05) return '+<0.05';
  return `+${val < 10 ? val.toFixed(1) : formatNumber(val)}`;
}

interface HubMountainProps {
  state: ReturnType<typeof useGameStore.getState>;
  cave: CaveEvalSummary;
  stats: DerivedStats;
  goal: ReturnType<typeof cultivationGoal>;
  quest: ReturnType<typeof mainQuestView>;
  attention: ReturnType<typeof gameAttention>;
  pendingChests: number;
  pendingPicks: number;
  canWarp: boolean;
  onTowerChallenge: () => void;
  onEnterScene: (system: SystemId) => void;
  onOpenWorld: () => void;
  onOpenSheet: (sheet: SceneSheet) => void;
  onGuide: (route: QuestRoute) => void;
  onBreakthrough: () => void;
}

export function HubMountain({
  state,
  cave,
  stats,
  goal,
  attention,
  pendingChests,
  pendingPicks,
  canWarp,
  onTowerChallenge,
  onEnterScene,
  onOpenWorld,
  onOpenSheet,
  onGuide,
  onBreakthrough,
}: HubMountainProps) {
  const meditateRef = useRef<HTMLButtonElement>(null);
  const floatSeq = useRef(0);
  const [watching, setWatching] = useState(false);
  const [swordDeckOpen, setSwordDeckOpen] = useState(false);
  const [boxOpen, setBoxOpen] = useState(false);
  const [breath, setBreath] = useState(0);
  const lastBreath = useRef(-Infinity);
  const [floats, setFloats] = useState<FloatingNote[]>([]);
  const [temperPulse, setTemperPulse] = useState(0);
  const { sheet, tracking, closeSheet } = useSceneUi();
  const climax = sheet?.startsWith('shell:climax:') ? sheet.slice('shell:climax:'.length) as StoryChapterId : null;
  const lit = hasLivesMail(state) || shouldLightTiandao(state);
  const qiPhase = !state.reincarnationCount && !state.ascensionCount && state.realmIndex < 2;

  const realm = getRealmByIndex(state.realmIndex);
  const realmDisplay = isGreaterPass(state.realmIndex)
    ? realmStageDisplay(realm.name, state.realmSubStage)
    : { name: state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name };
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const overflowQi = overflowQiAmount(state);
  const showTemper = state.qi >= realm.qiCap || state.bodyTemperExp > 0;
  const meditateGain = meditationGain(state, stats.qiPerSec);
  const showStones = state.spiritStones > 0 || state.bestTowerWave > 0 || state.realmIndex >= 1;
  const showDew = state.timeDew >= 1 || state.timeWarpRemainingSec > 0;
  const startedCultivating = state.qi > 0 || state.realmIndex > 0 || state.unlockedMeridians.length > 1;
  const opensPaths = pathRealm(state.realmIndex);
  const overview = () => onOpenSheet(opensPaths ? 'shell:dao-paths' : 'shell:gates');
  const reachedGates = goal.gates.filter((gate) => gate.current >= gate.required).length;
  const hasGreaterHint = goal.minor && (
    state.realmIndex >= 3 ||
    greaterBreakthroughGates(state, stats.caveQiPerSec).some((gate) => gate.id !== 'qi' && gate.current < gate.required)
  );
  const riteLabel = goal.minor ? '突破小境' : goal.requiresAscension ? '飞升上界' : goal.requiresLightning ? '渡劫突破' : '凝气突破';

  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  const powerBlock = towerPowerBlock(state.towerAuto, state.bestTowerWave, worldLimit);
  const onboarding = useOpening();
  // Until the first hand action, an empty journey needs only the breath control.
  // Old records, pending decisions and explicit tracking always use the full reader.
  const firstBreath = tracking === 'main' && !meditationMastered(state) && !goal.ready &&
    !state.realmIndex && !state.reincarnationCount && !state.ascensionCount && !state.bestTowerWave && !Object.keys(state.mainQuest).length &&
    !state.pendingOfflineSummary && !onboarding.dismissed && !onboarding.towerAttempt;
  const [reader, setReader] = useState<typeof import('./mountainGuide')>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (firstBreath || reader || failed) return;
    let live = true;
    import('./mountainGuide').then(module => { if (live) { module.journey.beginNavigation()('hub','chosen'); setReader(module); } },
      () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [firstBreath, reader, failed]);
  const {primary, pending} = reader?.readHome({source:'home', tracking, opening:onboarding}) ?? {};
  const early = !state.reincarnationCount && !state.ascensionCount && state.realmIndex <= 2 &&
    tracking === 'main' && !onboarding.dismissed && !state.towerInk.gearPractice && !onboarding.gear?.retriedTower;
  const questSignal = !!pending?.meditationCandidate || questBadges(state).total > 0;
  const equipDisc = equipmentDisclosure(state);
  const visibleLandmarks = state.unlockedSystems.filter(id => {
    if (early) return true;
    if (id === 'meridian') return state.qi >= 18 || state.unlockedMeridians.length > 1 || state.realmIndex > 0 || state.reincarnationCount > 0 || !!state.mainQuest.meditate;
    if (id === 'codex') return state.discoveredCodex.length > 3 || state.bestTowerWave > 0 || state.reincarnationCount > 0;
    if (id === 'arena') return state.realmIndex >= ARENA_UNLOCK_REALM;
    return true;
  });
  const meridianSignal = attention.systems.meridian?.find(item => item.label === '可冲穴');
  const worldSignal = tracking !== 'off' && (state.rescueEvent || state.sectInvasion || state.clones.urgentNotice);
  const grandLoopActive = !firstBreath && state.grandTowerScale === 600;
  const sg = readStarGuardians(state);
  const ownedGuardianCount = Object.keys(sg.owned).length;
  const starAltarReadyToUnlock = grandLoopActive && (state.realmIndex >= 1 || state.bestTowerWave >= 10);
  const firstTenGiftPending = starAltarReadyToUnlock && !state.starterGuardianPicked;
  const firstTenPullReady =
    starAltarReadyToUnlock &&
    state.starterGuardianPicked &&
    ownedGuardianCount === 0 &&
    state.immortalSeekTokens >= 10;
  const showStarAltarRail =
    grandLoopActive && (state.unlockedSystems.includes('talents') || starAltarReadyToUnlock);
  const openStarAltar = () => {
    if (firstTenGiftPending) state.claimFirstStarCallGift();
    requestStarHallTab('call');
    onEnterScene('talents');
  };
  const rebirthGate = grandLoopActive ? evaluateReincarnationGate(state) : null;
  const showRebirthRail = Boolean(
    rebirthGate && (state.bestTowerWave >= 50 || rebirthGate.metCount > 0 || rebirthGate.hasPendingArtifactChoice),
  );
  const worldBossUnlocked = grandLoopActive && state.bestTowerWave >= WORLD_BOSS_SPECS[0].raidUnlockStage;
  const routineSummary = worldBossUnlocked ? readDailyRoutineSummary(state) : null;
  const pendingBoxCount = state.heartDemonPool?.pendingBoxes.length ?? 0;
  const chestArtSrc = resolveUnifiedAsset('hud', 'chest_full').src;

  function pushFloat(text: string, tone: 'qi' | 'gold') {
    const id = ++floatSeq.current;
    const dx = ((id % 5) - 2) * 14;
    setFloats((prev) => [...prev.slice(-1), { id, text, tone, dx }]);
    window.setTimeout(() => {
      setFloats((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  }

  const meditateHold = useHoldRepeat(handleMeditate, !!sheet);
  function handleMeditate() {
    state.manualMeditate();
    const now = performance.now();
    if (now - lastBreath.current > 850) {
      lastBreath.current = now;
      setBreath(n => n + 1);
    }
    const rect = meditateRef.current?.getBoundingClientRect();
    emitJuiceFly({
      kind: 'qi',
      x: rect ? rect.left + rect.width * 0.5 : undefined,
      y: rect ? rect.top + rect.height * 0.42 : undefined,
      count: 4,
    });
    pushFloat(`+${formatNumber(meditateGain)} 灵气`, 'qi');
  }

  function handleTemper() {
    const next = previewTemper(state, 1);
    if (!next) return;
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    setTemperPulse((value) => value + 1);
    emitJuiceFly({ kind: 'qi', count: 6 });
    const dq = after.qiPower.value - before.qiPower.value;
    const dp = after.physique.value - before.physique.value;
    pushFloat(`灵力 ${formatAttrDelta(dq)} · 根骨 ${formatAttrDelta(dp)}`, 'gold');
  }

  const smart = tracking === 'main' ? pickSmartNextAction(state) : null;
  const bottleneck = tracking === 'main' && !goal.ready && state.realmIndex >= 2
    ? diagnosePrimaryBottleneck(state)
    : null;

  function trackedGoal(): { title: string; tip: string; act: () => void; badge?: string; tone?: 'gold' | 'jade'; nextSystem?: SystemId } | null {
    if (firstBreath && !onboarding.pendingConfirmation) {
      return {
        title: '点人物打坐吐纳',
        tip: '先聚第一口灵气，准备冲开灵海穴',
        act: handleMeditate,
        badge: '第一步',
        tone: 'gold',
      };
    }
    if (failed) return { title: '重读仙途', tip: '暂时未能展开', act: () => setFailed(false) };
    if (!reader) return null;
    const { destination, titleFor, detailFor, guideFor } = reader;
    const d = primary;
    if (d?.reason === 'chapter-choice' && d.target.kind === 'chapter') {
      const id = d.target.id;
      return { title: titleFor(d), tip: detailFor(d), tone: 'gold', act: () => onOpenSheet(`shell:climax:${id}`) };
    }
    if (tracking === 'combat' && powerBlock) {
      return {
        title: '锁妖塔',
        tip: towerChallengeLabel(powerBlock.wave, powerBlock.ratio),
        act: onTowerChallenge,
        nextSystem: 'combat',
      };
    }

    // 破境条件已齐时，底部主行动签绝不凭空消失，直接以鎏金主态指向破境跃迁。
    if (tracking === 'main' && goal.ready && nextRealm && (!d || d.anchor === 'breakthrough' || d.status === 'complete')) {
      return {
        title: d?.chain?.title ?? (goal.minor ? riteLabel : `破境晋升 · ${nextRealm.name}`),
        tip: goal.minor
          ? '消耗灵气突破当前小境，战力与吐纳齐涨'
          : d?.chain?.tip ?? `${nextRealm.stageLabel} · ${nextRealm.description}`,
        badge: goal.minor ? '战力/吐纳双涨' : (d?.chain?.payoffBadge ?? '立即破境'),
        tone: 'gold',
        act: opensPaths && !goal.minor ? overview : onBreakthrough,
      };
    }

    if (!d || d.status === 'complete') {
      if (bottleneck) {
        return {
          title: bottleneck.headline,
          tip: bottleneck.causeAction,
          badge: bottleneck.expectedGainPct ? `+${bottleneck.expectedGainPct}%` : bottleneck.shortfall > 0 ? `差 ${formatNumber(bottleneck.shortfall)}` : '可立成',
          tone: bottleneck.tone,
          nextSystem: bottleneck.system === 'hub' ? undefined : bottleneck.system,
          act: () => {
            if (bottleneck.system === 'hub') overview();
            else if (bottleneck.anchor.startsWith('shell:')) onOpenSheet(bottleneck.anchor as SceneSheet);
            else onGuide({ system: bottleneck.system, anchor: bottleneck.anchor, hint: bottleneck.headline, stepHint: bottleneck.causeAction });
          },
        };
      }
      return null;
    }

    // 前期 16 步网游式连锁主线直接作为唯一清澈主行动签，展示当前环数与立即可见收益。
    if (d.chain) {
      const chain = d.chain;
      const chainAct = () => {
        if (chain.sheet === 'shell:curated') onOpenSheet('shell:curated');
        else if (chain.anchor === 'breakthrough') {
          if (goal.ready) (opensPaths && !goal.minor ? overview : onBreakthrough)();
          else overview();
        } else if (chain.anchor === 'dantian') handleMeditate();
        else if (chain.system === 'hub') overview();
        else onGuide({ system: chain.system, anchor: chain.anchor, hint: chain.title, stepHint: chain.tip });
      };
      return {
        title: chain.title,
        tip: `第 ${chain.order}/${chain.total} 环 · ${chain.tip}`,
        badge: chain.payoffBadge,
        tone: chain.tone,
        nextSystem: chain.system !== 'hub' && chain.anchor !== 'dantian' ? chain.system : undefined,
        act: chainAct,
      };
    }

    // 中期无紧急领奖/宿敌/破境时，优先抬升最值钱的单点资源瓶颈或即时变强操作。
    const canElevateSmart =
      d.target.kind !== 'opening' &&
      d.status !== 'claim' &&
      d.reason !== 'chapter-boss' &&
      d.reason !== 'chapter-choice' &&
      !goal.ready &&
      smart &&
      (smart.kind === 'meridian' || smart.kind === 'enhance' || smart.kind === 'star');

    if (canElevateSmart && smart) {
      if (smart.kind === 'meridian') {
        const node = affordableMeridians(state).find((n) => smart.label.includes(n.name)) ?? affordableMeridians(state)[0];
        return {
          title: smart.label,
          tip: '灵气已够，点此直达经脉立刻变强',
          badge: smart.badge,
          tone: 'gold',
          nextSystem: 'meridian',
          act: () => node
            ? onGuide({ system: 'meridian', anchor: `meridian-${node.id}`, hint: smart.label, stepHint: smart.badge })
            : onEnterScene('meridian'),
        };
      }
      if (smart.kind === 'enhance' || smart.kind === 'star') {
        return {
          title: smart.label,
          tip: smart.kind === 'star' ? '已达强化上限，升星解锁更高战力上限' : '灵石已备齐，淬锋主兵刃立刻拉升输出',
          badge: smart.badge,
          tone: 'gold',
          nextSystem: 'gear',
          act: () => onGuide({ system: 'gear', anchor: 'gear-enhance', hint: smart.label, stepHint: smart.badge }),
        };
      }
    }

    if (
      bottleneck &&
      (bottleneck.shortfall === 0 || bottleneck.kind === 'breakthrough_wait') &&
      d.status !== 'claim' &&
      d.reason !== 'chapter-boss' &&
      d.reason !== 'chapter-choice' &&
      (bottleneck.kind === 'breakthrough_wait' || bottleneck.kind === 'weapon_star_cap' || bottleneck.kind === 'cave_qi_engine' || bottleneck.kind === 'alchemy_power_pill')
    ) {
      return {
        title: bottleneck.headline,
        tip: bottleneck.causeAction,
        badge: bottleneck.kind === 'breakthrough_wait' ? '差 ' + formatNumber(bottleneck.shortfall) : bottleneck.expectedGainPct ? `+${bottleneck.expectedGainPct}%` : '可行动',
        tone: bottleneck.tone,
        nextSystem: bottleneck.system === 'hub' ? undefined : bottleneck.system,
        act: () => {
          if (bottleneck.system === 'hub') overview();
          else if (bottleneck.anchor.startsWith('shell:')) onOpenSheet(bottleneck.anchor as SceneSheet);
          else onGuide({ system: bottleneck.system, anchor: bottleneck.anchor, hint: bottleneck.headline, stepHint: bottleneck.causeAction });
        },
      };
    }

    const act = () => {
      if (d.sheet === 'combat:prepare') onGuide(guideFor(d));
      else if (d.sheet) onOpenSheet(d.sheet);
      else if (!d.system || d.status === 'wait') onOpenSheet('shell:story');
      else if (d.anchor === 'dantian') handleMeditate();
      else if (d.anchor) onGuide(guideFor(d));
      else onEnterScene(d.system);
    };
    const isLegacyTowerPrompt =
      state.grandTowerScale === 600 && (d.reason === 'retry-tower' || d.reason === 'try-tower');
    const nextHorizon = isLegacyTowerPrompt ? readHorizonMilestones(state, 1)[0] : undefined;
    const tip = d.anchor === 'dantian'
      ? '吐纳 +' + formatNumber(meditateGain) + ' 灵气'
      : nextHorizon
        ? `再破 ${nextHorizon.stagesAway} 关直抵 ${nextHorizon.label} · ${nextHorizon.previewSummary}`
        : detailFor(d, state.grandTowerScale === 600) || destination(d);
    const badge = d.reason === 'enhance-gear'
      ? (smart?.kind === 'enhance' ? smart.badge : '淬锋主兵')
      : d.reason === 'open-node' && smart?.kind === 'meridian'
        ? smart.badge
        : nextHorizon
          ? nextHorizon.label
          : undefined;
    const tone: 'gold' | 'jade' | undefined =
      d.target.kind === 'opening' || d.status === 'claim' || d.reason === 'chapter-boss' ? 'gold' : undefined;
    return {
      title: nextHorizon ? `直推锁妖塔 · ${nextHorizon.label}` : titleFor(d),
      tip,
      act,
      badge,
      tone,
      nextSystem: d.anchor !== 'dantian' && d.anchor !== 'breakthrough' && d.system ? d.system : undefined,
    };
  }
  const pursuit = trackedGoal();
  const missing = goal.gates.find(g => g.current < g.required);
  const gap = missing?.id === 'dao-proof' ? '剑、丹、阵任选一道' : missing?.binary ? missing.label :
    missing ? `${missing.label}还差 ${formatNumber(missing.required - missing.current)}${missing.id === 'cave' ? '/秒' : missing.unit ?? ''}` : '';
  // A single pulse: pending reward first, then breakthrough, otherwise the pinned task.
  const guide = !sheet && tracking !== 'off';
  const breakthrough = guide && goal.ready && nextRealm && (primary?.anchor === 'breakthrough' || !pursuit);
  const pursuitFocusGold = guide && !breakthrough && pursuit?.tone === 'gold';
  const [arrival] = useState(state.qi);
  const [arrivalStones] = useState(state.spiritStones);
  const gained = state.qi - arrival;
  const gainedStones = Math.max(0, state.spiritStones - arrivalStones);
  const power = battlePower(stats);
  const heroBark = firstBreath
    ? '先点一下打坐，聚起第一口灵气。'
    : goal.ready
      ? '灵气圆满了，随时可以突破境界！'
      : state.bestTowerWave === 0
        ? '经脉刚通，去锁妖塔打第一批灵石吧。'
        : powerBlock
          ? `第 ${powerBlock.wave} 层妖王就在前面，强化后再冲！`
          : '挂机也在变强，顺着红点点就行。';
  const peaks = [
    ['combat', '锁妖塔', 82, 44], ['cave', '洞府', 18, 61], ['gear', '藏剑阁', 77, 65],
  ] as const;

  return (
    <>
    <section data-coach-scope="" className="hub-mountain" onLoadCapture={event => {
      const layer = event.target;
      if (!(layer instanceof HTMLImageElement)) return;
      if (layer.matches('.summit-stone, .summit-robe')) layer.dataset.arrived = '';
      else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        layer.animate?.([{ opacity: 0.08 }, {}], { duration: 150, easing: 'ease-out' });
      }
    }} data-watching={watching && tracking === 'off'} data-quiet={tracking === 'off'} data-sky={landscapes[state.realmIndex]}
      data-realm={state.realmIndex} data-ready={goal.ready}
      style={{ '--altitude': state.realmIndex === IMMORTAL_REALM_INDEX ? state.immortalRank : state.realmSubStage } as CSSProperties}
      aria-label="水墨仙山全景画卷">
      <MountainAir rank={state.realmIndex} stage={state.realmIndex === IMMORTAL_REALM_INDEX ? state.immortalRank : state.realmSubStage}/>
      <AmbientMotes />
      <div className="hub-vignette" aria-hidden="true" />
      {/* Top corners: minimal floating ink HUD */}
      <header data-surface="lacquer" className="hub-hud-top" style={{ maxWidth: '100vw', containerType: 'inline-size' }}>
        <style href="ink-sound-seal" precedence="scene">{soundSealStyles}</style>
        <div className="hub-corner-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="hub-realm-seal"
              onClick={() => onOpenSheet('shell:daobody')}
              aria-label={`打开角色与背包，当前 ${realmDisplay.name}${realmDisplay.badge ? ` · ${realmDisplay.badge}` : ''}`}
            >
              <RealmBadge index={state.realmIndex} />
              <strong className="realm-name">{realmDisplay.name}</strong>
              {realmDisplay.badge && <span className="ink-tag">{realmDisplay.badge}</span>}
              {state.reincarnationCount > 0 && (
                <span className="hub-life-tag num-tabular">第{state.reincarnationCount + 1}世</span>
              )}
            </button>
            <PowerBadge power={power} compact onClick={() => onOpenSheet('shell:daobody')} />
          </div>

          <div className="hub-resources num-tabular" aria-label="核心资源"
            title={gained > 0 ? `已累计获得 ${formatNumber(gained)} 灵气` : undefined}>
            <span className={`hub-res-item ${overflowQi > 0 ? 'is-overflow' : ''}`} data-hud-target="qi">
              <QiOrbIcon size={15} />
              <GlossaryButton id="spiritQi" term="灵气" /> <strong><AnimatedNumber value={state.qi} /></strong>
              {stats.qiPerSec > 0 && <small>+{formatNumber(nextSecondQi(state, stats.qiPerSec))}/秒</small>}
            </span>
            {showStones && (
              <button className="hub-res-item is-stones" data-hud-target="stones" aria-label="灵石 · 查看来源与用途" onClick={() => onOpenSheet('shell:daobody')}>
                <SpiritStoneIcon size={15} />
                <strong><AnimatedNumber value={state.spiritStones} /></strong>
              </button>
            )}
            {showDew && (
              <button
                type="button"
                className={`hub-dew-chip ${canWarp ? 'is-ready' : ''}`}
                disabled={!canWarp}
                onClick={state.useTimeDewWarp}
                title={`每滴加速 15 分钟 · 当前剩余 ${Math.floor(state.timeDew)} 滴`}
                aria-label={`加速露 ${Math.floor(state.timeDew)} 滴`}
              >
                <TimeDewIcon size={14} />
                {state.timeWarpRemainingSec > 0
                  ? `${Math.ceil(state.timeWarpRemainingSec)}秒`
                  : Math.floor(state.timeDew)}
              </button>
            )}
          </div>
        </div>

        <div className="hub-corner-right" style={{ position: 'relative' }}>
          <SoundSeal at="hub" enabled={state.soundEnabled} toggle={state.toggleSound} />
          {pendingPicks > 0 ? (
            <button
              type="button"
              className="hub-circle-seal is-gold"
              onClick={() => onOpenSheet('shell:curated')}
              aria-label={`自选宝箱，待选 ${pendingPicks} 个`}
              title="自选宝箱 · 三选一"
            >
              <CuratedStarIcon size={20} />
              <RedDotBadge count={pendingPicks} />
            </button>
          ) : pendingChests > 0 ? (
            <button
              type="button"
              className="hub-circle-seal is-gold"
              onClick={() => onOpenSheet('shell:chests')}
              aria-label={`离线宝箱，待开 ${pendingChests} 个`}
              title="开启离线宝箱"
            >
              <CofferChestIcon size={20} />
              <RedDotBadge count={pendingChests} />
            </button>
          ) : null}

          <button
            type="button"
            className="hub-circle-seal"
            onClick={() => onOpenSheet('shell:dispatch')}
            aria-label="消息记录"
            title="消息记录"
          >
            <DispatchSlipIcon size={19} />
          </button>

          <button
            type="button"
            className="hub-circle-seal"
            onClick={() => onOpenSheet('shell:save')}
            aria-label="存档与设置"
            title="存档与设置"
          >
            <CompassSealIcon size={19} />
          </button>
          {(!early || lit || grandLoopActive) && (
            <nav className="hub-right-rail" aria-label="仙山秘印与来信">
              {(!early || lit) && (
                <>
                  <button
                    type="button"
                    className="hub-rail-btn"
                    data-story="lamp"
                    data-lit={lit}
                    onClick={() => onOpenSheet('shell:letters')}
                    aria-label={lit ? '来信 · 有新来信可查看' : '来信'}
                  >
                    <DispatchSlipIcon size={20} />
                    <span>来信</span>
                    <RedDotBadge show={lit} />
                  </button>
                  <button
                    type="button"
                    className="hub-rail-btn"
                    data-story="book"
                    onClick={() => onOpenSheet('shell:chronicle')}
                    aria-label="故事与传记"
                  >
                    <StoryBookIcon size={20} />
                    <span>故事</span>
                  </button>
                </>
              )}
              {showStarAltarRail && (
                <button
                  type="button"
                  className={`hub-rail-btn ${firstTenGiftPending || firstTenPullReady || state.immortalSeekTokens >= 10 ? 'is-seal-gold is-ready-seal glow-gold-ready' : ''}`}
                  data-hub-star-altar
                  onClick={openStarAltar}
                  aria-label={`请星台抽卡，当前请星令 ${state.immortalSeekTokens} 枚`}
                >
                  <Star size={18} aria-hidden="true" />
                  <span>请星台</span>
                  <em className="hub-rail-sub num-tabular">
                    {firstTenGiftPending ? '+10令' : `${state.immortalSeekTokens}令`}
                  </em>
                  <RedDotBadge show={firstTenGiftPending || state.immortalSeekTokens >= 10} />
                </button>
              )}
              {routineSummary && (
                <>
                  <button
                    type="button"
                    className={`hub-rail-btn is-seal-gold ${routineSummary.worldBossTickets > 0 ? 'is-ready-seal' : ''}`}
                    data-routine-tickets
                    onClick={() => onOpenSheet('shell:world-boss')}
                    aria-label={`镇世碑世界 BOSS，讨伐令 ${routineSummary.worldBossTickets}/${routineSummary.worldBossTicketCap}`}
                  >
                    <Swords size={18} aria-hidden="true" />
                    <span>镇世碑</span>
                    <em className="hub-rail-sub num-tabular">{routineSummary.worldBossTickets}/{routineSummary.worldBossTicketCap}</em>
                    <RedDotBadge show={routineSummary.worldBossTickets >= routineSummary.worldBossTicketCap} />
                  </button>
                  <button
                    type="button"
                    className="hub-rail-btn"
                    data-daily-routine
                    onClick={() => onOpenSheet('shell:daily-routine')}
                    aria-label={`每日四拍，已完成 ${routineSummary.doneCount}/${routineSummary.unlockedCount}`}
                  >
                    <Compass size={18} aria-hidden="true" />
                    <span>四拍</span>
                    <em className="hub-rail-sub num-tabular">{routineSummary.doneCount}/{routineSummary.unlockedCount}</em>
                  </button>
                </>
              )}
              {showRebirthRail && rebirthGate && (
                <button
                  type="button"
                  className={`hub-rail-btn ${rebirthGate.ready || rebirthGate.hasPendingArtifactChoice ? 'is-ready-seal glow-gold-ready' : ''}`}
                  data-rebirth-compact
                  data-ready={rebirthGate.ready || rebirthGate.hasPendingArtifactChoice ? 'true' : 'false'}
                  onClick={() => {
                    if (rebirthGate.hasPendingArtifactChoice) onOpenSheet('shell:artifacts');
                    else onEnterScene('prestige');
                  }}
                  aria-label={rebirthGate.hasPendingArtifactChoice ? '太古神器三选一待领' : `轮回天门 ${rebirthGate.metCount}/${rebirthGate.seals.length}`}
                >
                  <DoorOpen size={18} aria-hidden="true" />
                  <span>{rebirthGate.hasPendingArtifactChoice ? '神器' : '天门'}</span>
                  <em className="hub-rail-sub num-tabular">{rebirthGate.metCount}/{rebirthGate.seals.length}</em>
                  <RedDotBadge show={rebirthGate.ready || rebirthGate.hasPendingArtifactChoice} />
                </button>
              )}
              {grandLoopActive && pendingBoxCount > 0 && (
                <button
                  type="button"
                  className="hub-rail-btn is-seal-gold"
                  onClick={() => setBoxOpen(true)}
                  aria-label={`待启秘匣 ${pendingBoxCount} 只`}
                >
                  <img src={chestArtSrc} className="hub-rail-art" alt="" aria-hidden="true" draggable={false} />
                  <span>秘匣</span>
                  <RedDotBadge count={pendingBoxCount} />
                </button>
              )}
            </nav>
          )}
        </div>
      </header>
      <Suspense fallback={null}>
        {climax && <StoryTheatreModal target={{ kind: 'main', chapterId: climax, act: 'climax' }}
          onClose={closeSheet} onStartStoryDuel={id => onOpenSheet(`shell:story-duel:${id}`)} />}
        {sheet === 'shell:chronicle' && <ChronicleBook onClose={closeSheet} onStory={() => onOpenSheet('shell:tiandao-letter')} />}
        {(sheet === 'shell:letters' || sheet === 'shell:tiandao-letter') && <StoryHub openLetter={sheet === 'shell:tiandao-letter'} />}
      </Suspense>

      {guide && tracking==='main' && !onboarding.dismissed && !state.realmIndex && !state.reincarnationCount &&
        !state.ascensionCount && onboarding.gear?.retriedTower && goal.ready && !pursuit &&
        <Suspense fallback={null}><FirstGate passive step="first-gate" title="灵气已满" selector=".hub-breakthrough-seal"
          hint="轻点破境印，迈入下一重境界。" onSkip={()=>patchOpening({dismissed:true})}/></Suspense>}
      <div className="hub-dantian-anchor">
        {nextRealm && (goal.ready ? (
          <button
            type="button"
            data-guide="breakthrough"
            className={`hub-breakthrough-seal ${breakthrough ? 'glow-gold-ready' : ''}`}
            onClick={opensPaths && !goal.minor ? overview : onBreakthrough}
            aria-label={goal.minor ? goal.title : `${riteLabel}，晋升 ${nextRealm.name}`}
          >
            <BreakthroughBoltIcon size={17} />
            <span>{riteLabel}</span>
          </button>
        ) : startedCultivating && (!early || !!reader && !pursuit || primary?.anchor === 'breakthrough') ? (
          <button
            type="button"
            data-guide="breakthrough"
            className={`hub-gate-chip num-tabular ${hasGreaterHint ? 'has-greater-hint' : ''}`}
            onClick={overview}
            title={hasGreaterHint ? '查看境内与大境终关条件' : '查看破境条件'}
            aria-label={`破境条件 ${reachedGates}/${goal.gates.length} ${gap}`}
          >
            <span>破境{goal.gates.length > 1 && ` ${reachedGates}/${goal.gates.length}`}{gap && ' · ' + gap}</span>
            {hasGreaterHint && <i className="hub-gate-pip" aria-hidden="true" />}
          </button>
        ) : null)}

        {state.realmIndex === IMMORTAL_REALM_INDEX && (
          <button className="ink-action hub-gate-chip" onClick={() => {
            if (state.immortalRank < 5 && state.abyssBestWave >= rankGateWave(state.immortalRank + 1)) onOpenSheet('shell:rank-duel');
            else onOpenSheet('shell:gates');
          }}>上界仙阶</button>
        )}
        <div className="hub-dantian-core" data-first={firstBreath && !sheet || undefined}>
          {temperPulse > 0 && <span key={temperPulse} className="hub-temper-shockwave" aria-hidden="true" />}

          <CloudSeat state={state} breath={breath}
            fill={state.grandTowerScale === 600 ? grandCultivationBarView(state).progress : state.qi / realm.qiCap}
            gain={meditateGain}
            buttonRef={meditateRef}
            hold={meditateHold} onMeditate={handleMeditate}
          />

          {showTemper && !early && (
            <button
              type="button"
              className="hub-temper-orb"
              disabled={overflowQi <= 0}
              onClick={handleTemper}
              title={overflowQi > 0 ? `吸入 ${formatNumber(overflowQi)} 溢灵，提升灵力与根骨` : '等待溢灵'}
              aria-label={overflowQi > 0 ? `灵力淬体，吸入 ${formatNumber(overflowQi)} 溢灵` : '灵力淬体，等待溢灵'}
            >
              <TemperFlameIcon size={18} />
              <span>淬体</span>
            </button>
          )}

          <div className="hub-float-layer" aria-live="polite" aria-atomic="false">
            {floats.map((note) => (
              <span
                key={note.id}
                className={`hub-float-text is-${note.tone} num-tabular`}
                style={{ '--float-dx': `${note.dx}px` } as CSSProperties}
              >
                {note.text}
              </span>
            ))}
          </div>
        </div>
      </div>

      <nav className="hub-landmarks" aria-label="仙山境地">
        {(!early || visibleLandmarks.includes('combat') || primary?.system === 'meridian' && primary.anchor !== 'dantian') && visibleLandmarks.includes('meridian') &&
          <button type="button" data-hub-entry="meridian" className={`hub-landmark${meridianSignal ? ' is-focus' : ''}`}
            title={meridianSignal ? `经脉 · ${meridianSignal.label}` : '经脉气海'}
            style={{ '--lx': '22%', '--ly': '44%' } as CSSProperties} onClick={!meridianSignal && early && primary?.system === 'meridian' && pursuit ? pursuit.act : () => onEnterScene('meridian')}>
            <Peak kind="meridian" />
            <span className="hub-landmark-icon" aria-hidden="true"><Activity size={16} /></span>
            <span className="hub-landmark-name">经脉</span>
            <RedDotBadge show={!!meridianSignal} />
          </button>}
        {peaks.map(([id, label, x, y]) => early && (primary?.system === id || pursuit?.nextSystem === id) && state.unlockedSystems.includes(id) &&
          <button key={id} data-hub-entry={id} className={`hub-landmark peak-${id}`} style={{'--lx': x+'%', '--ly': y+'%'} as CSSProperties}
            onClick={pursuit && (primary?.system === id || pursuit.nextSystem === id) ? pursuit.act : () => onEnterScene(id)}><Peak kind={id}/><span>{label}</span></button>)}
        {equipDisc.showForgeHall && (
          <button
            type="button"
            data-hub-entry="forge"
            className="hub-landmark peak-workshop"
            title="铸剑炉 · 闲置炼魄与选材铸兵"
            style={{ '--lx': '30%', '--ly': '58%' } as CSSProperties}
            onClick={() => onEnterScene('forge')}
          >
            <span className="hub-landmark-icon" aria-hidden="true"><Hammer size={16} /></span>
            <span className="hub-landmark-name">铸剑炉</span>
          </button>
        )}
        {equipDisc.showInscribeHall && (
          <button
            type="button"
            data-hub-entry="refining"
            className="hub-landmark peak-workshop"
            title="铭纹殿 · 引雷淬纹、词条洗练与器灵共鸣"
            style={{ '--lx': '70%', '--ly': '32%' } as CSSProperties}
            onClick={() => onEnterScene('refining')}
          >
            <span className="hub-landmark-icon" aria-hidden="true"><Zap size={16} /></span>
            <span className="hub-landmark-name">铭纹殿</span>
          </button>
        )}
        {equipDisc.showAnnalsHall && (
          <button
            type="button"
            data-hub-entry="annals"
            className="hub-landmark peak-workshop"
            title="器传阁 · 兵刃前尘、本命立契与传家器谱"
            style={{ '--lx': '18%', '--ly': '30%' } as CSSProperties}
            onClick={() => onEnterScene('annals')}
          >
            <span className="hub-landmark-icon" aria-hidden="true"><BookMarked size={16} /></span>
            <span className="hub-landmark-name">器传阁</span>
          </button>
        )}
      </nav>
      {sheet === 'shell:dao-paths' && (
        <Suspense fallback={<span role="status">展开破境总览…</span>}>
          <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />
        </Suspense>
      )}
      {sheet === 'shell:mountain-gates' && (
        <InkSheet id="shell:mountain-gates" title="山门百殿总览">
          <Suspense fallback={<p role="status">展开山门帖…</p>}>
             {early && <nav className="mountain-history" aria-label="往事">
              {!worldSignal && <button data-hub-entry="world" onClick={onOpenWorld}>山河图</button>}
              <button onClick={() => onOpenSheet('shell:letters')}>飞鸿</button>
              <button onClick={() => onOpenSheet('shell:chronicle')}>长生录</button>
              <button onClick={overview}>破境条件</button>
              {showTemper && <button disabled={!overflowQi} onClick={handleTemper}>淬体</button>}
            </nav>}
            <MountainRoutes
              visible={visibleLandmarks}
              state={state}
              attention={attention}
              onOpenSwordDeck={() => {
                closeSheet();
                setSwordDeckOpen(true);
              }}
            />
            {state.grandTowerScale === 600 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {state.bestTowerWave >= WORLD_BOSS_SPECS[0].raidUnlockStage && (
                  <button
                    type="button"
                    className="ink-primary"
                    data-hub-entry="world-boss"
                    onClick={() => onOpenSheet('shell:world-boss')}
                  >
                    镇世碑 · 世界 BOSS
                  </button>
                )}
                <button
                  type="button"
                  className="ink-action"
                  data-hub-entry="artifacts"
                  onClick={() => onOpenSheet('shell:artifacts')}
                >
                  太古神器殿
                </button>
                <button
                  type="button"
                  className="ink-action"
                  data-hub-entry="future-horizon"
                  onClick={() => onOpenSheet('shell:future-horizon')}
                >
                  仙途前瞻 · 未来三站
                </button>
              </div>
            )}
          </Suspense>
        </InkSheet>
      )}
      {swordDeckOpen && (
        <Suspense fallback={<p className="panel-loading" role="status">临水拂剑…</p>}>
          <SwordPractice key={state.saveEpoch} mode="tomb" startTutorial onExit={() => setSwordDeckOpen(false)} />
        </Suspense>
      )}

      <div className="hub-quest-dock">
        {!firstBreath && !watching && !sheet && grandLoopActive && (firstTenGiftPending || firstTenPullReady || !routineSummary) && (
          <div className="hub-ceremony-strip">
            {(firstTenGiftPending || firstTenPullReady) && (
              <button
                type="button"
                className="hub-starter-banner glow-gold-ready"
                data-v12-star-call-trigger
                onClick={openStarAltar}
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>
                  {firstTenGiftPending
                    ? '星盘裂隙初开 · 领 10 请星令赴请星台（首十连必出随机大能）'
                    : '请星台首十连就绪 · 亲手召唤首位随机五转护道人！'}
                </span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
            {!firstTenGiftPending && !firstTenPullReady && !routineSummary && (
              <HorizonBar compact onJumpTower={() => onOpenSheet('shell:future-horizon')} />
            )}
          </div>
        )}
        {!watching && !sheet && <p className="hub-hero-bark">{heroBark}</p>}
        {firstBreath && <button className="skip-breath" onClick={()=>patchOpening({dismissed:true})}>跳过引导</button>}
        {pursuit && <button type="button" data-hub-entry="quest" data-next={pursuit.nextSystem} className={`hub-quest-slip${pursuitFocusGold || goal.ready ? ' is-smart-gold glow-gold-ready' : ''}`}
          onClick={pursuit.act}>
          <DispatchSlipIcon size={19} />
          <span><b>{pursuit.title}</b><small><CueText text={pursuit.tip} /></small></span>
          {pursuit.badge && <em className="hub-quest-badge num-tabular">{pursuit.badge}</em>}
          <ArrowRight size={15} aria-hidden="true" />
          {(firstBreath || breakthrough) && !sheet && <HandCoach />}
        </button>}
      </div>
      <div className="hub-side-rail">
        {tracking === 'off' && <button className="hub-circle-seal summit-watch" type="button"
          title="静观仙山 · 轻触或 Esc 返回" aria-label={watching ? '结束静观' : '静观仙山'}
          aria-pressed={watching} onClick={() => setWatching(!watching)}
          onKeyDown={event => { if (event.key === 'Escape') setWatching(false); }}>
          <Eye size={17} aria-hidden="true"/>
        </button>}
        {(!qiPhase || !!state.pendingOfflineSummary) && (
          <Suspense fallback={<span className="retreat-case" aria-hidden="true"/>}>
            <RetreatSealCase onEnterScene={onEnterScene} onGuide={onGuide} />
          </Suspense>
        )}
        {!firstBreath && (
          <Suspense fallback={null}>
            <GatheringCoffer
              state={state}
              cave={cave}
              stats={stats}
              pendingChests={pendingChests}
              pendingPicks={pendingPicks}
              canWarp={canWarp}
              sessionQi={Math.max(0, gained)}
              sessionStones={gainedStones}
              onTemper={handleTemper}
              onBreakthrough={opensPaths && !goal.minor ? overview : onBreakthrough}
              onEnterScene={onEnterScene}
              onOpenSheet={onOpenSheet}
            />
          </Suspense>
        )}
        {!early && visibleLandmarks.length > 0 && (
          <button type="button" data-hub-entry="gates" className="ink-action hub-travel-trigger"
            onClick={() => onOpenSheet('shell:mountain-gates')}>
            <MountainGateIcon size={18} />全部玩法
          </button>
        )}
      </div>
      <nav className="hub-fixed-dock" data-surface="lacquer" aria-label="主导航">
        <button type="button" onClick={() => onOpenSheet('shell:daobody')}><BagIcon size={22} /><span>背包</span></button>
        {early && <button type="button" data-hub-entry="gates" data-dock-center="true" onClick={() => onOpenSheet('shell:mountain-gates')}><MountainGateIcon size={25} /><span>全部玩法</span></button>}
        {!early && <LaterDock state={state} attention={attention} onEnterScene={onEnterScene} />}
        {(!early || worldSignal) && <button type="button" data-hub-entry="world" onClick={onOpenWorld} aria-label="九州山河图"
          aria-description={worldSignal ? '山外有急报' : undefined}>
          <ScrollMapIcon size={22} /><span>山河图</span>
          <RedDotBadge show={!!worldSignal} />
        </button>}
        <button type="button" onClick={() => onOpenSheet('shell:story')}>
          <ChronicleBookIcon size={22} /><span>任务</span>
          <RedDotBadge show={questSignal} />
        </button>
      </nav>
      {boxOpen && <GrandLootBoxModal onClose={() => setBoxOpen(false)} />}
    </section>
    </>
  );
}
