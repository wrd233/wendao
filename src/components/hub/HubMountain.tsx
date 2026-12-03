import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Activity, ArrowRight, BookMarked, Backpack, Flame, Gem, Gift, Grid2X2, Hourglass, Landmark,
  Orbit, RotateCcw, ScrollText, Settings2, ShoppingBag, Sparkles, Sword, Swords,
  UsersRound, Zap, type LucideIcon,
} from 'lucide-react';
import { TOWER_BOSS_INTERVAL } from '../../data/gacha';
import { ARENA_UNLOCK_REALM } from '../../data/arena';
import { inkSynth } from '../../audio/inkSynth';
import { questRewardLabel, type MainQuestId } from '../../data/mainQuest';
import { immortalRankName, isGreaterPass, rankGateWave, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import type { cultivationGoal, gameAttention } from '../../engine/attentionEngine';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryEngine';
import { temperBody as previewTemper } from '../../engine/progressionEngine';
import { sideQuestView, storyChaptersView, type mainQuestView, type QuestRoute } from '../../engine/questEngine';
import { useGameStore } from '../../store/useGameStore';
import type { GameState, SystemId } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import type { SceneSheet } from '../layout/sceneRouting';
import { InkSheet } from '../modals/InkSheet';
import { useSceneUi } from '../layout/SceneUi';
import { DantianVessel } from '../visuals/DantianVessel';

interface LandmarkSpec {
  id: SystemId;
  label: string;
  altLabel?: (state: GameState) => string;
  icon: LucideIcon;
  x: number;
  y: number;
  reveal: (state: GameState) => boolean;
}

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
  if (val < 0.05) return '+0.1';
  return `+${val < 10 ? val.toFixed(1) : formatNumber(val)}`;
}

interface HubMountainProps {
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
  onClaimQuest: (id: MainQuestId) => boolean;
  onBreakthrough: () => void;
}

