import { useEffect, useRef, useState } from 'react';
import { Bot, MousePointer2, RotateCcw, Shield, ShieldAlert, Sparkles, Square, Swords, Wind, Zap } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import { DUEL_PARRY_COOLDOWN, type DuelEngine, type DuelHud, type DuelOptions, type DuelResult } from '../../engine/combat/DuelEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { formatNumber } from '../../utils/format';
import { useGameStore } from '../../store/useGameStore';

export const DUEL_PATTERN_LABEL: Record<DuelPatternId, string> = {
  spiral_barrage: '螺旋弹幕',
  blink_slash: '瞬步连斩',
  hazard_zones: '毒火禁区',
  golden_reflect: '金钟反伤',
  turret_summon: '墨傀炮台',
  cross_grid: '交叉雷阵',
  safe_eye: '乾坤安全眼',
  mirror_clones: '真假分身',
  orbit_blades: '回旋剑轮',
  expanding_rings: '镇岳灵环',
  vortex_pull: '归墟黑洞',
  quake_slam: '三连地裂',
  sword_rain: '万剑封天',
  thunder_pillars: '引雷石柱',
  toxic_tide: '九幽毒潮',
  star_beams: '周天星束',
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
  manualOnly?: boolean;
  createEngine: (options: DuelOptions) => DuelEngine | null;
  opponentName: string;
  opponentTitle?: string;
  opponentTag?: string;
  victoryStamp: string;
  victoryHeadline: string;
  victorySubline?: string;
  newCuratedBoxes?: number;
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
  manualOnly = false,
  createEngine,
  opponentName,
  opponentTitle,
  opponentTag,
  victoryStamp,
  victoryHeadline,
  victorySubline,
  victoryBadges,
  newCuratedBoxes,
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
  const createRef = useRef(createEngine);
  const onResultRef = useRef(onResult);
  createRef.current = createEngine;
  onResultRef.current = onResult;

  const [hud, setHud] = useState<DuelHud | null>(null);
  const [result, setResult] = useState<DuelResult | null>(null);
  const [assisted, setAssisted] = useState(false);
  useInkScene(hud && !result ? 'battle' : null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setResult(null);

    const engine = createRef.current({
      screenShakeEnabled: () => useGameStore.getState().screenShakeEnabled,
      onHud: setHud,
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

    return () => {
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

  function handleStyleSkill() {
    engineRef.current?.castStyleSkill();
    canvasRef.current?.focus({ preventScroll: true });
  }

  function handleParry() {
    engineRef.current?.triggerParry();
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
  const poisePct = hud ? Math.max(0, Math.min(100, Math.round((hud.poise / Math.max(1, hud.maxPoise)) * 100))) : 100;
  const staggered = !!hud?.staggerTimeLeft;
  const ragePct = hud ? Math.min(100, Math.floor(hud.rage)) : 0;
  const dashCd = hud?.dashCooldown ?? 0;
  const actionsEnabled = !!hud && !result && !paused && !hud.grandmasterSeal?.shattering;
  const dashReady = actionsEnabled && dashCd === 0;
  const dashCdPct = Math.max(0, Math.min(100, (dashCd / DASH_COOLDOWN_MAX) * 100));
  const ultReady = actionsEnabled && !hud?.forbidUltimate && ragePct >= 100;
  const skillCd = hud?.skillCooldown ?? 0;
  const skillMaxCd = Math.max(0.1, hud?.skillMaxCooldown ?? 1);
  const skillReady = actionsEnabled && skillCd === 0;
  const skillCdPct = Math.max(0, Math.min(100, (skillCd / skillMaxCd) * 100));
  const parryCd = hud?.parryCooldown ?? 0;
  const parryReady = actionsEnabled && parryCd === 0;
  const parryCdPct = Math.max(0, Math.min(100, (parryCd / DUEL_PARRY_COOLDOWN) * 100));
  const isReflecting = (hud?.reflectTimeLeft ?? 0) > 0;
  const charge = !result && hud?.charging;
  const isStunned = (hud?.stunTimeLeft ?? 0) > 0;
  const isCountering = (hud?.counterTimeLeft ?? 0) > 0;

  const topAlerts: Array<{ key: string; cls: string; text: string }> = [];
  if (hud?.grandmasterSeal) {
    topAlerts.push({ key: 'seal', cls: 'is-gold', text: hud.grandmasterSeal.shattering
      ? '真意已碎 · 一击斩相' : '真意护体 · 破本门规矩可碎印' });
  } else if (hud?.ruleBadge) {
    topAlerts.push({ key: 'rule', cls: 'is-gold', text: hud.ruleBadge });
  }
  if (isReflecting) {
    topAlerts.push({ key: 'reflect', cls: 'is-reflect', text: '金钟反伤' });
  } else if (staggered && hud) {
    topAlerts.push({ key: 'stagger', cls: 'is-stagger', text: `气海失守 ×2 · ${hud.staggerTimeLeft.toFixed(1)}s` });
  } else if (charge) {
    topAlerts.push({ key: 'charge', cls: 'is-charge', text: `${DUEL_PATTERN_LABEL[charge]}${ultReady ? ' · 可断' : ''}` });
  } else if (isStunned) {
    topAlerts.push({ key: 'stun', cls: 'is-stun', text: '破招硬直' });
  }
  if (topAlerts.length < 2) {
    if (isCountering && !staggered) {
      topAlerts.push({ key: 'counter', cls: 'is-counter', text: '破绽 +55%' });
    } else if (hud?.phase === 2) {
      topAlerts.push({ key: 'phase2', cls: 'is-awakened', text: '二阶觉醒' });
    }
  }

  return (
    <div className="duel-stage-root" data-phase={hud?.phase ?? 1} data-counter={isCountering ? 'true' : 'false'}>
      {/* Ultra-slim Top Boss HUD */}
      <div className="duel-boss-hud" data-enraged={hud?.phase === 2 ? 'true' : 'false'} data-staggered={staggered ? 'true' : 'false'}>
        <div className="duel-boss-meta">
          <div className="duel-boss-identity">
            {opponentTitle && <span className="duel-boss-title">{opponentTitle}</span>}
            <strong>{opponentName}</strong>
            {opponentTag && <span className="duel-boss-tag">{opponentTag}</span>}
            {hud && <DaoPressureBadge pressure={hud.daoPressure} compact />}
          </div>
          <div className="duel-boss-alerts">
            {topAlerts.map((alert) => (
              <span key={alert.key} className={`duel-pill ${alert.cls} num-tabular`}>{alert.text}</span>
            ))}
            {hud && (
              <span className="duel-boss-hp-num num-tabular">
                {formatNumber(Math.ceil(hud.opponentHp))} / {formatNumber(hud.opponentMaxHp)}
              </span>
            )}
          </div>
        </div>
        <div className="duel-boss-meters">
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
          <div
            className={`duel-poise-bar ${staggered ? 'is-broken' : ''}`}
            role="progressbar"
            aria-label={`${opponentName}定力`}
            aria-valuenow={poisePct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="duel-poise-fill" style={{ width: `${staggered ? 100 : poisePct}%` }} />
          </div>
        </div>
      </div>

      {/* Arena Canvas Stage */}
      <div className="duel-canvas-shell">
        <div className={`duel-canvas-wrap ${hud?.perfectDodgeFlash ? 'is-dodge-flash' : ''}`}>
          <canvas
            ref={canvasRef}
            className="duel-canvas"
            aria-label={`与${opponentName}的论道擂台。WASD 或方向键走位，Q 战技，E 弹反，Shift 闪避，空格释放神通`}
          />

          {hud?.grandmasterSeal && !hud.grandmasterSeal.shattering && (
            <div className="duel-seal-hint" role="status">{hud.grandmasterSeal.hint}</div>
          )}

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
            <div className="duel-result-overlay" data-new-curated-boxes={newCuratedBoxes} role="dialog" aria-label={result === 'victory' ? '论道大捷' : '惜败退台'}>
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

      {/* Bottom Single-Row Compact Action Dock */}
      <div className="duel-control-dock">
        <div className="duel-hp-box" aria-label={`护体气血 ${Math.ceil(hud?.playerHp ?? 0)} / ${Math.ceil(hud?.playerMaxHp ?? 0)}`}>
          <div className="duel-hp-label">
            <span><Shield size={12} aria-hidden="true" />气血</span>
            <strong className="num-tabular">
              {Math.ceil(hud?.playerHp ?? 0)}/{Math.ceil(hud?.playerMaxHp ?? 0)}
            </strong>
          </div>
          <div className="duel-hp-track">
            <div className="duel-hp-fill" style={{ width: `${playerHpPct}%` }} />
          </div>
        </div>

        <div className="duel-skill-controls">
          {hud && (
            <>
              <button
                type="button"
                className={`duel-skill-btn is-style ${skillReady ? 'is-ready' : ''}`}
                disabled={!skillReady}
                onClick={handleStyleSkill}
                aria-label={`${hud.skillName}，快捷键Q`}
                aria-keyshortcuts="Q"
              >
                {!skillReady && <span className="duel-cd-mask" style={{ height: `${skillCdPct}%` }} aria-hidden="true" />}
                <kbd className="duel-keycap" aria-hidden="true">Q</kbd>
                <Swords size={14} aria-hidden="true" />
                <span className="duel-skill-text">
                  <strong>{hud.skillName}</strong>
                  <small className="num-tabular">{skillReady ? '就绪' : `${skillCd.toFixed(1)}s`}</small>
                </span>
              </button>

              <button
                type="button"
                className={`duel-skill-btn is-parry ${parryReady ? 'is-ready' : ''}`}
                disabled={!parryReady}
                onClick={handleParry}
                aria-label="剑气弹反，快捷键E"
                aria-keyshortcuts="E"
              >
                {!parryReady && <span className="duel-cd-mask" style={{ height: `${parryCdPct}%` }} aria-hidden="true" />}
                <kbd className="duel-keycap" aria-hidden="true">E</kbd>
                <Shield size={14} aria-hidden="true" />
                <span className="duel-skill-text">
                  <strong>弹反</strong>
                  <small className="num-tabular">{parryReady ? '就绪' : `${parryCd.toFixed(1)}s`}</small>
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`duel-skill-btn is-dash ${dashReady ? 'is-ready' : ''}`}
            disabled={!dashReady}
            onClick={handleDash}
            aria-label="墨影闪避，快捷键右键或Shift"
            aria-keyshortcuts="Shift"
          >
            {!dashReady && <span className="duel-cd-mask" style={{ height: `${dashCdPct}%` }} aria-hidden="true" />}
            <kbd className="duel-keycap" aria-hidden="true">Shift</kbd>
            <Wind size={14} aria-hidden="true" />
            <span className="duel-skill-text">
              <strong>闪避</strong>
              <small className="num-tabular">{dashReady ? '就绪' : `${dashCd.toFixed(1)}s`}</small>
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
            <kbd className="duel-keycap" aria-hidden="true">Space</kbd>
            <Zap size={14} aria-hidden="true" />
            <span className="duel-skill-text">
              <strong>{hud?.forbidUltimate ? '已封禁' : ultReady && charge ? '打断！' : '神通'}</strong>
              <small className="num-tabular">{hud?.forbidUltimate ? '血契' : ultReady ? '满怒' : `${ragePct}%`}</small>
            </span>
          </button>

          {!manualOnly && <button
            type="button"
            className={`ink-action duel-util-btn duel-assist-btn ${assisted ? 'is-on' : ''}`}
            aria-pressed={assisted}
            onClick={toggleAssist}
            aria-label={assisted ? '关闭辅助托管' : '开启辅助托管'}
            title="自动走位、战技、防御和神通。手动走位优先"
          >
            {assisted ? <Bot size={14} aria-hidden="true" /> : <MousePointer2 size={14} aria-hidden="true" />}
            <span>{assisted ? '辅助' : '手动'}</span>
          </button>}

          <button
            type="button"
            className="ink-action tower-retreat duel-util-btn duel-retreat-btn"
            onClick={onExit}
            aria-label="退出擂台"
          >
            <Square size={12} aria-hidden="true" />
            <span>退台</span>
          </button>
        </div>
      </div>
    </div>
  );
}
