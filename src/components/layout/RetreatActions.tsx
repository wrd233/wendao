import './retreatCase.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { RetreatSealIcon } from '../visuals/GameIcons';
import { inkSynth } from '../../audio/inkSynth';
import { RETREAT_INTENTS, SINK_CURVES } from '../../data/balance';
import { weaponReserve } from '../../engine/progressionEconomy/reserve';
import { REALMS, realmForState } from '../../data/realms';
import { evaluateGameCave } from '../../engine/caveGrid';
import { offlineEfficiencyCap } from '../../engine/offlineEngine';
import { checkExitReadiness } from '../../engine/offlineReturnEngine';
import { gateRoute, type QuestRoute } from '../../engine/questEngine';
import {
  bossInsightBonuses,
  buyBossInsight,
  canSetRetreatIntent,
  insightCost,
  leylineBonuses,
  sinkLevelCost,
  starDustBonuses,
  swordVaultBonuses,
  type LevelSink,
} from '../../engine/sinkEngine';
import { greaterBreakthroughGates } from '../../engine/tribulationEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { RetreatIntentId, SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { InkSheet } from '../modals/InkSheet';
import type { SceneSheet } from './sceneRouting';

const INTENT_SHORT_BONUS: Record<RetreatIntentId, string> = {
  breakthrough: '灵气 +25%',
  treasure: '扫荡 +35%',
  alchemy: '异变 +35%',
};

