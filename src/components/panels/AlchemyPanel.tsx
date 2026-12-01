import { useState } from 'react';
import { BookOpen, FlaskConical, Flame, Leaf, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { CODEX_MAP } from '../../data/codex';
import { destinyBonuses } from '../../data/destinies';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP } from '../../data/pills';
import { alchemyPlan, alchemyPrivileges, canExperiment, canSuppress, furnaceDanger, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD } from '../../engine/alchemyEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { hasFurnaceClone } from '../../engine/cloneEngine';
import { effectiveToxicity } from '../../engine/mathCurves';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activePracticeTrial, pillMultiplier } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode, PillConfig } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import { InkSheet } from '../modals/InkSheet';
import { BronzeFurnace } from '../visuals/BronzeFurnace';
import { herbGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const FIRE_LABELS: Record<FireMode, string> = { gentle: '文火', fierce: '武火', demonic: '魔火' };
const bottle = (pill: PillConfig): GlyphSpec => ({
  kind: 'bottle',
  tone: pill.isWaste || pill.baseToxicity >= 45 ? 'violet' : pill.effects.spiritGain ? 'frost' : 'gold',
});

export function AlchemyPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const trial = activePracticeTrial(state);
  const privileges = alchemyPrivileges(state);
  const medicineBonus = pillMultiplier(state);
  const [first, setFirst] = useState('green_spirit_grass');
  const [second, setSecond] = useState('green_spirit_grass');
  const known = CRAFTABLE_PILLS.filter((candidate) => isKnownRecipe(candidate, state.learnedRecipes));
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const batch = state.alchemy.batch;
  const warmup = state.alchemy.legacyWarmup?.recipeId === recipe.id ? state.alchemy.legacyWarmup : null;
  const destiny = destinyBonuses(state);
  const danger = batch ? furnaceDanger(batch) : 0;
  const suppressionThreshold = SUPPRESSION_THRESHOLD - stats.suppressionHeatRelief;
  const goldenWindow = danger >= suppressionThreshold;
  const pressureReady = canSuppress(batch, state.spirit, stats.suppressionHeatRelief);
  const windowFlash = useMilestoneFlash(goldenWindow);
  const preview = batch ?? alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave, stats.furnaceSpeed);
  const selectedRecipe = sheet?.startsWith('alchemy:recipe:') ? PILL_MAP[sheet.slice('alchemy:recipe:'.length)] : undefined;
  const selectedPill = sheet?.startsWith('alchemy:pill:') ? PILL_MAP[sheet.slice('alchemy:pill:'.length)] : undefined;
  const qty = selectedPill ? state.pills[selectedPill.id] ?? 0 : 0;
  const inventory = PILLS.filter((pill) => !pill.hidden || state.learnedRecipes.includes(pill.id));
  const count = inventory.reduce((total, pill) => total + (state.pills[pill.id] ?? 0), 0);

  return (
    <SceneFrame variant="alchemy" title="控火丹房" status={<>
      <span className="ink-tag num-tabular">神识 {formatNumber(state.spirit)}</span>
      <span className="ink-tag ink-tag-violet num-tabular"><Skull size={13} aria-hidden="true" />丹毒 {formatNumber(state.pillToxicity)}</span>
    </>}
      tools={<>
        <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}><BookOpen size={15} aria-hidden="true" />丹方</button>
        <button className="ink-action" onClick={() => openSheet('alchemy:experiment')}><Leaf size={15} aria-hidden="true" />试药</button>
        <button className="ink-action" onClick={() => openSheet('alchemy:pills')}><FlaskConical size={15} aria-hidden="true" />玉瓶 {count}</button>
        <button className="ink-action" onClick={() => openSheet('alchemy:settings')} aria-label="火候与丹毒"><Flame size={15} aria-hidden="true" />炉务</button>
      </>}>
        <div className={`furnace-altar ${goldenWindow ? 'furnace-danger' : ''} ${windowFlash}`} data-guide="furnace" tabIndex={-1}>
          <div className="furnace-glade">
            <BronzeFurnace fire={preview.fireMode} burning={!!batch} windowOpen={goldenWindow} />
          </div>
          <div className="furnace-altar-control">
            <div className="furnace-label">
              <strong>{batch?.experiment ? '试药中' : batch ? PILL_MAP[batch.recipeId].name : recipe.name}</strong>
              {batch && <span className="ink-tag">{goldenWindow ? '黄金窗口' : `${Math.ceil(batch.durationSec - batch.elapsedSec)} 秒`}</span>}
              {!batch && warmup && <span className="ink-tag">续炼 {Math.floor(warmup.progress)}%</span>}
            </div>
            <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
              <div style={{ width: `${danger}%` }} /><span style={{ left: `${suppressionThreshold}%` }} />
            </div>
            <div className="scene-tool-row heat-control" role="group" aria-label="火候">
              {(Object.keys(FIRE_LABELS) as FireMode[]).map((fire) => (
                <button key={fire} type="button" className="ink-action" aria-pressed={state.alchemy.fireMode === fire}
                  title={`${FIRE_MODES[fire].seconds / stats.furnaceSpeed} 秒`}
                  onClick={() => state.setFireMode(fire)}>{FIRE_LABELS[fire]}</button>
              ))}
            </div>
            <div className="scene-tool-row furnace-actions">
              <button className="ink-primary" disabled={!!batch} data-guide="furnace-start"
                onClick={() => hasIngredients(recipe, state.herbs, privileges.saveHerb) ? state.craftPillNow() : openSheet('alchemy:recipes')}>
                <Flame size={15} aria-hidden="true" />投药开炉
              </button>
              <button className={`ink-action ${pressureReady ? 'furnace-qte glow-gold-ready' : ''}`} data-guide="furnace-suppress"
                disabled={!pressureReady} onClick={state.suppressFurnaceWithSpirit}
                title={`消耗 ${suppressionCost(preview)} 神识`}><ShieldAlert size={15} aria-hidden="true" />神识压炉</button>
            </div>
          </div>
        </div>
      {sheet === 'alchemy:recipes' && <InkSheet id="alchemy:recipes" title="丹方簿">
        <div className="tile-grid">
          {known.map((pill) => (
            <ItemTile key={pill.id} glyph={bottle(pill)} name={pill.name}
              marked={pill.id === recipe.id ? 'active' : hasIngredients(pill, state.herbs, privileges.saveHerb) ? 'ready' : undefined}
              badge={hasIngredients(pill, state.herbs, privileges.saveHerb) ? '齐' : '缺'}
              data-guide={pill.id === recipe.id ? 'furnace-ingredients' : undefined}
              onClick={() => openSheet(`alchemy:recipe:${pill.id}`)} />
          ))}
        </div>
      </InkSheet>}
      {sheet && selectedRecipe && <InkSheet id={sheet} title={selectedRecipe.name} eyebrow="丹方">
        <SheetItem glyph={bottle(selectedRecipe)}><p><TermText text={selectedRecipe.description} /></p></SheetItem>
        <ul className="sheet-list" aria-label="丹方所需灵材">
          {Object.entries(selectedRecipe.ingredients).map(([id, needed]) => (
            <li key={id} className="recipe-material">
              <span><strong>{HERB_MAP[id].name}</strong><span className="ink-caption">{CODEX_MAP[HERB_MAP[id].codexId].acquisition}</span></span>
              <b>{state.herbs[id] ?? 0}/{needed}</b>
            </li>
          ))}
        </ul>
        <div className="sheet-actions">
          <button className="ink-primary" onClick={() => { state.selectRecipe(selectedRecipe.id); closeSheet(); }}>选此丹方</button>
          <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}>丹方簿</button>
        </div>
      </InkSheet>}
      {sheet === 'alchemy:experiment' && <InkSheet id="alchemy:experiment" title="两味试药">
        <div className="experiment-slots">
          {[{ label: '第一味灵草', value: first, set: setFirst }, { label: '第二味灵草', value: second, set: setSecond }].map((slot, index) => (
            <div key={slot.label} className="experiment-slot" data-guide={index === 0 ? 'alchemy-experiment' : undefined}>
              <span>{slot.label}</span>
              <ItemTile name={HERB_MAP[slot.value].name} glyph={herbGlyph(HERB_MAP[slot.value])} badge={state.herbs[slot.value] ?? 0}
                onClick={() => openSheet(index === 0 ? 'alchemy:herbs:0' : 'alchemy:herbs:1')} />
              <select className="ink-select" aria-label={slot.label} value={slot.value} onChange={(event) => slot.set(event.target.value)}>
                {HERBS.filter((herb) => (state.herbs[herb.id] ?? 0) > 0 || slot.value === herb.id).map((herb) => (
                  <option key={herb.id} value={herb.id}>{herb.name} · {state.herbs[herb.id] ?? 0}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={!!batch || !canExperiment(state.herbs, first, second, privileges.protectMainHerb)}
            onClick={() => { state.experimentPill(first, second); closeSheet(); }}>投两味灵草</button>
          <button className="ink-action" onClick={() => openSheet('alchemy:clues')}>残卷线索 {state.learnedRecipes.length}/{HIDDEN_PILLS.length}</button>
        </div>
      </InkSheet>}
      {(sheet === 'alchemy:herbs:0' || sheet === 'alchemy:herbs:1') && <InkSheet id={sheet} title={sheet.endsWith(':0') ? '选第一味' : '选第二味'}>
        <div className="tile-grid">
          {HERBS.filter((herb) => (state.herbs[herb.id] ?? 0) > 0).map((herb) => (
            <ItemTile key={herb.id} name={herb.name} glyph={herbGlyph(herb)} rank={herb.rarity} badge={state.herbs[herb.id]}
              onClick={() => {
                (sheet.endsWith(':0') ? setFirst : setSecond)(herb.id);
                openSheet('alchemy:experiment');
              }} />
          ))}
        </div>
        <button className="ink-action justify-self-start" onClick={() => openSheet('alchemy:experiment')}>回到试药</button>
      </InkSheet>}
      {sheet === 'alchemy:clues' && <InkSheet id="alchemy:clues" title="残卷线索">
        <p>可投两株同种灵草。成丹后，古方永久收录。</p>
        <ul className="sheet-list">{HIDDEN_PILLS.map((pill) => (
          <li key={pill.id}>{state.learnedRecipes.includes(pill.id) ? `✓ ${pill.name}` : pill.hidden!.hint}</li>
        ))}</ul>
        <button className="ink-action justify-self-start" onClick={() => openSheet('alchemy:experiment')}>回到试药</button>
      </InkSheet>}
      {sheet === 'alchemy:pills' && <InkSheet id="alchemy:pills" title="丹药玉瓶">
        <div className="tile-grid">
          {inventory.map((pill) => (
            <ItemTile key={pill.id} name={pill.name} glyph={bottle(pill)} badge={state.pills[pill.id] ?? 0}
              onClick={() => openSheet(`alchemy:pill:${pill.id}`)} />
          ))}
        </div>
      </InkSheet>}
      {sheet && selectedPill && <InkSheet id={sheet} title={selectedPill.name} eyebrow={`库存 ${qty} 枚`}>
        <SheetItem glyph={bottle(selectedPill)}><p><TermText text={selectedPill.description} /></p></SheetItem>
        {trial?.rules.forbidPills && <p className="ink-tag ink-tag-gold">绝丹证道 · 禁服丹药</p>}
        {medicineBonus > 1 && <p>永久丹药药效 +{Math.round((medicineBonus - 1) * 100)}%</p>}
        <div className="sheet-actions">
          <button className="ink-primary" disabled={qty <= 0 || trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id)}>服用</button>
          {qty >= 5 && <button className="ink-action" disabled={trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id, 5)}>服用 ×5</button>}
          <button className="ink-action" onClick={() => openSheet('alchemy:pills')}>玉瓶</button>
        </div>
      </InkSheet>}
      {sheet === 'alchemy:settings' && <InkSheet id="alchemy:settings" title="火候与丹毒">
        <dl className="sheet-metrics">
          <div><dt>炸炉</dt><dd>{Math.round(preview.failChance * 100)}%</dd></div>
          <div><dt>压炉</dt><dd>{suppressionCost(preview)} 神识</dd></div>
          <div><dt>毒伤</dt><dd>×{stats.poisonDamageMultiplier.toFixed(2)}</dd></div>
        </dl>
        <p>压炉成丹收 {2 + (destiny?.bonusPills ?? 0)} 枚 · 有效丹毒 {formatNumber(effectiveToxicity(state.pillToxicity, stats.lawRules?.toxinThreshold))}。</p>
        {preview.corrupted && <p>本炉炸炉会留下 2 枚淬煞废丹。</p>}
        {hasFurnaceClone(state) && <p>分身代管时消耗本体神识压炉。</p>}
        <div className="sheet-actions"><button className="ink-action" aria-pressed={state.alchemy.autoCraft} onClick={state.toggleAutoCraft}>
          <Sparkles size={15} aria-hidden="true" />自动流水线 {state.alchemy.autoCraft ? '已开' : '已关'}
        </button></div>
      </InkSheet>}
    </SceneFrame>
  );
}
