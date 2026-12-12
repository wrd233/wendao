import { useShallow } from 'zustand/react/shallow';
import { questRewardLabel } from './data/mainQuest';
import type { Tracking } from './components/layout/SceneUi';
import { useReturnPath } from './components/layout/useReturnPath';
import { DAO_IDS } from './data/daoLadder';
import { daoSheetId, DaoLadderSheet } from './components/layout/SingularityEntry';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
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
import { OfflineBriefingModal, isQuietReturn } from './components/modals/OfflineBriefingModal';
import { QuestScrollSheet } from './components/modals/QuestScrollSheet';
import { RefiningModal } from './components/modals/RefiningModal';
import { SaveModal } from './components/modals/SaveModal';
import { SceneIntroSheet } from './components/modals/SceneIntroSheet';
import { TribulationModal } from './components/modals/TribulationModal';
import { isSceneIntroId } from './data/lore';
import { getRealmByIndex } from './data/realms';
import { formatNumber } from './utils/format';
import { InkSheet } from './components/modals/InkSheet';
import type { StoryChapterId } from './data/mainQuest';
import { cultivationGoal, gameAttention } from './engine/attentionEngine';
import { evaluateGameCave } from './engine/caveGrid';
import { totalLongevityChests } from './engine/glossaryEngine';
import { computeDerivedStats } from './engine/modifierEngine';
import { DEW_SECONDS, MAX_WARP_SECONDS } from './engine/progressionEngine';
import { fixedRewardReady, gateRoute, mainQuestView, type QuestRoute } from './engine/questEngine';
import { firstSceneIntro } from './engine/sceneIntroProgress';
import { useGameStore } from './store/useGameStore';
import type { SceneIntroId, SystemId } from './types/game';

function lazyScene<K extends string, Props>(load: () => Promise<Record<K, ComponentType<Props>>>, name: K) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const MarketPanel = lazyScene(() => import('./components/panels/MarketPanel'), 'MarketPanel');
const MeridianPanel = lazyScene(() => import('./components/panels/MeridianPanel'), 'MeridianPanel');
const ArenaPanel = lazyScene(() => import('./components/panels/ArenaPanel'), 'ArenaPanel');
const SchoolPanel = lazyScene(() => import('./components/panels/SchoolPanel'), 'SchoolPanel');
const TalentsPanel = lazyScene(() => import('./components/panels/TalentsPanel'), 'TalentsPanel');
const CultivationDuel = lazyScene(() => import('./components/panels/CultivationDuel'), 'CultivationDuel');
const ClosedDaoDuel = lazyScene(() => import('./components/panels/CultivationDuel'), 'ClosedDaoDuel');
const StoryDuel = lazyScene(() => import('./components/panels/CultivationDuel'), 'StoryDuel');
const CombatPanel = lazyScene(() => import('./components/panels/CombatPanel'), 'CombatPanel');
const CavePanel = lazyScene(() => import('./components/panels/CavePanel'), 'CavePanel');
const LawsPanel = lazyScene(() => import('./components/panels/LawsPanel'), 'LawsPanel');
const SectPanel = lazyScene(() => import('./components/panels/SectPanel'), 'SectPanel');
const PrestigePanel = lazyScene(() => import('./components/panels/PrestigePanel'), 'PrestigePanel');
const CodexPanel = lazyScene(() => import('./components/panels/CodexPanel'), 'CodexPanel');
const AlchemyPanel = lazyScene(() => import('./components/panels/AlchemyPanel'), 'AlchemyPanel');
const ClonePanel = lazyScene(() => import('./components/panels/ClonePanel'), 'ClonePanel');
const GearPanel = lazyScene(() => import('./components/panels/GearPanel'), 'GearPanel');
const RefiningPanel = lazyScene(() => import('./components/panels/RefiningPanel'), 'RefiningPanel');

function SceneOpening({ label, children }: { label: string; children: ReactNode }) {
  return <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">{label}</p>}>{children}</Suspense>;
}

const SectRtsStage = lazy(() => import('./components/sect/SectRtsStage'));

export type ActiveView = 'hub' | SystemId;

export default function App() {
  if (new URLSearchParams(window.location.search).get('sandbox') === 'sect-rts') {
    return <SceneOpening label="夺脉演武开启中…"><SectRtsStage /></SceneOpening>;
  }
  return <GameApp />;
}

