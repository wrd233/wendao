import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BookMarked, Compass, Flame, Sparkles, Star, Swords, Users, Zap } from 'lucide-react';
import type { ArmorySectionId, GearSubTabId } from '../../data/fiveDomainsContract';
import type { GuardianId } from '../../data/starGuardians';
import { evaluateDisclosureNode, isGearSubTabUnlocked } from '../../engine/disclosureEngine';
import { readStarGuardians, starPoolUnlocked } from '../../engine/starGuardians/engine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { SceneUiContext, useSceneUi } from '../layout/SceneUi';
import { Action, OneLine, SceneSeal, type SceneSealRoute } from '../system';
import { StarCallAltar } from './star/StarCallAltar';
import { StarGuardianRoster } from './star/StarGuardianRoster';
import { consumeStarHallTab, requestStarHallTab } from './star/starTabIntent';
import '../../styles/scenes/armory.css';

const GearPanel = lazy(() => import('./GearPanel').then((m) => ({ default: m.GearPanel })));
const ForgeHallPanel = lazy(() => import('./ForgeHallPanel').then((m) => ({ default: m.ForgeHallPanel })));
const RefiningPanel = lazy(() => import('./RefiningPanel').then((m) => ({ default: m.RefiningPanel })));
const AnnalsHallPanel = lazy(() => import('./AnnalsHallPanel').then((m) => ({ default: m.AnnalsHallPanel })));
const TalentsPanel = lazy(() => import('./TalentsPanel').then((m) => ({ default: m.TalentsPanel })));

type StarSubTab = 'call' | 'roster' | 'chart' | 'reflection';

interface ArmoryDomainHubProps {
  section: ArmorySectionId;
  gearTab: GearSubTabId;
  fromMountain?: boolean;
  onChangeSection: (section: ArmorySectionId) => void;
  onChangeGearTab: (tab: GearSubTabId) => void;
  onReturnMountain?: () => void;
}

const GEAR_LOCATION: Record<GearSubTabId, string> = {
  enhance: '锋芒',
  form: '锋芒',
  forge: '铸剑',
  inscribe: '铭纹',
  annals: '器录',
};

