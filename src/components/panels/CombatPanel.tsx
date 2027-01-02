import type { TutorialId } from '../../data/strongTutorials';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import { journey } from '../journeySession';
import { swordForms } from '../../engine/swordDeck/equipment';
import { noteAttempt } from '../opening';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Compass, Zap } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ABYSS_START } from '../../data/abyss';
import { grandIdleStonesPerMin } from '../../data/grandTower';
import { GRAND_ABYSS_START } from '../../data/grandTowerContract';
import { grandTowerWorldLimit } from '../../engine/towerAutoEngine';
import { readArtifactAggregateBonuses } from '../../engine/reincarnationArtifactEngine';
import { BATTLE_HZ } from '../../engine/towerInk/moves';
import { GrandChainReport, GrandLootBoxModal, type GrandChainReportData } from './tower/GrandTowerWidgets';
import {
  GrandMilestoneBanner,
  pickGrandMilestoneBeatForClear,
  type GrandMilestoneBeatDef,
} from './tower/GrandMilestoneBanner';
import { requestStarHallTab } from './star/starTabIntent';
import type { InkSetup } from '../../engine/towerFusion';
import { setBattleActive } from '../../engine/combat/battleActivity';
import { checkpointUnlocked, towerWorldLimit } from '../../engine/combat/runRules';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { autoHordeSetup, inkForms, inkMedicine, type TowerPlan } from '../../engine/towerFusion';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { useSceneUi, useViewSelection } from '../layout/SceneUi';
import { TowerMilestoneSheet } from '../modals/TowerMilestoneSheet';
import { TowerThreshold, type TowerRoute } from './tower/TowerThreshold';
import { nextFloor, spoils, type Passage } from './tower/approach';
import { TowerRun, type Decision, type TowerStep } from './tower/towerRun';
import { TowerOverlay } from './tower/TowerOverlay';
import { Action, OneLine, SceneSeal, type SceneSealRoute } from '../system';
import '../../styles/scenes/tower.css';

const InkDuel = lazy(() => import('../towerInk/InkDuel').then((m) => ({ default: m.InkDuel })));
const TowerDream = lazy(() => import('../towerDream/TowerDream'));
const TowerExplore = lazy(() => import('./tower/TowerJourneys').then((m) => ({ default: m.TowerExplore })));
const TowerSuppress = lazy(() => import('./tower/TowerJourneys').then((m) => ({ default: m.TowerSuppress })));
const TowerPreparation = lazy(() => import('./tower/TowerPreparation'));

interface Props {
  suspended: boolean;
  challenge: boolean | number;
  onChallengeStart: () => void;
  tutorial?: TutorialId | null;
  onTutorialReport?: (open: boolean) => void;
  onTutorialDefeat?: (floor: number) => void;
  onBattleFullscreenChange?: (fullscreen: boolean) => void;
}

const ROUTE_LABELS: Record<TowerRoute, string> = {
  climb: '登塔',
  suppress: '镇妖',
  explore: '探幽',
  dream: '幻境',
};

