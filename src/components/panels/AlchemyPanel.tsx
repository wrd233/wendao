import { useState } from 'react';
import { Flame, ShieldAlert, Skull } from 'lucide-react';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP } from '../../data/pills';
import { alchemyPlan, canExperiment, canSuppress, furnaceDanger, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD, TOXICITY_CAP } from '../../engine/alchemyEngine';
import { hasFurnaceClone } from '../../engine/cloneEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { CODEX_MAP } from '../../data/codex';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activePracticeTrial, pillMultiplier } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode } from '../../types/game';

export function AlchemyPanel() {
  const state = useGameStore();
  const trial = activePracticeTrial(state);
  const medicineBonus = pillMultiplier(state);
  const [experiment, setExperiment] = useState(false);
  const [first, setFirst] = useState('green_spirit_grass');
  const [second, setSecond] = useState('green_spirit_grass');
  const known = CRAFTABLE_PILLS.filter((candidate) => isKnownRecipe(candidate, state.learnedRecipes));
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const batch = state.alchemy.batch;
  const danger = batch ? furnaceDanger(batch) : 0;
  const goldenWindow = danger >= SUPPRESSION_THRESHOLD;
  const pressureReady = canSuppress(batch, state.spirit);
  const preview = batch ?? alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave);

  return (
    <div className="max-w-3xl space-y-4">
      {/* 左侧：控火炼丹 & 丹药吞服（丹毒博弈） */}
      <section className="ink-panel rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-[#e5534b]" /> 控火丹房
            </h2>
            <p className="text-xs text-[#948e82]">
              朱砂窗口内压炉可收双丹。魔火与相克丹台易淬出废丹。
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

        <div className="flex flex-wrap gap-2">
          <button className="ink-action" aria-pressed={!experiment} onClick={() => setExperiment(false)}>按丹方炼制</button>
          <button className="ink-action" aria-pressed={experiment} onClick={() => setExperiment(true)}>自由投药试炼</button>
        </div>

        {experiment ? (
          <section className="furnace-box" aria-label="自由投药试炼">
            <div className="grid gap-3 sm:grid-cols-2">
              {[{ label: '第一味灵草', value: first, set: setFirst }, { label: '第二味灵草', value: second, set: setSecond }].map((slot) => (
                <label key={slot.label} className="grid gap-1 text-xs text-[#eae3d2]">{slot.label}
                  <select className="ink-select" value={slot.value} onChange={(event) => slot.set(event.target.value)}>
                    {HERBS.filter((herb) => (state.herbs[herb.id] ?? 0) > 0 || slot.value === herb.id).map((herb) => (
                      <option key={herb.id} value={herb.id}>{herb.name} · 库存 {state.herbs[herb.id] ?? 0}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="text-xs text-[#bdb4a4]">每味扣一株，可投同种两株。成功出炉后，古丹方会永久收录。</p>
            <details className="text-xs text-[#d8bf87]">
              <summary className="cursor-pointer">残卷线索 · 已习得 {state.learnedRecipes.length} / {HIDDEN_PILLS.length}</summary>
              <ul className="mt-2 space-y-1">{HIDDEN_PILLS.map((pill) =>
                <li key={pill.id}>{state.learnedRecipes.includes(pill.id) ? `✓ ${pill.name}` : pill.hidden!.hint}</li>)}</ul>
            </details>
          </section>
        ) : (
        <div className="space-y-2">
          {known.map((p) => {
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

        )}

        <div className={`furnace-box ${goldenWindow ? 'furnace-danger' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs num-tabular">
            <strong className="text-[#f0d391]">{batch ? (batch.experiment ? '试药 · 丹相未明' : `炼制 · ${PILL_MAP[batch.recipeId].name}`) : '候火 · 待投料'}</strong>
            <span className="text-[#c4baaa]">炉火波动 {Math.round(danger)}% {batch && `· ${(batch.durationSec - batch.elapsedSec).toFixed(1)}s`}</span>
          </div>
          <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
            <div style={{ width: `${danger}%` }} />
            <span style={{ left: `${SUPPRESSION_THRESHOLD}%` }} />
          </div>
          <p className={`text-xs ${goldenWindow ? 'text-[#f9d193]' : 'text-[#bdb4a4]'}`}>
            {batch?.experiment ? `试药压炉消耗 ${suppressionCost(batch)} 神识 · 对应配伍可收双丹`
              : goldenWindow ? '黄金窗口 · 神识压炉必收双丹' : `炸炉概率 ${Math.round(preview.failChance * 100)}% · 压炉需 ${suppressionCost(preview)} 神识`}
            {preview.corrupted && ' · 炸炉产 2 枚淬煞废丹'}
          </p>
          {hasFurnaceClone(state) && <p className="text-xs text-[#acddca]">分身坐镇丹房 · 黄金窗口会自动耗用神识压炉。</p>}
          <div className="flex flex-wrap gap-2">
            {experiment
              ? <button onClick={() => state.experimentPill(first, second)} disabled={!!batch || !canExperiment(state.herbs, first, second)} className="ink-primary">投两味灵草</button>
              : <button onClick={state.craftPillNow} disabled={!!batch || !hasIngredients(recipe, state.herbs)} className="ink-primary">投药开炉</button>}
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
          {trial?.rules.forbidPills && <p className="text-sm text-[#eacb98]">本世绝丹证道，炼出的丹药可留存于玉瓶。</p>}
          {medicineBonus > 1 && <p className="text-xs text-[#98dcca]">永久丹药药效 +{Math.round((medicineBonus - 1) * 100)}%</p>}
          <div className="text-xs text-[#948e82]">丹药玉瓶（点击吞服）</div>
          <div className="grid grid-cols-2 gap-2">
            {PILLS.filter((pill) => !pill.hidden || state.learnedRecipes.includes(pill.id)).map((p) => {
              const count = state.pills[p.id] ?? 0;
              return (
                <div key={p.id} className="p-2 rounded border border-white/10 bg-black/25 text-xs space-y-2">
                  <div className="flex justify-between font-medium">
                    <span className={p.isWaste ? 'text-[#deb7ff]' : 'text-[#eae3d2]'}>{p.name}</span>
                    <span className="num-tabular text-[#e5b95c]">×{count}</span>
                  </div>
                  <p className="text-[10px] text-[#b5ad9d]">{p.description}</p>
                  <div className="flex flex-wrap gap-1">
                    <button disabled={count <= 0 || trial?.rules.forbidPills} onClick={() => state.consumePill(p.id)} className="ink-pill-button">服用</button>
                    {count >= 5 && <button disabled={trial?.rules.forbidPills} onClick={() => state.consumePill(p.id, 5)} className="ink-pill-button">服用 ×5</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

    </div>
  );
}
