import { WarmOrder } from '../shell/Delegation';
import { useWallet } from '../shell/wallet';
import { SceneResources } from '../shell/ResourceBook';
import { witness } from '../layout/lessonBridge';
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
import { canInscribe, furnaceReserveStop, herbBill } from '../../engine/alchemyEngine';
import {
  mutationTrialBatch, stabilizeFirstFire, takeOverWarmBatch, warmSeconds, alchemyMaterials, alchemyPlan,
  alchemyPrivileges, canAutoWarm, canExperiment, canSuppress, evaluatePillConsume, furnaceDanger, inFurnaceWindow,
  hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD,
} from '../../engine/alchemyEngine';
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
import { useSceneUi } from '../layout/SceneUi';
import { alchemyDisclosure } from '../../engine/craftDisclosure';
import { BronzeFurnace } from '../visuals/BronzeFurnace';
import { CraftCueText } from './crafts/CraftCueText';
import { herbGlyph, InkGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { Action, JadeControl, JadeLedger, OneLine, SceneSeal, SilkScroll } from '../system';
import '../../styles/scenes/life.css';

const FIRE_LABELS: Record<FireMode, string> = { gentle: '文火', fierce: '武火', demonic: '魔火' };
const bottle = (pill: PillConfig): GlyphSpec => ({
  kind: 'bottle',
  tone: pill.isWaste || pill.baseToxicity >= 45 ? 'violet' : pill.effects.spiritGain ? 'frost' : 'gold',
});

const NOTES = Object.keys(RECIPE_NOTES) as RecipeSignature['note'][];
type Kiln = GameState['alchemy'];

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
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }} className="wd-t2 wd-num">
      {totalQi > 0 && (
        <CraftCueText kind="benefit">
          灵气 <CraftCueText kind="number">+{formatNumber(totalQi)}</CraftCueText>
          {share && effect.scaledBonus > 0 ? `（${share}）` : ''}
        </CraftCueText>
      )}
      {fine && fine.totalQi > 0 && (
        <CraftCueText kind="benefit">手压上品 <CraftCueText kind="number">+{formatNumber(fine.totalQi)}</CraftCueText></CraftCueText>
      )}
      {totalSpirit > 0 && (
        <CraftCueText kind="benefit">神识 <CraftCueText kind="number">+{formatNumber(totalSpirit)}</CraftCueText></CraftCueText>
      )}
      {toxicityDelta !== 0 && (
        <CraftCueText kind={toxicityDelta > 0 ? 'risk' : 'benefit'}>
          丹毒 {toxicityDelta > 0 ? '+' : ''}{Math.round(toxicityDelta)}
        </CraftCueText>
      )}
      {!totalQi && !totalSpirit && !toxicityDelta && '此刻药性已化尽'}
    </span>
  );
}

function FireReading({ plan }: { plan: ReturnType<typeof alchemyPlan> }) {
  return (
    <span role="status" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 8 }} className="wd-t2 wd-num">
      <span>{plan.mutationTrial ? '亲手镇焰' : '自然出炉'} {plan.durationSec.toFixed(1)} 秒</span>
      {plan.mutationTrial ? (
        <CraftCueText kind="risk">错过丹劫必败</CraftCueText>
      ) : (
        <>
          <CraftCueText kind="benefit">基础双丹 {Math.round(FIRE_MODES[plan.fireMode].extraYield * 100)}%</CraftCueText>
          <CraftCueText kind="risk">失手 {+(plan.failChance * 100).toFixed(2)}%</CraftCueText>
        </>
      )}
    </span>
  );
}

function fineEffect(state: GameState, pill: PillConfig) {
  const id = `${pill.id}_fine`;
  return evaluatePillConsume({ ...state, combinedFinePills: { ...state.combinedFinePills, [id]: 0 } }, id, 1, { ignoreInventory: true });
}

function FlamePicker({ mode, onChange, guide }: {
  mode: FireMode; onChange: (fire: FireMode) => void; guide?: boolean;
}) {
  return (
    <JadeControl
      kind="single"
      label="火候"
      value={mode}
      options={(Object.keys(FIRE_LABELS) as FireMode[]).map((fire) => ({
        value: fire,
        label: FIRE_LABELS[fire],
        testId: guide && fire === 'fierce' ? 'furnace-fierce' : undefined,
      }))}
      onDraft={(next) => onChange(next as FireMode)}
    />
  );
}

