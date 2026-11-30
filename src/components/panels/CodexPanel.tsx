import { BookMarked, CheckCircle2, Lock } from 'lucide-react';
import { CODEX_ENTRIES, CODEX_SYNERGIES } from '../../data/codex';
import { useGameStore } from '../../store/useGameStore';

export function CodexPanel() {
  const discovered = useGameStore((s) => s.discoveredCodex);
  const discoveredSet = new Set(discovered);

  return (
    <div className="space-y-5">
      {/* 套装羁绊区 */}
      <section className="ink-panel rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-2">
              <BookMarked className="w-5 h-5" /> 万象仙录 · 跨世永久图鉴与羁绊
            </h2>
            <p className="text-xs text-[#948e82]">
              所有收录条目跨兵解转生永久保留，每点亮 1 条永久增加 +4% 暴击伤害，集齐套装激活隐藏机制！
            </p>
          </div>
          <div className="text-sm text-[#4fd1c5] font-semibold num-tabular">
            已收录 {discovered.length} / {CODEX_ENTRIES.length}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {CODEX_SYNERGIES.map((syn) => {
            const active = syn.requiredCodexIds.every((id) => discoveredSet.has(id));
            return (
              <div
                key={syn.id}
                className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                  active
                    ? 'border-[#e5b95c] bg-[#e5b95c]/12'
                    : 'border-white/10 bg-black/25 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className={active ? 'text-[#f8de92]' : 'text-[#c7c0b0]'}>{syn.name}</span>
                  {active ? (
                    <span className="text-[#4ade80] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 已激活
                    </span>
                  ) : (
                    <span className="text-[#948e82]">未凑齐</span>
                  )}
                </div>
                <p className="text-[11px] text-[#a7a194]">{syn.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 图鉴条目网格 */}
      <section className="ink-panel rounded-xl p-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {CODEX_ENTRIES.map((entry) => {
            const ok = discoveredSet.has(entry.id);
            return (
              <div
                key={entry.id}
                className={`p-3 rounded-lg border text-xs space-y-1 transition ${
                  ok
                    ? 'border-[#4fd1c5]/40 bg-[#141923]'
                    : 'border-white/5 bg-black/30 opacity-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#eae3d2]">
                    {ok ? entry.name : '？？？'}
                  </span>
                  {!ok && <Lock className="w-3.5 h-3.5 text-[#726d63]" />}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#948e82]">
                  {entry.category} · {entry.rarity}
                </div>
                <p className="text-[11px] text-[#a7a194]">
                  {ok ? entry.description : '待于灵田异变、秘境奇遇或参悟功法中发掘。'}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
