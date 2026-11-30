import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Gem, Hourglass, Settings2 } from 'lucide-react';
import { GoalCompass } from './components/layout/GoalCompass';
import { ResourceJade } from './components/layout/ResourceJade';
import { JadeDispatch } from './components/layout/JadeDispatch';
import { SystemNavigation } from './components/layout/SystemNavigation';
import { RefiningModal } from './components/modals/RefiningModal';
import { RefiningPanel } from './components/panels/RefiningPanel';
import { SectPanel } from './components/panels/SectPanel';
import { SaveModal } from './components/modals/SaveModal';
import { TribulationModal } from './components/modals/TribulationModal';
import { inkSynth } from './audio/inkSynth';
import { OfflineBriefingModal } from './components/modals/OfflineBriefingModal';
import { AlchemyPanel } from './components/panels/AlchemyPanel';
import { CavePanel } from './components/panels/CavePanel';
import { CodexPanel } from './components/panels/CodexPanel';
import { MeridianPanel } from './components/panels/MeridianPanel';
import { PrestigePanel } from './components/panels/PrestigePanel';
import { ClonePanel } from './components/panels/ClonePanel';
import { GearPanel } from './components/panels/GearPanel';
import { getRealmByIndex } from './data/realms';
import { MAX_WARP_SECONDS } from './engine/progressionEngine';
import { computeDerivedStats } from './engine/modifierEngine';
import { cultivationGoal, gameAttention } from './engine/attentionEngine';
import { evaluateGameCave } from './engine/caveGrid';
import { gateRoute, mainQuestView, type QuestRoute } from './engine/questEngine';
import { useGameStore } from './store/useGameStore';
import type { SystemId } from './types/game';
import { formatNumber } from './utils/format';

const CombatPanel = lazy(() => import('./components/panels/CombatPanel').then(({ CombatPanel }) => ({ default: CombatPanel })));