export function RetreatSealCase({
  onEnterScene,
  onGuide,
}: {
  onEnterScene: (system: SystemId) => void;
  onGuide: (route: QuestRoute) => void;
}) {
  const state = useGameStore();
  const [open, setOpen] = useState(false);
  const [recoilKey, setRecoilKey] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeIntent: RetreatIntentId = canSetRetreatIntent(state, state.retreatIntent)
    ? state.retreatIntent
    : 'breakthrough';
  const readiness = checkExitReadiness(state);
  const hasGap = readiness.targetSystem !== null;

  function chooseIntent(id: RetreatIntentId) {
    if (!canSetRetreatIntent(state, id)) return;
    state.setRetreatIntent(id);
    inkSynth.playChime(3);
    setRecoilKey((k) => k + 1);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`retreat-case ${open ? 'is-open' : ''}`} data-intent={activeIntent}>
      <button
        ref={triggerRef}
        key={recoilKey}
        type="button"
        className={`retreat-case-trigger ${recoilKey > 0 ? 'is-recoiling' : ''}`}
        data-intent={activeIntent}
        aria-expanded={open}
        aria-controls="retreat-seal-popover"
        aria-label={`闭关印匣：${RETREAT_INTENTS[activeIntent].name}${hasGap ? `，${readiness.label}` : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <RetreatSealIcon size={18} className="retreat-case-sigil" />
        <span className="retreat-case-name">闭关意向</span>
        {hasGap && <i className="retreat-case-dot" data-tone={readiness.tone} aria-hidden="true" />}
      </button>

      {open && (
        <div id="retreat-seal-popover" className="retreat-case-popover" role="dialog" aria-label="今夜闭关意向">
          <div className="retreat-case-head">
            <span>今夜闭关意向</span>
            <button
              type="button"
              className="retreat-case-close"
              aria-label="收起闭关印匣"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="retreat-case-seals" role="group" aria-label="闭关玉印">
            {(Object.keys(RETREAT_INTENTS) as RetreatIntentId[]).map((id, idx) => {
              const allowed = canSetRetreatIntent(state, id);
              return (
                <button
                  key={id}
                  type="button"
                  className="retreat-case-seal"
                  data-intent={id}
                  style={{ '--seal-i': idx } as CSSProperties}
                  aria-pressed={activeIntent === id}
                  disabled={!allowed}
                  title={RETREAT_INTENTS[id].hint}
                  onClick={() => chooseIntent(id)}
                >
                  <strong>{RETREAT_INTENTS[id].name}</strong>
                  <small>{INTENT_SHORT_BONUS[id]}</small>
                </button>
              );
            })}
          </div>
          <p className="retreat-readout">{state.saveStatus === 'ready' ? '离山前选定闭关所求' : '存档异常，请先备份'} · 归山时查看所得 · 满效 {offlineEfficiencyCap(state) / 3600} 小时
            {state.imprintedSweepWave > 0 && ` · 扫荡 ${state.imprintedSweepWave} 层`}</p>
          {readiness.targetSystem ? (
            <button
              type="button"
              className="retreat-case-readiness"
              data-tone={readiness.tone}
              onClick={() => {
                setOpen(false);
                if (readiness.guideTarget) {
                  onGuide({ system: readiness.targetSystem!, anchor: readiness.guideTarget, hint: '' });
                } else {
                  onEnterScene(readiness.targetSystem!);
                }
              }}
            >
              <i className="retreat-case-dot" data-tone={readiness.tone} aria-hidden="true" />
              <span>{readiness.label}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <div className="retreat-case-readiness is-ready" data-tone={readiness.tone}>
              <i className="retreat-case-dot" data-tone={readiness.tone} aria-hidden="true" />
              <span>{readiness.label}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SinkEmblem({ id }: { id: LevelSink }) {
  if (id === 'leyline') {
    return (
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
        <polygon points="24,4 38,10 44,24 38,38 24,44 10,38 4,24 10,10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
        <polygon points="24,10 34,14 38,24 34,34 24,38 14,34 10,24 14,14" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 2" />
        <circle cx="24" cy="24" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="24" cy="24" r="2.6" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'swordVault') {
    return (
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
        <circle cx="24" cy="24" r="19" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.5" />
        <path d="M24 7 L28 15 L26.5 31 L24 35 L21.5 31 L20 15 Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="16" y1="31" x2="32" y2="31" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="24" y1="31" x2="24" y2="41" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="18" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
      <ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(-28 24 24)" fill="none" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.65" />
      <ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(28 24 24)" fill="none" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
      <circle cx="24" cy="24" r="6" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
      <path d="M24 14 L25.5 22.5 L34 24 L25.5 25.5 L24 34 L22.5 25.5 L14 24 L22.5 22.5 Z" fill="currentColor" />
    </svg>
  );
}

export function LevelSinkSheet({ id, sheet }: { id: LevelSink; sheet: SceneSheet }) {
  const state = useGameStore();
  const [pulseKey, setPulseKey] = useState(0);
  const curve = SINK_CURVES[id];
  const level = state[curve.level];
  const balance = state[curve.currency];
  const price = sinkLevelCost(id, level);
  const title = id === 'leyline' ? '地脉温养' : id === 'swordVault' ? '剑匣蕴灵' : '星盘微悟';
  const currency = id === 'leyline' ? '灵石' : id === 'swordVault' ? '器魄' : '星辉';
  const tone = id === 'leyline' ? 'jade' : id === 'swordVault' ? 'gold' : 'violet';
  const multiplier = id === 'leyline' ? leylineBonuses : id === 'swordVault' ? swordVaultBonuses : starDustBonuses;
  const effect = (value: number) => (multiplier(value).might * 100 - 100).toFixed(1);
  const nextNode = (Math.floor(level / 5) + 1) * 5;
  const cycleProgress = level % 5;

  const primaryRow = id === 'leyline'
    ? {
        label: '洞府聚灵',
        before: `${formatNumber(evaluateGameCave(state).totalQiPerSec)}/秒`,
        after: `${formatNumber(evaluateGameCave({ ...state, leylineLevel: level + 1 }).totalQiPerSec)}/秒`,
      }
    : id === 'swordVault'
      ? {
          label: '器灵温养',
          before: `×${swordVaultBonuses(level).warmth.toFixed(3)}`,
          after: `×${swordVaultBonuses(level + 1).warmth.toFixed(3)}`,
        }
      : {
          label: '星宫效能',
          before: `×${starDustBonuses(level).effect.toFixed(3)}`,
          after: `×${starDustBonuses(level + 1).effect.toFixed(3)}`,
        };

  const leylineMilestone = id === 'leyline'
    ? ['灵田生长 +10%', '相邻相生 +6%', '异变率 +3 个百分点', '封核继承率 +2 个百分点'][nextNode / 5 - 1]
    : null;
  const milestoneNote = leylineMilestone ?? (id === 'leyline' ? '地脉共鸣铭阶' : id === 'swordVault' ? '剑匣共鸣铭阶' : '星辉共鸣铭阶');

  let fullMilestoneCost = 0;
  let affordableSteps = 0;
  let affordableCost = 0;
  let remaining = balance;
  for (let lv = level; lv < nextNode; lv++) {
    const stepCost = sinkLevelCost(id, lv);
    if (!Number.isSafeInteger(stepCost)) break;
    fullMilestoneCost += stepCost;
    if (remaining >= stepCost) {
      remaining -= stepCost;
      affordableCost += stepCost;
      affordableSteps++;
    } else {
      remaining = -1;
    }
  }
  const reserve = state.grandTowerScale !== 600 ? 0 : id === 'swordVault' ? weaponReserve(state)
    : id === 'leyline' ? realmForState(state).breakthroughReq.spiritStones ?? 0 : 0;
  const [confirmed, setConfirmed] = useState('');
  const confirmKey = (batch: boolean) => [id, level, batch ? affordableCost : price, reserve].join('/');
  const needsReserve = (cost: number) => reserve > 0 && balance >= cost && balance - cost < reserve;
  const stepsToNode = nextNode - level;
  const batchLabel = affordableSteps === 0 || affordableSteps === stepsToNode
    ? `升向第 ${nextNode} 重 · ${formatNumber(fullMilestoneCost)} ${currency}`
    : `连升 ${affordableSteps} 重 · ${formatNumber(affordableCost)} ${currency}`;

  function handleUpgrade(milestone: boolean) {
    if (needsReserve(milestone ? affordableCost : price) && confirmed !== confirmKey(milestone)) {
      setConfirmed(confirmKey(milestone));
      return;
    }
    setConfirmed('');
    state.investSink(id, milestone);
    if (useGameStore.getState()[curve.level] > level) {
      inkSynth.playChime(4);
      setPulseKey((k) => k + 1);
    }
  }

  return (
    <InkSheet id={sheet} title={title} eyebrow={`器物温养 · ${currency}`}>
      <div className="sink-altar" data-tone={tone}>
        <div className="sink-altar-head">
          <div className="sink-emblem-wrap">
            {pulseKey > 0 && <span key={pulseKey} className="sink-ink-pulse" aria-hidden="true" />}
            <SinkEmblem id={id} />
          </div>
          <div className="sink-altar-meta num-tabular">
            <strong>第 {level} 重</strong>
            <span>持有 {formatNumber(balance)} {currency}</span>
          </div>
        </div>

        <div className="sink-delta-grid num-tabular">
          <div className="sink-delta-row">
            <span>{primaryRow.label}</span>
            <div className="sink-delta-values">
              <small>{primaryRow.before}</small>
              <em aria-hidden="true">→</em>
              <strong>{primaryRow.after}</strong>
            </div>
          </div>
          <div className="sink-delta-row">
            <span>实战增益</span>
            <div className="sink-delta-values">
              <small>+{effect(level)}%</small>
              <em aria-hidden="true">→</em>
              <strong>+{effect(level + 1)}%</strong>
            </div>
          </div>
        </div>

        <div className="sink-milestone-box">
          <div className="sink-milestone-track" role="img" aria-label={`距离第 ${nextNode} 重还差 ${5 - cycleProgress} 重`}>
            {[0, 1, 2, 3, 4].map((index) => (
              <span
                key={index}
                className={`sink-bead ${index < cycleProgress ? 'is-lit' : ''} ${index === 4 ? 'is-capstone' : ''}`}
              />
            ))}
          </div>
          <p className="sink-milestone-caption num-tabular">
            <span>第 {nextNode} 重</span>
            <strong>{milestoneNote}</strong>
          </p>
        </div>

        {reserve > 0 && <small className="num-tabular">
          {id === 'swordVault' ? '主兵后续升至五星共需' : '本境冲关需'} {formatNumber(reserve)} {currency}
          {needsReserve(affordableCost) && affordableCost > 0 ? '，动用这笔储备需再点一次。' : '。'}
        </small>}
        <div className="sheet-actions sink-actions">
          <button
            type="button"
            className="ink-primary"
            disabled={balance < price}
            onClick={() => handleUpgrade(false)}
          >
            {confirmed === confirmKey(false) && needsReserve(price) ? '仍要升一重' : '升一重'} · {formatNumber(price)} {currency}
          </button>
          {id !== 'starDust' && (
            <button
              type="button"
              className="ink-action"
              disabled={balance < price}
              onClick={() => handleUpgrade(true)}
            >
              {confirmed === confirmKey(true) && needsReserve(affordableCost) ? '仍要' : ''}{batchLabel}
            </button>
          )}
        </div>
      </div>
    </InkSheet>
  );
}

export function BossInsight({ target, index }: { target: 'tower' | 'demon'; index: number }) {
  const state = useGameStore();
  const wave = target === 'tower' ? index : REALMS[state.realmIndex].breakthroughReq.minTowerWave;
  if (state.realmIndex < 2 || !wave) return null;
  const level = state.bossInsightLevels[target + ':' + index] ?? 0;
  const { breakBonus } = bossInsightBonuses(level, state.bossBreakStacks);
  return (
    <div className="sink-preview boss-insight-card">
      <div className="boss-insight-copy">
        <h3>识海破绽参悟 · {level}/3 重</h3>
        <p className="num-tabular">破阵剑意 {state.bossBreakStacks}/4 层 · 首段破定 +{Math.round(breakBonus * 100)}%</p>
      </div>
      <button
        type="button"
        className="ink-action"
        data-guide="tower-insight"
        disabled={!buyBossInsight(state, target, index)}
        onClick={() => state.studyBoss(target, index)}
      >
        {level >= 3 ? '参悟圆满' : `参悟一重 · ${formatNumber(insightCost(wave, level))} 神识`}
      </button>
    </div>
  );
}

export function GreaterGatePreview({ onGuide }: { onGuide: (route: QuestRoute) => void }) {
  const state = useGameStore();
  const missing = greaterBreakthroughGates(state).filter((gate) => gate.id !== 'qi' && gate.current < gate.required);
  const requiresMirror = state.realmIndex >= 3;
  if (!missing.length && !requiresMirror) return null;
  return (
    <section className="greater-preview" aria-label="大境终关预告">
      <h4 className="greater-preview-title">大境终关预告</h4>
      <div className="greater-preview-actions">
        {missing.map((gate) => (
          <button
            type="button"
            className="ink-action"
            key={gate.id}
            onClick={() => onGuide(gateRoute(state, gate))}
          >
            {gate.label} {gate.binary ? '待成' : `${formatNumber(gate.current)}/${formatNumber(gate.required)}`}{gate.unit}
          </button>
        ))}
        {requiresMirror && <span className="ink-tag">终关需亲斩守境心魔</span>}
      </div>
    </section>
  );
}
