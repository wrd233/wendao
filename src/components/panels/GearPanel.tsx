import { BookOpen, Sparkles } from 'lucide-react';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import { evaluateGameCave } from '../../engine/caveGrid';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { relicSlots, techniqueSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';

export function GearPanel() {
  const state = useGameStore();
  const cave = evaluateGameCave(state);
  const relicLimit = relicSlots(state);
  const techniqueLimit = techniqueSlots(state);
  const stats = computeDerivedStats(state, cave);
  const techniques = [...TECHNIQUES].sort((a, b) => (a.minRealmIndex ?? 4) - (b.minRealmIndex ?? 4));
  const relics = [...RELICS].sort((a, b) => Number(state.ownedRelics.includes(b.id)) - Number(state.ownedRelics.includes(a.id)));
  return (
    <section className="space-y-4">
      <header className="ink-panel rounded-xl p-4">
        <h2 className="text-lg text-[#f2d08d]">藏剑道法</h2>
        <p className="text-sm text-[#c1b69d]">剑池 {cave.swordPoolCount} 座 · 温养穿戴中的法宝</p>
      </header>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="ink-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> 藏经阁 · 功法装配
            </h3>
            <span className="text-xs text-[#948e82] num-tabular">
              已装配 {state.equippedTechniques.length}/{techniqueLimit}
            </span>
          </div>

          <div className="space-y-2">
            {techniques.map((t) => {
              const unlocked = state.unlockedTechniques.includes(t.id);
              const realmLocked = state.realmIndex < (t.minRealmIndex ?? 4);
              const equipped = state.equippedTechniques.includes(t.id);
              return (
                <div
                  key={t.id}
                  className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                    equipped
                      ? 'border-[#4fd1c5] bg-[#4fd1c5]/10'
                      : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#eae3d2]">{t.name}</span>
                    {unlocked ? (
                      <button
                        onClick={() => state.toggleEquipTechnique(t.id)}
                        aria-pressed={equipped}
                        disabled={!equipped && state.equippedTechniques.length >= techniqueLimit}
                        className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                          equipped
                            ? 'bg-[#4fd1c5]/25 text-[#ccfbf1]'
                            : 'bg-white/10 text-[#c7c0b0] hover:bg-white/20'
                        }`}
                      >
                        {equipped ? '已运转（卸下）' : '运转此功'}
                      </button>
                    ) : (
                      <button
                        onClick={() => state.unlockTechnique(t.id)}
                        disabled={realmLocked || state.spiritStones < t.unlockCostStones || state.bestTowerWave < (t.unlockWave ?? 0)}
                        className="px-2.5 py-1 rounded bg-[#e5b95c]/20 border border-[#e5b95c]/50 text-[#f8de92] disabled:opacity-40 cursor-pointer"
                      >
                        {realmLocked ? '金丹解锁' : state.bestTowerWave < (t.unlockWave ?? 0) ? `需破第 ${t.unlockWave} 层` : `参悟 · ${t.unlockCostStones} 灵石`}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#a7a194]">{t.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ink-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> 本命法宝 · {state.equippedRelics.length}/{relicLimit}
            </h3>
            <span className="text-xs text-[#948e82]">剑池温养装备中的法宝</span>
          </div>

          <div className="space-y-2">
            {relics.map((r) => {
              const owned = state.ownedRelics.includes(r.id);
              const equipped = state.equippedRelics.includes(r.id);
              const exp = Math.floor(state.relicSpiritExp[r.id] ?? 0);
              const spiritLv = relicSpiritLevel(exp);
              const inscription = state.relicInscriptions[r.id];
              return (
                <div
                  key={r.id}
                  className={`p-3 rounded-lg border text-xs ${
                    !owned
                      ? 'border-white/5 bg-black/15 opacity-50'
                      : equipped
                        ? 'border-[#e5b95c] bg-[#e5b95c]/10'
                        : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#eae3d2]">
                      {r.name}{' '}
                      {owned && (
                        <span className="text-[10px] text-[#4fd1c5]">
                          器灵 Lv.{spiritLv}（灵性 {exp}）
                        </span>
                      )}
                    </span>
                    {owned ? (
                      <button
                        onClick={() => state.toggleEquipRelic(r.id)}
                        aria-pressed={equipped}
                        disabled={!equipped && state.equippedRelics.length >= relicLimit}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                      >
                        {equipped ? '卸下' : '穿戴'}
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#948e82]">{r.acquisition ?? (r.sweepMinWave ? `拓印 ${r.sweepMinWave} 层扫荡` : `第 ${r.dropWave} 层掉落`)}</span>
                    )}
                  </div>
                  {inscription && <p className="text-xs text-[#d7b8f0]">天劫 · {INSCRIPTION_MAP[inscription.id].name} · {REFINING_TIER_MAP[inscription.tierId].name}</p>}
                  {owned && spiritLv < MAX_RELIC_LEVEL && <div className="pt-2">
                    <div className="ink-meter" role="progressbar" aria-label={`${r.name}温养进度`} aria-valuemin={spiritLv ** 2 * 25} aria-valuemax={(spiritLv + 1) ** 2 * 25} aria-valuenow={exp}>
                      <div style={{ width: `${(exp - spiritLv ** 2 * 25) / ((2 * spiritLv + 1) * 25) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#c1b69d]">下一阶灵性 {exp} / {(spiritLv + 1) ** 2 * 25}</p>
                  </div>}
                  <p className="text-[11px] text-[#948e82] mt-1">{r.description}</p>
                </div>
              );
            })}
          </div>

          {/* 实时跨系统黑科技桥接监控 */}
          <div className="p-2.5 rounded bg-black/35 border border-[#c084fc]/30 text-[11px] text-[#d8b4fe] space-y-0.5 num-tabular">
            <div className="font-semibold">跨系统战力</div>
            <div>实战毒伤 ×{stats.poisonDamageMultiplier.toFixed(2)} · 丹毒转化 ×{stats.bridges.poisonMultiplierFromToxicity.toFixed(2)}</div>
            <div>星轨光束 {formatNumber(stats.caveLaserDps)} DPS · 洞府提供 {formatNumber(stats.bridges.laserDpsFromCaveQi)} 基础伤害/秒</div>
          </div>
        </section>
      </div>
    </section>
  );
}
