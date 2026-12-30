import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Lock,
  Ticket,
} from 'lucide-react';
import type { DailyRoutineSummary } from '../../data/playerLoopContract';
import type { SystemId } from '../../types/game';
import { DAILY_ROUTINE_COPY } from '../../data/v11StoryCopy';
import './playerLoop.css';

export interface DailyRoutineBarProps {
  summary: DailyRoutineSummary;
  onJump: (target: SystemId | 'world_boss' | 'hub') => void;
  /** 可选快捷打开「仙途前瞻 · 未来三站」抽屉 */
  onOpenHorizon?: () => void;
  /** 默认折叠保持主屏极简清爽，可按需默认展开 */
  defaultExpanded?: boolean;
  className?: string;
}

export function DailyRoutineBar({
  summary,
  onJump,
  onOpenHorizon,
  defaultExpanded = false,
  className = '',
}: DailyRoutineBarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const remainingMin = summary.beats
    .filter((b) => b.unlocked && !b.done)
    .reduce((acc, b) => acc + b.estMinutes, 0);
  const allDone = summary.unlockedCount > 0 && summary.doneCount >= summary.unlockedCount;

  return (
    <section
      className={`pl-routine-bar ${expanded ? 'is-expanded' : ''} ${allDone ? 'is-all-done' : ''} ${className}`}
      aria-label={DAILY_ROUTINE_COPY.title}
      data-daily-routine
    >
      {/* 极简折叠顶栏（显式深漆底面，杜绝宣纸弹窗暗底暗字） */}
      <div className="pl-routine-head" data-surface="lacquer">
        <button
          type="button"
          className="pl-routine-toggle"
          data-routine-toggle
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span className="pl-routine-title">
            <strong>{DAILY_ROUTINE_COPY.title}</strong>
            <span className="pl-routine-count num-tabular">
              {summary.doneCount}/{summary.unlockedCount} 拍
            </span>
          </span>

          <span className="pl-routine-dots" aria-hidden="true">
            {summary.beats.map((beat) => (
              <i
                key={beat.id}
                className={beat.done ? 'is-done' : beat.unlocked ? 'is-open' : 'is-locked'}
              />
            ))}
          </span>

          <span className="pl-routine-est num-tabular">
            <Clock size={12} aria-hidden="true" />
            {allDone ? '今日已爽完' : `余约 ${remainingMin} 分`}
          </span>

          <span className="pl-routine-chevron" aria-hidden="true">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </button>

        {/* 3 日讨伐令蓄积胶囊（一键直达世界 BOSS） */}
        <button
          type="button"
          className="pl-ticket-capsule num-tabular"
          data-routine-tickets
          onClick={() => onJump('world_boss')}
          title={DAILY_ROUTINE_COPY.stockpileHint}
        >
          <Ticket size={13} aria-hidden="true" />
          <span>
            {DAILY_ROUTINE_COPY.ticketTag} {summary.worldBossTickets}/{summary.worldBossTicketCap}
          </span>
          <small>3日蓄积</small>
        </button>

        {onOpenHorizon && (
          <button
            type="button"
            className="pl-horizon-quick-btn"
            data-routine-horizon
            onClick={onOpenHorizon}
          >
            <Compass size={13} aria-hidden="true" />
            前瞻
          </button>
        )}
      </div>

      {/* 展开态：四拍爽感行 */}
      {expanded && (
        <div className="pl-routine-body" data-routine-body>
          <p className="pl-routine-sub">
            {allDone ? DAILY_ROUTINE_COPY.allDoneLine : DAILY_ROUTINE_COPY.subtitle}
          </p>

          <div className="pl-beats-grid" role="list" aria-label="每日四拍清单">
            {summary.beats.map((beat, idx) => (
              <div
                key={beat.id}
                role="listitem"
                data-routine-beat={beat.id}
                data-done={beat.done ? 'true' : 'false'}
                className={`pl-beat-card ${beat.done ? 'is-done' : beat.unlocked ? 'is-ready' : 'is-locked'}`}
              >
                <div className="pl-beat-top">
                  <span className="pl-beat-index num-tabular">第 {idx + 1} 拍</span>
                  <span className="pl-beat-time num-tabular">约 {beat.estMinutes} 分</span>
                </div>
                <strong className="pl-beat-title">{beat.title}</strong>
                <p className="pl-beat-desc">
                  {beat.subtitle || DAILY_ROUTINE_COPY.beatTips[beat.id]}
                </p>

                <div className="pl-beat-foot">
                  {beat.done ? (
                    <span className="pl-beat-done-tag">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      已爽完
                    </span>
                  ) : beat.unlocked ? (
                    <button
                      type="button"
                      className="pl-beat-go-btn"
                      data-routine-go={beat.id}
                      onClick={() => onJump(beat.jumpSystem)}
                    >
                      立即前往
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="pl-beat-lock-tag">
                      <Lock size={12} aria-hidden="true" />
                      推塔解锁
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
