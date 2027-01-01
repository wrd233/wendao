import type { TutorialId } from '../../data/strongTutorials';
import { useVisitedAssets } from '../layout/useVisitedAssets';
import {journey} from '../journeySession';
import { swordForms } from '../../engine/swordDeck/equipment';
import { noteAttempt } from '../opening';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ABYSS_START } from '../../data/abyss';
import { grandIdleStonesPerMin } from '../../data/grandTower';
import { GRAND_ABYSS_START, toGrandStageRef } from '../../data/grandTowerContract';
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
import { SceneFrame, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { TowerMilestoneSheet } from '../modals/TowerMilestoneSheet';
import { TowerThreshold, TowerWays, type TowerRoute } from './tower/TowerThreshold';
import { ARTS, nextFloor, spoils, type Passage } from './tower/approach';
import { TowerRun, type Decision, type TowerStep } from './tower/towerRun';
import './towerStage.css';
import { TowerOverlay } from './tower/TowerOverlay';

const InkDuel = lazy(() => import('../towerInk/InkDuel').then(m => ({ default: m.InkDuel })));
const TowerDream = lazy(() => import('../towerDream/TowerDream'));
const TowerExplore = lazy(() => import('./tower/TowerJourneys').then(m => ({ default: m.TowerExplore })));
const TowerSuppress = lazy(() => import('./tower/TowerJourneys').then(m => ({ default: m.TowerSuppress })));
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

export const CombatPanel = memo(function CombatPanel({ suspended, challenge, onChallengeStart, onBattleFullscreenChange, tutorial, onTutorialReport, onTutorialDefeat }: Props) {
  useVisitedAssets();
  const { sheet, guide, openSheet, closeSheet, dismissGuide, navigateTo, returnToHub, followGuide } = useSceneUi();
  useEffect(()=>{ journey.beginNavigation()('combat',guide?'guide':'chosen'); },[]);
  const plan = useGameStore(useShallow(({ towerInk: { form, stance, auto, attachedDao } }): TowerPlan => ({
    form, stance, auto, ...(attachedDao !== undefined ? { attachedDao } : {}),
  })));
  const saveEpoch = useGameStore(s => s.saveEpoch);
  const grandScale = useGameStore(s => s.grandTowerScale === 600);
  const best = useGameStore(s => s.bestTowerWave);
  const limit = useGameStore(s => s.grandTowerScale === 600
    ? grandTowerWorldLimit(s)
    : towerWorldLimit(s.ascensionCount > 0, s.immortalRank));
  const checkpoint = useGameStore(s => s.towerStartWave);
  const requested = useGameStore(s => s.towerInk.requested);
  const shakeEnabled = useGameStore(s => s.screenShakeEnabled);
  const unlockedPool = useGameStore(s => s.heartDemonPool?.unlockedStones ?? 0);
  const lockedPool = useGameStore(s => s.heartDemonPool?.lockedStones ?? 0);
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
  const weaponStars = useGameStore(s => {
    const bag = s.relicLifetime ? readLifetime(s) : null;
    const oid = bag?.slots.weapon;
    const item = oid ? bag?.items.find(o => o.id === oid) : undefined;
    if (item) return item.stars;
    const sp = s.equippedBySlot.weapon;
    return sp ? (s.relicStars[sp] ?? 1) : 1;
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
  const [times] = useState(()=>new Map<number,number>());
  const [prior,setPrior]=useState<number>();
  const [prepared,prepare]=useState<number>();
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
        idleStart: started.idleStart,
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
    // The successful activation closes its own spotlight. Only an explicit skip ends the visit.
    setPassage(null);
    setSelected(target);
    chooseRoute('climb');
    setStep(entry);
  }

  // Let the sheet unmount first. The ordinary launch guard still owns entry.
  useEffect(()=>{
    if(prepared===undefined||sheet)return;
    prepare(undefined);
    if(!suspended)start(prepared);
  },[prepared,sheet,suspended]);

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
    // 弹出 1-15 神兵二选一、天机择宝或 600 关节点解封弹窗时，InkDuel 已被 suspended 暂停；
    // 必须同步释放战斗事务锁，否则 chronicleAction 会拒绝提交导致二选一/领礼卡死！
    const modalPaused = teaching || sheet === 'shell:curated' || activeMilestone?.mode === 'modal';
    const active = Boolean(grandChain && !chainReport && !modalPaused);
    setBattleActive(grandBattleToken, active);
  }, [grandChain, chainReport, sheet, teaching, activeMilestone, grandBattleToken]);

  useLayoutEffect(() => () => {
    run.leave();
    setBattleActive(grandBattleToken, false);
  }, [run, grandBattleToken]);

  // Direct challenges from the mountain and the retreat summary keep their original opponent.
  // If a sheet opens before visibility or React re-mounts, no fight started and no pills spent.
  useEffect(() => {
    if (!challenge || suspended || step) return;
    const frame = requestAnimationFrame(() => {
      onChallengeStart();
      const state = useGameStore.getState();
      const target = typeof challenge === 'number' ? challenge : state.towerAuto.blockedBossWave ?? state.towerInk.requested;
      if (target === null || target > limit || target > state.bestTowerWave + 1) return;
      // The mountain and the offline summary name the enemy but do not show medicine costs.
      if (inkMedicine(state, target).spent.length) lobby(target);
      else start(target);
    });
    return () => cancelAnimationFrame(frame);
  }, [challenge, suspended, limit, onChallengeStart, step]);

  const novice = useGameStore(s => !s.towerInk.bouts && !s.bestTowerWave && !s.realmIndex && !s.reincarnationCount && !s.ascensionCount);
  const firstGate = novice && route === 'climb' && !duel && !passage;
  const shown = duel ?? passage?.setup ?? plan;
  const isDream = !duel && route === 'dream';
  const isClimb = route === 'climb' && !duel;
  useEffect(() => {
    onBattleFullscreenChange?.(Boolean(duel || isDream));
    return () => onBattleFullscreenChange?.(false);
  }, [duel, isDream, onBattleFullscreenChange]);
  const title = isDream ? '幻境试炼' : route === 'climb' && floor >= (grandScale ? GRAND_ABYSS_START : ABYSS_START) ? '无尽混沌深渊' : '锁妖塔';
  const loading = <div className="vt-loading" role="status">云开见山…</div>;
  const headerBadge = grandScale
    ? (duel ? `第 ${toGrandStageRef(floor).label} 关` : best ? `已破 ${toGrandStageRef(best).label}` : '初登 1-1')
    : (duel ? `第 ${floor} 层 · ${((floor - 1) % 5) + 1}/5` : best ? '已破 ' + best + ' 层' : '初登');
  return <SceneFrame variant="combat" title={title} status={isDream
    ? <span className="ink-tag ink-tag-gold">梦中奇缘</span>
    : <>
      <span className="ink-tag ink-tag-gold">{headerBadge}</span>
      {duel && canBlitz && (
        <button
          type="button"
          className={`vt-blitz-pill ${activeBlitz ? 'is-active' : ''}`}
          data-tower="blitz"
          aria-pressed={activeBlitz}
          title={activeBlitz ? '破竹连推已开启：1.8 倍演武与迅捷过场' : '开启破竹连推（1.8 倍战速 + 迅捷连推）'}
          onClick={() => setBlitz(prev => !prev)}
        >
          <Zap size={13} aria-hidden="true" />
          <span>{activeBlitz ? '破竹 ×1.8' : '破竹'}</span>
        </button>
      )}
      {!firstGate && <span className="ink-tag ink-tag-jade">{route === 'climb' ? ARTS[shown.form].name + ' · ' + (shown.stance === 'A' ? '甲' : '乙') :
        route === 'suppress' ? '镇妖' : '探幽'}</span>}
    </>}>
    <div className="vt-stage" data-first-gate={firstGate || undefined} data-second-stance={second} data-live={!!duel || isDream} data-tower-flow={step?.phase} data-tower-floor={duel?.floor}>
      {!firstGate && !duel && !isDream && <TowerWays current={route} onChoose={chooseRoute} />}
      <Suspense fallback={loading}>
        {grandChain && <InkDuel
          setup={grandChain.setup} saveEpoch={saveEpoch}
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
              setGrandChain(prev => prev ? {
                ...prev,
                setup: res.nextSetup ?? prev.setup,
                clears: prev.clears + clearedCount,
                lastCleared: Math.max(prev.lastCleared, topCleared),
                stonesGained: prev.stonesGained + res.stonesGained,
                boxesEarned: prev.boxesEarned + res.newBoxes.length,
                intrusionsSlain: prev.intrusionsSlain + (intrusionKilled ? 1 : 0),
              } : null);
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
              setGrandChain(prev => {
                if (prev) {
                  setChainReport({
                    reason,
                    defeat: reason === 'defeat' ? { floor: battle.setup.floor, timeout: battle.status !== 'lose', reading } : undefined,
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
          {teaching && !sheet && (tutorial === 'gear_form_compare'
            ? <button className="tut-action" data-tutorial="compare" onClick={() => openSheet('shell:curated')}>比较两件神兵</button>
            : <button className="tut-action" data-tutorial="take-break" onClick={() => {
                lobby(null);
                if (tutorial === 'gear_enhance_main' || tutorial === 'star_call_altar') navigateTo('gear');
                else if (tutorial !== 'world_boss_1') returnToHub();
              }}>收下战果 · 前往整备</button>)}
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
              onAdvice={action => {
                setChainReport(null);
                setGrandChain(null);
                setSelected(null);
                if (action.system === 'hub') returnToHub();
                else if (action.anchor.startsWith('shell:')) openSheet(action.anchor as Parameters<typeof openSheet>[0]);
                else if (action.system !== 'combat') followGuide({ system: action.system, anchor: action.anchor,
                  hint: action.headline, stepHint: action.causeAction });
              }}
              onContinue={() => {
                const next = Math.min(limit, useGameStore.getState().bestTowerWave + 1);
                setChainReport(null);
                setGrandChain(null);
                prepare(next);
              }}
              onReturn={() => {
                setChainReport(null);
                setGrandChain(null);
                setSelected(null);
              }}
              onOpenBoxes={() => setBoxModalOpen(true)}
            />
          )}
        </InkDuel>}
        {!grandChain && step && <InkDuel setup={step.setup} suspended={suspended} stopped={step.phase !== 'running'}
          initialHold={step.hold} visualRank={weaponStars} shakeEnabled={shakeEnabled} blitz={activeBlitz}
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
            if(end.phase==='boss'||end.phase==='passing'){
              const previous=times.get(end.setup.floor);
              setPrior(previous);
              times.set(end.setup.floor,Math.min(previous??Infinity,end.result.ticks));
            }
            setSelected(end.phase === 'defeat' ? end.setup.floor : null);
            setStep(end);
          }}>
          {step.phase !== 'running' && <TowerOverlay prior={prior} blitz={activeBlitz} step={step} suspended={suspended} limit={limit}
            onRetry={(actual) => {
              if (suspended || document.hidden || !run.leave(step)) {actual.cancel();return;}
              const next = run.enter(useGameStore.getState().towerInk, step.setup.floor, actual);
              if (!next) actual.cancel();
              setSelected(step.setup.floor);
              setStep(next);
              if (!next) setNotice('此关暂不可入，请回塔前重看。');
            }}
            onAdvance={advance} onLobby={lobby} onExplore={() => { lobby(null); chooseRoute('explore'); }} />}
        </InkDuel>}
        {isDream && <TowerDream suspended={suspended} onLeave={() => chooseRoute('climb')} />}
        {!duel && route === 'explore' && <TowerExplore onClimb={() => lobby(null)} />}
        {!duel && route === 'suppress' && <TowerSuppress onClimb={() => lobby(null)} />}
        {isClimb && <TowerThreshold floor={floor} limit={limit} plan={plan} report={passage}
          onRoute={chooseRoute} start={start} lobby={lobby} sprint={sprint}
          openKit={() => openSheet('combat:prepare')} onOpenBoxes={() => setBoxModalOpen(true)} />}
      </Suspense>
      {boxModalOpen && <GrandLootBoxModal onClose={() => setBoxModalOpen(false)} />}
      {notice && <button type="button" className="vt-notice" onClick={() => setNotice('')}><span role="status">{notice}</span> ×</button>}
    </div>
    {(sheet === 'combat:prepare' || sheet === 'combat:atlas') && (!step || step.phase === 'defeat') && !isDream &&
      <Suspense fallback={null}>
        <TowerPreparation floor={floor} plan={plan} limit={limit} atlas={sheet === 'combat:atlas'}
          rematch={step?.phase === 'defeat'}
          choose={target => { lobby(target); closeSheet(); }}
          ready={() => {
            if (step?.phase === 'defeat') advance('prepared');
            else prepare(floor);
            closeSheet();
          }} />
      </Suspense>}
    {sheet === 'combat:milestones' && <TowerMilestoneSheet />}
  </SceneFrame>;
});
