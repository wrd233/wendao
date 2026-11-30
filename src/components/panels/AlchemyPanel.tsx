import { useState } from 'react';
import { Clock, Flame, Leaf, ShieldAlert, Skull } from 'lucide-react';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { destinyBonuses } from '../../data/destinies';
import { CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP } from '../../data/pills';
import { alchemyPlan, canExperiment, canSuppress, furnaceDanger, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD } from '../../engine/alchemyEngine';
import { hasFurnaceClone } from '../../engine/cloneEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { effectiveToxicity } from '../../engine/mathCurves';
import { CODEX_MAP } from '../../data/codex';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activePracticeTrial, pillMultiplier } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { BronzeFurnace } from '../visuals/BronzeFurnace';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';

const FIRE_LABELS = { gentle: '文火', fierce: '武火', demonic: '魔火' };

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
  const destiny = destinyBonuses(state);
  const suppressedCount = 2 + (destiny?.bonusPills ?? 0);
  const danger = batch ? furnaceDanger(batch) : 0;
  const goldenWindow = danger >= SUPPRESSION_THRESHOLD;
  const pressureReady = canSuppress(batch, state.spirit);
  const windowFlash = useMilestoneFlash(goldenWindow);
  const preview = batch ?? alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave, destiny?.furnaceSpeed);

  return (
    <div className="max-w-5xl space-y-4">
      {/* 左侧：控火炼丹 & 丹药吞服（丹毒博弈） */}
      <section className="ink-panel rounded-xl p-5 space-y-4">
        <div className="panel-heading">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-[#e5534b]" /> 控火丹房
            </h2>
            <p className="ink-intent">投药炼丹，火旺时压炉。</p>
          </div>
          <div className="ink-tags">
            <span className="ink-tag ink-tag-violet"><Skull size={14} aria-hidden="true" /> 丹毒 {formatNumber(state.pillToxicity)}</span>
            <span className="ink-tag ink-tag-violet">毒伤 ×{stats.poisonDamageMultiplier.toFixed(2)}</span>
          </div>
        </div>

        <div className={`furnace-box furnace-stage ${goldenWindow ? 'furnace-danger' : ''} ${windowFlash}`} data-guide="furnace" data-guide-context tabIndex={-1}>
          <BronzeFurnace fire={preview.fireMode} burning={!!batch} windowOpen={goldenWindow} />
          <div className="furnace-controls">
            <strong className="furnace-status">{batch ? (batch.experiment ? '试药中' : PILL_MAP[batch.recipeId].name) : '候火 · 待投料'}</strong>
            <div className="ink-tags" aria-live="off">
              <span className="ink-tag"><Flame size={14} aria-hidden="true" /> {FIRE_LABELS[preview.fireMode]}</span>
              {batch && <span className="ink-tag num-tabular"><Clock size={14} aria-hidden="true" /> {Math.ceil(batch.durationSec - batch.elapsedSec)} 秒</span>}
              {goldenWindow && <span className="ink-tag ink-tag-red"><ShieldAlert size={14} aria-hidden="true" /> 黄金窗口</span>}
            </div>
            <div>
              <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
                <div style={{ width: `${danger}%` }} />
                <span style={{ left: `${SUPPRESSION_THRESHOLD}%` }} />
              </div>
              <p className="ink-caption furnace-gauge-label"><span>炉火波动</span><span>黄金窗口</span></p>
            </div>
            <div className="ink-tags">
              {experiment
                ? <button onClick={() => state.experimentPill(first, second)} disabled={!!batch || !canExperiment(state.herbs, first, second)} className="ink-primary">投两味灵草</button>
                : <button onClick={state.craftPillNow} data-guide="furnace-start" disabled={!!batch || !hasIngredients(recipe, state.herbs)} className="ink-primary">投药开炉</button>}
              <button onClick={state.suppressFurnaceWithSpirit} disabled={!pressureReady} data-guide="furnace-suppress"
                className={`ink-action ${pressureReady ? 'furnace-qte glow-gold-ready' : ''}`}>
                <ShieldAlert size={16} aria-hidden="true" /> 神识压炉
              </button>
              <span className="ink-caption">压炉耗 {suppressionCost(preview)} 神识{hasFurnaceClone(state) && ' · 分身代管'}</span>
            </div>
          </div>
        </div>
        <details className="folded-detail">
          <summary>火候与丹毒</summary>
          <p>炸炉概率 {Math.round(preview.failChance * 100)}%。压炉成丹时收 {suppressedCount} 枚，试药还需配伍正确。</p>
          {preview.corrupted && <p>本炉炸炉时会留下 2 枚淬煞废丹。</p>}
          <p>丹毒折算 {formatNumber(effectiveToxicity(state.pillToxicity))}。分身代管时会消耗本体神识压炉。</p>
        </details>

        {/* 火候策略 */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          {(
            [
              { id: 'gentle', label: '文火温养' },
              { id: 'fierce', label: '武火猛炼' },
              { id: 'demonic', label: '魔火淬毒' },
            ] as const satisfies readonly { id: FireMode; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => state.setFireMode(f.id)}
              aria-pressed={state.alchemy.fireMode === f.id}
              className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                state.alchemy.fireMode === f.id
                  ? 'border-[#e5534b] bg-[#e5534b]/15 text-[#fecaca]'
                  : 'border-white/10 bg-black/25 text-[var(--ink-muted)]'
              }`}
            >
              <div className="font-semibold">{f.label}</div>
              <div className="ink-caption opacity-80">{(FIRE_MODES[f.id].seconds / (destiny?.furnaceSpeed ?? 1)).toLocaleString('zh-CN', { maximumFractionDigits: 1 })} 秒</div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="ink-action" aria-pressed={!experiment} onClick={() => setExperiment(false)}>按丹方炼制</button>
          <button className="ink-action" data-guide="alchemy-experiment" aria-pressed={experiment} onClick={() => setExperiment(true)}>自由投药试炼</button>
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
            <p className="ink-intent">任选两株灵草试配。</p>
            <details className="folded-detail">
              <summary>残卷线索 · 已习得 {state.learnedRecipes.length} / {HIDDEN_PILLS.length}</summary>
              <p>成丹后永久收录。可以投两株同种灵草。</p>
              <ul className="mt-2 space-y-1">{HIDDEN_PILLS.map((pill) =>
                <li key={pill.id}>{state.learnedRecipes.includes(pill.id) ? `✓ ${pill.name}` : pill.hidden!.hint}</li>)}</ul>
            </details>
          </section>
        ) : (
          <div className="grid gap-2" data-guide="furnace-ingredients">
            <label className="grid gap-1 text-xs text-[#eae3d2]">本炉丹方
              <select className="ink-select" value={recipe.id} onChange={(event) => state.selectRecipe(event.target.value)}>
                {known.map((pill) => <option key={pill.id} value={pill.id}>{pill.name}</option>)}
              </select>
            </label>
            <div className="ink-tags">{Object.entries(recipe.ingredients).map(([id, need]) => (
              <span className="ink-tag" key={id}><Leaf size={14} aria-hidden="true" /> {HERB_MAP[id].name} {state.herbs[id] ?? 0}/{need}</span>
            ))}</div>
            <details className="folded-detail">
              <summary>药效与灵材出处</summary>
              <p>{recipe.description}</p>
              {Object.keys(recipe.ingredients).map((id) => <p key={id}>{HERB_MAP[id].name} · {CODEX_MAP[HERB_MAP[id].codexId].acquisition}</p>)}
            </details>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button onClick={state.toggleAutoCraft} aria-pressed={state.alchemy.autoCraft} className="ink-action">
            自动流水线 {state.alchemy.autoCraft ? '已开' : '已关'}
          </button>
        </div>
      {/* 丹药库存与吞服 */}
      </section>
      <details className="folded-detail">
        <summary>丹药玉瓶 · {Object.values(state.pills).reduce((sum, count) => sum + count, 0)} 枚</summary>
        <div className="space-y-2">
          {trial?.rules.forbidPills && <p className="ink-tag ink-tag-gold">绝丹证道 · 禁服丹药</p>}
          {medicineBonus > 1 && <p className="text-xs text-[#98dcca]">永久丹药药效 +{Math.round((medicineBonus - 1) * 100)}%</p>}
          <div className="grid sm:grid-cols-2 gap-2">
            {PILLS.filter((pill) => !pill.hidden || state.learnedRecipes.includes(pill.id)).map((p) => {
              const count = state.pills[p.id] ?? 0;
              return (
                <div key={p.id} className="p-2 rounded border border-white/10 bg-black/25 text-xs space-y-2">
                  <div className="flex justify-between font-medium">
                    <span className={p.isWaste ? 'text-[#deb7ff]' : 'text-[#eae3d2]'}>{p.name}</span>
                    <span className="num-tabular text-[#e5b95c]">×{count}</span>
                  </div>
                  <details className="folded-detail"><summary>药效</summary><p>{p.description}</p></details>
                  <div className="flex flex-wrap gap-1">
                    <button disabled={count <= 0 || trial?.rules.forbidPills} onClick={() => state.consumePill(p.id)} className="ink-pill-button">服用</button>
                    {count >= 5 && <button disabled={trial?.rules.forbidPills} onClick={() => state.consumePill(p.id, 5)} className="ink-pill-button">服用 ×5</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </details>
    </div>
  );
}
