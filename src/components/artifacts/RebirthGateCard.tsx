import { ArrowRight, Check, DoorOpen, ShieldAlert, Sparkles } from 'lucide-react';
import type { ReincarnationGateStatus } from '../../data/playerLoopContract';
import type { SystemId } from '../../types/game';
import { REBIRTH_GATE_COPY } from '../../data/v11StoryCopy';
import '../../styles/scenes/artifacts.css';
import './artifacts.css';

export interface RebirthGateCardProps {
  gateStatus: ReincarnationGateStatus;
  /** full: 轮回天门四印总览卡；compact: 主屏紧凑进度徽章 */
  variant?: 'full' | 'compact';
  onJump: (target: SystemId | 'world_boss' | 'hub') => void;
  onTriggerRebirth: () => void;
  onOpenArtifactHall?: () => void;
  /** compact 模式下点击胶囊的回调 */
  onExpand?: () => void;
  className?: string;
}

export function RebirthGateCard({
  gateStatus,
  variant = 'full',
  onJump,
  onTriggerRebirth,
  onOpenArtifactHall,
  onExpand,
  className = '',
}: RebirthGateCardProps) {
  const totalSeals = gateStatus.seals.length;
  const remaining = Math.max(0, totalSeals - gateStatus.metCount);
  const highlightReady = gateStatus.ready || gateStatus.hasPendingArtifactChoice;

  if (variant === 'compact') {
    return (
      <button
        type="button"
        data-ui="v16"
        data-scene="artifacts"
        className={`rg-compact-pill ${highlightReady ? 'is-ready glow-gold-ready' : ''} ${className}`}
        data-rebirth-compact
        data-ready={highlightReady ? 'true' : 'false'}
        onClick={() => {
          if (gateStatus.hasPendingArtifactChoice && onOpenArtifactHall) {
            onOpenArtifactHall();
          } else if (onExpand) {
            onExpand();
          } else if (gateStatus.ready) {
            onTriggerRebirth();
          } else {
            onJump('prestige');
          }
        }}
      >
        <DoorOpen size={15} aria-hidden="true" />
        <span className="rg-compact-label">
          {gateStatus.hasPendingArtifactChoice
            ? '神器三选一待领！'
            : gateStatus.ready
              ? `${REBIRTH_GATE_COPY.readyBadge} · 推开天门`
              : `${REBIRTH_GATE_COPY.compactLabel} ${gateStatus.metCount}/${totalSeals}`}
        </span>
        <span className="rg-compact-dots" aria-hidden="true">
          {gateStatus.seals.map((seal) => (
            <i key={seal.id} className={seal.met ? 'is-met' : ''} />
          ))}
        </span>
      </button>
    );
  }

  return (
    <section
      data-ui="v16"
      data-scene="artifacts"
      className={`rg-card ${highlightReady ? 'is-ready' : ''} ${className}`}
      aria-label={gateStatus.spec.title}
      data-rebirth-gate
      data-ready={gateStatus.ready ? 'true' : 'false'}
    >
      {/* 顶栏漆木匾额 */}
      <header className="rg-card-header" data-surface="lacquer">
        <div>
          <span className="rg-eyebrow">{REBIRTH_GATE_COPY.eyebrow}</span>
          <h3>{gateStatus.spec.title}</h3>
        </div>
        <div className={`rg-progress-seal num-tabular ${gateStatus.ready ? 'is-complete' : ''}`}>
          {gateStatus.ready ? REBIRTH_GATE_COPY.readyBadge : `${gateStatus.metCount} / ${totalSeals} 印`}
        </div>
      </header>

      {/* 四枚朱砂金印矩阵 */}
      <div className="rg-seals-grid" role="list" aria-label="轮回四印进度">
        {gateStatus.seals.map((seal) => (
          <div
            key={seal.id}
            role="listitem"
            data-rebirth-seal={seal.id}
            data-met={seal.met ? 'true' : 'false'}
            className={`rg-seal-tile ${seal.met ? 'is-met' : ''}`}
          >
            <div className="rg-seal-stamp" aria-hidden="true">
              {seal.met ? <Check size={16} /> : seal.label.slice(0, 1)}
            </div>
            <div className="rg-seal-body">
              <div className="rg-seal-title-row">
                <strong>{seal.label}</strong>
                <span className={`rg-seal-state ${seal.met ? 'is-met' : ''}`}>
                  {seal.met ? '已落印' : '未达成'}
                </span>
              </div>
              <p className="rg-seal-progress num-tabular">
                当前 <strong>{seal.currentText}</strong> / 目标 {seal.targetText}
              </p>
              <small>{REBIRTH_GATE_COPY.sealSubtitles[seal.id]}</small>
            </div>
            {!seal.met && (
              <button
                type="button"
                className="rg-jump-btn"
                data-rebirth-jump={seal.id}
                onClick={() => onJump(seal.jumpSystem)}
              >
                前往
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* 柔性凡胎界壁提示 + 跨世 100% 留档定心丸 */}
      <div className="rg-info-bar">
        <p className="rg-barrier-note">
          <ShieldAlert size={14} aria-hidden="true" />
          <span>
            {REBIRTH_GATE_COPY.barrierPrefix}第 {gateStatus.spec.barrierStartStage} {REBIRTH_GATE_COPY.barrierSuffix}
          </span>
        </p>
        <p className="rg-keep-note">{REBIRTH_GATE_COPY.keepPromise}</p>
      </div>

      {/* 底部推开天门主钮 */}
      <footer className="rg-card-footer">
        {gateStatus.hasPendingArtifactChoice ? (
          <button
            type="button"
            className="rg-primary-btn glow-gold-ready"
            data-rebirth-open-artifacts
            onClick={() => onOpenArtifactHall?.()}
          >
            <Sparkles size={17} aria-hidden="true" />
            {REBIRTH_GATE_COPY.pendingArtifactCta}
          </button>
        ) : (
          <button
            type="button"
            className={`rg-primary-btn ${gateStatus.ready ? 'glow-gold-ready' : ''}`}
            data-rebirth-trigger
            disabled={!gateStatus.ready}
            onClick={onTriggerRebirth}
          >
            <DoorOpen size={17} aria-hidden="true" />
            {gateStatus.ready
              ? REBIRTH_GATE_COPY.readyCta
              : `还差 ${remaining} 枚天印即可推开轮回天门`}
          </button>
        )}

        {onOpenArtifactHall && !gateStatus.hasPendingArtifactChoice && (
          <button
            type="button"
            className="rg-secondary-btn"
            data-rebirth-view-codex
            onClick={onOpenArtifactHall}
          >
            <Sparkles size={15} aria-hidden="true" />
            太古神器殿
          </button>
        )}
      </footer>
    </section>
  );
}
