import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import type { PrimaryDomainId } from '../../data/fiveDomainsContract';
import { WORLD_BOSS_SPECS } from '../../data/playerLoopContract';
import { toGrandStageRef } from '../../data/grandTowerContract';
import { evaluateDomainTabs } from '../../engine/disclosureEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { cultivationGoal } from '../../engine/attentionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { evaluateReincarnationGate } from '../../engine/reincarnationArtifactEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { readDailyRoutineSummary } from '../../engine/worldBossMetaEngine';
import { RedDotBadge } from '../gameUi';
import type { GameState } from '../../types/game';

interface FiveDomainDockProps {
  state: GameState;
  activeDomain: PrimaryDomainId;
  onSelectDomain: (domain: PrimaryDomainId) => void;
}

export function FiveDomainDock({ state, activeDomain, onSelectDomain }: FiveDomainDockProps) {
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
    const worldBossOpen = state.grandTowerScale === 600 && state.bestTowerWave >= WORLD_BOSS_SPECS[0].raidUnlockStage;
    const routine = worldBossOpen ? readDailyRoutineSummary(state) : null;

    const mountainUrgent = Boolean(
      ux.cave.hasRedDot ||
      ux.alchemy.hasRedDot ||
      ux.clones.hasRedDot ||
      ux.sect.hasRedDot ||
      ux.laws.hasRedDot ||
      rebirth?.ready ||
      rebirth?.hasPendingArtifactChoice,
    );
    const mountainSoft = Boolean(ux.market.hasRedDot || ux.codex.hasRedDot);

    const worldUrgent = Boolean(
      state.rescueEvent ||
      state.sectInvasion ||
      (routine && routine.worldBossTickets >= routine.worldBossTicketCap),
    );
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
      mountain: { urgent: mountainUrgent, soft: !mountainUrgent && mountainSoft },
      world: { urgent: worldUrgent, soft: !worldUrgent && worldSoft },
      tower: { urgent: towerUrgent, soft: false },
      cultivation: { urgent: cultivationUrgent, soft: false },
      armory: { urgent: armoryUrgent, soft: false },
    } satisfies Record<PrimaryDomainId, { urgent: boolean; soft: boolean }>;
  }, [state]);

  const stageLabel = state.grandTowerScale === 600 && state.bestTowerWave > 0
    ? toGrandStageRef(state.bestTowerWave + 1).label
    : null;

  return (
    <div className="fd-dock-wrap">
      {lockedToast && (
        <div className="fd-dock-toast" role="status" aria-live="polite">
          {lockedToast}
        </div>
      )}
      <nav className="fd-dock" data-surface="lacquer" aria-label="五域主导航">
        {tabs.map(({ spec, unlocked, lockedHint }) => {
          const isActive = activeDomain === spec.id;
          const isCenter = spec.id === 'tower';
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
              </span>
              <span className="fd-dock-label">{spec.shortLabel}</span>
              {isCenter && stageLabel && <small className="fd-dock-sub num-tabular">{stageLabel}</small>}
              {unlocked && sig.urgent && <RedDotBadge show />}
              {unlocked && sig.soft && <span className="fd-dock-jade-pip" aria-hidden="true" />}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
