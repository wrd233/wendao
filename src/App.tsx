import './components/shell/fiveDomains.css';
import { VictoryStamp } from './components/gameUi/VictoryStamp';
import { patchOpening, resetOpening } from './components/opening';
import './cloud/recovery';
import { getPowerMode, mountPower, subscribePower } from './utils/powerProfile';
import { useShallow } from 'zustand/react/shallow';
import { questRewardLabel } from './data/mainQuest';
import type { ArmorySectionId, GearSubTabId, MountainBuildingId, PrimaryDomainId } from './data/fiveDomainsContract';
import type { Tracking } from './components/layout/SceneUi';
import { useReturnPath } from './components/layout/useReturnPath';
import { DAO_IDS, DAO_LADDER, DAO_ORDINALS } from './data/daoLadder';
import { daoSheetId } from './components/layout/SingularityEntry';
import { readDaoMasteryView } from './components/layout/daoMasteryView';
import { requestStarHallTab } from './components/panels/star/starTabIntent';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { inkSynth } from './audio/inkSynth';
import { useInkScene } from './audio/useInkScene';
import { GlossaryProvider, useGlossary } from './components/glossary/GlossaryContext';
import { DomainTopHud } from './components/shell/DomainTopHud';
import { FiveDomainDock } from './components/shell/FiveDomainDock';
import { ImmortalMountainMap } from './components/mountain/ImmortalMountainMap';
import { WorldJourneys } from './components/shell/WorldJourneys';
import { StudyLedger } from './components/shell/StudyLedger';
import { CultivationHub } from './components/panels/CultivationHub';
import { ArmoryDomainHub } from './components/panels/ArmoryDomainHub';
import { preload } from 'react-dom';
import { SceneArrival, SceneUiContext } from './components/layout/SceneUi';
import type { WorldRoute } from './components/layout/sceneRouting';
import { sheetForWorldVisit } from './components/world/worldVisit';
import { sheetForGuide, type SceneSheet } from './components/layout/sheetRouting';
import {
  hasBlockingModalInDom,
  isMountainHubUnlocked,
  isPracticeRoomActive,
  resolveEscapeAction,
  resolveReturnToHubView,
  sheetBelongsToActiveView,
  shouldSettleBackgroundResume,
} from './components/shell/appGuards';
import { useSpotlight, type SpotlightRequest } from './components/layout/useSpotlight';
import { AscensionModal } from './components/modals/AscensionModal';
import { RefiningModal } from './components/modals/RefiningModal';
import { TribulationModal } from './components/modals/TribulationModal';
import { isSceneIntroId } from './data/systems';
import { getRealmByIndex } from './data/realms';
import { formatNumber } from './utils/format';
import { ActionForgeButton, StatDeltaRow } from './components/gameUi';
import { emitJuiceFly, emitPowerBanner, GameJuiceLayer } from './components/gameUi/GameJuice';
import { battlePower } from './engine/arenaRules';
import { stageName } from './components/system/cultivationReading';
import { InkSheet } from './components/modals/InkSheet';
import type { StoryChapterId } from './data/mainQuest';
import { cultivationGoal, gameAttention, pathRealm } from './engine/attentionEngine';
import { evaluateGameCave } from './engine/caveGrid';
import { WalletProvider } from './components/shell/wallet';
import { computeDerivedStats } from './engine/modifierEngine';
import { fixedRewardReady, gateRoute, mainQuestView, type QuestRoute } from './engine/questEngine';
import { firstSceneIntro } from './engine/sceneIntroProgress';
import { nextHubMilestoneBeat, nextSceneMilestoneBeat, type MilestoneBeatTrigger } from './engine/milestoneDirector';
import { readFutureHorizonStations } from './engine/futureHorizonEngine';
import { readWorldBossState } from './engine/worldBossMetaEngine';
import { saveSession } from './store/saveSession';
import { useWorldStore as useGameStore } from './store/worldStore';
import { StrongTutorialOverlay, useTutorialDirector } from './components/onboarding/StrongTutorialOverlay';
import { UnlockCeremonyBanner, type Ceremony } from './components/onboarding/UnlockCeremonyBanner';
import { ActiveInvitation } from './components/onboarding/ActiveInvitation';
import { MountainMicroWhisper } from './components/onboarding/MountainMicroWhisper';
import { tutorialSeen } from './engine/tutorialDirector';
import { hasWeaponOffer, scriptFor, type TutorialId } from './data/strongTutorials';
import type { OpeningProps } from './components/chronicle/OpeningPrologue';
import type { SceneIntroId, SystemId } from './types/game';
import {
  anticipate, idleScenes, intent, panels, scenePaintings,
  OfflineBriefingModal, GlossaryPopover, BreakthroughGatesSheet, DaoLadderSheet, DaoBodySheet,
  LongevityChestSheet, QuestScrollSheet, CuratedPickModal, SceneIntroSheet, CultivationDuel, ClosedDaoDuel, StoryDuel,
} from './components/layout/prefetch';

const SaveModal = lazy(() => import('./components/modals/SaveModal').then(m => ({ default: m.SaveModal })));
const JadeDispatch = lazy(() => import('./components/layout/JadeDispatch').then(m => ({ default: m.JadeDispatch })));
const StoryHub = lazy(() => import('./components/chronicle/StoryHub'));
const ChronicleBook = lazy(() => import('./components/chronicle/ChronicleBook'));
const DaoPathSheet = lazy(() => import('./components/modals/DaoBodySheet').then(m => ({ default: m.DaoPathSheet })));
const OpeningPrologue = lazy<React.ComponentType<OpeningProps>>(() =>
  import('./components/chronicle/OpeningPrologue').catch(() => ({ default: () => null })));
const StoryTheatreModal = lazy(() =>
  import('./components/modals/StoryTheatreModal').then(m => ({ default: m.StoryTheatreModal })));
const WorldBossStage = lazy(() =>
  import('./components/worldBoss/WorldBossStage').then(m => ({ default: m.WorldBossStage })));
const ArtifactHallModal = lazy(() =>
  import('./components/artifacts/ArtifactHallModal').then(m => ({ default: m.ArtifactHallModal })));
const FutureHorizonSheet = lazy(() =>
  import('./components/playerLoop/FutureHorizonSheet').then(m => ({ default: m.FutureHorizonSheet })));
const V11ShowcaseHarness = lazy(() =>
  import('./components/playerLoop/V11ShowcaseHarness').then(m => ({ default: m.V11ShowcaseHarness })));

function SceneOpening({ label, fallback, children }: { label: string; fallback?: ReactNode; children: ReactNode }) {
  return <Suspense fallback={fallback ?? <p className="panel-loading" role="status">{label}</p>}>{children}</Suspense>;
}

const SectRtsStage = lazy(() => import('./components/sect/SectRtsStage'));

function OpenGlossary() {
  return useGlossary()?.active ? <GlossaryPopover /> : null;
}

// UI-only location. A quest uses a plain system id, a visit keeps its map
// origin even across a round-trip via another scene's return link.
export type ActiveView = 'hub' | 'world' | SystemId | WorldRoute;