function GameApp() {
  const state = useGameStore(useShallow(s => ({
    saveEpoch: s.saveEpoch, saveStatus: s.saveStatus, soundEnabled: s.soundEnabled,
    realmCelebration: s.realmCelebration, pendingDestinyChoices: s.pendingDestinyChoices,
    pendingOfflineSummary: s.pendingOfflineSummary, pendingCuratedPick: s.pendingCuratedPick,
    tribulation: s.tribulation, tribulationResult: s.tribulationResult,
    refiningTrial: s.refiningTrial, refiningResult: s.refiningResult,
    ascensionTrial: s.ascensionTrial, ascensionResult: s.ascensionResult,
    realmIndex: s.realmIndex, sceneIntrosSeen: s.sceneIntrosSeen,
    rememberSceneIntro: s.rememberSceneIntro, setActiveTab: s.setActiveTab,
    dismissRealmCelebration: s.dismissRealmCelebration, attemptBreakthrough: s.attemptBreakthrough,
  })));
  const [tracking, track] = useState<Tracking>('main');
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    state.pendingDestinyChoices.length > 0 ? 'prestige' : 'hub',
  );
  const [towerChallenge, setTowerChallenge] = useState<boolean | number>(false);
  const [sheetRequest, setSheet] = useState<SceneSheet | null>(() => state.saveStatus === 'ready' ? null : 'shell:save');
  const [guideRequest, setGuide] = useState<SpotlightRequest | null>(null);
  const [arriving, setArriving] = useState<{ scene: SceneIntroId; epoch: number } | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);

  const ritual = !!(state.realmCelebration || state.tribulation || state.tribulationResult || state.refiningTrial || state.refiningResult ||
    state.ascensionTrial || state.ascensionResult);
  const unsafe = state.saveStatus !== 'ready';
  useEffect(() => {
    if (unsafe) setSheet('shell:save');
  }, [unsafe, state.saveStatus]);
  const showSave = sheetRequest === 'shell:save';
  const [lastReturn, rememberReturn] = useState(state.pendingOfflineSummary);
  const [showReceipt, setShowReceipt] = useState(false);
  useEffect(() => {
    if (!lastReturn || !isQuietReturn(lastReturn)) return;
    setShowReceipt(true);
    const timer = window.setTimeout(() => setShowReceipt(false), 8000);
    return () => window.clearTimeout(timer);
  }, [lastReturn]);
  const quiet = isQuietReturn(state.pendingOfflineSummary);
  useEffect(() => {
    const summary = state.pendingOfflineSummary;
    if (summary) {
      rememberReturn(summary);
      if (quiet) useGameStore.getState().dismissOfflineSummary();
    }
  }, [state.pendingOfflineSummary, quiet]);
  const briefing = sheetRequest === 'shell:recap' ? lastReturn : quiet ? null : state.pendingOfflineSummary;
  const blocking = ritual || (!!briefing && !showSave);
  const inScene = activeView !== 'hub';
  const canArrive = inScene && !blocking && !showSave && state.pendingDestinyChoices.length === 0;
  const firstIntro = canArrive ? firstSceneIntro(state) : null;
  const quietEntry = !!guideRequest || activeView === 'meridian' || activeView === 'combat';
  const duelKind = !blocking && (sheetRequest === 'shell:rank-duel' ? 'rank' : sheetRequest === 'shell:mirror-duel' ? 'mirror' : sheetRequest === 'shell:rescue-duel' ? 'rescue' : null);
  const closedDaoId = !blocking && sheetRequest?.startsWith('shell:closed-dao:')
    ? sheetRequest.slice('shell:closed-dao:'.length) : null;
  const closedDao = DAO_IDS.find((id) => id === closedDaoId);
  const returnFromDaoTrial = useCallback(() => {
    setSheet(closedDaoId === 'tomb' ? 'gear:sword-tomb' : closedDao ? daoSheetId(closedDao) : null);
  }, [closedDaoId, closedDao]);
  const storyDuelId = !blocking && sheetRequest?.startsWith('shell:story-duel:')
    ? (sheetRequest.slice('shell:story-duel:'.length) as StoryChapterId)
    : null;
  const autoIntro = (quietEntry ? null : firstIntro) || (canArrive && arriving?.scene === activeView && arriving.epoch === state.saveEpoch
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
  const guide = !blocking && guideRequest?.epoch === state.saveEpoch && guideMatchesView ? guideRequest : null;
  const spotlightGuide = guide && guide.sheet === sheet ? guide : null;

  const { rememberSceneIntro, saveEpoch, setActiveTab } = state;

  const { remember, back, forget, memory } = useReturnPath(activeView, sheet, (view, sheet) => {
    setGuide(null);
    setTowerChallenge(false);
    setActiveView(view);
    if (view !== 'hub') setActiveTab(view);
    setSheet(sheet);
  });
  // Return cleanly to panoramic mountain whenever save epoch resets/imports
  const prevEpochRef = useRef(saveEpoch);
  useEffect(() => {
    if (prevEpochRef.current === saveEpoch) return;
    prevEpochRef.current = saveEpoch;
    forget();
    rememberReturn(useGameStore.getState().pendingOfflineSummary);
    track('main');
    setTowerChallenge(false);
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

  const dismissGuide = useCallback(() => setGuide(null), []);

  const closeSheet = useCallback(() => {
    setSheet(null);
  }, []);

  const closeDuel = useCallback(() => {
    setSheet(null);
    setGuide(null);
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }, []);

  const returnToHub = useCallback(() => {
    forget();
    setSheet(null);
    setGuide(null);
    setActiveView('hub');
    setTowerChallenge(false);
  }, []);

  const navigate = useCallback((system: SystemId) => {
    remember(system);
    setSheet(null);
    setGuide(null);
    setActiveTab(system);
    setActiveView(system);
  }, [setActiveTab, remember]);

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
    setGuide((current) => (current && (current.sheet === next || next === `${current.system}:intro`) ? current : null));
    setSheet(next);
  }, []);

  const followGuide = useCallback((target: QuestRoute) => {
    remember(target.system);
    const stayOnHub = target.system === 'meridian' &&
      (target.anchor === 'dantian' || target.anchor === 'breakthrough');
    if (stayOnHub) {
      setActiveView('hub');
      setSheet(null);
      setGuide({ ...target, sheet: null, epoch: state.saveEpoch });
      return;
    }
    const next = sheetForGuide(target);
    setActiveTab(target.system);
    setActiveView(target.system);
    setSheet(next);
    setGuide({ ...target, sheet: next, epoch: state.saveEpoch });
  }, [remember, setActiveTab, state.saveEpoch]);

  const sceneUi = useMemo(
    () => ({ back, memory, tracking, track, sheet, guide, openSheet, closeSheet, returnToHub, navigateTo: navigate, followGuide, dismissGuide }),
    [back, memory, tracking, sheet, guide, openSheet, closeSheet, returnToHub, navigate, followGuide, dismissGuide],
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
    if (!quietEntry) setArriving({ scene: firstIntro, epoch: saveEpoch });
    rememberSceneIntro(firstIntro);
  }, [firstIntro, rememberSceneIntro, saveEpoch, quietEntry]);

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

  const attemptRite = () => {
    const rite = state.attemptBreakthrough();
    if (rite === 'ascension') {
      followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '选纪元传承，叩仙门', stepHint: '点【选择纪元传承】选定传承后，点【引九霄仙劫】飞升' });
      return;
    }
    setSheet(null);
    setGuide(null);
    if (rite === 'mirror') setSheet('shell:mirror-duel');
  };

  const clearGuide = useCallback((request: SpotlightRequest) => setGuide((current) => current === request ? null : current), []);
  useSpotlight(shell, main, spotlightGuide, clearGuide);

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
          data-quest-ready={false}
        >
          <main
            ref={main}
            tabIndex={-1}
            id="active-system"
            className="app-stage v5-stage"
            data-system={activeView}
            key={`stage-${state.saveEpoch}`}
          >
            <SceneOpening label="开卷中…">
            {closedDaoId === 'tomb' ? <ClosedDaoDuel key="tomb" trial={{ kind: 'tomb' }} onExit={returnFromDaoTrial} />
              : closedDao ? <ClosedDaoDuel key={closedDao} trial={{ kind: 'exam', dao: closedDao }} onExit={returnFromDaoTrial} />
              : storyDuelId ? <StoryDuel chapterId={storyDuelId} onExit={closeDuel} /> : duelKind ? <CultivationDuel kind={duelKind} onExit={closeDuel} /> : activeView === 'hub' ? (
              <Mountain
                onTowerChallenge={startTowerChallenge}
                onEnterScene={navigate}
                onOpenSheet={openSheet}
                onGuide={followGuide}
                onBreakthrough={attemptRite}
              />
            ) : (
              <>
                {activeView === 'talents' && <TalentsPanel />}
                {activeView === 'school' && <SchoolPanel />}
                {activeView === 'arena' && <ArenaPanel />}
                {activeView === 'market' && <MarketPanel />}
                {activeView === 'meridian' && <MeridianPanel onBreakthrough={attemptRite} onGuide={followGuide} />}
                {activeView === 'combat' && <CombatPanel suspended={!!sheet || showSave || blocking} challenge={towerChallenge} onChallengeStart={clearTowerChallenge} />}
                {activeView === 'cave' && <CavePanel />}
                {activeView === 'gear' && <GearPanel />}
                {activeView === 'alchemy' && <AlchemyPanel />}
                {activeView === 'codex' && <CodexPanel />}
                {activeView === 'clones' && <ClonePanel />}
                {activeView === 'sect' && <SectPanel />}
                {activeView === 'refining' && <RefiningPanel />}
                {activeView === 'prestige' && <PrestigePanel />}
                {activeView === 'laws' && <LawsPanel />}
              </>
            )}
            </SceneOpening>
          </main>

          <QuestReceipts />
          {activeView === 'hub' && back && !sheet && <button className="ink-action hub-origin" onClick={back.restore}>返回{back.label}</button>}
          <span className="sr-only" role="status">{guide?.stepHint ?? guide?.hint}</span>

          {sheet === 'shell:gates' && (
            <Gates onGuide={followGuide}
              onBreakthrough={attemptRite}
            />
          )}
          {sheet === 'shell:dispatch' && <JadeDispatch logs={useGameStore.getState().logs}
            recap={lastReturn ? () => setSheet('shell:recap') : undefined} />}
          {showReceipt && lastReturn && isQuietReturn(lastReturn) && !sheet && activeView === 'hub' &&
            <button className="ink-action quiet-return" onClick={() => setSheet('shell:recap')}>已到账 · 灵石 +{formatNumber(lastReturn.spiritStonesGained)} · 查看简报</button>}
          {DAO_IDS.map((id) => sheet === daoSheetId(id) && <DaoLadderSheet key={id} id={id} />)}
          {sheet === 'shell:story' && (
            <QuestScrollSheet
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
              firstVisit={!!autoIntro}
              onClose={autoIntro ? () => setArriving(null) : closeSheet}
            />
          )}
          {unsafe && !showSave && <button className="save-warning" onClick={() => openSheet('shell:save')}>暂停存档 · 导出或恢复</button>}
          {showSave && !ritual && <SaveModal onClose={closeSheet} />}
          {briefing && !showSave && !ritual && <OfflineBriefingModal summary={briefing}
            dismiss={() => { useGameStore.getState().dismissOfflineSummary(); closeSheet(); }} onNavigate={(system, anchor, wave) => {
            if (wave && !anchor) setTowerChallenge(wave);
            if (anchor) followGuide({ system, anchor, hint: '' });
            else navigateToGoal(system);
          }} />}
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

