import v19 from '../../scripts/v8-01/fixtures/v19.json';
import { readGameBackup } from './historicalSave';
import { productArt } from '../components/panels/market/marketProduct';
import { UNIFIED_HUD_ICONS, UNIFIED_TILE_ART } from '../data/unifiedArtManifest';
import { describe, expect, it } from 'vitest';
import { BAZAAR_PRODUCT_MAP, BAZAAR_FREE_REROLLS, BAZAAR_PRODUCTS, BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { HEAVEN_EXCHANGE_COST, TREASURE_DRAW_COST } from '../data/gacha';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import { isBazaarProductEligible, bazaarRerollCost, buyBazaarSlot, makeBazaarSlot, rerollBazaar, toggleLockBazaarSlot } from './bazaarEngine';
import { drawTreasurePool, exchangeHeavenShards } from './gachaEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

function unlocked(): GameState {
  return { ...createInitialState(1000), realmIndex: 3, unlockedSystems: REALMS[3].unlocksSystems,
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
    state = { ...state, ...free, bestTowerWave: 20, imprintedSweepWave: 20 };
    const paid = rerollBazaar(state, 'stones', () => 0)!;
    expect(paid.spiritStones).toBe(state.spiritStones - bazaarRerollCost(state.bazaar, 'stones'));
    expect(calculateOfflineProgress(state, BAZAAR_REFRESH_RESET_SEC - 1).nextState.bazaar).toBeUndefined();
    const offline = calculateOfflineProgress(state, BAZAAR_REFRESH_RESET_SEC);
    expect(offline.nextState.bazaar).toMatchObject({ rerollCount: 0, freeRerolls: BAZAAR_FREE_REROLLS });
    expect(offline.summary.immortalSeekTokensGained).toBe(5);
  });

  it('筑基存档往返保留交易状态', () => {
    useGameStore.setState(unlocked());
    const store = useGameStore.getState();
    store.setWishArchetype('sword');
    expect(store.toggleLockBazaarSlot(0)).toBe(true);
    expect(store.buyBazaarSlot(0)).toBe(true);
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
    useGameStore.getState().recordTowerBossDefeat(65, true);
    const awarded = useGameStore.getState();
    expect(awarded).toMatchObject({ towerTokenWave: 65, immortalSeekTokens: state.immortalSeekTokens + 1 });
    const restored = parseSave(serializeSave(awarded, 1000), 1000)!;
    expect(restored.towerTokenWave).toBe(65);
    useGameStore.setState(restored);
    useGameStore.getState().recordTowerBossDefeat(65, true);
    expect(useGameStore.getState().immortalSeekTokens).toBe(awarded.immortalSeekTokens);
  });
});

describe('仙坊供货', () => {
  it('筑基连续刷新，不越级，保留锁货和末格折扣', () => {
    const s = unlocked();
    s.bestTowerWave = 15;
    s.spiritStones = 1e8;
    for (const id of ['seed:nether_lotus','codex:codex_herb_nether_lotus','scroll:tech_thunder_gate'])
      expect(isBazaarProductEligible(BAZAAR_PRODUCT_MAP[id],s),id).toBe(false);
    const blocked = ['pill','blueprint','spirit-fire','reforge-stone','star-core','curio','relic-blank'];
    for (const p of Object.values(BAZAAR_PRODUCT_MAP))
      if (blocked.includes(p.category)) expect(isBazaarProductEligible(p,s),p.id).toBe(false);
    for (let i=0; i<40; i++) {
      const patch = rerollBazaar(s, 'stones', () => i/40, 1000)!;
      expect(patch).toBeTruthy();
      Object.assign(s,patch);
      const { slots, oddity } = s.bazaar;
      expect(slots).toHaveLength(5);
      expect(slots[0].category).toBe('seed');
      expect(['technique','scroll']).toContain(slots[1].category);
      expect(slots[2].category).toBe('seed');
      expect(['codex','token']).toContain(slots[3].category);
      expect(slots[4].discount).toBeGreaterThan(0);
      if (i === 0) expect(oddity?.slot.category).toBe('seed');
      for (const lot of oddity ? [...slots, oddity.slot] : slots) {
        expect(blocked).not.toContain(lot.category);
        expect(isBazaarProductEligible(BAZAAR_PRODUCT_MAP[lot.productId],s)).toBe(true);
      }
    }
    Object.assign(s,toggleLockBazaarSlot(s,0));
    expect(rerollBazaar(s,'stones')!.bazaar!.slots[0]).toEqual(s.bazaar.slots[0]);
  });

  it('金丹也须先开丹房、异火、奇观、星盘与图鉴', () => {
    const s = unlocked();
    s.realmIndex = 4;
    s.unlockedSystems = REALMS[4].unlocksSystems.filter(id => id !== 'alchemy' && id !== 'codex');
    const available = () => new Set(Object.values(BAZAAR_PRODUCT_MAP).filter(p => isBazaarProductEligible(p,s)).map(p=>p.category));
    for (const kind of ['pill','spirit-fire','blueprint','star-core','codex'] as const) expect(available().has(kind)).toBe(false);
    s.unlockedSystems.push('alchemy','codex');
    s.daoTiers.alchemy_sage = s.daoTiers.cave_world = 2;
    for (const kind of ['pill','spirit-fire','blueprint','codex','reforge-stone','relic-blank'] as const) expect(available().has(kind),kind).toBe(true);
  });

  it('旧档未锁的超前货下次刷新替换，锁位保留原价', () => {
    const s = unlocked();
    s.bazaar.slots[0] = {...makeBazaarSlot(BAZAAR_PRODUCT_MAP['seed:nether_lotus'],.2),locked:true};
    s.bazaar.slots[1] = makeBazaarSlot(BAZAAR_PRODUCT_MAP['pill:hidden_venom_pill']);
    const fresh = rerollBazaar(s,'stones')!.bazaar!;
    expect(fresh.slots[0]).toEqual(s.bazaar.slots[0]);
    expect(fresh.slots.slice(1).every(slot=>isBazaarProductEligible(BAZAAR_PRODUCT_MAP[slot.productId],s))).toBe(true);
  });

  it('每个货号都有实物绘本图，蒙面货只展示匣子', () => {
    for (const p of Object.values(BAZAAR_PRODUCT_MAP)) {
      const art = productArt(p);
      expect(art,p.id).toBeTruthy();
      expect([UNIFIED_HUD_ICONS.info, UNIFIED_TILE_ART.empty_plot],p.id).not.toContain(art);
      expect(productArt(p,true)).toBe(UNIFIED_HUD_ICONS.chest_full);
    }
  });

  it('V22 货架刷新与存档往返不丢账', () => {
    expect(readGameBackup(JSON.stringify(v19),v19.lastSavedAt)).toBeNull();
    const base = createInitialState(v19.lastSavedAt);
    const s = readGameBackup(serializeSave(base))!.state;
    expect(s.bazaar.slots).toEqual(base.bazaar.slots);
    Object.assign(s,{realmIndex:3,unlockedSystems:REALMS[3].unlocksSystems,spiritStones:1e6});
    const patch = rerollBazaar(s,'stones',()=>.5);
    expect(patch).toBeTruthy();
    Object.assign(s,patch);
    expect(parseSave(serializeSave(s))?.bazaar).toEqual(s.bazaar);
  });
});
