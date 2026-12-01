import { TalentsPanel } from './components/panels/TalentsPanel';
import { SchoolPanel } from './components/panels/SchoolPanel';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Gem, Gift, Hourglass, ScrollText, Settings2, Sparkles } from 'lucide-react';
import { GlossaryProvider } from './components/glossary/GlossaryContext';
import { GlossaryPopover } from './components/glossary/GlossaryPopover';
import { GoalCompass } from './components/layout/GoalCompass';
import { ResourceJade } from './components/layout/ResourceJade';
import { JadeDispatch } from './components/layout/JadeDispatch';
import { SystemNavigation } from './components/layout/SystemNavigation';
import { SceneUiContext } from './components/layout/SceneUi';
import { sheetBelongsToScene, sheetForGuide, type SceneSheet } from './components/layout/sceneRouting';
import { useSpotlight, type SpotlightRequest } from './components/layout/useSpotlight';
import { AscensionModal } from './components/modals/AscensionModal';
import { CuratedPickModal } from './components/modals/CuratedPickModal';
import { DaoBodySheet } from './components/modals/DaoBodySheet';
import { LongevityChestSheet } from './components/modals/LongevityChestSheet';
import { RefiningModal } from './components/modals/RefiningModal';
import { ResourceSinkSheet } from './components/modals/ResourceSinkSheet';
import { SaveModal } from './components/modals/SaveModal';
import { SceneIntroSheet } from './components/modals/SceneIntroSheet';
import { TribulationModal } from './components/modals/TribulationModal';
import { inkSynth } from './audio/inkSynth';
import { OfflineBriefingModal } from './components/modals/OfflineBriefingModal';
import { MarketPanel } from './components/panels/MarketPanel';
import { MeridianPanel } from './components/panels/MeridianPanel';
import { getRealmByIndex, MAHAYANA_REALM_INDEX } from './data/realms';
import { isSceneIntroId } from './data/lore';
import { totalLongevityChests } from './engine/glossaryEngine';
import { MAX_WARP_SECONDS } from './engine/progressionEngine';
import { computeDerivedStats } from './engine/modifierEngine';
import { cultivationGoal, gameAttention } from './engine/attentionEngine';
import { evaluateGameCave } from './engine/caveGrid';
import { gateRoute, mainQuestView, type QuestRoute } from './engine/questEngine';
import { firstSceneIntro } from './engine/sceneIntroProgress';
import { useGameStore } from './store/useGameStore';
import type { SceneIntroId, SystemId } from './types/game';
import { formatNumber } from './utils/format';

const CombatPanel = lazy(() => import('./components/panels/CombatPanel').then(({ CombatPanel }) => ({ default: CombatPanel })));
const CavePanel = lazy(() => import('./components/panels/CavePanel').then(({ CavePanel }) => ({ default: CavePanel })));
const LawsPanel = lazy(() => import('./components/panels/LawsPanel').then(({ LawsPanel }) => ({ default: LawsPanel })));
const SectPanel = lazy(() => import('./components/panels/SectPanel').then(({ SectPanel }) => ({ default: SectPanel })));
const PrestigePanel = lazy(() => import('./components/panels/PrestigePanel').then(({ PrestigePanel }) => ({ default: PrestigePanel })));
const CodexPanel = lazy(() => import('./components/panels/CodexPanel').then(({ CodexPanel }) => ({ default: CodexPanel })));
const AlchemyPanel = lazy(() => import('./components/panels/AlchemyPanel').then(({ AlchemyPanel }) => ({ default: AlchemyPanel })));
const ClonePanel = lazy(() => import('./components/panels/ClonePanel').then(({ ClonePanel }) => ({ default: ClonePanel })));
const GearPanel = lazy(() => import('./components/panels/GearPanel').then(({ GearPanel }) => ({ default: GearPanel })));
const RefiningPanel = lazy(() => import('./components/panels/RefiningPanel').then(({ RefiningPanel }) => ({ default: RefiningPanel })));

