import { SceneResources } from '../shell/ResourceBook';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookMarked, Flame, Gift, Lock, RotateCcw, Sparkles, Star, Swords, Zap } from 'lucide-react';
import type { ArmorySectionId, GearSubTabId } from '../../data/fiveDomainsContract';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { readCofferEvolutionView } from '../../engine/cofferEvolutionEngine';
import { evaluateDisclosureNode, isGearSubTabUnlocked } from '../../engine/disclosureEngine';
import { body23 } from '../../engine/natalCraft/lifetime/core';
import { readResonanceView } from '../../engine/resonanceEngine';
import { isSectRelicGifted } from '../../engine/sectLegacyEngine';
import { computeUxSignals } from '../../engine/uxSignals';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { RedDotBadge } from '../gameUi';
import { emitJuiceFly } from '../gameUi/GameJuice';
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
  const coffer = useMemo(() => readCofferEvolutionView(state), [state]);
  const resonance = useMemo(() => readResonanceView(state), [state]);
  const trialCandidates = useMemo(() => {
    if (!resonance.unlocked || !state.relicLifetime) return [];
    const seated = new Set(Object.values(state.relicLifetime.slots));
    return state.relicLifetime.items
      .filter((item) =>
        body23(item) &&
        item.form === item.species &&
        RELIC_MAP[item.species]?.slot === 'weapon' &&
        !seated.has(item.id) &&
        state.ownedRelics.includes(item.species) &&
        !isSectRelicGifted(state, item.species),
      )
      .slice(0, 3);
  }, [resonance.unlocked, state]);
  const donorName = useMemo(() => {
    if (!resonance.donorId || !state.relicLifetime) return null;
    const item = state.relicLifetime.items.find((o) => o.id === resonance.donorId);
    return item ? (RELIC_MAP[item.species]?.name ?? item.species) : null;
  }, [resonance.donorId, state.relicLifetime]);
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
        <div className="fd-subnav-tabs" data-local-scroll role="tablist" aria-label="器阵分殿">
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
          {section === 'stars' && <SceneResources section="talents" label="星盘灵资" compact />}
          {section === 'gear' && gearTab === 'inscribe' && <SceneResources section="gear" label="洗练石" compact />}
        </div>

        {fromMountain && onReturnMountain && (
          <button type="button" className="fd-subnav-return" onClick={onReturnMountain}>
            <ArrowLeft size={13} aria-hidden="true" />
            <span>返回仙山</span>
          </button>
        )}
      </div>

      {section === 'gear' && (
        <div className="fd-gear-subbar" data-local-scroll role="tablist" aria-label="藏剑阁收束四脉">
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
          {(coffer.starterEssence > 0 || coffer.starterReforge > 0) && (
            <button
              type="button"
              className="fd-starter-pill"
              data-v13="armory-coffer-starter"
              onClick={() => {
                if (state.claimCofferStarter()) emitJuiceFly({ kind: 'stones', count: 6 });
              }}
            >
              <Gift size={12} aria-hidden="true" />
              <span>
                领初备 {coffer.starterEssence > 0 ? `+${coffer.starterEssence}魄` : `+${coffer.starterReforge}洗练石`}
              </span>
            </button>
          )}
          {lockedNote && (
            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#f4ca73', whiteSpace: 'nowrap' }} role="status">
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} aria-hidden="true" />
              {lockedNote}
            </span>
          )}
        </div>
      )}

      {section === 'gear' && resonance.unlocked && (resonance.donorId || trialCandidates.length > 0) && (
        <div className="fd-resonance-bar" data-v13="resonance-bar">
          {resonance.donorId && resonance.effective > resonance.level ? (
            <>
              <span className="fd-resonance-text num-tabular">
                <Sparkles size={12} aria-hidden="true" />
                共鸣试剑生效：借<strong>{donorName ?? '闲置主兵'}</strong>九成锋芒（{resonance.level} 级 → <strong>{resonance.effective} 级</strong>）
              </span>
              <button
                type="button"
                className="fd-resonance-btn"
                data-v13="resonance-revert"
                onClick={() => state.equipWithResonance(resonance.donorId!)}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>换回原兵</span>
              </button>
            </>
          ) : (
            <>
              <span className="fd-resonance-text">
                <Sparkles size={12} aria-hidden="true" />
                共鸣试剑（不移原兵强化，借九成锋芒即试）：
              </span>
              <div className="fd-resonance-picks">
                {trialCandidates.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="fd-resonance-btn"
                    data-v13={`resonance-try-${item.species}`}
                    onClick={() => state.equipWithResonance(item.id)}
                  >
                    试 {RELIC_MAP[item.species]?.name ?? item.species}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {section === 'stars' && lockedNote && (
        <div className="fd-gear-subbar" data-local-scroll role="status">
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
