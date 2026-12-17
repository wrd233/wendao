// Pure scene query; state is an already parsed game snapshot. Does not read clock, random,
// storage, UI state, localized text or the mutable battleActivity service.
import { SPIRIT_FIRES, type SpiritFireId } from '../data/alchemyDepth';
import { CAVE_BUILDING_MAP, buildingBlueprintMultiplier, canBuildCaveBuilding } from '../data/buildings';
import { CURIO_MAP, type CurioId } from '../data/curios';
import { MAX_ITEM_REFINE, MAX_ITEM_STARS, TREASURE_POOL } from '../data/gacha';
import { EQUIPMENT_SLOTS, type EquipmentSlot } from '../data/gearSets';
import { HERB_MAP } from '../data/herbs';
import { CRAFTABLE_PILLS, BATTLE_PILL_CONDENSATION, PILL_MAP } from '../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { STAR_CORE_MAP, STAR_CORE_REALMS, type StarCoreId } from '../data/starCores';
import type { GameState } from '../types/game';
import { singularityActive } from '../data/singularities';
import { exchangeHeavenShards, treasureDrawUnitCost } from './gachaEngine';
import { REALMS } from '../data/realms';
import { alchemyPrivileges, herbBill, isKnownRecipe } from './alchemyEngine';
import { equipBattlePill } from './battleMedicine';
import { canPlaceFootprint } from './caveFootprint';
import { caveBuildPayment } from './caveGrid';
import { socketStarCore } from './constellationEngine';
import { displayCurio } from './curioEngine';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { equipmentTraining } from './equipmentCollection';
import { canPlantHerb, herbSeedPrice } from './farmEngine';
import {
  canDissolveRelic, canSetNatalWeapon, deduceTechniqueMastery, isActiveNatalWeapon,
  natalUpgradeCost, relicDissolveEssence, upgradeNatalWeapon
} from './gearDepthEngine';
import { effectiveRelics, equipRelicSlot, gearSlots } from './gearSetEngine';
import { getItemIdentity, ITEM_RESOURCES, type ItemIdentity, type ItemKind, type ItemResourceId } from './itemCatalog';
import { activeRelicInscription, PHANTOM_STAGES, phantomStage } from './phantomEngine';
import { canLearnTechnique, DEW_SECONDS, MAX_WARP_SECONDS } from './progressionEngine';
import { alchemyFireUnlocked, caveWondersUnlocked, natalSlotUnlocked, starExtensionsUnlocked } from './progressionUnlocks';
import { isSectRelicGifted } from './sectLegacyEngine';
import { combinePills, refinePills } from './sinkEngine';
import { validTalentConnections } from './talentEngine';
import { activePracticeTrial, techniqueSlots } from './trialEngine';

type Context = { readonly battleActive?: boolean };
export type ItemBlock = 'battle-active' | 'not-held' | 'disciple-held' | 'slot-closed' | 'bound-only' | 'trial-cap' |
  'already-equipped' | 'already-active' | 'trial-no-pills' | 'not-enough' | 'requirement' | 'not-owned' | 'no-room' |
  'maxed' | 'protected' | 'cooldown-cap' | 'disconnected' | 'not-current-slot' | 'system-closed' | 'no-valid-cell' | 'route-only' | 'same-content' | 'furnace-busy' | 'recipe-unknown' | 'selection-changed' | 'cell-changed' | 'price-changed' | 'crop-consent';

