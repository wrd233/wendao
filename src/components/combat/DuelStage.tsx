import { useEffect, useRef, useState } from 'react';
import { Bot, MousePointer2, RotateCcw, Shield, ShieldAlert, Sparkles, Square, Wind, Zap } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import type { DuelEngine, DuelHud, DuelOptions, DuelResult } from '../../engine/combat/DuelEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { formatNumber } from '../../utils/format';

export const DUEL_PATTERN_LABEL: Record<DuelPatternId, string> = {
  spiral_barrage: '螺旋弹幕',
  blink_slash: '瞬步连斩',
  hazard_zones: '毒火禁区',
  golden_reflect: '金钟反伤',
  turret_summon: '墨傀炮台',
  cross_grid: '交叉雷阵',
};

const DASH_COOLDOWN_MAX = 1.6;

const DAO_TIER_LABEL = ['', '一重', '二重', '三重'] as const;

export function DaoPressureBadge({
  pressure,
  showHint = false,
  compact = false,
}: {
  pressure: DuelHud['daoPressure'];
  showHint?: boolean;
  compact?: boolean;
}) {
  if (!pressure.tier) return null;
  const active = pressure.gap > 0;
  const tierText = DAO_TIER_LABEL[pressure.tier] ?? `${pressure.tier}重`;
  if (compact) {
    return (
      <span
        className={`dao-pressure-chip num-tabular ${active ? 'is-active' : 'is-broken'}`}
        title={active ? `太古道压 ${tierText} · 已聚 ${pressure.power.toFixed(1)} / 需 ${pressure.required.toFixed(1)}` : '太古道压已破'}
      >
        {active ? `道压 ${tierText}` : '道压已破'}
      </span>
    );
  }
  const reducePct = Math.round((1 - pressure.damageTaken) * 100);
  return (
    <span className={`dao-pressure-seal num-tabular ${active ? 'is-active' : 'is-broken'} ${showHint ? 'has-hint' : ''}`}>
      <span className="dao-pressure-main">
        {active && <ShieldAlert size={13} aria-hidden="true" />}
        <strong>{active ? `太古道压 · ${tierText}` : '太古道压已破'}</strong>
        <span className="dao-pressure-power">已聚 {pressure.power.toFixed(1)} / 需 {pressure.required.toFixed(1)}</span>
      </span>
      {showHint && active && (
        <small className="dao-pressure-hint">
          当前免伤 {reducePct}% · 轮回、因果首破与天道试炼可聚底蕴破压复仇
        </small>
      )}
    </span>
  );
}

export interface DuelStageProps {
  battleKey: string;
  paused?: boolean;
  createEngine: (options: DuelOptions) => DuelEngine | null;
  opponentName: string;
  opponentTitle?: string;
  opponentTag?: string;
  victoryStamp: string;
  victoryHeadline: string;
  victorySubline?: string;
  victoryBadges: readonly string[];
  defeatTip: string;
  primaryVictoryAction?: { label: string; onClick: () => void };
  allowRematchOnVictory?: boolean;
  exitLabel?: string;
  onRematch: () => void;
  onExit: () => void;
  onResult?: (result: DuelResult) => void;
}

