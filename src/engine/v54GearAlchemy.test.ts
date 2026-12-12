import { afterEach, describe, expect, it } from 'vitest';
import { TECHNIQUE_COMBOS } from '../data/gearDepth';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import { resolveAlchemyBatch, startAlchemyBatch } from './alchemyEngine';
import { prepareBattleMedicine } from './battleMedicine';
import { computeAttributeBasis } from './attributeEngine';
import { evaluateGameCave } from './caveGrid';
import { chooseRelicReforge, immortalReforgeQuote, startRelicReforge } from './gearDepthEngine';
import { towerIncome } from './towerProgress';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const base = (): GameState => ({
  ...createInitialState(1000), daoTiers: { gear_soul: 1, alchemy_sage: 2 }, realmIndex: 5, unlockedSystems: REALMS[5].unlocksSystems, spirit: 1200, spiritStones: 10_000,
});
afterEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

describe('丹火战备与剑炉洗练', () => {
  it('通透五域并击败仙尊后按域末层报价，每日只可深养三枚材料', () => {
    const original = { ...base(), realmIndex: 11, immortalRank: 5, abyssBestWave: 175, reforgeStones: 4,
      spiritStones: Math.ceil(6 * towerIncome(175)), spirit: 90_000 };
    const now = new Date(2026, 11, 6, 12).getTime();
    expect(immortalReforgeQuote({ ...original, abyssBestWave: 174 }, now)).toBeNull();
    const quote = immortalReforgeQuote(original, now)!;
    expect(quote.stones).toBe(Math.floor(1.22 * towerIncome(175)));
    const relic = 'relic_wooden_sword';
    let state = original;
    for (let index = 0; index < 3; index++) {
      const roll = startRelicReforge(state, relic, 'immortal', () => .6, now);
      expect(roll).not.toBeNull();
      state = { ...state, ...roll };
      state = { ...state, ...chooseRelicReforge(state, false) };
    }
    state = { ...state, ...parseSave(serializeSave(state, now), now) };
    expect(state.spiritStones).toBe(original.spiritStones - 3 * quote.stones);
    expect(state.reforgeStones).toBe(1);
    expect(startRelicReforge(state, relic, 'immortal', () => .6, now)).toBeNull();
    expect(immortalReforgeQuote(state, now + 86_400_000)?.left).toBe(3);
  });
  it('五火改变同一批炉方的实际结算，寒焰减半扣料', () => {
    const cave = evaluateGameCave(base());
    const pill = PILL_MAP.battle_fury;
    const herbs = { green_spirit_grass: 4, crimson_ginseng: 2 };
    const batch = (fire: NonNullable<GameState['spiritFire']>) => startAlchemyBatch(pill, 'gentle', herbs, .2, cave, 1, false, fire)!;
    expect(batch('moon').herbs).toEqual({ green_spirit_grass: 2, crimson_ginseng: 1 });
    expect(resolveAlchemyBatch(batch('lotus').batch, () => .7)).toEqual({ pillId: 'battle_fury_fine', count: 1 });
    expect(resolveAlchemyBatch(batch('thunder').batch, () => .4)).toEqual({ pillId: 'battle_fury', count: 2 });
    expect(resolveAlchemyBatch(batch('nether').batch, () => 0)).toEqual({ pillId: 'refined_waste_pill_nether', count: 2 });
    expect(resolveAlchemyBatch(batch('chaos').batch, () => .24)).toEqual({ pillId: 'battle_fury_celestial', count: 2 });
  });

  it('双丹位消耗真实库存，擂台首个实战帧才扣药，九转药力与绝丹规矩生效', () => {
    const state = { ...base(), pills: { battle_focus: 1, battle_life: 1 },
      battlePillSlots: ['battle_focus', 'battle_life'] as GameState['battlePillSlots'] };
    const gold = prepareBattleMedicine({ ...state, unlockedTalents: ['alchemy_gold'] });
    expect(gold.effects.revive).toBe(1);
    expect(prepareBattleMedicine({ ...state, trials: { activeId: 'no_pills', completed: [] } }).spent).toEqual([]);
    useGameStore.setState(state);
    const duel = useGameStore.getState().createMasterDuel('lu_qingsong')!;
    expect(useGameStore.getState().pills).toEqual(state.pills);
    duel.setPaused(true);
    duel.step();
    expect(duel.triggerDash()).toBe(false);
    expect(useGameStore.getState().pills).toEqual(state.pills);
    duel.setPaused(false);
    duel.step();
    expect(duel.getHud().rage).toBe(100);
    expect(useGameStore.getState().pills).toEqual({ battle_focus: 0, battle_life: 0 });
    duel.step();
    expect(duel.castUltimate()).toBe(true);
  });

  it('洗练对比可跨导入保留，拒绝保留旧值，六种合击均改变派生属性', () => {
    const original: GameState = { ...base(), reforgeStones: 1,
      relicAffixes: { relic_wooden_sword: [{ id: 'keen', grade: 0 }, { id: 'luck', grade: 0 }] } };
    const patch = startRelicReforge(original, 'relic_wooden_sword', true, () => 0)!;
    const rolled = { ...original, ...patch };
    expect(rolled.reforgeStones).toBe(0);
    expect(rolled.relicAffixes).toEqual(original.relicAffixes);
    expect(startRelicReforge(rolled, 'relic_wooden_sword', false)).toBeNull();
    const restored = parseSave(serializeSave(rolled, 1000), 1000)!;
    expect(restored.pendingRelicRoll).toEqual(rolled.pendingRelicRoll);
    expect(chooseRelicReforge(restored, false)?.relicAffixes).toEqual(original.relicAffixes);
    expect(chooseRelicReforge(restored, true)?.relicAffixes.relic_wooden_sword).toEqual(patch.pendingRelicRoll.affixes);
    original.caveGrid[0][0].buildingId = 'spirit_spring';
    for (const combo of TECHNIQUE_COMBOS) {
      const equipped = { ...original, equippedTechniques: [...combo.pair] };
      expect(computeDerivedStats(equipped)[combo.stat], combo.name).toBeGreaterThan(0);
      expect(computeAttributeBasis(equipped, evaluateGameCave(equipped)).modifiers)
        .toContainEqual(expect.objectContaining({ id: combo.id, stat: combo.stat, value: combo.stat === 'swordTrueFraction' ? combo.scale : combo.scale - 1 }));
    }
  });
});
