import './gatheringCoffer.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { CuratedStarIcon, TimeDewIcon } from '../visuals/GameIcons';
import { RedDotBadge } from '../gameUi';
import { cofferIconAsset, starIconAsset } from '../../data/towerEcology';
import { emitJuiceFly } from '../gameUi/GameJuice';
import { OFFLINE_ECONOMY } from '../../data/balance';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { nextSecondQi } from '../../engine/progressionEngine';
import { pickSmartNextAction } from '../../engine/smartNextAction';
import { grandIdleStonesPerMin } from '../../data/grandTower';
import { IDLE_UNIT_SECONDS, previewIdleChest } from '../../engine/idleChestEngine';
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
  const idleChest = previewIdleChest(state);
  const sweepWave = Math.max(state.imprintedSweepWave, state.bestTowerWave);
  const towerHourly = grandScale
    ? grandIdleStonesPerMin(state.bestTowerWave) * 60
    : sweepWave > 0
      ? (towerIncome(sweepWave) * OFFLINE_ECONOMY.sweepShare) / (OFFLINE_ECONOMY.referenceSeconds / 3600)
      : 0;
  const caveHourly = cave.totalStonesPerSec * 3600;
  const hourlyStones = towerHourly + caveHourly;
  const overflowQi = overflowQiAmount(state);

  const ready = !!(idleChest.stones || idleChest.essence || idleChest.boxes.length);
  const pendingTotal = pendingPicks + pendingChests + (ready ? Math.max(1, idleChest.unitCount) : 0);
  const chestFill = pendingTotal ? 1 : idleChest.carrySec / IDLE_UNIT_SECONDS;
  const smart = pickSmartNextAction(state);

  function handleClaimIdleChest() {
    const out = state.claimIdleChest();
    if (!out) return;
    emitJuiceFly({ kind: 'stones', count: out.bonusStones > 0 ? 10 : 6 });
    setToast(`已入囊 · 灵石 +${formatNumber(out.stones)}${out.essence ? ' · 器魄 +' + out.essence : ''}${out.boxes.length ? ' · 秘匣 ×' + out.boxes.length : ''}`);
    window.setTimeout(() => setToast(''), 2600);
  }

  function handleWarp() {
    if (!canWarp) return;
    state.useTimeDewWarp();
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
      data-ready={pendingTotal > 0 || undefined}
      style={{ '--coffer-fill': `${Math.round(chestFill * 100)}%` } as CSSProperties}
    >
      <button
        ref={triggerRef}
        type="button"
        data-hub-entry="coffer"
        className="coffer-trigger"
        aria-expanded={open}
        aria-controls="gathering-coffer-popover"
        aria-label={`挂机宝箱${pendingTotal > 0 ? `，待收 ${pendingTotal} 份` : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img src={cofferIconAsset()} className="coffer-art-icon" alt="" aria-hidden="true" />
        <span className="coffer-name">挂机宝箱</span>
        <RedDotBadge count={pendingTotal} show={pendingTotal > 0} />
        <span className="coffer-fill-track" aria-hidden="true">
          <i />
        </span>
      </button>

      {open && (
        <div id="gathering-coffer-popover" className="coffer-popover" role="dialog" aria-label="挂机宝箱">
          <div className="coffer-head">
            <span>挂机宝箱 · 聚宝匣</span>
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

          {ready ? (
            <button type="button" className="coffer-harvest is-gold coffer-claim"
              data-v9="claim-idle-chest" onClick={handleClaimIdleChest}>
              <img src={cofferIconAsset()} className="coffer-art-icon" alt="" />
              <span><strong>一键收取</strong>
                {[
                  idleChest.stones > 0 && `灵石 +${formatNumber(idleChest.stones)}`,
                  idleChest.essence > 0 && `器魄 +${formatNumber(idleChest.essence)}`,
                  idleChest.boxes.length > 0 && `秘匣 ×${idleChest.boxes.length}`,
                ].filter(Boolean).join(' · ')}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <div className="coffer-chest-bar num-tabular">
              <span>下一金光单元</span>
              <strong>还需 {Math.ceil(IDLE_UNIT_SECONDS - idleChest.carrySec)} 秒</strong>
              <progress aria-label="聚宝进度" value={idleChest.carrySec} max={IDLE_UNIT_SECONDS} />
            </div>
          )}
          {toast && <p className="coffer-toast" role="status">{toast}</p>}
          {pendingPicks > 0 && <button type="button" className="coffer-harvest is-gold"
            onClick={() => { setOpen(false); onOpenSheet('shell:curated'); }}>
            <img src={starIconAsset('star_talisman')} className="coffer-art-icon" alt="" />
            天机择宝 · 待选 {pendingPicks} 个 <RedDotBadge compact />
          </button>}
          {pendingChests > 0 && <button type="button" className="coffer-harvest is-gold"
            onClick={() => { setOpen(false); onOpenSheet('shell:chests'); }}>
            <img src={cofferIconAsset()} className="coffer-art-icon" alt="" />
            长生宝匣 · 待开 {pendingChests} 个 <RedDotBadge compact />
          </button>}
          <button type="button" className="coffer-harvest" onClick={handleWarp} disabled={!canWarp}>
            <TimeDewIcon size={17} />
            <span>快速挂机 · 耗 1 滴凝露加速 15 分钟（余 {Math.floor(state.timeDew)}）</span>
          </button>
          {overflowQi > 0 && <button type="button" className="coffer-harvest" onClick={handleTemperClick}>
            <CuratedStarIcon size={17} />溢灵淬体（+{formatNumber(overflowQi)} 溢灵）
          </button>}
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

          {(sessionQi > 0 || sessionStones > 0) && <p className="coffer-session num-tabular">
            本次净增 · 灵气 +{formatNumber(sessionQi)} · 灵石 +{formatNumber(sessionStones)}
          </p>}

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
