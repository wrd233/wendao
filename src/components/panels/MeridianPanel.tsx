import { availableAcupoints } from '../../engine/attentionEngine';
import { RealmBadge } from '../visuals/Badges';
import { witness } from '../layout/lessonBridge';
import {openPoint as witnessPoint,inhaleOnce} from '../layout/lessonProof';
import type { QuestRoute } from '../../engine/questEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { RichRuleText } from '../glossary/RichRuleText';
import { meridianDisclosure } from '../../engine/cultivationDisclosure';
import { extraordinaryMeridiansUnlocked, regularMeridiansUnlocked } from '../../engine/progressionUnlocks';
import { singularityActive } from '../../data/singularities';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Droplets, Moon, Sparkles, Swords, Wind } from 'lucide-react';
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
import { JadePopover, PowerBadge, RedDotBadge } from '../gameUi';
import { battlePower } from '../../engine/arenaRules';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { canUnlockMeridian, hasGreaterMeridianRoute, meridianOverclockAttributes, meridianOverclockCost } from '../../engine/meridianEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { cultivationGoal, pathRealm } from '../../engine/attentionEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { StatId, StatModifier } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { immortalTalentRank } from '../../data/ascension';
import { InnerLandscape } from './meridian/InnerLandscape';

const CombatLedger = lazy(() => import('../layout/CombatLedger').then(m => ({ default: m.CombatLedger })));
const BuildChanges = lazy(() => import('./BuildChanges').then(m => ({ default: m.BuildChanges })));
const MeridianTrial = lazy(() => import('./meridian/MeridianTrial'));
const DaoPathSheet = lazy(() => import('../modals/DaoBodySheet').then(m => ({ default: m.DaoPathSheet })));