export interface SlotOffer {
  slot: EquipmentSlot; occupiedBy: string | null; wouldReplace: string | null; canEquip: boolean;
  blockers: ItemBlock[]; readonly args: readonly [EquipmentSlot, string]; movedFrom: EquipmentSlot | null;
}
export interface RelicAccess {
  native: SlotOffer; natal: SlotOffer; wornSlot: EquipmentSlot | null;
  bound: boolean; boundAndWorn: boolean; inIndependentNatalSlot: boolean; independentSlotOpen: boolean;
  enabledByLegacy: boolean; discipleId: number | null; form: 'absent' | 'true' | 'replica' | 'phantom';
  phantomStage: ReturnType<typeof phantomStage> | null;
  phantomBaseScale: number | null; activeInscription: string | null;
  stars: number | null; refine: number | null; maxStars: boolean; maxRefine: boolean;
  recordedStars: number | null; recordedRefine: number | null;
  canDissolve: boolean; dissolveEssence: number | null; canBind: boolean; canForge: boolean;
  forgeCost: ReturnType<typeof natalUpgradeCost>;
}
type ActionArgs = {
  consumePill: readonly [string, number]; setBattlePill: readonly [0 | 1, string]; combineBasePills: readonly [string] | readonly [string, string];
  refineBasePills: readonly [string]; unlockTechnique: readonly [string]; toggleEquipTechnique: readonly [string];
  setMainTechnique: readonly [string]; deduceTechniqueMastery: readonly [string, 'spirit' | 'deduction']; useTimeDewWarp: readonly [];
  setSpiritFire: readonly [SpiritFireId]; socketStarCore: readonly [number, StarCoreId]; displayCurio: readonly [CurioId, boolean];
  openLongevityChest: readonly [false]; drawTreasurePool: readonly [1 | 10, 'stones' | 'token'];
  exchangeHeavenShards: readonly ['relic' | 'technique', string];
  placeCaveBuilding: readonly [number, number, string]; setNatalWeapon: readonly [string];
  upgradeNatalWeapon: readonly [string]; dissolveIdleRelic: readonly [string];
};
type DirectUse = { [K in keyof ActionArgs]: { mode: 'direct'; action: K; args: ActionArgs[K]; ready: boolean; blockers: readonly ItemBlock[] } }[keyof ActionArgs];
type SequenceStatus = { mode: 'sequence'; ready: boolean; blockers: readonly ItemBlock[] };
export type ItemSequence = SequenceStatus & (
  | {
    action: 'plant'; args: readonly [string, number, number];
    steps: readonly [readonly ['selectBuilding', 'herb_plot'], readonly ['selectSeed', string], readonly ['clickCaveCell', number, number]];
    guard: { previousHerb: string | null; plantedAt: number | null; price: number; payWith: 'bound' | 'seed' | 'stones' }
  }
  | {
    action: 'brew'; args: readonly [string];
    steps: readonly [readonly ['selectRecipe', string], readonly ['craftPillNow']]
  }
);
export type ItemUse = DirectUse | ItemSequence;
function action<K extends keyof ActionArgs>(name: K, args: ActionArgs[K], reason: ItemBlock | null) {
  return { mode: 'direct' as const, action: name, args, ready: reason === null, blockers: reason === null ? [] : [reason] };
}
function seedPayment(s: GameState, id: string): 'bound' | 'seed' | 'stones' {
  return id === 'green_spirit_grass' && s.sectLegacySupplies.grass > 0 ? 'bound' : (s.bazaar.seeds[id] ?? 0) > 0 ? 'seed' : 'stones';
}
/** Re-read immediately before the final Store step. No command is ever dispatched by a query.
 * Selection is checked because clickCaveCell on a null selected building means demolition. */
export function recheckItemSequence(s: GameState, plan: ItemSequence, options: { beforeSelection?: boolean; allowReplaceCrop?: boolean } = {}): ItemBlock | null {
  if (plan.action === 'plant') {
    const [id, row, col] = plan.args, c = s.caveGrid[row]?.[col], h = HERB_MAP[id];
    if (!s.unlockedSystems.includes('cave')) return 'system-closed';
    if (!c || c.buildingId !== 'herb_plot' || c.farm?.keptSec !== undefined || c.farm?.herbId === id ||
      (c.farm?.herbId ?? null) !== plan.guard.previousHerb || (c.farm?.plantedAt ?? null) !== plan.guard.plantedAt) return 'cell-changed';
    if (c.farm?.herbId && !options.allowReplaceCrop) return 'crop-consent';
    if (!canPlantHerb(h, s)) return 'requirement';
    const price = herbSeedPrice(h, s);
    if (price !== plan.guard.price || seedPayment(s, id) !== plan.guard.payWith) return 'price-changed';
    if (s.spiritStones < price) return 'not-enough';
    if (!options.beforeSelection && (s.selectedBuildingId !== 'herb_plot' || s.selectedSeedId !== id)) return 'selection-changed';
    return null;
  }
  const [id] = plan.args, p = PILL_MAP[id];
  if (!s.unlockedSystems.includes('alchemy')) return 'system-closed';
  if (s.alchemy.batch) return 'furnace-busy';
  if (!isKnownRecipe(p, s.learnedRecipes)) return 'recipe-unknown';
  if (!options.beforeSelection && s.alchemy.selectedRecipeId !== id) return 'selection-changed';
  const perks = alchemyPrivileges(s), fire = alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined;
  return herbBill(p, s.herbs, perks.saveHerb, fire, perks.deepMaterials).some(m => m.need > m.owned) ? 'not-enough' : null;
}
export interface ItemAvailability {
  identity: ItemIdentity; quantity: number | null; presence: 'held' | 'absent' | 'not-inventory';
  history: boolean | null; knownInCodex: boolean | null; sceneOpen: boolean | null;
  equip: RelicAccess | null; canEquipNow: boolean | null; canUseNow: boolean | null; use: ItemUse[];
  training: { stars: number; refinement: number; maxStars: boolean; maxRefine: boolean; replica: boolean } | null;
  equipped: boolean | null; blueprintMultiplier: number | null; blockers: ItemBlock[];
  materialBills: { recipeId: string; materials: { id: string; need: number; owned: number }[] }[];
  unlock: {
    slot: EquipmentSlot; ordinaryRealm: number | null; withLoneSwordRealm?: number | null; gearSoulTier?: number;
    legacyPrivilege?: 'natalSlot'; beforeRealm6MustBeBound?: true
  }[];
  cropReplaced: string | null;
  // A source gate concerns acquisition only. Previously granted items are queried independently.
  condition: { pendingChoice: boolean; possibleChoice: boolean; sourceUpperRealmOpen: boolean | null };
  needed: {
techniqueStones?: number; techniqueRealm?: number; techniqueWave?: number; seedStones?: number;
    buildStones?: number; socket?: string; sampleCell?: { row: number; col: number }; occupiesTrialSlots?: number
};
}