export default function App() {
  const state = useGameStore();
  const [sheetRequest, setSheet] = useState<SceneSheet | null>(null);
  const [guideRequest, setGuide] = useState<SpotlightRequest | null>(null);
  const [arriving, setArriving] = useState<{ scene: SceneIntroId; epoch: number } | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  const quest = mainQuestView(state, cave, goal.gates);
  const attention = gameAttention(state, stats, goal.ready);
  const canWarp = state.timeDew >= 1 && state.timeWarpRemainingSec <= MAX_WARP_SECONDS - 60;
  const pendingChests = totalLongevityChests(state.longevityChests);
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;
  const ritual = !!(state.tribulation || state.tribulationResult || state.refiningTrial || state.refiningResult ||
    state.ascensionTrial || state.ascensionResult);
  const showSave = sheetRequest === 'shell:save';
  const blocking = ritual || (!!state.pendingOfflineSummary && !showSave);
  const canArrive = !blocking && !showSave && state.pendingDestinyChoices.length === 0;
  const firstIntro = canArrive ? firstSceneIntro(state) : null;
  const autoIntro = firstIntro || (canArrive && arriving?.scene === state.activeTab && arriving.epoch === state.saveEpoch
    ? arriving.scene : null);
  const sheet = autoIntro ? `${autoIntro}:intro` as const
    : !blocking && sheetBelongsToScene(sheetRequest, state.activeTab) ? sheetRequest : null;
  const introScene = isSceneIntroId(state.activeTab) && sheet === `${state.activeTab}:intro` ? state.activeTab : null;
  const guide = !blocking && guideRequest?.epoch === state.saveEpoch && guideRequest.system === state.activeTab &&
    guideRequest.sheet === sheet ? guideRequest : null;

  const openSheet = useCallback((next: SceneSheet) => {
    setGuide(null);
    setSheet(next);
  }, []);
  const closeSheet = useCallback(() => {
    setSheet(null);
    setGuide(null);
  }, []);
  const sceneUi = useMemo(() => ({ sheet, guide, openSheet, closeSheet }), [sheet, guide, openSheet, closeSheet]);
  const { rememberSceneIntro, saveEpoch, setActiveTab } = state;
  const prevCuratedRef = useRef(state.pendingCuratedPick);
  useEffect(() => {
    const prev = prevCuratedRef.current;
    prevCuratedRef.current = state.pendingCuratedPick;
    if (!prev && state.pendingCuratedPick && !blocking && !showSave && !autoIntro) {
      setSheet('shell:curated');
    }
  }, [state.pendingCuratedPick, blocking, showSave, autoIntro]);
  useLayoutEffect(() => {
    if (!firstIntro) return;
    setArriving({ scene: firstIntro, epoch: saveEpoch });
    rememberSceneIntro(firstIntro);
  }, [firstIntro, rememberSceneIntro, saveEpoch]);
  const navigate = useCallback((system: SystemId) => {
    closeSheet();
    setActiveTab(system);
  }, [closeSheet, setActiveTab]);
  const navigateToGoal = useCallback((system: SystemId) => {
    navigate(system);
    window.requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }, [navigate]);

  const followGuide = (target: QuestRoute) => {
    const next = sheetForGuide(target);
    state.setActiveTab(target.system);
    setSheet(next);
    setGuide({ ...target, sheet: next, epoch: state.saveEpoch });
  };

  const attemptRite = () => {
    if (state.realmIndex === MAHAYANA_REALM_INDEX) {
      followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '选纪元传承，叩仙门' });
      return;
    }
    closeSheet();
    state.attemptBreakthrough();
  };

  const clearGuide = useCallback((request: SpotlightRequest) => setGuide((current) => current === request ? null : current), []);
  useSpotlight(shell, main, guide, clearGuide);

  useEffect(() => {
    inkSynth.enabled = state.soundEnabled;
  }, [state.soundEnabled]);

  useEffect(() => {
    let last = performance.now();
    let hiddenAt: number | null = document.hidden ? Date.now() : null;
    useGameStore.getState().saveNow();

    const tickTimer = window.setInterval(() => {
      const now = performance.now();
      if (hiddenAt === null) {
        const seconds = (now - last) / 1000;
        if (seconds >= 2) useGameStore.getState().resumeFromBackground(Date.now() - seconds * 1000);
        else useGameStore.getState().tick(seconds);
      }
      last = now;
    }, 100);
    const saveTimer = window.setInterval(() => {
      if (hiddenAt === null) useGameStore.getState().saveNow();
    }, 15000);

    const pause = () => {
      if (hiddenAt !== null) return;
      hiddenAt = Date.now();
      useGameStore.getState().saveNow();
    };
    const resume = () => {
      if (document.hidden || hiddenAt === null) return;
      const since = hiddenAt;
      hiddenAt = null;
      last = performance.now();
      useGameStore.getState().resumeFromBackground(since);
    };
    const visibility = () => document.hidden ? pause() : resume();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
    };
  }, []);

  return (
    <GlossaryProvider onNavigate={navigateToGoal} onOpenSheet={openSheet}>
    <SceneUiContext.Provider value={sceneUi}>
    <div ref={shell} className="app-shell" data-quest-ready={!!quest?.ready}>
      <header className="app-masthead">
        <div className="masthead-content">
          <button
            type="button"
            className="masthead-brand masthead-brand-btn"
            onClick={() => openSheet('shell:daobody')}
            aria-label={`打开道体总览玉简，当前 ${realm.name}，第 ${state.reincarnationCount + 1} 世`}
            title="查看道体六维总览与属性溯源"
          >
            <span className="masthead-seal ink-seal" aria-hidden="true">长生</span>
            <div>
              <h1>问鼎长生录</h1>
              <p>
                <strong className="realm-name">{realm.name}</strong>
                <span className="masthead-life"> · 第 {state.reincarnationCount + 1} 世</span>
                <span className="masthead-daobody-cue" aria-hidden="true">道体</span>
              </p>
            </div>
          </button>
          <div className="masthead-resources">
            <ResourceJade kind="qi" value={state.qi} cap={realm.qiCap} rate={stats.qiPerSec} onClick={() => openSheet('shell:temper')} />
            <ResourceJade kind="spirit" value={state.spirit} cap={stats.spiritMax} onClick={() => openSheet('shell:temper')} />
          </div>
          <div className="masthead-assets num-tabular">
            <span className="masthead-stones" aria-label={`灵石 ${formatNumber(state.spiritStones)}`} title="灵石"><Gem size={15} aria-hidden="true" /><strong>{formatNumber(state.spiritStones)}</strong></span>
            {pendingPicks > 0 && (
              <button
                type="button"
                onClick={() => openSheet('shell:curated')}
                className="ink-action dew-button chest-button curated-masthead-btn glow-gold-ready"
                aria-label={`天机择宝，待择 ${pendingPicks} 匣`}
                title="开启天机择宝 · 三选一"
              >
                <Sparkles size={15} aria-hidden="true" /> {pendingPicks}
              </button>
            )}
            {pendingChests > 0 && (
              <button
                type="button"
                onClick={() => openSheet('shell:chests')}
                className="ink-action dew-button chest-button chest-ready"
                aria-label={`长生岁华匣，待开 ${pendingChests} 匣`}
                title="开启长生岁华匣"
              >
                <Gift size={15} aria-hidden="true" /> {pendingChests}
              </button>
            )}
            <button type="button" onClick={state.useTimeDewWarp} disabled={!canWarp} className={`ink-action dew-button ${canWarp ? 'dew-ready' : ''}`}
              aria-label={`岁月凝露 ${Math.floor(state.timeDew)}`} title="消耗 1 滴岁月凝露开启 5× 流速 60 秒">
              <Hourglass size={15} aria-hidden="true" /> {Math.floor(state.timeDew)}
              {state.timeWarpRemainingSec > 0 && <span className="dew-time" aria-label={`五倍流速余 ${Math.ceil(state.timeWarpRemainingSec)} 秒`}>{Math.ceil(state.timeWarpRemainingSec)}s</span>}
            </button>
            <button type="button" className="masthead-icon" aria-label="玉简传书" title="玉简传书" onClick={() => openSheet('shell:dispatch')}>
              <ScrollText size={16} aria-hidden="true" />
            </button>
            <button type="button" className="masthead-icon" aria-label="存档与设置" title="存档与设置" onClick={() => openSheet('shell:save')}>
              <Settings2 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <GoalCompass key={`quest-${state.saveEpoch}`} quest={quest} goal={goal} shortcut={attention.shortcut} onNavigate={navigateToGoal}
        onGuide={followGuide} onGate={(gate) => followGuide(gateRoute(state, gate))} onClaim={state.claimMainQuest} onBreakthrough={attemptRite} />
      <main ref={main} tabIndex={-1} id="active-system" className="app-stage" data-system={state.activeTab} key={`stage-${state.saveEpoch}`}>
          {state.activeTab === 'talents' && <TalentsPanel />}
          {state.activeTab === 'school' && <SchoolPanel />}
          {state.activeTab === 'market' && <MarketPanel />}
          {state.activeTab === 'meridian' && <MeridianPanel onBreakthrough={attemptRite} />}
          {state.activeTab === 'combat' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">锁妖塔开启中…</p>}>
            <CombatPanel suspended={!!sheet || showSave || blocking} />
          </Suspense>}
          {state.activeTab === 'cave' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">洞府开启中…</p>}>
            <CavePanel />
          </Suspense>}
          {state.activeTab === 'gear' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">剑匣开启中…</p>}>
            <GearPanel />
          </Suspense>}
          {state.activeTab === 'alchemy' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">丹房开启中…</p>}>
            <AlchemyPanel />
          </Suspense>}
          {state.activeTab === 'codex' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">仙录展开中…</p>}>
            <CodexPanel />
          </Suspense>}
          {state.activeTab === 'clones' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">元婴出窍中…</p>}>
            <ClonePanel />
          </Suspense>}
          {state.activeTab === 'sect' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">宗门开启中…</p>}>
            <SectPanel />
          </Suspense>}
          {state.activeTab === 'refining' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">引雷台开启中…</p>}>
            <RefiningPanel />
          </Suspense>}
          {state.activeTab === 'prestige' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">轮回台开启中…</p>}>
            <PrestigePanel />
          </Suspense>}
          {state.activeTab === 'laws' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">星盘开启中…</p>}>
            <LawsPanel />
          </Suspense>}
      </main>
      <SystemNavigation active={state.activeTab} unlocked={state.unlockedSystems} attention={attention} onNavigate={navigate} />
      <span className="sr-only" role="status">{guide?.hint}</span>

      {sheet === 'shell:dispatch' && <JadeDispatch logs={state.logs} />}
      {sheet === 'shell:daobody' && <DaoBodySheet onNavigate={navigateToGoal} />}
      {sheet === 'shell:temper' && <ResourceSinkSheet />}
      {sheet === 'shell:chests' && <LongevityChestSheet />}
      {sheet === 'shell:curated' && state.pendingCuratedPick && <CuratedPickModal />}
      {introScene && <SceneIntroSheet key={`${introScene}-${saveEpoch}`} scene={introScene}
        onClose={autoIntro ? () => setArriving(null) : closeSheet} />}
      {showSave && !ritual && <SaveModal onClose={closeSheet} />}
      {!showSave && !ritual && <OfflineBriefingModal onNavigate={navigateToGoal} />}
      <TribulationModal />
      <RefiningModal />
      <AscensionModal onNavigate={navigateToGoal} />
      <GlossaryPopover />
    </div>
    </SceneUiContext.Provider>
    </GlossaryProvider>
  );
}
