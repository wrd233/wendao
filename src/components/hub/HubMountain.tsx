import { GlossaryButton } from '../glossary/GlossaryButton';
import { hasLivesMail } from '../../engine/chronicle/livesClock';
import { shouldLightTiandao } from '../../engine/chronicle/tiandaoRead';
import '../chronicle/StoryLamp.css';
import { greaterBreakthroughGates } from '../../engine/tribulationEngine';
import { daoSheetId } from '../layout/SingularityEntry';
import { daoTierStatus } from '../../engine/daoLadderEngine';
import { DAO_LADDER } from '../../data/daoLadder';
import { MERIDIAN_NODES } from '../../data/meridians';
import { prestigeBreakdown } from '../../engine/prestigeEngine';
import { lazy, Suspense, useRef, useState, type CSSProperties } from 'react';
import {
  Activity, Eye, ArrowRight, BookMarked, Backpack, Flame, Gem, Gift, Grid2X2, Hourglass, Landmark,
  Orbit, RotateCcw, ScrollText, Settings2, ShoppingBag, Sparkles, Sword, Swords,
  UsersRound, Zap, type LucideIcon,
} from 'lucide-react';
import { towerWorldLimit, towerWorldLimitHint } from '../../engine/combat/runRules';
import { towerChallengeLabel, towerPowerBlock } from '../../engine/towerAutoEngine';
import { ARENA_UNLOCK_REALM } from '../../data/arena';
import { inkSynth } from '../../audio/inkSynth';
import { questRewardLabel } from '../../data/mainQuest';
import { immortalRankName, isGreaterPass, rankGateWave, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { pathRealm, type cultivationGoal, type gameAttention } from '../../engine/attentionEngine';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { meditationGain, nextSecondQi, retreatQiAllowance, temperBody as previewTemper } from '../../engine/progressionEngine';
import { sideQuestView, storyChaptersView, type mainQuestView, type QuestRoute } from '../../engine/questEngine';
import type { useWorldStore as useGameStore } from '../../store/worldStore';
import type { GameState, SystemId } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import type { SceneSheet } from '../layout/sceneRouting';
import { InkSheet } from '../modals/InkSheet';
import { useSceneUi } from '../layout/SceneUi';
import { CueText } from '../visuals/CueText';
import { CloudSeat, Peak, MountainAir, landscapes } from './CloudSeat';

const StoryHub = lazy(() => import('../chronicle/StoryHub'));
const ChronicleBook = lazy(() => import('../chronicle/ChronicleBook'));
const DaoPathSheet = lazy(() => import('../modals/DaoBodySheet').then(m => ({ default: m.DaoPathSheet })));
const RetreatSealCase = lazy(() => import('../layout/RetreatActions').then(m => ({ default: m.RetreatSealCase })));

interface LandmarkSpec {
  id: SystemId;
  label: string;
  altLabel?: (state: GameState) => string;
  icon: LucideIcon;
  x: number;
  y: number;
  reveal: (state: GameState) => boolean;
}

const ROUTES: [string, SystemId[]][] = [
  ['修身', ['meridian','talents','school','laws']],
  ['经营', ['alchemy','market','clones','sect']],
  ['历练', ['arena','refining','codex','prestige']],
];

const HUB_LANDMARKS: readonly LandmarkSpec[] = [
  {
    id: 'meridian',
    label: '经脉气海',
    icon: Activity,
    x: 22,
    y: 44,
    reveal: (s) => s.qi >= 18 || s.unlockedMeridians.length > 1 || s.realmIndex > 0 || s.reincarnationCount > 0 || !!s.mainQuest.meditate,
  },
  {
    id: 'arena',
    label: '论道台',
    icon: Swords,
    x: 80,
    y: 46,
    reveal: (s) => s.realmIndex >= ARENA_UNLOCK_REALM,
  },
  {
    id: 'market',
    label: '万宝仙坊',
    icon: ShoppingBag,
    x: 78,
    y: 62,
    reveal: () => true,
  },
  {
    id: 'talents',
    label: '问道星盘',
    icon: Sparkles,
    x: 36,
    y: 20,
    reveal: () => true,
  },
  {
    id: 'school',
    label: '天下名门',
    icon: ScrollText,
    x: 76,
    y: 30,
    reveal: () => true,
  },
  {
    id: 'alchemy',
    label: '控火丹房',
    icon: Flame,
    x: 20,
    y: 62,
    reveal: () => true,
  },
  {
    id: 'clones',
    label: '元婴分身',
    icon: UsersRound,
    x: 50,
    y: 16,
    reveal: () => true,
  },
  {
    id: 'prestige',
    label: '轮回台',
    altLabel: (s) => (s.unlockedSystems.includes('laws') ? '轮回飞升' : '轮回台'),
    icon: RotateCcw,
    x: 50,
    y: 26,
    reveal: () => true,
  },
  {
    id: 'sect',
    label: '开宗立派',
    altLabel: (s) => s.sect.name ?? '开宗立派',
    icon: Landmark,
    x: 14,
    y: 28,
    reveal: () => true,
  },
  {
    id: 'refining',
    label: '引雷台',
    icon: Zap,
    x: 64,
    y: 20,
    reveal: () => true,
  },
  {
    id: 'laws',
    label: '天道法则',
    icon: Orbit,
    x: 66,
    y: 32,
    reveal: () => true,
  },
  {
    id: 'codex',
    label: '万象仙录',
    icon: BookMarked,
    x: 84,
    y: 74,
    reveal: (s) => s.discoveredCodex.length > 3 || s.bestTowerWave > 0 || s.reincarnationCount > 0,
  },
];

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
  onOpenSheet: (sheet: SceneSheet) => void;
  onGuide: (route: QuestRoute) => void;
  onBreakthrough: () => void;
}