function held(s: GameState, k: ItemKind, id: string): number | null {
  switch (k) {
    case 'relic': return Number(s.ownedRelics.includes(id));
    case 'technique': return Number(s.unlockedTechniques.includes(id));
    case 'herb': return s.herbs[id] ?? 0;
    case 'pill': return s.pills[id] ?? 0;
    case 'seed': return s.bazaar.seeds[id] ?? 0;
    case 'scroll': return s.bazaar.scrolls[id] ?? 0;
    case 'blueprint': return s.bazaar.blueprints[id] ?? 0;
    case 'codex': return Number(s.discoveredCodex.includes(id));
    case 'curio': return Number(s.ownedCurios.some(i => i === id));
    case 'star-core': return Number(s.ownedStarCores.some(i => i === id));
    case 'spirit-fire': return Number(s.spiritFires.some(i => i === id));
    case 'resource': return Object.hasOwn(ITEM_RESOURCES, id) ? ITEM_RESOURCES[id as ItemResourceId].read(s) : null;
    case 'offer': return null; // a priced SKU is not an inventory stack
  }
}

function relic(s: GameState, id: string, context: Context): RelicAccess {
  const nativeSlot = RELIC_MAP[id].slot, owned = s.ownedRelics.includes(id);
  const wornSlot = EQUIPMENT_SLOTS.find(slot => s.equippedBySlot[slot] === id) ?? null;
  const slots = gearSlots(s, s.trials.completed);
  function offer(slot: EquipmentSlot): SlotOffer {
    const occupiedBy = s.equippedBySlot[slot], blockers: ItemBlock[] = [];
    if (context.battleActive) blockers.push('battle-active');
    if (!owned) blockers.push('not-held');
    if (isSectRelicGifted(s, id)) blockers.push('disciple-held');
    if (!slots.includes(slot)) blockers.push('slot-closed');
    if (slot === 'natal' && s.realmIndex < 6 && s.natalWeaponId !== id) blockers.push('bound-only');
    const allowed = !!equipRelicSlot(s, slot, id);
    if (!allowed && !blockers.length) blockers.push('trial-cap');
    // Whether the real call is allowed ≠ whether it would change equipment.
    return {
slot, occupiedBy, wouldReplace: occupiedBy === id ? null : occupiedBy, canEquip: allowed && !context.battleActive,
      movedFrom: wornSlot === slot ? null : wornSlot, args: [slot, id], blockers
};
  }
  const disciple = Object.entries(s.sectTeaching ?? {}).find(([, t]) => t.relicId === id);
  const form = !owned ? 'absent' : s.phantomRelicIds.includes(id) ? 'phantom' : s.starterReplicaIds.includes(id) ? 'replica' : 'true';
  const tr = owned ? equipmentTraining(s, 'relic', id) : null;
  const canDissolve = canDissolveRelic(s, id);
  return {
native: offer(nativeSlot), natal: offer('natal'), wornSlot, bound: s.natalWeaponId === id,
    boundAndWorn: isActiveNatalWeapon(s, id), inIndependentNatalSlot: wornSlot === 'natal',
    independentSlotOpen: natalSlotUnlocked(s), enabledByLegacy: !!s.legacyV20Privileges?.natalSlot,
    discipleId: disciple ? Number(disciple[0]) : null, form, phantomStage: form === 'phantom' ? phantomStage(s, id) : null,
    phantomBaseScale: form === 'phantom' ? PHANTOM_STAGES[phantomStage(s, id)].baseScale : null,
    activeInscription: owned ? activeRelicInscription(s, id)?.id ?? null : null,
    stars: tr?.stars ?? null, refine: tr?.refinement ?? null, maxStars: !!tr && tr.stars >= MAX_ITEM_STARS, maxRefine: !!tr && tr.refinement >= MAX_ITEM_REFINE,
    recordedStars: s.relicStars[id] ?? null, recordedRefine: s.relicRefineLevels[id] ?? null,
    canDissolve, dissolveEssence: canDissolve ? relicDissolveEssence(s, id) : null, canBind: canSetNatalWeapon(s, id),
    canForge: !!upgradeNatalWeapon(s, id), forgeCost: s.natalWeaponId === id ? natalUpgradeCost(s, id) : null
};
}