export default function App() {
  const state = useGameStore();
  const [showSave, setShowSave] = useState(false);
  const [guide, setGuide] = useState<(QuestRoute & { epoch: number }) | null>(null);
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  const quest = mainQuestView(state, cave, goal.gates);
  const attention = gameAttention(state, stats, goal.ready);
  const main = useRef<HTMLElement>(null);
  const canWarp = state.timeDew >= 1 && state.timeWarpRemainingSec <= MAX_WARP_SECONDS - 60;

  const navigateToGoal = (system: SystemId) => {
    setGuide(null);
    state.setActiveTab(system);
    window.requestAnimationFrame(() => main.current?.focus());
  };

  const followGuide = (target: QuestRoute) => {
    state.setActiveTab(target.system);
    setGuide({ ...target, epoch: state.saveEpoch });
  };

  useEffect(() => {
    if (!guide || guide.epoch !== state.saveEpoch || state.activeTab !== guide.system) return;
    const page = main.current;
    if (!page) return;
    let cleanup: (() => void) | undefined;
    const reveal = () => {
      if (page.querySelector('.panel-loading')) return;
      observer.disconnect();
      const target = page.querySelector<HTMLElement>(`[data-guide="${CSS.escape(guide.anchor)}"]`) ?? page;
      const container = target.tagName === 'SUMMARY' ? target.parentElement?.parentElement : target.parentElement;
      for (let details = container?.closest('details'); details; details = details.parentElement?.closest('details')) {
        details.open = true;
      }
      target.classList.add('guide-spotlight');
      target.dataset.guideHint = guide.hint;
      if (target.getBoundingClientRect().left > window.innerWidth * .52) target.dataset.guideEdge = 'right';
      const badge = document.createElement('span');
      badge.className = 'guide-spotlight-label';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = guide.hint;
      target.append(badge);
      const focusable = 'button:not(:disabled), summary, input:not(:disabled), select:not(:disabled), [tabindex]';
      (target.matches(focusable) ? target : target.querySelector<HTMLElement>(focusable))?.focus({ preventScroll: true });
      const context = target.closest<HTMLElement>('[data-guide-context]') ?? target;
      const block = context !== target && window.matchMedia('(max-width: 39rem)').matches ? 'start' : 'nearest';
      context.scrollIntoView({ block, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      const clear = () => setGuide((current) => current === guide ? null : current);
      const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') clear(); };
      const timer = window.setTimeout(clear, 7600);
      target.addEventListener('click', clear, true);
      target.addEventListener('change', clear, true);
      target.addEventListener('keydown', escape);
      cleanup = () => {
        window.clearTimeout(timer);
        target.classList.remove('guide-spotlight');
        badge.remove();
        delete target.dataset.guideHint;
        delete target.dataset.guideEdge;
        target.removeEventListener('click', clear, true);
        target.removeEventListener('change', clear, true);
        target.removeEventListener('keydown', escape);
      };
    };
    const observer = new MutationObserver(reveal);
    observer.observe(page, { childList: true, subtree: true });
    reveal();
    return () => {
      observer.disconnect();
      cleanup?.();
    };
  }, [guide, state.activeTab, state.saveEpoch]);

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
    <div className="min-h-screen flex flex-col">
      <header className="app-masthead">
        <div className="masthead-content">
          <div className="masthead-brand">
            <span className="masthead-seal ink-seal" aria-hidden="true">长生</span>
            <div>
              <h1>问鼎长生录</h1>
              <p><strong className="realm-name">{realm.name}</strong><span> · 第 {state.reincarnationCount + 1} 世</span></p>
            </div>
          </div>
          <div className="masthead-resources">
            <ResourceJade kind="qi" value={state.qi} cap={realm.qiCap} rate={stats.qiPerSec} />
            <ResourceJade kind="spirit" value={state.spirit} cap={stats.spiritMax} />
          </div>
          <div className="masthead-assets num-tabular">
            <span className="masthead-stones"><Gem size={16} aria-hidden="true" /> 灵石 <strong>{formatNumber(state.spiritStones)}</strong></span>
            <button type="button" onClick={state.useTimeDewWarp} disabled={!canWarp} className={`ink-action dew-button ${canWarp ? 'dew-ready' : ''}`}
              title="消耗 1 滴岁月凝露开启 5× 流速 60 秒">
              <Hourglass size={16} aria-hidden="true" /> 凝露 {Math.floor(state.timeDew)}
              {state.timeWarpRemainingSec > 0 && <span>5× · {Math.ceil(state.timeWarpRemainingSec)}s</span>}
            </button>
          </div>
          <button onClick={() => setShowSave(true)} className="ink-action masthead-settings">
            <Settings2 size={16} aria-hidden="true" /> 存档与设置
          </button>
        </div>
      </header>

      <div className="app-workspace">
        <GoalCompass key={state.saveEpoch} quest={quest} goal={goal} shortcut={attention.shortcut} onNavigate={navigateToGoal}
          onGuide={followGuide} onGate={(gate) => followGuide(gateRoute(state, gate))} onClaim={state.claimMainQuest} onBreakthrough={state.attemptBreakthrough} />
        <SystemNavigation active={state.activeTab} unlocked={state.unlockedSystems} attention={attention} onNavigate={(system) => {
          setGuide(null);
          state.setActiveTab(system);
        }} />
        <span className="sr-only" role="status">{guide?.system === state.activeTab && guide.epoch === state.saveEpoch ? guide.hint : ''}</span>
        <main ref={main} tabIndex={-1} id="active-system">
          {state.activeTab === 'meridian' && <MeridianPanel />}
          {state.activeTab === 'combat' && <Suspense fallback={<p className="ink-panel rounded-xl p-4 panel-loading" role="status">锁妖塔开启中…</p>}>
            <CombatPanel key={state.saveEpoch} suspended={showSave || !!state.pendingOfflineSummary || !!state.tribulation || !!state.refiningTrial} />
          </Suspense>}
          {state.activeTab === 'cave' && <CavePanel />}
          {state.activeTab === 'gear' && <GearPanel />}
          {state.activeTab === 'alchemy' && <AlchemyPanel />}
          {state.activeTab === 'codex' && <CodexPanel />}
          {state.activeTab === 'clones' && <ClonePanel />}
          {state.activeTab === 'sect' && <SectPanel />}
          {state.activeTab === 'refining' && <RefiningPanel />}
          {state.activeTab === 'prestige' && <PrestigePanel />}
        </main>
        <JadeDispatch logs={state.logs} />
      </div>

      {showSave && <SaveModal onClose={() => setShowSave(false)} />}
      {!showSave && !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult && <OfflineBriefingModal onNavigate={navigateToGoal} />}
      <TribulationModal />
      <RefiningModal />
    </div>
  );
}
