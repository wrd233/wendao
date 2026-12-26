import { useVisitedAssets } from '../layout/useVisitedAssets';
import {journey} from '../journeySession';
import { swordForms } from '../../engine/swordDeck/equipment';
import { noteAttempt } from '../opening';
import { lazy, memo, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ABYSS_START } from '../../data/abyss';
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
}

export const CombatPanel = memo(function CombatPanel({ suspended, challenge, onChallengeStart }: Props) {
  useVisitedAssets();
  const { sheet, guide, openSheet, closeSheet, dismissGuide } = useSceneUi();
  useEffect(()=>{ journey.beginNavigation()('combat',guide?'guide':'chosen'); },[]);
  const plan = useGameStore(useShallow(({ towerInk: { form, stance, auto, attachedDao } }): TowerPlan => ({
    form, stance, auto, ...(attachedDao !== undefined ? { attachedDao } : {}),
  })));
  const best = useGameStore(s => s.bestTowerWave);
  const limit = useGameStore(s => towerWorldLimit(s.ascensionCount > 0, s.immortalRank));
  const checkpoint = useGameStore(s => s.towerStartWave);
  const requested = useGameStore(s => s.towerInk.requested);
  const shakeEnabled = useGameStore(s => s.screenShakeEnabled);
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
  const [step, setStep] = useState<TowerStep | null>(null);
  const [times] = useState(()=>new Map<number,number>());
  const [prior,setPrior]=useState<number>();
  const [prepared,prepare]=useState<number>();
  const duel = step?.setup;
  const second = step?.phase === 'defeat' && swordForms(useGameStore.getState())[inkForms[step.setup.form]].second;
  const [notice, setNotice] = useState('');
  const guided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, best, limit);
  const preferred = guided ? ABYSS_START : selected ?? requested ?? checkpoint;
  const floor = duel?.floor ?? passage?.setup.floor ?? nextFloor(best, limit, preferred);

  function chooseRoute(next: TowerRoute) {
    setNotice('');
    setRoute(next);
    if (next !== 'climb') dismissGuide();
  }

  function lobby(target: number | null) {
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
    if (step || suspended || document.hidden) return;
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

  useLayoutEffect(() => () => { run.leave(); }, [run]);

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
  const title = isDream ? '幻境试炼' : route === 'climb' && floor >= ABYSS_START ? '无尽混沌深渊' : '锁妖塔';
  const loading = <div className="vt-loading" role="status">云开见山…</div>;
  return <SceneFrame variant="combat" title={title} status={isDream
    ? <span className="ink-tag ink-tag-gold">梦中奇缘</span>
    : <>
      <span className="ink-tag ink-tag-gold">{duel ? `第 ${floor} 层 · ${((floor - 1) % 5) + 1}/5` : best ? '已破 ' + best + ' 层' : '初登'}</span>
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
        {step && <InkDuel setup={step.setup} suspended={suspended} stopped={step.phase !== 'running'}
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
          openKit={() => openSheet('combat:prepare')} />}
      </Suspense>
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
