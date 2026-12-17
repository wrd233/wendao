import v19 from '../../scripts/v8-01/fixtures/v19.json';
import { describe, expect, it } from 'vitest';
import { RELICS, RELIC_MAP } from '../data/relicsAndTechniques';
import { REALMS } from '../data/realms';
import { EQUIPMENT_SLOTS } from '../data/gearSets';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { equipRelicSlot, equipmentPatch } from './gearSetEngine';
import { getItemAvailability, recheckItemSequence } from './itemAvailability';
import { prepareBattleMedicine } from './battleMedicine';
import { getItemIdentity } from './itemCatalog';
import type { GameState } from '../types/game';

const base = (): GameState => createInitialState(1780000000000);
const fresh = (realm = 4): GameState => ({
...base(), realmIndex: realm, unlockedSystems: REALMS[realm].unlocksSystems,
  ownedRelics: RELICS.map(r => r.id), daoTiers: { gear_soul: 4, alchemy_sage: 2, talent_sovereign: 3, cave_world: 2 }, spiritStones: 120000, spirit: 5000
});
const get = (s: GameState, id: string) => getItemAvailability(s, 'relic', id)!;
const iron = 'relic_iron_cleaver', armor = 'relic_jiuxiao_armor', caseId = 'relic_qingming_case';
const start = 'relic_wooden_sword', silk = 'relic_silk_sword';

