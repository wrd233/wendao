import { ArrowRight, Compass, PackageCheck, Sparkles, Unlock } from 'lucide-react';
import type { FutureHorizonStation } from '../../data/playerLoopContract';
import type { SystemId } from '../../types/game';
import { FUTURE_HORIZON_COPY } from '../../data/v11StoryCopy';
import { InkDialog } from '../modals/InkDialog';
import './playerLoop.css';

export interface FutureHorizonSheetProps {
  /** 前方最近即将解锁的 2~3 个大系统/大事件 */
  stations: readonly FutureHorizonStation[];
  /** 当前最高已通锁妖塔层数（用于展示解锁进度条） */
  currentStage?: number;
  currentRealmName?: string;
  onJump?: (system: SystemId | 'world_boss') => void;
  onClose?: () => void;
  /** 最多展示站点数，默认 3 站防剧透与防信息过载 */
  maxStations?: number;
  /** 默认以 InkDialog 抽屉展示；演播台内可设 false 内联展示 */
  asDialog?: boolean;
  className?: string;
}

const STATION_ORDINALS = ['下一站', '第二站', '第三站'] as const;

export function FutureHorizonSheet({
  stations,
  currentStage,
  currentRealmName,
  onJump,
  onClose,
  maxStations = 3,
  asDialog = true,
  className = '',
}: FutureHorizonSheetProps) {
  const visible = stations.slice(0, Math.max(1, maxStations));

  const body = (
    <div className={`pl-horizon ${className}`} data-future-horizon>
      <header className="pl-horizon-banner" data-surface="lacquer">
        <div className="pl-horizon-banner-text">
          <span className="pl-eyebrow">{FUTURE_HORIZON_COPY.eyebrow}</span>
          <h3>{FUTURE_HORIZON_COPY.title}</h3>
          <p>{FUTURE_HORIZON_COPY.subtitle}</p>
        </div>
        {(currentStage != null || currentRealmName) && (
          <div className="pl-horizon-anchor num-tabular">
            {currentRealmName && <strong>{currentRealmName}</strong>}
            {currentStage != null && <span>当前最高第 {currentStage} 关</span>}
          </div>
        )}
      </header>

      {visible.length === 0 ? (
        <div className="pl-horizon-empty">
          <Compass size={22} aria-hidden="true" />
          <p>{FUTURE_HORIZON_COPY.emptyText}</p>
        </div>
      ) : (
        <ol className="pl-horizon-list" data-local-scroll>
          {visible.map((station, idx) => {
            const stageRatio =
              currentStage != null && station.unlockStage > 0
                ? Math.max(0, Math.min(100, Math.round((currentStage / station.unlockStage) * 100)))
                : null;

            const hasHoardBar =
              station.hoardResourceLabel != null &&
              station.hoardRecommended != null &&
              station.hoardRecommended > 0;
            const hoardCurrent = station.hoardCurrent ?? 0;
            const hoardTarget = station.hoardRecommended ?? 1;
            const hoardPct = Math.max(0, Math.min(100, Math.round((hoardCurrent / hoardTarget) * 100)));
            const hoardReady = hasHoardBar && hoardCurrent >= hoardTarget;

            return (
              <li
                key={station.id}
                className={`pl-horizon-card ${idx === 0 ? 'is-next' : ''}`}
                data-horizon-station={station.id}
              >
                <div className="pl-horizon-card-head">
                  <span className="pl-station-badge">
                    {STATION_ORDINALS[idx] ?? `第 ${idx + 1} 站`}
                  </span>
                  <h4>{station.title}</h4>
                  {onJump && (
                    <button
                      type="button"
                      className="pl-horizon-jump"
                      data-horizon-jump={station.id}
                      onClick={() => onJump(station.system)}
                    >
                      查看入口
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* 1. 开启条件 + 推关进度条 */}
                <div className="pl-horizon-row">
                  <span className="pl-horizon-row-label">
                    <Unlock size={13} aria-hidden="true" />
                    {FUTURE_HORIZON_COPY.unlockLabel}
                  </span>
                  <div className="pl-horizon-row-content">
                    <strong>{station.unlockConditionText}</strong>
                    {stageRatio != null && currentStage != null && (
                      <div className="pl-mini-progress-wrap num-tabular">
                        <div
                          className="pl-mini-progress-bar"
                          role="progressbar"
                          aria-label={`${station.title} 关口进度`}
                          aria-valuenow={stageRatio}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div style={{ width: `${stageRatio}%` }} />
                        </div>
                        <small>
                          {Math.min(currentStage, station.unlockStage)}/{station.unlockStage} 关
                        </small>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. 开启后爽在哪 */}
                <div className="pl-horizon-row">
                  <span className="pl-horizon-row-label is-hook">
                    <Sparkles size={13} aria-hidden="true" />
                    {FUTURE_HORIZON_COPY.hookLabel}
                  </span>
                  <p className="pl-horizon-hook-text">{station.rewardHook}</p>
                </div>

                {/* 3. 现在就能提前准备什么 + 可视化囤货进度条 */}
                <div className="pl-horizon-row is-hoard">
                  <span className="pl-horizon-row-label is-hoard">
                    <PackageCheck size={13} aria-hidden="true" />
                    {FUTURE_HORIZON_COPY.hoardLabel}
                  </span>
                  <div className="pl-horizon-row-content">
                    <p>{station.hoardTip}</p>
                    {hasHoardBar && (
                      <div
                        className={`pl-hoard-meter num-tabular ${hoardReady ? 'is-ready' : ''}`}
                        data-horizon-hoard={station.id}
                      >
                        <div className="pl-hoard-meter-top">
                          <span>{station.hoardResourceLabel}</span>
                          <strong>
                            {hoardCurrent} / {hoardTarget}
                            {hoardReady ? '（已囤够！）' : ''}
                          </strong>
                        </div>
                        <div
                          className="pl-mini-progress-bar is-hoard"
                          role="progressbar"
                          aria-label={`${station.hoardResourceLabel} 囤货进度`}
                          aria-valuenow={hoardPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div style={{ width: `${hoardPct}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );

  if (!asDialog) return body;

  return (
    <InkDialog
      title={FUTURE_HORIZON_COPY.title}
      eyebrow={FUTURE_HORIZON_COPY.eyebrow}
      wide
      onClose={onClose}
    >
      <div className="ink-dialog-body">{body}</div>
    </InkDialog>
  );
}