function HeatScale({ level, start, end, trial, cost, active }: {
  level: number; start: number; end: number; trial: boolean; cost: number; active: boolean;
}) {
  const label = trial ? '丹劫' : '炉温';
  const win = `${+start.toFixed(1)}–${+end.toFixed(1)}${trial ? '%' : ''}`;
  const reading = `${level.toFixed(1)}${trial ? '%' : ''}`;
  return (
    <div className="wd-heat-scale wd-num">
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--wd-t1)' }}>
        <span>{active ? `${label} ${reading}` : `压炉耗 ${cost} 神识`}</span>
        <span style={{ color: 'var(--wd-ochre)' }}>金窗 {win}</span>
      </div>
      <div
        className="wd-heat-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={+level.toFixed(1)}
        aria-valuetext={`${label} ${reading}，金窗 ${win}`}
      >
        <span className="wd-heat-window" style={{ left: `${start}%`, width: `${end - start}%` }} />
        <span className="wd-heat-needle" style={{ left: `${Math.min(100, Math.max(0, level))}%` }} />
      </div>
    </div>
  );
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

  return (
    <SilkScroll
      sheetId="alchemy:inscribe"
      eyebrow={`底方 · ${recipe.name}`}
      title="独门题方"
      purpose="confirm"
      onClose={closeSheet}
      actions={
        <>
          <Action tone="secondary" size="compact" verb="原料出处" onIntent={() => openSheet(`alchemy:recipe:${recipe.id}`)} />
          <Action
            tone="battle"
            size="compact"
            verb={batch?.autoWarm ? '接火手炼' : '投药手炼'}
            state={ready ? 'idle' : 'disabled'}
            dataAttrs={{ 'data-kiln': 'sign' }}
            onIntent={start}
          />
        </>
      }
    >
      <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
        <JadeControl
          kind="single"
          label="调配火候"
          value={note}
          options={NOTES.map((key) => ({
            value: key,
            label: `${RECIPE_NOTES[key].title} · ${FIRE_LABELS[RECIPE_NOTES[key].fire]}`,
            subLabel: RECIPE_NOTES[key].effect,
          }))}
          onDraft={(next) => {
            const k = next as RecipeSignature['note'];
            setNote(k);
            if (name === RECIPE_NOTES[note].preset) setName(RECIPE_NOTES[k].preset);
          }}
        />
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 180px' }}>
            <JadeControl
              kind="text"
              label="独门方名"
              placeholder="一至六字"
              value={name}
              onDraft={(val) => setName(val.slice(0, 6))}
            />
          </div>
          <Action tone="secondary" size="compact" verb="取雅名" onIntent={() => setName(RECIPE_NOTES[note].preset)} />
        </div>
        <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
          {batch?.autoWarm && batch.recipeId === recipe.id
            ? '沿用炉中药，重新起火，不再扣草。'
            : handCost && canPay
              ? `手炼会动用留草 · ${handCost}`
              : inputs}
        </p>
        <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
          药成留名，收进丹方簿。{old ? '新方替换旧笺，已有丹药的效力不变。' : '此后交炉，便依此方。'}
        </p>
        {guidance && <OneLine kind="blocker" value={guidance} />}
      </div>
    </SilkScroll>
  );
}

