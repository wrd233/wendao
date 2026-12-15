import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ABYSS_START } from '../../data/abyss';
import { checkpointUnlocked, towerWorldLimit } from '../../engine/combat/runRules';
import { autoSetup, inkMedicine, type InkSetup, type InkResult, type TowerPlan } from '../../engine/towerFusion';
import { useGameStore } from '../../store/useGameStore';
import { SceneFrame, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { TowerMilestoneSheet } from '../modals/TowerMilestoneSheet';
import { TowerThreshold, TowerWays, type TowerRoute } from './tower/TowerThreshold';
import { ARTS, nextFloor, spoils, type Passage } from './tower/approach';
import './towerStage.css';

const InkDuel = lazy(() => import('../towerInk/InkDuel').then(m => ({ default: m.InkDuel })));
const TowerDream = lazy(() => import('../towerDream/TowerDream'));
const TowerExplore = lazy(() => import('./tower/TowerJourneys').then(m => ({ default: m.TowerExplore })));
const TowerSuppress = lazy(() => import('./tower/TowerJourneys').then(m => ({ default: m.TowerSuppress })));
const TowerPreparation = lazy(() => import('./tower/TowerPreparation'));

interface Props {
  suspended: boolean;
  challenge: boolean | number;
  onChallengeStart: () => void;
}

export const CombatPanel = memo(function CombatPanel({ suspended, challenge, onChallengeStart }: Props) {
  const { sheet, guide, openSheet, closeSheet, dismissGuide } = useSceneUi();
  const plan = useGameStore(useShallow(({ towerInk: {form, stance, auto} }): TowerPlan => ({ form, stance, auto })));
  const best = useGameStore(s => s.bestTowerWave);
  const limit = useGameStore(s => towerWorldLimit(s.ascensionCount > 0, s.immortalRank));
  const checkpoint = useGameStore(s => s.towerStartWave);
  const requested = useGameStore(s => s.towerInk.requested);
  const [route, setRoute] = useState<TowerRoute>('climb');
  const [selected, setSelected] = useViewSelection<number | null>('tower-foe', null);
  const [passage, setPassage] = useState<Passage | null>(null);
  const [duel, setDuel] = useState<InkSetup | null>(null);
  const [notice, setNotice] = useState('');
  const active = useRef<InkSetup | null>(null);
  const epoch = useRef(useGameStore.getState().saveEpoch);
  const guided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, best, limit);
  const preferred = guided ? ABYSS_START : selected ?? requested ?? checkpoint;
  const floor = duel?.floor ?? passage?.setup.floor ?? nextFloor(best, limit, preferred);

  function chooseRoute(next: TowerRoute) {
    setNotice('');
    setRoute(next);
    if (next !== 'climb') dismissGuide();
  }

  function lobby(target: number | null) {
    const store = useGameStore.getState();
    if (target === null || checkpointUnlocked(target, store.bestTowerWave, limit)) store.chooseTowerStart(target);
    else if (store.towerStartWave !== null) store.chooseTowerStart(null);
    setSelected(target);
    setPassage(null);
    chooseRoute('climb');
  }

  function start(target: number) {
    if (active.current || suspended || useGameStore.getState().saveEpoch !== epoch.current) return;
    const store = useGameStore.getState();
    const setup = store.beginInk(plan, target);
    if (!setup) {
      setNotice('这一关尚不可入，请回塔前重看。');
      return;
    }
    active.current = setup;
    dismissGuide();
    setPassage(null);
    setSelected(target);
    chooseRoute('climb');
    setDuel(setup);
  }

  function leave(setup: InkSetup) {
    if (active.current !== setup) return;
    active.current = null;
    useGameStore.getState().leaveInk(setup);
    setDuel(null);
    setSelected(setup.floor);
  }

  function finish(setup: InkSetup, result: InkResult) {
    if (active.current !== setup) return;
    active.current = null;
    setDuel(null);
    const before = useGameStore.getState();
    if (before.saveEpoch !== epoch.current || !before.settleInk(setup, result)) {
      before.leaveInk(setup);
      setNotice('此战已散，未改战绩。');
      return;
    }
    const after = useGameStore.getState();
    setPassage({ setup, result, spoils: spoils(before, after) });
    setSelected(result.won ? null : setup.floor);
    if (result.won && after.towerStartWave !== null) after.chooseTowerStart(null);
  }

  function sprint() {
    const before = useGameStore.getState();
    const setup = autoSetup(before, plan, floor);
    if (!before.sprintInk(plan, floor)) {
      setNotice('今身不借丹力尚难独过，换式或亲自迎战。');
      return;
    }
    setNotice('');
    setPassage({ setup, result: null, spoils: spoils(before, useGameStore.getState()) });
  }

  useEffect(() => () => {
    const setup = active.current;
    active.current = null;
    if (setup) useGameStore.getState().leaveInk(setup);
  }, []);

  // Direct challenges from the mountain and the retreat summary keep their original opponent.
  // If a sheet opens before visibility or React re-mounts, no fight started and no pills spent.
  useEffect(() => {
    if (!challenge || suspended) return;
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
  }, [challenge, suspended, limit, onChallengeStart]);

  const shown = duel ?? passage?.setup ?? plan;
  const isDream = !duel && route === 'dream';
  const isClimb = route === 'climb' && !duel;
  const title = isDream ? '幻境试炼' : route === 'climb' && floor >= ABYSS_START ? '无尽混沌深渊' : '锁妖塔';
  const loading = <div className="vt-loading" role="status">云开见山…</div>;
  return <SceneFrame variant="combat" title={title} status={isDream
    ? <span className="ink-tag ink-tag-gold">梦中奇缘</span>
    : <>
      <span className="ink-tag ink-tag-gold">{duel ? '第 ' + floor + ' 层' : best ? '已破 ' + best + ' 层' : '初登'}</span>
      <span className="ink-tag ink-tag-jade">{route === 'climb' ? ARTS[shown.form].name + ' · ' + (shown.stance === 'A' ? '甲' : '乙') :
        route === 'suppress' ? '镇妖' : '探幽'}</span>
    </>}>
    <div className="vt-stage" data-live={!!duel || isDream}>
      {!duel && !isDream && <TowerWays current={route} onChoose={chooseRoute} />}
      <Suspense fallback={loading}>
        {duel && <InkDuel setup={duel} suspended={suspended}
          onStart={() => active.current === duel && useGameStore.getState().launchInk(duel)}
          onLeave={() => leave(duel)} onFinish={(result: InkResult) => finish(duel, result)} />}
        {isDream && <TowerDream suspended={suspended} onLeave={() => chooseRoute('climb')} />}
        {!duel && route === 'explore' && <TowerExplore onClimb={() => lobby(null)} />}
        {!duel && route === 'suppress' && <TowerSuppress onClimb={() => lobby(null)} />}
        {isClimb && <TowerThreshold floor={floor} limit={limit} plan={plan} report={passage}
          onRoute={chooseRoute} start={start} lobby={lobby} sprint={sprint}
          openKit={() => openSheet('combat:prepare')}
          adapt={next => { useGameStore.getState().setPlan(next); lobby(floor); }} />}
      </Suspense>
      {notice && <button type="button" className="vt-notice" onClick={() => setNotice('')}><span role="status">{notice}</span> ×</button>}
    </div>
    {(sheet === 'combat:prepare' || sheet === 'combat:atlas') && !duel && !isDream &&
      <Suspense fallback={null}>
        <TowerPreparation floor={floor} plan={plan} limit={limit} atlas={sheet === 'combat:atlas'}
          choose={target => { lobby(target); closeSheet(); }}
          ready={() => { lobby(floor); closeSheet(); }} />
      </Suspense>}
    {sheet === 'combat:milestones' && <TowerMilestoneSheet />}
  </SceneFrame>;
});