interface Cover { name: string; heart: string; count: number; verse: string }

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
  const [opening, setOpening] = useState('');
  const [breath, inhale] = useState(0);
  const [gained, setGained] = useState(0);
  const [jumpStamp, setJumpStamp] = useState<{ key: number; seal: string; title: string; delta: string } | null>(null);
  const jumpSeq = useRef(0);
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
  }, [state.realmIndex, state.realmSubStage, state.tribulationResult, stats.swordDamage, income, realmDisplay.name, realmDisplay.badge, triggerJumpStamp]);

  const qiGate = goal.gates.find((g) => g.id === 'qi');
  const qiTarget = Math.max(1, qiGate?.required ?? realm.qiCap);
  const qiProgress = Math.min(100, Math.floor((state.qi / qiTarget) * 100));
  const metGateCount = goal.gates.filter((g) => g.current >= g.required).length;
  const nearBreakthrough =
    !canBreakthrough &&
    !!nextRealm &&
    (qiProgress >= 85 || (goal.gates.length > 0 && metGateCount >= goal.gates.length - 1 && qiProgress >= 65));
  const stageSteps = isGreaterPass(state.realmIndex)
    ? realm.name.endsWith('圆满')
      ? (['一重', '二重', '极境'] as const)
      : (['初期', '中期', '圆满'] as const)
    : null;
  useEffect(() => {
    if (!breath) return;
    const timer = window.setTimeout(() => inhale(0), 850);
    return () => window.clearTimeout(timer);
  }, [breath]);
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
  const [ripple, showRipple] = useState({ point: '', turn: 0 });
  function touch(point: string) {
    showRipple(prev => ({ point, turn: prev.turn + 1 }));
  }
  function rippleAt(point: string) {
    return ripple.point === point && <i key={ripple.turn} className="inner-ripple" aria-hidden="true" />;
  }

  // 阶位只管初见。冲穴仍由原引擎判断；道阶碑引路和周天图都能提前翻到下一卷，
  // 否则会出现“先通任督才到三阶，先到三阶才看得见任督”的死结。
  const regularAllowed = regularMeridiansUnlocked(state);
  const extraAllowed = extraordinaryMeridiansUnlocked(state);
  const target = ALL_MERIDIANS.find(n => 'meridian-' + n.id === guide?.anchor);
  const guidedLayer = target?.group ?? (target || guide?.anchor === 'meridian-map' ? 'small'
    : guide?.anchor === 'meridian-regular' ? 'regular'
    : guide?.anchor === 'meridian-extraordinary' ? 'extraordinary' : null);
  useEffect(() => {
    if (!guidedLayer) return;
    setLayer(guidedLayer);
    setFocused(target?.id ?? null);
    setLastOpening('');
  }, [guide, guidedLayer, target]);

  const showExtraTab = reveal.extraordinary || activeLayer === 'extraordinary';
  const showRegularTab = reveal.regular || showExtraTab || activeLayer === 'regular';
  const layerAllowed = activeLayer === 'small' || (activeLayer === 'regular' ? regularAllowed : extraAllowed);
  const layerButtons = (details: boolean) => LAYERS.map(([id, label]) => {
    if (id === 'regular' && !showRegularTab && !(details && regularAllowed)) return null;
    if (id === 'extraordinary' && !showExtraTab && !(details && extraAllowed)) return null;
    return (
      <button key={id} type="button" data-inner-layer={details ? undefined : id} data-inner-switch={details ? id : undefined} aria-pressed={activeLayer === id} onClick={() => {
        inkSynth.playChime(1);
        setLayer(id);
        setFocused(null);
        setLastOpening('');
        if (details) closeSheet();
      }}>
        {label}
      </button>
    );
  });
  const visibleNodes =
    activeLayer === 'regular'
      ? REGULAR_MERIDIANS
      : activeLayer === 'extraordinary'
        ? EXTRAORDINARY_MERIDIANS
        : MERIDIAN_NODES;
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
      touch('rune');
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
    if (!next) return flashTemper('灵气装满后，多出的才能淬体');
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    touch('temper');
    inkSynth.playChime(4);
    const dq = after.qiPower.value - before.qiPower.value;
    const dp = after.physique.value - before.physique.value;
    const gain = (name: string, n: number) => n >= .05 ? name + ' +' + (n < 10 ? n.toFixed(1) : formatNumber(n)) : '';
    flashTemper([gain('灵力', dq), gain('根骨', dp)].filter(Boolean).join(' · ') || '溢灵已化为淬体经验');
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
    witnessPoint(inspected.id,()=>state.unlockMeridian(inspected.id));
    touch(inspected.id);
    setFocused(null);
    setOpening(inspected.id);
    setLastOpening(inspected.name + '已通 · 花费 ' + formatNumber(inspected.qiCost) + ' 灵气');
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
  // 命门只有根骨加成，取真实属性出处，不把旧说明当成数值。
  const physique = inspected.id === 'mingmen' && layerAllowed
    ? (alreadyOpen ? stats : projected && computeDerivedStats(projected, cave))?.attributes.physique.sources
      .find(source => source.label === inspected.name)?.value
    : undefined;
  const benefit = physique ? `根骨 +${formatNumber(physique)}`
    : inspected.modifiers.map(describeModifier).join(' · ') ||
      (inspected.id === 'mingmen' ? '增强根骨' : inspected.description);
  const nextLayer = !focused && alreadyOpen && activeLayer === 'regular' && extraAllowed && !greatCycleOpen;
  const gateTier = activeLayer === 'regular' ? 1 : 2;
  const layerNeeds = gateTier === 1 ? '炼气圆满、脉道一阶' : '筑基、脉道二阶';
  const layerHint = alreadyOpen ? '已通 · ' + layerNeeds + '生效' : layerNeeds + '可冲';
  const points = {
    small: [
      [50, 74],
      [22, 62],
      [30, 35],
      [50, 52],
      [50, 30],
      [78, 62],
      [70, 35],
      [50, 10],
      [79, 18],
    ],
    regular: [
      [19, 61],
      [30, 38],
      [81, 61],
      [70, 38],
      [50, 30],
      [50, 10],
    ],
    extraordinary: [
      [50, 51],
      [30, 38],
      [70, 38],
      [50, 10],
    ],
  }[activeLayer];
  const closed =
    activeLayer === 'small' ? cycleOpen : activeLayer === 'regular' ? unlocked.has('jueyin') : greatCycleOpen;
  const gain = meditationGain(state, stats.qiPerSec);
  const map = (
    <div className="pulse-space" data-layer={activeLayer} key={activeLayer}
      data-guide={activeLayer === 'small' ? 'meridian-map'
        : activeLayer === 'regular' ? 'meridian-regular' : 'meridian-extraordinary'}>
      <div
        className="body-art"
        data-flow={state.meridianFlowFocus}
        data-closed={closed}
        data-rank={state.realmIndex >= 8 ? 'heaven' : state.realmIndex >= 4 ? 'core' : 'earth'}
      >
        <InnerLandscape />
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          {closed && (
            <g className="inner-return">
              <path d="M50 10C14 6 -5 85 50 74C105 85 86 6 50 10" />
              <path className="return-qi" d="M50 10C14 6 -5 85 50 74C105 85 86 6 50 10" />
            </g>
          )}
          {visibleNodes.map((n, i) =>
            n.parents.map((id) => {
              const [x, y] = points[i];
              const [u, v] = points[visibleNodes.findIndex((p) => p.id === id)] ?? [50, 74];
              const lit = unlocked.has(n.id);
              const d = `M${u} ${v} Q${(x + u) / 2 + (x < 50 ? -5 : 5)} ${(y + v) / 2 + 4} ${x} ${y}`;
              return (
                <g
                  key={id + n.id}
                  className="vessel-line"
                  data-lit={lit}
                  data-main={n.branch === state.meridianFlowFocus}
                  data-fresh={opening === n.id && !!lastOpening}
                >
                  <path className="inner-riverbank" d={d} />
                  <path d={d} />
                  {lit && <path pathLength="1" d={d} />}
                </g>
              );
            }),
          )}
          {breath > 0 && (
            <path key={breath} className="inhale" pathLength="1" d="M-5 39Q-4 87 50 74M105 39Q104 87 50 74" />
          )}
        </svg>
        {state.realmIndex >= 4 && (
          <div className="inner-lotus" aria-hidden="true">
            {Array.from({ length: state.realmIndex >= 8 ? 9 : 5 }, (_, i) => (
              <i key={i} style={{ transform: `rotate(${(i - (state.realmIndex >= 8 ? 4 : 2)) * 23}deg)` }} />
            ))}
          </div>
        )}
        {breath > 0 && (
          <output className="qi-wisp" key={'gain' + breath}>
            +{formatNumber(gained)} 灵气
          </output>
        )}
        {jumpStamp && (
          <div key={jumpStamp.key} className="inner-jump-stamp" role="status" aria-live="polite">
            <strong className="inner-jump-seal">{jumpStamp.seal}</strong>
            <div className="inner-jump-copy">
              <b>{jumpStamp.title}</b>
              <span className="num-tabular">{jumpStamp.delta}</span>
            </div>
          </div>
        )}
        <button
          type="button"
          className="sea-core"
          data-guide="dantian"
          data-charge={canBreakthrough ? 'ready' : nearBreakthrough ? 'near' : 'idle'}
          aria-label={`吐纳引气，增加 ${formatNumber(gain)} 灵气`}
          onClick={() => {
            touch('sea');
            inhaleOnce(state.manualMeditate);
            setGained(useGameStore.getState().qi - state.qi);
            inhale((n) => n + 1);
          }}
        >
          {rippleAt('sea')}
          吐纳{' '}
          <small>
            {state.qi > 0 && state.qi < realm.qiCap * 0.01 ? '<1' : Math.floor((state.qi / realm.qiCap) * 100)}%
          </small>
        </button>
        {visibleNodes.map((node, i) =>
          node.id === 'dantian' ? null : (
            <button
              key={node.id}
              className="acupoint"
              data-fresh={opening === node.id && !!lastOpening}
              data-guide={target?.id === node.id && inspected.id === node.id && projected ? undefined : 'meridian-' + node.id}
              style={{ left: points[i][0] + '%', top: points[i][1] + '%' }}
              aria-pressed={node === inspected}
              data-open={unlocked.has(node.id)}
              data-root={node.parents.includes('dantian')}
              data-ready={canUnlockMeridian(state, node)}
              aria-label={node.name + (unlocked.has(node.id) ? ' 已通' : layerAllowed ? ` 需 ${node.qiCost} 灵气` : ' ' + layerNeeds + '可冲')}
              onClick={() => {
                if (node === inspected && projected) openPoint();
                else {
                  setFocused(node.id);
                  setLastOpening('');
                  touch(node.id);
                  inkSynth.playChime(2);
                }
              }}
            >
              <RedDotBadge show={available.includes(node)} compact />
              <i className="inner-stone" />
              {rippleAt(node.id)}
              <span>{node.name}</span>
            </button>
          ),
        )}
      </div>
    </div>
  );
  return (
    <SceneFrame
      variant="meridian"
      title="经脉气海"
      status={
        <>
          {available.length ? <button className="pulse-jump" aria-label={`直达可冲穴位（${available.length}）`} onClick={() => {
            const node = available[0];
            setLayer(node.group ?? 'small');
            setFocused(node.id);
            setLastOpening('');
          }}>直达可冲穴位 <RedDotBadge count={available.length} /></button> : <PowerBadge power={battlePower(stats)} compact />}
          <span className="ink-tag num-tabular">
            <Droplets size={13} aria-hidden="true" />
            {formatNumber(state.qi)}
          </span>
        </>
      }
      tools={
        <div className="flow-controls" role="group" aria-label="周天导流">
          {(
            [
              { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
              { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
              { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
            ] as const
          ).map(({ id, label, bonus, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-guide={`meridian-${id}`}
              className="flow-button"
              onClick={() => state.setMeridianFlowFocus(id)}
              aria-pressed={state.meridianFlowFocus === id}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
              <RichRuleText tone="number">{bonus}</RichRuleText>
            </button>
          ))}
        </div>
      }
    >
      <div className="inner-sea" data-first-road={!state.realmIndex && !state.reincarnationCount && !state.ascensionCount && !state.bestTowerWave && !state.towerInk.bouts && unlocked.size===2 && unlocked.has("qi_1") && !guide} data-first-point={!!target && unlocked.size === 1}>
        <div className="inner-poem" aria-hidden="true">
          <strong>内经图</strong>
          <span>{cover ? cover.heart + ' · ' + cover.name : '一身山水'}</span>
          <i>观</i>
        </div>
        <div
          className="inner-realm-strip"
          data-charge={canBreakthrough ? 'ready' : nearBreakthrough ? 'near' : 'idle'}
          aria-label={`当前境界 ${realmDisplay.name}${realmDisplay.badge ? ` ${realmDisplay.badge}` : ''}`}
        >
          <div className="inner-realm-head">
            <strong className="inner-realm-name">
              <RealmBadge index={state.realmIndex} size={24} />
              {realmDisplay.name}
              {realmDisplay.badge && <em>{realmDisplay.badge}</em>}
            </strong>
            {stageSteps ? (
              <ol className="inner-stage-beads" aria-label="本境小阶">
                {stageSteps.map((label, idx) => (
                  <li
                    key={label}
                    data-state={idx < state.realmSubStage ? 'done' : idx === state.realmSubStage ? 'current' : 'next'}
                  >
                    <i aria-hidden="true" />
                    <span>{label}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <span className="inner-realm-phase">{realm.stageLabel}</span>
            )}
            <span className="inner-realm-cue num-tabular">
              {canBreakthrough ? '可破境' : nearBreakthrough ? '临门一脚' : `${qiProgress}%`}
            </span>
          </div>
          <div className="inner-realm-meter" aria-hidden="true">
            <span style={{ width: `${qiProgress}%` }} />
          </div>
        </div>
        {showRegularTab && (
          <div className="inner-layers" role="group" aria-label="切换经脉图">
            {layerButtons(false)}
          </div>
        )}
        {map}
        <div className="pulse-read">
          <span role="status">
            {temperNote || lastOpening ? <RichRuleText text={temperNote ?? lastOpening} />
              : !layerAllowed ? layerHint
              : nextLayer ? '十二正经已通'
              : <RichRuleText tone="gain"><RichRuleText text={benefit} /></RichRuleText>}
          </span>
          <div className="pulse-choices">
            {!layerAllowed ? (
              <DaoGate id="meridian_innate" tier={gateTier} />
            ) : nextLayer ? (
              <button onClick={() => { setLayer('extraordinary'); setLastOpening(''); }}>
                去冲奇经八脉<ChevronRight size={14} aria-hidden="true" />
              </button>
            ) : blocker ? (
              <button
                onClick={() => {
                  setLayer(blocker.group ?? 'small');
                  setFocused(blocker.id);
                  setLastOpening('');
                }}
              >
                先通{blocker.name}
              </button>
            ) : (
              <button className={projected ? 'afk-btn-gem' : undefined} style={{ position: 'relative' }} data-inner-act="unseal" data-guide={target?.id === inspected.id && projected ? guide?.anchor : undefined} disabled={!projected} onClick={openPoint}>
                {alreadyOpen ? inspected.name + '已通' : projected ? (
                  <>冲开{inspected.name}（耗 {formatNumber(inspected.qiCost)} 灵气）</>
                ) : (
                  <>{inspected.name} · 还差 <RichRuleText tone="number">{formatNumber(Math.ceil(inspected.qiCost - state.qi))}</RichRuleText> 灵气</>
                )}
                <RedDotBadge show={!!projected} />
              </button>
            )}
            <button data-inner-open="map" onClick={() => openSheet('meridian:map')}>
              {showRoutes ? '路线详情' : '详情'}<ChevronRight size={14} aria-hidden="true" />
            </button>
            {state.realmIndex === 0 && state.bestTowerWave < 2 && unlocked.has('qi_1') && (
              <button data-first-climb onClick={() => onGuide({ system: "combat", anchor: 'tower-enter', hint: '闯过第 2 层' })}>
                去打锁妖塔
              </button>
            )}
          </div>
        </div>
        <div className="inner-books" data-signed={!!cover}>
          <button data-inner-open="trials" aria-label="绝境六试" onClick={() => {
            inkSynth.play({ kind: 'unroll' });
            setEntry('trials');
          }}>
            <Moon size={17} aria-hidden="true" />
            绝境六试
            <small>{cover ? '已过 ' + cover.count + ' / 6' : '试炼挑战'}</small>
          </button>
          <button data-inner-open="journal" aria-label={cover ? `脉修手记，${cover.heart}《${cover.name}》` : '脉修手记'} onClick={() => {
            inkSynth.play({ kind: 'unroll' });
            setEntry('journal');
          }}>
            <BookOpen size={17} aria-hidden="true" />
            脉修手记
            {cover && <small>{cover.heart} · 《{cover.name}》</small>}
          </button>
          {showRoutes && <button onClick={() => openSheet('shell:daobody')}>角色</button>}
          {showOverclock && (
            <button style={{ position: 'relative' }} data-inner-open="overclock" onClick={() => openSheet('meridian:overclock')}>
              灵纹{overclockLevel > 0 && <small>{overclockLevel} 重</small>}
              <RedDotBadge show={canOverclock} />
            </button>
          )}
          {showTemper && (
            <button style={{ position: 'relative' }} data-guide="meridian-temper" aria-disabled={!overflowQi} onClick={handleDirectTemper}
              title={overflowQi ? '用多出的 ' + formatNumber(overflowQi) + ' 灵气淬体' : '灵气装满后，多出的能用来淬体'}>
              {rippleAt('temper')}淬体
              <RedDotBadge show={overflowQi > 0} />
            </button>
          )}
          {nextRealm && (
            <button
              style={{ position: 'relative' }}
              data-guide="breakthrough"
              title={goal.title}
              data-ready={canBreakthrough}
              data-charge={canBreakthrough ? 'ready' : nearBreakthrough ? 'near' : 'idle'}
              onClick={canBreakthrough && !goal.paths ? () => witness('breakthrough','',onBreakthrough) : overview}
            >
              {canBreakthrough ? '立即突破' : '破境'}
              <em className="inner-break-badge num-tabular">
                {canBreakthrough ? '可突破' : nearBreakthrough ? '即将满' : `${qiProgress}%`}
              </em>
              <RedDotBadge show={canBreakthrough} />
            </button>
          )}
        </div>
      </div>
      <Suspense fallback={<p className="inner-fog" role="status">凝神入境…</p>}>
        {entry && <MeridianTrial initialView={entry} onClose={closeEntry} />}
        {sheet === 'shell:dao-paths' && <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />}
      </Suspense>
      {sheet === 'meridian:map' && (
        <InkSheet
          id="meridian:map"
          title="经脉周天图"
          eyebrow={greatCycleOpen ? '大周天已成' : cycleOpen ? '小周天已通' : '三脉汇百会'}
        >
          <div id="meridian-detail" className="meridian-reading">
            <div>
              <strong>{inspected.name}</strong>
              {alreadyOpen ? '已通' : <>花费 <RichRuleText tone="cost">{formatNumber(inspected.qiCost)} 灵气</RichRuleText></>}
            </div>
            <div><RichRuleText tone={layerAllowed ? 'gain' : 'plain'}><RichRuleText text={benefit} /></RichRuleText></div>
            {!layerAllowed ? <div>{layerNeeds}{alreadyOpen ? '生效' : '可冲'}</div>
              : blocker ? <div>先通{blocker.name}</div>
              : !alreadyOpen && inspected.qiCost > state.qi && (
                <div>还差 <RichRuleText tone="number">{formatNumber(Math.ceil(inspected.qiCost - state.qi))}</RichRuleText> 灵气</div>
              )}
            <div className="meridian-breath">
              <span>每秒聚气 <RichRuleText tone="number">{income.toFixed(1)}</RichRuleText>
                {preview !== null && preview.toFixed(1) !== income.toFixed(1) && (
                  <RichRuleText tone="gain"> → {preview.toFixed(1)}</RichRuleText>
                )}</span>
              <span>吐纳 <RichRuleText tone="number">+{formatNumber(gain)}</RichRuleText></span>
              <span>气海 <RichRuleText tone="number">{formatNumber(state.qi)} / {formatNumber(realm.qiCap)}</RichRuleText></span>
            </div>
          </div>
          {projected && (
            <div className="meridian-diff-trigger">
              <JadePopover title="冲穴前后变化" trigger="查看冲穴前后变化">
                <Suspense fallback={<p>推演中…</p>}>
                  <BuildChanges state={state} patch={projected} />
                </Suspense>
              </JadePopover>
            </div>
          )}
          {(showRegularTab || regularAllowed) && (
            <div className="pulse-choices" role="group" aria-label="切换经脉图谱">
              {layerButtons(true)}
            </div>
          )}
          <div className="inner-key">
            <span>未通</span><span>可冲</span><span>已通</span>
          </div>
          {automatic && <p>自动冲穴到小周天，命门往后自己选。</p>}
          {showRoutes && (
            <div className="meridian-route-bar" data-guide="meridian-routes" role="group" aria-label="大周天行气路线">
              <strong>大周天行气</strong>
              {allRoutes ? <span>四路同时生效</span>
                : !extraAllowed ? <DaoGate id="meridian_innate" tier={2} />
                : !routeAllowed ? <span>元婴后可换路</span>
                : !greatCycleOpen ? <span>{canPrepareRoute ? '先选一路，打通任督后生效' : '先打通任督，再选一路'}</span>
                : null}
              <div className="meridian-route-list">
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
                      className="meridian-route-pill" title={info.name}
                      onClick={() => handleSelectRoute(id)}
                    >
                      {info.name.replace(/行气$/, '')}
                      {prepared ? ' · 已选' : proven ? ' ✓' : ''}
                      <small><RichRuleText tone="gain">{effect}</RichRuleText></small>
                    </button>
                  );
                })}
              </div>
              {routeAllowed && canPrepareRoute && state.daoEvidence.previousMeridianRoute && !allRoutes && (
                <button type="button" onClick={() => handleSelectRoute(state.daoEvidence.previousMeridianRoute!)}>
                  换回上一路
                </button>
              )}
            </div>
          )}
          {cover && (
            <div className="inner-inscription">
              <strong>《{cover.name}》 · {cover.heart}</strong>
              <p>{cover.verse}</p>
            </div>
          )}
          <div className="pulse-choices">
            {!showRoutes && <button onClick={() => openSheet('shell:daobody')}>道体</button>}
            <button onClick={() => openSheet('meridian:ledger')}>战力明细</button>
            <button onClick={overview}>破境条件</button>
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:overclock' && (
        <InkSheet id="meridian:overclock" title="经脉灵纹" eyebrow={`灵纹 ${overclockLevel} 重 · 主脉${focusAttrLabel}`}>
          <p>主脉涨得多，另两脉也跟着涨。</p>
          <div className="overclock-attr-grid">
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
                <div key={key} className={`overclock-attr-card ${activeFocus ? 'is-focus' : ''}`}>
                  <header>
                    <strong>{label}</strong>
                    <span>{activeFocus ? '主脉' : '辅脉'}</span>
                  </header>
                  <div className="overclock-attr-val">
                    <b>+{Math.round(curr)}</b>
                    <em>→ +{Math.round(next)}</em>
                  </div>
                </div>
              );
            })}
          </div>
          {extraAllowed && cycleOpen && (
            <p>升一重花费 <RichRuleText tone="cost">{overclockCost.qi.toLocaleString('zh-CN')} 灵气 · {overclockCost.spirit.toLocaleString('zh-CN')} 神识</RichRuleText></p>
          )}
          <div className="sheet-actions">
            {!extraAllowed ? (
              <span data-guide="meridian-overclock"><DaoGate id="meridian_innate" tier={2} /></span>
            ) : cycleOpen ? (
              <button
                type="button"
                className="ink-primary"
                data-guide="meridian-overclock"
                disabled={!canOverclock}
                onClick={handleOverclock}
              >
                {rippleAt('rune')}
                注能至{overclockLevel + 1}重
              </button>
            ) : (
              <button
                type="button"
                className="ink-primary"
                data-guide="meridian-overclock"
                onClick={() => {
                  setLayer('small');
                  setFocused(null);
                  closeSheet();
                }}
              >
                先通小周天
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:ledger' && (
        <InkSheet id="meridian:ledger" title="战力明细">
          <Suspense fallback={<p>展卷中…</p>}>
            <CombatLedger stats={stats} />
          </Suspense>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