function Mountain(props: Pick<React.ComponentProps<typeof HubMountain>,
  'onTowerChallenge' | 'onEnterScene' | 'onOpenSheet' | 'onGuide' | 'onBreakthrough'>) {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  return <HubMountain {...props} cave={cave} stats={stats} goal={goal}
    quest={mainQuestView(state, cave, goal.gates)} attention={gameAttention(state, stats, goal.ready)}
    pendingChests={totalLongevityChests(state.longevityChests)}
    pendingPicks={state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0}
    canWarp={state.timeDew >= 1 && state.timeWarpRemainingSec <= MAX_WARP_SECONDS - DEW_SECONDS}
    />;
}

function Gates({ onGuide, onBreakthrough }: { onGuide: (target: QuestRoute) => void; onBreakthrough: () => void }) {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  return <BreakthroughGatesSheet quest={mainQuestView(state, cave, goal.gates)} goal={goal}
    shortcut={gameAttention(state, stats, goal.ready).shortcut} onGuide={onGuide}
    onGate={gate => onGuide(gateRoute(state, gate))} onBreakthrough={onBreakthrough} />;
}

function QuestReceipts() {
  const step = useGameStore(fixedRewardReady);
  const [receipt, setReceipt] = useState('');
  useEffect(() => {
    if (step && useGameStore.getState().claimMainQuest(step.id)) {
      setReceipt(`${step.title} · 已得${questRewardLabel(step.reward)}`);
    }
  }, [step]);
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(() => setReceipt(''), 2300);
    return () => clearTimeout(timer);
  }, [receipt]);
  return receipt ? <div className="quest-receipt" role="status">{receipt}</div> : null;
}