export const CombatPanel = memo(function CombatPanel({
  suspended,
  challenge,
  onChallengeStart,
  onBattleFullscreenChange,
  tutorial,
  onTutorialReport,
  onTutorialDefeat,
}: Props) {
  useVisitedAssets();
  const { sheet, guide, openSheet, closeSheet, dismissGuide, navigateTo, returnToHub, followGuide } = useSceneUi();
  useEffect(() => {
    journey.beginNavigation()('combat', guide ? 'guide' : 'chosen');
  }, []);
  const plan = useGameStore(
    useShallow(({ towerInk: { form, stance, auto, attachedDao } }): TowerPlan => ({
      form,
      stance,
      auto,
      ...(attachedDao !== undefined ? { attachedDao } : {}),
    })),
  );
  const saveEpoch = useGameStore((s) => s.saveEpoch);
  const grandScale = useGameStore((s) => s.grandTowerScale === 600);
  const best = useGameStore((s) => s.bestTowerWave);
  const limit = useGameStore((s) =>
    s.grandTowerScale === 600 ? grandTowerWorldLimit(s) : towerWorldLimit(s.ascensionCount > 0, s.immortalRank),
  );
  const checkpoint = useGameStore((s) => s.towerStartWave);
  const requested = useGameStore((s) => s.towerInk.requested);
  const guarding = useGameStore((s) => s.towerInk.suppression);
  const shakeEnabled = useGameStore((s) => s.screenShakeEnabled);
  const unlockedPool = useGameStore((s) => s.heartDemonPool?.unlockedStones ?? 0);
  const lockedPool = useGameStore((s) => s.heartDemonPool?.lockedStones ?? 0);
  const [grandChain, setGrandChain] = useState<{
    sessionId: number;
    setup: InkSetup;
    startStage: number;
    idleStart: number;
    clears: number;
    lastCleared: number;
    stonesGained: number;
    boxesEarned: number;
    intrusionsSlain: number;
  } | null>(null);
  const [chainReport, setChainReport] = useState<GrandChainReportData | null>(null);
  const [boxModalOpen, setBoxModalOpen] = useState(false);
  const teaching = !!grandChain && !chainReport && !!tutorial && tutorial !== 'core_tower_cultivation';
  useLayoutEffect(() => {
    onTutorialReport?.(!!chainReport);
    return () => onTutorialReport?.(false);
  }, [chainReport, onTutorialReport]);
  const [activeMilestone, setActiveMilestone] = useState<GrandMilestoneBeatDef | null>(null);
  const weaponStars = useGameStore((s) => {
    const bag = s.relicLifetime ? readLifetime(s) : null;
    const oid = bag?.slots.weapon;
    const item = oid ? bag?.items.find((o) => o.id === oid) : undefined;
    if (item) return item.stars;
    const sp = s.equippedBySlot.weapon;
    return sp ? s.relicStars[sp] ?? 1 : 1;
  });
  const canBlitz = best >= 3;
  const [blitz, setBlitz] = useState(false);
  const activeBlitz = canBlitz && blitz;
  const [route, setRoute] = useState<TowerRoute>('climb');
  const [selected, setSelected] = useViewSelection<number | null>('tower-foe', null);
  const [passage, setPassage] = useState<Passage | null>(null);
  const [run] = useState(() => new TowerRun(useGameStore.getState));
  const [grandBattleToken] = useState(() => ({}));
  const [step, setStep] = useState<TowerStep | null>(null);
  const [times] = useState(() => new Map<number, number>());
  const [prior, setPrior] = useState<number>();
  const [prepared, prepare] = useState<number>();
  const duel = grandChain?.setup ?? step?.setup;
  const second = step?.phase === 'defeat' && swordForms(useGameStore.getState())[inkForms[step.setup.form]].second;
  const [notice, setNotice] = useState('');
  const guided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, best, limit);
  const preferred = guided ? (grandScale ? GRAND_ABYSS_START : ABYSS_START) : selected ?? requested ?? checkpoint;
  const floor = duel?.floor ?? passage?.setup.floor ?? nextFloor(best, limit, preferred);

  function chooseRoute(next: TowerRoute) {
    setNotice('');
    setRoute(next);
    if (next !== 'climb') dismissGuide();
  }

  function lobby(target: number | null) {
    if (grandChain) {
      useGameStore.getState().finishGrandChain('voluntary');
      setBattleActive(grandBattleToken, false);
      setGrandChain(null);
    }
    setChainReport(null);
    if (step) {
      if (!run.leave(step)) return;
      setStep(null);
    }
    const store = useGameStore.getState();
    if (target === null || checkpointUnlocked(target, store.bestTowerWave, limit)) store.chooseTowerStart(target);
    else if (store.towerStartWave !== null) store.chooseTowerStart(null);
    setSelected(target);
    setPassage(null);
    chooseRoute('climb');
  }

  function start(target: number) {
    if (step || grandChain || suspended || document.hidden) return;
    if (useGameStore.getState().grandTowerScale === 600) {
      const started = useGameStore.getState().beginGrandChain({ ...plan, ecology: true }, target);
      if (!started) {
        setNotice('这一关尚不可入，请回塔前重看。');
        return;
      }
      setChainReport(null);
      setPassage(null);
      setSelected(target);
      chooseRoute('climb');
      setBattleActive(grandBattleToken, true);
      setGrandChain({
        sessionId: Date.now(),
        setup: started.setup,
        startStage: target,
        idleStart: started.idleStart * readArtifactAggregateBonuses(useGameStore.getState()).idleStonesMult,
        clears: 0,
        lastCleared: target - 1,
        stonesGained: 0,
        boxesEarned: 0,
        intrusionsSlain: 0,
      });
      return;
    }
    const entry = run.enter({ ...plan, ecology: true }, target);
    if (!entry) {
      setNotice('这一关尚不可入，请回塔前重看。');
      return;
    }
    setPassage(null);
    setSelected(target);
    chooseRoute('climb');
    setStep(entry);
  }

  useEffect(() => {
    if (prepared === undefined || sheet) return;
    prepare(undefined);
    if (!suspended) start(prepared);
  }, [prepared, sheet, suspended]);

  function advance(choice: Decision) {
    if (!step || step.phase === 'running' || step.phase === 'blocked' || document.hidden) return;
    if (suspended && !(choice === 'prepared' && sheet === 'combat:prepare')) return;
    const next = run.advance(step, choice);
    if (!next) return;
    setSelected(next.setup.floor);
    setStep(next);
  }

  function sprint() {
    const before = useGameStore.getState();
    const setup = autoHordeSetup(before, plan, floor);
    if (!before.sprintInk(plan, floor)) {
      setNotice('今身不借丹力尚难独过，换式或亲自迎战。');
      return;
    }
    setNotice('');
    setPassage({ setup, spoils: spoils(before, useGameStore.getState()) });
  }

  useLayoutEffect(() => {
    const modalPaused = teaching || sheet === 'shell:curated' || activeMilestone?.mode === 'modal';
    const active = Boolean(grandChain && !chainReport && !modalPaused);
    setBattleActive(grandBattleToken, active);
  }, [grandChain, chainReport, sheet, teaching, activeMilestone, grandBattleToken]);

  useLayoutEffect(
    () => () => {
      run.leave();
      setBattleActive(grandBattleToken, false);
    },
    [run, grandBattleToken],
  );

  useEffect(() => {
    if (!challenge || suspended || step) return;
    const frame = requestAnimationFrame(() => {
      onChallengeStart();
      const state = useGameStore.getState();
      const target = typeof challenge === 'number' ? challenge : state.towerAuto.blockedBossWave ?? state.towerInk.requested;
      if (target === null || target > limit || target > state.bestTowerWave + 1) return;
      if (inkMedicine(state, target).spent.length) lobby(target);
      else start(target);
    });
    return () => cancelAnimationFrame(frame);
  }, [challenge, suspended, limit, onChallengeStart, step]);

  const novice = useGameStore(
    (s) => !s.towerInk.bouts && !s.bestTowerWave && !s.realmIndex && !s.reincarnationCount && !s.ascensionCount,
  );
  const firstGate = novice && route === 'climb' && !duel && !passage;
  const isDream = !duel && route === 'dream';
  const isClimb = route === 'climb' && !duel;

  useEffect(() => {
    void import('../towerInk/InkDuel');
  }, []);

  useLayoutEffect(() => {
    onBattleFullscreenChange?.(Boolean(duel || isDream));
    return () => onBattleFullscreenChange?.(false);
  }, [duel, isDream, onBattleFullscreenChange]);

  const sealRoutes: SceneSealRoute[] = [
    { id: 'climb', label: '登塔', subtitle: '锁妖塔逐关连闯' },
    { id: 'suppress', label: '镇妖', subtitle: '驻守妖窟稳收灵石', badge: guarding ? '驻守中' : undefined },
    { id: 'explore', label: '探幽', subtitle: '返照潭与秘境寻缘' },
    { id: 'dream', label: '幻境', subtitle: '梦中问道试炼' },
  ];

  const loading = (
    <div
      style={{
        flex: 1,
        display: 'grid',
        placeItems: 'center',
        background: duel || isDream ? '#092023' : undefined,
        color: duel || isDream ? '#f7efd6' : undefined,
      }}
      role="status"
    >
      <span className="wd-t2">{duel ? '引剑入阵…' : '云开见山…'}</span>
    </div>
  );

  return (
    <section
      className="wd-tower-scene"
      data-ui="v16"
      data-scene="combat"
      data-first-gate={firstGate || undefined}
      data-second-stance={second}
      data-live={!!duel || isDream}
      data-tower-flow={step?.phase}
      data-tower-floor={duel?.floor}
      aria-label="演武 · 锁妖塔"
    >
      {!duel && !isDream && (
        <SceneSeal
          title={route === 'climb' && floor >= (grandScale ? GRAND_ABYSS_START : ABYSS_START) ? '深渊' : '演武'}
          location={ROUTE_LABELS[route]}
          routes={firstGate ? undefined : sealRoutes}
          currentRouteId={route}
          onSelectRoute={(id) => chooseRoute(id as TowerRoute)}
          trailing={
            !firstGate ? (
              <Action
                tone="secondary"
                size="compact"
                icon={<Compass size={16} aria-hidden="true" />}
                verb="塔图"
                dataAttrs={{ 'data-tower': 'atlas' }}
                onIntent={() => openSheet('combat:atlas')}
              />
            ) : undefined
          }
        />
      )}

      <Suspense fallback={loading}>
        {grandChain && (
          <div className="wd-tower-live">
            {canBlitz && !chainReport && (
              <div className="wd-tower-blitz-float">
                <Action
                  tone="secondary"
                  surface="plinth"
                  size="compact"
                  icon={<Zap size={14} aria-hidden="true" />}
                  verb={activeBlitz ? '破竹 ×1.8' : '破竹'}
                  pressed={activeBlitz}
                  dataAttrs={{ 'data-tower': 'blitz' }}
                  onIntent={() => setBlitz((prev) => !prev)}
                />
              </div>
            )}
            <InkDuel
              setup={grandChain.setup}
              saveEpoch={saveEpoch}
              suspended={suspended || teaching || activeMilestone?.mode === 'modal'}
              stopped={!!chainReport}
              visualRank={weaponStars}
              shakeEnabled={shakeEnabled}
              blitz={activeBlitz}
              grandChain={{
                sessionId: grandChain.sessionId,
                unlockedPoolStones: unlockedPool,
                lockedPoolStones: lockedPool,
                onStageWin: (battle) => {
                  const stage = battle.setup.floor;
                  const intrusionKilled = !!battle.intrusionOutcome && battle.intrusionOutcome !== 'escaped';
                  const clearSec = Math.max(0.1, (battle.tick - battle.stageStartTick) / BATTLE_HZ);
                  const res = useGameStore.getState().commitGrandChainStage(stage, true, {
                    intrusionKilled,
                    treasureSlain: battle.treasureSlain,
                    manual: battle.tally.manual,
                    clearSec,
                    plan: { ...useGameStore.getState().towerInk, ecology: true },
                  });
                  if (!res) return null;
                  const liveAfter = useGameStore.getState();
                  if (liveAfter.pendingCuratedPick) {
                    setBattleActive(grandBattleToken, false);
                  } else {
                    const beat = onTutorialReport ? null : pickGrandMilestoneBeatForClear(liveAfter, stage, res.skippedStages);
                    if (beat) {
                      if (beat.mode === 'modal') setBattleActive(grandBattleToken, false);
                      setActiveMilestone(beat);
                    }
                  }
                  const clearedCount = 1 + (res.skippedStages?.length ?? 0);
                  const topCleared = res.highestStage ?? stage;
                  setGrandChain((prev) =>
                    prev
                      ? {
                          ...prev,
                          setup: res.nextSetup ?? prev.setup,
                          clears: prev.clears + clearedCount,
                          lastCleared: Math.max(prev.lastCleared, topCleared),
                          stonesGained: prev.stonesGained + res.stonesGained,
                          boxesEarned: prev.boxesEarned + res.newBoxes.length,
                          intrusionsSlain: prev.intrusionsSlain + (intrusionKilled ? 1 : 0),
                        }
                      : null,
                  );
                  setSelected(res.nextSetup ? res.nextSetup.floor : topCleared);
                  return res.nextSetup ?? null;
                },
                onChainEnd: (reason, battle, reading) => {
                  if (reason === 'defeat') onTutorialDefeat?.(battle.setup.floor);
                  const out = useGameStore.getState().finishGrandChain(reason);
                  setBattleActive(grandBattleToken, false);
                  const afterState = useGameStore.getState();
                  const afterBest = afterState.bestTowerWave;
                  const idleMult = readArtifactAggregateBonuses(afterState).idleStonesMult;
                  setGrandChain((prev) => {
                    if (prev) {
                      setChainReport({
                        reason,
                        foe: battle.setup.enemy.name,
                        stoppedAt: battle.setup.floor,
                        defeat:
                          reason === 'defeat'
                            ? { floor: battle.setup.floor, timeout: battle.status !== 'lose', reading }
                            : undefined,
                        startStage: prev.startStage,
                        lastCleared: prev.lastCleared,
                        clears: prev.clears,
                        stonesGained: prev.stonesGained,
                        poolPayout: out?.poolPayout ?? 0,
                        idleStart: prev.idleStart,
                        idleEnd: grandIdleStonesPerMin(afterBest) * idleMult,
                        boxesEarned: prev.boxesEarned,
                        intrusionsSlain: prev.intrusionsSlain,
                      });
                    }
                    return prev;
                  });
                },
              }}
              onStart={() => {
                noteAttempt(plan.auto ? 'auto' : 'manual');
                return true;
              }}
              onLeave={() => lobby(null)}
              onFinish={() => {}}
            >
              {teaching &&
                !sheet &&
                (tutorial === 'gear_form_compare' ? (
                  <button className="tut-action" data-tutorial="compare" onClick={() => openSheet('shell:curated')}>
                    比较两件神兵
                  </button>
                ) : (
                  <button
                    className="tut-action"
                    data-tutorial="take-break"
                    onClick={() => {
                      lobby(null);
                      if (tutorial === 'gear_enhance_main' || tutorial === 'star_call_altar') navigateTo('gear');
                      else if (tutorial !== 'world_boss_1') returnToHub();
                    }}
                  >
                    收下战果 · 前往整备
                  </button>
                ))}
              {activeMilestone && (!chainReport || activeMilestone.stage === 50) && (
                <GrandMilestoneBanner
                  beat={activeMilestone}
                  onPrimary={(beat) => {
                    const store = useGameStore.getState();
                    store.markGrandBeatSeen(beat.id);
                    if (beat.stage === 10 && !store.starterGuardianPicked) {
                      store.claimFirstStarCallGift();
                    }
                    setActiveMilestone(null);
                    if (beat.primaryAction === 'star-call') {
                      lobby(null);
                      requestStarHallTab('call');
                      navigateTo('talents');
                    } else if (beat.primaryAction === 'hub-breakthrough') {
                      lobby(null);
                      returnToHub();
                    }
                  }}
                  onSecondary={(beat) => {
                    const store = useGameStore.getState();
                    store.markGrandBeatSeen(beat.id);
                    if (beat.stage === 10 && !store.starterGuardianPicked) {
                      store.claimFirstStarCallGift();
                    }
                    setActiveMilestone(null);
                  }}
                />
              )}
              {chainReport && !(activeMilestone?.stage === 50) && (
                <GrandChainReport
                  data={chainReport}
                  nextFloor={chainReport.defeat?.floor ?? Math.min(limit, best + 1)}
                  onAdvice={(action) => {
                    setChainReport(null);
                    setGrandChain(null);
                    setSelected(chainReport.defeat?.floor ?? null);
                    if (action.system === 'hub') returnToHub();
                    else if (action.anchor.startsWith('shell:')) openSheet(action.anchor as Parameters<typeof openSheet>[0]);
                    else if (action.system !== 'combat') {
                      followGuide({
                        system: action.system,
                        anchor: action.anchor,
                        hint: action.headline,
                        stepHint: action.causeAction,
                      });
                    }
                  }}
                  onContinue={() => {
                    const next = chainReport.defeat?.floor ?? Math.min(limit, useGameStore.getState().bestTowerWave + 1);
                    setChainReport(null);
                    setGrandChain(null);
                    prepare(next);
                  }}
                  onReturn={() => {
                    setChainReport(null);
                    setGrandChain(null);
                    setSelected(chainReport.defeat?.floor ?? null);
                    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-guide="tower-enter"]')?.focus());
                  }}
                  onOpenBoxes={() => setBoxModalOpen(true)}
                />
              )}
            </InkDuel>
          </div>
        )}

        {!grandChain && step && (
          <div className="wd-tower-live">
            <InkDuel
              setup={step.setup}
              suspended={suspended}
              stopped={step.phase !== 'running'}
              initialHold={step.hold}
              visualRank={weaponStars}
              shakeEnabled={shakeEnabled}
              blitz={activeBlitz}
              onStart={() => {
                if (step.phase !== 'running' || !run.launch(step)) return false;
                noteAttempt(step.auto ? 'auto' : 'manual');
                return true;
              }}
              onLeave={() => lobby(step.setup.floor)}
              onFinish={(result, mode) => {
                if (step.phase !== 'running') return;
                const end = run.settle(step, result, mode);
                if (!end) return;
                if (end.phase === 'boss' || end.phase === 'passing') {
                  const previous = times.get(end.setup.floor);
                  setPrior(previous);
                  times.set(end.setup.floor, Math.min(previous ?? Infinity, end.result.ticks));
                }
                setSelected(end.phase === 'defeat' ? end.setup.floor : null);
                setStep(end);
              }}
            >
              {step.phase !== 'running' && (
                <TowerOverlay
                  prior={prior}
                  blitz={activeBlitz}
                  step={step}
                  suspended={suspended}
                  limit={limit}
                  onRetry={(actual) => {
                    if (suspended || document.hidden || !run.leave(step)) {
                      actual.cancel();
                      return;
                    }
                    const next = run.enter(useGameStore.getState().towerInk, step.setup.floor, actual);
                    if (!next) actual.cancel();
                    setSelected(step.setup.floor);
                    setStep(next);
                    if (!next) setNotice('此关暂不可入，请回塔前重看。');
                  }}
                  onAdvance={advance}
                  onLobby={lobby}
                  onExplore={() => {
                    lobby(null);
                    chooseRoute('explore');
                  }}
                />
              )}
            </InkDuel>
          </div>
        )}

        {isDream && (
          <div className="wd-tower-live">
            <TowerDream suspended={suspended} onLeave={() => chooseRoute('climb')} />
          </div>
        )}
        {!duel && route === 'explore' && (
          <div className="wd-tower-live" data-ui="v15">
            <TowerExplore onClimb={() => lobby(null)} />
          </div>
        )}
        {!duel && route === 'suppress' && (
          <div className="wd-tower-live" data-ui="v15">
            <TowerSuppress onClimb={() => lobby(null)} />
          </div>
        )}
        {isClimb && (
          <TowerThreshold
            floor={floor}
            limit={limit}
            plan={plan}
            report={passage}
            route={route}
            onRoute={chooseRoute}
            start={start}
            lobby={lobby}
            sprint={sprint}
            openKit={() => openSheet('combat:prepare')}
            onOpenBoxes={() => setBoxModalOpen(true)}
          />
        )}
      </Suspense>

      {boxModalOpen && <GrandLootBoxModal onClose={() => setBoxModalOpen(false)} />}
      {notice && (
        <div className="wd-tower-notice">
          <OneLine kind="risk" value={notice} inspect={() => setNotice('')} inspectLabel="收起提示" />
        </div>
      )}

      {(sheet === 'combat:prepare' || sheet === 'combat:atlas') && (!step || step.phase === 'defeat') && !isDream && (
        <div data-ui="v15" style={{ display: 'contents' }}>
          <Suspense fallback={null}>
            <TowerPreparation
              floor={floor}
              plan={plan}
              limit={limit}
              atlas={sheet === 'combat:atlas'}
              rematch={step?.phase === 'defeat'}
              choose={(target) => {
                lobby(target);
                closeSheet();
              }}
              ready={() => {
                if (step?.phase === 'defeat') advance('prepared');
                else prepare(floor);
                closeSheet();
              }}
            />
          </Suspense>
        </div>
      )}
      {sheet === 'combat:milestones' && (
        <div data-ui="v15" style={{ display: 'contents' }}>
          <TowerMilestoneSheet />
        </div>
      )}
    </section>
  );
});
