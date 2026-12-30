import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FastForward, RotateCw, Shield, Sparkles, Swords, X } from 'lucide-react';
import { inkSynth } from '../../../audio/inkSynth';
import {
  GUARDIAN_FACTIONS,
  GUARDIAN_ROLES,
  STAR_CALL_POOLS,
  STAR_GUARDIAN_MAP,
  type GuardianId,
  type GuardianPoolId,
} from '../../../data/starGuardians';
import {
  factionEmblemAsset,
  guardianPortraitAsset,
  guardianUltAsset,
  starIconAsset,
} from '../../../data/towerEcology';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { formatNumber } from '../../../utils/format';
import { GuardianPortrait } from './GuardianPortrait';

export interface StarCallRevealModalProps {
  outcomes: StarCallOutcome[];
  pool: GuardianPoolId;
  count: 1 | 10;
  currencyCount: number;
  currencyName: string;
  canDraw1: boolean;
  canDraw10: boolean;
  deployedIds?: readonly GuardianId[];
  onDrawAgain: (count: 1 | 10) => void;
  onOpenRoster: (guardianId?: GuardianId) => void;
  onGoTower?: () => void;
  onClose: () => void;
}

type RevealPhase = 'meteor' | 'splash' | 'grid';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function highestTierOf(outcomes: readonly StarCallOutcome[]): 'venerable' | 'guardian' | 'trace' {
  if (outcomes.some((o) => o.kind === 'guardian' && o.isVenerable)) return 'venerable';
  if (outcomes.some((o) => o.kind === 'guardian')) return 'guardian';
  return 'trace';
}