const isSpiritFire = (id: string): id is SpiritFireId => Object.hasOwn(SPIRIT_FIRES, id);

export function getItemAvailability(s: GameState, kind: ItemKind, id: string, context: Context = {}): ItemAvailability | null {
  const identity = getItemIdentity(kind, id);
  if (!identity) return null;
  const quantity = held(s, kind, id);
  const history = kind === 'relic' ? s.historicalRelics.includes(id) : kind === 'technique' ? s.historicalTechniques.includes(id) :
    kind === 'spirit-fire' ? s.discoveredSpiritFires.some(f => f === id) : kind === 'codex' ? s.discoveredCodex.includes(id) : null;
  const opt = identity.curatedOptionId;
  const r: ItemAvailability = {
identity, quantity, presence: quantity === null ? 'not-inventory' : quantity > 0 ? 'held' : 'absent',
    history, knownInCodex: identity.codexId === null ? null : s.discoveredCodex.includes(identity.codexId), sceneOpen: identity.system ? s.unlockedSystems.includes(identity.system) : null,
    equip: null, canEquipNow: null, canUseNow: null, use: [], equipped: null, training: null, blueprintMultiplier: null, needed: {}, blockers: [], materialBills: [], unlock: [], cropReplaced: null,
    condition: {
pendingChoice: !!opt && !!s.pendingCuratedPick?.optionIds.includes(opt),
      possibleChoice: opt !== null && (kind !== 'codex' || !s.discoveredCodex.includes(id)) && (!identity.sourceGate.upperRealm || s.ascensionCount > 0),
      sourceUpperRealmOpen: identity.sourceGate.upperRealm ? s.ascensionCount > 0 : null
}
};
  const owned = (quantity ?? 0) > 0;
  if (kind === 'relic' || kind === 'technique') {
    if (owned) {
      const t = equipmentTraining(s, kind, id);
      r.training = { ...t, maxStars: t.stars >= MAX_ITEM_STARS, maxRefine: t.refinement >= MAX_ITEM_REFINE, replica: s.starterReplicaIds.includes(id) };
    }
  }
  if (kind === 'relic') {
    const e = r.equip = relic(s, id, context);
    r.equipped = e.wornSlot !== null; r.canEquipNow = e.native.canEquip || e.natal.canEquip;
    r.canUseNow = r.canEquipNow || (r.equipped && effectiveRelics(s).includes(id));
    const slot = e.native.slot;
    const firstRealm = (completed: string[]) => REALMS.find(({ index }) => gearSlots({ ...s, realmIndex: index }, completed).includes(slot))?.index ?? null;
    r.unlock = [{ slot, ordinaryRealm: firstRealm([]), ...(slot === 'armor' && { withLoneSwordRealm: firstRealm(['lone_sword']) }) },
    { slot: 'natal', ordinaryRealm: 4, gearSoulTier: 4, legacyPrivilege: 'natalSlot', beforeRealm6MustBeBound: true }];
    r.blockers = [...e.native.blockers];
    r.needed.socket = e.native.slot; r.needed.occupiesTrialSlots = activePracticeTrial(s)?.rules.maxEquippedRelics;
    r.use.push(action('setNatalWeapon', [id], e.canBind ? null : 'requirement'), action('upgradeNatalWeapon', [id], e.canForge ? null : 'requirement'),
      action('dissolveIdleRelic', [id], e.canDissolve ? null : 'protected'));
  } else if (kind === 'technique') {
    const t = TECHNIQUE_MAP[id]; const worn = s.equippedTechniques.includes(id); r.equipped = worn;
    r.canUseNow = owned && (worn || s.equippedTechniques.length < techniqueSlots(s));
    r.use.push(action('unlockTechnique', [id], canLearnTechnique(s, t) ? null : 'requirement'),
      action('toggleEquipTechnique', [id], !owned ? 'not-held' : worn || s.equippedTechniques.length < techniqueSlots(s) ? null : 'no-room'),
      action('setMainTechnique', [id], !owned ? 'not-held' : s.mainTechniqueId === id ? 'already-active' : null));
    for (const pay of ['spirit', 'deduction'] as const) r.use.push(action('deduceTechniqueMastery', [id, pay], deduceTechniqueMastery(s, id, pay) ? null : !owned ? 'not-held' : 'requirement'));
    if (!t.treasureOnly) Object.assign(r.needed, { techniqueStones: t.unlockCostStones, techniqueRealm: t.minRealmIndex ?? 4, techniqueWave: t.unlockWave ?? 0 });
  } else if (kind === 'pill') {
    const p = PILL_MAP[id], noPills = !!activePracticeTrial(s)?.rules.forbidPills;
    if (p.battleOnly) {
      r.equipped = s.battlePillSlots.includes(id);
      for (const n of [0, 1] as const) r.use.push(action('setBattlePill', [n, id], equipBattlePill(s, n, id) ? null : !owned ? 'not-held' : 'requirement'));
      // Equipping under a no-pill trial is permitted; taking the prepared medicine is not.
      r.canUseNow = (owned || singularityActive(s, 'alchemy_sage')) && !noPills && alchemyFireUnlocked(s) && r.equipped;
    } else {
      r.use.push(action('consumePill', [id, 1], !owned ? 'not-held' : noPills ? 'trial-no-pills' : null));
      if (!p.potency && !p.isWaste) {
        r.use.push(action('combineBasePills', [id], combinePills(s, id) ? null : 'requirement'), action('refineBasePills', [id], refinePills(s, id) ? null : 'requirement'));
        const to = BATTLE_PILL_CONDENSATION[id]; if (to) r.use.push(action('combineBasePills', [id, to], combinePills(s, id, to) ? null : 'requirement'));
      }
    }
  } else if (kind === 'herb') {
    const p = alchemyPrivileges(s), fire = alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined;
    for (const recipe of CRAFTABLE_PILLS.filter(c => Object.hasOwn(c.ingredients, id))) {
      const bill = herbBill(recipe, s.herbs, p.saveHerb, fire, p.deepMaterials);
      r.materialBills.push({ recipeId: recipe.id, materials: bill.map(({ id, need, owned }) => ({ id, need, owned })) });
      const reason = !s.unlockedSystems.includes('alchemy') ? 'system-closed' : s.alchemy.batch ? 'furnace-busy' :
        !isKnownRecipe(recipe, s.learnedRecipes) ? 'recipe-unknown' : bill.some(m => m.need > m.owned) ? 'not-enough' : null;
      r.use.push({
mode: 'sequence', action: 'brew', args: [recipe.id], steps: [['selectRecipe', recipe.id], ['craftPillNow']],
        ready: reason === null, blockers: reason ? [reason] : []
});
    }
  } else if (kind === 'seed') {
    const herb = HERB_MAP[id], cost = herbSeedPrice(herb, s); r.needed.seedStones = cost;
    const plots = s.caveGrid.flat().filter(c => c.buildingId === 'herb_plot' && c.farm?.keptSec === undefined && c.farm?.herbId !== id);
    const cell = plots.find(c => !c.farm?.herbId) ?? plots[0];
    r.cropReplaced = cell?.farm?.herbId ?? null;
    const reason: ItemBlock | null = !s.unlockedSystems.includes('cave') ? 'system-closed' : !canPlantHerb(herb, s) ? 'requirement' : s.spiritStones < cost ? 'not-enough' : !cell ? 'no-valid-cell' : null;
    if (cell) {
      r.needed.sampleCell = { row: cell.row, col: cell.col };
      r.use.push({
mode: 'sequence', action: 'plant', args: [id, cell.row, cell.col], ready: reason === null, blockers: reason ? [reason] : [],
        steps: [['selectBuilding', 'herb_plot'], ['selectSeed', id], ['clickCaveCell', cell.row, cell.col]],
        guard: { previousHerb: cell.farm?.herbId ?? null, plantedAt: cell.farm?.plantedAt ?? null, price: cost, payWith: seedPayment(s, id) }
});
    }
    r.canUseNow = reason === null; r.blockers = reason ? [reason] : [];
  } else if (kind === 'blueprint') {
    const b = CAVE_BUILDING_MAP[id], free = !!b.footprint && carriesUnusedProof(s, 'cave_world');
    const price = caveBuildPayment(s, id, free); r.needed.buildStones = price.stones;
    r.blueprintMultiplier = buildingBlueprintMultiplier(quantity ?? 0);
    const cell = s.caveGrid.flat().find(c => !c.buildingId && canPlaceFootprint(s.caveGrid, id, c));
    const reason: ItemBlock | null = !s.unlockedSystems.includes('cave') ? 'system-closed' :
      (!free && !canBuildCaveBuilding(s, id) || b.blueprint && !caveWondersUnlocked(s)) ? 'requirement' :
        s.spiritStones < price.stones ? 'not-enough' : !cell ? 'no-valid-cell' : null;
    if (cell) { r.needed.sampleCell = { row: cell.row, col: cell.col }; r.use.push(action('placeCaveBuilding', [cell.row, cell.col, id], reason)); }
    r.canUseNow = reason === null; r.blockers = reason ? [reason] : [];
  } else if (kind === 'spirit-fire' && isSpiritFire(id)) {
    r.equipped = s.spiritFire === id;
    r.use.push(action('setSpiritFire', [id], !owned ? 'not-held' : !alchemyFireUnlocked(s) ? 'requirement' : null));
  } else if (kind === 'star-core') {
    const core = Object.values(STAR_CORE_MAP).find(c => c.id === id);
    if (core) {
      r.equipped = s.starCoreSockets.includes(core.id);
      STAR_CORE_REALMS.forEach((_, i) => {
        const patch = socketStarCore(s, i, core.id);
        r.use.push(action('socketStarCore', [i, core.id], context.battleActive ? 'battle-active' : !owned ? 'not-held' :
          !starExtensionsUnlocked(s) || !patch ? 'slot-closed' : !validTalentConnections({ ...s, ...patch }) ? 'disconnected' : null));
      });
    }
  } else if (kind === 'curio') {
    const c = Object.values(CURIO_MAP).find(x => x.id === id);
    if (c) {
r.equipped = s.equippedCurios.includes(c.id); const active = !r.equipped;
      r.use.push(action('displayCurio', [c.id, active], context.battleActive ? 'battle-active' : displayCurio(s, c.id, active) ? null : !owned ? 'not-held' : 'requirement'));
}
  } else if (kind === 'resource' && id === 'timeDew') {
    r.use.push(action('useTimeDewWarp', [], (quantity ?? 0) < 1 ? 'not-enough' : s.timeWarpRemainingSec > MAX_WARP_SECONDS - DEW_SECONDS ? 'cooldown-cap' : null));
  }
  if (kind === 'resource' && (id === 'immortalSeekTokens' || id === 'spiritStones')) {
    const currency = id === 'immortalSeekTokens' ? 'token' : 'stones';
    for (const count of [1, 10] as const) r.use.push(action('drawTreasurePool', [count, currency],
      !s.unlockedSystems.includes('market') ? 'system-closed' : (quantity ?? 0) < count * treasureDrawUnitCost(s, currency) ? 'not-enough' : null));
  }
  if (kind === 'resource' && id === 'heavenShards') {
    // exchangeHeavenShards is a pure quote. It consumes no random numbers and we never apply its patch.
    for (const t of TREASURE_POOL.filter(t => t.rarity === 'mythic')) r.use.push(action('exchangeHeavenShards', [t.kind, t.itemId],
      !s.unlockedSystems.includes('market') ? 'system-closed' : exchangeHeavenShards(s, t.kind, t.itemId) ? null : 'requirement'));
  }
  if (kind === 'resource' && id === 'longevityChests') r.use.push(action('openLongevityChest', [false], owned ? null : 'not-held'));
  if (r.canUseNow === null && r.use.length) r.canUseNow = r.use.some(a => a.ready);
  return r;
}