export function HubMountain({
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
  onClaimQuest,
  onBreakthrough,
}: HubMountainProps) {
  const state = useGameStore();
  const meditateRef = useRef<HTMLButtonElement>(null);
  const floatSeq = useRef(0);
  const [floats, setFloats] = useState<FloatingNote[]>([]);
  const [temperPulse, setTemperPulse] = useState(0);
  const { sheet } = useSceneUi();
  const [questSeal, setQuestSeal] = useState<{ id: MainQuestId; reward: string } | null>(null);

  const realm = getRealmByIndex(state.realmIndex);
  const realmDisplay = isGreaterPass(state.realmIndex)
    ? realmStageDisplay(realm.name, state.realmSubStage)
    : { name: state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name };
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const overflowQi = overflowQiAmount(state);
  const showTemper = state.qi >= realm.qiCap || state.bodyTemperExp > 0;
  const meditateGain = Math.max(6, stats.qiPerSec * 1.4);
  const showStones = state.spiritStones > 0 || state.bestTowerWave > 0 || state.realmIndex >= 1;
  const showDew = state.timeDew >= 1 || state.timeWarpRemainingSec > 0;
  const startedCultivating = state.qi > 0 || state.realmIndex > 0 || state.unlockedMeridians.length > 1;
  const reachedGates = goal.gates.filter((gate) => gate.current >= gate.required).length;
  const riteLabel = goal.minor ? '境内冲关' : goal.requiresAscension ? '飞升上界' : goal.requiresLightning ? '渡劫破境' : '凝气破境';

  const { blockedBossWave, currentWave, enabled } = state.towerAuto;
  const isTowerBoss = blockedBossWave !== null && blockedBossWave % TOWER_BOSS_INTERVAL === 0;
  const questSignal = quest?.ready || goal.ready || attention.daoReady || sideQuestView(state).some(({ ready }) => ready) ||
    storyChaptersView(state, cave).some(({ ready, choice, challengeReady }) => ready && !choice || challengeReady);
  const visibleLandmarks = HUB_LANDMARKS.filter(
    (item) => state.unlockedSystems.includes(item.id) && item.reveal(state),
  );

  useEffect(() => {
    if (!questSeal) return;
    const timer = window.setTimeout(() => setQuestSeal(null), 1900);
    return () => window.clearTimeout(timer);
  }, [questSeal]);

  function pushFloat(text: string, tone: 'qi' | 'gold') {
    const id = ++floatSeq.current;
    const dx = ((id % 5) - 2) * 14;
    setFloats((prev) => [...prev.slice(-4), { id, text, tone, dx }]);
    window.setTimeout(() => {
      setFloats((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  }

  function handleMeditate() {
    state.manualMeditate();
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

  function handleQuestClick() {
    if (!quest) return;
    if (quest.ready) {
      if (onClaimQuest(quest.step.id)) {
        inkSynth.playChime(5);
        setQuestSeal({ id: quest.step.id, reward: questRewardLabel(quest.step.reward) });
      }
      return;
    }
    if (quest.route) onGuide(quest.route);
  }

  const questText = questSeal
    ? `已成 · ${questSeal.reward}`
    : quest?.ready
      ? `领赏 · ${quest.step.title}`
      : quest?.lockedUntil
        ? `修至${quest.lockedUntil} · ${quest.step.title}`
        : quest?.route?.hint ?? quest?.step.title ?? '';

  function landmark(item: LandmarkSpec, stamp: boolean) {
    const Icon = item.icon;
    const signal = attention.landmarks[item.id] ?? attention.systems[item.id]?.[0];
    const needsRescue = state.rescueEvent?.source === item.id;
    const label = item.altLabel?.(state) ?? item.label;
    return (
      <button key={item.id} type="button"
        className={`${stamp ? 'hub-mountain-stamp' : 'hub-landmark'} ${signal ? 'is-focus' : ''} ${needsRescue ? 'is-rescue' : ''}`}
        style={stamp ? undefined : { '--lx': `${item.x}%`, '--ly': `${item.y}%` } as CSSProperties}
        onClick={() => needsRescue ? onOpenSheet('shell:rescue-duel') : onEnterScene(item.id)}
        title={signal ? `${label} · ${signal.label}` : label}>
        <span className="hub-landmark-icon" aria-hidden="true"><Icon size={16} /></span>
        <span className="hub-landmark-name">{label}</span>
        {signal && <i className="hub-landmark-dot is-focus" aria-hidden="true" />}
      </button>
    );
  }

  return (
    <section className="hub-mountain" aria-label="水墨仙山全景画卷">
      <img
        src="/art/hub-mountain.jpg"
        alt=""
        aria-hidden="true"
        className="hub-art-bg"
      />
      <div className="hub-mist-layer" aria-hidden="true" />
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
              灵气 <strong>{formatNumber(state.qi)}</strong>
              {stats.qiPerSec > 0 && <small>+{formatNumber(stats.qiPerSec)}/s</small>}
            </span>
            {showStones && (
              <span className="hub-res-item is-stones">
                <Gem size={12} aria-hidden="true" />
                <strong>{formatNumber(state.spiritStones)}</strong>
              </span>
            )}
            {showDew && (
              <button
                type="button"
                className={`hub-dew-chip ${canWarp ? 'is-ready' : ''}`}
                disabled={!canWarp}
                onClick={state.useTimeDewWarp}
                title="岁月凝露：开启 5× 流速 60 秒"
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
      </header>

      {/* Center plateau focus: Living Ink Dantian + Breakthrough Seal + Direct Temper Orb */}
      <div className="hub-dantian-anchor">
        {nextRealm && (goal.ready ? (
          <button
            type="button"
            data-guide="breakthrough"
            className={`hub-breakthrough-seal ${!quest?.ready ? 'glow-gold-ready' : ''}`}
            onClick={onBreakthrough}
            aria-label={goal.minor ? goal.title : `${riteLabel}，晋升 ${nextRealm.name}`}
          >
            <Zap size={14} aria-hidden="true" />
            <span>{riteLabel}</span>
          </button>
        ) : startedCultivating ? (
          <button
            type="button"
            data-guide="breakthrough"
            className="hub-gate-chip num-tabular"
            onClick={() => onOpenSheet('shell:gates')}
            aria-label={`破境条件 ${reachedGates}/${goal.gates.length}`}
          >
            破境 {reachedGates}/{goal.gates.length}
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

          <DantianVessel
            fill={state.qi / realm.qiCap}
            gain={meditateGain}
            ready={goal.ready}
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

      <nav className="hub-landmarks" aria-label="仙山境地">
        {visibleLandmarks.map((item) => landmark(item, false))}
      </nav>
      {sheet === 'shell:mountain-gates' && (
        <InkSheet id="shell:mountain-gates" title="游历山门">
          <nav className="hub-stamp-grid" aria-label="仙山境地">
            {visibleLandmarks.map((item) => landmark(item, true))}
          </nav>
        </InkSheet>
      )}

      <div className="hub-quest-dock">
        {blockedBossWave !== null && state.unlockedSystems.includes('combat') && (
          <button type="button" className="hub-tower-challenge" onClick={onTowerChallenge}>
            <span>锁妖塔第 {currentWave} 层挂材</span><strong>手打第 {blockedBossWave} 层{isTowerBoss ? '妖王' : ''} →</strong>
          </button>
        )}
        {(quest || questSeal) && (
          <button
            type="button"
            className={`hub-quest-slip ${quest?.ready ? 'is-ready glow-gold-ready' : ''} ${questSeal ? 'is-claimed' : ''}`}
            onClick={handleQuestClick}
            disabled={!quest && !!questSeal}
            aria-label={quest?.ready ? `领赏：${quest.step.title}` : questText}
          >
            {quest?.ready ? (
              <Sparkles size={14} aria-hidden="true" />
            ) : (
              <ScrollText size={14} aria-hidden="true" />
            )}
            <span>{questText}</span>
            {quest?.ready ? (
              <em className="hub-quest-spark" aria-hidden="true">✨</em>
            ) : !questSeal ? (
              <ArrowRight size={13} aria-hidden="true" />
            ) : null}
          </button>
        )}
      </div>
      {visibleLandmarks.length > 0 && (
        <button type="button" className="ink-action hub-travel-trigger" onClick={() => onOpenSheet('shell:mountain-gates')}>
          <Grid2X2 size={14} aria-hidden="true" />游历山门
        </button>
      )}
      <nav className="hub-fixed-dock" aria-label="灵犀坞">
        <button type="button" onClick={() => onOpenSheet('shell:daobody')}><Backpack size={17} aria-hidden="true" />行囊</button>
        {state.unlockedSystems.includes('gear') && (
          <button type="button" onClick={() => onEnterScene('gear')}><Sword size={17} aria-hidden="true" />藏剑阁</button>
        )}
        {state.unlockedSystems.includes('combat') && (
          <button type="button" onClick={() => onEnterScene('combat')}>
            <Swords size={17} aria-hidden="true" />锁妖塔
            {blockedBossWave !== null ? <small className="is-boss" title={isTowerBoss ? `破 ${blockedBossWave} 层妖王` : undefined}>破关 · {blockedBossWave}</small>
              : enabled && state.bestTowerWave > 0 ? <small>第 {currentWave} 层</small> : null}
          </button>
        )}
        {state.unlockedSystems.includes('cave') && (
          <button type="button" onClick={() => onEnterScene('cave')}><Grid2X2 size={17} aria-hidden="true" />洞府</button>
        )}
        <button type="button" onClick={() => onOpenSheet('shell:story')}>
          <BookMarked size={17} aria-hidden="true" />仙途录{questSignal && <i className="hub-landmark-dot is-focus" title="有待办" />}
        </button>
      </nav>
    </section>
  );
}
