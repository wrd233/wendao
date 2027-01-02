import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import type { PrimaryDomainId } from '../../data/fiveDomainsContract';
import { toGrandStageRef } from '../../data/grandTowerContract';
import { evaluateDomainTabs } from '../../engine/disclosureEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { cultivationGoal } from '../../engine/attentionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { evaluateReincarnationGate } from '../../engine/reincarnationArtifactEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { RedDotBadge } from '../gameUi';
import { DomainDock, type DomainDockItem } from '../system';
import type { GameState } from '../../types/game';

interface FiveDomainDockProps {
  state: GameState;
  activeDomain: PrimaryDomainId;
  onSelectDomain: (domain: PrimaryDomainId) => void;
  variant?: 'v15' | 'v16';
}

export function FiveDomainDock({ state, activeDomain, onSelectDomain, variant = 'v15' }: FiveDomainDockProps) {
  const [lockedToast, setLockedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!lockedToast) return;
    const timer = window.setTimeout(() => setLockedToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [lockedToast]);

  const tabs = useMemo(() => evaluateDomainTabs(state).filter((t) => t.visible), [state]);

  const signals = useMemo(() => {
    const ux = computeUxSignals(state);
    const cave = evaluateGameCave(state);
    const stats = computeDerivedStats(state, cave);
    const goal = cultivationGoal(state, stats.caveQiPerSec, cave);
    const rebirth = state.grandTowerScale === 600 ? evaluateReincarnationGate(state) : null;
    const mountainUrgent = Boolean(
      ux.clones.hasRedDot ||
      ux.laws.hasRedDot ||
      rebirth?.ready ||
      rebirth?.hasPendingArtifactChoice,
    );
    const mountainSoft = Boolean(ux.codex.hasRedDot);

    const worldUrgent = false;
    const worldSoft = Boolean(ux.arena.hasRedDot || ux.school.hasRedDot);

    const towerUrgent = Boolean(ux.combat.hasRedDot || (state.heartDemonPool?.pendingBoxes.length ?? 0) > 0);
    const cultivationUrgent = Boolean(goal.ready || ux.meridian.hasRedDot);

    const firstTenReady =
      state.grandTowerScale === 600 &&
      !state.starterGuardianPicked &&
      (state.realmIndex >= 1 || state.bestTowerWave >= 10);
    const armoryUrgent = Boolean(
      ux.gear.hasRedDot ||
      firstTenReady ||
      state.immortalSeekTokens >= 10 ||
      ux.talents.hasRedDot,
    );

    return {
      mountain: { urgent: mountainUrgent, soft: !mountainUrgent && mountainSoft, ready: false },
      world: { urgent: worldUrgent, soft: !worldUrgent && worldSoft, ready: false },
      tower: { urgent: towerUrgent, soft: false, ready: false },
      cultivation: { urgent: cultivationUrgent, soft: false, ready: goal.ready },
      armory: { urgent: armoryUrgent, soft: false, ready: false },
    } satisfies Record<PrimaryDomainId, { urgent: boolean; soft: boolean; ready: boolean }>;
  }, [state]);

  const stageLabel = state.grandTowerScale === 600 && state.bestTowerWave > 0
    ? toGrandStageRef(state.bestTowerWave + 1).label
    : null;

  if (variant === 'v16') {
    const items: DomainDockItem[] = tabs.map(({ spec, unlocked, lockedHint }) => {
      const sig = signals[spec.id];
      const signal = !unlocked
        ? false
        : sig.ready
          ? 'gold'
          : sig.urgent
            ? 'cinnabar'
            : sig.soft
              ? 'jade'
              : false;
      return {
        id: spec.id,
        label: spec.label,
        shortLabel: spec.shortLabel,
        icon: spec.tabIconAsset,
        subLabel: spec.id === 'tower' && stageLabel ? stageLabel : undefined,
        unlocked,
        lockedHint: lockedHint ?? undefined,
        signal,
      };
    });

    return (
      <DomainDock
        visible={items}
        current={activeDomain}
        onVisit={(id) => onSelectDomain(id as PrimaryDomainId)}
      />
    );
  }

  return (
    <div className="fd-dock-wrap">
      {lockedToast && (
        <div className="fd-dock-toast" role="status" aria-live="polite">
          {lockedToast}
        </div>
      )}
      <nav className="fd-dock" data-surface="lacquer" data-tab-count={tabs.length} aria-label="五域主导航">
        {tabs.map(({ spec, unlocked, lockedHint }) => {
          const isActive = activeDomain === spec.id;
          const isCenter = spec.id === 'tower' && tabs.length >= 3;
          const sig = signals[spec.id];
          return (
            <button
              key={spec.id}
              type="button"
              data-domain-tab={spec.id}
              data-locked={unlocked ? undefined : 'true'}
              aria-current={isActive ? 'page' : undefined}
              aria-label={unlocked ? spec.label : `${spec.label}（未解锁：${lockedHint}）`}
              className={`fd-dock-btn${isCenter ? ' is-center' : ''}${isActive ? ' is-active' : ''}${!unlocked ? ' is-locked' : ''}`}
              onClick={() => {
                if (!unlocked) {
                  setLockedToast(`${spec.label}尚未开启 · ${lockedHint}`);
                  return;
                }
                setLockedToast(null);
                onSelectDomain(spec.id);
              }}
            >
              <span className="fd-dock-icon-wrap">
                <img
                  src={spec.tabIconAsset}
                  alt=""
                  aria-hidden="true"
                  className="fd-dock-icon"
                  draggable={false}
                />
                {!unlocked && (
                  <span className="fd-dock-lock-badge" aria-hidden="true">
                    <Lock size={10} />
                  </span>
                )}
                {unlocked && sig.urgent && <RedDotBadge show />}
                {unlocked && sig.soft && <span className="fd-dock-jade-pip" aria-hidden="true" />}
              </span>
              <span className="fd-dock-label">{spec.shortLabel}</span>
              {spec.id === 'tower' && stageLabel && <small className="fd-dock-sub num-tabular">{stageLabel}</small>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