export default function App() {
  const sandbox = new URLSearchParams(window.location.search).get('sandbox');
  if (sandbox === 'sect-rts') {
    return <SceneOpening label="夺脉演武开启中…"><SectRtsStage /></SceneOpening>;
  }
  if (sandbox === 'v11-showcase') {
    return <SceneOpening label="演播台开启中…"><V11ShowcaseHarness /></SceneOpening>;
  }
  return <GameApp />;
}

function GameApp() {
  useLayoutEffect(mountPower, []);
  const motion = useSyncExternalStore(subscribePower, getPowerMode, getPowerMode);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let closed = false;
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      void import('./pwa').then(controller => {
        if (!closed) stop = controller.startPwa();
      }).catch(() => { /* An uncached controller must not block offline play. */ });
    }, 1000);
    return () => { closed = true; window.clearTimeout(timer); stop?.(); };
  }, []);

  const state = useGameStore(useShallow(s => ({
    pendingRoll: !!s.pendingRelicRoll, saveEpoch: s.saveEpoch, saveStatus: s.saveStatus, soundEnabled: s.soundEnabled,
    grandTowerScale: s.grandTowerScale, bestTowerWave: s.bestTowerWave, domainSegment: s.domainSegment,
    realmCelebration: s.realmCelebration, pendingDestinyChoices: s.pendingDestinyChoices,
    pendingArtifactCount: s.reincarnationArtifacts?.pendingChoices.length ?? 0,
    pendingOfflineSummary: s.pendingOfflineSummary, pendingCuratedPick: s.pendingCuratedPick,
    tribulation: s.tribulation, tribulationResult: s.tribulationResult,
    refiningTrial: s.refiningTrial, refiningResult: s.refiningResult,
    ascensionTrial: s.ascensionTrial, ascensionResult: s.ascensionResult,
    realmIndex: s.realmIndex, unlockedSystems: s.unlockedSystems, sceneIntrosSeen: s.sceneIntrosSeen,
    imprintedSweepWave: s.imprintedSweepWave,
    daoTiers: s.daoTiers, daoMastery: s.daoMastery,
    meridianCount: s.unlockedMeridians.length, meditated: !!s.mainQuest.meditate,
    skipStoryBeats: !!s.storyJournal?.skipStoryBeats,
    rememberSceneIntro: s.rememberSceneIntro, setActiveTab: s.setActiveTab,
    dismissRealmCelebration: s.dismissRealmCelebration, attemptBreakthrough: s.attemptBreakthrough,
  })));
  const tracking = useGameStore(s => s.tracking);
  const track = useCallback((tracking: Tracking) => { patchOpening({dismissed: tracking === 'off'}); useGameStore.setState({tracking}); useGameStore.getState().saveNow(); }, []);
  const [location, setActiveView] = useState<ActiveView>(() =>
    state.pendingDestinyChoices.length > 0 ? 'prestige' : 'combat',
  );
  const visit = typeof location === 'object' ? location : null;
  const activeView = typeof location === 'string' ? location : location.system;
  const [armorySection, setArmorySection] = useState<ArmorySectionId>('gear');
  const [armoryGearTab, setArmoryGearTab] = useState<GearSubTabId>('enhance');
  const [armoryFromMountain, setArmoryFromMountain] = useState(false);
  const [worldScrollOpen, setWorldScrollOpen] = useState(false);
  const [battleFullscreen, setBattleFullscreen] = useState(false);
  const [towerChallenge, setTowerChallenge] = useState<boolean | number>(false);
  const [sheetRequest, setSheet] = useState<SceneSheet | null>(() => state.saveStatus === 'ready' ? null : 'shell:save');
  const [guideRequest, setGuide] = useState<SpotlightRequest | null>(null);
  const [arriving, setArriving] = useState<{ scene: SceneIntroId; epoch: number } | null>(null);
  const [openingBeat, setOpeningBeat] = useState<MilestoneBeatTrigger | null>(() => {
    const initial = useGameStore.getState();
    const initialRitual = !!(initial.realmCelebration || initial.tribulation || initial.tribulationResult ||
      initial.refiningTrial || initial.refiningResult || initial.ascensionTrial || initial.ascensionResult);
    // V12 starts in combat. The director owns the entire first-visit sequence, including fresh pre-migration saves.
    if (initial.pendingDestinyChoices.length > 0 || initial.grandTowerScale === 600 || !initial.bestTowerWave) return null;
    return nextHubMilestoneBeat(initial, {
      blocked: initial.saveStatus !== 'ready' || initialRitual || !!initial.pendingOfflineSummary ||
        !!initial.pendingCuratedPick || !!initial.pendingRelicRoll,
      search: typeof window !== 'undefined' ? window.location.search : '',
      automated: typeof navigator !== 'undefined' ? navigator.webdriver : true,
      original: saveSession.original(),
    });
  });
  const hubBeatShownThisVisitRef = useRef(openingBeat?.surface === 'hub');
  const prevHubMilestoneKeyRef = useRef(`${state.saveEpoch}:${state.realmIndex}:${state.bestTowerWave}:${state.meridianCount}`);
  const prologueActiveRef = useRef(openingBeat?.kind === 'prologue');
  prologueActiveRef.current = openingBeat?.kind === 'prologue';
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const focusFrame = useRef<number | null>(null);
  const focusMain = useCallback(() => {
    if (!document.hidden && focusFrame.current === null) {
      focusFrame.current = requestAnimationFrame(() => {
        focusFrame.current = null;
        main.current?.focus({ preventScroll: true });
      });
    }
  }, []);
  const hubEntry = useRef<string | undefined>(undefined);

  const ritual = !!(state.realmCelebration || state.tribulation || state.tribulationResult || state.refiningTrial || state.refiningResult ||
    state.ascensionTrial || state.ascensionResult);
  const unsafe = state.saveStatus !== 'ready';
  useEffect(() => {
    if (unsafe) setSheet('shell:save');
  }, [unsafe, state.saveStatus]);
  const showSave = sheetRequest === 'shell:save';
  const [lastReturn, rememberReturn] = useState(state.pendingOfflineSummary);
  useEffect(() => {
    if (state.pendingOfflineSummary) rememberReturn(state.pendingOfflineSummary);
  }, [state.pendingOfflineSummary]);
  const briefing = state.pendingOfflineSummary ?? (sheetRequest === 'shell:recap' ? lastReturn : null);
  const blocking = ritual || (!!briefing && !showSave);
  const inScene = activeView !== 'hub' && activeView !== 'world';
  // An actual keyboard, guide or touch navigation never relies on speculation.
  if (inScene) scenePaintings(activeView).forEach((url, i) => {
    preload(url, { as: 'image', fetchPriority: i ? 'low' : 'high' });
  });
  const canArrive = inScene && !blocking && !showSave && state.pendingDestinyChoices.length === 0;
  const firstIntro = canArrive ? firstSceneIntro({ activeTab: activeView, sceneIntrosSeen: state.sceneIntrosSeen }) : null;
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
  const worldBossOpen = !blocking && sheetRequest === 'shell:world-boss';
  const pendingArtifactCeremony = !blocking && !showSave && state.pendingDestinyChoices.length === 0 &&
    state.pendingArtifactCount > 0;
  // 新场景不再全屏弹说明书打断心流；静默记录已访，右上角 (!) 随时可点开查看三步速查。
  const autoIntro: SceneIntroId | null = canArrive && arriving?.scene === activeView && arriving.epoch === state.saveEpoch
    ? arriving.scene : null;
  const lesson = useTutorialDirector(state.grandTowerScale === 600 && !unsafe, state.saveEpoch);
  const [requested, requestLesson] = useState<TutorialId | null>(null);
  const paid = useGameStore(s => !!lesson && tutorialSeen(s, 'tut_grant:' + lesson));
  const tutorial = paid || lesson === requested ? lesson : null;
  useEffect(() => { if (requested !== lesson) requestLesson(null); }, [requested, lesson]);
  const sheet = autoIntro ? `${autoIntro}:intro` as const
    : !blocking && sheetBelongsToActiveView(sheetRequest, activeView, armoryGearTab) ? sheetRequest : null;
  const introScene = inScene && isSceneIntroId(activeView) && sheet === `${activeView}:intro` ? activeView : null;
  const guideMatchesView = !!guideRequest && (
    (inScene && guideRequest.system === activeView) ||
    (!inScene && guideRequest.system === 'meridian' && (guideRequest.anchor === 'dantian' || guideRequest.anchor === 'breakthrough'))
  );
  const guide = !blocking && guideRequest?.epoch === state.saveEpoch && guideMatchesView ? guideRequest : null;
  const pendingConfirmation = blocking || showSave || !!state.pendingDestinyChoices.length ||
    state.pendingRoll || sheet === 'shell:curated' || !!storyDuelId || !!closedDaoId || !!duelKind || !!openingBeat;
  const [announcement, announce] = useState<Ceremony | null>(null);
  const [defeat, setDefeat] = useState(0);
  const [report, setReport] = useState(false);
  const tutorialBlocked = (pendingConfirmation && sheet !== 'shell:curated') || !!announcement?.result || unsafe || report ||
    !!state.pendingOfflineSummary || pendingArtifactCeremony || worldScrollOpen || !!guide || !!towerChallenge;
  const focusBuildingId = tutorial && !tutorialBlocked ? scriptFor(tutorial).building : undefined;
  const spotlightGuide = !pendingConfirmation && guide && guide.sheet === sheet ? guide : null;
  useLayoutEffect(() => {
    patchOpening({ pendingConfirmation, exploring: inScene ? activeView : undefined });
  }, [pendingConfirmation, activeView, inScene, state.saveEpoch]);

  const { rememberSceneIntro, saveEpoch, setActiveTab, unlockedSystems, sceneIntrosSeen } = state;
  const onMountain = activeView === 'hub' && !blocking && !unsafe && !state.pendingDestinyChoices.length;
  const storyBlocked = blocking || showSave || unsafe || !!sheet || !!storyDuelId || !!closedDaoId || !!duelKind ||
    state.pendingDestinyChoices.length > 0 || state.pendingRoll || !!state.pendingCuratedPick;

  // If the player acted before the initial prologue finished loading, never interrupt them later.
  useEffect(() => {
    if (openingBeat?.kind === 'prologue' && (storyBlocked || state.meditated)) {
      setOpeningBeat(null);
    }
  }, [openingBeat, storyBlocked, state.meditated]);

  // 切换页面时自动收起旧页面的解锁提示横幅，绝不跨场景遮挡按钮。
  const prevViewRef = useRef(activeView);
  useEffect(() => {
    if (prevViewRef.current !== activeView) {
      prevViewRef.current = activeView;
      setOpeningBeat((current) => {
        if (!current) return null;
        if (current.kind !== 'prologue') useGameStore.getState().markMilestoneBeatSeen(current.beatId);
        return null;
      });
    }
  }, [activeView]);

  // Reset the per-visit Hub story latch when leaving Hub or crossing a fresh milestone.
  useEffect(() => {
    const milestoneKey = `${state.saveEpoch}:${state.realmIndex}:${state.bestTowerWave}:${state.meridianCount}`;
    if (activeView !== 'hub' || prevHubMilestoneKeyRef.current !== milestoneKey) {
      prevHubMilestoneKeyRef.current = milestoneKey;
      hubBeatShownThisVisitRef.current = false;
    }
  }, [activeView, state.saveEpoch, state.realmIndex, state.bestTowerWave, state.meridianCount]);

  // Persistent milestone & first-visit scene story director:
  // Driven strictly by persisted GameState milestones + storyJournal.seenBeats (never lost on refresh).
  // At most one Hub beat fires per mountain visit so closing one cutscene never jump-scares with a second.
  useEffect(() => {
    if (state.grandTowerScale === 600 || storyBlocked || openingBeat) return;
    const cur = useGameStore.getState();
    const ctx = {
      blocked: false,
      search: typeof window !== 'undefined' ? window.location.search : '',
      automated: typeof navigator !== 'undefined' ? navigator.webdriver : true,
      original: saveSession.original(),
    };
    if (onMountain) {
      if (hubBeatShownThisVisitRef.current) return;
      const beat = nextHubMilestoneBeat(cur, ctx);
      if (beat) {
        hubBeatShownThisVisitRef.current = true;
        setOpeningBeat(beat);
      }
    } else if (inScene) {
      const beat = nextSceneMilestoneBeat(cur, activeView, ctx);
      if (beat) setOpeningBeat(beat);
    }
  }, [
    state.grandTowerScale, onMountain, inScene, activeView, storyBlocked, openingBeat,
    state.saveEpoch, state.realmIndex, state.bestTowerWave, state.imprintedSweepWave,
    state.meridianCount, state.skipStoryBeats,
  ]);

  const closeOpeningBeat = useCallback(() => {
    const current = openingBeat;
    if (current) useGameStore.getState().markMilestoneBeatSeen(current.beatId);
    const wasPrologue = current?.kind === 'prologue';
    setOpeningBeat(null);
    if (wasPrologue) {
      requestAnimationFrame(() => {
        const seat = main.current?.querySelector<HTMLElement>('[data-guide="dantian"]');
        (seat ?? main.current)?.focus({ preventScroll: true });
      });
    } else {
      focusMain();
    }
  }, [openingBeat, focusMain]);
  useEffect(() => {
    if (onMountain && !sheet && shell.current) return idleScenes(shell.current, { unlockedSystems, sceneIntrosSeen });
  }, [onMountain, sheet, unlockedSystems, sceneIntrosSeen, saveEpoch]);

  // Native pointerenter does not bubble. Capture both events at the shell:
  // the finger often lands on an SVG path, not the button itself.
  useEffect(() => {
    const root = shell.current;
    if (!onMountain || !root) return;
    const warm = (event: PointerEvent) => {
      if (event.isPrimary === false || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('[data-hub-entry],[data-guide],[data-story],.hub-mountain-stamp');
      if (!button || button.matches(':disabled,[aria-disabled="true"]')) return;
      if (event.type === 'pointerenter' ? event.pointerType === 'touch' || button !== event.target : event.button !== 0) return;
      const current = useGameStore.getState();
      const id = intent(button, () => isSceneIntroId(button.dataset.next) ? button.dataset.next : undefined, pathRealm(current.realmIndex));
      if (id) anticipate(id, current);
    };
    root.addEventListener('pointerdown', warm, true);
    root.addEventListener('pointerenter', warm, true);
    return () => {
      root.removeEventListener('pointerdown', warm, true);
      root.removeEventListener('pointerenter', warm, true);
    };
  }, [onMountain]);

  const { remember, back, forget, memory } = useReturnPath(location, sheet, (view, sheet) => {
    setGuide(null);
    setTowerChallenge(false);
    setActiveView(view);
    if (view !== 'hub' && view !== 'world') setActiveTab(typeof view === 'string' ? view : view.system);
    setSheet(sheet);
  });
  // Return cleanly to panoramic mountain whenever save epoch resets/imports
  const prevEpochRef = useRef(saveEpoch);
  const hadBossHall = useRef(false);
  // A landmark and its dock shortcut lead to the same scene. Return to the
  // actual control, never an old DOM node or a stale delayed focus callback.
  useLayoutEffect(() => {
    const leftBoss = hadBossHall.current && !worldBossOpen;
    hadBossHall.current = worldBossOpen;
    if (prevEpochRef.current !== saveEpoch) {
      hubEntry.current = undefined;
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    if (leftBoss && activeView === 'world') {
      const card = main.current?.querySelector<HTMLElement>('[data-world-card="world_boss"]');
      (card ?? main.current)?.focus({ preventScroll: true });
      return;
    }
    if (activeView !== 'hub') {
      // Suspense hides the departing mountain before removing it. The
      // browser may still report its button here, then blur it next frame.
      const active = document.activeElement;
      if (active === document.body || active?.closest('.hub-mountain')) {
        main.current?.focus({ preventScroll: true });
      }
      return;
    }
    const entry = hubEntry.current;
    hubEntry.current = undefined;
    if (!entry) return;
    const trigger = main.current?.querySelector<HTMLElement>(`[data-hub-entry="${CSS.escape(entry)}"]`);
    (trigger ?? main.current)?.focus({ preventScroll: true });
  }, [activeView, inScene, introScene, saveEpoch, worldBossOpen]);

  useEffect(() => {
    if (prevEpochRef.current === saveEpoch) return;
    prevEpochRef.current = saveEpoch;
    setOpeningBeat(null);
    resetOpening();
    setReport(false);
    setDefeat(0);
    announce(null);
    requestLesson(null);
    patchOpening({pendingConfirmation});
    forget();
    rememberReturn(useGameStore.getState().pendingOfflineSummary);
    setTowerChallenge(false);
    setSheet(null);
    setGuide(null);
    setArmorySection('gear');
    setArmoryGearTab('enhance');
    setArmoryFromMountain(false);
    setWorldScrollOpen(false);
    setBattleFullscreen(false);
    setActiveView(useGameStore.getState().pendingDestinyChoices.length > 0 ? 'prestige' : 'combat');
  }, [saveEpoch]);

  // Auto-open prestige scene if player just reincarnated and must choose innate destiny
  useEffect(() => {
    if (state.pendingDestinyChoices.length > 0 && activeView === 'hub') {
      setActiveTab('prestige');
      setActiveView('prestige');
    }
  }, [state.pendingDestinyChoices.length, activeView, setActiveTab]);

  const dismissGuide = useCallback(() => {
    patchOpening({ spotlightMuted: true });
    setGuide(null);
  }, []);

  const closeSheet = useCallback(() => {
    setSheet(null);
  }, []);

  const closeDuel = useCallback(() => {
    setSheet(null);
    setGuide(null);
    focusMain();
  }, [focusMain]);

  const returnToHub = useCallback(() => {
    patchOpening({ returnedHome: true, exploring: undefined, inspectId: undefined });
    forget();
    setSheet(null);
    setGuide(null);
    setTowerChallenge(false);
    setArmoryFromMountain(false);
    const target = resolveReturnToHubView(activeView, useGameStore.getState());
    if (target === 'world') {
      setWorldScrollOpen(false);
      setActiveView('world');
      return;
    }
    if (target === 'combat') {
      setActiveTab('combat');
      setActiveView('combat');
      return;
    }
    setActiveView('hub');
  }, [activeView, forget, setActiveTab]);

  const openWorld = useCallback(() => {
    // A first-visit intro can itself contain the return link. Do not
    // resurrect the same intro when another seal opens this panel.
    setArriving(null);
    setSheet(null);
    setGuide(null);
    setWorldScrollOpen(false);
    setActiveView('world');
  }, []);

  const navigate = useCallback((target: SystemId | WorldRoute) => {
    const system = typeof target === 'string' ? target : target.system;
    remember(system);
    setSheet(typeof target === 'string' ? null : sheetForWorldVisit(target, useGameStore.getState().activeSchoolId));
    setGuide(null);
    setWorldScrollOpen(false);
    setArmoryFromMountain(false);
    if (system === 'talents') {
      setArmorySection('stars');
    } else if (system === 'gear') {
      setArmorySection('gear');
      setArmoryGearTab('enhance');
    } else if (system === 'forge') {
      setArmorySection('gear');
      setArmoryGearTab('forge');
    } else if (system === 'refining') {
      setArmorySection('gear');
      setArmoryGearTab('inscribe');
    } else if (system === 'annals') {
      setArmorySection('gear');
      setArmoryGearTab('annals');
    }
    setActiveTab(system);
    setActiveView(target);
  }, [setActiveTab, remember]);

  const enterMountainBuilding = useCallback((targetSystem: SystemId, targetGearTab?: GearSubTabId) => {
    setSheet(null);
    setGuide(null);
    setWorldScrollOpen(false);
    if (targetGearTab) {
      setArmorySection('gear');
      setArmoryGearTab(targetGearTab);
      setArmoryFromMountain(true);
      setActiveTab('gear');
      setActiveView('gear');
      return;
    }
    setArmoryFromMountain(false);
    setActiveTab(targetSystem);
    setActiveView(targetSystem);
  }, [setActiveTab]);

  const selectPrimaryDomain = useCallback((domain: PrimaryDomainId) => {
    forget();
    setSheet(null);
    setGuide(null);
    setTowerChallenge(false);
    setArmoryFromMountain(false);
    setWorldScrollOpen(false);
    if (domain === 'mountain') {
      setActiveView('hub');
    } else if (domain === 'world') {
      setActiveView('world');
    } else if (domain === 'tower') {
      setActiveTab('combat');
      setActiveView('combat');
    } else if (domain === 'cultivation') {
      setActiveTab('meridian');
      setActiveView('meridian');
    } else if (domain === 'armory') {
      setActiveTab(armorySection === 'stars' ? 'talents' : 'gear');
      setActiveView(armorySection === 'stars' ? 'talents' : 'gear');
    }
  }, [armorySection, forget, setActiveTab]);

  const clearTowerChallenge = useCallback(() => setTowerChallenge(false), []);

  const tutorialNavigate = useCallback((view: 'hub' | 'world' | SystemId) => {
    if (view === 'hub') returnToHub();
    else if (view === 'world') openWorld();
    else navigate(view);
  }, [returnToHub, openWorld, navigate]);

  const navigateToGoal = useCallback((system: SystemId) => {
    navigate(system);
    focusMain();
  }, [navigate, focusMain]);

  const openSheet = useCallback((next: SceneSheet) => {
    if (next === 'shell:temper') {
      setGuide(null);
      setSheet(null);
      setActiveTab('meridian');
      setActiveView('meridian');
      return;
    }
    setGuide((current) => (current && (current.sheet === next || next === `${current.system}:intro`) ? current : null));
    setSheet(next);
  }, [setActiveTab]);

  const followGuide = useCallback((target: QuestRoute) => {
    setArriving(null);
    remember(target.system);
    setWorldScrollOpen(false);
    setArmoryFromMountain(false);
    if (target.system === 'talents') {
      setArmorySection('stars');
    } else if (target.system === 'gear') {
      setArmorySection('gear');
      setArmoryGearTab('enhance');
    } else if (target.system === 'forge') {
      setArmorySection('gear');
      setArmoryGearTab('forge');
    } else if (target.system === 'refining') {
      setArmorySection('gear');
      setArmoryGearTab('inscribe');
    } else if (target.system === 'annals') {
      setArmorySection('gear');
      setArmoryGearTab('annals');
    }
    const next = sheetForGuide(target);
    setActiveTab(target.system);
    setActiveView(target.system);
    setSheet(next);
    setGuide({ ...target, sheet: next, epoch: state.saveEpoch });
  }, [remember, setActiveTab, state.saveEpoch]);

  const sceneUi = useMemo(
    () => ({ back: visit ? { label: '山河图', restore: openWorld } : back,
      memory, tracking, track, sheet, guide, openSheet, closeSheet, returnToHub, navigateTo: navigate, followGuide, dismissGuide }),
    [visit, openWorld, back, memory, tracking, sheet, guide, openSheet, closeSheet, returnToHub, navigate, followGuide, dismissGuide],
  );

  const prevCuratedRef = useRef(state.pendingCuratedPick);
  useEffect(() => {
    const prev = prevCuratedRef.current;
    prevCuratedRef.current = state.pendingCuratedPick;
    if (hasWeaponOffer(useGameStore.getState())) return;
    if (!prev && state.pendingCuratedPick && !blocking && !showSave && !autoIntro && !sheetRequest) {
      setSheet('shell:curated');
    }
  }, [state.pendingCuratedPick, blocking, showSave, autoIntro]);

  useLayoutEffect(() => {
    if (!firstIntro) return;
    rememberSceneIntro(firstIntro);
  }, [firstIntro, rememberSceneIntro, saveEpoch]);

  // Esc steps out one level: landmark → map → mountain (never leaking locked mountain at F0..F49).
  useEffect(() => {
    if (activeView === 'hub') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return;
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement) return;
      const action = resolveEscapeAction({
        activeView,
        hasWorldVisit: !!visit,
        worldScrollOpen,
        hasActiveOverlay: !!sheet || showSave || blocking || battleFullscreen || hasBlockingModalInDom(document),
        mountainUnlocked: isMountainHubUnlocked(useGameStore.getState()),
      });
      if (action === 'open-world') openWorld();
      else if (action === 'close-world-scroll') setWorldScrollOpen(false);
      else if (action === 'return-to-hub') returnToHub();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, visit, worldScrollOpen, openWorld, sheet, showSave, blocking, battleFullscreen, returnToHub]);

  useEffect(() => {
    if (state.saveStatus === 'ready' && state.grandTowerScale !== 600) {
      useGameStore.getState().ensureGrandTower600();
    }
  }, [state.saveStatus, state.grandTowerScale]);

  // 七大道自然修习/证道升阶时弹出轻提示横幅，让玩家明确知道何时升阶、不再莫名多出阶位
  const prevDaoSnapshotRef = useRef<{ epoch: number; tiers: Record<string, number> } | null>(null);
  useEffect(() => {
    const currentTiers: Record<string, number> = {};
    for (const id of DAO_IDS) {
      currentTiers[id] = readDaoMasteryView(state, id).effectiveTier;
    }
    const prev = prevDaoSnapshotRef.current;
    prevDaoSnapshotRef.current = { epoch: state.saveEpoch, tiers: currentTiers };
    if (!prev || prev.epoch !== state.saveEpoch) return;
    for (const id of DAO_IDS) {
      const before = prev.tiers[id] ?? 0;
      const after = currentTiers[id] ?? 0;
      if (after > before) {
        inkSynth.playChime(4);
        emitPowerBanner({
          label: `${DAO_LADDER[id].name}晋升 ${after} 阶 · ${DAO_ORDINALS[after]}`,
          delta: 0,
        });
        break;
      }
    }
  }, [state.saveEpoch, state.realmIndex, state.daoTiers, state.daoMastery]);

  const attemptRite = (useDemonRite = false) => {
    const beforeState = useGameStore.getState();
    const beforePower = battlePower(computeDerivedStats(beforeState));
    const rite = state.attemptBreakthrough(useDemonRite);
    if (rite === 'ascension') {
      followGuide({ system: 'prestige', anchor: 'ascend-start', hint: '选纪元传承，叩仙门', stepHint: '点【选择纪元传承】选定传承后，点【引九霄仙劫】飞升' });
      return;
    }
    setSheet(null);
    const afterState = useGameStore.getState();
    if (guide?.course !== 'breakthrough' || rite || afterState.tribulation || afterState.realmCelebration) setGuide(null);
    if (rite === 'mirror') {
      setSheet('shell:mirror-duel');
      return;
    }
    if (!afterState.realmCelebration && !afterState.tribulation &&
        (afterState.realmIndex > beforeState.realmIndex || stageName(beforeState) !== stageName(afterState))) {
      const afterPower = battlePower(computeDerivedStats(afterState));
      const delta = Math.round(afterPower - beforePower);
      const nextName = getRealmByIndex(afterState.realmIndex).name;
      const transition = stageName(beforeState) + " → " + stageName(afterState);
      const label = afterState.realmIndex > beforeState.realmIndex
        ? `破入${nextName}${afterState.realmIndex === 1 ? ' · 藏剑阁已启' : ''}`
        : transition;
      inkSynth.playChime(5);
      emitJuiceFly({ kind: 'qi', count: 10 });
      emitPowerBanner({ label, delta });
    }
  };

  const clearGuide = useCallback((request: SpotlightRequest) => setGuide((current) => current === request ? null : current), []);
  useSpotlight(shell, main, spotlightGuide, clearGuide);

  useEffect(() => {
    inkSynth.enabled = state.soundEnabled;
  }, [state.soundEnabled]);
  useEffect(() => inkSynth.bind(), []);
  useInkScene(activeView === 'world' ? 'map' : activeView === 'alchemy' ? 'alchemy' : 'mountain', 'base', ritual);

  // Announce only entry into a live trial. The store already voices each
  // strike and its outcome; its per-tick replacement objects are not cues.
  const charging = !!(state.tribulation || state.refiningTrial || state.ascensionTrial);
  const wasCharging = useRef(charging);
  useEffect(() => {
    if (charging && !wasCharging.current) inkSynth.play({ kind: 'charge' });
    wasCharging.current = charging;
  }, [charging]);

  useEffect(() => {
    let last = performance.now();
    let hiddenAt: number | null = document.hidden ? Date.now() : null;
    useGameStore.getState().saveNow();

    let tickTimer: number, saveTimer: number;
    const practiceActive = () => isPracticeRoomActive(document);
    const start = () => {
      tickTimer = window.setInterval(() => {
        if (hiddenAt !== null || document.hidden) return;
        const now = performance.now();
        // 开场雪夜序幕或免费同敌试演期间暂停挂机读秒与自动写档，保证试演绝对零主档副作用。
        if (!shouldSettleBackgroundResume({ prologueActive: prologueActiveRef.current, practiceActive: practiceActive() })) {
          last = now;
          return;
        }
        const seconds = (now - last) / 1000;
        if (seconds >= 2) useGameStore.getState().resumeFromBackground(Date.now() - seconds * 1000);
        else useGameStore.getState().tick(seconds);
        last = now;
      }, 100);
      saveTimer = window.setInterval(() => {
        if (hiddenAt === null && !document.hidden && !practiceActive()) useGameStore.getState().saveNow();
      }, 15000);
    };
    const stop = () => {
      window.clearInterval(tickTimer);
      window.clearInterval(saveTimer);
      if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
      focusFrame.current = null;
    };
    if (hiddenAt === null) start();
    const pause = () => {
      if (hiddenAt !== null) return;
      hiddenAt = Date.now();
      stop();
      if (!practiceActive()) useGameStore.getState().saveNow();
    };
    const resume = () => {
      if (document.hidden || hiddenAt === null) return;
      const since = hiddenAt;
      hiddenAt = null;
      last = performance.now();
      start();
      // G0 / K10: 试演态或序幕态切后台恢复绝不结算/写档。
      if (shouldSettleBackgroundResume({ prologueActive: prologueActiveRef.current, practiceActive: practiceActive() })) {
        useGameStore.getState().resumeFromBackground(since);
      }
    };
    const visibility = () => document.hidden ? pause() : resume();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
    };
  }, []);

  const activeDomain: PrimaryDomainId =
    activeView === 'combat' ? 'tower'
      : activeView === 'meridian' ? 'cultivation'
      : activeView === 'gear' || activeView === 'forge' || activeView === 'refining' || activeView === 'annals' || activeView === 'talents' ? 'armory'
      : activeView === 'world' || activeView === 'arena' || activeView === 'school' ? 'world'
      : 'mountain';
  const isArmoryView = activeView === 'gear' || activeView === 'forge' || activeView === 'refining' || activeView === 'annals' || activeView === 'talents';
  const isPrimaryDomainView = activeView === 'hub' || activeView === 'world' || activeView === 'combat' || activeView === 'meridian' || isArmoryView;
  const isV16Domain =
    activeView === 'hub' ||
    activeView === 'world' ||
    activeView === 'arena' ||
    activeView === 'school' ||
    activeView === 'cave' ||
    activeView === 'alchemy' ||
    activeView === 'combat' ||
    activeView === 'meridian' ||
    isArmoryView;
  const isFullscreenOverlay = Boolean(
    closedDaoId || worldBossOpen || storyDuelId || duelKind || ritual || battleFullscreen || (activeView === 'world' && worldScrollOpen),
  );
  const showDomainChrome = isPrimaryDomainView && !isFullscreenOverlay;

  return (
    <GlossaryProvider onNavigate={navigateToGoal} onOpenSheet={openSheet}>
      <SceneUiContext.Provider value={sceneUi}>
        <WalletProvider>
        <div
          ref={shell}
          style={{ width: '100%', height: '100%', overflow: 'clip' }}
          data-testid="v15-motion-mode"
          data-motion={motion === 'still' ? 'static' : motion}
          data-v15-entry={battleFullscreen ? 'battle' : worldBossOpen ? 'world-boss' : worldScrollOpen ? 'world-scroll' : activeView}
          data-v15-active="true"
          data-view={activeView}
          data-domain={activeDomain}
          data-update-ready={onMountain && !sheet && !showSave && !guide && !state.pendingCuratedPick ? '' : undefined}
          data-quest-ready={false}
          onLoad={event => {
            // HubMountain fades arriving layers via Web Animations, outside CSS.
            const image = event.target;
            if (getPowerMode() === 'still' && image instanceof HTMLImageElement && image.closest('.hub-mountain')) {
              image.getAnimations?.().forEach(fade => fade.cancel());
            }
          }}
        >
          <div
            className={isV16Domain ? 'wd-shell' : 'app-shell v5-shell is-five-domain'}
            data-ui={isV16Domain ? 'v16' : 'v15'}
            data-chrome={isV16Domain ? (showDomainChrome ? 'domain' : 'scene') : undefined}
            data-fullscreen={isV16Domain && isFullscreenOverlay ? 'true' : undefined}
            data-view={activeView}
            data-domain={activeDomain}
          >
          {showDomainChrome && (
            <DomainTopHudSlot
              key={'hud-' + saveEpoch}
              variant={isV16Domain ? 'v16' : 'v15'}
              lesson={tutorial ? null : lesson}
              request={requestLesson}
            />
          )}
          <main
            ref={main}
            tabIndex={-1}
            id="active-system"
            data-testid={showDomainChrome ? 'v15-home' : undefined}
            className={isV16Domain ? 'wd-shell-main' : 'app-stage v5-stage'}
            data-system={activeView}
            onClickCapture={event => {
              // Record activation, not mere focus: a tap need not focus a
              // button and the artwork inside it may be the actual target.
              if (activeView !== 'hub' || !(event.target instanceof Element) || event.target.closest('dialog')) return;
              hubEntry.current = event.target.closest<HTMLElement>('[data-hub-entry]')?.dataset.hubEntry;
            }}
            key={`stage-${state.saveEpoch}`}
          >
            <SceneOpening label="开卷中…" fallback={
              activeView !== 'hub' && !closedDaoId && !duelKind && !storyDuelId && !state.pendingDestinyChoices.length
                ? <SceneArrival variant={activeView} onBack={returnToHub} /> : undefined
            }>
            {closedDaoId === 'tomb' ? <ClosedDaoDuel key="tomb" trial={{ kind: 'tomb' }} onExit={returnFromDaoTrial} />
              : closedDao ? <ClosedDaoDuel key={closedDao} trial={{ kind: 'exam', dao: closedDao }} onExit={returnFromDaoTrial} />
              : worldBossOpen ? <WorldBossStage onBack={closeDuel} />
              : storyDuelId ? <StoryDuel chapterId={storyDuelId} onExit={closeDuel} /> : duelKind ? <CultivationDuel kind={duelKind} onExit={closeDuel} />
              : activeView === 'world' ? (
                worldScrollOpen ? (
                  <panels.world onBack={() => setWorldScrollOpen(false)} onVisit={navigate} />
                ) : (
                  <WorldDomainSlot
                    onEnterScene={navigate}
                    onOpenWorldScroll={() => setWorldScrollOpen(true)}
                    onOpenSheet={openSheet}
                  />
                )
              ) : activeView === 'hub' ? (
              <MountainSlot
                focusBuildingId={focusBuildingId}
                onEnterBuilding={enterMountainBuilding}
                onJumpToTower={() => selectPrimaryDomain('tower')}
                onJumpToCultivation={() => selectPrimaryDomain('cultivation')}
              />
            ) : activeView === 'combat' ? (
              <SceneUiContext.Provider value={{ ...sceneUi, embeddedInDomain: true }}>
                <panels.combat
                  suspended={!!sheet || showSave || blocking}
                  challenge={towerChallenge}
                  onChallengeStart={clearTowerChallenge}
                  onBattleFullscreenChange={setBattleFullscreen}
                  tutorial={tutorialBlocked ? null : tutorial}
                  onTutorialReport={setReport}
                  onTutorialDefeat={setDefeat}
                />
              </SceneUiContext.Provider>
            ) : activeView === 'meridian' ? (
              <CultivationHub
                onBreakthrough={attemptRite}
                onGuide={followGuide}
                onOpenSheet={openSheet}
              />
            ) : isArmoryView ? (
              <ArmoryDomainHub
                section={armorySection}
                gearTab={armoryGearTab}
                fromMountain={armoryFromMountain}
                onChangeSection={(nextSection) => {
                  const view = nextSection === 'stars' ? 'talents' : 'gear';
                  setGuide(null);
                  setSheet(null);
                  setArmorySection(nextSection);
                  setActiveTab(view);
                  setActiveView(view);
                }}
                onChangeGearTab={(nextTab) => {
                  setArmoryGearTab(nextTab);
                }}
                onReturnMountain={() => {
                  setArmoryFromMountain(false);
                  setActiveView('hub');
                }}
              />
            ) : (
              <>
                {activeView === 'school' && <panels.school />}
                {activeView === 'arena' && <panels.arena opponentId={visit?.system === 'arena' ? visit.opponentId : undefined} />}
                {activeView === 'market' && <panels.market />}
                {activeView === 'cave' && <panels.cave />}
                {activeView === 'alchemy' && <panels.alchemy />}
                {activeView === 'codex' && <panels.codex />}
                {activeView === 'clones' && <panels.clones />}
                {activeView === 'sect' && <panels.sect />}
                {activeView === 'prestige' && <panels.prestige />}
                {activeView === 'laws' && <panels.laws />}
              </>
            )}
            </SceneOpening>
          </main>
          {showDomainChrome && (
            <FiveDomainDockSlot
              variant={isV16Domain ? 'v16' : 'v15'}
              activeDomain={activeDomain}
              onSelectDomain={selectPrimaryDomain}
            />
          )}
          </div>

          {state.grandTowerScale === 600 && (
            <MountainMicroWhisper
              key={'whisper-' + saveEpoch}
              activeView={activeView}
              blocked={tutorialBlocked || !!tutorial || battleFullscreen || !!sheet || !!announcement || !!briefing || !!useGameStore.getState().invitations?.visible}
            />
          )}
          <div data-ui="v15" style={{ display: 'contents' }}>
          {state.grandTowerScale === 600 && <ActiveInvitation key={'invite-' + saveEpoch}
            blocked={tutorialBlocked || !!tutorial || battleFullscreen || !!sheet || !!announcement} />}
          {tutorial && <StrongTutorialOverlay key={'lesson-' + saveEpoch} id={tutorial} blocked={tutorialBlocked}
            view={activeView} section={armorySection} gearTab={armoryGearTab} sheet={sheet}
            battle={battleFullscreen} defeat={defeat} navigate={tutorialNavigate} open={openSheet} announce={announce} />}
          <UnlockCeremonyBanner announcement={announcement} onExpire={announce} />
          <QuestReceipts />
          <GameJuiceLayer />
          {activeView === 'hub' && back && !sheet && <button className="ink-action hub-origin" onClick={back.restore}>返回{back.label}</button>}
          <span className="sr-only" role="status">{guide?.stepHint ?? guide?.hint}</span>

          <SceneOpening label="展开玉简中…">
          {sheet === 'shell:gates' && (
            <Gates onGuide={followGuide}
              onBreakthrough={attemptRite}
            />
          )}
          {sheet === 'shell:dao-paths' && <DaoPathsSlot onGuide={followGuide} onBreakthrough={attemptRite} />}
          {sheet === 'shell:chronicle' && (
            <ChronicleBook onClose={closeSheet} onStory={() => setSheet('shell:tiandao-letter')} />
          )}
          {(sheet === 'shell:letters' || sheet === 'shell:tiandao-letter') && (
            <StoryHub openLetter={sheet === 'shell:tiandao-letter'} />
          )}
          {sheet?.startsWith('shell:climax:') && (
            <StoryTheatreModal
              target={{ kind: 'main', chapterId: sheet.slice('shell:climax:'.length) as StoryChapterId, act: 'climax' }}
              onClose={closeSheet}
              onStartStoryDuel={(id) => setSheet(`shell:story-duel:${id}`)}
            />
          )}
          {sheet === 'shell:dispatch' && <JadeDispatch logs={useGameStore.getState().logs}
            recap={lastReturn ? () => setSheet('shell:recap') : undefined} />}
          {DAO_IDS.map((id) => sheet === daoSheetId(id) && <Suspense key={id} fallback={<p>展开阶碑…</p>}>
            <DaoLadderSheet id={id} /><StudyLedger id={id} />
          </Suspense>)}
          {sheet === 'shell:story' && (
            <QuestScrollSheet
              onStartStoryDuel={(chapterId) => setSheet(`shell:story-duel:${chapterId}`)}
            />
          )}
          {sheet === 'shell:daobody' && <DaoBodySheet onNavigate={navigateToGoal} />}
          {sheet === 'shell:chests' && <LongevityChestSheet />}
          {sheet === 'shell:curated' && <CuratedPickModal />}
          {sheet === 'shell:future-horizon' && (() => {
            const live = useGameStore.getState();
            return (
              <FutureHorizonSheet
                stations={readFutureHorizonStations(live, 3)}
                currentStage={live.bestTowerWave}
                currentRealmName={getRealmByIndex(live.realmIndex).name}
                onJump={(target) => {
                  closeSheet();
                  if (target === 'world_boss') setSheet('shell:world-boss');
                  else navigateToGoal(target);
                }}
                onClose={closeSheet}
              />
            );
          })()}
          {(sheet === 'shell:artifacts' || pendingArtifactCeremony) && (() => {
            const live = useGameStore.getState();
            const wb = readWorldBossState(live);
            const artState = live.reincarnationArtifacts ?? { owned: {}, pendingChoices: [] };
            return (
              <ArtifactHallModal
                artifactState={artState}
                crystals={wb.crystals}
                mode={pendingArtifactCeremony ? 'ceremony' : 'auto'}
                onPickArtifact={(id) => {
                  useGameStore.getState().pickReincarnationArtifact(id);
                  if (sheet === 'shell:artifacts') closeSheet();
                }}
                onUpgradeArtifact={(id) => {
                  useGameStore.getState().upgradeReincarnationArtifact(id);
                }}
                onClose={pendingArtifactCeremony ? undefined : closeSheet}
              />
            );
          })()}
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
          {briefing && !showSave && !ritual && <OfflineBriefingModal key={'return-' + saveEpoch} summary={briefing}
            dismiss={closeSheet} onNavigate={(system, anchor) => followGuide({ system, anchor, hint: '' })} />}
          <OpenGlossary />
          </SceneOpening>
          {state.realmCelebration && !state.ascensionResult && (() => {
            const currentRealm = getRealmByIndex(state.realmIndex);
            return (
              <InkSheet id="shell:realm-celebration" title="破云成境" eyebrow="修行有成" onClose={state.dismissRealmCelebration}>
                <div className="ui-ceremony is-victory realm-celebration">
                  <header className="ui-ceremony-head">
                    <VictoryStamp active>破境</VictoryStamp>
                    <div className="ui-ceremony-title">
                      <h3 className="ui-ceremony-realm">{currentRealm.name}</h3>
                      <small>{currentRealm.stageLabel} · 一剑开云见九霄</small>
                    </div>
                  </header>
                  <div className="ui-ceremony-deltas">
                    <StatDeltaRow
                      rows={[
                        {
                          label: '战力',
                          before: Math.round(state.realmCelebration.before),
                          after: Math.round(state.realmCelebration.after),
                          format: formatNumber,
                        },
                        {
                          label: '气海上限',
                          before: getRealmByIndex(Math.max(0, state.realmIndex - 1)).qiCap,
                          after: currentRealm.qiCap,
                          format: formatNumber,
                        },
                      ]}
                    />
                  </div>
                  <section className="ui-edict-card" aria-label="新境敕封">
                    <header>
                      <span>{currentRealm.name} · 新境已成</span>
                      <strong>境界跃迁</strong>
                    </header>
                    <p>{currentRealm.description}</p>
                  </section>
                  <div className="ui-bar">
                    {state.grandTowerScale === 600 && (
                      <ActionForgeButton
                        tone="gold"
                        onClick={() => {
                          const s = useGameStore.getState();
                          const domainBossStage = Math.max(50, Math.floor(s.bestTowerWave / 50) * 50);
                          const targetStage = s.bestTowerWave >= domainBossStage && domainBossStage >= 50
                            ? domainBossStage
                            : Math.max(1, s.bestTowerWave + 1);
                          state.dismissRealmCelebration();
                          setTowerChallenge(targetStage);
                          navigate('combat');
                        }}
                      >
                        破境试剑 · 直闯锁妖塔
                      </ActionForgeButton>
                    )}
                    <ActionForgeButton tone={state.grandTowerScale === 600 ? 'jade' : 'gold'} onClick={state.dismissRealmCelebration}>
                      收功出关
                    </ActionForgeButton>
                  </div>
                </div>
              </InkSheet>
            );
          })()}
          {/* Never put a live lightning guard behind a network request. */}
          {(state.tribulation || state.tribulationResult) && <TribulationModal />}
          {(state.refiningTrial || state.refiningResult) && <RefiningModal />}
          {(state.ascensionTrial || state.ascensionResult) && <AscensionModal />}
          {openingBeat && (
            <Suspense fallback={null}>
              {openingBeat.kind === 'prologue' ? (
                <OpeningPrologue key={`prologue-${saveEpoch}`} onClose={closeOpeningBeat} />
              ) : (
                <StoryTheatreModal
                  target={openingBeat}
                  onClose={closeOpeningBeat}
                  onFollowMilestone={(trigger) => {
                    const store = useGameStore.getState();
                    store.markMilestoneBeatSeen(trigger.beatId);
                    if (trigger.beatId === 'beat_star_altar_open') {
                      if (!store.starterGuardianPicked) store.claimFirstStarCallGift();
                      requestStarHallTab('call');
                    }
                    setOpeningBeat(null);
                    if (trigger.system === 'hub') {
                      followGuide({ system: 'meridian', anchor: trigger.followAnchor ?? 'breakthrough', hint: '点破境印突破' });
                    } else if (trigger.followAnchor) {
                      followGuide({ system: trigger.system, anchor: trigger.followAnchor, hint: '' });
                    } else {
                      navigate(trigger.system);
                    }
                  }}
                  onStartStoryDuel={(chapterId) => {
                    setOpeningBeat(null);
                    setSheet(`shell:story-duel:${chapterId}`);
                  }}
                />
              )}
            </Suspense>
          )}
          </div>
        </div>
        </WalletProvider>
      </SceneUiContext.Provider>
    </GlossaryProvider>
  );
}

