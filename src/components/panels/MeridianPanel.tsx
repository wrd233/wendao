import { availableAcupoints } from '../../engine/attentionEngine';
import { witness } from '../layout/lessonBridge';
import { openPoint as witnessPoint, inhaleOnce } from '../layout/lessonProof';
import type { QuestRoute } from '../../engine/questEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { RichRuleText } from '../glossary/RichRuleText';
import { meridianDisclosure } from '../../engine/cultivationDisclosure';
import { extraordinaryMeridiansUnlocked, regularMeridiansUnlocked } from '../../engine/progressionUnlocks';
import { singularityActive } from '../../data/singularities';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { BookOpen, ChevronRight, Moon, Sparkles, Swords, Wind } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import {
  ALL_MERIDIANS,
  EXTRAORDINARY_MERIDIANS,
  GREATER_MERIDIAN_ROUTES,
  MERIDIAN_NODES,
  REGULAR_MERIDIANS,
  type GreaterMeridianRoute,
} from '../../data/meridians';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { immortalRankName, isGreaterPass, realmStageDisplay } from '../../data/heartDemon';
import { JadePopover } from '../gameUi';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import {
  canUnlockMeridian,
  hasGreaterMeridianRoute,
  meridianOverclockAttributes,
  meridianOverclockCost,
} from '../../engine/meridianEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { cultivationGoal, pathRealm } from '../../engine/attentionEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { StatId, StatModifier } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { useViewSelection, useSceneUi } from '../layout/SceneUi';
import { immortalTalentRank } from '../../data/ascension';
import { Action, JadeLedger, OneLine, SilkScroll } from '../system';
import '../../styles/scenes/cultivation.css';

const CombatLedger = lazy(() => import('../layout/CombatLedger').then((m) => ({ default: m.CombatLedger })));
const BuildChanges = lazy(() => import('./BuildChanges').then((m) => ({ default: m.BuildChanges })));
const MeridianTrial = lazy(() => import('./meridian/MeridianTrial'));
const DaoPathSheet = lazy(() => import('../modals/DaoBodySheet').then((m) => ({ default: m.DaoPathSheet })));

interface Cover {
  name: string;
  heart: string;
  count: number;
  verse: string;
}

/** 只翻卷首。每次吐纳更新时，不再翻阅整册。 */
function useCover(epoch: number, life: number) {
  const [cover, setCover] = useState<Cover>();
  useEffect(() => {
    let stopped = false;
    const archive = import('../../engine/meridianDao/archive');
    const refresh = async () => {
      try {
        const { readMeridianCover, heartDescription } = await archive;
        if (stopped) return;
        const page = readMeridianCover(useGameStore.getState());
        setCover(page.name ? { ...page, verse: heartDescription(page.heart) } : undefined);
      } catch {
        if (!stopped) setCover(undefined);
      }
    };
    void refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('wendao:meridian-book', refresh);
    return () => {
      stopped = true;
      window.removeEventListener('storage', refresh);
      window.removeEventListener('wendao:meridian-book', refresh);
    };
  }, [epoch, life]);
  return cover;
}

type MeridianLayer = 'small' | 'regular' | 'extraordinary';

const STAT_LABELS: Partial<Record<StatId, string>> = {
  qiPerSec: '聚气',
  swordDamage: '飞剑伤害',
  swordCount: '飞剑数量',
  swordAttackSpeed: '飞剑攻速',
  critChance: '暴击率',
  spiritPerSec: '神识恢复',
  spiritMax: '神识上限',
  alchemyQualityBonus: '丹药品质',
  thunderDamageMultiplier: '落雷伤害',
  dropRateMultiplier: '寻珍掉率',
};

const LAYERS = [
  ['small', '小周天'],
  ['regular', '十二正经'],
  ['extraordinary', '奇经八脉'],
] as const;

const ROUTES = [
  ['sword', '飞剑更快，能穿甲'],
  ['gathering', '灵气、神识回得快'],
  ['body', '气血更多，少受伤'],
  ['thunder', '雷更强，神通蓄得快'],
] as const;

function describeModifier({ stat, bucket, value }: StatModifier): string {
  const percentage = bucket === 'additive' || stat === 'critChance' || stat === 'alchemyQualityBonus';
  const perSecond = bucket === 'flat' && (stat === 'spiritPerSec' || stat === 'qiPerSec');
  const amount = percentage ? `+${Math.round(value * 100)}%` : bucket === 'more' ? `×${value}` : `+${value}`;
  return `${STAT_LABELS[stat] ?? '修为'} ${amount}${perSecond ? '/秒' : ''}`;
}

