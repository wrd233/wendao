import { BATTLE_PILL_CONDENSATION } from '../../data/pills';
import { basePillSurplus, combinePills, refinePills } from '../../engine/sinkEngine';
import { inkSynth } from '../../audio/inkSynth';
import { DaoGate } from '../layout/SingularityEntry';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, alchemyTrialUnlocked } from '../../engine/progressionUnlocks';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, FlaskConical, Flame, Leaf, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { SPIRIT_FIRES, type SpiritFireId } from '../../data/alchemyDepth';
import { CODEX_MAP } from '../../data/codex';
import { destinyBonuses } from '../../data/destinies';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { CRAFTABLE_PILLS, FIRE_MODES, HIDDEN_PILLS, PILLS, PILL_MAP } from '../../data/pills';
import { furnaceStock, warmSeconds, alchemyMaterials, alchemyPlan, alchemyPrivileges, canAutoWarm, canExperiment, canSuppress, evaluatePillConsume, furnaceDanger, inFurnaceWindow, hasIngredients, isKnownRecipe, suppressionCost, SUPPRESSION_THRESHOLD } from '../../engine/alchemyEngine';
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
import { BronzeFurnace, furnaceHeatStage } from '../visuals/BronzeFurnace';
import { CueText } from '../visuals/CueText';
import { herbGlyph, InkGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const FIRE_LABELS: Record<FireMode, string> = { gentle: '文火', fierce: '武火', demonic: '魔火' };
const bottle = (pill: PillConfig): GlyphSpec => ({
  kind: 'bottle',
  tone: pill.isWaste || pill.baseToxicity >= 45 ? 'violet' : pill.effects.spiritGain ? 'frost' : 'gold',
});

export function AlchemyPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet, navigateTo } = useSceneUi();
  const trial = activePracticeTrial(state);
  const privileges = alchemyPrivileges(state);
  const medicineBonus = pillMultiplier(state);
  const [first, setFirst] = useState('green_spirit_grass');
  const [second, setSecond] = useState('green_spirit_grass');
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slotPulse, setSlotPulse] = useState<{ slot: 0 | 1; seq: number } | null>(null);
  const [suppressFx, setSuppressFx] = useState<{ seq: number; text: string } | null>(null);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
  }, []);
  const known = CRAFTABLE_PILLS.filter((candidate) => isKnownRecipe(candidate, state.learnedRecipes));
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
  const batch = state.alchemy.batch;
  const destiny = destinyBonuses(state);
  const danger = batch ? furnaceDanger(batch) : 0;
  const suppressionThreshold = SUPPRESSION_THRESHOLD - stats.suppressionHeatRelief;
  const goldenWindow = !!batch && inFurnaceWindow(batch, stats.suppressionHeatRelief);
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
  const battleFusion = selectedPill && BATTLE_PILL_CONDENSATION[selectedPill.id];
  const carriedRecipe = state.daoClues.find(({ dao, recipeId, verified }) => dao === 'alchemy_sage' && recipeId && !verified)?.recipeId;
  const clueRecipes = experiments ? HIDDEN_PILLS : HIDDEN_PILLS.filter(({ id }) => id === carriedRecipe);
  const heatStage = furnaceHeatStage(!!batch, danger, suppressionThreshold, goldenWindow);
  const stock = furnaceStock(recipe, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials);
  const autoRunning = state.alchemy.autoCraft && autoWarmAvailable;

  const brew = state.logs.find(log => log.kind === 'alchemy');
  const recent = brew && Date.now() - brew.timestamp < 3800 ? brew.text : null;
  const inputs = alchemyMaterials(recipe, privileges.saveHerb, fire, privileges.deepMaterials)
    .map(([id, qty]) => HERB_MAP[id].name + ' ×' + qty).join(' · ');

  function handleSuppress() {
    if (!pressureReady || !batch) return;
    const prevPills = { ...useGameStore.getState().pills };
    const wasMutation = !!batch.mutationTrial;
    state.suppressFurnaceWithSpirit();
    const after = useGameStore.getState();
    if (!after.alchemy.batch) {
      let gainedName = '';
      let gainedQty = 0;
      for (const [id, countAfter] of Object.entries(after.pills)) {
        const diff = (countAfter ?? 0) - (prevPills[id] ?? 0);
        if (diff > 0) {
          gainedName = PILL_MAP[id]?.name ?? '';
          gainedQty = diff;
          break;
        }
      }
      const text = gainedName
        ? `✦ ${wasMutation ? '异变镇成' : '镇焰成功'} · ${gainedName} ×${gainedQty}`
        : '✦ 镇焰成功 · 上品成丹';
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      setSuppressFx({ seq: Date.now(), text });
      suppressTimerRef.current = window.setTimeout(() => {
        setSuppressFx(null);
        suppressTimerRef.current = null;
      }, 1700);
    }
  }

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
        <div className={`furnace-altar ${goldenWindow ? 'furnace-danger' : ''} ${windowFlash}`} data-heat={heatStage} data-guide="furnace" tabIndex={-1}>
          <div className="furnace-glade">
            <div className="furnace-vessel-stage">
              {batch && <svg className="brew-orbit" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="47" pathLength="100" strokeDasharray={`${100*batch.elapsedSec/batch.durationSec} 100`}/>
              </svg>}
              <BronzeFurnace
                fire={preview.fireMode}
                burning={!!batch}
                windowOpen={goldenWindow}
                flame={furnaceFire?.hue}
                danger={danger}
                threshold={suppressionThreshold}
              />
              {suppressFx && <span key={`ring-${suppressFx.seq}`} className="furnace-suppress-ring" aria-hidden="true" />}
              {suppressFx && (
                <div key={`echo-${suppressFx.seq}`} className="furnace-suppress-echo" role="status" aria-live="polite">
                  {suppressFx.text}
                </div>
              )}
            </div>
            {fireUnlocked && <div className="furnace-v5-slots" aria-label="炉旁战备">
              <ItemTile
                name={fireConfig?.name ?? '异火槽'}
                short={fireConfig?.short ?? '异火'}
                glyph={{ kind: 'hearth', tone: fire ? 'violet' : 'gold' }}
                badge={fire ? '在炉' : '空'}
                className={fire ? 'is-slot-lit is-fire-slot' : 'is-slot-empty'}
                onClick={() => openSheet('alchemy:fires')}
              />
              {state.battlePillSlots.map((id, index) => (
                <ItemTile
                  key={index}
                  name={id ? PILL_MAP[id].name : `战备丹位 ${index + 1}`}
                  short={id ? PILL_MAP[id].name.replace(/^.*·/, '').slice(0, 2) : `丹位 ${index + 1}`}
                  glyph={{ kind: 'bottle', tone: id ? 'jade' : 'gold' }}
                  badge={id ? state.pills[id] ?? 0 : '空'}
                  className={id ? 'is-slot-lit is-pill-slot' : 'is-slot-empty'}
                  onClick={() => openSheet(`alchemy:battle:${index}`)}
                />
              ))}
            </div>}
          </div>
          <div className="furnace-altar-control">
            <div className="brew-result" role="status">
              {batch?.autoWarm ? '转手炼沿用炉中药，重新计时并停续炉' : recent && !suppressFx ? recent :
                state.alchemy.autoCraft && !autoWarmAvailable && !batch ? '续炉需普通丹方、文火且不装异火' : batch ? (goldenWindow ? '此刻压炉 · 有望双丹' : '看炉火入金，再压炉') : '投药 · ' + inputs}
            </div>
            <div className="furnace-label">
              <strong>{batch?.experiment ? '试药中' : batch ? PILL_MAP[batch.recipeId].name : recipe.name}</strong>
              {batch && <span className={`ink-tag ${goldenWindow ? 'ink-tag-gold' : ''}`}>{goldenWindow ? '黄金窗口' : `${Math.ceil(batch.durationSec - batch.elapsedSec)} 秒`}</span>}
            </div>
            <div className="furnace-reserve">
              {stock.missing.length ? <button className="ink-action" onClick={() => navigateTo('cave')}>
                缺{stock.missing.map(([id,need]) => HERB_MAP[id].name + ' ×' + (need-(state.herbs[id] ?? 0))).join('、')} · 去灵田</button>
                : <span>{Number.isFinite(stock.batches) ? `余药够 ${stock.batches} 炉` : '主药可复用'} · {autoRunning
                  ? `在线续炉 ${Math.ceil(warmSeconds(stats.furnaceSpeed))} 秒` : `压炉耗 ${suppressionCost(preview)} 神识`}</span>}
            </div>
            <div className="furnace-gauge" role="progressbar" aria-label="丹炉波动" aria-valuenow={Math.round(danger)}>
              <div style={{ width: `${danger}%` }} /><span style={{ left: `${suppressionThreshold}%` }} />
            </div>
            <div className="scene-tool-row furnace-actions">
              <button
                type="button"
                className={`ink-action furnace-auto-btn ${autoRunning ? 'is-auto-running' : state.alchemy.autoCraft ? 'is-auto-paused' : ''}`}
                aria-pressed={state.alchemy.autoCraft}
                onClick={state.toggleAutoCraft}
              >
                {autoRunning ? <span className="furnace-auto-dot" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
                {state.alchemy.autoCraft ? autoWarmAvailable ? stock.missing.length ? '续炉待药' : '自动续炉' : '续炉暂停' : '耗药续炉'}
              </button>
              <button className="ink-primary furnace-start-btn" disabled={!!batch && !batch.autoWarm} data-guide="furnace-start"
                onClick={() => batch?.autoWarm || hasIngredients(recipe, state.herbs, privileges.saveHerb, fire, privileges.deepMaterials) ? state.craftPillNow() : openSheet('alchemy:recipes')}>
                <Flame size={15} aria-hidden="true" />{batch?.autoWarm ? '转手炼' : '投药开炉'}
              </button>
              <button className={`ink-action furnace-suppress-btn ${pressureReady ? 'furnace-qte glow-gold-ready' : ''}`} data-guide="furnace-suppress"
                disabled={!pressureReady} onClick={handleSuppress}
                title={`消耗 ${suppressionCost(preview)} 神识`}><ShieldAlert size={15} aria-hidden="true" />{batch?.mutationTrial ? '亲手镇焰' : goldenWindow && !pressureReady ? '神识不足' : `压炉 · ${suppressionCost(preview)} 神识`}</button>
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
      {sheet && selectedRecipe && (() => {
        const plainFx = !selectedRecipe.battleOnly ? evaluatePillConsume(state, selectedRecipe.id, 1, { ignoreInventory: true }) : null;
        const fineId = `${selectedRecipe.id}_fine`;
        const fineFx = !selectedRecipe.battleOnly && PILL_MAP[fineId]
          ? evaluatePillConsume({ ...state, combinedFinePills: { ...state.combinedFinePills, [fineId]: 0 } }, fineId, 1, { ignoreInventory: true })
          : null;
        return (
          <InkSheet id={sheet} title={selectedRecipe.name} eyebrow="丹方">
            <SheetItem glyph={bottle(selectedRecipe)}><p>{selectedRecipe.description}</p></SheetItem>
            {plainFx && (plainFx.totalQi > 0 || plainFx.totalSpirit > 0 || plainFx.toxicityDelta !== 0) && (
              <dl className="sheet-metrics">
                {plainFx.totalQi > 0 && (
                  <div>
                    <dt>普通灵气</dt>
                    <dd className="num-tabular">+{formatNumber(plainFx.totalQi)}</dd>
                  </div>
                )}
                {fineFx && fineFx.totalQi > 0 && (
                  <div>
                    <dt>手压上品</dt>
                    <dd className="num-tabular">+{formatNumber(fineFx.totalQi)}</dd>
                  </div>
                )}
                {plainFx.totalSpirit > 0 && (
                  <div>
                    <dt>神识</dt>
                    <dd className="num-tabular">+{formatNumber(plainFx.totalSpirit)}</dd>
                  </div>
                )}
                {plainFx.toxicityDelta !== 0 && (
                  <div>
                    <dt>丹毒</dt>
                    <dd className="num-tabular">{plainFx.toxicityDelta > 0 ? `+${Math.round(plainFx.toxicityDelta)}` : Math.round(plainFx.toxicityDelta)}</dd>
                  </div>
                )}
              </dl>
            )}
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
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:experiment' && experiments && (() => {
        const ownedHerbs = HERBS.filter((herb) => (state.herbs[herb.id] ?? 0) > 0);
        const slots = [
          { label: '第一味', value: first },
          { label: '第二味', value: second },
        ] as const;
        function pickHerb(herbId: string) {
          const targetSlot = activeSlot;
          if (targetSlot === 0) setFirst(herbId);
          else setSecond(herbId);
          inkSynth.playChime(3);
          setSlotPulse((prev) => ({ slot: targetSlot, seq: (prev?.seq ?? 0) + 1 }));
          setActiveSlot(targetSlot === 0 ? 1 : 0);
        }
        return (
          <InkSheet id="alchemy:experiment" title="两味试药" eyebrow="轻点下方灵草依次入炉">
            <div className="experiment-slots" role="group" aria-label="试药双槽">
              {slots.map((slot, index) => {
                const idx = index as 0 | 1;
                const herb = HERB_MAP[slot.value];
                const isActive = activeSlot === idx;
                const pulsing = slotPulse?.slot === idx ? slotPulse.seq : 0;
                return (
                  <button
                    key={slot.label}
                    type="button"
                    data-guide={idx === 0 ? 'alchemy-experiment' : undefined}
                    aria-pressed={isActive}
                    className={`experiment-slot-card ${isActive ? 'is-active-slot' : ''}`}
                    onClick={() => setActiveSlot(idx)}
                  >
                    <span className="experiment-slot-head">
                      <span>{slot.label}</span>
                      {isActive && <em>挑选此味</em>}
                    </span>
                    <span key={pulsing} className={`experiment-slot-body ${pulsing ? 'is-pulsing' : ''}`}>
                      <InkGlyph {...herbGlyph(herb)} />
                      <strong>{herb.name}</strong>
                      <b className="experiment-slot-stock num-tabular">存 {state.herbs[slot.value] ?? 0}</b>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="herb-picker-section">
              <div className="herb-picker-head">
                <span>库存灵草</span>
                <small>点选填入{activeSlot === 0 ? '第一味' : '第二味'}</small>
              </div>
              {ownedHerbs.length > 0 ? (
                <div className="herb-picker-strip" role="group" aria-label="挑选灵草" data-local-scroll>
                  {ownedHerbs.map((herb) => {
                    const selectedInCurrent = (activeSlot === 0 ? first : second) === herb.id;
                    const selectedInEither = first === herb.id || second === herb.id;
                    return (
                      <button
                        key={herb.id}
                        type="button"
                        className={`herb-picker-card ${selectedInCurrent ? 'is-current' : selectedInEither ? 'is-used' : ''}`}
                        data-rank={herb.rarity}
                        onClick={() => pickHerb(herb.id)}
                        aria-label={`选入${herb.name}，库存 ${state.herbs[herb.id]}`}
                      >
                        <span className="herb-picker-badge num-tabular">{state.herbs[herb.id]}</span>
                        <InkGlyph {...herbGlyph(herb)} />
                        <span className="herb-picker-name">{herb.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="ink-caption">囊中尚无灵草，可先往洞府灵田采收。</p>
              )}
            </div>

            <div className="sheet-actions">
              {batch?.autoWarm && state.alchemy.autoCraft && <button type="button" className="ink-action" onClick={state.toggleAutoCraft}>停止续炉</button>}
              <button type="button" className="ink-primary" disabled={!!batch || !canExperiment(state.herbs, first, second, privileges.protectMainHerb)}
                onClick={() => { state.experimentPill(first, second); closeSheet(); }}>投两味灵草</button>
              <button type="button" className="ink-action" onClick={() => openSheet('alchemy:clues')}>残卷线索 {state.learnedRecipes.length}/{HIDDEN_PILLS.length}</button>
            </div>
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:clues' && <InkSheet id="alchemy:clues" title="残卷线索">
        {experiments && <p>可投两株同种灵草。成丹后，古方永久收录。</p>}
        <ul className="sheet-list" data-guide="alchemy-clues">{clueRecipes.map((pill) => {
          const learned = state.learnedRecipes.includes(pill.id);
          const hasClue = state.daoClues.some((c) => c.dao === 'alchemy_sage' && c.source !== 'alchemy' && (!c.recipeId || c.recipeId === pill.id));
          const herbs = Object.keys(pill.ingredients).map((id) => `「${HERB_MAP[id].name}」`).join('与');
          return (
            <li key={pill.id}>
              <div>
                {learned ? `✓ ${pill.name}` : pill.hidden!.hint}
                {pill.id === carriedRecipe && <small className="ink-tag ink-tag-jade">承证暗语</small>}
              </div>
              {!learned && (
                <p className="dao-clue-plain">
                  解签：<CueText text={hasClue
                    ? `在【两味试药】依次投入${herbs}，再点【投两味灵草】`
                    : '在【两味试药】试投契合暗语的两味灵草（采药/闯塔/游历得残方线索后显明药材）'} />
                </p>
              )}
            </li>
          );
        })}</ul>
        {experiments ? <button className="ink-action justify-self-start" onClick={() => openSheet('alchemy:experiment')}>回到试药</button>
          : <DaoGate id="alchemy_sage" tier={1} />}
      </InkSheet>}
      {sheet === 'alchemy:pills' && <InkSheet id="alchemy:pills" title="丹药玉瓶">
        <div className="tile-grid" data-guide="alchemy-pills">
          {inventory.map((pill) => (
            <ItemTile key={pill.id} name={pill.name} glyph={bottle(pill)} badge={state.pills[pill.id] ?? 0}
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
        const combinedFinePreview = hasSurplusOps
          ? evaluatePillConsume(
              { ...state, combinedFinePills: { ...state.combinedFinePills, [`${selectedPill.id}_fine`]: 1 } },
              `${selectedPill.id}_fine`,
              1,
              { ignoreInventory: true },
            )
          : null;
        const activeShare = singleFx ? (singleFx.combinedUsed > 0 ? singleFx.combinedShare : singleFx.manualShare) : 0;
        const sharePct = activeShare > 0 ? `${Number((activeShare * 100).toFixed(2))}% 本境` : '';
        return (
          <InkSheet id={sheet} title={selectedPill.name} eyebrow={`库存 ${qty} 枚`}>
            <SheetItem glyph={bottle(selectedPill)}><p>{selectedPill.description}</p></SheetItem>
            {singleFx && (singleFx.totalQi > 0 || singleFx.totalSpirit > 0 || singleFx.toxicityDelta !== 0) && (
              <dl className="sheet-metrics">
                {singleFx.totalQi > 0 && (
                  <div>
                    <dt>单枚灵气</dt>
                    <dd className="num-tabular">
                      +{formatNumber(singleFx.totalQi)}
                      {sharePct && singleFx.scaledBonus > 0 ? `（${sharePct}）` : ''}
                    </dd>
                  </div>
                )}
                {singleFx.totalSpirit > 0 && (
                  <div>
                    <dt>单枚神识</dt>
                    <dd className="num-tabular">+{formatNumber(singleFx.totalSpirit)}</dd>
                  </div>
                )}
                {singleFx.toxicityDelta !== 0 && (
                  <div>
                    <dt>单枚丹毒</dt>
                    <dd className="num-tabular">{singleFx.toxicityDelta > 0 ? `+${Math.round(singleFx.toxicityDelta)}` : Math.round(singleFx.toxicityDelta)}</dd>
                  </div>
                )}
              </dl>
            )}
            {singleFx && singleFx.uncappedScaledBonus > 0 && (
              <p className="ink-caption num-tabular">
                {singleFx.remainingAllowance > 0
                  ? `本境丹药/光阴加速余量 ${formatNumber(singleFx.remainingAllowance)}${combinedStock > 0 ? ` · 含十丹合炼 ${combinedStock} 枚（0.5% 本境）` : ''}`
                  : '本境丹药/光阴加速余量已满，继续吞服仅计基础药力与神识/丹毒。'}
              </p>
            )}
            {trial?.rules.forbidPills && <p className="ink-tag ink-tag-gold">绝丹证道 · 禁服丹药</p>}
            {medicineBonus > 1 && <p>永久丹药药效 +{Math.round((medicineBonus - 1) * 100)}%</p>}

            <div className="pill-action-group">
              <div className="pill-group-head"><span>常规服用</span></div>
              <div className="sheet-actions">
                {selectedPill.battleOnly ?
                  fireUnlocked && <button type="button" className="ink-primary" onClick={() => openSheet('alchemy:battle:0')}>装入战备</button> :
                  <button type="button" className="ink-primary" disabled={qty <= 0 || trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id)}>服用</button>}
                {!selectedPill.battleOnly && qty >= 5 && (
                  <button type="button" className="ink-action" disabled={trial?.rules.forbidPills} onClick={() => state.consumePill(selectedPill.id, 5)}>服用 ×5</button>
                )}
                <button type="button" className="ink-action" onClick={() => openSheet('alchemy:pills')}>返回玉瓶</button>
              </div>
            </div>

            {hasSurplusOps && (
              <div className="pill-surplus-group">
                <div className="pill-group-head num-tabular">
                  <span>余丹化用 · 保留 20 枚</span>
                  <em>可化用 {surplusCount} 枚</em>
                </div>
                <div className="pill-surplus-actions">
                  <button
                    type="button"
                    className="ink-action pill-surplus-btn"
                    disabled={!combinePills(state, selectedPill.id)}
                    onClick={() => state.combineBasePills(selectedPill.id)}
                  >
                    <strong>十丹合一</strong>
                    <small className="num-tabular">
                      {combinedFinePreview && combinedFinePreview.totalQi > 0
                        ? `15 神识 · 上品 +${formatNumber(combinedFinePreview.totalQi)}`
                        : '15 神识 · 上品丹'}
                    </small>
                  </button>
                  {fireUnlocked && battleFusion && (
                    <button
                      type="button"
                      className="ink-action pill-surplus-btn"
                      disabled={!combinePills(state, selectedPill.id, battleFusion)}
                      onClick={() => state.combineBasePills(selectedPill.id, battleFusion)}
                    >
                      <strong>凝成{PILL_MAP[battleFusion].name}</strong>
                      <small>15 神识 · 战备丹</small>
                    </button>
                  )}
                  <button
                    type="button"
                    className="ink-action pill-surplus-btn"
                    disabled={!!trial?.rules.forbidPills || !surplusCount}
                    onClick={() => state.refineBasePills(selectedPill.id)}
                  >
                    <strong>丹气反哺</strong>
                    <small className="num-tabular">{refineTemperDelta > 0 ? `淬体 +${formatNumber(refineTemperDelta)}` : '余丹化灵'}</small>
                  </button>
                </div>
              </div>
            )}
          </InkSheet>
        );
      })()}
      {sheet === 'alchemy:fires' && <InkSheet id="alchemy:fires" title="异火匣">
        {fireUnlocked ? <>
          <div className="tile-grid" data-guide="alchemy-fires">
            {(Object.keys(SPIRIT_FIRES) as SpiritFireId[]).map((id) => {
              const item = SPIRIT_FIRES[id];
              const owned = state.spiritFires.includes(id);
              return <ItemTile key={id} name={item.name} short={item.short} glyph={{ kind: 'hearth', tone: owned ? 'violet' : 'gold' }}
                className={owned ? undefined : 'v5-veiled-item'} badge={id === fire ? '在炉' : owned ? '已得' : '未见'} onClick={() => openSheet(`alchemy:fire:${id}`)} />;
            })}
          </div>
          {fire && <button className="ink-action" onClick={() => { state.setSpiritFire(null); closeSheet(); }}>收起炉火</button>}
        </> : <div data-guide="alchemy-fires"><p>破丹道二阶后开启异火纳炉与双战备丹位。</p><DaoGate id="alchemy_sage" tier={2} /></div>}
      </InkSheet>}
      {sheet && fireUnlocked && fireId && inspectedFire && <InkSheet id={sheet} title={inspectedFire.name} eyebrow={inspectedFire.hint}>
        <SheetItem glyph={{ kind: 'hearth', tone: 'violet' }}><p>{inspectedFire.effect}</p></SheetItem>
        {state.spiritFires.includes(fireId) && <button className="ink-primary" onClick={() => { state.setSpiritFire(fireId); closeSheet(); }}>引火入炉</button>}
        {batch && <p>此炉已定火候，下炉起用。</p>}
      </InkSheet>}
      {sheet && fireUnlocked && slotIndex !== null && <InkSheet id={sheet} title={`战备丹位 ${slotIndex + 1}`}>
        <p>登塔或上擂台时，各丹位耗用一枚。相同药效取较强者。</p>
        <div className="tile-grid" data-guide={slotIndex === 0 ? 'alchemy-battle-0' : undefined}>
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
          : state.realmIndex >= 4 && !alchemyTrialUnlocked(state) ? <DaoGate id="alchemy_sage" tier={3} /> : null}
      </InkSheet>}
    </SceneFrame>
  );
}