describe('state-specific item availability', () => {
  it('agrees for each of 49 pieces with real native/natal equip across all realms and a restricted trial', () => {
    for (const realm of REALMS.map(r => r.index)) for (const unlimited of [true, false]) {
      const s = fresh(realm);
      if (!unlimited) s.trials = { completed: [], activeId: 'lone_sword' };
      for (const r of RELICS) {
        const result = get(s, r.id).equip!;
        for (const opt of [result.native, result.natal]) {
          const actual = equipRelicSlot(s, opt.slot, r.id);
          if (opt.canEquip !== !!actual) throw Error([realm, unlimited, r.id, opt.slot, opt.blockers.join(',')].join('/'));
          expect(opt.wouldReplace).toBe(s.equippedBySlot[opt.slot] === r.id ? null : s.equippedBySlot[opt.slot]);
        }
      }
    }
  });
  it('separates being allowed to replace from actually being a new or improved weapon', () => {
    const s = fresh();
    const baseline = equipRelicSlot(s, 'weapon', start)!; Object.assign(s, baseline);
    expect(get(s, start).equip?.native).toMatchObject({ canEquip: true, wouldReplace: null });
    expect(get(s, silk).equip?.native).toMatchObject({ canEquip: true, wouldReplace: start });
    expect(get(s, silk).history).toBe(false);
    expect(get(s, caseId).equip?.native.slot).toBe('artifact');
  });
  it('gives ordinary/early armor requirements, trial cap, and distinct reason when the disciple holds it', () => {
    const s = fresh(2);
    expect(get(s, armor).equip?.native.blockers).toContain('slot-closed');
    s.trials.completed = ['lone_sword'];
    expect(get(s, armor).unlock[0]).toMatchObject({ ordinaryRealm: 4, withLoneSwordRealm: 2 });
    expect(get(s, armor).equip?.native.canEquip).toBe(true);
    s.trials.activeId = 'lone_sword'; Object.assign(s, equipRelicSlot(s, 'weapon', start));
    expect(get(s, armor).equip?.native.blockers).toContain('trial-cap');
    s.sectTeaching = { 42: { relicId: iron } };
    expect(get(s, iron).equip).toMatchObject({ form: 'true', discipleId: 42, canDissolve: false, native: { canEquip: false, blockers: ['disciple-held'] } });
  });
  it('preserves bound vs worn vs extra natal seat and early legacy rights without moving a relic', () => {
    const s = fresh(2); s.daoTiers = {}; s.natalWeaponId = iron;
    s.legacyV20Privileges = { fullSeals: [], sectInfusion: false, natalSlot: true };
    const bound = get(s, iron).equip!;
    expect(bound).toMatchObject({ enabledByLegacy: true, bound: true, boundAndWorn: false, inIndependentNatalSlot: false, natal: { canEquip: true } });
    expect(get(s, silk).equip?.natal.blockers).toContain('bound-only');
    Object.assign(s, equipRelicSlot(s, 'natal', iron)); expect(get(s, iron).equip).toMatchObject({ inIndependentNatalSlot: true, boundAndWorn: true });
    expect(get(s, iron).equip?.native.movedFrom).toBe('natal');
    expect(getItemAvailability(s, 'relic', start, { battleActive: true })?.equip?.native.blockers).toContain('battle-active');
    expect(s.equippedBySlot.natal).toBe(iron);
  });
  it('does not turn codex, historical records and star records into physical copies; distinguishes replicas and phantom seals', () => {
    const s = fresh(2); s.historicalRelics = [iron]; s.ownedRelics = []; s.discoveredCodex = [RELIC_MAP[iron].codexId];
    s.relicStars = { [iron]: 5 }; s.relicRefineLevels = { [iron]: 8 };
    expect(get(s, iron)).toMatchObject({ quantity: 0, presence: 'absent', knownInCodex: true, history: true, canEquipNow: false, training: null, equip: { recordedStars: 5, form: 'absent' } });
    s.ownedRelics = [iron]; s.starterReplicaIds = [iron];
    expect(get(s, iron).equip).toMatchObject({ form: 'replica', stars: 1, refine: 0, recordedStars: 5 });
    s.starterReplicaIds = []; s.phantomRelicIds = [iron]; s.relicRefineLevels[iron] = 0;
    expect(get(s, iron).equip).toMatchObject({ form: 'phantom', phantomStage: 2, maxStars: true, maxRefine: false });
    s.realmIndex = 6; s.relicRefineLevels[iron] = 10;
    expect(get(s, iron).equip).toMatchObject({ form: 'phantom', phantomStage: 4, maxRefine: true });
  });
  it('distinguishes collected, open scene, source gate and pending gate; no free universal use', () => {
    const s = fresh(2), id = 'relic_taixu_blade';
    s.ascensionCount = 0; s.pendingCuratedPick = { optionIds: ['relic:' + id, 'relic:' + armor, 'relic:' + caseId] };
    const entry = get(s, id); expect(entry).toMatchObject({ quantity: 1, canEquipNow: true, condition: { sourceUpperRealmOpen: false, pendingChoice: true, possibleChoice: false } });
    expect(getItemAvailability(s, 'codex', 'codex_herb_jade_orchid')?.canUseNow).toBeNull();
    expect(getItemAvailability(s, 'offer', 'token:large')?.presence).toBe('not-inventory');
    expect(getItemAvailability(s, 'resource', 'timeDew')?.history).toBeNull();
    expect(getItemAvailability(s, 'resource', 'something-new')).toBeNull();
    expect(getItemAvailability(s, 'resource', 'spirit')?.quantity).toBe(s.spirit);
    expect(getItemAvailability(s, 'resource', 'pendingCuratedPicks')?.quantity).toBe(1);
  });
  it('keeps herb, seed and codex inventory independent; recipe bills do not spend stock', () => {
    const s = fresh(); s.herbs = { green_spirit_grass: 1 }; s.bazaar.seeds = { green_spirit_grass: 3 }; s.discoveredCodex.push('codex_herb_green');
    const before = JSON.stringify(s);
    expect(getItemAvailability(s, 'herb', 'green_spirit_grass')).toMatchObject({ quantity: 1, knownInCodex: true });
    expect(getItemAvailability(s, 'seed', 'green_spirit_grass')).toMatchObject({ quantity: 3, needed: { seedStones: 0 } });
    expect(getItemAvailability(s, 'codex', 'codex_herb_green')?.quantity).toBe(1);
    expect(getItemAvailability(s, 'herb', 'green_spirit_grass')?.materialBills.find(b => b.recipeId === 'qi_gathering_pill')?.materials[0]).toMatchObject({ id: 'green_spirit_grass', owned: 1 });
    expect(JSON.stringify(s)).toBe(before);
  });
  it('composes only actual Store calls and cannot demolish a plot, replant a protected herb or take over an unrelated furnace', () => {
    const s = fresh(), id = 'jade_dew_orchid';
    s.bazaar.seeds[id] = 1;
    // Create one isolated usable plot; the old paid crop is deliberately visible to the caller.
    s.caveGrid = [[{ row: 0, col: 0, buildingId: 'herb_plot', farm: { herbId: 'snowbell', plantedAt: 77, progressSec: 1 } }]];
    s.selectedBuildingId = null;
    const plant = getItemAvailability(s, 'seed', id)?.use.find(u => u.action === 'plant');
    if (!plant || plant.action !== 'plant') throw Error('expected isolated plot');
    expect(plant.steps).toEqual([['selectBuilding', 'herb_plot'], ['selectSeed', id], ['clickCaveCell', 0, 0]]);
    expect(recheckItemSequence(s, plant, { beforeSelection: true })).toBe('crop-consent');
    expect(recheckItemSequence(s, plant, { allowReplaceCrop: true })).toBe('selection-changed');
    s.selectedBuildingId = 'herb_plot'; s.selectedSeedId = id;
    expect(recheckItemSequence(s, plant, { allowReplaceCrop: true })).toBeNull();
    s.caveGrid[0][0].farm!.keptSec = 0;
    expect(recheckItemSequence(s, plant, { allowReplaceCrop: true })).toBe('cell-changed');
    s.herbs.green_spirit_grass = 5; s.alchemy.batch = null; s.alchemy.selectedRecipeId = 'toxic_fiend_pill';
    const brew = getItemAvailability(s, 'herb', 'green_spirit_grass')!.use.find(u => u.action === 'brew' && u.args[0] === 'qi_gathering_pill');
    if (!brew || brew.action !== 'brew') throw Error('expected known recipe');
    expect(brew.steps).toEqual([['selectRecipe', 'qi_gathering_pill'], ['craftPillNow']]);
    expect(recheckItemSequence(s, brew)).toBe('selection-changed');
    s.alchemy.selectedRecipeId = 'qi_gathering_pill';
    expect(recheckItemSequence(s, brew)).toBeNull(); s.herbs.green_spirit_grass = 0;
    expect(recheckItemSequence(s, brew)).toBe('not-enough');
  });
  it('forbids ordinary consumption in a no-pill trial; battle-only preparation is not immediate consumption', () => {
    const s = fresh(4); s.pills = { qi_gathering_pill: 35, battle_wind: 1 }; s.trials.activeId = 'no_pills';
    expect(getItemAvailability(s, 'pill', 'qi_gathering_pill')?.use[0]).toMatchObject({ action: 'consumePill', ready: false, blockers: ['trial-no-pills'] });
    const battle = getItemAvailability(s, 'pill', 'battle_wind')!;
    expect(battle.use.every(a => a.action === 'setBattlePill')).toBe(true); expect(battle.use[0].ready).toBe(true);
    expect(battle.canUseNow).toBe(false);
    s.trials.activeId = null;
    expect(getItemAvailability(s, 'pill', 'qi_gathering_pill')?.use[0].ready).toBe(true);
  });
  it('separates an empty battle bottle from an already slotted alchemy aura: cannot newly equip, still triggers', () => {
    const s = fresh(4); s.activeSingularities = ['alchemy_sage']; s.pills = {}; s.battlePillSlots = ['battle_fury', null];
    const item = getItemAvailability(s, 'pill', 'battle_fury')!;
    expect(item.quantity).toBe(0); expect(item.use.every(u => !u.ready)).toBe(true);
    expect(prepareBattleMedicine(s, () => .5).used).toContain('battle_fury');
    expect(item.canUseNow).toBe(true); s.battlePillSlots = [null, null];
    expect(getItemAvailability(s, 'pill', 'battle_fury')?.canUseNow).toBe(false);
  });
  it('distinguishes wallet availability from drawing a random award, and will not exchange for a maxed item', () => {
    const s = fresh(4); s.immortalSeekTokens = 1; s.gacha = { ...s.gacha, heavenShards: 12 };
    const before = JSON.stringify(s);
    expect(getItemAvailability(s, 'resource', 'immortalSeekTokens')?.use.map(u => u.ready)).toEqual([true, false]);
    const p = getItemAvailability(s, 'resource', 'heavenShards')!;
    expect(p.use.some(a => a.action === 'exchangeHeavenShards' && a.ready)).toBe(true); expect(JSON.stringify(s)).toBe(before);
    s.relicStars.relic_danhuo_robe = 5;
    expect(getItemAvailability(s, 'resource', 'heavenShards')?.use.find(a => a.args[1] === 'relic_danhuo_robe')?.ready).toBe(false);
  });
  it('reports genuine learn and active technique reasons without manufacturing an equipment slot, and precise dew limits', () => {
    const s = fresh(), id = 'tech_wind_edge'; s.unlockedTechniques = []; s.equippedTechniques = [];
    expect(getItemAvailability(s, 'technique', id)?.canEquipNow).toBeNull();
    expect(getItemAvailability(s, 'technique', id)?.use.find(a => a.action === 'toggleEquipTechnique')?.blockers).toContain('not-held');
    s.unlockedTechniques.push(id); expect(getItemAvailability(s, 'technique', id)?.use.find(a => a.action === 'toggleEquipTechnique')?.ready).toBe(true);
    s.timeDew = .5; expect(getItemAvailability(s, 'resource', 'timeDew')?.canUseNow).toBe(false);
    s.timeDew = 1; s.timeWarpRemainingSec = 6300; expect(getItemAvailability(s, 'resource', 'timeDew')?.canUseNow).toBe(true);
    s.timeWarpRemainingSec++; expect(getItemAvailability(s, 'resource', 'timeDew')?.canUseNow).toBe(false);
  });
  it('projects migrated V20 privileges rather than imposing the V21 natal-tier gate on that save', () => {
    // Frozen synthetic base used by the original market migration test; includes old fields, not V21's new trial/sword ledgers.
    const wire = {
...v19, schemaVersion: 20, lastSavedAt: 1780000000000, realmIndex: 7,
      unlockedSystems: REALMS[7].unlocksSystems, daoTiers: { gear_soul: 3 }, everDaoTiers: { gear_soul: 3 },
      awakenedSingularities: [], everAwakenedSingularities: [], activeSingularities: [], ownedRelics: [start, iron], historicalRelics: [start, iron]
};
    const s = parseSave(JSON.stringify(wire)); if (!s) throw Error('synthetic V20 reader rejected');
    expect(s.schemaVersion).toBe(21); expect(s.daoTiers.gear_soul).toBe(3);
    expect(get(s, iron).equip).toMatchObject({ enabledByLegacy: true, independentSlotOpen: true, natal: { canEquip: true } });
    expect(get({ ...s, legacyV20Privileges: null }, iron).equip?.natal.canEquip).toBe(false);
  });
  it('is deterministic and read-only after a real V21 save round trip', () => {
    const s = base();
    Object.assign(s, equipmentPatch({ ...s.equippedBySlot, weapon: start })); s.ownedRelics = [start]; s.historicalRelics = [start];
    const raw = serializeSave(s); const parsed = parseSave(raw)!; const before = JSON.stringify(parsed);
    for (const slot of EQUIPMENT_SLOTS) expect(parsed.equippedBySlot[slot]).toBe(s.equippedBySlot[slot]);
    expect(get(parsed, start)).toEqual(get(parsed, start));
    expect(JSON.stringify(parsed)).toBe(before); expect(getItemIdentity('relic', start)?.name).toBe(RELIC_MAP[start].name);
  });
});
