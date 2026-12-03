import { DaoGate } from '../layout/SingularityEntry';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, alchemyTrialUnlocked } from '../../engine/progressionUnlocks';
import { useState } from 'react';
import { BookOpen, FlaskConical, Flame, Leaf, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { SPIRIT_FIRES, type SpiritFireId } from '../../data/alchemyDepth';
import { CODEX_MAP } from '../../data/codex';
import { destinyBonuses } from '../../data/destinies';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP } from '../../data/pills';
import { alchemyMaterials, alchemyPlan, alchemyPrivileges, canAutoWarm, canExperiment, canSuppress, furnaceDanger, inFurnaceWindow, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD } from '../../engine/alchemyEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { hasFurnaceClone } from '../../engine/cloneEngine';
import { effectiveToxicity } from '../../engine/mathCurves';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activePracticeTrial, pillMultiplier } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import type { FireMode, PillConfig } from '../../types/game';
import { formatNumber } from '../../utils/format';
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
  const destiny = destinyBonuses(state);
  const danger = batch ? furnaceDanger(batch) : 0;
  const suppressionThreshold = SUPPRESSION_THRESHOLD - stats.suppressionHeatRelief;
  const goldenWindow = !!batch && inFurnaceWindow(batch);
  const pressureReady = canSuppress(batch, state.spirit, stats.suppressionHeatRelief);
  const windowFlash = useMilestoneFlash(goldenWindow);
  const preview = batch ?? alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave, stats.furnaceSpeed);
  const selectedRecipe = sheet?.startsWith('alchemy:recipe:') ? PILL_MAP[sheet.slice('alchemy:recipe:'.length)] : undefined;
  const selectedPill = sheet?.startsWith('alchemy:pill:') ? PILL_MAP[sheet.slice('alchemy:pill:'.length)] : undefined;
  const qty = selectedPill ? state.pills[selectedPill.id] ?? 0 : 0;
  const fireUnlocked = alchemyFireUnlocked(state);
  const fire = fireUnlocked ? state.spiritFire ?? undefined : undefined;
  const autoWarmAvailable = canAutoWarm(state.alchemy, fire);
  const fireConfig = fire ? SPIRIT_FIRES[fire] : null;
  const furnaceFire = batch?.spiritFire ? SPIRIT_FIRES[batch.spiritFire] : batch ? null : fireConfig;
  const inventory = PILLS.filter((pill) => (!pill.basePillId && (!pill.hidden || state.learnedRecipes.includes(pill.id))) || state.pills[pill.id]);
  const slotIndex = sheet === 'alchemy:battle:0' ? 0 : sheet === 'alchemy:battle:1' ? 1 : null;
  const fireId = sheet?.startsWith('alchemy:fire:') ? sheet.slice('alchemy:fire:'.length) as SpiritFireId : null;
  const inspectedFire = fireId ? SPIRIT_FIRES[fireId] : null;
  const count = inventory.reduce((total, pill) => total + (state.pills[pill.id] ?? 0), 0);
  const experiments = alchemyExperimentsUnlocked(state);
  const carriedRecipe = state.daoClues.find(({ dao, recipeId, verified }) => dao === 'alchemy_sage' && recipeId && !verified)?.recipeId;
  const clueRecipes = experiments ? HIDDEN_PILLS : HIDDEN_PILLS.filter(({ id }) => id === carriedRecipe);

  return (
    <SceneFrame variant="alchemy" title="控火丹房" status={<>
      <span className="ink-tag num-tabular">神识 {formatNumber(state.spirit)}</span>
      <span className="ink-tag ink-tag-violet num-tabular"><Skull size={13} aria-hidden="true" />丹毒 {formatNumber(state.pillToxicity)}</span>
    </>}
      tools={<>
        <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}><BookOpen size={15} aria-hidden="true" />丹方</button>
        {experiments && <button className="ink-action" onClick={() => openSheet('alchemy:experiment')}><Leaf size={15} aria-hidden="true" />试药</button>}
        <button className="ink-action" onClick={() => openSheet('alchemy:pills')}><FlaskConical size={15} aria-hidden="true" />玉瓶 {count}</button>
        <button className="ink-action" onClick={() => openSheet('alchemy:settings')} aria-label="火候与丹毒"><Flame size={15} aria-hidden="true" />炉务</button>
      </>}>
        <div className={`furnace-altar ${goldenWindow ? 'furnace-danger' : ''} ${windowFlash}`} data-guide="furnace" tabIndex={-1}>
          <div className="furnace-glade">
            <BronzeFurnace fire={preview.fireMode} burning={!!batch} windowOpen={goldenWindow} flame={furnaceFire?.hue} />
            {fireUnlocked && <div className="furnace-v5-slots" aria-label="炉旁战备">
              <ItemTile name={fireConfig?.name ?? '异火槽'} short={fireConfig?.short ?? '异火'} glyph={{ kind: 'hearth', tone: fire ? 'violet' : 'gold' }}
                badge={fire ? '在炉' : '空'} onClick={() => openSheet('alchemy:fires')} />
              {state.battlePillSlots.map((id, index) => (
                <ItemTile key={index} name={id ? PILL_MAP[id].name : `战备丹位 ${index + 1}`} short={id ? PILL_MAP[id].name.replace(/^.*·/, '').slice(0, 2) : `丹位 ${index + 1}`}
                  glyph={{ kind: 'bottle', tone: id ? 'jade' : 'gold' }} badge={id ? state.pills[id] ?? 0 : '空'}
                  onClick={() => openSheet(`alchemy:battle:${index}`)} />
              ))}
            </div>}
          </div>
          <div className="furnace-altar-control">
            <div className="furnace-label">
              <strong>{batch?.experiment ? '试药中' : batch ? PILL_MAP[batch.recipeId].name : recipe.name}</strong>
              {batch && <span className="ink-tag">{goldenWindow ? '黄金窗口' : `${Math.ceil(batch.durationSec - batch.elapsedSec)} 秒`}</span>}
            </div>
            <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
              <div style={{ width: `${danger}%` }} /><span style={{ left: `${suppressionThreshold}%` }} />
            </div>
            <div className="scene-tool-row furnace-actions">
              <button type="button" className="ink-action" aria-pressed={state.alchemy.autoCraft}
                onClick={state.toggleAutoCraft}>
                <Sparkles size={15} aria-hidden="true" />文火温炉 {state.alchemy.autoCraft ? autoWarmAvailable ? '自动' : '暂停' : '关闭'}
              </button>
              <button className="ink-primary" disabled={!!batch} data-guide="furnace-start"
                onClick={() => hasIngredients(recipe, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials) ? state.craftPillNow() : openSheet('alchemy:recipes')}>
                <Flame size={15} aria-hidden="true" />投药开炉
              </button>
              <button className={`ink-action ${pressureReady ? 'furnace-qte glow-gold-ready' : ''}`} data-guide="furnace-suppress"
                disabled={!pressureReady} onClick={state.suppressFurnaceWithSpirit}
                title={`消耗 ${suppressionCost(preview)} 神识`}><ShieldAlert size={15} aria-hidden="true" />{batch?.mutationTrial ? '亲手镇焰' : '神识压炉'}</button>
            </div>
            {batch?.mutationTrial && <p className="progression-whisper is-centered">
              异变丹劫 · {goldenWindow ? '镇焰就在此刻' : '静候鎏金火候'}
            </p>}

          </div>
        </div>
      {sheet === 'alchemy:recipes' && <InkSheet id="alchemy:recipes" title="丹方簿">
        {carriedRecipe && <button className="ink-action" onClick={() => openSheet('alchemy:clues')}>承证残方暗语</button>}
        <div className="tile-grid">
          {known.map((pill) => (
            <ItemTile key={pill.id} glyph={bottle(pill)} name={pill.name}
              marked={pill.id === recipe.id ? 'active' : hasIngredients(pill, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials) ? 'ready' : undefined}
              badge={hasIngredients(pill, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials) ? '齐' : '缺'}
              data-guide={pill.id === recipe.id ? 'furnace-ingredients' : undefined}
              onClick={() => openSheet(`alchemy:recipe:${pill.id}`)} />
          ))}
        </div>
      </InkSheet>}
      {sheet && selectedRecipe && <InkSheet id={sheet} title={selectedRecipe.name} eyebrow="丹方">
        <SheetItem glyph={bottle(selectedRecipe)}><p>{selectedRecipe.description}</p></SheetItem>
        <ul className="sheet-list" aria-label="丹方所需灵材">
          {alchemyMaterials(selectedRecipe, privileges.saveHerb, fire, privileges.deepMaterials).map(([id, needed]) => (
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
      {sheet === 'alchemy:experiment' && experiments && <InkSheet id="alchemy:experiment" title="两味试药">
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
          {batch?.autoWarm && state.alchemy.autoCraft && <button className="ink-action" onClick={state.toggleAutoCraft}>停止续炉</button>}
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
        {experiments && <p>可投两株同种灵草。成丹后，古方永久收录。</p>}
        <ul className="sheet-list">{clueRecipes.map((pill) => (
          <li key={pill.id}>{state.learnedRecipes.includes(pill.id) ? `✓ ${pill.name}` : pill.hidden!.hint}
            {pill.id === carriedRecipe && <small className="ink-tag ink-tag-jade">承证暗语</small>}
          </li>
        ))}</ul>
        {experiments ? <button className="ink-action justify-self-start" onClick={() => openSheet('alchemy:experiment')}>回到试药</button>
          : <DaoGate id="alchemy_sage" tier={1} />}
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
        <SheetItem glyph={bottle(selectedPill)}><p>{selectedPill.description}</p></SheetItem>
        {trial?.rules.forbidPills && <p className="ink-tag ink-tag-gold">绝丹证道 · 禁服丹药</p>}
        {medicineBonus > 1 && <p>永久丹药药效 +{Math.round((medicineBonus - 1) * 100)}%</p>}
        <div className="sheet-actions">
          {selectedPill.battleOnly ?
            fireUnlocked && <button className="ink-primary" onClick={() => openSheet('alchemy:battle:0')}>装入战备</button> :
            <button className="ink-primary" disabled={qty <= 0 || trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id)}>服用</button>}
          {!selectedPill.battleOnly && qty >= 5 && <button className="ink-action" disabled={trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id, 5)}>服用 ×5</button>}
          <button className="ink-action" onClick={() => openSheet('alchemy:pills')}>玉瓶</button>
        </div>
      </InkSheet>}
      {sheet === 'alchemy:fires' && fireUnlocked && <InkSheet id="alchemy:fires" title="异火匣">
        <div className="tile-grid">
          {(Object.keys(SPIRIT_FIRES) as SpiritFireId[]).map((id) => {
            const item = SPIRIT_FIRES[id];
            const owned = state.spiritFires.includes(id);
            return <ItemTile key={id} name={item.name} short={item.short} glyph={{ kind: 'hearth', tone: owned ? 'violet' : 'gold' }}
              className={owned ? undefined : 'v5-veiled-item'} badge={id === fire ? '在炉' : owned ? '已得' : '未见'} onClick={() => openSheet(`alchemy:fire:${id}`)} />;
          })}
        </div>
        {fire && <button className="ink-action" onClick={() => { state.setSpiritFire(null); closeSheet(); }}>收起炉火</button>}
      </InkSheet>}
      {sheet && fireUnlocked && fireId && inspectedFire && <InkSheet id={sheet} title={inspectedFire.name} eyebrow={inspectedFire.hint}>
        <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}><p>{inspectedFire.effect}</p></SheetItem>
        {state.spiritFires.includes(fireId) && <button className="ink-primary" onClick={() => { state.setSpiritFire(fireId); closeSheet(); }}>引火入炉</button>}
        {batch && <p>此炉已定火候，下炉起用。</p>}
      </InkSheet>}
      {sheet && fireUnlocked && slotIndex !== null && <InkSheet id={sheet} title={`战备丹位 ${slotIndex + 1}`}>
        <p>登塔或上擂台时，各丹位耗用一枚。相同药效取较强者。</p>
        <div className="tile-grid">
          {inventory.filter((pill) => pill.battleOnly && state.pills[pill.id]).map((pill) => (
            <ItemTile key={pill.id} name={pill.name} glyph={bottle(pill)} badge={state.pills[pill.id]}
              title={pill.description} marked={state.battlePillSlots[slotIndex] === pill.id ? 'active' : undefined}
              onClick={() => { state.setBattlePill(slotIndex, pill.id); closeSheet(); }} />
          ))}
        </div>
        {!inventory.some((pill) => pill.battleOnly && state.pills[pill.id]) && <p>丹匣空着。可先去丹方簿投药开炉。</p>}
        {state.battlePillSlots[slotIndex] && <button className="ink-action" onClick={() => { state.setBattlePill(slotIndex, null); closeSheet(); }}>卸下此丹</button>}
      </InkSheet>}
      {sheet === 'alchemy:settings' && <InkSheet id="alchemy:settings" title="火候与丹毒">
        <div className="scene-tool-row heat-control" role="group" aria-label="火候">
          {(Object.keys(FIRE_LABELS) as FireMode[]).map((fire) => (
            <button key={fire} type="button" className="ink-action" aria-pressed={state.alchemy.fireMode === fire}
              data-guide={fire === 'fierce' ? 'furnace-fierce' : undefined}
              title={`${FIRE_MODES[fire].seconds / stats.furnaceSpeed} 秒`}
              onClick={() => state.setFireMode(fire)}>{FIRE_LABELS[fire]}</button>
          ))}
        </div>
        <dl className="sheet-metrics">
          <div><dt>炸炉</dt><dd>{Math.round(preview.failChance * 100)}%</dd></div>
          <div><dt>压炉</dt><dd>{suppressionCost(preview)} 神识</dd></div>
          <div><dt>毒伤</dt><dd>×{stats.poisonDamageMultiplier.toFixed(2)}</dd></div>
        </dl>
        <p>压炉成丹收 {2 + (destiny?.bonusPills ?? 0)} 枚 · 有效丹毒 {formatNumber(effectiveToxicity(state.pillToxicity, stats.lawRules?.toxinThreshold))}。</p>
        {preview.corrupted && <p>本炉炸炉会留下 2 枚淬煞废丹。</p>}
        {hasFurnaceClone(state) && <p>分身代管时消耗本体神识压炉。</p>}
        {!experiments ? <DaoGate id="alchemy_sage" tier={1} />
          : !fireUnlocked ? <DaoGate id="alchemy_sage" tier={2} />
          : state.realmIndex >= 5 && !alchemyTrialUnlocked(state) ? <DaoGate id="alchemy_sage" tier={3} /> : null}
      </InkSheet>}
    </SceneFrame>
  );
}