const STAR_LOCATION: Record<StarSubTab, string> = {
  call: '请星台',
  roster: '护道',
  chart: '星盘',
  reflection: '映星',
};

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
  const sg = readStarGuardians(state);
  const [lockedNote, setLockedNote] = useState<string | null>(null);
  const [focusGuardian, setFocusGuardian] = useState<GuardianId | null>(null);
  const [starTab, setStarTab] = useState<StarSubTab>(() => {
    const requested = consumeStarHallTab();
    if (requested) return requested;
    if (
      starPoolUnlocked(state, 'standard') &&
      (Object.keys(sg.owned).length === 0 || state.immortalSeekTokens >= 10 || state.grandTowerScale === 600)
    ) {
      return 'call';
    }
    return 'chart';
  });

  useEffect(() => {
    const requested = consumeStarHallTab();
    if (requested) setStarTab(requested);
  }, [section, sceneUi.guide?.anchor]);

  useEffect(() => {
    if (sceneUi.guide?.system === 'talents' && sceneUi.guide.anchor === 'read-first-ten') {
      setStarTab('call');
    }
  }, [sceneUi.guide]);

  useEffect(() => {
    if (!lockedNote) return;
    const t = window.setTimeout(() => setLockedNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [lockedNote]);

  const starDisc = evaluateDisclosureNode(state, 'star_call_altar');
  const activeGearTab: GearSubTabId = gearTab === 'form' ? 'enhance' : gearTab;
  const firstTenReady =
    state.grandTowerScale === 600 &&
    !state.starterGuardianPicked &&
    (state.realmIndex >= 1 || state.bestTowerWave >= 10);

  // Consolidate all Armory sub-halls into a SINGLE P03 SceneSeal route directory (05 §7 / R01 <=112px mobile)
  const sealRoutes = useMemo<SceneSealRoute[]>(() => {
    const routes: SceneSealRoute[] = [
      {
        id: 'gear:enhance',
        label: '藏剑阁 · 锋芒',
        subtitle: '主兵佩戴、同槽对比与锋芒推演',
        icon: <Swords size={15} aria-hidden="true" />,
      },
    ];

    const gearSpecs = [
      { id: 'forge' as const, label: '铸剑升星', subtitle: '炼魄铸兵与星阶突破', icon: <Flame size={15} aria-hidden="true" />, discId: 'gear_forge_star' as const },
      { id: 'inscribe' as const, label: '铭纹引雷', subtitle: '词条洗练与器纹刻录', icon: <Zap size={15} aria-hidden="true" />, discId: 'gear_affix_reforge' as const },
      { id: 'annals' as const, label: '器传本命', subtitle: '历世器录与本命道兵', icon: <BookMarked size={15} aria-hidden="true" />, discId: 'gear_annals_bond' as const },
    ];

    for (const spec of gearSpecs) {
      const unlocked = isGearSubTabUnlocked(state, spec.id);
      const disc = evaluateDisclosureNode(state, spec.discId);
      if (!unlocked && disc.state === 'shrouded') continue;
      routes.push({
        id: `gear:${spec.id}`,
        label: spec.label,
        subtitle: spec.subtitle,
        icon: spec.icon,
        disabled: !unlocked,
        disabledReason: disc.progressHint,
      });
    }

    routes.push({
      id: 'stars:call',
      label: '星宫 · 请星台',
      subtitle: '请星令、双人初缘与保底',
      icon: <Star size={15} aria-hidden="true" />,
      badge: firstTenReady ? '首礼' : undefined,
      disabled: !starDisc.unlocked,
      disabledReason: starDisc.progressHint,
    });

    if (starDisc.unlocked) {
      routes.push(
        {
          id: 'stars:roster',
          label: '星宫 · 护道名册',
          subtitle: '出战小队、破转与本命仙蛊',
          icon: <Users size={15} aria-hidden="true" />,
          badge: `${Object.keys(sg.owned).length}/15`,
        },
        {
          id: 'stars:chart',
          label: '星宫 · 问道星盘',
          subtitle: '悟道点、星宿与虚空星孔',
          icon: <Compass size={15} aria-hidden="true" />,
          badge: state.talentPoints > 0 ? `${state.talentPoints}点` : undefined,
        },
        {
          id: 'stars:reflection',
          label: '星宫 · 映星台',
          subtitle: '星台映照与秘术共鸣',
          icon: <Sparkles size={15} aria-hidden="true" />,
        },
      );
    }

    return routes;
  }, [state, sg.owned, starDisc.unlocked, starDisc.progressHint, firstTenReady]);

  const currentRouteId = section === 'stars' ? `stars:${starTab}` : `gear:${activeGearTab}`;

  function handleSelectRoute(routeId: string) {
    setLockedNote(null);
    if (routeId.startsWith('gear:')) {
      const nextTab = routeId.slice('gear:'.length) as GearSubTabId;
      onChangeGearTab(nextTab);
      if (section !== 'gear') onChangeSection('gear');
      return;
    }
    if (routeId.startsWith('stars:')) {
      if (!starDisc.unlocked) {
        setLockedNote(`请星台尚未开启 · ${starDisc.progressHint}`);
        return;
      }
      const nextStar = routeId.slice('stars:'.length) as StarSubTab;
      setStarTab(nextStar);
      if (nextStar === 'chart' || nextStar === 'reflection') {
        requestStarHallTab(nextStar);
      }
      if (section !== 'stars') onChangeSection('stars');
    }
  }

  function handleSwitchCoreHall() {
    if (section === 'gear') {
      if (!starDisc.unlocked) {
        setLockedNote(`请星台尚未开启 · ${starDisc.progressHint}`);
        return;
      }
      setStarTab('call');
      onChangeSection('stars');
    } else {
      onChangeGearTab('enhance');
      onChangeSection('gear');
    }
  }

  const loading = (
    <div style={{ flex: 1, display: 'grid', placeItems: 'center' }} role="status">
      <span className="wd-t2">开启殿堂…</span>
    </div>
  );

  return (
    <section
      className="wd-armory-scene"
      data-ui="v16"
      data-scene="armory"
      aria-label="器阵总台 · 藏剑阁与星宫护道"
    >
      {/* Single P03 SceneSeal: Title + Route Directory Drawer + Direct Switch to Opposite Core Hall */}
      <SceneSeal
        title={section === 'stars' ? '星宫' : '藏剑阁'}
        location={section === 'stars' ? STAR_LOCATION[starTab] : GEAR_LOCATION[activeGearTab]}
        routes={sealRoutes}
        currentRouteId={currentRouteId}
        onSelectRoute={handleSelectRoute}
        back={fromMountain && onReturnMountain ? { label: '仙山', onBack: onReturnMountain } : undefined}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            {section === 'stars' && (
              <Action
                tone="secondary"
                size="compact"
                icon={starTab === 'roster' ? <Star size={14} aria-hidden="true" /> : <Users size={14} aria-hidden="true" />}
                verb={starTab === 'roster' ? '请星台' : '护道培养'}
                dataAttrs={{ 'data-star-nav': starTab === 'roster' ? 'call' : 'roster' }}
                onIntent={() => setStarTab(starTab === 'roster' ? 'call' : 'roster')}
              />
            )}
            <Action
              tone="secondary"
              size="compact"
              icon={section === 'gear' ? <Star size={14} aria-hidden="true" /> : <Swords size={14} aria-hidden="true" />}
              verb={section === 'gear' ? '请星台' : '藏剑阁'}
              dataAttrs={
                section === 'gear'
                  ? { 'data-armory-section': 'stars', 'data-tutorial': 'stars' }
                  : { 'data-armory-section': 'gear' }
              }
              onIntent={handleSwitchCoreHall}
            />
          </div>
        }
      />

      {lockedNote && (
        <div className="wd-armory-lock-toast">
          <OneLine kind="blocker" value={lockedNote} />
        </div>
      )}

      <div className="wd-armory-body">
        <SceneUiContext.Provider value={{ ...sceneUi, embeddedInDomain: true }}>
          <Suspense fallback={loading}>
            {section === 'stars' ? (
              starTab === 'call' ? (
                <StarCallAltar
                  onOpenRoster={(gid) => {
                    setFocusGuardian(gid ?? null);
                    setStarTab('roster');
                  }}
                />
              ) : starTab === 'roster' ? (
                <StarGuardianRoster
                  initialGuardianId={focusGuardian}
                  onGoCall={() => setStarTab('call')}
                />
              ) : (
                <div className="wd-armory-legacy-host" data-ui="v15">
                  <TalentsPanel />
                </div>
              )
            ) : activeGearTab === 'forge' ? (
              <div className="wd-armory-legacy-host" data-ui="v15">
                <ForgeHallPanel />
              </div>
            ) : activeGearTab === 'inscribe' ? (
              <div className="wd-armory-legacy-host" data-ui="v15">
                <RefiningPanel />
              </div>
            ) : activeGearTab === 'annals' ? (
              <div className="wd-armory-legacy-host" data-ui="v15">
                <AnnalsHallPanel />
              </div>
            ) : (
              <GearPanel />
            )}
          </Suspense>
        </SceneUiContext.Provider>
      </div>
    </section>
  );
}
