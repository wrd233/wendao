import { DAO_IDS } from './data/daoLadder';
import { daoSheetId, DaoLadderSheet } from './components/layout/SingularityEntry';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { inkSynth } from './audio/inkSynth';
import { GlossaryProvider } from './components/glossary/GlossaryContext';
import { GlossaryPopover } from './components/glossary/GlossaryPopover';
import { HubMountain } from './components/hub/HubMountain';
import { BreakthroughGatesSheet } from './components/layout/GoalCompass';
import { JadeDispatch } from './components/layout/JadeDispatch';
import { SceneUiContext } from './components/layout/SceneUi';
import { sheetBelongsToScene, sheetForGuide, type SceneSheet } from './components/layout/sceneRouting';
import { useSpotlight, type SpotlightRequest } from './components/layout/useSpotlight';
import { AscensionModal } from './components/modals/AscensionModal';
import { CuratedPickModal } from './components/modals/CuratedPickModal';
import { DaoBodySheet } from './components/modals/DaoBodySheet';
import { LongevityChestSheet } from './components/modals/LongevityChestSheet';
import { OfflineBriefingModal } from './components/modals/OfflineBriefingModal';
import { QuestScrollSheet } from './components/modals/QuestScrollSheet';
import { RefiningModal } from './components/modals/RefiningModal';
import { SaveModal } from './components/modals/SaveModal';
import { SceneIntroSheet } from './components/modals/SceneIntroSheet';
import { TribulationModal } from './components/modals/TribulationModal';
import { MarketPanel } from './components/panels/MarketPanel';
import { MeridianPanel } from './components/panels/MeridianPanel';
import { ArenaPanel } from './components/panels/ArenaPanel';
import { SchoolPanel } from './components/panels/SchoolPanel';
import { TalentsPanel } from './components/panels/TalentsPanel';
import { isSceneIntroId } from './data/lore';
import { getRealmByIndex } from './data/realms';
import { formatNumber } from './utils/format';
import { InkSheet } from './components/modals/InkSheet';
import { CultivationDuel, StoryDuel } from './components/panels/CultivationDuel';
import type { StoryChapterId } from './data/mainQuest';
import { cultivationGoal, gameAttention } from './engine/attentionEngine';
import { evaluateGameCave } from './engine/caveGrid';
import { totalLongevityChests } from './engine/glossaryEngine';
import { computeDerivedStats } from './engine/modifierEngine';
import { MAX_WARP_SECONDS } from './engine/progressionEngine';
import { gateRoute, mainQuestView, type QuestRoute } from './engine/questEngine';
import { firstSceneIntro } from './engine/sceneIntroProgress';
import { useGameStore } from './store/useGameStore';
import type { SceneIntroId, SystemId } from './types/game';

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

export type ActiveView = 'hub' | SystemId;

