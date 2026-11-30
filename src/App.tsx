import { useEffect, useState } from 'react';
import {
  BookMarked,
  Flame,
  Grid2X2,
  Hourglass,
  Landmark,
  RotateCcw,
  Swords,
  Settings2,
  UsersRound,
  Wind,
  Zap,
} from 'lucide-react';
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
import { activePracticeTrial } from './engine/trialEngine';
import { useGameStore } from './store/useGameStore';
import type { SystemId } from './types/game';
import { formatNumber } from './utils/format';

const NAV_ITEMS: { id: SystemId; label: string; sub: string; icon: typeof Wind }[] = [
  { id: 'meridian', label: '吐纳经脉', sub: '炼气 · 破境', icon: Wind },
  { id: 'combat', label: '秘境试剑', sub: '肉鸽 · 锁妖塔', icon: Swords },
  { id: 'cave', label: '洞府灵田', sub: '筑基 · 五行阵', icon: Grid2X2 },
  { id: 'gear', label: '藏剑道法', sub: '筑基 · 器灵与功法', icon: Swords },
  { id: 'alchemy', label: '控火丹房', sub: '金丹 · 试药', icon: Flame },
  { id: 'codex', label: '万象仙录', sub: '收集 · 羁绊', icon: BookMarked },
  { id: 'clones', label: '元婴出窍', sub: '派遣 · 游历与拍卖', icon: UsersRound },
  { id: 'sect', label: '开宗立派', sub: '弟子 · 灵脉版图', icon: Landmark },
  { id: 'refining', label: '引雷台', sub: '化神 · 天劫淬宝', icon: Zap },
  { id: 'prestige', label: '兵解转生', sub: '元婴 · 先天命格', icon: RotateCcw },
];

export default function App() {
  const state = useGameStore();
  const [showSave, setShowSave] = useState(false);
  const stats = computeDerivedStats(state);
  const realm = getRealmByIndex(state.realmIndex);
  const practiceTrial = activePracticeTrial(state);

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
      <header className="sticky top-0 z-30 border-b border-[#e5b95c]/20 bg-[#0d1015]/92 backdrop-blur-md">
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

      {/* 主体：左侧渐进解锁导航 + 右侧系统画布 */}
      <div className="max-w-7xl w-full mx-auto px-4 py-5 flex-1 grid grid-cols-1 md:grid-cols-12 gap-5">
        <aside className="md:col-span-2 flex md:flex-col gap-2 overflow-x-auto pb-1 md:pb-0">
          {NAV_ITEMS.filter((item) => state.unlockedSystems.includes(item.id)).map((item) => {
            const Icon = item.icon;
            const active = state.activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => state.setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#e5b95c] bg-[#e5b95c]/14 text-[#f8de92]'
                    : 'border-white/10 bg-[#141820]/80 text-[#a7a194] hover:border-white/25 hover:text-[#eae3d2]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-sm font-semibold leading-tight">{item.label}</div>
                  <div className="text-[10px] opacity-70">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </aside>

        <main className="md:col-span-10 space-y-4">
          {practiceTrial && state.activeTab !== 'prestige' && (
            <button className="longlife-row text-xs" onClick={() => state.setActiveTab('prestige')}>
              天道试炼 · {practiceTrial.name} <span className="text-[#c1b69d]">{practiceTrial.goalText}</span>
            </button>
          )}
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

          {/* 底部修仙日志卷轴 */}
          <footer className="ink-panel rounded-xl px-4 py-3">
            <div className="flex items-center justify-between text-[11px] text-[#948e82] mb-1.5">
              <span>玉简传书 · 近期仙途纪事</span>

            </div>
            <div className="space-y-1 max-h-24 overflow-y-auto text-xs">
              {state.logs.slice(0, 6).map((log) => (
                <div key={log.id} className="text-[#c7c0b0]">
                  <span className="text-[#948e82] mr-2">
                    [{new Date(log.timestamp).toLocaleTimeString('zh-CN', { hour12: false })}]
                  </span>
                  <span
                    className={
                      log.kind === 'breakthrough'
                        ? 'text-[#e5b95c] font-semibold'
                        : log.kind === 'loot'
                          ? 'text-[#4fd1c5]'
                          : log.kind === 'prestige'
                            ? 'text-[#c084fc]'
                            : ''
                    }
                  >
                    {log.text}
                  </span>
                </div>
              ))}
            </div>
          </footer>
        </main>
      </div>

      {showSave && <SaveModal onClose={() => setShowSave(false)} />}
      {!showSave && !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult && <OfflineBriefingModal />}
      <TribulationModal />
      <RefiningModal />
    </div>
  );
}