function DomainTopHudSlot({
  lesson,
  request,
  variant = 'v15',
}: {
  lesson: TutorialId | null;
  request: (id: TutorialId) => void;
  variant?: 'v15' | 'v16';
}) {
  const state = useGameStore();
  const stats = computeDerivedStats(state, evaluateGameCave(state));
  return <DomainTopHud variant={variant} lesson={lesson ? { title: scriptFor(lesson).title, start: () => request(lesson) } : undefined}
    state={state} stats={stats} ready={state.saveStatus === 'ready'} onToggleSound={state.toggleSound} />;
}

function FiveDomainDockSlot({
  activeDomain,
  onSelectDomain,
  variant = 'v15',
}: {
  activeDomain: PrimaryDomainId;
  onSelectDomain: (domain: PrimaryDomainId) => void;
  variant?: 'v15' | 'v16';
}) {
  const state = useGameStore();
  return <FiveDomainDock variant={variant} state={state} activeDomain={activeDomain} onSelectDomain={onSelectDomain} />;
}

function MountainSlot(props: {
  focusBuildingId?: MountainBuildingId;
  onEnterBuilding: (targetSystem: SystemId, targetGearTab?: GearSubTabId) => void;
  onJumpToTower: () => void;
  onJumpToCultivation: () => void;
}) {
  const state = useGameStore();
  return <ImmortalMountainMap state={state} {...props} />;
}