export default function App() {
  const state = useGameStore();
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    state.pendingDestinyChoices.length > 0 ? 'prestige' : 'hub',
  );
  const [towerChallenge, setTowerChallenge] = useState(false);
  const [sheetRequest, setSheet] = useState<SceneSheet | null>(null);
  const [guideRequest, setGuide] = useState<SpotlightRequest | null>(null);
  const [arriving, setArriving] = useState<{ scene: SceneIntroId; epoch: number } | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  const quest = mainQuestView(state, cave, goal.gates);
  const attention = gameAttention(state, stats, goal.ready);
  const canWarp = state.timeDew >= 1 && state.timeWarpRemainingSec <= MAX_WARP_SECONDS - 60;
  const pendingChests = totalLongevityChests(state.longevityChests);
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;
  const ritual = !!(state.realmCelebration || state.tribulation || state.tribulationResult || state.refiningTrial || state.refiningResult ||
    state.ascensionTrial || state.ascensionResult);
  const showSave = sheetRequest === 'shell:save';
  const blocking = ritual || (!!state.pendingOfflineSummary && !showSave);
  const inScene = activeView !== 'hub';
  const canArrive = inScene && !blocking && !showSave && state.pendingDestinyChoices.length === 0;
  const firstIntro = canArrive ? firstSceneIntro(state) : null;
  const duelKind = !blocking && (sheetRequest === 'shell:rank-duel' ? 'rank' : sheetRequest === 'shell:mirror-duel' ? 'mirror' : sheetRequest === 'shell:rescue-duel' ? 'rescue' : null);
  const storyDuelId = !blocking && sheetRequest?.startsWith('shell:story-duel:')
    ? (sheetRequest.slice('shell:story-duel:'.length) as StoryChapterId)
    : null;
  const autoIntro = firstIntro || (canArrive && arriving?.scene === activeView && arriving.epoch === state.saveEpoch
    ? arriving.scene : null);
  const sheet = autoIntro ? `${autoIntro}:intro` as const
    : !blocking && sheetRequest && (
      sheetRequest.startsWith('shell:') || (inScene && sheetBelongsToScene(sheetRequest, activeView))
    ) ? sheetRequest : null;
  const introScene = inScene && isSceneIntroId(activeView) && sheet === `${activeView}:intro` ? activeView : null;
  const guideMatchesView = !!guideRequest && (
    (inScene && guideRequest.system === activeView) ||
    (!inScene && guideRequest.system === 'meridian' && (guideRequest.anchor === 'dantian' || guideRequest.anchor === 'breakthrough'))
  );
  const guide = !blocking && guideRequest?.epoch === state.saveEpoch && guideMatchesView &&
    guideRequest.sheet === sheet ? guideRequest : null;

  const { rememberSceneIntro, saveEpoch, setActiveTab } = state;

  // Return cleanly to panoramic mountain whenever save epoch resets/imports
  const prevEpochRef = useRef(saveEpoch);
  useEffect(() => {
    if (prevEpochRef.current === saveEpoch) return;
    prevEpochRef.current = saveEpoch;
    setSheet(null);
    setGuide(null);
    setActiveView(useGameStore.getState().pendingDestinyChoices.length > 0 ? 'prestige' : 'hub');
  }, [saveEpoch]);

  // Auto-open prestige scene if player just reincarnated and must choose innate destiny
  useEffect(() => {
    if (state.pendingDestinyChoices.length > 0 && activeView === 'hub') {
      setActiveTab('prestige');
      setActiveView('prestige');
    }
  }, [state.pendingDestinyChoices.length, activeView, setActiveTab]);

  const closeSheet = useCallback(() => {
    setSheet(null);
    setGuide(null);
  }, []);

  const closeDuel = useCallback(() => {
    closeSheet();
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }, [closeSheet]);

  const returnToHub = useCallback(() => {
    closeSheet();
    setActiveView('hub');
    setTowerChallenge(false);
  }, [closeSheet]);

  const navigate = useCallback((system: SystemId) => {
    closeSheet();
    setActiveTab(system);
    setActiveView(system);
  }, [closeSheet, setActiveTab]);

  const startTowerChallenge = () => {
    setTowerChallenge(true);
    navigate('combat');
  };
  const clearTowerChallenge = useCallback(() => setTowerChallenge(false), []);

  const navigateToGoal = useCallback((system: SystemId) => {
    navigate(system);
    window.requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }, [navigate]);

  const openSheet = useCallback((next: SceneSheet) => {
    if (next === 'shell:temper') {
      setGuide(null);
      setSheet(null);
      setActiveView('hub');
      return;
    }
    setGuide(null);
    setSheet(next);
  }, []);

  const sceneUi = useMemo(
    () => ({ sheet, guide, openSheet, closeSheet, returnToHub, navigateTo: navigate }),
    [sheet, guide, openSheet, closeSheet, returnToHub, navigate],
  );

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

  // Esc in an uncluttered sub-scene returns smoothly to the mountain Hub
  useEffect(() => {
    if (!inScene) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (sheet || showSave || blocking || document.querySelector('dialog[open]')) return;
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement) return;
      returnToHub();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inScene, sheet, showSave, blocking, returnToHub]);

  const followGuide = useCallback((target: QuestRoute) => {
    const stayOnHub = !inScene && target.system === 'meridian' &&
      (target.anchor === 'dantian' || target.anchor === 'breakthrough');
    if (stayOnHub) {
      setSheet(null);
      setGuide({ ...target, sheet: null, epoch: state.saveEpoch });
      return;
    }
    const next = sheetForGuide(target);
    setActiveTab(target.system);
    setActiveView(target.system);
    setSheet(next);
    setGuide({ ...target, sheet: next, epoch: state.saveEpoch });
  }, [inScene, setActiveTab, state.saveEpoch]);

  const attemptRite = () => {
    const rite = state.attemptBreakthrough();
    if (rite === 'ascension') {
      followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '选纪元传承，叩仙门' });
      return;
    }
    closeSheet();
    if (rite === 'mirror') setSheet('shell:mirror-duel');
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
        <div
          ref={shell}
          className="app-shell v5-shell"
          data-view={activeView}
          data-quest-ready={!!quest?.ready}
        >
          <main
            ref={main}
            tabIndex={-1}
            id="active-system"
            className="app-stage v5-stage"
            data-system={activeView}
            key={`stage-${state.saveEpoch}`}
          >
            {storyDuelId ? <StoryDuel chapterId={storyDuelId} onExit={closeDuel} /> : duelKind ? <CultivationDuel kind={duelKind} onExit={closeDuel} /> : activeView === 'hub' ? (
              <HubMountain
                cave={cave}
                stats={stats}
                goal={goal}
                quest={quest}
                attention={attention}
                pendingChests={pendingChests}
                pendingPicks={pendingPicks}
                canWarp={canWarp}
                blockedBossWave={state.towerAuto.blockedBossWave}
                onTowerChallenge={startTowerChallenge}
                onEnterScene={navigate}
                onOpenSheet={openSheet}
                onGuide={followGuide}
                onClaimQuest={state.claimMainQuest}
                onBreakthrough={attemptRite}
              />
            ) : (
              <>
                {activeView === 'talents' && <TalentsPanel />}
                {activeView === 'school' && <SchoolPanel />}
                {activeView === 'arena' && <ArenaPanel />}
                {activeView === 'market' && <MarketPanel />}
                {activeView === 'meridian' && <MeridianPanel onBreakthrough={attemptRite} />}
                {activeView === 'combat' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">锁妖塔开启中…</p>}>
                    <CombatPanel suspended={!!sheet || showSave || blocking} challenge={towerChallenge} onChallengeStart={clearTowerChallenge} />
                  </Suspense>
                )}
                {activeView === 'cave' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">洞府开启中…</p>}>
                    <CavePanel />
                  </Suspense>
                )}
                {activeView === 'gear' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">剑匣开启中…</p>}>
                    <GearPanel />
                  </Suspense>
                )}
                {activeView === 'alchemy' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">丹房开启中…</p>}>
                    <AlchemyPanel />
                  </Suspense>
                )}
                {activeView === 'codex' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">仙录展开中…</p>}>
                    <CodexPanel />
                  </Suspense>
                )}
                {activeView === 'clones' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">元婴出窍中…</p>}>
                    <ClonePanel />
                  </Suspense>
                )}
                {activeView === 'sect' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">宗门开启中…</p>}>
                    <SectPanel />
                  </Suspense>
                )}
                {activeView === 'refining' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">引雷台开启中…</p>}>
                    <RefiningPanel />
                  </Suspense>
                )}
                {activeView === 'prestige' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">轮回台开启中…</p>}>
                    <PrestigePanel />
                  </Suspense>
                )}
                {activeView === 'laws' && (
                  <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">星盘开启中…</p>}>
                    <LawsPanel />
                  </Suspense>
                )}
              </>
            )}
          </main>

          <span className="sr-only" role="status">{guide?.hint}</span>

          {sheet === 'shell:gates' && (
            <BreakthroughGatesSheet
              quest={quest}
              goal={goal}
              shortcut={attention.shortcut}
              onGuide={followGuide}
              onNavigate={navigateToGoal}
              onGate={(gate) => followGuide(gateRoute(state, gate))}
              onBreakthrough={attemptRite}
            />
          )}
          {sheet === 'shell:dispatch' && <JadeDispatch logs={state.logs} />}
          {DAO_IDS.map((id) => sheet === daoSheetId(id) && <DaoLadderSheet key={id} id={id} />)}
          {sheet === 'shell:story' && (
            <QuestScrollSheet
              onNavigate={navigateToGoal}
              onStartStoryDuel={(chapterId) => setSheet(`shell:story-duel:${chapterId}`)}
            />
          )}
          {sheet === 'shell:daobody' && <DaoBodySheet onNavigate={navigateToGoal} />}
          {sheet === 'shell:chests' && <LongevityChestSheet />}
          {sheet === 'shell:curated' && state.pendingCuratedPick && <CuratedPickModal />}
          {introScene && (
            <SceneIntroSheet
              key={`${introScene}-${saveEpoch}`}
              scene={introScene}
              onClose={autoIntro ? () => setArriving(null) : closeSheet}
            />
          )}
          {showSave && !ritual && <SaveModal onClose={closeSheet} />}
          {!showSave && !ritual && <OfflineBriefingModal onNavigate={navigateToGoal} />}
          {state.realmCelebration && !state.ascensionResult && (
            <InkSheet id="shell:realm-celebration" title="破云成境" eyebrow="修行有成" onClose={state.dismissRealmCelebration}>
              <div className="realm-celebration">
                <h3>{getRealmByIndex(state.realmIndex).name}</h3>
                <p>一剑开云见九霄</p>
                <p className="num-tabular">战力 {formatNumber(state.realmCelebration.before)} → {formatNumber(state.realmCelebration.after)}</p>
                <button className="ink-primary" onClick={state.dismissRealmCelebration}>收卷</button>
              </div>
            </InkSheet>
          )}
          <TribulationModal />
          <RefiningModal />
          <AscensionModal />
          <GlossaryPopover />
        </div>
      </SceneUiContext.Provider>
    </GlossaryProvider>
  );
}
