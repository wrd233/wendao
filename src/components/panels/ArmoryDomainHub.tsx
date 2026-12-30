import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookMarked, Flame, Lock, Sparkles, Star, Swords, Zap } from 'lucide-react';
import type { ArmorySectionId, GearSubTabId } from '../../data/fiveDomainsContract';
import { evaluateDisclosureNode, isGearSubTabUnlocked } from '../../engine/disclosureEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { RedDotBadge } from '../gameUi';
import { SceneUiContext, useSceneUi } from '../layout/SceneUi';

const GearPanel = lazy(() => import('./GearPanel').then((m) => ({ default: m.GearPanel })));
const ForgeHallPanel = lazy(() => import('./ForgeHallPanel').then((m) => ({ default: m.ForgeHallPanel })));
const RefiningPanel = lazy(() => import('./RefiningPanel').then((m) => ({ default: m.RefiningPanel })));
const AnnalsHallPanel = lazy(() => import('./AnnalsHallPanel').then((m) => ({ default: m.AnnalsHallPanel })));
const TalentsPanel = lazy(() => import('./TalentsPanel').then((m) => ({ default: m.TalentsPanel })));

interface ArmoryDomainHubProps {
  section: ArmorySectionId;
  gearTab: GearSubTabId;
  fromMountain?: boolean;
  onChangeSection: (section: ArmorySectionId) => void;
  onChangeGearTab: (tab: GearSubTabId) => void;
  onReturnMountain?: () => void;
}

const GEAR_TABS: ReadonlyArray<{
  id: GearSubTabId;
  label: string;
  Icon: typeof Swords;
  disclosureId: 'gear_enhance_main' | 'gear_forge_star' | 'gear_affix_reforge' | 'gear_annals_bond';
}> = [
  { id: 'enhance', label: '锋芒·兵形', Icon: Swords, disclosureId: 'gear_enhance_main' },
  { id: 'forge', label: '铸剑升星', Icon: Flame, disclosureId: 'gear_forge_star' },
  { id: 'inscribe', label: '铭纹引雷', Icon: Zap, disclosureId: 'gear_affix_reforge' },
  { id: 'annals', label: '器传本命', Icon: BookMarked, disclosureId: 'gear_annals_bond' },
];

export function ArmoryDomainHub({
  section,
  gearTab,
  fromMountain,
  onChangeSection,
  onChangeGearTab,
  onReturnMountain,
}: ArmoryDomainHubProps) {
  const state = useGameStore();
  const sceneUi = useSceneUi();
  const [lockedNote, setLockedNote] = useState<string | null>(null);

  useEffect(() => {
    if (!lockedNote) return;
    const t = window.setTimeout(() => setLockedNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [lockedNote]);

  const ux = useMemo(() => computeUxSignals(state), [state]);
  const starDisc = evaluateDisclosureNode(state, 'star_call_altar');
  const firstTenReady =
    state.grandTowerScale === 600 &&
    !state.starterGuardianPicked &&
    (state.realmIndex >= 1 || state.bestTowerWave >= 10);
  const starUrgent = Boolean(firstTenReady || state.immortalSeekTokens >= 10 || ux.talents.hasRedDot);
  const gearUrgent = Boolean(ux.gear.hasRedDot || ux.refining.hasRedDot);

  // Normalize 'form' into 'enhance' (both live inside GearPanel)
  const activeGearTab: GearSubTabId = gearTab === 'form' ? 'enhance' : gearTab;

  return (
    <section className="fd-domain-hub" aria-label="器阵总台 · 藏剑阁与星宫护道">
      <div className="fd-subnav">
        <div className="fd-subnav-tabs" role="tablist" aria-label="器阵分殿">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'gear'}
            data-armory-section="gear"
            className={`fd-subtab-btn${section === 'gear' ? ' is-active' : ''}`}
            onClick={() => onChangeSection('gear')}
          >
            <Swords size={15} aria-hidden="true" />
            <span>藏剑阁</span>
            {gearUrgent && <RedDotBadge show />}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'stars'}
            data-tutorial="stars" data-armory-section="stars"
            className={`fd-subtab-btn${section === 'stars' ? ' is-active' : ''}${!starDisc.unlocked ? ' is-locked' : ''}`}
            onClick={() => {
              if (!starDisc.unlocked) {
                setLockedNote(`请星台尚未开启 · ${starDisc.progressHint}`);
                return;
              }
              onChangeSection('stars');
            }}
          >
            {starDisc.unlocked ? <Star size={15} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
            <span>星宫护道</span>
            {starDisc.unlocked && starUrgent && <RedDotBadge show />}
          </button>
        </div>

        {fromMountain && onReturnMountain && (
          <button type="button" className="fd-subnav-return" onClick={onReturnMountain}>
            <ArrowLeft size={13} aria-hidden="true" />
            <span>返回仙山</span>
          </button>
        )}
      </div>

      {section === 'gear' && (
        <div className="fd-gear-subbar" role="tablist" aria-label="藏剑阁收束四脉">
          {GEAR_TABS.map(({ id, label, Icon, disclosureId }) => {
            const unlocked = id === 'enhance' || isGearSubTabUnlocked(state, id);
            const disc = evaluateDisclosureNode(state, disclosureId);
            if (!unlocked && disc.state === 'shrouded') return null;
            const isActive = activeGearTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-gear-subtab={id}
                className={`fd-gear-pill${isActive ? ' is-active' : ''}${!unlocked ? ' is-locked' : ''}`}
                onClick={() => {
                  if (!unlocked) {
                    setLockedNote(`${label} · ${disc.progressHint}`);
                    return;
                  }
                  setLockedNote(null);
                  onChangeGearTab(id);
                }}
              >
                {unlocked ? <Icon size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
                <span>{label}</span>
              </button>
            );
          })}
          {lockedNote && (
            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#f4ca73', whiteSpace: 'nowrap' }} role="status">
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} aria-hidden="true" />
              {lockedNote}
            </span>
          )}
        </div>
      )}

      {section === 'stars' && lockedNote && (
        <div className="fd-gear-subbar" role="status">
          <span style={{ fontSize: '0.74rem', color: '#f4ca73' }}>{lockedNote}</span>
        </div>
      )}

      <div className="fd-domain-body">
        <SceneUiContext.Provider value={{ ...sceneUi, embeddedInDomain: true }}>
          <Suspense fallback={<p className="panel-loading" role="status">开启殿堂…</p>}>
            {section === 'stars' ? (
              <TalentsPanel />
            ) : activeGearTab === 'forge' ? (
              <ForgeHallPanel />
            ) : activeGearTab === 'inscribe' ? (
              <RefiningPanel />
            ) : activeGearTab === 'annals' ? (
              <AnnalsHallPanel />
            ) : (
              <GearPanel />
            )}
          </Suspense>
        </SceneUiContext.Provider>
      </div>
    </section>
  );
}