export function HubMountain({
  state,
  cave,
  stats,
  goal,
  quest,
  attention,
  pendingChests,
  pendingPicks,
  canWarp,
  onTowerChallenge,
  onEnterScene,
  onOpenSheet,
  onGuide,
  onBreakthrough,
}: HubMountainProps) {
  const meditateRef = useRef<HTMLButtonElement>(null);
  const floatSeq = useRef(0);
  const [watching, setWatching] = useState(false);
  const [breath, setBreath] = useState(0);
  const lastBreath = useRef(-Infinity);
  const [floats, setFloats] = useState<FloatingNote[]>([]);
  const [temperPulse, setTemperPulse] = useState(0);
  const { sheet, tracking, closeSheet } = useSceneUi();
  const lit = hasLivesMail(state) || shouldLightTiandao(state);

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
  const riteLabel = goal.minor ? '境内冲关' : goal.requiresAscension ? '飞升上界' : goal.requiresLightning ? '渡劫破境' : '凝气破境';

  const { currentWave, enabled } = state.towerAuto;
  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  const atWorldLimit = state.bestTowerWave >= worldLimit;
  const powerBlock = towerPowerBlock(state.towerAuto, state.bestTowerWave, worldLimit);
  const questSignal = tracking === 'main' && (quest?.ready || goal.ready || attention.daoReady || sideQuestView(state).some(({ ready }) => ready) ||
    storyChaptersView(state, cave).some(({ ready, choice, challengeReady }) => ready && !choice || challengeReady));
  const visibleLandmarks = HUB_LANDMARKS.filter(
    (item) => state.unlockedSystems.includes(item.id) && item.reveal(state),
  );

  function pushFloat(text: string, tone: 'qi' | 'gold') {
    const id = ++floatSeq.current;
    const dx = ((id % 5) - 2) * 14;
    setFloats((prev) => [...prev.slice(-1), { id, text, tone, dx }]);
    window.setTimeout(() => {
      setFloats((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  }

  function handleMeditate() {
    state.manualMeditate();
    const now = performance.now();
    if (now - lastBreath.current > 850) {
      lastBreath.current = now;
      setBreath(n => n + 1);
    }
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
    const dq = after.qiPower.value - before.qiPower.value;
    const dp = after.physique.value - before.physique.value;
    pushFloat(`灵力 ${formatAttrDelta(dq)} · 根骨 ${formatAttrDelta(dp)}`, 'gold');
  }

  function trackedGoal(): [string, string, () => void] | null {
    switch (tracking) {
      case 'off': return null;
      case 'gates': return [goal.title, goal.ready ? '已就绪 · 查看条件' : `已成 ${reachedGates}/${goal.gates.length} · 查看缺项`, overview];
      case 'combat': return [`锁妖塔 · 已过 ${state.bestTowerWave} 层`, powerBlock ? towerChallengeLabel(powerBlock.wave, powerBlock.ratio) : '入塔试剑 · 取灵石与器魄', () => powerBlock ? onTowerChallenge() : onEnterScene('combat')];
      case 'gear': return ['锤炼法宝 · 器魄 ' + formatNumber(state.relicEssence), '对照兵形与主修', () => onGuide({ system:'gear', anchor:'gear-inspect', hint:'检视法宝' })];
      case 'sect': return [state.sect.name || '开山立宗', `弟子 ${state.sect.disciples.length} · 已占 ${state.sect.controlledVeins.length} 脉`, () => onEnterScene('sect')];
      case 'prestige': return ['推演传承', `本世可得道果 ${prestigeBreakdown(state).fruits}`, () => onEnterScene('prestige')];
      case 'dao': {
        const id = state.trackedDaoId;
        if (!id) break;
        const { detail, ready, tier, canExam } = daoTierStatus(state, id);
        const need = detail?.checklist.find(item => !item.met);
        return [`${DAO_LADDER[id].name} · ${detail?.title ?? '圆满'}`, ready ? '实证已齐 · 去破壁' : canExam ? '挑战考官' :
          !detail ? `已至 ${tier} 阶` : !detail.realmMet ? `修至${detail.minRealmName}` : need ? `${need.label} ${formatNumber(need.current)}/${formatNumber(need.required)}` : '查看准入条件', () => onOpenSheet(daoSheetId(id))];
      }
    }
    if (!quest) return null;
    const { step, route, current, required, ready, lockedUntil } = quest;
    const reward = questRewardLabel(step.reward);
    if (ready) return [step.title, canWarp ? '凝露将满 · 用一滴加速' : '凝露将满 · 奖励暂存', () => { if (canWarp) state.useTimeDewWarp(); else onOpenSheet('shell:dispatch'); }];
    if (!route) return null;
    const act = route.anchor === 'dantian' ? handleMeditate : () => onGuide(route);
    if (step.id === 'first_meridian') {
      const first = MERIDIAN_NODES.find(n => n.id === 'qi_1')!;
      return [`冲开${first.name} · ${Math.min(first.qiCost, Math.floor(state.qi))}/${first.qiCost}`, route.anchor === 'dantian'
        ? `吐纳 +${formatNumber(meditateGain)} · 冲穴后自动聚气更快` : '灵气已足 · 去冲穴', act];
    }
    const progress = required > 1 ? ` ${formatNumber(current)}/${formatNumber(required)}` : '';
    return [step.title + progress, `${lockedUntil ? '修至' + lockedUntil : route.hint} · ${reward}`, act];
  }
  const pursuit = trackedGoal();
  const missing = goal.gates.find(g => g.current < g.required);
  const gap = missing?.id === 'dao-proof' ? '三印择一' : missing ? `${missing.label}还差${formatNumber(missing.required - missing.current)}${missing.unit ?? ''}` : '';
  const [arrival] = useState(state.qi);
  const gained = state.qi - arrival;
  const peaks = [
    ['combat', '锁妖塔', 82, 44], ['cave', '洞府', 18, 61], ['gear', '藏剑阁', 77, 65],
  ] as const;

  function landmark(item: LandmarkSpec, stamp: boolean) {
    const Icon = item.icon;
    const signal = tracking === 'main' && (attention.landmarks[item.id] ?? attention.systems[item.id]?.[0]);
    const needsRescue = state.rescueEvent?.source === item.id;
    const label = item.altLabel?.(state) ?? item.label;
    return (
      <button key={item.id} type="button" data-hub-entry={stamp ? undefined : item.id}
        className={`${stamp ? 'hub-mountain-stamp' : 'hub-landmark'} ${signal ? 'is-focus' : ''} ${needsRescue ? 'is-rescue' : ''}`}
        style={stamp ? undefined : { '--lx': `${item.x}%`, '--ly': `${item.y}%` } as CSSProperties}
        onClick={() => needsRescue ? onOpenSheet('shell:rescue-duel') : onEnterScene(item.id)}
        title={signal ? `${label} · ${signal.label}` : label}>
        {!stamp && <Peak kind={item.id}/>}
        <span className="hub-landmark-icon" aria-hidden="true"><Icon size={16} /></span>
        <span className="hub-landmark-name">{label}</span>
        {signal && <i className="hub-landmark-dot is-focus" aria-hidden="true" />}
      </button>
    );
  }

  return (
    <section className="hub-mountain" onLoadCapture={event => {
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
      <div className="hub-vignette" aria-hidden="true" />
      {/* Top corners: minimal floating ink HUD */}
      <header className="hub-hud-top">
        <div className="hub-corner-left">
          <button
            type="button"
            className="hub-realm-seal"
            onClick={() => onOpenSheet('shell:daobody')}
            aria-label={`打开道体玉简，当前 ${realmDisplay.name}${realmDisplay.badge ? ` · ${realmDisplay.badge}` : ''}`}
          >
            <span className="hub-seal-stamp" aria-hidden="true">道</span>
            <strong className="realm-name">{realmDisplay.name}</strong>
            {realmDisplay.badge && <span className="ink-tag">{realmDisplay.badge}</span>}
            {state.reincarnationCount > 0 && (
              <span className="hub-life-tag num-tabular">第{state.reincarnationCount + 1}世</span>
            )}
          </button>

          <div className="hub-resources num-tabular" aria-label="核心灵资">
            <span className={`hub-res-item ${overflowQi > 0 ? 'is-overflow' : ''}`}>
              <GlossaryButton id="spiritQi" term="灵气" /> <strong>{formatNumber(state.qi)}</strong>
              {stats.qiPerSec > 0 && <small>+{formatNumber(nextSecondQi(state, stats.qiPerSec))}/s</small>}
            </span>
            {showStones && (
              <button className="hub-res-item is-stones" aria-label="灵石 · 查看来源与用途" onClick={() => onOpenSheet('shell:daobody')}>
                <Gem size={12} aria-hidden="true" />
                <strong>{formatNumber(state.spiritStones)}</strong>
              </button>
            )}
            {showDew && (
              <button
                type="button"
                className={`hub-dew-chip ${canWarp ? 'is-ready' : ''}`}
                disabled={!canWarp}
                onClick={state.useTimeDewWarp}
                title={`每滴加速 900 秒 · 本境还可补灵 ${formatNumber(Math.max(0, retreatQiAllowance(state) - state.retreatBonusQi))}`}
                aria-label={`岁月凝露 ${Math.floor(state.timeDew)} 滴`}
              >
                <Hourglass size={12} aria-hidden="true" />
                {state.timeWarpRemainingSec > 0
                  ? `${Math.ceil(state.timeWarpRemainingSec)}s`
                  : Math.floor(state.timeDew)}
              </button>
            )}
          </div>
        </div>

        <div className="hub-corner-right">
          {pendingPicks > 0 ? (
            <button
              type="button"
              className="hub-circle-seal is-gold"
              onClick={() => onOpenSheet('shell:curated')}
              aria-label={`天机择宝，待择 ${pendingPicks} 匣`}
              title="天机择宝 · 三选一"
            >
              <Sparkles size={16} aria-hidden="true" />
              <span className="hub-seal-count num-tabular">{pendingPicks}</span>
            </button>
          ) : pendingChests > 0 ? (
            <button
              type="button"
              className="hub-circle-seal is-gold"
              onClick={() => onOpenSheet('shell:chests')}
              aria-label={`长生岁华匣，待开 ${pendingChests} 匣`}
              title="开启长生岁华匣"
            >
              <Gift size={16} aria-hidden="true" />
              <span className="hub-seal-count num-tabular">{pendingChests}</span>
            </button>
          ) : null}

          <button
            type="button"
            className="hub-circle-seal"
            onClick={() => onOpenSheet('shell:dispatch')}
            aria-label="玉简传书"
            title="玉简传书"
          >
            <ScrollText size={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="hub-circle-seal"
            onClick={() => onOpenSheet('shell:save')}
            aria-label="存档与设置"
            title="存档与设置"
          >
            <Settings2 size={16} aria-hidden="true" />
          </button>
        </div>
        <nav className="story-lamp" aria-label="故人与往事">
          <button type="button" data-story="lamp" data-lit={lit} onClick={() => onOpenSheet('shell:letters')}
            aria-label={lit ? '飞鸿信灯 · 有来信或故人可访' : '飞鸿信灯 · 亲传与故人'}>
            <svg aria-hidden="true" width="22" height="35" viewBox="0 0 24 38" fill="none" stroke="currentColor">
              <path d="M12 1v7M6 8h12M4 11h16l-2 12H6ZM8 26h8m-4 0v9m-2-5-1 6m5-6 1 6" strokeLinecap="round" />
              <path className="story-wick" d="M7 13h10l-1.5 8h-7Z" fill="currentColor" stroke="none" />
            </svg>
            飞鸿
          </button>
          <button type="button" data-story="book" onClick={() => onOpenSheet('shell:chronicle')}>长生录</button>
        </nav>
      </header>
      <Suspense fallback={null}>
        {sheet === 'shell:chronicle' && <ChronicleBook onClose={closeSheet} onStory={() => onOpenSheet('shell:tiandao-letter')} />}
        {(sheet === 'shell:letters' || sheet === 'shell:tiandao-letter') && <StoryHub openLetter={sheet === 'shell:tiandao-letter'} />}
      </Suspense>

      <div className="hub-dantian-anchor">
        {nextRealm && (goal.ready ? (
          <button
            type="button"
            data-guide="breakthrough"
            className={`hub-breakthrough-seal ${!quest?.ready ? 'glow-gold-ready' : ''}`}
            onClick={opensPaths && !goal.minor ? overview : onBreakthrough}
            aria-label={goal.minor ? goal.title : `${riteLabel}，晋升 ${nextRealm.name}`}
          >
            <Zap size={14} aria-hidden="true" />
            <span>{riteLabel}</span>
          </button>
        ) : startedCultivating ? (
          <button
            type="button"
            data-guide="breakthrough"
            className={`hub-gate-chip num-tabular ${hasGreaterHint ? 'has-greater-hint' : ''}`}
            onClick={overview}
            title={hasGreaterHint ? '查看境内与大境终关条件' : '查看破境条件'}
            aria-label={`破境条件 ${reachedGates}/${goal.gates.length} ${gap}`}
          >
            <span>破境 {reachedGates}/{goal.gates.length}{gap && ' · ' + gap}</span>
            {hasGreaterHint && <i className="hub-gate-pip" aria-hidden="true" />}
          </button>
        ) : null)}

        {state.realmIndex === IMMORTAL_REALM_INDEX && (
          <button className="ink-action hub-gate-chip" onClick={() => {
            if (state.immortalRank < 5 && state.abyssBestWave >= rankGateWave(state.immortalRank + 1)) onOpenSheet('shell:rank-duel');
            else onOpenSheet('shell:gates');
          }}>上界仙阶</button>
        )}
        <div className="hub-dantian-core">
          {temperPulse > 0 && <span key={temperPulse} className="hub-temper-shockwave" aria-hidden="true" />}

          <CloudSeat state={state} breath={breath}
            fill={state.qi / realm.qiCap}
            gain={meditateGain}
            buttonRef={meditateRef}
            onMeditate={handleMeditate}
          />

          {showTemper && (
            <button
              type="button"
              className="hub-temper-orb"
              disabled={overflowQi <= 0}
              onClick={handleTemper}
              title={overflowQi > 0 ? `吸入 ${formatNumber(overflowQi)} 溢灵，提升灵力与根骨` : '等待溢灵'}
              aria-label={overflowQi > 0 ? `灵力淬体，吸入 ${formatNumber(overflowQi)} 溢灵` : '灵力淬体，等待溢灵'}
            >
              <Flame size={16} aria-hidden="true" />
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

      {tracking !== 'off' && gained > 0 && <small className="seat-growth num-tabular">归山以来 · 灵气净增 {formatNumber(gained)}</small>}
      <nav className="hub-landmarks" aria-label="仙山境地">
        {visibleLandmarks.filter(item => item.id === 'meridian').map(item => landmark(item, false))}
        {peaks.map(([id, label, x, y]) => state.unlockedSystems.includes(id) &&
          <button key={id} data-hub-entry={id} className={`hub-landmark peak-${id}`} style={{'--lx': x+'%', '--ly': y+'%'} as CSSProperties}
            onClick={() => onEnterScene(id)}><Peak kind={id}/><span>{label}</span></button>)}
      </nav>
      {sheet === 'shell:dao-paths' && (
        <Suspense fallback={<span role="status">展开破境总览…</span>}>
          <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />
        </Suspense>
      )}
      {sheet === 'shell:mountain-gates' && (
        <InkSheet id="shell:mountain-gates" title="游历山门">
          {ROUTES.map(([title,ids]) => {
            const places = visibleLandmarks.filter(item => ids.includes(item.id));
            return places.length > 0 && <nav className="mountain-routes" key={title} aria-label={title}>
              <h3>{title}</h3>
              {places.map(item => landmark(item,true))}
            </nav>;
          })}
        </InkSheet>
      )}

      <div className="hub-quest-dock">
        {pursuit && <button type="button" data-hub-entry="quest" className="hub-quest-slip" onClick={pursuit[2]}>
          <ScrollText size={16} aria-hidden="true" />
          <span><b>{pursuit[0]}</b><small><CueText text={pursuit[1]} /></small></span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>}
      </div>
      <div className="hub-side-rail">
        {tracking === 'off' && <button className="hub-circle-seal summit-watch" type="button"
          title="静观仙山 · 轻触或 Esc 返回" aria-label={watching ? '结束静观' : '静观仙山'}
          aria-pressed={watching} onClick={() => setWatching(!watching)}
          onKeyDown={event => { if (event.key === 'Escape') setWatching(false); }}>
          <Eye size={17} aria-hidden="true"/>
        </button>}
        {(state.realmIndex > 0 || state.bestTowerWave >= 1) && (
          <Suspense fallback={<span className="retreat-case" aria-hidden="true"/>}>
            <RetreatSealCase onEnterScene={onEnterScene} onGuide={onGuide} />
          </Suspense>
        )}
        {visibleLandmarks.length > 0 && (
          <button type="button" data-hub-entry="gates" className="ink-action hub-travel-trigger" onClick={() => onOpenSheet('shell:mountain-gates')}>
            <Grid2X2 size={14} aria-hidden="true" />游历山门
          </button>
        )}
      </div>
      <nav className="hub-fixed-dock" aria-label="灵犀坞">
        <button type="button" onClick={() => onOpenSheet('shell:daobody')}><Backpack size={17} aria-hidden="true" />行囊</button>
        {state.unlockedSystems.includes('gear') && (
          <button type="button" data-hub-entry="dock-gear" onClick={() => onEnterScene('gear')}><Sword size={17} aria-hidden="true" />藏剑阁</button>
        )}
        {state.unlockedSystems.includes('combat') && (
          <button type="button" data-hub-entry="dock-combat" onClick={() => onEnterScene('combat')}
            aria-label={powerBlock ? `锁妖塔 · ${towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}` : undefined}>
            <Swords size={17} aria-hidden="true" />锁妖塔
            {atWorldLimit ? <small title={towerWorldLimitHint(worldLimit)}>界域封顶</small>
              : powerBlock ? <small className="is-boss" title={towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}>破关 {powerBlock.wave} · {Math.round(powerBlock.ratio * 100)}%</small>
              : enabled && state.bestTowerWave > 0 ? <small>第 {currentWave} 层</small> : null}
          </button>
        )}
        {state.unlockedSystems.includes('cave') && (
          <button type="button" data-hub-entry="dock-cave" onClick={() => onEnterScene('cave')}><Grid2X2 size={17} aria-hidden="true" />洞府</button>
        )}
        <button type="button" onClick={() => onOpenSheet('shell:story')}>
          <BookMarked size={17} aria-hidden="true" />仙途录{questSignal && <i className="hub-landmark-dot is-focus" title="有待办" />}
        </button>
      </nav>
    </section>
  );
}
