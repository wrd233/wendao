import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Flame,
  Gamepad2,
  LogOut,
  Orbit,
  Shield,
  Skull,
  Swords,
  Timer,
  Zap,
} from 'lucide-react';
import { WORLD_BOSS_MAP, type WorldBossLiveHud } from '../../data/playerLoopContract';
import { formatNumber } from '../../utils/format';
import './worldBoss.css';

export interface WorldBossHudProps {
  hud: WorldBossLiveHud;
  /** 托管 / 亲身手操状态 */
  controlMode: 'auto' | 'manual';
  onToggleControlMode: () => void;
  /** 可选退出/撤退回调 */
  onRetreat?: () => void;
  /** 叠加在实时全屏战场顶部的极简半透明浮层模式 */
  compactOverlay?: boolean;
  className?: string;
}

const BAR_PALETTE = [
  { fill: '#e0573d', next: '#b33828' },
  { fill: '#e8a238', next: '#b87018' },
  { fill: '#4fd1a5', next: '#228768' },
  { fill: '#66b8f2', next: '#2f6ea8' },
  { fill: '#b97af2', next: '#753fb0' },
] as const;

const PHASE_LABELS: Record<1 | 2 | 3, string> = {
  1: '第一阶段',
  2: '第二阶段 · 狂潮',
  3: '第三阶段 · 终极狂暴',
};

