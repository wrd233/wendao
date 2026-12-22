import {JadePopover} from '../gameUi';
import {journey} from '../journeySession';
import { useOpening, patchOpening } from '../opening';
import { trialFor, TrialReading, useTrial } from './tower/Trial';
import { inkSynth } from '../../audio/inkSynth';
import { WeaponHall } from './WeaponHall';
import { comboMechanism, mechanismSummary, relicKey, setMechanism } from '../../engine/gearMechanisms';
import { BuildRibbon, firstTry, MechanismChange, MechanismDetails, RelicSignature, TechniqueSignature } from './tower/BuildRibbon';
import { Armament } from '../visuals/Armament';
import { SwordArtsSheet } from './SwordArtsSheet';
import { swordDisclosure } from '../../engine/cultivationDisclosure';
import { RichRuleText } from '../glossary/RichRuleText';
import { SINK_CURVES } from '../../data/balance';
import { sinkLevelCost } from '../../engine/sinkEngine';
import { LevelSinkSheet } from '../layout/RetreatActions';
import { DaoGate } from '../layout/SingularityEntry';
import { COMBAT_FORMS, relicCombatForm, resolveCombatForm } from '../../engine/combat/combatForm';
import { gearCombosUnlocked, gearRefiningUnlocked, gearReforgeUnlocked, gearFourPiecesUnlocked, natalSlotUnlocked } from '../../engine/progressionUnlocks';
import { lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { BookOpen, Compass, Eye, Flame, Gem, Lock, Plus, ScrollText, Sparkles, Sword, Unlock, Zap } from 'lucide-react';
import { MAX_ITEM_REFINE, MAX_ITEM_STARS, TECHNIQUE_TREASURE_RARITIES } from '../../data/gacha';
import {
  CORE_TECHNIQUE_SECRETS,
  GEAR_FOCUS_PATHS,
  NATAL_FORGE_TIERS,
  REFORGE_AFFIXES,
  REFORGE_GRADES,
  TECHNIQUE_COMBOS,
  activeTechniqueCombos,
  affixValue,
  type RelicAffixes,
} from '../../data/gearDepth';
import {
  EQUIPMENT_SLOTS,
  GEAR_SETS,
  LEGENDARY_EFFECTS,
  type EquipmentSlot,
  type GearSetId,
  type RelicSlot,
} from '../../data/gearSets';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { RELICS, RELIC_MAP, TECHNIQUES, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import {
  canDissolveRelic,
  canLockAffix,
  effectiveNatalForgeTier,
  gearFocusSummary,
  idleMinorRelics,
  natalForgeTier, natalIdleResonanceCount, natalSpiritCombat,
  natalUpgradeCost, natalUpgradeUnlocked,
  immortalReforgeQuote, reforgeCost,
  relicDissolveEssence,
  techniqueDeduceCost,
  techniqueMasteryInfo,
} from '../../engine/gearDepthEngine';
import { equipmentTraining } from '../../engine/equipmentCollection';
import { BuildChanges, GearReadings } from './BuildChanges';
import { equipRelicSlot, activeGearSets, gearSlots, natalRelicBonus } from '../../engine/gearSetEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { activeRelicInscription, PHANTOM_STAGES, phantomStage, refineMultiplier } from '../../engine/phantomEngine';
import { canLearnTechnique, MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { techniqueSlots } from '../../engine/trialEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { CombatLedger } from '../layout/CombatLedger';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { ItemStars, ItemTile, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

const SLOT_LABEL: Record<EquipmentSlot, string> = {
  weapon: '主兵',
  armor: '法衣',
  artifact: '秘宝',
  ornament: '佩饰',
  natal: '本命',
};

const SLOT_UNLOCK_HINT: Record<EquipmentSlot, string> = {
  weapon: '炼气启',
  artifact: '炼气启',
  armor: '金丹启',
  ornament: '元婴启',
  natal: '剑道四阶启',
};

type RelicFilter = 'all' | RelicSlot | 'sets';

const RELIC_FILTERS: ReadonlyArray<{ id: RelicFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'weapon', label: '主兵' },
  { id: 'armor', label: '法衣' },
  { id: 'artifact', label: '秘宝' },
  { id: 'ornament', label: '佩饰' },
  { id: 'sets', label: '套装' },
];

const SET_SHORT_NAME: Record<GearSetId, string> = {
  qingming: '青冥', jiuyou: '万蛊', zhoutian: '太初', jiuxiao: '九霄', mingwang: '伏魔',
  danhuo: '丹火', tianji: '天机', shennian: '神念', taixu: '太虚',
};

const GEAR_SET_MAP = Object.fromEntries(GEAR_SETS.map((set) => [set.id, set]));

const PHANTOM_LADDER: ReadonlyArray<{ stage: 1 | 2 | 3 | 4; label: string; realm: string; effect: string }> = [
  { stage: 1, label: '一重·残影', realm: '炼气', effect: '15% 基础属性' },
  { stage: 2, label: '二重·凝形', realm: '筑基', effect: '40% 基础 + 星阶/首词条' },
  { stage: 3, label: '三重·灵醒', realm: '金丹', effect: '75% 基础 + 双词条/传奇/套装' },
  { stage: 4, label: '四重·真身', realm: '元婴', effect: '100% 全开 + 器灵/铭文/淬锋' },
];

const REFINE_UNSEAL_MARKS = [3, 6, 10] as const;

function StarPowerBanner({ stars, refinement, isRelic = false }: { stars: number; refinement: number; isRelic?: boolean }) {
  const current = Math.max(1, Math.min(MAX_ITEM_STARS, stars));
  const bonusPct = Math.round((itemStarMultiplier(current) - 1) * 100);
  const earlySteps = Number(refinement >= 3) + Number(refinement >= 6) + Number(refinement >= 10);
  return (
    <div className="star-power-card" data-max={current >= MAX_ITEM_STARS ? 'true' : undefined}>
      <div className="star-power-head">
        <ItemStars stars={current} max={MAX_ITEM_STARS} />
        <strong className="num-tabular">{bonusPct > 0 ? `效能 +${bonusPct}%` : '一星初成'}</strong>
      </div>
      {current === MAX_ITEM_STARS && (
        <div className="gf-refinement">
          <div className="num-tabular">
            淬锋 +{refinement}/{MAX_ITEM_REFINE} · <strong>威力 ×{refineMultiplier(refinement).toFixed(2)}</strong>
          </div>
          <p>{refinement === MAX_ITEM_REFINE ? '再得一件，可得天机碎片。' : '再得一件，可淬锋、得天机碎片。'}</p>
          {isRelic && (
            <div className="refine-unseal-strip">
              {REFINE_UNSEAL_MARKS.map((mark, idx) => (
                <span key={mark} className={`refine-mark-pill num-tabular ${refinement >= mark ? 'is-lit' : ''}`}>
                  +{mark} 解封 {idx + 1} 重
                </span>
              ))}
              {earlySteps > 0 && <small className="refine-early-note">已提前解封 {earlySteps} 重</small>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RelicSpiritRing({ name, exp, rarity }: { name: string; exp: number; rarity: keyof typeof RANK_NAMES }) {
  const level = relicSpiritLevel(exp);
  const percent = level >= MAX_RELIC_LEVEL ? 100 : ((exp - level ** 2 * 25) / ((2 * level + 1) * 25)) * 100;
  return (
    <div
      className="relic-spirit-ring"
      data-rarity={rarity}
      role="progressbar"
      aria-label={`${name}器灵`}
      aria-valuenow={Math.floor(percent)}
      aria-valuetext={`器灵 ${level} 阶`}
    >
      <svg viewBox="0 0 58 58" aria-hidden="true">
        <circle cx="29" cy="29" r="26" pathLength="100" className="relic-ring-stars" />
        <circle cx="29" cy="29" r="20" className="relic-ring-track" />
        <circle
          cx="29"
          cy="29"
          r="20"
          pathLength="100"
          transform="rotate(-90 29 29)"
          strokeDasharray={`${percent} 100`}
          className="relic-ring-fill"
        />
      </svg>
      <span>{level}<small>阶</small></span>
    </div>
  );
}

// The two comparisons each derive both outfits. Do not run those calculations
// on every clock tick while a closed disclosure is waiting for a tap.
function GearDisclosure({ className, label, children, reveal = false }: {
  className: string; label: string; children: ReactNode; reveal?: boolean;
}) {
  return reveal ? <>{children}</> : <JadePopover title={label} className={className}>{children}</JadePopover>;
}

const SwordPractice = lazy(() => import('../swordDeck/SwordDeck'));

export function GearPanel() {
  const [practice, setPractice] = useState(false);
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, back, navigateTo } = useSceneUi();
  useEffect(()=>{ journey.beginNavigation()('gear',guide?'guide':'chosen'); },[]);
  const disclosure = swordDisclosure(state);
  const seals = mechanismSummary(state);
  const suggestion = sheet === 'gear:seals' && !seals.stamps.length ? firstTry(state) : undefined;
  const canClimb = state.unlockedSystems.includes('combat');
  const climb = () => back?.label === '挑战' ? back.restore() : navigateTo('combat');
  const [tab, setTab] = useState<'relic' | 'technique'>('relic');
  const [libraryOpen, setLibraryOpen] = useState(!!state.trackedGearSetId);
  const incoming = useOpening().inspectId;
  useEffect(() => {
    if (!incoming) return;
    if (state.ownedRelics.includes(incoming) && state.ownedRelics.some(id=>RELIC_MAP[id]?.slot==='weapon')) {
      setLibraryOpen(false);
      return;
    }
    patchOpening({inspectId:undefined});
    if (state.ownedRelics.includes(incoming)) {
      setLibraryOpen(true);
      openSheet(`gear:relic:${incoming}`);
    }
  }, [incoming]);
  const hasWeapon = state.ownedRelics.some(id => RELIC_MAP[id].slot === 'weapon');
  const hall = !libraryOpen && hasWeapon;
  const trackedSetId = state.trackedGearSetId;
  const activeTracking = state.gearFocusPath === 'set' ? trackedSetId : null;
  const [relicFilter, setRelicFilter] = useState<RelicFilter>(activeTracking ? 'sets' : 'all');
  const [showUnobtained, setShowUnobtained] = useState(!!activeTracking);

  // The gallery stays light. Details and actual trials read live numbers.
  const cave = evaluateGameCave(state);
  const reserves = <span className="gf-stock num-tabular">
    <span><Gem size={13} aria-label="灵石" />{formatNumber(state.spiritStones)}</span>
    <span><Flame size={13} aria-hidden="true" />器魄 {formatNumber(state.relicEssence ?? 0)}</span>
    <span>剑池 {cave.swordPoolCount}</span>
  </span>;
  const focusSummary = sheet === 'gear:seals' ? gearFocusSummary(state) : null;
  const openSlots = gearSlots(state, state.trials.completed);
  const techniqueLimit = techniqueSlots(state);
  const inspectId = state.equippedRelics[0] ?? state.ownedRelics[0];
  const library = guide?.anchor === 'gear-inspect' ? 'relic' : tab;

  const setAndRefineUnlocked = gearRefiningUnlocked(state);
  const sets = activeGearSets(state);
  const showFour = disclosure.sets || sets.some(set => set.four || set.count >= 3) || guide?.anchor === 'gear-sets';
  // A guide (or a piece already being tracked) always has a real filter to land on.
  const setsVisible = setAndRefineUnlocked || showFour || relicFilter === 'sets' || !!sheet?.startsWith('gear:set:');

  useEffect(() => {
    if (guide?.course || guide?.anchor === 'forge-trial') setLibraryOpen(false);
    else if (guide && guide.anchor !== 'gear-inspect' && guide.anchor !== 'practice') setLibraryOpen(true);
    if (guide?.anchor === 'gear-sets') {
      setTab('relic');
      if (setsVisible) setRelicFilter('sets');
    } else if (guide?.anchor === 'gear-techniques') {
      setTab('technique');
    }
  }, [guide, setsVisible]);
  const featured = sets.find(set => set.four) ?? sets.find(set => set.two) ?? sets[0];
  const hasWildcard = state.equippedRelics.some((id) => activeRelicInscription(state, id)?.id === 'set_wildcard');
  const phantomBadge = (id: string) => state.phantomRelicIds.includes(id) ? '虚影 ' + phantomStage(state, id) + '/4' : undefined;
  const virtualSetSlot = state.realmIndex < 5 && gearFourPiecesUnlocked(state) && state.trials.completed.includes('lone_sword');
  const combos = gearCombosUnlocked(state) ? activeTechniqueCombos(state.equippedTechniques) : [];
  const showCombos = disclosure.combos || combos.length > 0;

  const selectedSet = sheet?.startsWith('gear:set:') ? GEAR_SET_MAP[sheet.slice('gear:set:'.length)] : undefined;
  const selectedCombo = TECHNIQUE_COMBOS.find(({ id }) => sheet === `gear:combo:${id}`);
  const relic = sheet?.startsWith('gear:relic:') ? RELIC_MAP[sheet.slice('gear:relic:'.length)] : undefined;
  const sameKind = relic && (state.relicLifetime?.items.filter(x=>x.species===relic.id && x.owner==='self' && x.phase!=='absent').length ?? 0)>1;
  const relicForm = relic && relicCombatForm(relic.id);
  const origin = relic && (relic.acquisition ?? (relic.sweepMinWave ? `扫荡锁妖塔第 ${relic.sweepMinWave} 层`
    : relic.dropWave ? `锁妖塔第 ${relic.dropWave} 层` : relic.id === 'relic_wooden_sword' ? '初入仙山时所得' : '问剑寻宝'));
  const relicNote = relic?.description?.replace(/^【[^】]+】/, '');
  const noteInFold = !!relic && !!relicKey(relic.id) && !!relicNote && relicNote.length > 18;
  const form = resolveCombatForm(state, sets).id;
  const formName = COMBAT_FORMS[form].name;
  const pendingRoll = state.pendingRelicRoll;
  const comparison = relic && pendingRoll?.relicId === relic.id ? pendingRoll.affixes : null;
  const canAccessReforge = !!relic && gearReforgeUnlocked(state, relic.id);
  const reforgePrice = relic && canAccessReforge ? reforgeCost(relic.id, state) : null;
  const immortalReforge = reforgePrice ? immortalReforgeQuote(state) : null;
  const canReforge = reforgePrice && state.spirit >= reforgePrice.spirit && state.spiritStones >= reforgePrice.stones;
  const technique = sheet?.startsWith('gear:technique:') ? TECHNIQUE_MAP[sheet.slice('gear:technique:'.length)] : undefined;

  const tracks = (item: typeof RELICS[number]) => activeTracking !== null && item.gearSet === activeTracking;
  const minorRelics = !hall || sheet === 'gear:dissolve-idle' ? idleMinorRelics(state, trackedSetId) : [];
  const minorEssence = minorRelics.reduce((sum, id) => sum + relicDissolveEssence(state, id), 0);

  const sortedRelics = hall || library !== 'relic' ? [] : [...RELICS].sort(
    (a, b) => Number(tracks(b)) - Number(tracks(a)) || Number(state.ownedRelics.includes(b.id)) - Number(state.ownedRelics.includes(a.id)),
  );
  const filteredRelics = sortedRelics.filter((item) => {
    if (relicFilter === 'sets') return !!item.gearSet;
    if (relicFilter !== 'all') return item.slot === relicFilter;
    return true;
  });
  const visibleRelics = showUnobtained
    ? filteredRelics
    : filteredRelics.filter((item) => state.ownedRelics.includes(item.id));
  const hiddenRelicCount = filteredRelics.length - visibleRelics.length;

  const sortedTechniques = hall || library !== 'technique' ? [] : [...TECHNIQUES].sort(
    (a, b) =>
      Number(canLearnTechnique(state, b)) - Number(canLearnTechnique(state, a)) ||
      Number(state.unlockedTechniques.includes(b.id)) - Number(state.unlockedTechniques.includes(a.id)),
  );
  const visibleTechniques = showUnobtained
    ? sortedTechniques
    : sortedTechniques.filter(
        (item) =>
          state.unlockedTechniques.includes(item.id) ||
          canLearnTechnique(state, item) ||
          (!item.treasureOnly && (item.minRealmIndex ?? 2) <= state.realmIndex + 1),
      );
  const hiddenTechCount = sortedTechniques.length - visibleTechniques.length;

  function inspect(id: string) {
    inkSynth.play({ kind: RELIC_MAP[id]?.slot === 'weapon' ? 'draw' : 'inspect' });
    state.inspectRelic(id);
    openSheet(`gear:relic:${id}`);
  }

  const owned = relic && state.ownedRelics.includes(relic.id);
  const loanedTo = relic && state.sect.disciples.find(({ id }) => state.sectTeaching[id]?.relicId === relic.id);
  const equippedSlot = relic
    ? EQUIPMENT_SLOTS.find((slot) => state.equippedBySlot[slot] === relic.id) ?? null
    : null;
  const relicTraining = relic ? equipmentTraining(state, 'relic', relic.id) : null;
  const phantom = relic && state.phantomRelicIds.includes(relic.id) ? phantomStage(state, relic.id) : null;
  const exp = relic ? state.relicSpiritExp[relic.id] ?? 0 : 0;
  const level = relicSpiritLevel(exp);
  const inscription = relic && state.relicInscriptions[relic.id];
  const relicSet = relic?.gearSet ? GEAR_SET_MAP[relic.gearSet] : undefined;
  const relicSetActive = relicSet ? sets.find((s) => s.id === relicSet.id) : undefined;
  const nativeUnlocked = relic ? openSlots.includes(relic.slot) : false;
  const natalUnlocked = openSlots.includes('natal') && (state.realmIndex >= 6 || relic?.id === state.natalWeaponId);

  const natalSwap = relic && owned && !loanedTo && !equippedSlot && natalUnlocked
    ? equipRelicSlot(state, 'natal', relic.id) : null;
  const swap = relic && owned && !loanedTo && equippedSlot !== relic.slot ? equipRelicSlot(state, relic.slot, relic.id) : null;
  const battlePreview = swap && relic ? trialFor(relic.id) : null;
  const trial = useTrial(battlePreview);
  const natalTrial = useTrial(natalSwap && relic ? trialFor(relic.id,'natal') : null,false);

  const readings = relic && (swap || state.equippedBySlot.weapon === relic.id) ? computeDerivedStats(state, cave) : undefined;
  const preview = swap ? computeDerivedStats({ ...state, ...swap }, cave) : undefined;
  const hasAffixes = relic && !!state.relicAffixes[relic.id];
  const lockable = !!relic && canLockAffix(state, relic.id);
  const learned = technique && state.unlockedTechniques.includes(technique.id);
  const equippedTechnique = technique && state.equippedTechniques.includes(technique.id);
  const techTraining = technique ? equipmentTraining(state, 'technique', technique.id) : null;
  const techRank = technique ? TECHNIQUE_TREASURE_RARITIES[technique.id] : undefined;
  const canLearn = !!technique && canLearnTechnique(state, technique);
  const canRun = equippedTechnique || state.equippedTechniques.length < techniqueLimit;
  const hiddenCount = library === 'relic' ? hiddenRelicCount : hiddenTechCount;

  const firstEquippedSlot = openSlots.find((slot) => !!state.equippedBySlot[slot]);
  const nextSlot = EQUIPMENT_SLOTS.find((slot) => !openSlots.includes(slot) && (slot !== 'natal' || disclosure.natal));
  const vaultLevel = state.swordVaultLevel ?? 0;
  const vaultCost = sinkLevelCost('swordVault', vaultLevel);
  const canUpgradeVault = state.realmIndex >= SINK_CURVES.swordVault.realm &&
    Number.isSafeInteger(vaultCost) && (state.relicEssence ?? 0) >= vaultCost;

  const tools = (
        <>
          {(state.realmIndex >= 2 || disclosure.arts) && <button type="button" className="ink-action"
            data-quick-sword="" onClick={() => setPractice(true)}>问剑牌局</button>}
          {practice && <Suspense fallback={<span>临水拂剑…</span>}>
            <SwordPractice key={state.saveEpoch} mode="tomb" startTutorial onExit={() => setPractice(false)} />
          </Suspense>}
          {disclosure.arts && <button type="button" className="ink-action" data-sword-entry=""
            onClick={() => openSheet('gear:sword-arts')}><Sword size={15} aria-hidden="true"/>剑道修习</button>}
          {hasWeapon && <button className="ink-action" data-gear="library" onClick={() => setLibraryOpen(hall)}>{hall ? '换装与功法' : '看主兵'}</button>}
          {!hall && <>
          {(state.realmIndex >= 3 || vaultLevel > 0 || guide?.anchor === 'sword-vault-sink') && (
            <button
              type="button"
              className={`ink-action sink-level-btn ${canUpgradeVault ? 'has-upgrade-dot' : ''}`}
              data-guide="sword-vault-sink"
              aria-label={vaultLevel > 0 ? `剑匣蕴灵，当前第 ${vaultLevel} 重${canUpgradeVault ? '，可升级' : ''}` : `剑匣蕴灵${canUpgradeVault ? '，可升级' : ''}`}
              onClick={() => openSheet('gear:vault')}
            >
              {vaultLevel > 0 ? `剑匣 · ${vaultLevel}重` : '剑匣蕴灵'}
              {canUpgradeVault && <span className="sink-ready-dot is-gold" aria-hidden="true" />}
            </button>
          )}
          {setAndRefineUnlocked && (
            <button
              type="button"
              className={`ink-action gear-bulk-dissolve ${minorRelics.length > 0 ? 'has-minor-relics' : ''}`}
              disabled={minorRelics.length === 0}
              aria-label={minorRelics.length > 0 ? `一键炼魄 ${minorRelics.length} 件闲置凡/灵器` : '暂无可炼魄闲置凡/灵器'}
              onClick={() => openSheet('gear:dissolve-idle')}
            >
              <Flame size={14} aria-hidden="true" />
              {minorRelics.length > 0 ? `炼魄 (${minorRelics.length})` : '炼魄'}
            </button>
          )}
          {pendingRoll && (
            <button className="ink-action" onClick={() => openSheet(`gear:relic:${pendingRoll.relicId}`)}>
              待定洗练
            </button>
          )}
          {(hiddenCount > 0 || showUnobtained) && (
            <button
              type="button"
              className="ink-action"
              aria-pressed={showUnobtained}
              onClick={() => setShowUnobtained((v) => !v)}
            >
              <Eye size={14} aria-hidden="true" />{showUnobtained ? '仅看已得' : `查未得 (${hiddenCount})`}
            </button>
          )}
          </>}
          <button className="ink-action" onClick={() => openSheet('gear:ledger')}>
            <ScrollText size={15} aria-hidden="true" />战力明细
          </button>
        </>
  );
  return (
    <SceneFrame
      variant="gear"
      title="藏剑阁"
      status={!hall && reserves}
      tools={
!hall && tools
      }
    >
      <div className="gf-scene">
        <div className="gf-row">
          {hall && <div className="armory-tools" data-local-scroll>{tools}</div>}
          <BuildRibbon summary={seals} onRead={() => openSheet('gear:seals')} attire={{
            form: formName,
            set: featured?.two ? SET_SHORT_NAME[featured.id] + '·' + featured.count + '件' : undefined,
            combo: combos[0]?.name,
          }}/>
          {!hall && canClimb && <button type="button" className="ink-primary" data-gear="climb" onClick={climb}>入塔试剑</button>}
        </div>
      {hall ? <WeaponHall inspect={inspect} climb={climb}/> : <div className="gear-stage">
        <div className="gear-loadout-zone">
          <div className="loadout-rack gear-v6-rack" aria-label="当前装配">
            <div
              className="loadout-group gear-five-slots"
              aria-label="法宝器位"
              style={{ '--slot-count': openSlots.length } as CSSProperties}
            >
              {openSlots.map((slot) => {
                const equippedId = state.equippedBySlot[slot];
                const item = equippedId ? RELIC_MAP[equippedId] : undefined;
                const isNatal = slot === 'natal';
                return (
                  <div key={slot} className={`gear-seat ${isNatal ? 'is-natal' : ''}`}>
                    <span className="gear-seat-label">{SLOT_LABEL[slot]}</span>
                    {item ? (
                      <ItemTile
                        name={item.name}
                        glyph={relicGlyph(item)} artwork={item.slot === 'weapon' ? <Armament item={item}/> : undefined}
                        rank={item.rarity}
                        marked="active"
                        phantom={state.phantomRelicIds.includes(item.id)}
                        stars={equipmentTraining(state, 'relic', item.id).stars}
                        badge={
                          state.natalWeaponId === item.id
                            ? `本命·${NATAL_FORGE_TIERS[natalForgeTier(state, item.id)].short}`
                            : phantomBadge(item.id) ?? (activeRelicInscription(state, item.id)?.id === 'set_wildcard'
                              ? '万象'
                              : state.relicInscriptions[item.id]
                                ? <Zap size={12} aria-label="天劫铭文" />
                                : undefined)
                        }
                        data-guide={slot === firstEquippedSlot ? 'gear-inspect' : undefined}
                        onClick={() => inspect(item.id)}
                      />
                    ) : (
                      <button
                        type="button"
                        className="empty-slot"
                        aria-label={`空${SLOT_LABEL[slot]}槽`}
                        onClick={() => {
                          setTab('relic');
                          setRelicFilter(isNatal ? 'all' : slot);
                        }}
                      >
                        <Plus size={18} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div
              className="loadout-group gear-tech-slots"
              aria-label="运转功法"
              style={{ '--tech-count': techniqueLimit } as CSSProperties}
            >
              {Array.from({ length: techniqueLimit }, (_, index) => {
                const item = TECHNIQUE_MAP[state.equippedTechniques[index]];
                return item ? (
                  <ItemTile
                    key={index}
                    name={item.name}
                    glyph={{ kind: 'book', tone: archetypeTones[item.archetype] }}
                    rank={TECHNIQUE_TREASURE_RARITIES[item.id]}
                    stars={equipmentTraining(state, 'technique', item.id).stars}
                    badge={state.mainTechniqueId === item.id
                      ? `主·${techniqueMasteryInfo(state, item.id).rank}重`
                      : techniqueMasteryInfo(state, item.id).rank > 1 ? `${techniqueMasteryInfo(state, item.id).rank}重` : undefined}
                    marked="active"
                    onClick={() => openSheet(`gear:technique:${item.id}`)}
                  />
                ) : (
                  <button
                    key={index}
                    type="button"
                    className="empty-slot"
                    aria-label={`空功法槽 ${index + 1}`}
                    onClick={() => setTab('technique')}
                  >
                    <Plus size={18} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="gear-library-bar" role="group" aria-label="藏剑藏经与部位筛选">
          <div className="gear-library-modes">
            <button type="button" className="gear-mode-pill" aria-pressed={library === 'relic'} onClick={() => setTab('relic')}>
              <Sword size={13} aria-hidden="true" />法宝
            </button>
            <button type="button" className="gear-mode-pill" data-guide="gear-techniques" aria-pressed={library === 'technique'} onClick={() => setTab('technique')}>
              <BookOpen size={13} aria-hidden="true" />功法
            </button>
          </div>

          {library === 'relic' && (
            <>
              <span className="gear-bar-sep" aria-hidden="true" />
              <div className="gear-filter-scroll-wrap">
                <div ref={horizontalWheelRef} className="gear-filter-scroll" data-local-scroll>
                  {RELIC_FILTERS.filter(({ id }) => id !== 'sets' || setsVisible).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="gear-filter-pill"
                      data-guide={f.id === 'sets' ? 'gear-sets' : undefined}
                      aria-pressed={relicFilter === f.id}
                      onClick={() => setRelicFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

        </div>

        <div className="tile-grid scene-library" data-local-scroll aria-label={library === 'relic' ? '法宝图录' : '功法图录'}>
          {library === 'relic'
            ? visibleRelics.map((item) => {
                const has = state.ownedRelics.includes(item.id);
                const active = state.equippedRelics.includes(item.id);
                const slotFree = openSlots.includes(item.slot) && !state.equippedBySlot[item.slot];
                const tracked = tracks(item);
                const setName = item.gearSet ? SET_SHORT_NAME[item.gearSet] : null;
                return (
                  <ItemTile
                    key={item.id}
                    data-relic={item.id}
                    name={item.name}
                    glyph={relicGlyph(item)} artwork={item.slot === 'weapon' ? <Armament item={item}/> : undefined}
                    rank={item.rarity}
                    phantom={state.phantomRelicIds.includes(item.id)}
                    stars={has ? equipmentTraining(state, 'relic', item.id).stars : undefined}
                    className={tracked ? 'is-tracked-set' : activeTracking ? 'is-untracked-set' : ''}
                    title={setName ? `${item.name} · ${setName}套${has ? '' : ' · 缺件'}` : item.name}
                    marked={active ? 'active' : tracked || (has && slotFree) ? 'ready' : has ? undefined : 'locked'}
                    badge={
                      state.natalWeaponId === item.id
                        ? `本命·${NATAL_FORGE_TIERS[natalForgeTier(state, item.id)].short}`
                        : setName && setsVisible
                          ? `${setName}${has ? '' : '·缺'}`
                          : phantomBadge(item.id) ?? SLOT_LABEL[item.slot]
                    }
                    data-guide={!state.equippedRelics.length && item.id === inspectId ? 'gear-inspect' : undefined}
                    onClick={() => inspect(item.id)}
                  />
                );
              })
            : visibleTechniques.map((item) => {
                const active = state.equippedTechniques.includes(item.id);
                const ready = canLearnTechnique(state, item);
                const has = state.unlockedTechniques.includes(item.id);
                const mastery = has ? techniqueMasteryInfo(state, item.id) : null;
                return (
                  <ItemTile
                    key={item.id}
                    data-technique={item.id}
                    name={item.name}
                    glyph={{ kind: 'book', tone: archetypeTones[item.archetype] }}
                    rank={TECHNIQUE_TREASURE_RARITIES[item.id]}
                    stars={has ? equipmentTraining(state, 'technique', item.id).stars : undefined}
                    marked={active ? 'active' : ready ? 'ready' : has ? undefined : 'locked'}
                    badge={state.mainTechniqueId === item.id ? `主·${mastery?.rank ?? 1}重` : active ? `${mastery?.rank ?? 1}重` : ready ? '可悟' : undefined}
                    onClick={() => openSheet(`gear:technique:${item.id}`)}
                  />
                );
              })}
        </div>
      </div>}
      </div>

      {sheet === 'gear:seals' && (
        <InkSheet id="gear:seals" title="此身战印" eyebrow="锁妖塔 · 随身器法">
          <div className="gear-aura-strip" role="group" aria-label="兵形与套装共鸣">
            <span className="ink-tag ink-tag-jade gear-form-seal">兵形 · {formName}</span>
            {sets.map((set) => (
              <button
                key={set.id}
                type="button"
                className={`gear-set-pill ${set.four ? 'is-four' : set.two ? 'is-two' : ''}`}
                onClick={() => openSheet(`gear:set:${set.id}`)}
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>{set.name}</span>
                <em className="num-tabular">{set.count} 件</em>
              </button>
            ))}
            {combos.map((combo) => (
              <button
                key={combo.id}
                type="button"
                className="gear-combo-pill"
                onClick={() => openSheet(`gear:combo:${combo.id}`)}
              >
                <span>合击 · {combo.name}</span>
              </button>
            ))}
            {nextSlot && (
              <span className="gear-slot-unlock-tag">{SLOT_UNLOCK_HINT[nextSlot]}{SLOT_LABEL[nextSlot]}</span>
            )}
          </div>
          <MechanismDetails summary={seals}/>
          {disclosure.inscriptions && (
            state.unlockedSystems.includes('refining')
              ? <button type="button" className="ink-action" onClick={() => navigateTo('refining')}>去引雷台选器刻铭</button>
              : <p>化神后可去引雷台刻铭。</p>
          )}
          {disclosure.natal && !natalSlotUnlocked(state) && <DaoGate id="gear_soul" tier={4}/>}
          <div className="gf-reserves">{reserves}</div>
          {suggestion && <button type="button" className="ink-action" onClick={() => inspect(suggestion.id)}>
            试换{RELIC_MAP[suggestion.id].name}
          </button>}
          {setAndRefineUnlocked && focusSummary && <div className="gear-focus-bar" role="region" aria-label="养剑路标">
            <div className="gear-focus-pills" role="group" aria-label="切换本世养剑路线">
              {GEAR_FOCUS_PATHS.map((path) => (
                <button
                  key={path.id}
                  type="button"
                  className="gear-filter-pill"
                  aria-pressed={state.gearFocusPath === path.id}
                  title={path.tip}
                  onClick={() => state.setGearFocusPath(path.id)}
                >
                  {path.short}
                </button>
              ))}
            </div>
            <p className={`gear-focus-whisper ${focusSummary.ready ? 'is-ready' : ''}`}>
              <Compass size={13} aria-hidden="true" />
              <span>{focusSummary.label}</span>
            </p>
          </div>}
          {canClimb && <div className="sheet-actions">
            <button type="button" className="ink-primary" data-gear="from-seals" onClick={climb}>入塔试剑</button>
          </div>}
        </InkSheet>
      )}

      {sheet === 'gear:dissolve-idle' && setAndRefineUnlocked && (
        <InkSheet id="gear:dissolve-idle" title="炼魄闲置凡/灵器">
          <p>炼化 {minorRelics.length} 件闲置法宝，可得 {minorEssence} 器魄。保留图鉴与寻宝定轨资格。</p>
          <p>穿戴中、待定洗练、本命道兵及追踪套装件将跳过。</p>
          <div className="sheet-actions">
            <button type="button" className="ink-action" onClick={closeSheet}>取消</button>
            <button type="button" className="ink-primary" disabled={minorRelics.length === 0}
              onClick={() => { if (state.dissolveIdleMinorRelics()) closeSheet(); }}>确认炼魄</button>
          </div>
        </InkSheet>
      )}

      {/* 套装详情抽屉 */}
      {sheet && setsVisible && selectedSet && (() => {
        const active = sets.find((s) => s.id === selectedSet.id);
        const count = active?.count ?? 0;
        return (
          <InkSheet id={sheet} title={`${selectedSet.name}套`} eyebrow={`已穿 ${count} 件${hasWildcard ? ' · 万象铭文' : ''}`}>
            {virtualSetSlot && <p>孤剑试炼的第四虚位只用于套装共鸣。</p>}
            <ul className="sheet-list gear-set-bonuses">
              <li className={active?.two ? 'is-active' : ''}>
                <strong>两件套 {active?.two ? '· 已启' : ''}</strong>
                <p className="gf-ink">{setMechanism(selectedSet.id, 2, state)}</p>
                <small>{selectedSet.bonuses[0]}</small>
              </li>
              {showFour && <li className={active?.four ? 'is-active' : ''}>
                <strong>{hasWildcard ? '四件套（万象三件即成）' : '四件套'} {active?.four ? '· 已启' : ''}</strong>
                <p className="gf-ink">{setMechanism(selectedSet.id, 4, state)}</p>
                <small>{selectedSet.bonuses[1]}</small>
                {!gearFourPiecesUnlocked(state) && <DaoGate id="gear_soul" tier={2} />}
              </li>}
            </ul>
            <div className="sheet-actions">
              <button
                type="button"
                className={trackedSetId === selectedSet.id ? 'ink-primary' : 'ink-action'}
                onClick={() => {
                  const next = trackedSetId === selectedSet.id ? null : selectedSet.id;
                  state.trackGearSet(next);
                  if (next) { setLibraryOpen(true); state.setGearFocusPath('set'); setShowUnobtained(true); setRelicFilter('sets'); setTab('relic'); closeSheet(); }
                }}
              >
                <Compass size={14} aria-hidden="true" />{trackedSetId === selectedSet.id ? '取消追踪此套' : '追踪此套缺件'}
              </button>
            </div>
            <div className="gear-set-piece-list">
              {selectedSet.pieces.map(([pieceId, pieceName]) => {
                const fullId = `relic_${pieceId}`;
                const piece = RELIC_MAP[fullId];
                const isOwned = state.ownedRelics.includes(fullId);
                const isEquipped = state.equippedRelics.includes(fullId);
                const source = piece.acquisition ?? (piece.sweepMinWave ? `扫荡 ${piece.sweepMinWave} 层` : piece.dropWave ? `锁妖塔 ${piece.dropWave} 层` : '问剑寻宝');
                return (
                  <button
                    key={fullId}
                    type="button"
                    className={`ink-action gear-set-piece ${isEquipped ? 'is-equipped' : isOwned ? 'is-owned' : ''}`}
                    onClick={() => openSheet(`gear:relic:${fullId}`)}
                  >
                    <span>{SLOT_LABEL[piece.slot]}</span>
                    <strong>{pieceName}</strong>
                    <small>{isEquipped ? '已穿戴' : isOwned ? '在匣中' : `缺 · ${source}`}</small>
                  </button>
                );
              })}
            </div>
          </InkSheet>
        );
      })()}

      {sheet && selectedCombo && (
        <InkSheet id={sheet} title={selectedCombo.name} eyebrow="功法合击">
          <p className="gf-ink">{comboMechanism(selectedCombo.id)}</p>
          <p><RichRuleText text={selectedCombo.effect}/></p>
          <p>{selectedCombo.pair.map((id) => TECHNIQUE_MAP[id].name).join(' · ')}</p>
        </InkSheet>
      )}

      {/* 单件法宝详情抽屉 */}
      {sheet && relic && (
        <InkSheet
          id={sheet}
          title={relic.id==='relic_wooden_sword'&&state.natalWeaponId!==relic.id?'青竹剑':relic.name}
          eyebrow={`${RANK_NAMES[relic.rarity]} · ${SLOT_LABEL[relic.slot]} · ${ARCHETYPE_LABEL[relic.archetype]}`}
        >
          <div className="gf-item" data-guide={`loot-relic-${relic.id}`} tabIndex={-1}>
            {relic.slot === 'weapon' ? <Armament item={relic}/> : <InkGlyph {...relicGlyph(relic)}/>}
            <div>
              {relicForm && <p className="gear-form-detail">
                <strong>{COMBAT_FORMS[relicForm].name}</strong>
                {relic.slot !== 'weapon' && <small>需同系主修与通用主兵</small>}
                {state.equippedRelics.includes(relic.id) && <small>{relicForm === form ? '生效中' : `当前 · ${formName}`}</small>}
              </p>}
              <RelicSignature state={state} id={relic.id} where="detail"/>
              {relicNote && !noteInFold && <p><RichRuleText text={relicNote}/></p>}
              {relic.legendaryEffect && LEGENDARY_EFFECTS[relic.legendaryEffect] !== relic.description && (
                <p className="gear-legendary-line"><RichRuleText text={LEGENDARY_EFFECTS[relic.legendaryEffect]}/></p>
              )}
            </div>
          </div>
          {sameKind ? <button className="ink-action" onClick={()=>{
            closeSheet();
            setLibraryOpen(false);
            patchOpening({inspectId: relic.id});
          }}>同名有多件，按印记选择</button> : <>
          {swap && <>
            <small className="gf-before">试换{SLOT_LABEL[relic.slot]} · {RELIC_MAP[state.equippedBySlot[relic.slot] ?? '']?.name ?? '空位'} → {relic.name}</small>
            {equippedSlot === 'natal' && <p className="loss">换回原位，本命位会空出。</p>}
            <MechanismChange state={state} patch={swap}/>
          </>}
          {readings && <GearReadings current={readings} preview={preview}/>}
          {swap && <GearDisclosure className="gf-fold" label="对比全部变化">
            <BuildChanges state={state} patch={swap} current={readings} preview={preview}/>
          </GearDisclosure>}
          {owned && !loanedTo && (
              <div className="sheet-actions">
                {battlePreview?.status === 'ready' && <TrialReading view={battlePreview}/>}
                {(trial.message || natalTrial.message) && <p role="alert">{trial.message || natalTrial.message}</p>}
                {equippedSlot && canClimb && <button type="button" className="ink-primary" data-gear="from-relic" onClick={climb}>入塔试剑</button>}
                {equippedSlot ? (
                  <button
                    type="button"
                    className="ink-action"
                    onClick={() => state.equipRelicSlot(equippedSlot, null)}
                  >
                    卸下{SLOT_LABEL[equippedSlot]}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ink-primary"
                      data-gear="equip"
                      disabled={!swap}
                      onClick={() => {
                        if (trial.act('confirm')) {
                          inkSynth.play({ kind: relic.slot === 'weapon' ? 'draw' : 'landmark' });
                        }
                      }}
                    >
                      {nativeUnlocked && !swap ? '试炼限制' : nativeUnlocked ? `装入${SLOT_LABEL[relic.slot]}位` : `${SLOT_LABEL[relic.slot]}位${SLOT_UNLOCK_HINT[relic.slot]}`}
                    </button>
                    {natalSwap && (
                      <GearDisclosure className="practice-note"
                        label={'试装本命位 · 替下' + (RELIC_MAP[state.equippedBySlot.natal ?? '']?.name ?? '空位')}>
                        <MechanismChange state={state} patch={natalSwap}/>
                        <BuildChanges state={state} patch={natalSwap}/>
                        <button className="ink-action" onClick={() => natalTrial.act('confirm')}>装入本命位</button>
                      </GearDisclosure>
                    )}
                  </>
                )}
              </div>
          )}

          {relicSet && setsVisible && (
            <div className="gear-set-callout">
              <div className="gear-set-callout-head">
                <strong>{relicSet.name}套</strong>
                <RichRuleText text={`已穿 ${relicSetActive?.count ?? 0} 件`}/>
                <button type="button" className="ink-action" data-gear="set" onClick={() => openSheet(`gear:set:${relicSet.id}`)}>
                  看全套
                </button>
              </div>
            </div>
          )}
          {loanedTo ? <p className="ink-tag ink-tag-jade">赐予{loanedTo.name} · 可在弟子堂收回</p> : owned ? (
            <>
              {phantom && (
                <section className="phantom-ladder-card" aria-label="神器虚影四重解封">
                  <div className="phantom-ladder-head">
                    <strong>神器虚影 · {PHANTOM_STAGES[phantom].name}</strong>
                    <span className="ink-tag phantom-stage-tag num-tabular">{phantom} / 4 重</span>
                  </div>
                  <ol className="phantom-ladder" role="list">
                    {PHANTOM_LADDER.map((step) => {
                      const lit = step.stage <= phantom;
                      const current = step.stage === phantom;
                      return (
                        <li
                          key={step.stage}
                          className={`phantom-step ${lit ? 'is-lit' : ''} ${current ? 'is-current' : ''}`}
                          aria-current={current ? 'step' : undefined}
                        >
                          <span className="phantom-step-node num-tabular">{step.stage}</span>
                          <strong>{step.label}</strong>
                          <small>{step.realm}</small>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="phantom-ladder-effect">
                    当前生效：{PHANTOM_LADDER[phantom - 1].effect}。本世重获同件法宝立即破影显真。
                  </p>
                </section>
              )}
              {relicTraining && <StarPowerBanner {...relicTraining} isRelic />}
              {natalRelicBonus(state, relic.id) && <p>剑冢秘传 · 本命位效能 +20% · 额外淬锋 +2</p>}

              {/* 本命祭炼 · 以器养器 */}
              {(() => {
                const isNatal = state.natalWeaponId === relic.id;
                const tier = natalForgeTier(state, relic.id);
                const activeTier = isNatal && equippedSlot && (!phantom || phantom >= 2)
                  ? effectiveNatalForgeTier(state, relic.id) : 0;
                const resonance = activeTier === 3 ? natalIdleResonanceCount(state) : 0;
                const help = activeTier === 3 && natalSpiritCombat(state)
                  ? '器魂助战。' + (resonance ? `闲置同系法宝 ${resonance} 件，剑伤 +${resonance * 8}%。` : '')
                  : activeTier >= 2 && (!phantom || phantom >= 3) ? '器灵和铭文的加成翻倍。'
                  : lockable ? '洗练时可留住一条属性。'
                  : equippedSlot ? '在剑池里，器灵长得更快。' : '重新穿戴后生效。';
                const nextCost = natalUpgradeCost(state, relic.id);
                const forgeUnlocked = !!nextCost && natalUpgradeUnlocked(state, nextCost.nextTier);
                const visitOriginal = () => {
                  closeSheet();
                  setLibraryOpen(false);
                  patchOpening({inspectId:relic.id});
                };
                const canDissolve = canDissolveRelic(state, relic.id);
                return (
                  <section className="v9-depth-card" aria-label="本命祭炼与炼魄">
                    <div className="v9-depth-head">
                      <strong><Flame size={14} aria-hidden="true" />本命道兵 · {NATAL_FORGE_TIERS[tier].name}</strong>
                      {isNatal ? <span className="ink-tag ink-tag-gold">当前本命</span>
                        : tier > 0 ? <span className="ink-tag">{tier}/3 阶</span> : null}
                    </div>
                    {isNatal && <p className="v9-depth-note"><RichRuleText text={help}/></p>}
                    {isNatal && nextCost && <dl className="sheet-metrics num-tabular">
                      <div><dt>器魄</dt><dd><RichRuleText tone={state.relicEssence >= nextCost.essence ? 'number' : 'cost'}>{formatNumber(state.relicEssence)} / {nextCost.essence}</RichRuleText></dd></div>
                      <div><dt>灵石</dt><dd><RichRuleText tone={state.spiritStones >= nextCost.stones ? 'number' : 'cost'}>{formatNumber(state.spiritStones)} / {formatNumber(nextCost.stones)}</RichRuleText></dd></div>
                      <div><dt>灵性要求</dt><dd><RichRuleText tone={exp >= nextCost.spiritExp ? 'gain' : 'cost'}>{Math.floor(exp)} / {nextCost.spiritExp}</RichRuleText></dd></div>
                    </dl>}
                    {isNatal && !!nextCost?.boundFragments && <p>本阶祭炼使用 {nextCost.boundFragments} 枚绑定器胚片。</p>}
                    <div className="sheet-actions">
                      {!isNatal && (
                        <button
                          type="button"
                          className="ink-action"

                          onClick={visitOriginal}
                        >
                          到器前立契
                        </button>
                      )}
                      {isNatal && nextCost && !forgeUnlocked && <DaoGate id="gear_soul" tier={nextCost.nextTier === 3 ? 4 : nextCost.nextTier} />}
                      {isNatal && nextCost && forgeUnlocked && (
                        <button
                          type="button"
                          className="ink-action"

                          onClick={visitOriginal}
                        >
                          祭炼至{nextCost.name}
                        </button>
                      )}
                    </div>
                    {canDissolve && <GearDisclosure className="gf-fold" label="炼为器魄">
                      <p className="loss">会失去这件法宝，图鉴仍在。</p>
                      <button type="button" className="ink-action"
                        onClick={() => { if (state.dissolveIdleRelic(relic.id)) closeSheet(); }}>
                        炼化此物，得 {relicDissolveEssence(state, relic.id)} 器魄
                      </button>
                    </GearDisclosure>}
                  </section>
                );
              })()}

              <div className="relic-detail-level">
                <RelicSpiritRing name={relic.name} exp={exp} rarity={relic.rarity} />
                <span>灵性 {Math.floor(exp)}{level < MAX_RELIC_LEVEL ? ` / ${(level + 1) ** 2 * 25}` : ' · 圆满'}</span>
              </div>

              {comparison ? (
                <>
                  <div className="reforge-v5-comparison">
                    <AffixStrip title="原副词条" affixes={state.relicAffixes[relic.id]} />
                    <AffixStrip title="新副词条" affixes={comparison} />
                  </div>
                  <div className="sheet-actions">
                    <button type="button" className="ink-action" onClick={() => state.settleRelicReforge(false)}>保留原词条</button>
                    <button type="button" className="ink-primary" onClick={() => state.settleRelicReforge(true)}>换用新词条</button>
                  </div>
                </>
              ) : (canAccessReforge || hasAffixes) && (
                <GearDisclosure className="gf-fold" label="洗练属性"
                  reveal={disclosure.lock || guide?.anchor === `loot-relic-${relic.id}`}>
                  <AffixStrip
                    title={lockable ? '洗练时可锁住一条' : '附加属性'}
                    affixes={state.relicAffixes[relic.id]}
                    lockedIndex={state.relicLockedAffix?.[relic.id]}
                    onToggleLock={lockable ? (idx) => state.toggleLockAffix(relic.id, idx) : undefined}
                  />
                  {canAccessReforge && <div className="sheet-actions">
                    <button
                      type="button"
                      className="ink-action"
                      disabled={!canReforge || !!pendingRoll}
                      onClick={() => state.rollRelicReforge(relic.id)}
                    >
                      洗练 · {reforgePrice?.stones} 灵石 / {reforgePrice?.spirit} 神识
                    </button>
                    {state.reforgeStones > 0 && (
                      <button
                        type="button"
                        className="ink-action"
                        disabled={!canReforge || !!pendingRoll}
                        onClick={() => state.rollRelicReforge(relic.id, true)}
                      >
                        加用洗练石 · {state.reforgeStones}
                      </button>
                    )}
                    {immortalReforge && (
                      <button type="button" className="ink-action"
                        disabled={!immortalReforge.left || !state.reforgeStones || !!pendingRoll ||
                          state.spirit < reforgePrice!.spirit || state.spiritStones < immortalReforge.stones}
                        title="消耗一枚洗练石，取两次淬铭中品阶更高的一组"
                        onClick={() => state.rollRelicReforge(relic.id, 'immortal')}>
                        仙纹深养 · {formatNumber(immortalReforge.stones)} 灵石 · 今日余 {immortalReforge.left}
                      </button>
                    )}
                  </div>}
                </GearDisclosure>
              )}

              {disclosure.inscriptions && inscription && (
                <div className={`sheet-inscription ${inscription.id === 'set_wildcard' ? 'is-wildcard' : ''}`}>
                  <strong>
                    <Zap size={15} aria-hidden="true" />
                    {INSCRIPTION_MAP[inscription.id].name} · {REFINING_TIER_MAP[inscription.tierId].name}
                    {phantom && phantom < 4 && <span className="ink-tag">未解封</span>}
                    {inscription.id === 'set_wildcard' && <span className="ink-tag ink-tag-gold">神铭</span>}
                  </strong>
                  <p><RichRuleText text={INSCRIPTION_MAP[inscription.id].description}/></p>
                </div>
              )}

            </>
          ) : (
            <p><RichRuleText text={origin}/></p>
          )}
          </>}
          {(noteInFold || owned) && <GearDisclosure className="gf-fold" label="法宝来历">
            {noteInFold && <p><RichRuleText text={relicNote}/></p>}
            {owned && <p><RichRuleText text={origin}/></p>}
          </GearDisclosure>}
        </InkSheet>
      )}

      {sheet && technique && (
        <InkSheet
          id={sheet}
          title={technique.name}
          eyebrow={`${techRank ? `${RANK_NAMES[techRank]} · ` : ''}${ARCHETYPE_LABEL[technique.archetype]}`}
        >
          {showCombos && <TechniqueSignature state={state} id={technique.id} compare/>}
          <div className="sheet-actions">
            <button
              type="button"
              data-guide={`gear-technique-${technique.id}`}
              className={equippedTechnique ? 'ink-action' : 'ink-primary'}
              disabled={learned ? !canRun : !canLearn}
              onClick={() => {
                if (learned) { state.toggleEquipTechnique(technique.id); state.saveNow(); }
                else state.unlockTechnique(technique.id);
                if (guide?.anchor === `gear-technique-${technique.id}` && useGameStore.getState().equippedTechniques.includes(technique.id)) {
                  closeSheet();
                }
              }}
            >
              {learned ? (equippedTechnique ? '卸下' : '运转') : technique.treasureOnly ? '问剑寻宝获取' : `参悟 · ${technique.unlockCostStones} 灵石`}
            </button>
            {learned && !canRun && <span>功法槽已满</span>}
          </div>
          <SheetItem glyph={{ kind: 'book', tone: archetypeTones[technique.archetype] }}>
            <p><RichRuleText text={technique.id === 'tech_poison_sutra'
              ? '丹毒越多，毒伤越高。'
              : technique.description.replace(/^【[^】]+】/, '')}/></p>
          </SheetItem>
          {!showCombos && gearCombosUnlocked(state) && TECHNIQUE_COMBOS.some(c => c.pair.some(id => id === technique.id)) && (
            <GearDisclosure className="gf-fold" label="查看搭配">
              <TechniqueSignature state={state} id={technique.id} compare/>
            </GearDisclosure>
          )}
          {learned && techTraining ? (
            <>
              <StarPowerBanner {...techTraining} />
              {(() => {
                const info = techniqueMasteryInfo(state, technique.id);
                const isMain = state.mainTechniqueId === technique.id;
                const cost = techniqueDeduceCost(state, technique.id);
                const secret = CORE_TECHNIQUE_SECRETS[technique.id];
                const activeBranch = state.techniqueBranch?.[technique.id] ?? 'a';
                return (
                  <section className="v9-depth-card" aria-label="功法五重悟道">
                    <div className="v9-depth-head">
                      <strong><RichRuleText text={`${info.name} · ${info.rank}/5 重 · ×${info.scale.toFixed(2)}`}/></strong>
                      <div className="ink-tags">
                        {isMain && <span className="ink-tag ink-tag-gold">主修绝学 ×2</span>}
                        {info.hasManual && <span className="ink-tag ink-tag-jade">跨世拓本 ×2.5</span>}
                      </div>
                    </div>
                    <div className="gear-focus-meter" role="progressbar" aria-valuenow={Math.round(info.progress * 100)} aria-valuemax={100}>
                      <span style={{ width: `${Math.round(info.progress * 100)}%` }} />
                    </div>
                    <p className="v9-depth-note num-tabular">
                      <RichRuleText text={info.isMax ? '已练满，来世保留拓本。' : `实战也能悟道 · ${info.exp} / ${info.nextExp}`}/>
                    </p>
                    <div className="sheet-actions">
                      {!isMain && (
                        <button type="button" className="ink-action" onClick={() => state.setMainTechnique(technique.id)}>
                          设为主修绝学
                        </button>
                      )}
                      {!info.isMax && (
                        <>
                          <button
                            type="button"
                            className="ink-action"
                            disabled={state.spirit < cost.spirit}
                            onClick={() => state.deduceTechniqueMastery(technique.id, 'spirit')}
                          >
                            神识悟道 · {cost.spirit} 神识
                          </button>
                          <button
                            type="button"
                            className="ink-action"
                            disabled={state.deductionPoints < cost.deduction}
                            onClick={() => state.deduceTechniqueMastery(technique.id, 'deduction')}
                          >
                            推演突破 · {cost.deduction} 推演点
                          </button>
                        </>
                      )}
                    </div>
                    {secret && <GearDisclosure className="gf-fold" label="练到 3 重可选秘诀"
                      reveal={info.rank >= 3 || info.hasManual || !!state.techniqueBranch[technique.id]}>
                      <div className="v9-branch-grid">
                        {(['a', 'b'] as const).map((key) => {
                          const branch = secret.branches[key];
                          const unlocked = info.rank >= 3;
                          const picked = unlocked && activeBranch === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              className={`v9-branch-btn ${picked ? 'is-active' : ''}`}
                              disabled={!unlocked}
                              onClick={() => state.selectTechniqueBranch(technique.id, key)}
                            >
                              <strong>{branch.name}{picked ? ' · 运转中' : ''}</strong>
                              <small><RichRuleText text={branch.desc.replaceAll('Q 战技', '战技')}/></small>
                            </button>
                          );
                        })}
                        <p className="v9-depth-note">
                          <strong>5 重 · {secret.apexSkillName}：</strong><RichRuleText text={secret.apexDesc.replaceAll('Q 战技', '战技')}/>
                        </p>
                      </div>
                    </GearDisclosure>}
                  </section>
                );
              })()}
            </>
          ) : (
            <dl className="sheet-metrics">
              <div><dt>获取</dt><dd>{technique.treasureOnly ? '问剑寻宝' : `${technique.unlockCostStones} 灵石`}</dd></div>
              {technique.unlockWave && <div><dt>塔层</dt><dd>{technique.unlockWave} 层</dd></div>}
            </dl>
          )}
        </InkSheet>
      )}

      {sheet?.startsWith('gear:sword-') && (
        <div className="gf-sword-shelf" data-archives={disclosure.scrolls || guide?.anchor === 'sword-arts'}>
          <SwordArtsSheet/>
        </div>
      )}
      {sheet === 'gear:vault' && <LevelSinkSheet id="swordVault" sheet={sheet} />}
      {sheet === 'gear:ledger' && (
        <InkSheet id="gear:ledger" title="战力明细">{reserves}<CombatLedger stats={computeDerivedStats(state, cave)} /></InkSheet>
      )}
    </SceneFrame>
  );
}

function AffixStrip({
  title, affixes, lockedIndex, onToggleLock,
}: {
  title: string;
  affixes: RelicAffixes | undefined;
  lockedIndex?: 0 | 1;
  onToggleLock?: (idx: 0 | 1) => void;
}) {
  return (
    <section className="reforge-v5-strip">
      <h3>{title}</h3>
      {affixes ? (
        <ul className="sheet-list">
          {affixes.map((affix, index) => {
            const rule = REFORGE_AFFIXES[affix.id];
            const grade = REFORGE_GRADES[affix.grade];
            const value = affixValue(affix);
            const isLocked = lockedIndex === index;
            return (
              <li key={affix.id} data-grade={affix.grade}>
                <strong>{grade.name} · {rule.name}</strong>
                <span>{rule.effect} <RichRuleText tone="gain">+{value < 1 ? `${(value * 100).toFixed(1)}%` : value.toFixed(0)}</RichRuleText></span>
                {isLocked && !onToggleLock && <small>已锁</small>}
                {onToggleLock && (
                  <button
                    type="button"
                    className={`ink-action v9-lock-btn ${isLocked ? 'is-locked' : ''}`}
                    onClick={() => onToggleLock(index as 0 | 1)}
                    aria-pressed={isLocked}
                  >
                    {isLocked ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
                    {isLocked ? '已锁' : '锁魂'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>尚无副词条</p>
      )}
    </section>
  );
}
