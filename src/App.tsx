import { useEffect, useRef, useState } from 'react';
import { Hourglass, Settings2 } from 'lucide-react';
import { GoalCompass } from './components/layout/GoalCompass';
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
import { CombatPanel } from './components/panels/CombatPanel';
import { MeridianPanel } from './components/panels/MeridianPanel';
import { PrestigePanel } from './components/panels/PrestigePanel';
import { ClonePanel } from './components/panels/ClonePanel';
import { GearPanel } from './components/panels/GearPanel';
import { getRealmByIndex } from './data/realms';
import { MAX_WARP_SECONDS } from './engine/progressionEngine';
import { computeDerivedStats } from './engine/modifierEngine';
import { cultivationGoal, gameAttention } from './engine/attentionEngine';
import { useGameStore } from './store/useGameStore';
import type { SystemId } from './types/game';
import { formatNumber } from './utils/format';

export default function App() {
  const state = useGameStore();
  const [showSave, setShowSave] = useState(false);
  const stats = computeDerivedStats(state);
  const realm = getRealmByIndex(state.realmIndex);
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  const attention = gameAttention(state, stats, goal.ready);
  const main = useRef<HTMLElement>(null);

  const navigateToGoal = (system: SystemId) => {
    state.setActiveTab(system);
    window.requestAnimationFrame(() => main.current?.focus());
  };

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
      {/* 顶栏：境界与多轴资源监控 */}
      <header className="border-b border-[#e5b95c]/20 bg-[#0d1015]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="ink-seal px-2 py-0.5 rounded text-xs font-bold">长生</span>
            <div>
              <h1 className="text-base font-bold tracking-[0.2em] text-[#e5b95c]">问鼎长生录</h1>
              <div className="text-[11px] text-[#948e82]">
                {realm.name} · 第 {state.reincarnationCount + 1} 世
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs num-tabular">
            <div className="px-3 py-1.5 rounded-lg bg-black/35 border border-white/10">
              <span className="text-[#948e82]">灵气 </span>
              <span className="text-[#4fd1c5] font-semibold">
                {formatNumber(state.qi)} / {formatNumber(realm.qiCap)}
              </span>
              <span className="text-[10px] text-[#4fd1c5]/75 ml-1">
                (+{formatNumber(stats.qiPerSec)}/s)
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-black/35 border border-white/10">
              <span className="text-[#948e82]">神识 </span>
              <span className="text-[#eae3d2] font-semibold">
                {formatNumber(state.spirit)} / {formatNumber(stats.spiritMax)}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-black/35 border border-white/10">
              <span className="text-[#948e82]">灵石 </span>
              <span className="text-[#e5b95c] font-semibold">{formatNumber(state.spiritStones)}</span>
            </div>
            <button
              onClick={() => state.useTimeDewWarp()}
              disabled={state.timeDew < 1 || state.timeWarpRemainingSec > MAX_WARP_SECONDS - 60}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e5b95c]/45 bg-[#e5b95c]/12 text-[#f8de92] disabled:opacity-40 cursor-pointer"
              title="消耗 1 滴岁月凝露开启 5× 流速 60 秒"
            >
              <Hourglass className="w-3.5 h-3.5" />
              凝露 {Math.floor(state.timeDew)}
              {state.timeWarpRemainingSec > 0 && (
                <span className="text-[#4ade80] ml-1">5× ({Math.ceil(state.timeWarpRemainingSec)}s)</span>
              )}
            </button>
            <button onClick={() => setShowSave(true)} className="ink-action">
              <Settings2 size={15} /> 存档与设置
            </button>
          </div>
        </div>
      </header>

      <div className="app-workspace">
        <GoalCompass goal={goal} shortcut={attention.shortcut} onNavigate={navigateToGoal} onBreakthrough={() => {
          state.attemptBreakthrough();
          if (!goal.requiresLightning) main.current?.focus();
        }} />
        <SystemNavigation active={state.activeTab} unlocked={state.unlockedSystems} attention={attention} onNavigate={state.setActiveTab} />
        <main ref={main} tabIndex={-1} id="active-system">
          {state.activeTab === 'meridian' && <MeridianPanel />}
          {state.activeTab === 'combat' && <CombatPanel key={state.saveEpoch} suspended={showSave || !!state.pendingOfflineSummary || !!state.tribulation || !!state.refiningTrial} />}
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