export function WorldBossHud({
  hud,
  controlMode,
  onToggleControlMode,
  onRetreat,
  compactOverlay = false,
  className = '',
}: WorldBossHudProps) {
  const spec = WORLD_BOSS_MAP[hud.bossId];
  const [shatterFlash, setShatterFlash] = useState(false);
  const prevBarsRef = useRef(hud.barsBroken);

  useEffect(() => {
    if (hud.barsBroken > prevBarsRef.current) {
      setShatterFlash(true);
      const timer = window.setTimeout(() => setShatterFlash(false), 460);
      prevBarsRef.current = hud.barsBroken;
      return () => window.clearTimeout(timer);
    }
    prevBarsRef.current = hud.barsBroken;
  }, [hud.barsBroken]);

  const timeSec = Math.max(0, hud.timeRemainingSec);
  const isUrgent = timeSec <= 10;
  const isRaid = hud.mode === 'daily_raid';
  const hpPercent = Math.max(0, Math.min(100, (isRaid ? hud.currentBarRatio : hud.bossHpRatio) * 100));
  const paletteIdx = hud.barsBroken % BAR_PALETTE.length;
  const barColors = BAR_PALETTE[paletteIdx];

  const showShield =
    hud.mechanic === 'horde_shield_shatter' ||
    (hud.mechanic === 'chaos_dual_rotation' && (hud.shieldActive || hud.vulnerableSec > 0));
  const showFrenzy =
    hud.mechanic === 'bone_tide_snowball' ||
    (hud.mechanic === 'chaos_dual_rotation' && hud.frenzyStacks > 0);
  const showPillars =
    hud.mechanic === 'fire_pillars_nirvana' ||
    (hud.mechanic === 'chaos_dual_rotation' && (hud.pillarsAlive > 0 || hud.nirvanaCastRatio > 0));
  const showStarCore =
    hud.mechanic === 'bullet_star_core' ||
    (hud.mechanic === 'chaos_dual_rotation' && hud.starCoreRatio > 0);

  return (
    <section
      className={`wb-hud ${compactOverlay ? 'is-overlay' : ''} ${shatterFlash ? 'is-shatter-flash' : ''} ${className}`}
      aria-label={`${spec.name} 实战战况`}
      data-boss-id={hud.bossId}
      data-mode={hud.mode}
    >
      {/* 第一行：巨兽名牌 + 倒计时 + 手操/托管切换 */}
      <div className="wb-hud-top-row">
        <div className="wb-hud-boss-meta">
          <strong className="wb-hud-boss-name">{spec.name}</strong>
          <span className={`wb-hud-mode-tag ${isRaid ? 'is-raid' : 'is-kill'}`}>
            {isRaid ? '日常割草讨伐' : `真身斩杀 · ${PHASE_LABELS[hud.phase]}`}
          </span>
        </div>

        <div className={`wb-hud-timer num-tabular ${isUrgent ? 'is-urgent' : ''}`} aria-label={`剩余 ${timeSec.toFixed(1)} 秒`}>
          <Timer size={14} aria-hidden="true" />
          <span>{timeSec.toFixed(1)}s</span>
        </div>

        <div className="wb-hud-controls">
          <button
            type="button"
            className={`wb-control-toggle ${controlMode === 'manual' ? 'is-manual' : ''}`}
            data-wb-control-toggle
            aria-pressed={controlMode === 'manual'}
            onClick={onToggleControlMode}
          >
            {controlMode === 'manual' ? (
              <>
                <Gamepad2 size={14} aria-hidden="true" />
                <span>手操走位中</span>
              </>
            ) : (
              <>
                <Bot size={14} aria-hidden="true" />
                <span>AI 全托管</span>
              </>
            )}
          </button>

          {onRetreat && (
            <button
              type="button"
              className="wb-hud-retreat"
              data-wb-retreat
              onClick={onRetreat}
              aria-label="撤出战场"
            >
              <LogOut size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 第二行：多管血条 / 真身三阶血条 */}
      <div className="wb-hud-hp-wrap">
        <div
          className="wb-hud-hp-bar"
          role="progressbar"
          aria-label={isRaid ? `当前管血量 ${Math.round(hpPercent)}%` : `真身总血量 ${Math.round(hpPercent)}%`}
          aria-valuenow={Math.round(hpPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {isRaid && (
            <div className="wb-hud-hp-underlay" style={{ backgroundColor: barColors.next }} aria-hidden="true" />
          )}
          <div
            className="wb-hud-hp-fill"
            style={{
              width: `${hpPercent}%`,
              backgroundColor: hud.vulnerableSec > 0 ? '#4fd1a5' : barColors.fill,
            }}
          />
          {!isRaid && (
            <>
              <span className="wb-phase-tick" style={{ left: '30%' }} aria-hidden="true" />
              <span className="wb-phase-tick" style={{ left: '65%' }} aria-hidden="true" />
            </>
          )}
          <span className="wb-hud-hp-text num-tabular">
            {isRaid
              ? `第 ${Math.min(hud.maxBars, hud.barsBroken + 1)} 管 · ${Math.round(hpPercent)}%`
              : `${Math.round(hpPercent)}%`}
          </span>
        </div>

        {isRaid && (
          <div
            className={`wb-bars-broken-seal num-tabular ${shatterFlash ? 'is-burst' : ''}`}
            data-wb-bars-broken={hud.barsBroken}
          >
            <Zap size={13} aria-hidden="true" />
            <span>已碎 {hud.barsBroken}/{hud.maxBars} 管</span>
          </div>
        )}
      </div>

      {/* 第三行：机制状态胶囊 + 割怪/总伤速览 */}
      <div className="wb-hud-bottom-row">
        <div className="wb-hud-capsules">
          {/* 机制 1：冥壳护盾条 & 2.8x 易伤倒计时 */}
          {showShield && hud.vulnerableSec > 0 && (
            <span className="wb-capsule is-vulnerable num-tabular" data-wb-capsule="vulnerable">
              <Zap size={13} aria-hidden="true" />
              破壳 · 2.8× 易伤 {hud.vulnerableSec.toFixed(1)}s
            </span>
          )}
          {showShield && hud.vulnerableSec <= 0 && hud.shieldActive && (
            <span className="wb-capsule is-shield num-tabular" data-wb-capsule="shield">
              <Shield size={13} aria-hidden="true" />
              冥壳护盾 {Math.round(hud.shieldRatio * 100)}%
              <span className="wb-capsule-mini-bar" aria-hidden="true">
                <i style={{ width: `${Math.round(hud.shieldRatio * 100)}%` }} />
              </span>
              <em>割小妖炸盾</em>
            </span>
          )}

          {/* 机制 2：杀意沸腾叠层 */}
          {showFrenzy && (
            <span className="wb-capsule is-frenzy num-tabular" data-wb-capsule="frenzy">
              <Flame size={13} aria-hidden="true" />
              杀意沸腾 {hud.frenzyStacks}/{hud.frenzyMax} 层
              <em>+{hud.frenzyStacks * 4}% 终伤</em>
            </span>
          )}

          {/* 机制 3：3 座火羽妖柱 + 涅槃读条 */}
          {showPillars && (
            <span className="wb-capsule is-pillars num-tabular" data-wb-capsule="pillars">
              <Flame size={13} aria-hidden="true" />
              火羽妖柱 {hud.pillarsAlive}/3
              <span className="wb-pillar-pips" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <i key={i} className={i < hud.pillarsAlive ? 'is-alive' : ''} />
                ))}
              </span>
              {hud.nirvanaCastRatio > 0 && (
                <em>涅槃 {Math.round(hud.nirvanaCastRatio * 100)}%</em>
              )}
            </span>
          )}

          {/* 机制 4：反噬星核充能环 */}
          {showStarCore && (
            <span
              className={`wb-capsule is-starcore num-tabular ${hud.starCoreRatio >= 0.99 ? 'is-ready' : ''}`}
              data-wb-capsule="starcore"
            >
              <Orbit size={13} aria-hidden="true" />
              反噬星核 {Math.round(hud.starCoreRatio * 100)}%
              <span className="wb-capsule-mini-bar is-cyan" aria-hidden="true">
                <i style={{ width: `${Math.round(hud.starCoreRatio * 100)}%` }} />
              </span>
              {hud.starCoreRatio >= 0.99 && <em>满能反炸！</em>}
            </span>
          )}
        </div>

        <div className="wb-hud-counters num-tabular">
          <span>
            <Skull size={12} aria-hidden="true" />
            割怪 {hud.hordeKills}
          </span>
          <span>
            <Swords size={12} aria-hidden="true" />
            总伤 {formatNumber(hud.totalDamage)}
          </span>
        </div>
      </div>

      {/* 战内机制爆字横幅 */}
      {hud.bannerText && (
        <div className="wb-hud-banner" role="status" aria-live="polite">
          {hud.bannerText}
        </div>
      )}
    </section>
  );
}
