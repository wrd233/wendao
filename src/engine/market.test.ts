import { describe, expect, it } from 'vitest';
import { BAZAAR_FREE_REROLLS, BAZAAR_PRODUCTS, BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { HEAVEN_EXCHANGE_COST, TREASURE_DRAW_COST } from '../data/gacha';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import { bazaarRerollCost, buyBazaarSlot, makeBazaarSlot, rerollBazaar, toggleLockBazaarSlot } from './bazaarEngine';
import { drawTreasurePool, exchangeHeavenShards } from './gachaEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

function unlocked(): GameState {
  return { ...createInitialState(1000), realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems,
    immortalSeekTokens: 60, spirit: 1000, spiritStones: 10_000 };
}

describe('V4.2 万宝仙坊与问剑寻宝', () => {
  it('双保底跨批累计，十连逐抽更新，余额不足时整批失败', () => {
    let state = unlocked();
    for (let batch = 0; batch < 5; batch++) {
      const draw = drawTreasurePool(state, 10, 'token', () => 0)!;
      expect(draw.items.map(({ rarity }) => rarity)).toEqual([
        ...Array(9).fill('common'), batch === 4 ? 'mythic' : 'epic',
      ]);
      state = { ...state, ...draw.nextState };
    }
    expect(state.gacha).toMatchObject({ totalDraws: 50, pityEpic: 0, pityMythic: 0 });
    const draw = drawTreasurePool(state, 1, 'stones', () => 0)!;
    expect(draw.nextState).toMatchObject({ spiritStones: state.spiritStones - TREASURE_DRAW_COST.stones,
      gacha: { pityEpic: 1, pityMythic: 1, totalDraws: 51 } });
    expect(drawTreasurePool({ ...state, immortalSeekTokens: 9 }, 10, 'token')).toBeNull();
  });

  it('重复逐级升星，满星溢出可定向兑换，升星实际提高装配属性', () => {
    const state = unlocked();
    const draw = drawTreasurePool(state, 10, 'token', () => 0)!;
    expect(draw.items.slice(0, 5).map(({ fromStar, toStar, shardsGained }) => [fromStar, toStar, shardsGained]))
      .toEqual([[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [5, 5, 1]]);
    expect(draw.items.at(-1)).toMatchObject({ kind: 'relic', isNew: true, fromStar: 0, toStar: 1 });
    expect(computeDerivedStats({ ...state, ...draw.nextState }).swordAttackSpeed)
      .toBeGreaterThan(computeDerivedStats(state).swordAttackSpeed);
    const exchange = exchangeHeavenShards({ ...state, gacha: { ...state.gacha, heavenShards: HEAVEN_EXCHANGE_COST } },
      'technique', 'tech_taixu_heart')!;
    expect(exchange.result).toMatchObject({ isNew: true, rarity: 'mythic', toStar: 1 });
    expect(exchange.nextState.gacha.heavenShards).toBe(0);
  });

  it('保留锁格并优先免费刷新，买入一次入库，满两小时恢复免费额度', () => {
    let state = unlocked();
    state.bazaar.slots = BAZAAR_PRODUCTS.slice(0, 5).map((product) => makeBazaarSlot(product));
    state = { ...state, ...toggleLockBazaarSlot(state, 1) };
    const slot = state.bazaar.slots[1];
    state = { ...state, ...buyBazaarSlot(state, 1) };
    expect(state.bazaar.seeds.crimson_ginseng).toBe(1);
    expect(buyBazaarSlot(state, 1)).toBeNull();
    useGameStore.setState(state);
    const garden = useGameStore.getState();
    garden.selectBuilding('herb_plot');
    garden.clickCaveCell(0, 0);
    garden.selectSeed('crimson_ginseng');
    garden.clickCaveCell(0, 0);
    expect(useGameStore.getState().caveGrid[0][0].farm?.herbId).toBe('crimson_ginseng');
    expect(useGameStore.getState().bazaar.seeds.crimson_ginseng).toBe(0);
    const free = rerollBazaar(state, 'spirit', () => 0)!;
    expect(free).toMatchObject({ spirit: state.spirit, bazaar: { freeRerolls: 0, rerollCount: 1 } });
    expect(free.bazaar!.slots[1]).toEqual({ ...slot, sold: true });
    state = { ...state, ...free, imprintedSweepWave: 20 };
    const paid = rerollBazaar(state, 'stones', () => 0)!;
    expect(paid.spiritStones).toBe(state.spiritStones - bazaarRerollCost(state.bazaar, 'stones'));
    expect(calculateOfflineProgress(state, BAZAAR_REFRESH_RESET_SEC - 1).nextState.bazaar).toBeUndefined();
    const offline = calculateOfflineProgress(state, BAZAAR_REFRESH_RESET_SEC);
    expect(offline.nextState.bazaar).toMatchObject({ rerollCount: 0, freeRerolls: BAZAAR_FREE_REROLLS });
    expect(offline.summary.immortalSeekTokensGained).toBe(5);
  });

  it('V11 筑基旧档补齐仙坊和已拥有器物的星级，V12 完整保留交易状态', () => {
    const { bazaar, gacha, wishArchetype, relicStars, techniqueStars, towerTokenWave, ...legacy } = unlocked();
    const migrated = parseSave(JSON.stringify({ ...legacy, schemaVersion: 11, bestTowerWave: 13,
      unlockedSystems: legacy.unlockedSystems.filter((id) => id !== 'market'),
      ownedRelics: [...legacy.ownedRelics, 'relic_cloud_sword'], unlockedTechniques: [...legacy.unlockedTechniques, 'tech_wind_edge'],
    }), 1000)!;
    expect(migrated).toMatchObject({ schemaVersion: 12, immortalSeekTokens: 60, towerTokenWave: 10, wishArchetype, bazaar, gacha,
      relicStars: { ...relicStars, relic_cloud_sword: 1 }, techniqueStars: { ...techniqueStars, tech_wind_edge: 1 },
    });
    expect(migrated.unlockedSystems).toContain('market');
    const seedSlot = migrated.bazaar.slots.findIndex((slot) => slot.category === 'seed');
    expect(seedSlot).toBeGreaterThanOrEqual(0);
    useGameStore.setState(migrated);
    const store = useGameStore.getState();
    store.setWishArchetype('sword');
    expect(store.toggleLockBazaarSlot(seedSlot)).toBe(true);
    expect(store.buyBazaarSlot(seedSlot)).toBe(true);
    expect(store.drawTreasurePool(10, 'token')).toHaveLength(10);
    const traded = useGameStore.getState();
    expect(parseSave(serializeSave(traded, 1000), 1000)).toMatchObject({
      wishArchetype: 'sword', bazaar: traded.bazaar, gacha: traded.gacha, relicStars: traded.relicStars,
      techniqueStars: traded.techniqueStars, immortalSeekTokens: 50,
    });
  });

  it('第 65 层妖王首次击杀发令一次，重打及读档后不重复发放', () => {
    const state = { ...unlocked(), realmIndex: 11, ascensionCount: 1, bestTowerWave: 64, towerTokenWave: 60 };
    useGameStore.setState(state);
    useGameStore.getState().recordTowerBossDefeat(65);
    const awarded = useGameStore.getState();
    expect(awarded).toMatchObject({ towerTokenWave: 65, immortalSeekTokens: state.immortalSeekTokens + 1 });
    const restored = parseSave(serializeSave(awarded, 1000), 1000)!;
    expect(restored.towerTokenWave).toBe(65);
    useGameStore.setState(restored);
    useGameStore.getState().recordTowerBossDefeat(65);
    expect(useGameStore.getState().immortalSeekTokens).toBe(awarded.immortalSeekTokens);
  });
});
