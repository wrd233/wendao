import './gatheringCoffer.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { CuratedStarIcon, TimeDewIcon } from '../visuals/GameIcons';
import { cofferIconAsset, starIconAsset } from '../../data/towerEcology';
import { emitJuiceFly } from '../gameUi/GameJuice';
import { inkSynth } from '../../audio/inkSynth';
import { OFFLINE_ECONOMY } from '../../data/balance';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../../data/longevity';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { nextSecondQi } from '../../engine/progressionEngine';
import { pickSmartNextAction } from '../../engine/smartNextAction';
import { towerIncome } from '../../engine/towerProgress';
import type { useWorldStore as useGameStore } from '../../store/worldStore';
import type { SystemId } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import type { SceneSheet } from '../layout/sceneRouting';

interface GatheringCofferProps {
  state: ReturnType<typeof useGameStore.getState>;
  cave: CaveEvalSummary;
  stats: DerivedStats;
  pendingChests: number;
  pendingPicks: number;
  canWarp: boolean;
  /** 炼气期静默模式：无待开宝箱时不抢夺主行动条的唯一鎏金焦点。 */
  quiet?: boolean;
  sessionQi: number;
  sessionStones: number;
  onTemper: () => void;
  onBreakthrough: () => void;
  onEnterScene: (system: SystemId) => void;
  onOpenSheet: (sheet: SceneSheet) => void;
}