export function StarCallRevealModal({
  outcomes,
  pool,
  count,
  currencyCount,
  currencyName,
  canDraw1,
  canDraw10,
  deployedIds,
  onDrawAgain,
  onOpenRoster,
  onGoTower,
  onClose,
}: StarCallRevealModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reduced = prefersReducedMotion();
  const tier = useMemo(() => highestTierOf(outcomes), [outcomes]);

  // 收集本批抽中的大能用于全屏降世特写（尊者与新大能优先，最多依次展演 3 位防拖沓）
  const splashQueue = useMemo(() => {
    const heroes = outcomes.filter((o): o is StarCallOutcome & { guardianId: GuardianId } =>
      o.kind === 'guardian' && Boolean(o.guardianId),
    );
    const sorted = [...heroes].sort((a, b) => {
      const score = (x: StarCallOutcome) => (x.isVenerable ? 4 : 0) + (x.isNew ? 2 : 0);
      return score(b) - score(a);
    });
    const seen = new Set<GuardianId>();
    const unique: Array<StarCallOutcome & { guardianId: GuardianId }> = [];
    for (const item of sorted) {
      if (seen.has(item.guardianId)) continue;
      seen.add(item.guardianId);
      unique.push(item);
      if (unique.length >= 3) break;
    }
    return unique;
  }, [outcomes]);

  const [phase, setPhase] = useState<RevealPhase>(() =>
    reduced ? (count === 1 && splashQueue.length === 1 ? 'splash' : 'grid') : 'meteor',
  );
  const [splashIdx, setSplashIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(reduced ? outcomes.length : 0);
  const [selectedIdx, setSelectedIdx] = useState<number>(() => {
    const hi = outcomes.findIndex((o) => o.kind === 'guardian' && o.isVenerable);
    if (hi >= 0) return hi;
    const g = outcomes.findIndex((o) => o.kind === 'guardian');
    return g >= 0 ? g : 0;
  });

  // 挂载原生 top-layer dialog
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!el.open && typeof el.showModal === 'function') {
      try {
        el.showModal();
      } catch {
        el.setAttribute('open', '');
      }
    }
    return () => {
      if (el.open && typeof el.close === 'function') el.close();
    };
  }, []);

  // 每批新抽卡重置演出节奏
  useEffect(() => {
    const immediate = prefersReducedMotion();
    const hi = outcomes.findIndex((o) => o.kind === 'guardian' && o.isVenerable);
    const g = outcomes.findIndex((o) => o.kind === 'guardian');
    setSelectedIdx(hi >= 0 ? hi : g >= 0 ? g : 0);
    setSplashIdx(0);

    if (immediate) {
      setPhase('grid');
      setRevealedCount(outcomes.length);
      if (tier !== 'trace') inkSynth.playBreakthrough();
      else inkSynth.playChime(2);
      return;
    }

    setPhase('meteor');
    setRevealedCount(0);
    inkSynth.play({ kind: 'draw' });

    const meteorMs = tier === 'venerable' ? 980 : tier === 'guardian' ? 840 : 620;
    const t = window.setTimeout(() => {
      if (tier !== 'trace') inkSynth.playBreakthrough();
      else inkSynth.playChime(3);
      if (splashQueue.length > 0) {
        setPhase('splash');
      } else {
        setPhase('grid');
      }
    }, meteorMs);
    return () => window.clearTimeout(t);
  }, [outcomes, tier, splashQueue.length]);

  // 进 grid 阶段后按节拍逐张破封（单抽立即全显）
  useEffect(() => {
    if (phase !== 'grid') return;
    if (prefersReducedMotion() || outcomes.length <= 1) {
      setRevealedCount(outcomes.length);
      return;
    }
    setRevealedCount(0);
    const timers: number[] = [];
    outcomes.forEach((o, i) => {
      const id = window.setTimeout(() => {
        setRevealedCount((n) => Math.max(n, i + 1));
        if (o.kind === 'guardian') inkSynth.playChime(o.isVenerable ? 5 : 4);
        else if (i % 2 === 0) inkSynth.playChime(1);
      }, 60 + i * 95);
      timers.push(id);
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [phase, outcomes]);

  function skipToGrid() {
    setPhase('grid');
    setRevealedCount(outcomes.length);
    if (tier !== 'trace') inkSynth.playBreakthrough();
    else inkSynth.playChime(2);
  }

  function advanceSplash() {
    if (splashIdx + 1 < splashQueue.length) {
      setSplashIdx((i) => i + 1);
      inkSynth.playChime(4);
    } else {
      setPhase('grid');
    }
  }

  const poolCfg = STAR_CALL_POOLS[pool];
  const currencyIcon = pool === 'standard' ? 'star_talisman' : pool === 'faction' ? 'venerable_edict' : 'essence_stone';
  const guardianHits = outcomes.filter((o) => o.kind === 'guardian');
  const firstHeroId = splashQueue[0]?.guardianId;
  const inspected = outcomes[selectedIdx];
  const inspectedHero = inspected?.kind === 'guardian' && inspected.guardianId ? STAR_GUARDIAN_MAP[inspected.guardianId] : null;

  return (
    <dialog
      ref={dialogRef}
      className="sg-cinema-dialog"
      data-surface="lacquer"
      data-tier={tier}
      data-phase={phase}
      aria-label="请星降世演出"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="sg-cinema-backdrop" aria-hidden="true">
        <div className="sg-cinema-stars" />
        <div className="sg-cinema-glow" />
      </div>

      {/* 阶段一：星穹裂空降世前戏 */}
      {phase === 'meteor' && (
        <div
          className="sg-meteor-stage"
          role="button"
          tabIndex={0}
          aria-label="轻触跳过星穹降世前戏"
          onClick={skipToGrid}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              skipToGrid();
            }
          }}
        >
          <div className="sg-astrolabe-core" aria-hidden="true">
            <span className="sg-astro-ring is-outer" />
            <span className="sg-astro-ring is-mid" />
            <span className="sg-astro-ring is-inner" />
            <span className="sg-astro-beam" />
            <span className="sg-astro-burst" />
          </div>
          <div className="sg-meteor-caption">
            <span className="sg-meteor-kicker">{poolCfg.name} · {count} 连请星</span>
            <strong>
              {tier === 'venerable'
                ? '赤金破穹 · 尊者真意降临！'
                : tier === 'guardian'
                  ? '紫金贯霄 · 护道大能响应！'
                  : '星辉垂落 · 道痕凝印'}
            </strong>
          </div>
          <button
            type="button"
            className="sg-cinema-skip"
            onClick={(e) => {
              e.stopPropagation();
              skipToGrid();
            }}
          >
            <FastForward size={14} aria-hidden="true" />
            跳过
          </button>
        </div>
      )}

      {/* 阶段二：大能全屏降临特写 */}
      {phase === 'splash' && splashQueue[splashIdx] && (() => {
        const hit = splashQueue[splashIdx];
        const cfg = STAR_GUARDIAN_MAP[hit.guardianId];
        const faction = GUARDIAN_FACTIONS[cfg.faction];
        const role = GUARDIAN_ROLES[cfg.role];
        return (
          <div
            className={`sg-splash-stage ${hit.isVenerable ? 'is-venerable' : ''}`}
            style={{
              '--sg-hero-color': cfg.combat.color,
              '--sg-hero-accent': cfg.combat.accent,
            } as CSSProperties}
            role="button"
            tabIndex={0}
            aria-label={`${cfg.name}降世，轻触继续`}
            onClick={advanceSplash}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                advanceSplash();
              }
            }}
          >
            <div
              className="sg-splash-ult-bg"
              style={{ backgroundImage: `url("${guardianUltAsset(hit.guardianId)}")` }}
              aria-hidden="true"
            />
            <div className="sg-splash-ray" aria-hidden="true" />

            <button
              type="button"
              className="sg-cinema-skip"
              onClick={(e) => {
                e.stopPropagation();
                skipToGrid();
              }}
            >
              <FastForward size={14} aria-hidden="true" />
              直看总览
            </button>

            <div className="sg-splash-center">
              <div className="sg-splash-portrait-wrap">
                <img
                  src={guardianPortraitAsset(hit.guardianId, Boolean(hit.isVenerable))}
                  alt={cfg.name}
                  className="sg-splash-portrait"
                  draggable={false}
                />
                <span className="sg-splash-rank-seal">
                  {hit.isVenerable ? '九转尊者' : '五转大能'}
                </span>
              </div>

              <div className="sg-splash-info">
                <div className="sg-splash-badges">
                  <span className="sg-splash-faction" style={{ borderColor: faction.color, color: faction.color }}>
                    <img src={factionEmblemAsset(cfg.faction)} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                    {faction.name}
                  </span>
                  <span className="sg-splash-role">{role.short} · {cfg.path}</span>
                  <span className={`sg-splash-new ${hit.isNew ? 'is-new' : ''}`}>
                    {hit.isNew ? '新得大能！' : hit.convertedShards ? `满转→碎玉 +${hit.convertedShards}` : '本体魂印 +1'}
                  </span>
                </div>

                <h2 className="sg-splash-name">{cfg.name}</h2>
                <p className="sg-splash-quote">「{cfg.tagline}」</p>

                <div className="sg-splash-ult-box">
                  <small>招牌神通 · {cfg.ultimateName}</small>
                  <span>{cfg.ultimateDesc}</span>
                </div>
              </div>
            </div>

            <div className="sg-splash-hint">
              {splashIdx + 1 < splashQueue.length
                ? `轻触屏幕 · 下一位大能降临 (${splashIdx + 1}/${splashQueue.length})`
                : count > 1
                  ? '轻触屏幕 · 展开十连星符总览'
                  : '轻触屏幕 · 收纳星印'}
            </div>
          </div>
        );
      })()}

      {/* 阶段三：请星落成星符总览坛 */}
      {phase === 'grid' && (
        <div className="sg-grid-stage">
          <header className="sg-grid-header">
            <div>
              <span className="sg-grid-eyebrow">
                {poolCfg.name} · {count === 10 ? '十连星阵落成' : '单抽请星落成'}
              </span>
              <h3>
                {tier === 'venerable'
                  ? '天命垂青 · 尊者临凡！'
                  : guardianHits.length >= 2
                    ? `双星同辉 · 喜获 ${guardianHits.length} 位护道大能！`
                    : guardianHits.length === 1
                      ? '金光破云 · 护道大能入阵！'
                      : '星辉落定 · 资粮归囊'}
              </h3>
            </div>
            <button type="button" className="sg-grid-close" onClick={onClose} aria-label="关闭请星结果">
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className={`sg-cinema-cards ${outcomes.length === 1 ? 'is-single' : ''}`} role="group" aria-label="本次请星所得">
            {outcomes.map((o, i) => {
              const isOpen = i < revealedCount;
              const isSelected = selectedIdx === i;
              if (o.kind === 'guardian' && o.guardianId) {
                const cfg = STAR_GUARDIAN_MAP[o.guardianId];
                const faction = GUARDIAN_FACTIONS[cfg.faction];
                return (
                  <button
                    key={i}
                    type="button"
                    className={`sg-talisman is-guardian ${o.isVenerable ? 'is-venerable' : ''} ${isOpen ? 'is-open' : ''} ${isSelected ? 'is-selected' : ''}`}
                    style={{ '--sg-hero-color': cfg.combat.color, '--sg-delay': `${i * 45}ms` } as CSSProperties}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedIdx(i)}
                  >
                    <span className="sg-talisman-pillar" aria-hidden="true" />
                    <span className={`sg-talisman-tag ${o.isNew ? 'is-new' : ''}`}>
                      {o.isVenerable ? '九转尊者' : o.isNew ? '新大能' : '魂印+1'}
                    </span>
                    <GuardianPortrait id={o.guardianId} rank={o.isVenerable ? 2 : 0} size="md" />
                    <strong className="sg-talisman-name">{cfg.name}</strong>
                    <small className="sg-talisman-sub" style={{ color: faction.color }}>
                      {faction.short} · {GUARDIAN_ROLES[cfg.role].short}
                    </small>
                    {o.convertedShards ? (
                      <em className="sg-talisman-bonus">碎玉 +{o.convertedShards}</em>
                    ) : null}
                  </button>
                );
              }
              if (o.kind === 'traces' && o.tracesFaction) {
                const faction = GUARDIAN_FACTIONS[o.tracesFaction];
                return (
                  <button
                    key={i}
                    type="button"
                    className={`sg-talisman is-trace ${isOpen ? 'is-open' : ''} ${isSelected ? 'is-selected' : ''}`}
                    style={{ '--sg-delay': `${i * 45}ms` } as CSSProperties}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedIdx(i)}
                  >
                    <span className="sg-talisman-pillar" aria-hidden="true" />
                    <img src={factionEmblemAsset(o.tracesFaction)} className="sg-talisman-icon" alt="" aria-hidden="true" />
                    <strong className="sg-talisman-name" style={{ color: faction.color }}>
                      {faction.short}道痕
                    </strong>
                    <span className="sg-talisman-qty num-tabular">×{o.tracesAmount}</span>
                    {o.bonusLabel && <em className="sg-talisman-bonus">{o.bonusLabel}</em>}
                  </button>
                );
              }
              return (
                <button
                  key={i}
                  type="button"
                  className={`sg-talisman is-gift ${isOpen ? 'is-open' : ''} ${isSelected ? 'is-selected' : ''}`}
                  style={{ '--sg-delay': `${i * 45}ms` } as CSSProperties}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIdx(i)}
                >
                  <span className="sg-talisman-pillar" aria-hidden="true" />
                  <img src={starIconAsset('essence_stone')} className="sg-talisman-icon" alt="" aria-hidden="true" />
                  <strong className="sg-talisman-name">占星厚礼</strong>
                  <em className="sg-talisman-bonus">{o.bonusLabel ?? '星道资粮'}</em>
                </button>
              );
            })}
          </div>

          {/* 选中详情速览条 */}
          {inspectedHero && (
            <div className="sg-grid-inspect">
              <GuardianPortrait id={inspectedHero.id} rank={inspected?.isVenerable ? 2 : 0} size="sm" />
              <div className="sg-grid-inspect-copy">
                <strong>
                  {inspectedHero.name}
                  <small> · {GUARDIAN_FACTIONS[inspectedHero.faction].name} · {inspectedHero.path}</small>
                  {deployedIds?.includes(inspectedHero.id) && (
                    <span className="sg-deployed-pill"> · 已自动入阵</span>
                  )}
                </strong>
                <span>{inspectedHero.tagline}</span>
              </div>
              <button
                type="button"
                className="sg-inspect-roster-btn"
                onClick={() => {
                  onClose();
                  onOpenRoster(inspectedHero.id);
                }}
              >
                <Shield size={13} aria-hidden="true" />
                布阵
              </button>
            </div>
          )}

          {/* 底部畅爽连抽操作坞 */}
          <footer className="sg-grid-footer">
            <span className="sg-grid-wallet num-tabular">
              <img src={starIconAsset(currencyIcon)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />
              余 {currencyName} <strong>{formatNumber(currencyCount)}</strong>
            </span>

            <div className="sg-grid-actions">
              {firstHeroId && onGoTower && (
                <button
                  type="button"
                  className="sg-cinema-btn is-gold"
                  onClick={() => {
                    onClose();
                    onGoTower();
                  }}
                >
                  <Swords size={14} aria-hidden="true" />
                  进塔试手
                </button>
              )}

              {firstHeroId && (
                <button
                  type="button"
                  className="sg-cinema-btn is-jade"
                  onClick={() => {
                    onClose();
                    onOpenRoster(firstHeroId);
                  }}
                >
                  <Shield size={14} aria-hidden="true" />
                  布阵升转
                </button>
              )}

              <button
                type="button"
                className="sg-cinema-btn is-secondary"
                disabled={count === 10 ? !canDraw10 : !canDraw1}
                onClick={() => onDrawAgain(count)}
              >
                <RotateCw size={14} aria-hidden="true" />
                {count === 10 ? '再请十连' : '再请一抽'}
              </button>

              <button type="button" className={`sg-cinema-btn ${firstHeroId && onGoTower ? 'is-secondary' : 'is-gold'}`} onClick={onClose}>
                <Sparkles size={14} aria-hidden="true" />
                收入囊中
              </button>
            </div>
          </footer>
        </div>
      )}
    </dialog>
  );
}