export function AlchemyPanel() {
  const wallet = useWallet();
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo, returnToHub } = useSceneUi();
  const trial = activePracticeTrial(state);
  const privileges = alchemyPrivileges(state);
  const medicineBonus = pillMultiplier(state);
  const [first, setFirst] = useState('green_spirit_grass');
  const [second, setSecond] = useState('green_spirit_grass');
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [suppressFx, setSuppressFx] = useState<{ seq: number; text: string; waste: boolean } | null>(null);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
  }, []);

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
  const goldenWindow = !!batch && inFurnaceWindow(batch);
  const pressureReady = canSuppress(batch, state.spirit, stats.suppressionHeatRelief);
  const plan = alchemyPlan(recipe, state.alchemy.fireMode, stats.alchemyQualityBonus, cave, stats.furnaceSpeed, fire);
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
    : '亲手用文火炼成普通丹方后，可按炉托付。';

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
    witness('press', batch.recipeId, () => inkSynth.asPill(state.suppressFurnaceWithSpirit));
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
  const statusText = goldenWindow ? pressureReady ? '金窗已开 · 点炉心' : '神识不足'
    : trialWindow ? level > end ? '错过丹劫' : '异变丹劫 · 候金窗'
    : pressureReady ? '可早压 · 候金窗得上品' : '候金窗 · 点炉心压炉';
  const showBeacon = !sheet && !guide && (manual ? goldenWindow && pressureReady : !batch && !short);

  function tendKiln() {
    if (reading) setReading(0);
    if (manual) return handleSuppress();
    if (!batch && short) return openSheet(`alchemy:recipe:${recipe.id}`);
    if (!batch && activeMark) return openSheet('alchemy:inscribe');
    witness('alchemy', recipe.id, state.craftPillNow);
  }

  const toolBar = (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-4)' }}>
      <Action tone="secondary" size="compact" icon={<BookOpen size={14} aria-hidden="true" />} verb="丹方" dataAttrs={{ 'data-kiln': 'recipes' }} onIntent={() => openSheet('alchemy:recipes')} />
      {experiments && (
        <Action tone="secondary" size="compact" icon={<Leaf size={14} aria-hidden="true" />} verb="试药" dataAttrs={{ 'data-kiln': 'experiment' }} onIntent={() => openSheet('alchemy:experiment')} />
      )}
      <WarmOrder />
      <Action
        tone={count > 0 ? 'battle' : 'secondary'}
        size="compact"
        icon={<FlaskConical size={14} aria-hidden="true" />}
        verb={count > 0 ? `吃丹 ${formatNumber(count)}` : '吃丹'}
        dataAttrs={{ 'data-kiln': 'pills' }}
        onIntent={() => openSheet('alchemy:pills')}
      />
      <Action tone="secondary" size="compact" icon={<Flame size={14} aria-hidden="true" />} verb="炉务" dataAttrs={{ 'data-kiln': 'settings' }} onIntent={() => openSheet('alchemy:settings')} />
    </div>
  );

  return (
    <section className="wd-alchemy-scene" data-ui="v16" data-scene="alchemy" aria-label="控火丹房">
      <SceneSeal
        title="控火丹房"
        back={{ label: '仙山', onBack: returnToHub }}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            <span className="wd-life-tag wd-num">神识 {formatNumber(state.spirit)}</span>
            <span className="wd-life-tag wd-num" data-tone={state.pillToxicity > 0 ? 'loss' : 'jade'}>
              丹毒 {formatNumber(state.pillToxicity)}
            </span>
          </div>
        }
      />

      <div className="wd-scroll-layout">
        <div className="wd-life-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
            <img className="wd-life-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
          </picture>
          <div className="wd-life-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-life-rail-offset" data-local-scroll="" aria-label="丹房炉务">
          <div className="wd-life-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>炉旁器用</span>
            <Action tone="secondary" size="compact" fullWidth icon={<BookOpen size={14} aria-hidden="true" />} verb="丹方簿" onIntent={() => openSheet('alchemy:recipes')} />
            {experiments && (
              <Action tone="secondary" size="compact" fullWidth icon={<Leaf size={14} aria-hidden="true" />} verb="两味试药" onIntent={() => openSheet('alchemy:experiment')} />
            )}
            <Action tone="secondary" size="compact" fullWidth icon={<FlaskConical size={14} aria-hidden="true" />} verb={count > 0 ? `丹药玉瓶 (${formatNumber(count)})` : '丹药玉瓶'} onIntent={() => openSheet('alchemy:pills')} />
            <Action tone="secondary" size="compact" fullWidth icon={<Flame size={14} aria-hidden="true" />} verb="炉务设置" onIntent={() => openSheet('alchemy:settings')} />
            <SceneResources v16 section="alchemy" label="查药材与神识" />
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div
            className="wd-life-scroll"
            data-local-scroll=""
            data-fire={preview.fireMode}
            data-window={goldenWindow}
            data-beacon={showBeacon}
            data-tier={state.daoTiers.alchemy_sage}
            data-guide="furnace"
            tabIndex={-1}
          >
            <div className="wd-life-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <Action
                  tone="secondary"
                  size="compact"
                  verb={batch?.experiment ? '两味试药' : activeMark?.name ?? current.name}
                  title="换方"
                  onIntent={() => openSheet('alchemy:recipes')}
                />
                {state.grandTowerScale === 600 && (() => {
                  const caps = getEffectiveCapsWithDao(state);
                  return <CapOverrideBadge line={caps.lines.alchemy} realmName={caps.realm.realmName} compact theme="ink" />;
                })()}
              </div>
              {batch ? (
                <p className="wd-t2 wd-num" style={{ margin: 0 }}>
                  {batch.entrusted ? '托管 · ' : batch.autoWarm ? '温炉 · ' : ''}{FIRE_LABELS[batch.fireMode]} · 余 {(batch.durationSec - batch.elapsedSec).toFixed(1)} 秒
                </p>
              ) : reading ? (
                <FireReading plan={nextPlan} />
              ) : pill.battleOnly ? (
                <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-jade)' }}>{pill.description}</p>
              ) : (
                <PillEffects effect={effect} />
              )}
            </div>

            <div className="wd-life-card wd-kiln-stage">
              <div className="wd-kiln-art-box">
                <BronzeFurnace
                  fire={preview.fireMode}
                  burning={!!batch}
                  windowOpen={goldenWindow}
                  flame={furnaceFire?.hue}
                  danger={danger}
                  progress={progress}
                />
                <button
                  type="button"
                  className="wd-kiln-hearth-btn"
                  data-tutorial={manual ? 'press-kiln' : 'light-kiln'}
                  data-kiln-step={manual ? (goldenWindow ? (pressureReady ? 'press' : 'low') : pressureReady ? 'early' : 'wait') : batch ? 'warm' : short ? 'short' : 'start'}
                  data-guide={manual ? 'furnace-suppress' : 'furnace-start'}
                  aria-label={manual ? `${press} · ${cost} 神识` : start}
                  aria-disabled={!!manual && !pressureReady}
                  onClick={tendKiln}
                >
                  {label.length === 4 ? <>{label.slice(0, 2)}<br />{label.slice(2)}</> : label}
                </button>
                {suppressFx && (
                  <strong key={suppressFx.seq} className="wd-kiln-elixir-toast" role="status">
                    {suppressFx.text}
                  </strong>
                )}
                {recent && !suppressFx && !manual && (
                  <output className="wd-kiln-elixir-toast">{recent}</output>
                )}
              </div>

              {advanced && (
                <div className="wd-kiln-votive-row" role="group" aria-label="炉旁战备">
                  <Action
                    tone="secondary"
                    size="compact"
                    verb={`${batch && batch.spiritFire !== fire ? '下炉·' : ''}${fireConfig?.short ?? '异火'}`}
                    ariaLabel={`异火匣 · ${fireConfig?.name ?? '空'}`}
                    dataAttrs={{ 'data-kiln': 'fires', 'data-lit': String(!!fire) }}
                    onIntent={() => openSheet('alchemy:fires')}
                  />
                  {state.battlePillSlots.map((id, index) => (
                    <Action
                      key={index}
                      tone="secondary"
                      size="compact"
                      verb={id ? `${PILL_MAP[id].name.replace(/^.*·/, '').slice(0, 2)} ×${formatNumber(state.pills[id] ?? 0)}` : `丹位 ${index + 1}`}
                      ariaLabel={`战备丹位 ${index + 1} · ${id ? PILL_MAP[id].name : '空'}`}
                      dataAttrs={{ 'data-kiln': `battle-${index}`, 'data-lit': String(!!id) }}
                      onIntent={() => openSheet(`alchemy:battle:${index}`)}
                    />
                  ))}
                </div>
              )}

              {manual ? (
                <OneLine kind={goldenWindow && pressureReady ? 'progress' : 'risk'} value={statusText} reason={`耗 ${cost} 神识`} />
              ) : batch ? (
                <OneLine kind="info" value="接火即停续炉 · 沿用炉中药" />
              ) : activeMark ? (
                <OneLine kind="info" value={`${RECIPE_NOTES[activeMark.note].title} · ${FIRE_LABELS[masteredPlan!]}托管`} />
              ) : (
                <div style={{ inlineSize: '100%' }}>
                  <FlamePicker mode={preview.fireMode} onChange={turnFire} />
                </div>
              )}

              <HeatScale level={manual ? level : 0} start={target} end={end} trial={!!trialWindow} cost={cost} active={manual} />

              {manual ? (
                <div className="wd-t2">
                  {batch.experiment ? '试出古方，收进丹方簿' : pill.battleOnly ? pill.description : <>上品每枚 <PillEffects effect={fineEffect(state, pill)} /></>}
                </div>
              ) : (
                <Action
                  tone="secondary"
                  size="compact"
                  fullWidth
                  verb={
                    waiting || missingHerbs.length > 0
                      ? autoHint
                      : batch && recipe.id !== batch.recipeId
                        ? `下炉 · ${recipe.name}`
                        : bill.map(({ id, need, owned, cost: c }) => `${HERB_MAP[id].name}${c ? ` ×${need}` : '留用'}（存${formatNumber(owned)}）`).join(' · ')
                  }
                  onIntent={() => waiting ? openSheet('alchemy:reserve') : missingHerbs.length ? navigateTo('cave') : openSheet(`alchemy:recipe:${recipe.id}`)}
                />
              )}
            </div>

            <div className="wd-life-card">
              {toolBar}
            </div>
          </div>
        </div>

        <aside className="wd-scroll-right wd-life-rail-offset" data-local-scroll="" aria-label="丹炉概要">
          <JadeLedger
            mode="inline"
            subject="药效与丹炉"
            snapshot={`等效药效 ×${(3 * (1 + stats.alchemyQualityBonus)).toFixed(1)} · 丹毒 ${formatNumber(state.pillToxicity)}`}
            sections={[
              {
                id: 'kiln-bill',
                title: '当前用料',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2 wd-num">
                    <p style={{ margin: 0 }}>{inputs}</p>
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>{autoHint}</p>
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {sheet === 'alchemy:inscribe' && <FormulaSlip recipe={recipe} missing={short} inputs={inputs} handCost={handCost} />}

      {sheet === 'alchemy:reserve' && (
        <SilkScroll
          sheetId="alchemy:reserve"
          title="留草底线"
          eyebrow={`下炉 · ${mark?.name ?? recipe.name}`}
          purpose="brief"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <p className="wd-t2" style={{ margin: 0 }}>续炉按此留草，手炼仍可取用。</p>
            <WarmOrder secondary />
            <div className="wd-life-list wd-num">
              {autoMaterials.map(({ id, need, owned, cost: c, left }) => (
                <div key={id} className="wd-life-row">
                  <span className="wd-t2">{HERB_MAP[id].name} · 现有 {owned}</span>
                  <CraftCueText kind={owned < need ? 'risk' : 'benefit'}>
                    {owned < need ? `缺 ${need - owned} 株` : !c ? '留用不扣' : left < reserve ? '留作他用' : `可余 ${left} 株`}
                  </CraftCueText>
                </div>
              ))}
            </div>
            <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
              {batch ? '已投药的不退，下一炉再按底线取用。' : '不足就等，药齐自行续上。'}
            </p>
          </div>
        </SilkScroll>
      )}

      {sheet === 'alchemy:recipes' && (
        <SilkScroll
          sheetId="alchemy:recipes"
          title="丹方簿"
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            {matches.some(p => state.alchemy.signatures?.[p.id]) && (
              <div className="wd-life-list" data-kiln="ledger">
                {matches.map(p => {
                  const entry = state.alchemy.signatures?.[p.id];
                  if (!entry) return null;
                  return (
                    <div key={p.id} className="wd-life-row">
                      <div>
                        <span className="wd-life-tag" data-tone="gold">独门</span>{' '}
                        <strong className="wd-t2">{entry.name}</strong>
                        <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: '2px 0 0' }}>{p.name} · {RECIPE_NOTES[entry.note].effect}</p>
                      </div>
                      <Action tone="secondary" size="compact" verb="查看" onIntent={() => openSheet(`alchemy:recipe:${p.id}`)} />
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <JadeControl
                kind="text"
                label="搜索丹方"
                inputType="search"
                placeholder="丹名、用途或灵草"
                value={query}
                onDraft={setQuery}
              />
              <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                <Action
                  tone="secondary"
                  size="compact"
                  verb={readyOnly ? '显示全部' : '只看药齐'}
                  pressed={readyOnly}
                  onIntent={() => setReadyOnly(!readyOnly)}
                />
                {carriedRecipe && (
                  <Action tone="secondary" size="compact" verb="承证残方暗语" onIntent={() => openSheet('alchemy:clues')} />
                )}
              </div>
            </div>

            {!matches.length ? (
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>没有相符丹方，试试清空搜索或显示全部。</p>
            ) : (
              <div className="wd-life-tile-grid">
                {matches.map(p => {
                  const ready = hasIngredients(p, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials);
                  return (
                    <ItemTile
                      key={p.id}
                      glyph={bottle(p)}
                      name={p.name}
                      marked={p.id === recipe.id ? 'active' : ready ? 'ready' : undefined}
                      badge={state.alchemy.mastered?.[p.id] ? '熟' : ready ? '齐' : '缺'}
                      data-guide={p.id === recipe.id ? 'furnace-ingredients' : undefined}
                      onClick={() => openSheet(`alchemy:recipe:${p.id}`)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </SilkScroll>
      )}

      {sheet && selectedRecipe && (() => {
        const plainFx = !selectedRecipe.battleOnly ? evaluatePillConsume(state, selectedRecipe.id, 1, { ignoreInventory: true }) : null;
        const fineFx = fineEffect(state, selectedRecipe);
        return (
          <SilkScroll
            sheetId={sheet}
            title={selectedRecipe.name}
            eyebrow={state.alchemy.mastered?.[selectedRecipe.id] ? '丹方 · 熟路' : '丹方'}
            purpose="choice"
            onClose={closeSheet}
            actions={
              <>
                <Action tone="secondary" size="compact" verb="丹方簿" onIntent={() => openSheet('alchemy:recipes')} />
                <Action
                  tone="battle"
                  size="compact"
                  verb={batch ? '下炉改用此方' : '选此丹方'}
                  onIntent={() => {
                    state.selectRecipe(selectedRecipe.id);
                    wallet.select({ kind: 'recipe', id: selectedRecipe.id });
                    closeSheet();
                  }}
                />
              </>
            }
          >
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              {state.alchemy.signatures?.[selectedRecipe.id] && (
                <p className="wd-t2" style={{ margin: 0 }}>
                  独门 · {state.alchemy.signatures[selectedRecipe.id]!.name} · {RECIPE_NOTES[state.alchemy.signatures[selectedRecipe.id]!.note].effect}。选此方后，交炉自动沿用。
                </p>
              )}
              <SheetItem glyph={bottle(selectedRecipe)}>
                {selectedRecipe.battleOnly ? <CraftCueText kind="benefit">{selectedRecipe.description}</CraftCueText> : <PillEffects effect={plainFx} fine={fineFx} />}
              </SheetItem>
              {selectedRecipe.hidden?.byproductHerbId && (
                <CraftCueText kind="benefit">成丹另得 {HERB_MAP[selectedRecipe.hidden.byproductHerbId].name} ×1</CraftCueText>
              )}
              <div>
                <SceneResources v16 section="alchemy" label="查药材与神识" />
              </div>
              <div className="wd-life-list" aria-label="丹方所需灵材">
                {alchemyMaterials(selectedRecipe, privileges.saveHerb, fire, privileges.deepMaterials).map(([id, needed]) => (
                  <div key={id} className="wd-life-row">
                    <div>
                      <strong className="wd-t2">{HERB_MAP[id].name}</strong>
                      <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>{CODEX_MAP[HERB_MAP[id].codexId].acquisition}</p>
                    </div>
                    <CraftCueText kind={(state.herbs[id] ?? 0) < needed ? 'risk' : 'number'}>
                      {formatNumber(state.herbs[id] ?? 0)}/{needed}
                    </CraftCueText>
                  </div>
                ))}
              </div>
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'alchemy:experiment' && experiments && (() => {
        const ownedHerbs = HERBS.filter(herb => (state.herbs[herb.id] ?? 0) > 0);
        const unavailable = !!batch || !canTry || !canExperiment(state.herbs, first, second, privileges.protectMainHerb);
        function pickHerb(herbId: string) {
          if (activeSlot === 0) setFirst(herbId);
          else setSecond(herbId);
          inkSynth.playChime(3);
          setActiveSlot(activeSlot === 0 ? 1 : 0);
        }
        return (
          <SilkScroll
            sheetId="alchemy:experiment"
            title="两味试药"
            purpose="choice"
            onClose={closeSheet}
            actions={
              <>
                {batch?.autoWarm && state.alchemy.autoCraft && (
                  <Action tone="secondary" size="compact" verb="停止续炉" onIntent={state.revokeWarmOrder} />
                )}
                <Action tone="secondary" size="compact" verb={`残卷线索 ${state.learnedRecipes.length}/${HIDDEN_PILLS.length}`} onIntent={() => openSheet('alchemy:clues')} />
                <Action
                  tone="battle"
                  size="compact"
                  verb="投两味灵草"
                  state={unavailable ? 'disabled' : 'idle'}
                  onIntent={() => {
                    state.experimentPill(first, second);
                    if (useGameStore.getState().alchemy.batch?.experiment) closeSheet();
                  }}
                />
              </>
            }
          >
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              <p className="wd-t2" style={{ margin: 0 }}>
                {privileges.protectMainHerb ? '第一味留用，只耗第二味一株。' : '每味一株，同种耗两株。'}
                <CraftCueText kind="risk">配错会成废丹。</CraftCueText>
              </p>
              <div className="wd-experiment-slots" role="group" aria-label="试药双槽">
                {([0, 1] as const).map(idx => {
                  const herb = HERB_MAP[idx === 0 ? first : second];
                  const active = activeSlot === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-guide={idx === 0 ? 'alchemy-experiment' : undefined}
                      aria-pressed={active}
                      className="wd-experiment-slot"
                      onClick={() => setActiveSlot(idx)}
                    >
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{idx === 0 ? '第一味' : '第二味'}{active ? ' · 挑选' : ''}</span>
                      <InkGlyph {...herbGlyph(herb)} />
                      <strong className="wd-t2">{herb.name}</strong>
                      <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>存 {formatNumber(state.herbs[herb.id] ?? 0)}</span>
                    </button>
                  );
                })}
              </div>
              {ownedHerbs.length > 0 ? (
                <div className="wd-herb-strip" role="group" aria-label="挑选灵草">
                  {ownedHerbs.map(herb => (
                    <Action
                      key={herb.id}
                      tone={(activeSlot === 0 ? first : second) === herb.id ? 'battle' : 'secondary'}
                      size="compact"
                      verb={herb.name}
                      price={`存 ${formatNumber(state.herbs[herb.id])}`}
                      onIntent={() => pickHerb(herb.id)}
                    />
                  ))}
                </div>
              ) : (
                <Action tone="secondary" size="compact" verb="灵草已尽 · 去灵田" onIntent={() => navigateTo('cave')} />
              )}
              {!canTry ? <DaoGate id="alchemy_sage" tier={1} /> : batch && <p className="wd-t2">先候炉中丹成，再投两味。</p>}
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'alchemy:clues' && (
        <SilkScroll
          sheetId="alchemy:clues"
          title="残卷线索"
          purpose="brief"
          onClose={closeSheet}
          actions={
            canTry
              ? <Action tone="battle" size="compact" verb="两味试药" onIntent={() => openSheet('alchemy:experiment')} />
              : <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
          }
        >
          <div className="wd-life-list" data-guide="alchemy-clues" tabIndex={-1}>
            {!clueRecipes.length && (
              <div className="wd-life-row">
                <p className="wd-t2" style={{ margin: 0 }}>尚无残方。去灵田采药、闯塔或派分身游历，都能寻到线索。</p>
                <Action tone="secondary" size="compact" verb="去灵田" onIntent={() => navigateTo('cave')} />
              </div>
            )}
            {clueRecipes.map((p) => {
              const learned = state.learnedRecipes.includes(p.id);
              const hasClue = clues.some(c => !c.recipeId || c.recipeId === p.id);
              const herbs = Object.keys(p.ingredients).map(id => HERB_MAP[id].name).join('与');
              return (
                <div key={p.id} className="wd-life-row">
                  <div>
                    <div className="wd-t2">
                      {learned ? <CraftCueText kind="benefit">已悟 · {p.name}</CraftCueText> : p.hidden!.hint}
                      {p.id === carriedRecipe && <small> · 承证暗语</small>}
                    </div>
                    {!learned && hasClue && <p className="wd-t1" style={{ margin: '4px 0 0' }}>试投 <CraftCueText kind="benefit">{herbs}</CraftCueText></p>}
                  </div>
                </div>
              );
            })}
            {!canTry && <DaoGate id="alchemy_sage" tier={1} />}
          </div>
        </SilkScroll>
      )}

      {sheet === 'alchemy:pills' && (
        <SilkScroll
          sheetId="alchemy:pills"
          title="丹药玉瓶"
          purpose="roster"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div className="wd-life-tile-grid" data-guide="alchemy-pills">
            {!inventory.length && (
              <Action tone="secondary" size="compact" verb="玉瓶尚空 · 看丹方" onIntent={() => openSheet('alchemy:recipes')} />
            )}
            {inventory.map((p) => (
              <ItemTile
                key={p.id}
                name={bottleName(p, state.alchemy)}
                glyph={bottle(p)}
                badge={state.pills[p.id] ?? 0}
                onClick={() => openSheet(`alchemy:pill:${p.id}`)}
              />
            ))}
          </div>
        </SilkScroll>
      )}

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
          <SilkScroll
            sheetId={sheet}
            title={bottleName(selectedPill, state.alchemy)}
            eyebrow={`库存 ${qty} 枚`}
            purpose="choice"
            onClose={closeSheet}
            actions={
              <>
                <Action tone="secondary" size="compact" verb="返回玉瓶" onIntent={() => openSheet('alchemy:pills')} />
                {selectedPill.battleOnly ? (
                  <Action tone="battle" size="compact" verb="装入战备" onIntent={() => openSheet('alchemy:battle:0')} />
                ) : (
                  [1, 5].filter(n => n === 1 || qty >= n).map(n => (
                    <Action
                      key={n}
                      tone={n === 1 ? 'battle' : 'secondary'}
                      size="compact"
                      verb={n === 1 ? '服用' : '服用 ×5'}
                      state={qty < n || trial?.rules.forbidPills ? 'disabled' : 'idle'}
                      onIntent={() => state.consumePill(selectedPill.id, n)}
                    />
                  ))
                )}
              </>
            }
          >
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              <SheetItem glyph={bottle(selectedPill)}>
                {selectedPill.battleOnly ? <CraftCueText kind="benefit">{selectedPill.description}</CraftCueText> : <PillEffects effect={singleFx} share={sharePct} />}
              </SheetItem>
              {singleFx && singleFx.uncappedScaledBonus > 0 && (
                <p className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                  {singleFx.remainingAllowance > 0
                    ? `本境加速余量 ${formatNumber(singleFx.remainingAllowance)}${combinedStock > 0 ? ` · 含合炼上品 ${combinedStock} 枚（本境 0.5%）` : ''}`
                    : '本境加速已满，只计基础药力、神识和丹毒。'}
                </p>
              )}
              {trial?.rules.forbidPills && <OneLine kind="risk" value="绝丹证道 · 禁服丹药" />}
              {medicineBonus > 1 && <OneLine kind="progress" value={`永久药效 +${Math.round((medicineBonus - 1) * 100)}%`} />}
              {hasSurplusOps && (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  <span className="wd-t2 wd-num">余丹化用 · 保留 20 枚（可用 {surplusCount} 枚）</span>
                  {surplusCount > 0 && (
                    <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                      <Action
                        tone="secondary"
                        size="compact"
                        verb="十丹合一"
                        price={`耗 15 神识${fine && fine.totalQi > 0 ? ` · +${formatNumber(fine.totalQi)}` : ''}`}
                        state={!combinePills(state, selectedPill.id) ? 'disabled' : 'idle'}
                        onIntent={() => state.combineBasePills(selectedPill.id)}
                      />
                      {fireUnlocked && battleFusion && (
                        <Action
                          tone="secondary"
                          size="compact"
                          verb={`凝成${PILL_MAP[battleFusion].name}`}
                          price="耗 10 丹、15 神识"
                          state={!combinePills(state, selectedPill.id, battleFusion) ? 'disabled' : 'idle'}
                          onIntent={() => state.combineBasePills(selectedPill.id, battleFusion)}
                        />
                      )}
                      <Action
                        tone="secondary"
                        size="compact"
                        verb="丹气反哺"
                        price={refineTemperDelta > 0 ? `淬体 +${formatNumber(refineTemperDelta)}` : '余丹化灵'}
                        state={!refinePreview ? 'disabled' : 'idle'}
                        onIntent={() => state.refineBasePills(selectedPill.id)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'alchemy:fires' && (
        <SilkScroll
          sheetId="alchemy:fires"
          title="异火匣"
          purpose="choice"
          onClose={closeSheet}
          actions={
            state.spiritFire
              ? <Action tone="secondary" size="compact" verb="收起炉火" onIntent={() => changeFlame(null)} />
              : <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <div className="wd-life-tile-grid" data-guide="alchemy-fires">
              {(Object.keys(SPIRIT_FIRES) as SpiritFireId[]).map(id => {
                const item = SPIRIT_FIRES[id];
                const owned = state.spiritFires.includes(id);
                return (
                  <ItemTile
                    key={id}
                    name={item.name}
                    short={item.short}
                    glyph={{ kind: 'hearth', tone: owned ? 'violet' : 'gold' }}
                    badge={id === fire ? '在炉' : owned ? '已得' : '未见'}
                    onClick={() => openSheet(`alchemy:fire:${id}`)}
                  />
                );
              })}
            </div>
            {!fireUnlocked && <DaoGate id="alchemy_sage" tier={2} />}
          </div>
        </SilkScroll>
      )}

      {sheet && fireId && inspectedFire && (
        <SilkScroll
          sheetId={sheet}
          title={inspectedFire.name}
          eyebrow={inspectedFire.hint}
          purpose="confirm"
          onClose={closeSheet}
          actions={
            fireUnlocked && state.spiritFires.includes(fireId)
              ? <Action tone="battle" size="compact" verb="引火入炉" onIntent={() => changeFlame(fireId)} />
              : <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}>
              <CraftCueText kind="benefit">{inspectedFire.effect}</CraftCueText>
            </SheetItem>
            {!fireUnlocked && <DaoGate id="alchemy_sage" tier={2} />}
            {batch && <p className="wd-t2" style={{ margin: 0 }}>此炉已定火候，下炉起用。</p>}
          </div>
        </SilkScroll>
      )}

      {sheet && slotIndex !== null && (
        <SilkScroll
          sheetId={sheet}
          title={`战备丹位 ${slotIndex + 1}`}
          purpose="choice"
          onClose={closeSheet}
          actions={
            state.battlePillSlots[slotIndex]
              ? <Action tone="secondary" size="compact" verb="卸下此丹" onIntent={() => { if (state.setBattlePill(slotIndex, null)) closeSheet(); }} />
              : <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <p className="wd-t2" style={{ margin: 0 }}>登塔或上擂台时，各丹位耗 1 枚。同效取强。</p>
            <div className="wd-life-tile-grid" data-guide={slotIndex === 0 ? 'alchemy-battle-0' : undefined} tabIndex={-1}>
              {battleStock.length ? battleStock.map(p => (
                <ItemTile
                  key={p.id}
                  name={p.name}
                  glyph={bottle(p)}
                  badge={state.pills[p.id]}
                  title={p.description}
                  marked={state.battlePillSlots[slotIndex] === p.id ? 'active' : undefined}
                  disabled={!fireUnlocked}
                  onClick={() => { if (state.setBattlePill(slotIndex, p.id)) closeSheet(); }}
                />
              )) : (
                <Action tone="secondary" size="compact" verb="尚无战备丹 · 看丹方" onIntent={() => openSheet('alchemy:recipes')} />
              )}
            </div>
            {!fireUnlocked && <DaoGate id="alchemy_sage" tier={2} />}
          </div>
        </SilkScroll>
      )}

      {sheet === 'alchemy:settings' && (
        <SilkScroll
          sheetId="alchemy:settings"
          title="炉务"
          eyebrow={`下炉 · ${recipe.name} · ${inputs}`}
          purpose="choice"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <FlamePicker mode={state.alchemy.fireMode} onChange={turnFire} guide />
            <FireReading plan={nextPlan} />
            {batch && <p className="wd-t2" style={{ margin: 0 }}>炉中火候已定，换火只改下一炉。</p>}
            <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }} role="group" aria-label="丹炉照料">
              <WarmOrder secondary />
              <Action tone="secondary" size="compact" verb={`留草 ${reserve} 株`} dataAttrs={{ 'data-kiln': 'reserve' }} onIntent={() => openSheet('alchemy:reserve')} />
              <Action tone="secondary" size="compact" verb={mark ? '改方' : '题方'} dataAttrs={{ 'data-kiln': 'inscribe' }} onIntent={() => openSheet('alchemy:inscribe')} />
            </div>
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>{autoHint}</p>
            {state.alchemy.autoCraft && !autoWarmAvailable && (
              <OneLine kind="risk" value={`续炉暂停 · 请用文火和普通丹方${fire ? '，并收起异火' : ''}。`} />
            )}
            <p className="wd-t2 wd-num" style={{ margin: 0 }}>
              有效丹毒 {formatNumber(effectiveToxicity(state.pillToxicity, stats.lawRules?.toxinThreshold))} · 毒伤 ×{stats.poisonDamageMultiplier.toFixed(2)}
            </p>
            <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
              {canTry && !experiments && <Action tone="secondary" size="compact" verb="两味试药" onIntent={() => openSheet('alchemy:experiment')} />}
              {fireUnlocked && !advanced && (
                <>
                  <Action tone="secondary" size="compact" verb="异火纳炉" onIntent={() => openSheet('alchemy:fires')} />
                  {state.battlePillSlots.map((_, i) => (
                    <Action key={i} tone="secondary" size="compact" verb={`战备丹位 ${i + 1}`} onIntent={() => openSheet(`alchemy:battle:${i}`)} />
                  ))}
                </>
              )}
            </div>
            <JadeControl kind="disclosure" label="炼丹要诀 · 怎样炼出上品？">
              <div style={{ display: 'grid', gap: 6 }} className="wd-t2">
                <p style={{ margin: 0 }}>
                  炉温达到 {SUPPRESSION_THRESHOLD} 时点炉心压炉，耗 {suppressionCost(nextPlan)} 神识，压成 {2 + (destiny?.bonusPills ?? 0)} 枚。早压未必出上品。
                </p>
                <p style={{ margin: 0 }}>温炉不会炸炉。接火手炼后，原药不退，重新计时。</p>
                {advanced && alchemyTrialUnlocked(state) && <p style={{ margin: 0 }}>遇异变丹劫，改看进度尺；务必在金窗内亲手镇焰。</p>}
                {nextPlan.corrupted && <p style={{ margin: 0 }}>魔火或水克火会使炸炉留下淬煞废丹。</p>}
                {hasFurnaceClone(state) && <p style={{ margin: 0 }}>分身代管时消耗本体神识压炉。</p>}
              </div>
            </JadeControl>
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