export function GatheringCoffer({
  state,
  cave,
  stats,
  pendingChests,
  pendingPicks,
  canWarp,
  quiet = false,
  sessionQi,
  sessionStones,
  onTemper,
  onBreakthrough,
  onEnterScene,
  onOpenSheet,
}: GatheringCofferProps) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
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

  const qiPerSec = nextSecondQi(state, stats.qiPerSec);
  const sweepWave = Math.max(state.imprintedSweepWave, state.bestTowerWave);
  const sweepHourly = sweepWave > 0
    ? (towerIncome(sweepWave) * OFFLINE_ECONOMY.sweepShare) / (OFFLINE_ECONOMY.referenceSeconds / 3600)
    : 0;
  const caveHourly = cave.totalStonesPerSec * 3600;
  const hourlyStones = sweepHourly + caveHourly;
  const overflowQi = overflowQiAmount(state);

  const pendingTotal = pendingPicks + pendingChests;
  const chestFill = pendingTotal > 0
    ? 1
    : Math.max(0.06, Math.min(1, state.longevityChestProgressSec / LONGEVITY_CHEST_INTERVAL_SEC));
  const chestPct = Math.round((state.longevityChestProgressSec / LONGEVITY_CHEST_INTERVAL_SEC) * 100);
  const smart = pickSmartNextAction(state);
  const hasGoldReady = pendingTotal > 0 || (!quiet && smart?.tone === 'gold');

  function handleWarp() {
    if (!canWarp) return;
    state.useTimeDewWarp();
    inkSynth.playChime(4);
    emitJuiceFly({ kind: 'qi', count: 6 });
    emitJuiceFly({ kind: 'stones', count: 5 });
    setToast('岁华加速已启 · 15 分钟灵资汇聚中');
    window.setTimeout(() => setToast(''), 2000);
  }

  function handleTemperClick() {
    if (overflowQi <= 0) return;
    onTemper();
    emitJuiceFly({ kind: 'qi', count: 6 });
    setToast('已吸纳溢灵淬炼肉身');
    window.setTimeout(() => setToast(''), 1800);
  }

  function handleSmartGo() {
    if (!smart) return;
    setOpen(false);
    if (smart.kind === 'breakthrough') {
      onBreakthrough();
    } else if (smart.system !== 'hub') {
      onEnterScene(smart.system);
    }
  }

  return (
    <div
      ref={rootRef}
      className={`coffer-case ${open ? 'is-open' : ''}`}
      data-ready={hasGoldReady || undefined}
      style={{ '--coffer-fill': `${Math.round(chestFill * 100)}%` } as CSSProperties}
    >
      <button
        ref={triggerRef}
        type="button"
        data-hub-entry="coffer"
        className="coffer-trigger"
        aria-expanded={open}
        aria-controls="gathering-coffer-popover"
        aria-label={`聚灵宝匣${pendingTotal > 0 ? `，待开 ${pendingTotal} 匣` : smart ? `，建议：${smart.label}` : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img src={cofferIconAsset()} className="coffer-art-icon" alt="" aria-hidden="true" />
        <span className="coffer-name">聚灵宝匣</span>
        {pendingTotal > 0 ? (
          <span className="coffer-count num-tabular">{pendingTotal}</span>
        ) : hasGoldReady ? (
          <i className="coffer-dot" aria-hidden="true" />
        ) : null}
        <span className="coffer-fill-track" aria-hidden="true">
          <i />
        </span>
      </button>

      {open && (
        <div id="gathering-coffer-popover" className="coffer-popover" role="dialog" aria-label="聚灵宝匣">
          <div className="coffer-head">
            <span>聚灵宝匣 · 吐纳收成</span>
            <button
              type="button"
              className="coffer-close"
              aria-label="收起聚灵宝匣"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="coffer-rates num-tabular">
            <div>
              <small>灵气吐纳</small>
              <strong>+{formatNumber(qiPerSec)}/秒</strong>
            </div>
            <div>
              <small>扫荡 / 洞府灵石</small>
              <strong>{hourlyStones > 0 ? `+${formatNumber(Math.round(hourlyStones))}/时` : '破塔后开启'}</strong>
            </div>
          </div>

          {(sessionQi > 0 || sessionStones > 0) && (
            <p className="coffer-session num-tabular">
              本次守山已聚：
              {sessionQi > 0 && <span> +{formatNumber(sessionQi)} 灵气</span>}
              {sessionStones > 0 && <span> +{formatNumber(sessionStones)} 灵石</span>}
            </p>
          )}

          {pendingPicks > 0 ? (
            <button
              type="button"
              className="coffer-harvest is-gold"
              onClick={() => {
                setOpen(false);
                onOpenSheet('shell:curated');
              }}
            >
              <img src={starIconAsset('star_talisman')} className="coffer-art-icon" alt="" aria-hidden="true" />
              <span>启天机择宝匣 · {pendingPicks} 匣待择</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : pendingChests > 0 ? (
            <button
              type="button"
              className="coffer-harvest is-gold"
              onClick={() => {
                setOpen(false);
                onOpenSheet('shell:chests');
              }}
            >
              <img src={cofferIconAsset()} className="coffer-art-icon" alt="" aria-hidden="true" />
              <span>启长生岁华匣 · {pendingChests} 匣待开</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : canWarp ? (
            <button type="button" className="coffer-harvest" onClick={handleWarp}>
              <TimeDewIcon size={17} />
              <span>滴岁月凝露 · 速聚 15 分钟灵资（余 {Math.floor(state.timeDew)}）</span>
            </button>
          ) : overflowQi > 0 ? (
            <button type="button" className="coffer-harvest" onClick={handleTemperClick}>
              <CuratedStarIcon size={17} />
              <span>吸纳 {formatNumber(overflowQi)} 溢灵淬体</span>
            </button>
          ) : (
            <div className="coffer-chest-bar num-tabular">
              <span>岁华匣蓄灵进度</span>
              <strong>{chestPct}%</strong>
              <div className="coffer-bar-rail" aria-hidden="true">
                <span style={{ width: `${Math.max(4, Math.min(100, chestPct))}%` }} />
              </div>
            </div>
          )}

          {toast && (
            <p className="coffer-toast" role="status">
              {toast}
            </p>
          )}

          {smart && (
            <button
              type="button"
              className={`coffer-smart-cta is-${smart.tone}`}
              data-coffer="smart-cta"
              onClick={handleSmartGo}
            >
              <span className="coffer-smart-copy">
                <small>推荐下一步</small>
                <strong>{smart.label}</strong>
              </span>
              <em className="num-tabular">{smart.badge}</em>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
