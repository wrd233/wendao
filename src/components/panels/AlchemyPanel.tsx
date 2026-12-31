import { useWallet } from '../shell/wallet';
import { SceneResources } from '../shell/ResourceBook';
import { RarityFrame } from '../visuals/RarityFrame';
import {witness} from '../layout/lessonBridge';
import './alchemyCraft.css';
import { basePillSurplus, combinePills, refinePills } from '../../engine/sinkEngine';
import { inkSynth } from '../../audio/inkSynth';
import { DaoGate } from '../layout/SingularityEntry';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, alchemyTrialUnlocked } from '../../engine/progressionUnlocks';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, FlaskConical, Flame, Leaf } from 'lucide-react';
import { SPIRIT_FIRES, type SpiritFireId } from '../../data/alchemyDepth';
import { CODEX_MAP } from '../../data/codex';
import { destinyBonuses } from '../../data/destinies';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { BATTLE_PILL_CONDENSATION, CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP, RECIPE_NOTES } from '../../data/pills';
import { carriesUnusedProof } from '../../engine/daoInheritanceEngine';
import { canInscribe, furnaceReserveStop, herbBill, HERB_RESERVES, setEntrusted } from '../../engine/alchemyEngine';
import { mutationTrialBatch, stabilizeFirstFire, takeOverWarmBatch, warmSeconds, alchemyMaterials, alchemyPlan, alchemyPrivileges, canAutoWarm, canExperiment, canSuppress, evaluatePillConsume, furnaceDanger, inFurnaceWindow, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD } from '../../engine/alchemyEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { hasFurnaceClone } from '../../engine/cloneEngine';
import { effectiveToxicity } from '../../engine/mathCurves';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { getEffectiveCapsWithDao } from '../../engine/realmCapEngine';
import { CapOverrideBadge } from '../playerLoop/CapOverrideBadge';
import { activePracticeTrial, pillMultiplier } from '../../engine/trialEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { FireMode, GameState, PillConfig, RecipeSignature } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { alchemyDisclosure } from '../../engine/craftDisclosure';
import { InkSheet } from '../modals/InkSheet';
import { BronzeFurnace } from '../visuals/BronzeFurnace';
import { CraftCueText } from './crafts/CraftCueText';
import { JadePopover, RedDotBadge } from '../gameUi';
import { herbGlyph, InkGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const FIRE_LABELS: Record<FireMode, string> = { gentle: '文火', fierce: '武火', demonic: '魔火' };
const bottle = (pill: PillConfig): GlyphSpec => ({
  kind: 'bottle',
  tone: pill.isWaste || pill.baseToxicity >= 45 ? 'violet' : pill.effects.spiritGain ? 'frost' : 'gold',
});

const NOTES = Object.keys(RECIPE_NOTES) as RecipeSignature['note'][];
type Kiln = GameState['alchemy'];

// Save just the changed preference; re-read active stock and batch at click time.
function rememberPlan(update: (kiln: Kiln) => Kiln) {
  const state = useGameStore.getState();
  if (!state.unlockedSystems.includes('alchemy')) return;
  const alchemy = update(state.alchemy);
  if (alchemy === state.alchemy) return;
  useGameStore.setState({ alchemy });
  useGameStore.getState().saveNow();
}

function bottleName(pill: PillConfig, kiln: Kiln) {
  const base = pill.basePillId;
  const mark = base && kiln.signatures?.[base];
  if (!mark || !pill.id.startsWith(`${base}_${mark.note}`)) return pill.name;
  return pill.name.replace(PILL_MAP[base].name, mark.name);
}

type PillEffect = ReturnType<typeof evaluatePillConsume>;

function PillEffects({ effect, fine, share }: { effect: PillEffect; fine?: PillEffect; share?: string }) {
  if (!effect) return null;
  const { totalQi, totalSpirit, toxicityDelta } = effect;
  return <span className="kiln-effects">
    {totalQi > 0 && <CraftCueText kind="benefit">灵气 <CraftCueText kind="number">+{formatNumber(totalQi)}</CraftCueText>
      {share && effect.scaledBonus > 0 ? `（${share}）` : ''}</CraftCueText>}
    {fine && fine.totalQi > 0 && <CraftCueText kind="benefit">手压上品 <CraftCueText kind="number">+{formatNumber(fine.totalQi)}</CraftCueText></CraftCueText>}
    {totalSpirit > 0 && <CraftCueText kind="benefit">神识 <CraftCueText kind="number">+{formatNumber(totalSpirit)}</CraftCueText></CraftCueText>}
    {toxicityDelta !== 0 && <CraftCueText kind={toxicityDelta > 0 ? 'risk' : 'benefit'}>
      丹毒 {toxicityDelta > 0 ? '+' : ''}{Math.round(toxicityDelta)}
    </CraftCueText>}
    {!totalQi && !totalSpirit && !toxicityDelta && '此刻药性已化尽'}
  </span>;
}

function FireReading({ plan }: { plan: ReturnType<typeof alchemyPlan> }) {
  return <span className="kiln-effects" role="status">
    {plan.mutationTrial ? '亲手镇焰' : '自然出炉'} <CraftCueText kind="number">{plan.durationSec.toFixed(1)} 秒</CraftCueText>
    {plan.mutationTrial ? <CraftCueText kind="risk">错过丹劫必败</CraftCueText> : <>
      <CraftCueText kind="benefit">基础双丹 {Math.round(FIRE_MODES[plan.fireMode].extraYield * 100)}%</CraftCueText>
      <CraftCueText kind="risk">失手 {+(plan.failChance * 100).toFixed(2)}%</CraftCueText>
    </>}
  </span>;
}

function fineEffect(state: GameState, pill: PillConfig) {
  const id = `${pill.id}_fine`;
  return evaluatePillConsume({ ...state, combinedFinePills: { ...state.combinedFinePills, [id]: 0 } }, id, 1, { ignoreInventory: true });
}

function FlamePicker({ mode, onChange, guide }: {
  mode: FireMode; onChange: (fire: FireMode) => void; guide?: boolean;
}) {
  return <div className="fire-choice" role="group" aria-label="火候">
    {(Object.keys(FIRE_LABELS) as FireMode[]).map(fire =>
      <button key={fire} type="button" data-mode={fire} aria-pressed={mode === fire}
        data-guide={guide && fire === 'fierce' ? 'furnace-fierce' : undefined} onClick={() => onChange(fire)}>
        <Flame size={17} aria-hidden="true" />{FIRE_LABELS[fire]}
      </button>)}
  </div>;
}

function HeatScale({ level, start, end, trial, cost, active }: {
  level: number; start: number; end: number; trial: boolean; cost: number; active: boolean;
}) {
  const title = trial ? '丹劫' : '炉温';
  const window = `${+start.toFixed(1)}–${+end.toFixed(1)}${trial ? '%' : ''}`;
  const reading = `${level.toFixed(1)}${trial ? '%' : ''}`;
  return <div className="kiln-fireline">
    {active ? <span>{title} <CraftCueText kind="number">{reading}</CraftCueText></span>
      : <CraftCueText kind="risk">压炉耗 {cost} 神识</CraftCueText>}
    <div className="heat-scale" role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={+level.toFixed(1)} aria-valuetext={`${title} ${reading}，金窗 ${window}`}>
      <i style={{ left: start + '%', width: (end - start) + '%' }} />
      <b style={{ left: level + '%' }} />
    </div>
    <CraftCueText kind="number">金窗 {window}</CraftCueText>
  </div>;
}

function FormulaSlip({ recipe, missing, inputs, handCost }: {
  recipe: PillConfig; missing: boolean; inputs: string; handCost: string;
}) {
  const { closeSheet, openSheet } = useSceneUi();
  const kiln = useGameStore(s => s.alchemy);
  const old = kiln.signatures?.[recipe.id];
  const [note, setNote] = useState<RecipeSignature['note']>(old?.note ?? 'warm');
  const [name, setName] = useState(old?.name ?? RECIPE_NOTES.warm.preset);
  const canPay = !missing || !!kiln.batch?.autoWarm;
  const signature = { note, name: name.trim() };
  const ready = canInscribe(kiln, signature) && canPay;
  const { batch } = kiln;
  const guidance = recipe.battleOnly ? '战备丹不可改方，换一方内服丹。'
    : !kiln.mastered?.[recipe.id] ? '先亲手炼成一炉，再为它题名。'
    : batch && (!batch.autoWarm || batch.recipeId !== recipe.id) ? '先候炉中丹成。'
    : !canPay ? '药还不齐，去看原料出处。'
    : !ready ? '方名请用一至六个汉字、字母或数字。' : '';
  function start() {
    const state = useGameStore.getState();
    if (!ready || state.alchemy.selectedRecipeId !== recipe.id) return;
    state.craftPillNow(signature);
    if (useGameStore.getState().alchemy.batch?.signature === signature) closeSheet();
  }
  return <InkSheet id="alchemy:inscribe" eyebrow={`底方 · ${recipe.name}`} title="独门题方">
    <div className="kiln-slip">
      <div className="kiln-blends" role="group" aria-label="调配火候">
        {NOTES.map(key => {
          const choice = RECIPE_NOTES[key];
          return <button key={key} type="button" data-note={key} aria-pressed={note === key}
            onClick={() => {
              setNote(key);
              if (name === RECIPE_NOTES[note].preset) setName(choice.preset);
            }}>
            <b>{choice.title} · {FIRE_LABELS[choice.fire]}</b><CraftCueText kind="benefit">{choice.effect}</CraftCueText>
          </button>;
        })}
      </div>
      <div className="kiln-calligraphy">
        <label>方名
          <input aria-label="独门方名" maxLength={6} value={name}
            placeholder="一至六字" onChange={event => setName(event.target.value)} />
        </label>
        <button className="ink-action" onClick={() => setName(RECIPE_NOTES[note].preset)}>取雅名</button>
      </div>
      {batch?.autoWarm && batch.recipeId === recipe.id ? <p>沿用炉中药，重新起火，不再扣草。</p>
        : handCost && canPay ? <CraftCueText kind="risk">手炼会动用留草 · {handCost}</CraftCueText> : <p>{inputs}</p>}
      <p>药成留名，收进丹方簿。{old ? '新方替换旧笺，已有丹药的效力不变。' : '此后交炉，便依此方。'}</p>
      {guidance && <p className="kiln-wait">{guidance}</p>}
      <div className="sheet-actions">
        <button className="ink-primary" data-kiln="sign" disabled={!ready} onClick={start}>
          {batch?.autoWarm ? '接火手炼' : '投药手炼'}
        </button>
        <button className="ink-action" onClick={() => openSheet(`alchemy:recipe:${recipe.id}`)}>原料出处</button>
      </div>
    </div>
  </InkSheet>;
}

export function AlchemyPanel() {
  const wallet = useWallet();
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const trial = activePracticeTrial(state);
  const privileges = alchemyPrivileges(state);
  const medicineBonus = pillMultiplier(state);
  const [first, setFirst] = useState('green_spirit_grass');
  const [second, setSecond] = useState('green_spirit_grass');
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotPulse, setSlotPulse] = useState<{ slot: 0 | 1; seq: number } | null>(null);
  const [suppressFx, setSuppressFx] = useState<{ seq: number; text: string; waste: boolean } | null>(null);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
  }, []);
  // Disclosure opens the requested view. The store's original rules still govern every paid action.
  const { experiments, advanced } = alchemyDisclosure(state, { guide: guide?.anchor, sheet });
  const canTry = alchemyExperimentsUnlocked(state);
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const fireUnlocked = alchemyFireUnlocked(state);
  const fire = fireUnlocked ? state.spiritFire ?? undefined : undefined;
  const batch = state.alchemy.batch;
  const destiny = destinyBonuses(state);
  const danger = batch ? furnaceDanger(batch) : 0;
  // Relief permits an earlier intervention, but does not grant the gold quality.
  const goldenWindow = !!batch && inFurnaceWindow(batch);
  const pressureReady = canSuppress(batch, state.spirit, stats.suppressionHeatRelief);
  const plan = alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave, stats.furnaceSpeed,
    fire);
  const nextPlan = stabilizeFirstFire(mutationTrialBatch(state, plan, Object.keys(recipe.ingredients)), carriesUnusedProof(state, 'alchemy_sage'));
  const preview = batch?.autoWarm ? takeOverWarmBatch(batch, stats.alchemyQualityBonus, cave, stats.furnaceSpeed)! : batch ?? nextPlan;
  const [reading, setReading] = useState(0);
  useEffect(() => {
    if (!reading) return;
    const timer = window.setTimeout(() => setReading(0), 2600);
    return () => window.clearTimeout(timer);
  }, [reading]);
  const [query, setQuery] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);
  useEffect(() => {
    if (guide?.anchor === 'furnace-ingredients') { setQuery(''); setReadyOnly(false); }
  }, [guide]);
  const heardGold = useRef(false);
  useEffect(() => {
    if (goldenWindow && !heardGold.current) inkSynth.play({ kind: 'golden' });
    heardGold.current = goldenWindow;
  }, [goldenWindow]);
  const manual = !!batch && !batch.autoWarm;
  const progress = batch ? batch.elapsedSec / batch.durationSec * 100 : 0;
  const trialWindow = preview.mutationTrial;
  const level = trialWindow ? progress : danger;
  const target = trialWindow ? trialWindow.opens * 100 : SUPPRESSION_THRESHOLD;
  const end = trialWindow ? trialWindow.closes * 100 : 100;
  const selectedRecipe = sheet?.startsWith('alchemy:recipe:') ? PILL_MAP[sheet.slice('alchemy:recipe:'.length)] : undefined;
  const selectedPill = sheet?.startsWith('alchemy:pill:') ? PILL_MAP[sheet.slice('alchemy:pill:'.length)] : undefined;
  const qty = selectedPill ? state.pills[selectedPill.id] ?? 0 : 0;
  const autoWarmAvailable = canAutoWarm(state.alchemy, fire);
  const fireConfig = fire ? SPIRIT_FIRES[fire] : null;
  const furnaceFire = batch?.spiritFire ? SPIRIT_FIRES[batch.spiritFire] : batch ? null : fireConfig;
  const inventory = PILLS.filter(pill => (state.pills[pill.id] ?? 0) > 0);
  const slotIndex = sheet === 'alchemy:battle:0' ? 0 : sheet === 'alchemy:battle:1' ? 1 : null;
  const fireId = sheet?.startsWith('alchemy:fire:') ? sheet.slice('alchemy:fire:'.length) as SpiritFireId : null;
  const inspectedFire = fireId ? SPIRIT_FIRES[fireId] : null;
  const count = inventory.reduce((total, pill) => total + (state.pills[pill.id] ?? 0), 0);
  const battleStock = inventory.filter(pill => pill.battleOnly && state.pills[pill.id]);
  const battleFusion = selectedPill && BATTLE_PILL_CONDENSATION[selectedPill.id];
  const carriedRecipe = state.daoClues.find(({ dao, recipeId, verified }) => dao === 'alchemy_sage' && recipeId && !verified)?.recipeId;
  const clues = state.daoClues.filter(c => c.dao === 'alchemy_sage' && c.source !== 'alchemy');
  const clueRecipes = canTry ? HIDDEN_PILLS : HIDDEN_PILLS.filter(({ id }) =>
    state.learnedRecipes.includes(id) || clues.some(c => !c.recipeId || c.recipeId === id));

  const mastery = state.alchemy.mastered?.[recipe.id];
  const mark = state.alchemy.signatures?.[recipe.id];
  const masteredPlan = mark ? RECIPE_NOTES[mark.note].fire : mastery;
  const entrusted = !!state.alchemy.entrusted;
  const reserve = state.alchemy.reserve ?? 0;
  const waiting = furnaceReserveStop(state.alchemy, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials);
  const autoMaterials = herbBill(recipe, state.herbs, privileges.saveHerb, undefined, privileges.deepMaterials);
  const blocker = autoMaterials.reduce<(typeof autoMaterials)[number] | undefined>((limiting, row) => {
    if (!row.cost || row.left >= reserve) return limiting;
    return !limiting || row.left < limiting.left ? row : limiting;
  }, undefined);
  const manualBill = fire ? herbBill(recipe, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials) : autoMaterials;
  const bill = entrusted ? autoMaterials : manualBill;
  const missingHerbs = bill.filter(row => row.owned < row.need);
  const handCost = manualBill.filter(row => row.cost && row.left < reserve)
    .map(({ id, owned, left }) => `${HERB_MAP[id].name} ${owned} → ${left} 株`).join('、');
  const activeMark = batch ? batch.signature : entrusted ? mark : undefined;
  const autoHint = waiting && blocker
    ? `${HERB_MAP[blocker.id].name}余 ${blocker.owned} · 留 ${reserve}，满 ${blocker.cost + reserve} 续炉`
    : missingHerbs.length ? `缺${missingHerbs.map(row => HERB_MAP[row.id].name + ' ×' + (row.need - row.owned)).join('、')} · 去灵田`
    : entrusted ? `托管中 · ${FIRE_LABELS[masteredPlan!]} · ${Math.ceil(warmSeconds(stats.furnaceSpeed))} 秒一炉`
    : state.alchemy.autoCraft && autoWarmAvailable ? '文火续炉中 · 炉务可停'
    : mastery ? '熟路已成 · 可放心交炉' : '亲手成丹，习得这方火候';

  const brew = state.logs.find(log => log.kind === 'alchemy');
  const recent = brew && Date.now() - brew.timestamp < 2200 && /^(镇焰失利|参透古丹方|分身压炉|丹炉开盖)/.test(brew.text)
    ? brew.text : null;
  const matches = sheet === 'alchemy:recipes' ? CRAFTABLE_PILLS.filter(pill => {
    if (!isKnownRecipe(pill, state.learnedRecipes)) return false;
    const terms = [pill.name, state.alchemy.signatures?.[pill.id]?.name, pill.description,
      ...Object.keys(pill.ingredients).map(id => HERB_MAP[id].name)];
    return terms.some(term => term?.includes(query.trim())) &&
      (!readyOnly || hasIngredients(pill, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials));
  }) : [];
  const inputs = manualBill.map(({ id, need, cost }) => HERB_MAP[id].name + (cost ? ' ×' + need : ' ×1（留用）')).join(' · ');

  function turnFire(mode: FireMode) {
    if (state.alchemy.fireMode !== mode) inkSynth.play({ kind: 'heat' });
    state.setFireMode(mode);
    if (!sheet && !batch) setReading(n => n + 1);
  }

  function changeFlame(id: SpiritFireId | null) {
    if (!state.setSpiritFire(id)) return;
    if ((fire ?? null) !== id) inkSynth.play({ kind: 'heat' });
    closeSheet();
  }

  function handleSuppress() {
    if (!pressureReady || !batch) return;
    const prevPills = { ...useGameStore.getState().pills };
    const wasMutation = !!batch.mutationTrial;
    witness('press',batch.recipeId,()=>inkSynth.asPill(state.suppressFurnaceWithSpirit));
    const after = useGameStore.getState();
    if (!after.alchemy.batch) {
      let gainedName = '';
      let waste = false;
      let gainedQty = 0;
      for (const [id, countAfter] of Object.entries(after.pills)) {
        const diff = (countAfter ?? 0) - (prevPills[id] ?? 0);
        if (diff > 0) {
          gainedName = bottleName(PILL_MAP[id], after.alchemy);
          waste = !!PILL_MAP[id].isWaste;
          gainedQty = diff;
          break;
        }
      }
      const text = gainedName
        ? `${waste ? '试药无成' : wasMutation ? '丹劫已过' : '已出炉'} · ${gainedName} ×${gainedQty}`
        : '已出炉';
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      setSuppressFx({ seq: Date.now(), text, waste });
      suppressTimerRef.current = window.setTimeout(() => {
        setSuppressFx(null);
        suppressTimerRef.current = null;
      }, 1700);
    }
  }

  const current = batch ? PILL_MAP[batch.recipeId] : recipe;
  const pill = activeMark ? PILL_MAP[`${current.id}_${activeMark.note}`] : current;
  const effect = batch ? null : evaluatePillConsume(state, pill.id, 1, { ignoreInventory: true });
  const cost = suppressionCost(preview);
  const short = manualBill.some(row => row.owned < row.need);
  const start = batch ? '转手炼' : short ? '查看缺药' : activeMark ? '手炼独门方' : '投药开炉';
  const press = trialWindow ? '亲手镇焰' : '神识压炉';
  const label = manual ? goldenWindow ? pressureReady ? press : '神识不足' : pressureReady ? '早压' : '候火'
    : batch ? '接火' : short ? '缺药' : activeMark ? '手炼' : start;
  const status = goldenWindow ? pressureReady ? '金窗已开 · 点炉心' : '神识不足'
    : trialWindow ? level > end ? '错过丹劫' : '异变丹劫 · 候金窗'
    : pressureReady ? '可早压 · 候金窗得上品' : '候金窗 · 点炉心压炉';
  const showBeacon = !sheet && !guide && (manual ? goldenWindow && pressureReady : !batch && !short);

  function tendKiln() {
    if (reading) setReading(0);
    if (manual) return handleSuppress();
    if (!batch && short) return openSheet(`alchemy:recipe:${recipe.id}`);
    if (!batch && activeMark) return openSheet('alchemy:inscribe');
    witness('alchemy',recipe.id,state.craftPillNow);
  }

  return (
    <SceneFrame variant="alchemy" title="控火丹房" status={
      <span className="kiln-status num-tabular">
        <span>神识 <CraftCueText kind="number">{formatNumber(state.spirit)}</CraftCueText></span>
        <span title="相对筑基直用灵草，入炉压上品丹的等效转化倍率">药效 <CraftCueText kind="benefit">×{(3 * (1 + stats.alchemyQualityBonus)).toFixed(1)}</CraftCueText></span>
        {state.pillToxicity > 0 ? <CraftCueText kind="risk">丹毒 {formatNumber(state.pillToxicity)}</CraftCueText> : <span>丹毒 0</span>}
      </span>
    } tools={<>
      <button className="kiln-stamp" data-kiln="recipes" onClick={() => openSheet('alchemy:recipes')}><BookOpen aria-hidden="true" />丹方</button>
      {experiments && <button className="kiln-stamp" data-kiln="experiment" onClick={() => openSheet('alchemy:experiment')}><Leaf aria-hidden="true" />试药</button>}
      <button className="kiln-stamp" style={{ position: 'relative' }} data-kiln="pills" onClick={() => openSheet('alchemy:pills')}><FlaskConical aria-hidden="true" />吃丹{count > 0 && <small>{formatNumber(count)}</small>}<RedDotBadge show={count > 0} compact /></button>
      <button className="kiln-stamp" data-kiln="settings" onClick={() => openSheet('alchemy:settings')}><Flame aria-hidden="true" />设置</button>
    </>}>
      <div className="kiln" data-fire={preview.fireMode} data-window={goldenWindow} data-beacon={showBeacon} data-tier={state.daoTiers.alchemy_sage} data-guide="furnace" tabIndex={-1}>
        <div className="kiln-head">
          <button className="kiln-formula" title="换方" onClick={() => openSheet('alchemy:recipes')}>
            {batch?.experiment ? '两味试药' : activeMark?.name ?? current.name}
          </button>
          {batch ? <span>{batch.entrusted ? '托管 · ' : batch.autoWarm ? '温炉 · ' : ''}{FIRE_LABELS[batch.fireMode]} · 余 <CraftCueText kind="number">{(batch.durationSec - batch.elapsedSec).toFixed(1)} 秒</CraftCueText></span>
            : reading ? <FireReading plan={nextPlan} /> : pill.battleOnly ? <CraftCueText kind="benefit">{pill.description}</CraftCueText> : <PillEffects effect={effect} />}
          {state.grandTowerScale === 600 && (() => {
            const caps = getEffectiveCapsWithDao(state);
            return <CapOverrideBadge line={caps.lines.alchemy} realmName={caps.realm.realmName} compact theme="ink" />;
          })()}
        </div>
        <div className="kiln-space">
          <div className="kiln-art">
            <BronzeFurnace fire={preview.fireMode} burning={!!batch} windowOpen={goldenWindow}
              flame={furnaceFire?.hue} danger={danger} progress={progress} />
            <button className="hearth" data-tutorial={manual ? 'press-kiln' : 'light-kiln'} data-kiln-step={manual ? goldenWindow ? pressureReady ? 'press':'low' : pressureReady?'early':'wait' : batch?'warm':short?'short':'start'} data-guide={manual ? 'furnace-suppress' : 'furnace-start'}
              aria-label={manual ? `${press} · ${cost} 神识` : start}
              aria-disabled={!!manual && !pressureReady} onClick={tendKiln}>
              {label.length === 4 ? <>{label.slice(0, 2)}<br />{label.slice(2)}</> : label}
            </button>
            {suppressFx && <strong key={suppressFx.seq} className="elixir" role="status">
              <CraftCueText kind={suppressFx.waste ? 'risk' : 'benefit'}>{suppressFx.text}</CraftCueText>
            </strong>}
            {recent && !suppressFx && !manual && <output className="elixir">{recent}</output>}
          </div>
          {advanced && <div className="votive-slots" role="group" aria-label="炉旁战备">
            <button data-kiln="fires" data-lit={!!fire} onClick={() => openSheet('alchemy:fires')} aria-label={`异火匣 · ${fireConfig?.name ?? '空'}`}>
              <InkGlyph kind="hearth" tone={fire ? 'violet' : 'gold'} />
              {batch && batch.spiritFire !== fire ? '下炉 · ' : ''}{fireConfig?.short ?? '异火'}
            </button>
            {state.battlePillSlots.map((id, index) => (
              <button key={index} data-kiln={`battle-${index}`} data-lit={!!id} onClick={() => openSheet(`alchemy:battle:${index}`)}
                aria-label={`战备丹位 ${index + 1} · ${id ? PILL_MAP[id].name : '空'}`}>
                <InkGlyph kind="bottle" tone={id ? 'jade' : 'gold'} />
                {id ? `${PILL_MAP[id].name.replace(/^.*·/, '').slice(0, 2)} ×${formatNumber(state.pills[id] ?? 0)}` : `丹位 ${index + 1}`}
              </button>
            ))}
          </div>}
        </div>
        <div className="kiln-foot">
          {manual ? <strong role="status" className="kiln-prompt">
            <CraftCueText kind={goldenWindow && pressureReady ? 'number' : cost > state.spirit ? 'risk' : 'benefit'}>{status}</CraftCueText>
            <CraftCueText kind="risk">耗 {cost} 神识</CraftCueText>
          </strong> : batch ? <span className="kiln-prompt">接火即停续炉 · 沿用炉中药</span>
            : activeMark ? <span className="kiln-prompt">{RECIPE_NOTES[activeMark.note].title} · {FIRE_LABELS[masteredPlan!]}托管</span>
            : <FlamePicker mode={preview.fireMode} onChange={turnFire} />}
          <HeatScale level={manual ? level : 0} start={target} end={end} trial={!!trialWindow} cost={cost} active={manual} />
          {manual ? <div className="kiln-reward">
            {batch.experiment ? '试出古方，收进丹方簿' : pill.battleOnly ? <CraftCueText kind="benefit">{pill.description}</CraftCueText>
              : <>上品每枚 <PillEffects effect={fineEffect(state, pill)} /></>}
          </div> : <button className="kiln-hint" onClick={() => waiting ? openSheet('alchemy:reserve')
            : missingHerbs.length ? navigateTo('cave') : openSheet(`alchemy:recipe:${recipe.id}`)}>
            {waiting || missingHerbs.length > 0 ? <CraftCueText kind="risk">{autoHint}</CraftCueText>
              : <>
                {batch && recipe.id !== batch.recipeId ? <span>下炉 · {recipe.name}</span>
                  : bill.map(({ id, need, owned, cost }) => (
                  <span key={id}>
                    <InkGlyph {...herbGlyph(HERB_MAP[id])} />{HERB_MAP[id].name}
                    <CraftCueText kind={cost && owned - cost < reserve ? 'risk' : 'number'}>{cost ? `×${need}` : '留用'}</CraftCueText>
                    存{formatNumber(owned)}
                  </span>
                ))}
              </>}
          </button>}
        </div>
      </div>
      {sheet === 'alchemy:inscribe' && <FormulaSlip recipe={recipe} missing={short} inputs={inputs} handCost={handCost}/>}
      {sheet === 'alchemy:reserve' && <InkSheet id="alchemy:reserve" title="留草底线" eyebrow={`下炉 · ${mark?.name ?? recipe.name}`}>
        <div className="kiln-slip">
          <p>续炉按此留草，手炼仍可取用。</p>
          <div className="kiln-reserves" role="group" aria-label="每味留草">
            {HERB_RESERVES.map(n => <button key={n} data-reserve={n} aria-pressed={n === reserve}
              onClick={() => { rememberPlan(k => ({ ...k, reserve: n })); closeSheet(); }}>
              {n ? `${n} 株` : '不留'}
            </button>)}
          </div>
          <ul className="sheet-list">
            {autoMaterials.map(({ id, need, owned, cost, left }) =>
              <li key={id}><span>{HERB_MAP[id].name} · 现有 {owned}</span>
                <CraftCueText kind={owned < need ? 'risk' : 'benefit'}>
                  {owned < need ? `缺 ${need - owned} 株` : !cost ? '留用不扣' : left < reserve ? '留作他用' : `可余 ${left} 株`}
                </CraftCueText></li>)}
          </ul>
          <p>{batch ? '已投药的不退，下一炉再按底线取用。' : '不足就等，药齐自行续上。'}</p>
          {mastery && <p>熟路 · {FIRE_LABELS[masteredPlan!]}。交炉后{advanced && '不引异火，'}离开时也能安稳成丹。</p>}
          <button className="ink-action" onClick={() => openSheet('alchemy:settings')}>查看炉务</button>
        </div>
      </InkSheet>}
      {sheet === 'alchemy:recipes' && <InkSheet id="alchemy:recipes" title="丹方簿">
        {matches.some(pill => state.alchemy.signatures?.[pill.id]) && <div className="kiln-ledger" data-kiln="ledger">
          {matches.map(pill => {
            const entry = state.alchemy.signatures?.[pill.id];
            if (!entry) return null;
            return <button key={pill.id} onClick={() => openSheet(`alchemy:recipe:${pill.id}`)}>
              <span className="kiln-seal">独门</span>
              <b>{entry.name}</b><small>{pill.name} · {RECIPE_NOTES[entry.note].effect}</small>
            </button>;
          })}
        </div>}
        <div className="sheet-actions"><input className="ink-input" aria-label="搜索丹方" placeholder="丹名、用途或灵草" value={query} onChange={e=>setQuery(e.target.value)}/>
          <button className="ink-action" aria-pressed={readyOnly} onClick={()=>setReadyOnly(!readyOnly)}>{readyOnly?'显示全部':'只看药齐'}</button></div>
        {carriedRecipe && <button className="ink-action" onClick={() => openSheet('alchemy:clues')}>承证残方暗语</button>}
        <div className="tile-grid">
          {!matches.length && <p>没有相符丹方，试试清空搜索或显示全部。</p>}
          {matches.map(pill => {
            const ready = hasIngredients(pill, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials);
            return <ItemTile key={pill.id} glyph={bottle(pill)} name={pill.name}
              marked={pill.id === recipe.id ? 'active' : ready ? 'ready' : undefined}
              badge={state.alchemy.mastered?.[pill.id] ? '熟' : ready ? '齐' : '缺'}
              data-guide={pill.id === recipe.id ? 'furnace-ingredients' : undefined}
              onClick={() => openSheet(`alchemy:recipe:${pill.id}`)} />;
          })}
        </div>
      </InkSheet>}
      {sheet && selectedRecipe && (() => {
        const plainFx = !selectedRecipe.battleOnly ? evaluatePillConsume(state, selectedRecipe.id, 1, { ignoreInventory: true }) : null;
        const fineFx = fineEffect(state, selectedRecipe);
        return (
          <InkSheet id={sheet} title={selectedRecipe.name} eyebrow={state.alchemy.mastered?.[selectedRecipe.id] ? '丹方 · 熟路' : '丹方'}>
            {state.alchemy.signatures?.[selectedRecipe.id] && <p>
              独门 · {state.alchemy.signatures[selectedRecipe.id]!.name} · {RECIPE_NOTES[state.alchemy.signatures[selectedRecipe.id]!.note].effect}。选此方后，交炉自动沿用。
            </p>}
            <SheetItem glyph={bottle(selectedRecipe)}>
              {selectedRecipe.battleOnly ? <CraftCueText kind="benefit">{selectedRecipe.description}</CraftCueText>
                : <PillEffects effect={plainFx} fine={fineFx} />}
            </SheetItem>
            {selectedRecipe.hidden?.byproductHerbId && <CraftCueText kind="benefit">
              成丹另得 {HERB_MAP[selectedRecipe.hidden.byproductHerbId].name} ×1
            </CraftCueText>}
            <SceneResources section="alchemy" label="查药材与神识" />
            <ul className="sheet-list" aria-label="丹方所需灵材">
              {alchemyMaterials(selectedRecipe, privileges.saveHerb, fire, privileges.deepMaterials).map(([id, needed]) => (
                <li key={id} className="recipe-material">
                  <span><strong>{HERB_MAP[id].name}</strong><span className="ink-caption">{CODEX_MAP[HERB_MAP[id].codexId].acquisition}</span></span>
                  <CraftCueText kind={(state.herbs[id] ?? 0) < needed ? 'risk' : 'number'}>{formatNumber(state.herbs[id] ?? 0)}/{needed}</CraftCueText>
                </li>
              ))}
            </ul>
            <div className="sheet-actions">
              <button className="ink-primary" onClick={() => { state.selectRecipe(selectedRecipe.id); wallet.select({ kind: 'recipe', id: selectedRecipe.id }); closeSheet(); }}>{batch?'下炉改用此方':'选此丹方'}</button>
              <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}>丹方簿</button>
            </div>
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:experiment' && experiments && (() => {
        const ownedHerbs = HERBS.filter(herb => (state.herbs[herb.id] ?? 0) > 0);
        const unavailable = !!batch || !canTry || !canExperiment(state.herbs, first, second, privileges.protectMainHerb);
        function pickHerb(herbId: string) {
          if (activeSlot === 0) setFirst(herbId);
          else setSecond(herbId);
          inkSynth.playChime(3);
          setSlotPulse(prev => ({ slot: activeSlot, seq: (prev?.seq ?? 0) + 1 }));
          setActiveSlot(activeSlot === 0 ? 1 : 0);
        }
        return (
          <InkSheet id="alchemy:experiment" title="两味试药">
            <p>{privileges.protectMainHerb ? '第一味留用，只耗第二味一株。' : '每味一株，同种耗两株。'}
              <CraftCueText kind="risk">配错会成废丹。</CraftCueText></p>
            <div className="experiment-slots" role="group" aria-label="试药双槽">
              {([0, 1] as const).map(idx => {
                const herb = HERB_MAP[idx === 0 ? first : second];
                const active = activeSlot === idx;
                const pulse = slotPulse?.slot === idx ? slotPulse.seq : 0;
                return <button key={idx} type="button" data-guide={idx === 0 ? 'alchemy-experiment' : undefined}
                  aria-pressed={active} className={`experiment-slot-card ${active ? 'is-active-slot' : ''}`}
                  onClick={() => setActiveSlot(idx)}>
                  <span className="experiment-slot-head">
                    {idx === 0 ? '第一味' : '第二味'}{active && <em>挑选此味</em>}
                  </span>
                  <span key={pulse} className={`experiment-slot-body ${pulse ? 'is-pulsing' : ''}`}>
                    <InkGlyph {...herbGlyph(herb)} />
                    <strong>{herb.name}</strong>
                    <span className="experiment-slot-stock num-tabular">存 {formatNumber(state.herbs[herb.id] ?? 0)}</span>
                  </span>
                </button>;
              })}
            </div>
            {ownedHerbs.length > 0 ? (
              <div className="herb-picker-strip" role="group" aria-label="挑选灵草" data-local-scroll>
                {ownedHerbs.map(herb => {
                  const current = (activeSlot === 0 ? first : second) === herb.id;
                  const used = first === herb.id || second === herb.id;
                  return <button key={herb.id} type="button" data-rank={herb.rarity}
                    className={`herb-picker-card ${current ? 'is-current' : used ? 'is-used' : ''}`}
                    onClick={() => pickHerb(herb.id)} aria-label={`选入${herb.name}，库存 ${state.herbs[herb.id]}`}>
                    <RarityFrame rank={herb.rarity} />
                    <span className="herb-picker-badge num-tabular">{formatNumber(state.herbs[herb.id])}</span>
                    <InkGlyph {...herbGlyph(herb)} />
                    <span className="herb-picker-name">{herb.name}</span>
                  </button>;
                })}
              </div>
            ) : <button className="ink-action" onClick={() => navigateTo('cave')}>灵草已尽 · 去灵田</button>}
            {!canTry ? <DaoGate id="alchemy_sage" tier={1} /> : batch && <p>先候炉中丹成，再投两味。</p>}
            <div className="sheet-actions">
              {batch?.autoWarm && state.alchemy.autoCraft && <button type="button" className="ink-action" onClick={state.toggleAutoCraft}>停止续炉</button>}
              <button type="button" className="ink-primary" disabled={unavailable}
                onClick={() => { state.experimentPill(first, second); if (useGameStore.getState().alchemy.batch?.experiment) closeSheet(); }}>投两味灵草</button>
              <button type="button" className="ink-action" onClick={() => openSheet('alchemy:clues')}>残卷线索 {state.learnedRecipes.length}/{HIDDEN_PILLS.length}</button>
            </div>
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:clues' && <InkSheet id="alchemy:clues" title="残卷线索">
        <ul className="sheet-list" data-guide="alchemy-clues" tabIndex={-1}>
          {!clueRecipes.length && <li>
            <p>尚无残方。去灵田采药、闯塔或派分身游历，都能寻到线索。</p>
            <button className="ink-action" onClick={() => navigateTo('cave')}>去灵田</button>
          </li>}
          {clueRecipes.map((pill) => {
            const learned = state.learnedRecipes.includes(pill.id);
            const hasClue = clues.some(c => !c.recipeId || c.recipeId === pill.id);
            const herbs = Object.keys(pill.ingredients).map(id => HERB_MAP[id].name).join('与');
            return <li key={pill.id}>
              <div>
                {learned ? <CraftCueText kind="benefit">已悟 · {pill.name}</CraftCueText> : pill.hidden!.hint}
                {pill.id === carriedRecipe && <small> · 承证暗语</small>}
              </div>
              {!learned && hasClue && <p>试投 <CraftCueText kind="benefit">{herbs}</CraftCueText></p>}
            </li>;
          })}
        </ul>
        {canTry ? <button className="ink-action justify-self-start" onClick={() => openSheet('alchemy:experiment')}>两味试药</button>
          : <DaoGate id="alchemy_sage" tier={1} />}
      </InkSheet>}
      {sheet === 'alchemy:pills' && <InkSheet id="alchemy:pills" title="丹药玉瓶">
        <div className="tile-grid" data-guide="alchemy-pills">
          {!inventory.length && <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}>玉瓶尚空 · 看丹方</button>}
          {inventory.map((pill) => (
            <ItemTile key={pill.id} name={bottleName(pill, state.alchemy)} glyph={bottle(pill)} badge={state.pills[pill.id] ?? 0}
              onClick={() => openSheet(`alchemy:pill:${pill.id}`)} />
          ))}
        </div>
      </InkSheet>}
      {sheet && selectedPill && (() => {
        const hasSurplusOps = !selectedPill.potency && !selectedPill.battleOnly && !!PILL_MAP[selectedPill.id + '_fine'];
        const surplusCount = hasSurplusOps ? basePillSurplus(state, selectedPill.id) : 0;
        const refinePreview = hasSurplusOps ? refinePills(state, selectedPill.id) : null;
        const refineTemperDelta = refinePreview ? refinePreview.bodyTemperExp - state.bodyTemperExp : 0;
        const singleFx = !selectedPill.battleOnly ? evaluatePillConsume(state, selectedPill.id, 1, { ignoreInventory: true }) : null;
        const combinedStock = selectedPill.potency ? Math.min(qty, state.combinedFinePills[selectedPill.id] ?? 0) : 0;
        const fineId = `${selectedPill.id}_fine`;
        const fine = hasSurplusOps ? evaluatePillConsume({
          ...state, combinedFinePills: { ...state.combinedFinePills, [fineId]: 1 },
        }, fineId, 1, { ignoreInventory: true }) : null;
        const activeShare = singleFx ? (singleFx.combinedUsed > 0 ? singleFx.combinedShare : singleFx.manualShare) : 0;
        const sharePct = activeShare > 0 ? `${Number((activeShare * 100).toFixed(2))}% 本境` : '';
        return (
          <InkSheet id={sheet} title={bottleName(selectedPill, state.alchemy)} eyebrow={`库存 ${qty} 枚`}>
            <SheetItem glyph={bottle(selectedPill)}>
              {selectedPill.battleOnly ? <CraftCueText kind="benefit">{selectedPill.description}</CraftCueText>
                : <PillEffects effect={singleFx} share={sharePct} />}
            </SheetItem>
            {singleFx && singleFx.uncappedScaledBonus > 0 && <p className="ink-caption num-tabular">
              {singleFx.remainingAllowance > 0
                ? <>本境加速余量 <CraftCueText kind="number">{formatNumber(singleFx.remainingAllowance)}</CraftCueText>
                  {combinedStock > 0 && ` · 含合炼上品 ${combinedStock} 枚（本境 0.5%）`}</>
                : '本境加速已满，只计基础药力、神识和丹毒。'}
            </p>}
            {trial?.rules.forbidPills && <CraftCueText kind="risk">绝丹证道 · 禁服丹药</CraftCueText>}
            {medicineBonus > 1 && <CraftCueText kind="benefit">永久药效 +{Math.round((medicineBonus - 1) * 100)}%</CraftCueText>}

            <div className="sheet-actions">
              {selectedPill.battleOnly ? <button className="ink-primary" onClick={() => openSheet('alchemy:battle:0')}>装入战备</button> :
                [1, 5].filter(n => n === 1 || qty >= n).map(n => <button key={n} className={n === 1 ? 'ink-primary' : 'ink-action'}
                  disabled={qty < n || trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id, n)}>
                  {n === 1 ? '服用' : '服用 ×5'}
                </button>)}
              <button className="ink-action" onClick={() => openSheet('alchemy:pills')}>返回玉瓶</button>
            </div>
            {hasSurplusOps && <div className="pill-surplus-group">
              <div className="pill-group-head num-tabular">
                <span>余丹化用 · 保留 20 枚</span>
                <CraftCueText kind="number">可用 {surplusCount} 枚</CraftCueText>
              </div>
              {surplusCount > 0 && <div className="pill-surplus-actions">
                <button className="ink-action pill-surplus-btn" disabled={!combinePills(state, selectedPill.id)}
                  onClick={() => state.combineBasePills(selectedPill.id)}>
                  <strong>十丹合一</strong>
                  <small><CraftCueText kind="risk">耗 15 神识</CraftCueText> · 上品{fine && fine.totalQi > 0 && ` +${formatNumber(fine.totalQi)}`}</small>
                </button>
                {fireUnlocked && battleFusion && <button className="ink-action pill-surplus-btn"
                  disabled={!combinePills(state, selectedPill.id, battleFusion)}
                  onClick={() => state.combineBasePills(selectedPill.id, battleFusion)}>
                  <strong>凝成{PILL_MAP[battleFusion].name}</strong>
                  <small><CraftCueText kind="risk">耗 10 丹、15 神识</CraftCueText></small>
                </button>}
                <button className="ink-action pill-surplus-btn" disabled={!refinePreview}
                  onClick={() => state.refineBasePills(selectedPill.id)}>
                  <strong>丹气反哺</strong>
                  <small>{refineTemperDelta > 0 ? `淬体 +${formatNumber(refineTemperDelta)}` : '余丹化灵'}</small>
                </button>
              </div>}
            </div>}
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:fires' && <InkSheet id="alchemy:fires" title="异火匣">
        <div className="tile-grid" data-guide="alchemy-fires">
          {(Object.keys(SPIRIT_FIRES) as SpiritFireId[]).map(id => {
            const item = SPIRIT_FIRES[id];
            const owned = state.spiritFires.includes(id);
            return <ItemTile key={id} name={item.name} short={item.short} glyph={{ kind: 'hearth', tone: owned ? 'violet' : 'gold' }}
              className={owned ? undefined : 'v5-veiled-item'} badge={id === fire ? '在炉' : owned ? '已得' : '未见'}
              onClick={() => openSheet(`alchemy:fire:${id}`)} />;
          })}
        </div>
        {!fireUnlocked && <DaoGate id="alchemy_sage" tier={2} />}
        {state.spiritFire && <button className="ink-action" onClick={() => changeFlame(null)}>收起炉火</button>}
      </InkSheet>}
      {sheet && fireId && inspectedFire && <InkSheet id={sheet} title={inspectedFire.name} eyebrow={inspectedFire.hint}>
        <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}><CraftCueText kind="benefit">{inspectedFire.effect}</CraftCueText></SheetItem>
        {!fireUnlocked ? <DaoGate id="alchemy_sage" tier={2} /> :
          state.spiritFires.includes(fireId) && <button className="ink-primary" onClick={() => changeFlame(fireId)}>引火入炉</button>}
        {batch && <p>此炉已定火候，下炉起用。</p>}
      </InkSheet>}
      {sheet && slotIndex !== null && <InkSheet id={sheet} title={`战备丹位 ${slotIndex + 1}`}>
        <p>登塔或上擂台时，各丹位耗 <CraftCueText kind="risk">1 枚</CraftCueText>。同效取强。</p>
        <div className="tile-grid" data-guide={slotIndex === 0 ? 'alchemy-battle-0' : undefined} tabIndex={-1}>
          {battleStock.length ? battleStock.map(pill => (
            <ItemTile key={pill.id} name={pill.name} glyph={bottle(pill)} badge={state.pills[pill.id]}
              title={pill.description} marked={state.battlePillSlots[slotIndex] === pill.id ? 'active' : undefined}
              disabled={!fireUnlocked}
              onClick={() => { if (state.setBattlePill(slotIndex, pill.id)) closeSheet(); }} />
          )) : <button className="ink-action" onClick={() => openSheet('alchemy:recipes')}>尚无战备丹 · 看丹方</button>}
        </div>
        {!fireUnlocked && <DaoGate id="alchemy_sage" tier={2} />}
        {state.battlePillSlots[slotIndex] && <button className="ink-action" onClick={() => { if (state.setBattlePill(slotIndex, null)) closeSheet(); }}>卸下此丹</button>}
      </InkSheet>}
      {sheet === 'alchemy:settings' && <InkSheet id="alchemy:settings" title="炉务" eyebrow={`下炉 · ${recipe.name} · ${inputs}`}>
        <FlamePicker mode={state.alchemy.fireMode} onChange={turnFire} guide />
        <FireReading plan={nextPlan} />
        {batch && <p>炉中火候已定，换火只改下一炉。</p>}
        <div className="kiln-docket" role="group" aria-label="丹炉照料">
          {mastery ? <button data-kiln="entrust" aria-pressed={entrusted}
            onClick={() => rememberPlan(k => setEntrusted(k, !k.entrusted))}>
            {entrusted ? '收回托管' : '交炉托管'}
          </button> : <button aria-pressed={state.alchemy.autoCraft} onClick={state.toggleAutoCraft}>
            {state.alchemy.autoCraft ? '停止续炉' : '文火续炉'}
          </button>}
          <button data-kiln="reserve" onClick={() => openSheet('alchemy:reserve')}>留草 {reserve} 株</button>
          <button data-kiln="inscribe" onClick={() => openSheet('alchemy:inscribe')}>{mark ? '改方' : '题方'}</button>
        </div>
        {mastery && !entrusted && <button className="ink-action" aria-pressed={state.alchemy.autoCraft} onClick={state.toggleAutoCraft}>
          {state.alchemy.autoCraft ? '停止续炉' : '开启文火续炉'}
        </button>}
        <p>{autoHint}</p>
        {state.alchemy.autoCraft && !autoWarmAvailable && <CraftCueText kind="risk">续炉暂停 · 请用文火和普通丹方{fire ? '，并收起异火' : ''}。</CraftCueText>}
        <p className="kiln-effects">
          <CraftCueText kind="risk">有效丹毒 {formatNumber(effectiveToxicity(state.pillToxicity, stats.lawRules?.toxinThreshold))}</CraftCueText>
          <CraftCueText kind="number">毒伤 ×{stats.poisonDamageMultiplier.toFixed(2)}</CraftCueText>
        </p>
        <div className="sheet-actions">
          {canTry && !experiments && <button className="ink-action" onClick={() => openSheet('alchemy:experiment')}>两味试药</button>}
          {fireUnlocked && !advanced && <>
            <button className="ink-action" onClick={() => openSheet('alchemy:fires')}>异火纳炉</button>
            {state.battlePillSlots.map((_, i) => <button key={i} className="ink-action" onClick={() => openSheet(`alchemy:battle:${i}`)}>战备丹位 {i + 1}</button>)}
          </>}
        </div>
        <div className="kiln-rule-wrap">
          <JadePopover title="炼丹要诀 · 怎样炼出上品？" trigger="ⓘ 怎样炼出上品？">
            <p>炉温达到 <CraftCueText kind="number">{SUPPRESSION_THRESHOLD}</CraftCueText> 时点炉心 <CraftCueText kind="action">压炉</CraftCueText>，
              <CraftCueText kind="risk">耗 {suppressionCost(nextPlan)} 神识</CraftCueText>，
              <CraftCueText kind="benefit">压成 {2 + (destiny?.bonusPills ?? 0)} 枚</CraftCueText>。早压未必出上品。</p>
            <p>温炉不会炸炉。接火手炼后，原药不退，重新计时。</p>
            {advanced && alchemyTrialUnlocked(state) && <p>遇异变丹劫，改看进度尺；务必在金窗内亲手镇焰。</p>}
            {nextPlan.corrupted && <p>魔火或水克火会使炸炉留下淬煞废丹。</p>}
            {hasFurnaceClone(state) && <p>分身代管时消耗本体神识压炉。</p>}
          </JadePopover>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
}
