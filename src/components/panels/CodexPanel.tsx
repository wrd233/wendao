import { useState } from 'react';
import { BookMarked, CheckCircle2, Lock } from 'lucide-react';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES } from '../../data/codex';
import type { CodexEntryConfig } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';

const VOLUMES = { herb: '百草灵药谱', relic: '上古法宝录', technique: '绝世功法卷', event: '奇遇因果册', recipe: '丹方秘录', trial: '历世道果碑' };
const RARITY = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };

export function CodexPanel() {
  const discovered = useGameStore((s) => s.discoveredCodex);
  const discoveredSet = new Set(discovered);
  const [volume, setVolume] = useState<CodexEntryConfig['category']>('herb');
  const entries = CODEX_ENTRIES.filter((entry) => entry.category === volume);

  return (
    <div className="space-y-5">
      {/* 套装羁绊区 */}
      <section className="ink-panel rounded-xl p-5 space-y-3">
        <div className="panel-heading">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-2">
              <BookMarked className="w-5 h-5" /> 万象仙录 · 跨世永久图鉴与羁绊
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              所有收录条目跨兵解转生永久保留，每收录一条，暴击伤害倍率 +0.04。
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
                    <span className="text-[var(--ink-muted)]">未凑齐</span>
                  )}
                </div>
                <p className="ink-caption text-[#c3baaa]">{syn.description}</p>
                <div className="flex flex-wrap gap-x-2 gap-y-1 ink-caption">
                  {syn.requiredCodexIds.map((id) => <span key={id} className={discoveredSet.has(id) ? 'text-[#a7e6ce]' : 'text-[#b1a690]'}>{discoveredSet.has(id) ? '✓ ' : '○ '}{CODEX_MAP[id]?.name}</span>)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 图鉴条目网格 */}
      <section className="ink-panel rounded-xl p-5 space-y-3" data-guide="codex-collection" tabIndex={-1}>
        <div className="flex flex-wrap gap-2">
          {Object.entries(VOLUMES).map(([id, title]) => (
            <button key={id} type="button" aria-pressed={volume === id} className="ink-action"
              onClick={() => setVolume(id as CodexEntryConfig['category'])}>{title}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {entries.map((entry) => {
            const ok = discoveredSet.has(entry.id);
            return (
              <div
                key={entry.id}
                className={`p-3 rounded-lg border text-xs space-y-1 transition ${
                  ok
                    ? 'border-[#4fd1c5]/40 bg-[#141923]'
                    : 'border-white/10 bg-black/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#eae3d2]">
                    {entry.name}
                  </span>
                  {!ok && <Lock className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
                </div>
                <div className="ink-caption uppercase tracking-wider text-[var(--ink-muted)]">
                  {RARITY[entry.rarity]}
                </div>
                <p className="ink-caption text-[#a7a194]">
                  {ok ? entry.description : entry.acquisition}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
