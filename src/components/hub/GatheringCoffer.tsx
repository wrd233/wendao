import './gatheringCoffer.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { CuratedStarIcon, TimeDewIcon } from '../visuals/GameIcons';
import { RedDotBadge } from '../gameUi';
import { cofferIconAsset, starIconAsset } from '../../data/towerEcology';
import { emitJuiceFly } from '../gameUi/GameJuice';
import { inkSynth } from '../../audio/inkSynth';
import { OFFLINE_ECONOMY } from '../../data/balance';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../../data/longevity';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { nextSecondQi } from '../../engine/progressionEngine';
import { pickSmartNextAction } from '../../engine/smartNextAction';
import { grandIdleStonesPerMin } from '../../data/grandTower';
import { previewIdleChest } from '../../engine/idleChestEngine';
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
  const grandScale = state.grandTowerScale === 600;
  const idleChest = grandScale ? previewIdleChest(state) : null;
  const sweepWave = Math.max(state.imprintedSweepWave, state.bestTowerWave);
  const towerHourly = grandScale
    ? grandIdleStonesPerMin(state.bestTowerWave) * 60
    : sweepWave > 0
      ? (towerIncome(sweepWave) * OFFLINE_ECONOMY.sweepShare) / (OFFLINE_ECONOMY.referenceSeconds / 3600)
      : 0;
  const caveHourly = cave.totalStonesPerSec * 3600;
  const hourlyStones = towerHourly + caveHourly;
  const overflowQi = overflowQiAmount(state);

  const idleReadyCount = idleChest ? (idleChest.stones > 0 || idleChest.boxes.length > 0 ? Math.max(1, idleChest.unitCount) : 0) : 0;
  const pendingTotal = pendingPicks + pendingChests + (grandScale && idleChest && (idleChest.unitCount > 0 || idleChest.stones >= 30) ? idleReadyCount : 0);
  const chestFill = pendingTotal > 0
    ? 1
    : grandScale && idleChest
      ? Math.max(0.06, Math.min(1, idleChest.carrySec / 300))
      : Math.max(0.06, Math.min(1, state.longevityChestProgressSec / LONGEVITY_CHEST_INTERVAL_SEC));
  const chestPct = grandScale && idleChest
    ? Math.round((idleChest.carrySec / 300) * 100)
    : Math.round((state.longevityChestProgressSec / LONGEVITY_CHEST_INTERVAL_SEC) * 100);
  const smart = pickSmartNextAction(state);
  const hasGoldReady = pendingTotal > 0 || (!quiet && smart?.tone === 'gold');

  function handleClaimIdleChest() {
    const out = state.claimIdleChest();
    if (!out) return;
    emitJuiceFly({ kind: 'stones', count: out.bonusStones > 0 ? 10 : 6 });
    setToast(
      out.bonusStones > 0 || out.boxes.length
        ? `金光奇遇！灵石 +${formatNumber(out.stones)}${out.boxes.length ? ` · 秘匣 ×${out.boxes.length}` : ''}`
        : `已收挂机灵石 +${formatNumber(out.stones)}${out.essence ? ` · 器魄 +${out.essence}` : ''}`,
    );
    window.setTimeout(() => setToast(''), 2600);
  }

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
        aria-label={`挂机宝箱${pendingTotal > 0 ? `，待开 ${pendingTotal} 个` : smart ? `，建议：${smart.label}` : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img src={cofferIconAsset()} className="coffer-art-icon" alt="" aria-hidden="true" />
        <span className="coffer-name">挂机宝箱</span>
        <RedDotBadge count={pendingTotal} show={pendingTotal > 0 || hasGoldReady} />
        <span className="coffer-fill-track" aria-hidden="true">
          <i />
        </span>
      </button>

      {open && (
        <div id="gathering-coffer-popover" className="coffer-popover" role="dialog" aria-label="挂机宝箱">
          <div className="coffer-head">
            <span>挂机宝箱 · 自动收益</span>
            <button
              type="button"
              className="coffer-close"
              aria-label="收起挂机宝箱"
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
              <small>灵气产出</small>
              <strong>+{formatNumber(qiPerSec)}/秒</strong>
            </div>
            <div>
              <small>灵石产出</small>
              <strong>
                {grandScale && state.bestTowerWave > 0
                  ? `+${formatNumber(grandIdleStonesPerMin(state.bestTowerWave))}/分`
                  : hourlyStones > 0 ? `+${formatNumber(Math.round(hourlyStones))}/时` : '首破锁妖塔后开启'}
              </strong>
            </div>
          </div>

          {grandScale && idleChest && (idleChest.stones > 0 || idleChest.essence > 0 || idleChest.boxes.length > 0) && (
            <button
              type="button"
              className={`coffer-harvest ${idleChest.bonusStones > 0 || idleChest.boxes.length ? 'is-gold' : ''}`}
              data-v9="claim-idle-chest"
              onClick={handleClaimIdleChest}
            >
              <img src={cofferIconAsset()} className="coffer-art-icon" alt="" aria-hidden="true" />
              <span>
                收取挂机聚宝匣（+{formatNumber(idleChest.stones)}石
                {idleChest.essence > 0 ? ` · +${idleChest.essence}魄` : ''}
                {idleChest.unitCount > 0 ? ` · ${idleChest.unitCount}个金光单元` : ''}）
              </span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}

          {(sessionQi > 0 || sessionStones > 0) && (
            <p className="coffer-session num-tabular">
              本次挂机已收：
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
              <span>开启自选宝箱（待选 {pendingPicks} 个）</span>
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
              <span>开启离线宝箱（待开 {pendingChests} 个）</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : canWarp ? (
            <button type="button" className="coffer-harvest" onClick={handleWarp}>
              <TimeDewIcon size={17} />
              <span>快速挂机 · 立即领 15 分钟收益（余 {Math.floor(state.timeDew)}）</span>
            </button>
          ) : overflowQi > 0 ? (
            <button type="button" className="coffer-harvest" onClick={handleTemperClick}>
              <CuratedStarIcon size={17} />
              <span>溢灵淬体（+{formatNumber(overflowQi)} 溢灵涨血量）</span>
            </button>
          ) : (
            <div className="coffer-chest-bar num-tabular">
              <span>下一宝箱进度</span>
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
                <strong>{smart.kind === 'breakthrough' ? '突破条件已齐 · 立即突破' : smart.label}</strong>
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
