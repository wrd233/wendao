import { describe, expect, it } from 'vitest';
import { GEAR_SETS, LEGENDARY_EFFECTS } from '../data/gearSets';
import { TECHNIQUE_COMBOS } from '../data/gearDepth';
import { INSCRIPTIONS } from '../data/refining';
import { RELICS, RELIC_MAP, TECHNIQUES } from '../data/relicsAndTechniques';
import { prepareBattleMedicine } from './battleMedicine';
import { GearBattle } from './combat/gearBattle';
import { activeGearSets, equipRelicSlot, equipmentPatch, startingEquipment } from './gearSetEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const base = () => ({ ...createInitialState(1000), daoTiers: { gear_soul: 3, alchemy_sage: 2 }, realmIndex: 8 });

describe('V6.2 四象套装', () => {
  it('49 件法宝、18 部功法、10 组合击、12 种铭文及完整套装部位', () => {
    expect(RELICS).toHaveLength(49);
    expect(TECHNIQUES).toHaveLength(18);
    expect(TECHNIQUE_COMBOS).toHaveLength(10);
    expect(INSCRIPTIONS).toHaveLength(12);
    expect(GEAR_SETS).toHaveLength(9);
    expect(Object.keys(LEGENDARY_EFFECTS)).toHaveLength(16);
    expect(new Set(RELICS.flatMap((relic) => relic.legendaryEffect ?? [])).size).toBe(16);
    for (const set of GEAR_SETS) {
      expect(new Set(set.pieces.map(([id]) => RELIC_MAP['relic_' + id].slot)).size).toBe(4);
    }
  });

  it('同位法宝可从本命席移到兵位，备用装备与升星可往返', () => {
    const state = base();
    const ownedRelics = ['relic_wooden_sword', 'relic_roaring_sword', 'relic_cloud_sword'];
    const equipped = { ...state, ownedRelics, relicStars: { relic_cloud_sword: 4 },
      ...equipmentPatch({ ...state.equippedBySlot, natal: 'relic_roaring_sword' }) };
    const restored = parseSave(serializeSave(equipped, 1000), 1000)!;
    expect(restored.equippedBySlot.weapon).toBe('relic_wooden_sword');
    expect(restored.equippedBySlot.natal).toBe('relic_roaring_sword');
    expect(restored.ownedRelics).toContain('relic_cloud_sword');
    expect(restored.relicStars.relic_cloud_sword).toBe(4);
    const moved = { ...restored, ...equipRelicSlot(restored, 'weapon', 'relic_roaring_sword') };
    expect(moved.equippedBySlot.natal).toBeNull();
    expect(parseSave(serializeSave(moved, 1000), 1000)?.equippedBySlot).toEqual(moved.equippedBySlot);
    expect(equipRelicSlot({ ...restored, realmIndex: 5 }, 'natal', 'relic_cloud_sword')).toBeNull();
  });

  it('万象铭文可从外套装激活三件质变且部位移动不重复计数', () => {
    const state = base();
    const relics = ['relic_cloud_sword', 'relic_qingming_robe', 'relic_qingming_mark', 'relic_star_cannon'];
    const gear = { ...state, ...startingEquipment(state, relics) };
    expect(activeGearSets(gear).find(({ id }) => id === 'qingming')?.four).toBe(false);
    const wildcard = { ...gear, relicInscriptions: { relic_star_cannon: { id: 'set_wildcard', tierId: 'karmic' } } };
    expect(activeGearSets(wildcard).find(({ id }) => id === 'qingming')?.four).toBe(true);
    expect(computeDerivedStats(wildcard).gear?.swordDragon).toBe(true);
  });

  it('明王盾按战斗时间刷新，丹火免费丹仍生效', () => {
    const state = base();
    const ming = { ...state, equippedRelics: ['relic_mingwang_staff', 'relic_mingwang_armor'] };
    const battle = new GearBattle();
    const profile = computeDerivedStats(ming).gear;
    expect(battle.advance(11, profile).shield).toBe(0);
    expect(battle.advance(1, profile).shield).toBe(.25);
    const dan = { ...state, equippedRelics: GEAR_SETS.find(({ id }) => id === 'danhuo')!.pieces.map(([id]) => 'relic_' + id),
      battlePillSlots: ['battle_focus', null] as typeof state.battlePillSlots, pills: { battle_focus: 1 } };
    expect(prepareBattleMedicine(dan, () => .34)).toMatchObject({ effects: { focus: true }, pills: { battle_focus: 1 }, spent: [] });
  });
});