export function MeridianPanel({
  onBreakthrough,
  onGuide,
}: {
  onBreakthrough: () => void;
  onGuide: (route: QuestRoute) => void;
}) {
  const state = useGameStore();
  const cover = useCover(state.saveEpoch, state.reincarnationCount);
  const [entry, setEntry] = useState<'trials' | 'journal' | null>(null);
  const closeEntry = useCallback(() => setEntry(null), []);
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const income = nextSecondQi(state, stats.qiPerSec);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const goal = cultivationGoal(state, stats.caveQiPerSec, cave);
  const overview = () => openSheet(pathRealm(state.realmIndex) ? 'shell:dao-paths' : 'shell:gates');
  const canBreakthrough = goal.ready;
  const overflowQi = overflowQiAmount(state);
  const reveal = meridianDisclosure(state);
  const showTemper = reveal.temper || guide?.anchor === 'meridian-temper';

  const available = availableAcupoints(state);
  const [initialLayer] = useState<MeridianLayer>(available[0]?.group ?? 'small');
  const [activeLayer, setLayer] = useViewSelection<MeridianLayer>('pulse-layer', initialLayer);
  const [lastOpening, setLastOpening] = useState('');
  const [jumpStamp, setJumpStamp] = useState<{ key: number; seal: string; title: string; delta: string } | null>(null);
  const jumpSeq = useRef(0);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const prevRealmRef = useRef({
    realmIndex: state.realmIndex,
    realmSubStage: state.realmSubStage,
    income,
    atk: stats.swordDamage,
  });

  const triggerJumpStamp = useCallback((seal: string, title: string, delta: string) => {
    const key = ++jumpSeq.current;
    setJumpStamp({ key, seal, title, delta });
  }, []);

  useEffect(() => {
    if (!jumpStamp) return;
    const timer = window.setTimeout(() => setJumpStamp(null), 2400);
    return () => window.clearTimeout(timer);
  }, [jumpStamp]);

  const realmDisplay = isGreaterPass(state.realmIndex)
    ? realmStageDisplay(realm.name, state.realmSubStage)
    : { name: state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name };

  useEffect(() => {
    const prev = prevRealmRef.current;
    const steppedUp =
      state.realmIndex > prev.realmIndex ||
      (state.realmIndex === prev.realmIndex && state.realmSubStage > prev.realmSubStage);
    if (steppedUp && !state.tribulationResult) {
      const dAtk = Math.round(stats.swordDamage - prev.atk);
      const dQi = income - prev.income;
      const parts: string[] = [];
      if (dAtk > 0) parts.push(`攻势 +${formatNumber(dAtk)}`);
      if (dQi >= 0.1) parts.push(`聚气 +${dQi < 10 ? dQi.toFixed(1) : formatNumber(dQi)}/秒`);
      const stageTitle = realmDisplay.badge ? `${realmDisplay.name} · ${realmDisplay.badge}` : realmDisplay.name;
      triggerJumpStamp('破境', stageTitle, parts.join(' · ') || '境界稳固，气海扩容');
      inkSynth.playBreakthrough();
    }
    prevRealmRef.current = {
      realmIndex: state.realmIndex,
      realmSubStage: state.realmSubStage,
      income,
      atk: stats.swordDamage,
    };
  }, [
    state.realmIndex,
    state.realmSubStage,
    state.tribulationResult,
    stats.swordDamage,
    income,
    realmDisplay.name,
    realmDisplay.badge,
    triggerJumpStamp,
  ]);

  const qiGate = goal.gates.find((g) => g.id === 'qi');
  const qiTarget = Math.max(1, qiGate?.required ?? realm.qiCap);
  const qiProgress = Math.min(100, Math.floor((state.qi / qiTarget) * 100));
  const metGateCount = goal.gates.filter((g) => g.current >= g.required).length;
  const nearBreakthrough =
    !canBreakthrough &&
    !!nextRealm &&
    (qiProgress >= 85 || (goal.gates.length > 0 && metGateCount >= goal.gates.length - 1 && qiProgress >= 65));

  const automatic = state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0;
  useEffect(() => {
    if (!lastOpening) return;
    const timer = window.setTimeout(() => setLastOpening(''), 2400);
    return () => window.clearTimeout(timer);
  }, [lastOpening]);

  const [focused, setFocused] = useViewSelection<string | null>('pulse-point', null);
  const [temperNote, setTemperNote] = useState<string | null>(null);
  const temperNoteTimeout = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(temperNoteTimeout.current), []);

  const regularAllowed = regularMeridiansUnlocked(state);
  const extraAllowed = extraordinaryMeridiansUnlocked(state);
  const target = ALL_MERIDIANS.find((n) => 'meridian-' + n.id === guide?.anchor);
  const guidedLayer =
    target?.group ??
    (target || guide?.anchor === 'meridian-map'
      ? 'small'
      : guide?.anchor === 'meridian-regular'
        ? 'regular'
        : guide?.anchor === 'meridian-extraordinary'
          ? 'extraordinary'
          : null);

  useEffect(() => {
    if (!guidedLayer) return;
    setLayer(guidedLayer);
    setFocused(target?.id ?? null);
    setLastOpening('');
  }, [guide, guidedLayer, target]);

  const showExtraTab = reveal.extraordinary || activeLayer === 'extraordinary';
  const showRegularTab = reveal.regular || showExtraTab || activeLayer === 'regular';
  const layerAllowed = activeLayer === 'small' || (activeLayer === 'regular' ? regularAllowed : extraAllowed);

  const visibleNodes =
    activeLayer === 'regular'
      ? REGULAR_MERIDIANS
      : activeLayer === 'extraordinary'
        ? EXTRAORDINARY_MERIDIANS
        : MERIDIAN_NODES;
  const selectableNodes = visibleNodes.filter((n) => n.id !== 'dantian');
  const unlocked = new Set(state.unlockedMeridians);
  const inspected =
    visibleNodes.find((n) => n.id === focused) ??
    visibleNodes.find((n) => canUnlockMeridian(state, n)) ??
    visibleNodes.find((n) => !unlocked.has(n.id) && n.parents.every((id) => unlocked.has(id))) ??
    visibleNodes.find((n) => !unlocked.has(n.id)) ??
    visibleNodes[visibleNodes.length - 1];

  const firstMissing = inspected.parents.find((id) => !unlocked.has(id));
  let firstBlock = ALL_MERIDIANS.find((n) => n.id === firstMissing);
  while (firstBlock) {
    const parent = firstBlock.parents.find((id) => !unlocked.has(id));
    if (!parent) break;
    firstBlock = ALL_MERIDIANS.find((n) => n.id === parent)!;
  }
  const blocker = firstBlock;
  const cycleOpen = unlocked.has('small_cycle');
  const greatCycleOpen = unlocked.has('great_cycle');
  const canPrepareRoute = extraAllowed && state.carriedProofId === 'meridian_innate';
  const showRoutes = reveal.routes || guide?.anchor === 'meridian-routes';
  const routeAllowed = state.realmIndex >= 5 && extraAllowed;
  const allRoutes = singularityActive(state, 'meridian_innate');
  const showOverclock = extraAllowed || reveal.extraordinary || guide?.anchor === 'meridian-overclock';
  const overclockLevel = state.meridianOverclockLevel;
  const overclockCost = meridianOverclockCost(overclockLevel, state);
  const currOverclock = meridianOverclockAttributes(state);
  const nextOverclock = meridianOverclockAttributes({ ...state, meridianOverclockLevel: overclockLevel + 1 });
  const canOverclock =
    extraAllowed && cycleOpen && state.qi >= overclockCost.qi && state.spirit >= overclockCost.spirit;
  const focusAttrKey =
    state.meridianFlowFocus === 'qi' ? 'qiPower' : state.meridianFlowFocus === 'sword' ? 'swordDao' : 'spiritSense';
  const focusAttrLabel = ATTRIBUTE_LABELS[focusAttrKey];

  function handleOverclock() {
    if (state.overclockMeridian()) {
      inkSynth.playChime(4);
    }
  }

  function flashTemper(note: string) {
    window.clearTimeout(temperNoteTimeout.current);
    setTemperNote(note);
    temperNoteTimeout.current = window.setTimeout(() => setTemperNote(null), 1800);
  }

  function handleDirectTemper() {
    const next = previewTemper(state, 1);
    if (!next) return flashTemper('这回没能淬体，灵气还在。');
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    const dq = after.qiPower.value - before.qiPower.value;
    const dp = after.physique.value - before.physique.value;
    const gainText = (name: string, n: number) =>
      n >= 0.05 ? name + ' +' + (n < 10 ? n.toFixed(1) : formatNumber(n)) : '';
    flashTemper([gainText('灵力', dq), gainText('根骨', dp)].filter(Boolean).join(' · ') || '溢灵已化为淬体经验');
  }

  function handleSelectRoute(routeId: GreaterMeridianRoute) {
    if (!routeAllowed || allRoutes) return;
    if (!greatCycleOpen && !canPrepareRoute) {
      setLayer('extraordinary');
      setFocused(null);
      closeSheet();
      return;
    }
    const next = (state.greaterMeridianRoute ?? state.daoEvidence.selectedMeridianRoute) === routeId ? null : routeId;
    if (state.setGreaterMeridianRoute(next)) inkSynth.playChime(3);
  }

  const projected =
    inspected && canUnlockMeridian(state, inspected)
      ? { ...state, qi: state.qi - inspected.qiCost, unlockedMeridians: [...state.unlockedMeridians, inspected.id] }
      : null;
  const preview =
    projected && sheet === 'meridian:map'
      ? nextSecondQi(projected, computeDerivedStats(projected, cave).qiPerSec)
      : null;

  function openPoint() {
    if (!projected) return;
    const afterStats = computeDerivedStats(projected, cave);
    const dQi = nextSecondQi(projected, afterStats.qiPerSec) - income;
    const dAtk = Math.round(afterStats.swordDamage - stats.swordDamage);
    const dSpirit = Math.round(afterStats.spiritMax - stats.spiritMax);
    witnessPoint(inspected.id, () => state.unlockMeridian(inspected.id));
    setFocused(null);
    // Same-frame breakthrough re-read from authoritative store state (05 §5.2)
    const fresh = useGameStore.getState();
    const freshCave = evaluateGameCave(fresh);
    const freshStats = computeDerivedStats(fresh, freshCave);
    const freshGoal = cultivationGoal(fresh, freshStats.caveQiPerSec, freshCave);
    setLastOpening(
      `${inspected.name}已通 · 花费 ${formatNumber(inspected.qiCost)} 灵气${freshGoal.ready ? ' · 可破境' : ''}`,
    );
    const jumpParts: string[] = [];
    if (dQi >= 0.05) jumpParts.push(`聚气 +${dQi < 10 ? dQi.toFixed(1) : formatNumber(dQi)}/秒`);
    if (dAtk > 0) jumpParts.push(`攻势 +${formatNumber(dAtk)}`);
    if (dSpirit > 0) jumpParts.push(`神识 +${formatNumber(dSpirit)}`);
    triggerJumpStamp(
      inspected.id.endsWith('_cycle') ? '周天' : '通脉',
      `${inspected.name}已通`,
      jumpParts.join(' · ') || benefit,
    );
    if (inspected.id.endsWith('_cycle')) inkSynth.playBreakthrough();
  }

  const alreadyOpen = unlocked.has(inspected.id);
  const physique =
    inspected.id === 'mingmen' && layerAllowed
      ? (alreadyOpen ? stats : projected && computeDerivedStats(projected, cave))?.attributes.physique.sources.find(
          (source) => source.label === inspected.name,
        )?.value
      : undefined;
  const benefit =
    physique
      ? `根骨 +${formatNumber(physique)}`
      : inspected.modifiers.map(describeModifier).join(' · ') ||
        (inspected.id === 'mingmen' ? '增强根骨' : inspected.description);
  const nextLayer = !focused && alreadyOpen && activeLayer === 'regular' && extraAllowed && !greatCycleOpen;
  const gateTier = activeLayer === 'regular' ? 1 : 2;
  const layerNeeds = gateTier === 1 ? '炼气圆满、脉道一阶' : '筑基、脉道二阶';
  const layerHint = alreadyOpen ? '已通 · ' + layerNeeds + '生效' : layerNeeds + '可冲';
  const points = {
    small: [
      [50, 80],
      [20, 64],
      [22, 36],
      [50, 56],
      [50, 32],
      [80, 64],
      [78, 36],
      [48, 12],
      [80, 14],
    ],
    regular: [
      [20, 62],
      [26, 36],
      [80, 62],
      [74, 36],
      [50, 34],
      [50, 12],
    ],
    extraordinary: [
      [50, 54],
      [26, 36],
      [74, 36],
      [50, 12],
    ],
  }[activeLayer];
  const gain = meditationGain(state, stats.qiPerSec);

  function handleNodeKeyDown(event: KeyboardEvent<HTMLButtonElement>, nodeId: string) {
    const idx = selectableNodes.findIndex((n) => n.id === nodeId);
    if (idx < 0) return;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (idx + 1) % selectableNodes.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (idx - 1 + selectableNodes.length) % selectableNodes.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = selectableNodes.length - 1;
    } else if (event.key === 'Enter') {
      // Enter selects & reads node cleanly without deducting qi (05 §5.2)
      event.preventDefault();
      setFocused(nodeId);
      setLastOpening('');
      return;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const nextNode = selectableNodes[nextIndex];
      setFocused(nextNode.id);
      setLastOpening('');
      nodeRefs.current.get(nextNode.id)?.focus({ preventScroll: true });
    }
  }

  const layerButtons = (details: boolean) =>
    LAYERS.map(([id, label]) => {
      if (id === 'regular' && !showRegularTab && !(details && regularAllowed)) return null;
      if (id === 'extraordinary' && !showExtraTab && !(details && extraAllowed)) return null;
      return (
        <Action
          key={id}
          tone="secondary"
          size="compact"
          verb={label}
          pressed={activeLayer === id}
          dataAttrs={details ? { 'data-inner-switch': id } : { 'data-inner-layer': id }}
          onIntent={() => {
            inkSynth.playChime(1);
            setLayer(id);
            setFocused(null);
            setLastOpening('');
            if (details) closeSheet();
          }}
        />
      );
    });

  const flowControls = (withGuide: boolean) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }} role="group" aria-label="周天导流">
      {(
        [
          { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
          { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
          { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
        ] as const
      ).map(({ id, label, bonus, icon: Icon }) => (
        <Action
          key={id}
          tone="secondary"
          size="compact"
          icon={<Icon size={14} aria-hidden="true" />}
          verb={`${label} ${bonus}`}
          pressed={state.meridianFlowFocus === id}
          dataAttrs={withGuide ? { 'data-guide': `meridian-${id}` } : undefined}
          onIntent={() => state.setMeridianFlowFocus(id)}
        />
      ))}
    </div>
  );

  const primaryStatusText =
    temperNote || lastOpening
      ? temperNote ?? lastOpening
      : !layerAllowed
        ? layerHint
        : nextLayer
          ? '十二正经已通'
          : `${inspected.name} · ${benefit}`;

  return (
    <div className="wd-scroll-layout" data-ui="v16" data-scene="meridian">
      <div className="wd-meridian-backdrop" aria-hidden="true" />

      {/* Desktop Left Rail (256px): Layers, Flow Focus & Meridian Classics */}
      <aside className="wd-scroll-left" aria-label="脉道分卷与导流">
        {showRegularTab && (
          <div className="wd-rail-card" role="group" aria-label="切换经脉图">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>经脉图卷</span>
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              {layerButtons(false)}
            </div>
          </div>
        )}

        <div className="wd-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>周天导流</span>
          {flowControls(false)}
        </div>

        <div className="wd-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>脉修典藏</span>
          <button
            type="button"
            className="wd-rail-btn"
            data-inner-open="trials"
            aria-label="绝境六试"
            onClick={() => {
              inkSynth.play({ kind: 'unroll' });
              setEntry('trials');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
              <Moon size={16} aria-hidden="true" />
              <span>绝境六试</span>
            </span>
            <span className="wd-t1 wd-num">{cover ? `${cover.count}/6` : '试炼'}</span>
          </button>
          <button
            type="button"
            className="wd-rail-btn"
            data-inner-open="journal"
            aria-label={cover ? `脉修手记，${cover.heart}《${cover.name}》` : '脉修手记'}
            onClick={() => {
              inkSynth.play({ kind: 'unroll' });
              setEntry('journal');
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
              <BookOpen size={16} aria-hidden="true" />
              <span>脉修手记</span>
            </span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
          {showOverclock && (
            <button
              type="button"
              className="wd-rail-btn"
              data-inner-open="overclock"
              onClick={() => openSheet('meridian:overclock')}
            >
              <span>灵纹{overclockLevel > 0 ? ` · ${overclockLevel}重` : ''}</span>
              {canOverclock && <span className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>可注能</span>}
            </button>
          )}
          {showTemper && (
            <button
              type="button"
              className="wd-rail-btn"
              aria-disabled={!overflowQi}
              onClick={handleDirectTemper}
            >
              <span>溢灵淬体</span>
              <span className="wd-t1 wd-num">{overflowQi > 0 ? formatNumber(overflowQi) : '未溢'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Center Stage: Inner Landscape Meridian Map + Primary Action Band */}
      <div className="wd-scroll-center">
        <div
          className="wd-meridian-stage"
          data-layer={activeLayer}
          data-guide={
            activeLayer === 'small'
              ? 'meridian-map'
              : activeLayer === 'regular'
                ? 'meridian-regular'
                : 'meridian-extraordinary'
          }
        >
          <div className="wd-meridian-top-strip">
            {showRegularTab && (
              <div style={{ display: 'inline-flex', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }} role="group" aria-label="经脉层级">
                {layerButtons(false)}
              </div>
            )}
            {available.length > 0 && (
              <Action
                tone="secondary"
                size="compact"
                verb={`直达可冲 (${available.length})`}
                ariaLabel={`直达可冲穴位（${available.length}）`}
                onIntent={() => {
                  const node = available[0];
                  setLayer(node.group ?? 'small');
                  setFocused(node.id);
                  setLastOpening('');
                }}
              />
            )}
          </div>

          <div className="wd-meridian-canvas" role="region" aria-label="经脉脉道图">
            {jumpStamp && (
              <div key={jumpStamp.key} className="wd-meridian-jump-stamp">
                <OneLine kind="progress" value={`${jumpStamp.seal} · ${jumpStamp.title}`} reason={jumpStamp.delta} />
              </div>
            )}

            <svg className="wd-meridian-svg" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
              {visibleNodes.map((n, i) =>
                n.parents.map((id) => {
                  const [x, y] = points[i];
                  const [u, v] = points[visibleNodes.findIndex((p) => p.id === id)] ?? [50, 80];
                  const lit = unlocked.has(n.id);
                  const d = `M${u} ${v} Q${(x + u) / 2 + (x < 50 ? -5 : 5)} ${(y + v) / 2 + 4} ${x} ${y}`;
                  return (
                    <path
                      key={id + n.id}
                      className="wd-meridian-edge"
                      data-lit={lit ? 'true' : undefined}
                      data-main={n.branch === state.meridianFlowFocus ? 'true' : undefined}
                      d={d}
                    />
                  );
                }),
              )}
            </svg>

            <button
              type="button"
              className="wd-dantian-node wd-num"
              data-guide="dantian"
              data-charge={canBreakthrough ? 'ready' : nearBreakthrough ? 'near' : 'idle'}
              aria-label={`吐纳引气，增加 ${formatNumber(gain)} 灵气`}
              onClick={() => {
                inhaleOnce(state.manualMeditate);
              }}
            >
              <span>吐纳</span>
              <span className="wd-t1">
                {state.qi > 0 && state.qi < realm.qiCap * 0.01 ? '<1' : Math.floor((state.qi / realm.qiCap) * 100)}%
              </span>
            </button>

            {visibleNodes.map((node, i) =>
              node.id === 'dantian' ? null : (
                <button
                  key={node.id}
                  ref={(el) => {
                    if (el) nodeRefs.current.set(node.id, el);
                    else nodeRefs.current.delete(node.id);
                  }}
                  type="button"
                  className="wd-acupoint"
                  data-guide={target?.id === node.id && inspected.id === node.id && projected ? undefined : 'meridian-' + node.id}
                  style={{ left: points[i][0] + '%', top: points[i][1] + '%' }}
                  aria-pressed={node === inspected}
                  data-open={unlocked.has(node.id)}
                  data-ready={canUnlockMeridian(state, node)}
                  aria-label={
                    node.name +
                    (unlocked.has(node.id)
                      ? ' 已通'
                      : layerAllowed
                        ? ` 需 ${node.qiCost} 灵气`
                        : ' ' + layerNeeds + '可冲')
                  }
                  onKeyDown={(e) => handleNodeKeyDown(e, node.id)}
                  onClick={() => {
                    setFocused(node.id);
                    setLastOpening('');
                    inkSynth.playChime(2);
                  }}
                >
                  <span className="wd-acupoint-bead" aria-hidden="true">
                    {unlocked.has(node.id) ? '●' : canUnlockMeridian(state, node) ? '◎' : '○'}
                  </span>
                  <span className="wd-acupoint-label">{node.name}</span>
                </button>
              ),
            )}
          </div>

          <div className="wd-zen-status-slot">
            <OneLine
              kind={!layerAllowed ? 'blocker' : projected ? 'progress' : 'info'}
              value={primaryStatusText}
              reason={
                !alreadyOpen && layerAllowed && !blocker && inspected.qiCost > state.qi
                  ? `还差 ${formatNumber(Math.ceil(inspected.qiCost - state.qi))} 灵气`
                  : undefined
              }
              inspect={() => openSheet('meridian:map')}
              inspectLabel="查看经脉周天图详情"
            />
          </div>
        </div>

        {/* Mobile Secondary Strip (hidden on desktop where Left Rail owns these) */}
        <div className="wd-meridian-tools-mobile">
          {flowControls(true)}
          <Action
            tone="secondary"
            size="compact"
            icon={<Moon size={14} aria-hidden="true" />}
            verb="六试"
            dataAttrs={{ 'data-inner-open': 'trials' }}
            onIntent={() => {
              inkSynth.play({ kind: 'unroll' });
              setEntry('trials');
            }}
          />
          <Action
            tone="secondary"
            size="compact"
            icon={<BookOpen size={14} aria-hidden="true" />}
            verb="手记"
            dataAttrs={{ 'data-inner-open': 'journal' }}
            onIntent={() => {
              inkSynth.play({ kind: 'unroll' });
              setEntry('journal');
            }}
          />
          {showOverclock && (
            <Action
              tone="secondary"
              size="compact"
              verb={overclockLevel > 0 ? `灵纹 ${overclockLevel}` : '灵纹'}
              dataAttrs={{ 'data-inner-open': 'overclock' }}
              onIntent={() => openSheet('meridian:overclock')}
            />
          )}
          {showTemper && (
            <Action
              tone="secondary"
              size="compact"
              verb="淬体"
              state={overflowQi > 0 ? 'idle' : 'disabled'}
              dataAttrs={{ 'data-guide': 'meridian-temper' }}
              onIntent={handleDirectTemper}
            />
          )}
        </div>

        {/* Bottom 80px Action Band */}
        <div className="wd-cult-action-band">
          <Action
            tone="secondary"
            size="compact"
            verb={showRoutes ? '路线' : '详情'}
            dataAttrs={{ 'data-inner-open': 'map' }}
            onIntent={() => openSheet('meridian:map')}
          />

          {!layerAllowed ? (
            <div style={{ display: 'flex', justifyContent: 'center' }} data-ui="v15">
              <DaoGate id="meridian_innate" tier={gateTier} />
            </div>
          ) : nextLayer ? (
            <Action
              tone="battle"
              fullWidth
              verb="去冲奇经八脉"
              onIntent={() => {
                setLayer('extraordinary');
                setLastOpening('');
              }}
            />
          ) : blocker ? (
            <Action
              tone="secondary"
              fullWidth
              verb={`先通${blocker.name}`}
              onIntent={() => {
                setLayer(blocker.group ?? 'small');
                setFocused(blocker.id);
                setLastOpening('');
              }}
            />
          ) : (
            <Action
              tone={projected ? 'battle' : 'secondary'}
              fullWidth
              state={projected ? 'idle' : 'disabled'}
              verb={alreadyOpen ? `${inspected.name}已通` : `冲开${inspected.name}`}
              price={
                alreadyOpen
                  ? undefined
                  : projected
                    ? `耗 ${formatNumber(inspected.qiCost)} 灵气`
                    : `还差 ${formatNumber(Math.ceil(inspected.qiCost - state.qi))} 灵气`
              }
              dataAttrs={{
                'data-inner-act': 'unseal',
                'data-guide': target?.id === inspected.id && projected ? guide?.anchor : undefined,
              }}
              onIntent={openPoint}
            />
          )}

          {nextRealm ? (
            <Action
              tone={canBreakthrough ? 'rite' : 'secondary'}
              size="compact"
              verb={canBreakthrough ? '破境' : `${qiProgress}%`}
              ariaLabel={canBreakthrough ? '立即突破' : `破境进度 ${qiProgress}%`}
              dataAttrs={{
                'data-guide': 'breakthrough',
                'data-ready': String(canBreakthrough),
              }}
              onIntent={canBreakthrough && !goal.paths ? () => witness('breakthrough', '', onBreakthrough) : overview}
            />
          ) : (
            <Action tone="secondary" size="compact" verb="总览" onIntent={overview} />
          )}
        </div>
      </div>

      {/* Desktop Right Desk (320-384px): Selected Acupoint Inspector & Accessible Sequence List */}
      <aside className="wd-scroll-right" aria-label="穴位明细玉简">
        <JadeLedger
          mode="inline"
          subject={inspected.name}
          snapshot={`${realmDisplay.name} · 气海 ${formatNumber(state.qi)} / ${formatNumber(realm.qiCap)}`}
          sections={[
            {
              id: 'selected-node',
              title: '当前所选',
              content: (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2 wd-num">
                  <p>
                    <RichRuleText tone={layerAllowed ? 'gain' : 'plain'}>
                      <RichRuleText text={benefit} />
                    </RichRuleText>
                  </p>
                  {!layerAllowed ? (
                    <p style={{ color: 'var(--wd-loss)' }}>{layerHint}</p>
                  ) : blocker ? (
                    <p style={{ color: 'var(--wd-loss)' }}>前置未通：先通{blocker.name}</p>
                  ) : alreadyOpen ? (
                    <p style={{ color: 'var(--wd-jade)' }}>此穴已通</p>
                  ) : (
                    <p>
                      需 {formatNumber(inspected.qiCost)} 灵气 · 现有 {formatNumber(state.qi)}
                      {state.qi >= inspected.qiCost
                        ? ` · 冲后余 ${formatNumber(state.qi - inspected.qiCost)}`
                        : ` · 还差 ${formatNumber(Math.ceil(inspected.qiCost - state.qi))}`}
                    </p>
                  )}
                </div>
              ),
            },
            {
              id: 'sequence',
              title: '本卷穴位顺序',
              content: (
                <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }}>
                  {selectableNodes.map((node) => {
                    const isOpen = unlocked.has(node.id);
                    const isReady = canUnlockMeridian(state, node);
                    return (
                      <button
                        key={node.id}
                        type="button"
                        className="wd-rail-btn wd-num"
                        aria-pressed={node === inspected}
                        onClick={() => {
                          setFocused(node.id);
                          setLastOpening('');
                        }}
                      >
                        <span>{isOpen ? '● ' : isReady ? '◎ ' : '○ '}{node.name}</span>
                        <span className="wd-t1" style={{ color: isOpen ? 'var(--wd-jade)' : 'var(--wd-quiet)' }}>
                          {isOpen ? '已通' : `${formatNumber(node.qiCost)} 气`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ),
            },
          ]}
        />
      </aside>

      <Suspense fallback={<p className="wd-t2" role="status">凝神入境…</p>}>
        {entry && (
          <div data-ui="v15" style={{ display: 'contents' }}>
            <MeridianTrial initialView={entry} onClose={closeEntry} />
          </div>
        )}
        {sheet === 'shell:dao-paths' && (
          <div data-ui="v15" style={{ display: 'contents' }}>
            <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />
          </div>
        )}
      </Suspense>

      {sheet === 'meridian:map' && (
        <SilkScroll
          sheetId="meridian:map"
          title="经脉周天图"
          eyebrow={greatCycleOpen ? '大周天已成' : cycleOpen ? '小周天已通' : '三脉汇百会'}
          onClose={closeSheet}
          actions={
            <>
              {!showRoutes && <Action tone="secondary" size="compact" verb="道体" onIntent={() => openSheet('shell:daobody')} />}
              <Action tone="secondary" size="compact" verb="战力明细" onIntent={() => openSheet('meridian:ledger')} />
              <Action tone="secondary" size="compact" verb="破境条件" onIntent={overview} />
              <Action tone="battle" size="compact" verb="收起" onIntent={closeSheet} />
            </>
          }
        >
          <div id="meridian-detail" style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2 wd-num">
            <div>
              <strong>{inspected.name}</strong>{' '}
              {alreadyOpen ? '已通' : <>花费 {formatNumber(inspected.qiCost)} 灵气</>}
            </div>
            <div>
              <RichRuleText tone={layerAllowed ? 'gain' : 'plain'}>
                <RichRuleText text={benefit} />
              </RichRuleText>
            </div>
            {!layerAllowed ? (
              <div>{layerNeeds}{alreadyOpen ? '生效' : '可冲'}</div>
            ) : blocker ? (
              <div>先通{blocker.name}</div>
            ) : (
              !alreadyOpen &&
              inspected.qiCost > state.qi && (
                <div>还差 {formatNumber(Math.ceil(inspected.qiCost - state.qi))} 灵气</div>
              )
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-12)' }}>
              <span>
                每秒聚气 {income.toFixed(1)}
                {preview !== null && preview.toFixed(1) !== income.toFixed(1) && ` → ${preview.toFixed(1)}`}
              </span>
              <span>吐纳 +{formatNumber(gain)}</span>
              <span>气海 {formatNumber(state.qi)} / {formatNumber(realm.qiCap)}</span>
            </div>
          </div>

          {projected && (
            <div data-ui="v15">
              <JadePopover title="冲穴前后变化" trigger="查看冲穴前后变化">
                <Suspense fallback={<p>推演中…</p>}>
                  <BuildChanges state={state} patch={projected} />
                </Suspense>
              </JadePopover>
            </div>
          )}

          {(showRegularTab || regularAllowed) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }} role="group" aria-label="切换经脉图谱">
              {layerButtons(true)}
            </div>
          )}

          {automatic && <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>自动冲穴到小周天，命门往后自己选。</p>}

          {showRoutes && (
            <div
              style={{ display: 'grid', gap: 'var(--wd-space-8)' }}
              data-guide="meridian-routes"
              role="group"
              aria-label="大周天行气路线"
            >
              <strong className="wd-t2">大周天行气</strong>
              {allRoutes ? (
                <span className="wd-t1">四路同时生效</span>
              ) : !extraAllowed ? (
                <div data-ui="v15"><DaoGate id="meridian_innate" tier={2} /></div>
              ) : !routeAllowed ? (
                <span className="wd-t1">元婴后可换路</span>
              ) : !greatCycleOpen ? (
                <span className="wd-t1">{canPrepareRoute ? '先选一路，打通任督后生效' : '先打通任督，再选一路'}</span>
              ) : null}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--wd-space-8)' }}>
                {ROUTES.map(([id, effect]) => {
                  const info = GREATER_MERIDIAN_ROUTES[id];
                  const active = hasGreaterMeridianRoute(state, id);
                  const prepared = !greatCycleOpen && canPrepareRoute && state.daoEvidence.selectedMeridianRoute === id;
                  const proven = state.daoEvidence.usedMeridianRoutes?.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active || prepared}
                      disabled={allRoutes || !routeAllowed}
                      className="meridian-route-pill"
                      title={info.name}
                      onClick={() => handleSelectRoute(id)}
                    >
                      <span>
                        {info.name.replace(/行气$/, '')}
                        {prepared ? ' · 已选' : proven ? ' ✓' : ''}
                      </span>
                      <span className="wd-choice-sub">{effect}</span>
                    </button>
                  );
                })}
              </div>
              {routeAllowed && canPrepareRoute && state.daoEvidence.previousMeridianRoute && !allRoutes && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="换回上一路"
                  onIntent={() => handleSelectRoute(state.daoEvidence.previousMeridianRoute!)}
                />
              )}
            </div>
          )}

          {cover && (
            <div style={{ padding: 'var(--wd-space-8)', borderRadius: 'var(--wd-radius-small)', background: 'var(--wd-silk)' }}>
              <strong className="wd-t2">《{cover.name}》 · {cover.heart}</strong>
              <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{cover.verse}</p>
            </div>
          )}
        </SilkScroll>
      )}

      {sheet === 'meridian:overclock' && (
        <SilkScroll
          sheetId="meridian:overclock"
          title="经脉灵纹"
          eyebrow={`灵纹 ${overclockLevel} 重 · 主脉${focusAttrLabel}`}
          onClose={closeSheet}
          actions={
            <>
              {!extraAllowed ? (
                <span data-guide="meridian-overclock" data-ui="v15">
                  <DaoGate id="meridian_innate" tier={2} />
                </span>
              ) : cycleOpen ? (
                <Action
                  tone="rite"
                  size="compact"
                  verb={`注能至 ${overclockLevel + 1} 重`}
                  state={canOverclock ? 'idle' : 'disabled'}
                  dataAttrs={{ 'data-guide': 'meridian-overclock' }}
                  onIntent={handleOverclock}
                />
              ) : (
                <Action
                  tone="battle"
                  size="compact"
                  verb="先通小周天"
                  dataAttrs={{ 'data-guide': 'meridian-overclock' }}
                  onIntent={() => {
                    setLayer('small');
                    setFocused(null);
                    closeSheet();
                  }}
                />
              )}
              <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
            </>
          }
        >
          <p className="wd-t2">主脉涨得多，另两脉也跟着涨。</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--wd-space-8)' }} className="wd-num">
            {(
              [
                { key: 'qiPower', focus: 'qi', label: ATTRIBUTE_LABELS.qiPower },
                { key: 'swordDao', focus: 'sword', label: ATTRIBUTE_LABELS.swordDao },
                { key: 'spiritSense', focus: 'spirit', label: ATTRIBUTE_LABELS.spiritSense },
              ] as const
            ).map(({ key, focus, label }) => {
              const activeFocus = state.meridianFlowFocus === focus;
              const curr = currOverclock[key];
              const next = nextOverclock[key];
              return (
                <div
                  key={key}
                  style={{
                    padding: 'var(--wd-space-8)',
                    borderRadius: 'var(--wd-radius-small)',
                    border: activeFocus ? '2px solid var(--wd-jade)' : 'var(--wd-border) solid var(--wd-line-soft)',
                    background: 'var(--wd-silk)',
                  }}
                >
                  <div className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{label} · {activeFocus ? '主脉' : '辅脉'}</div>
                  <div className="wd-t3" style={{ fontWeight: 700 }}>+{Math.round(curr)} → +{Math.round(next)}</div>
                </div>
              );
            })}
          </div>
          {extraAllowed && cycleOpen && (
            <p className="wd-t2 wd-num">
              升一重花费 {overclockCost.qi.toLocaleString('zh-CN')} 灵气 · {overclockCost.spirit.toLocaleString('zh-CN')} 神识
            </p>
          )}
        </SilkScroll>
      )}

      {sheet === 'meridian:ledger' && (
        <SilkScroll sheetId="meridian:ledger" title="战力明细" onClose={closeSheet}>
          <div data-ui="v15">
            <Suspense fallback={<p>展卷中…</p>}>
              <CombatLedger stats={stats} />
            </Suspense>
          </div>
        </SilkScroll>
      )}
    </div>
  );
}
