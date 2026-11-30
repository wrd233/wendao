import { BookOpen, Flame, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, FIRE_MODES, PILLS, PILL_MAP } from '../../data/pills';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import { alchemyPlan, canSuppress, furnaceDanger, hasIngredients, SUPPRESSION_THRESHOLD, TOXICITY_CAP } from '../../engine/alchemyEngine';
import { evaluateCaveGrid, hasElementBoost } from '../../engine/caveGrid';
import { CODEX_MAP } from '../../data/codex';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode } from '../../types/game';
import { formatNumber } from '../../utils/format';

export function AlchemyPanel() {
  const state = useGameStore();
  const cave = evaluateCaveGrid(state.caveGrid, hasElementBoost(state));
  const stats = computeDerivedStats(state, cave);
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const batch = state.alchemy.batch;
  const danger = batch ? furnaceDanger(batch) : 0;
  const goldenWindow = danger >= SUPPRESSION_THRESHOLD;
  const pressureReady = canSuppress(batch, state.spirit);
  const preview = batch ?? alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 左侧：控火炼丹 & 丹药吞服（丹毒博弈） */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-[#e5534b]" /> 控火丹房 & 丹毒博弈
            </h2>
            <p className="text-xs text-[#948e82]">
              投药后观察炉火。朱砂区压炉可收双丹；魔火与水克火会淬出高丹毒废丹。
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#948e82]">当前丹毒</div>
            <div className="text-base font-bold text-[#c084fc] num-tabular flex items-center gap-1 justify-end">
              <Skull className="w-4 h-4" /> {Math.floor(state.pillToxicity)} / {TOXICITY_CAP}
            </div>
          </div>
        </div>

        {/* 火候策略 */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          {(
            [
              { id: 'gentle', label: '文火温养', desc: '稳健高成丹' },
              { id: 'fierce', label: '武火猛炼', desc: '搏双倍极品' },
              { id: 'demonic', label: '魔火淬毒', desc: '狂产废丹叠毒' },
            ] as { id: FireMode; label: string; desc: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => state.setFireMode(f.id)}
              aria-pressed={state.alchemy.fireMode === f.id}
              className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                state.alchemy.fireMode === f.id
                  ? 'border-[#e5534b] bg-[#e5534b]/15 text-[#fecaca]'
                  : 'border-white/10 bg-black/25 text-[#948e82]'
              }`}
            >
              <div className="font-semibold">{f.label}</div>
              <div className="text-[10px] opacity-80">{f.desc} · {FIRE_MODES[f.id].seconds}s</div>
            </button>
          ))}
        </div>

        {/* 丹方列表 */}
        <div className="space-y-2">
          {CRAFTABLE_PILLS.map((p) => {
            const active = state.alchemy.selectedRecipeId === p.id;
            const ingText = Object.entries(p.ingredients)
              .map(([hid, need]) => `${HERB_MAP[hid]?.name ?? hid} ${state.herbs[hid] ?? 0}/${need}`)
              .join(' + ');
            return (
              <button
                key={p.id}
                onClick={() => state.selectRecipe(p.id)}
                aria-pressed={active}
                className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer ${
                  active
                    ? 'border-[#e5b95c] bg-[#e5b95c]/12'
                    : 'border-white/10 bg-black/25 hover:border-white/20'
                }`}
              >
                <div className="flex justify-between font-semibold text-[#eae3d2]">
                  <span>{p.name}</span>
                  <span className="text-[11px] text-[#4fd1c5]">{ingText}</span>
                </div>
                <div className="text-[11px] text-[#b2aa9a] mt-0.5">{p.description}</div>
                {active && <div className="mt-2 text-[11px] text-[#bfcabd] space-y-1">
                  {Object.keys(p.ingredients).map((id) => <p key={id}>{HERB_MAP[id].name} · {CODEX_MAP[HERB_MAP[id].codexId].acquisition}</p>)}
                </div>}
              </button>
            );
          })}
        </div>

        <div className={`furnace-box ${goldenWindow ? 'furnace-danger' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs num-tabular">
            <strong className="text-[#f0d391]">{batch ? `炼制 · ${PILL_MAP[batch.recipeId].name}` : '候火 · 待投料'}</strong>
            <span className="text-[#c4baaa]">炉火波动 {Math.round(danger)}% {batch && `· ${(batch.durationSec - batch.elapsedSec).toFixed(1)}s`}</span>
          </div>
          <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
            <div style={{ width: `${danger}%` }} />
            <span style={{ left: `${SUPPRESSION_THRESHOLD}%` }} />
          </div>
          <p className={`text-xs ${goldenWindow ? 'text-[#f9d193]' : 'text-[#bdb4a4]'}`}>
            {goldenWindow ? '黄金窗口 · 神识压炉必收双丹' : `炸炉概率 ${Math.round(preview.failChance * 100)}% · 压炉需 ${PILL_MAP[preview.recipeId].spiritCostToSuppress} 神识`}
            {preview.corrupted && ' · 炸炉产 2 枚淬煞废丹'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={state.craftPillNow} disabled={!!batch || !hasIngredients(recipe, state.herbs)} className="ink-primary">投药开炉</button>
            <button onClick={state.suppressFurnaceWithSpirit} disabled={!pressureReady} className={`ink-action ${pressureReady ? 'furnace-qte' : ''}`}>
              <ShieldAlert size={15} /> 神识压炉
            </button>
            <button onClick={state.toggleAutoCraft} aria-pressed={state.alchemy.autoCraft} className="ink-action">
              自动流水线 {state.alchemy.autoCraft ? '已开' : '已关'}
            </button>
          </div>
        </div>

        {/* 丹药库存与吞服 */}
        <div className="border-t border-white/10 pt-3 space-y-2">
          <div className="text-xs text-[#948e82]">丹药玉瓶（点击吞服）</div>
          <div className="grid grid-cols-2 gap-2">
            {PILLS.map((p) => {
              const count = state.pills[p.id] ?? 0;
              return (
                <div key={p.id} className="p-2 rounded border border-white/10 bg-black/25 text-xs space-y-2">
                  <div className="flex justify-between font-medium">
                    <span className={p.isWaste ? 'text-[#deb7ff]' : 'text-[#eae3d2]'}>{p.name}</span>
                    <span className="num-tabular text-[#e5b95c]">×{count}</span>
                  </div>
                  <p className="text-[10px] text-[#b5ad9d]">{p.description}</p>
                  <div className="flex flex-wrap gap-1">
                    <button disabled={count <= 0} onClick={() => state.consumePill(p.id)} className="ink-pill-button">服用</button>
                    {count >= 5 && <button onClick={() => state.consumePill(p.id, 5)} className="ink-pill-button">服用 ×5</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 右侧：流派功法组装 & 本命法宝温养 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-6 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> 流派功法组装（最多装配 3 部）
            </h3>
            <span className="text-xs text-[#948e82] num-tabular">
              已装配 {state.equippedTechniques.length}/3
            </span>
          </div>

          <div className="space-y-2">
            {TECHNIQUES.map((t) => {
              const unlocked = state.unlockedTechniques.includes(t.id);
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
                        disabled={state.spiritStones < t.unlockCostStones || state.bestTowerWave < (t.unlockWave ?? 0)}
                        className="px-2.5 py-1 rounded bg-[#e5b95c]/20 border border-[#e5b95c]/50 text-[#f8de92] disabled:opacity-40 cursor-pointer"
                      >
                        {state.bestTowerWave < (t.unlockWave ?? 0) ? `需破第 ${t.unlockWave} 层` : `参悟 · ${t.unlockCostStones} 灵石`}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#a7a194]">{t.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 本命法宝与温养灵性 */}
        <div className="border-t border-white/10 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> 本命法宝 & 温养器灵（最多装备 2 件）
            </h3>
            <span className="text-xs text-[#948e82]">剑池温养装备中的法宝</span>
          </div>

          <div className="space-y-2">
            {RELICS.map((r) => {
              const owned = state.ownedRelics.includes(r.id);
              const equipped = state.equippedRelics.includes(r.id);
              const exp = Math.floor(state.relicSpiritExp[r.id] ?? 0);
              const spiritLv = relicSpiritLevel(exp);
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
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                      >
                        {equipped ? '已祭出' : '祭出法宝'}
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#948e82]">{r.sweepMinWave ? `拓印 ${r.sweepMinWave} 层扫荡` : `第 ${r.dropWave} 层掉落`}</span>
                    )}
                  </div>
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
        </div>
      </section>
    </div>
  );
}