export function DuelStage({
  battleKey,
  paused = false,
  createEngine,
  opponentName,
  opponentTitle,
  opponentTag,
  victoryStamp,
  victoryHeadline,
  victorySubline,
  victoryBadges,
  defeatTip,
  primaryVictoryAction,
  allowRematchOnVictory = false,
  exitLabel = '返回',
  onRematch,
  onExit,
  onResult,
}: DuelStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DuelEngine | null>(null);
  const prevDodgeRef = useRef(0);
  const createRef = useRef(createEngine);
  const onResultRef = useRef(onResult);
  createRef.current = createEngine;
  onResultRef.current = onResult;

  const [hud, setHud] = useState<DuelHud | null>(null);
  const [result, setResult] = useState<DuelResult | null>(null);
  const [assisted, setAssisted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setResult(null);
    prevDodgeRef.current = 0;

    const engine = createRef.current({
      onHud: (next) => {
        if (next.perfectDodgeFlash > 0 && prevDodgeRef.current <= 0) {
          inkSynth.playChime(5);
        }
        prevDodgeRef.current = next.perfectDodgeFlash;
        setHud(next);
      },
      onEnd: (outcome) => {
        setResult(outcome);
        if (outcome === 'victory') inkSynth.playBreakthrough();
        onResultRef.current?.(outcome);
      },
    });
    if (!engine) return;

    engineRef.current = engine;
    engine.setAssist(assisted);
    setHud(engine.getHud());
    engine.start(canvas);
    canvas.focus({ preventScroll: true });

    const onWindowKey = (event: KeyboardEvent) => {
      if (event.repeat || engine.getHud().result) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, dialog, [contenteditable]')) {
        return;
      }
      if (event.target === canvas) return;
      if (event.code === 'Space') {
        event.preventDefault();
        engine.castUltimate();
      } else if (event.key === 'Shift') {
        event.preventDefault();
        engine.triggerDash();
      }
    };
    window.addEventListener('keydown', onWindowKey);

    return () => {
      window.removeEventListener('keydown', onWindowKey);
      engine.stop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleKey]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [battleKey, paused]);

  function toggleAssist() {
    const next = !assisted;
    setAssisted(next);
    engineRef.current?.setAssist(next);
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handleDash() {
    engineRef.current?.triggerDash();
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handleUltimate() {
    if (engineRef.current?.castUltimate()) {
      inkSynth.playChime(6);
    }
    canvasRef.current?.focus({ preventScroll: true });
  }

  const playerHpPct = hud ? Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100)) : 100;
  const bossHpPct = hud ? Math.max(0, Math.min(100, (hud.opponentHp / Math.max(1, hud.opponentMaxHp)) * 100)) : 100;
  const ragePct = hud ? Math.min(100, Math.floor(hud.rage)) : 0;
  const dashCd = hud?.dashCooldown ?? 0;
  const dashReady = dashCd <= 0.02 && !result;
  const dashProgress = Math.max(0, Math.min(1, 1 - dashCd / DASH_COOLDOWN_MAX));
  const ultReady = ragePct >= 100 && !result;
  const isReflecting = (hud?.reflectTimeLeft ?? 0) > 0;
  const isCharging = !!hud?.charging && !result;
  const isStunned = (hud?.stunTimeLeft ?? 0) > 0;
  const isCountering = (hud?.counterTimeLeft ?? 0) > 0;

  return (
    <div className="duel-stage-root" data-phase={hud?.phase ?? 1} data-counter={isCountering ? 'true' : 'false'}>
      {/* Top Boss HP Bar */}
      <div className="duel-boss-hud" data-enraged={hud?.phase === 2 ? 'true' : 'false'}>
        <div className="duel-boss-meta">
          <div className="duel-boss-identity">
            {opponentTitle && <span className="duel-boss-title">{opponentTitle}</span>}
            <strong>{opponentName}</strong>
            {opponentTag && <span className="ink-tag">{opponentTag}</span>}
            {hud && <DaoPressureBadge pressure={hud.daoPressure} />}
          </div>
          <div className="duel-boss-alerts">
            {hud?.phase === 2 && <span className="duel-pill is-awakened">二阶段觉醒</span>}
            {isReflecting && <span className="duel-pill is-reflect">金钟反伤 · 暂避锋芒！</span>}
            {isCharging && !isReflecting && (
              <span className="duel-pill is-charge">蓄力 · {ultReady ? '按空格打断！' : '留意红线'}</span>
            )}
            {isStunned && <span className="duel-pill is-stun">破招硬直</span>}
            {isCountering && <span className="duel-pill is-counter">破绽增伤 +55%</span>}
            {hud && (
              <span className="duel-boss-hp-num num-tabular">
                {formatNumber(Math.ceil(hud.opponentHp))} / {formatNumber(hud.opponentMaxHp)}
              </span>
            )}
          </div>
        </div>
        <div
          className="duel-boss-bar"
          role="progressbar"
          aria-label={`${opponentName}气血`}
          aria-valuenow={Math.round(bossHpPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="duel-boss-bar-fill" style={{ width: `${bossHpPct}%` }} />
          <i className="duel-boss-phase-mark" title="50% 二阶段觉醒线" aria-hidden="true" />
        </div>
      </div>

      {/* Arena Canvas Stage */}
      <div className="duel-canvas-shell">
        <div className={`duel-canvas-wrap ${hud?.perfectDodgeFlash ? 'is-dodge-flash' : ''}`}>
          <canvas
            ref={canvasRef}
            className="duel-canvas"
            aria-label={`与${opponentName}的论道擂台，移动走位躲避弹幕，右键或Shift墨影闪避，空格释放老祖神通`}
          />

          {/* Opening & Phase-2 Awakening Dialogue Banner */}
          {hud?.dialogue && !result && (
            <div className={`duel-dialogue-banner ${hud.phase === 2 ? 'is-awakening' : ''}`} role="status">
              <span className="duel-dialogue-seal" aria-hidden="true">{hud.phase === 2 ? '觉醒' : '论道'}</span>
              <div className="duel-dialogue-copy">
                <strong>{opponentName}</strong>
                <p>「{hud.dialogue}」</p>
              </div>
            </div>
          )}

          {/* Victory / Defeat Settlement Card */}
          {result && (
            <div className="duel-result-overlay" role="dialog" aria-label={result === 'victory' ? '论道大捷' : '惜败退台'}>
              <div className={`duel-result-card is-${result}`}>
                <span className="duel-result-stamp" aria-hidden="true">
                  {result === 'victory' ? victoryStamp : '惜败'}
                </span>
                <h3>{result === 'victory' ? victoryHeadline : `惜败于 ${opponentName}`}</h3>
                {result === 'victory' ? (
                  <>
                    {victorySubline && <p className="duel-result-sub">{victorySubline}</p>}
                    {victoryBadges.length > 0 && (
                      <div className="duel-reward-pills num-tabular">
                        {victoryBadges.map((badge) => (
                          <span key={badge} className="ink-tag ink-tag-gold">{badge}</span>
                        ))}
                      </div>
                    )}
                    <div className="duel-result-actions">
                      {primaryVictoryAction && (
                        <button type="button" className="ink-primary glow-gold-ready" onClick={primaryVictoryAction.onClick}>
                          <Sparkles size={15} aria-hidden="true" />
                          {primaryVictoryAction.label}
                        </button>
                      )}
                      {allowRematchOnVictory && (
                        <button type="button" className="ink-action" onClick={onRematch}>
                          <RotateCcw size={14} aria-hidden="true" />再战一场
                        </button>
                      )}
                      <button type="button" className={primaryVictoryAction ? 'ink-action' : 'ink-primary'} onClick={onExit}>
                        {exitLabel}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="duel-defeat-tip">{defeatTip}</p>
                    <div className="duel-result-actions">
                      <button type="button" className="ink-primary glow-gold-ready" onClick={onRematch}>
                        <RotateCcw size={15} aria-hidden="true" />立即再战
                      </button>
                      <button type="button" className="ink-action" onClick={onExit}>
                        {exitLabel}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Compact Control Dock */}
      <div className="duel-control-dock">
        <div className="duel-hp-box" aria-label={`护体气血 ${Math.ceil(hud?.playerHp ?? 0)} / ${Math.ceil(hud?.playerMaxHp ?? 0)}`}>
          <div className="duel-hp-label">
            <span><Shield size={14} aria-hidden="true" />护体气血</span>
            <strong className="num-tabular">
              {Math.ceil(hud?.playerHp ?? 0)} / {Math.ceil(hud?.playerMaxHp ?? 0)}
            </strong>
          </div>
          <div className="duel-hp-track">
            <div className="duel-hp-fill" style={{ width: `${playerHpPct}%` }} />
          </div>
        </div>

        <div className="duel-skill-controls">
          <button
            type="button"
            className={`duel-skill-btn is-dash ${dashReady ? 'is-ready' : ''}`}
            disabled={!dashReady}
            onClick={handleDash}
            aria-label="墨影闪避，快捷键右键或Shift"
            aria-keyshortcuts="Shift"
          >
            <span className="duel-ring-wrap" aria-hidden="true">
              <svg viewBox="0 0 36 36" className="duel-ring-svg">
                <circle cx="18" cy="18" r="15" className="duel-ring-bg" />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  className="duel-ring-fg"
                  strokeDasharray="94.25"
                  strokeDashoffset={94.25 * (1 - dashProgress)}
                />
              </svg>
              <Wind size={15} />
            </span>
            <span className="duel-skill-text">
              <strong>墨影闪避</strong>
              <small className="num-tabular">{dashReady ? '右键 / Shift' : `${dashCd.toFixed(1)}s`}</small>
            </span>
          </button>

          <button
            type="button"
            className={`duel-skill-btn is-ult ${ultReady ? 'is-ready glow-gold-ready' : ''}`}
            disabled={!ultReady}
            onClick={handleUltimate}
            aria-label={`老祖神通 ${ragePct}%，快捷键空格`}
            aria-keyshortcuts="Space"
          >
            <span className="duel-ult-fill" style={{ width: `${ragePct}%` }} aria-hidden="true" />
            <Zap size={16} aria-hidden="true" />
            <span className="duel-skill-text">
              <strong>{ultReady && isCharging ? '神通打断！' : '老祖神通'}</strong>
              <small className="num-tabular">{ultReady ? 'Space · 就绪' : `${ragePct}%`}</small>
            </span>
          </button>

          <button
            type="button"
            className={`ink-action duel-assist-btn ${assisted ? 'is-on' : ''}`}
            aria-pressed={assisted}
            onClick={toggleAssist}
            title="开启后将自动走位与满怒放神通，手动操作随时优先"
          >
            {assisted ? <Bot size={15} aria-hidden="true" /> : <MousePointer2 size={15} aria-hidden="true" />}
            <span>{assisted ? '辅助中' : '手动'}</span>
          </button>

          <button
            type="button"
            className="ink-action tower-retreat duel-retreat-btn"
            onClick={onExit}
            aria-label="退出擂台"
          >
            <Square size={13} aria-hidden="true" />
            <span>退台</span>
          </button>
        </div>
      </div>
    </div>
  );
}