function WorldDomainSlot(props: {
  onEnterScene: (system: SystemId) => void;
  onOpenWorldScroll: () => void;
  onOpenSheet: (sheet: SceneSheet) => void;
}) {
  const state = useGameStore();
  return <WorldJourneys state={state} {...props} />;
}

function Gates({ onGuide, onBreakthrough }: { onGuide: (target: QuestRoute) => void; onBreakthrough: (useDemonRite?: boolean) => void }) {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  return <BreakthroughGatesSheet quest={mainQuestView(state, cave, goal.gates)} goal={goal}
    shortcut={gameAttention(state, stats, goal.ready, cave).shortcut} onGuide={onGuide}
    onGate={gate => onGuide(gateRoute(state, gate))} onBreakthrough={onBreakthrough} />;
}

function DaoPathsSlot({ onGuide, onBreakthrough }: { onGuide: (target: QuestRoute) => void; onBreakthrough: (useDemonRite?: boolean) => void }) {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  return <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />;
}

function QuestReceipts() {
  const readyId = useGameStore(s => fixedRewardReady(s)?.id);
  const [receipt, setReceipt] = useState('');
  useEffect(() => {
    const step = fixedRewardReady(useGameStore.getState());
    if (step && step.id === readyId && useGameStore.getState().claimMainQuest(step.id)) {
      emitJuiceFly({ kind: step.reward.kind === 'stones' ? 'stones' : 'qi', count: 6 });
      setReceipt(`${step.title} · 已得${questRewardLabel(step.reward)}`);
    }
  }, [readyId]);
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(() => setReceipt(''), 2300);
    return () => clearTimeout(timer);
  }, [receipt]);
  return receipt ? <div className="quest-receipt" role="status">{receipt}</div> : null;
}
