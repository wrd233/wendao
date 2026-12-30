import { afterEach, describe, expect, it } from 'vitest';
import { BAZAAR_PRODUCT_MAP, ODDITY_LIFETIME_MS, ODDITY_SLOT_INDEX } from '../data/bazaar';
import { CLONE_JOBS } from '../data/clones';
import { REALMS } from '../data/realms';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import { buyBazaarSlot, makeBazaarSlot, marketSlot, rerollBazaar, toggleLockBazaarSlot } from './bazaarEngine';
import { canPlaceFootprint, caveOccupants, moveCaveFootprint } from './caveFootprint';
import { buildCaveCell, planCaveRestoration } from './caveBlueprint';
import { evaluateGameCave } from './caveGrid';
import { advanceClones, resolveJourney } from './cloneEngine';
import { calculateOfflineProgress } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceSect } from './sectEngine';
import { rescueKey, settleRescue } from './rescueEngine';

const now = 100_000;
const base = (realmIndex = 5): GameState => ({
  ...createInitialState(now), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems,
  qi: 900_000, spirit: 1100, spiritStones: 250_000, bestTowerWave: 25, realmSubStage: 2,
});
const get = useGameStore.getState;
const set = useGameStore.setState;
afterEach(() => set(useGameStore.getInitialState(), true));

describe('六方洞府、黑市与老祖救援', () => {
  it('拓府保留田地坐标与生长，奇观占位、调换、相生和阵图跟随真实足印', () => {
    const state = base();
    state.daoTiers.cave_world = 2;
    state.reincarnationCount = 1;
    state.daoUpgrades = { dao_cave_blueprint: 1 };
    state.bazaar.blueprints = { sword_corridor: 1, thunder_hall: 1, taiji_pool: 1 };
    const farm = buildCaveCell(4, 4, 'herb_plot', now);
    farm.farm!.progressSec = 91;
    state.caveGrid[4][4] = farm;
    set(state);
    expect(get().expandCave()).toBe(true);
    expect(get().caveGrid).toHaveLength(6);
    expect(get().caveGrid[4][4]).toBe(farm);
    expect(get().expandCave()).toBe(false);
    expect(get().placeCaveBuilding(5, 5, 'taiji_pool')).toBe(false);
    expect(get().placeCaveBuilding(3, 3, 'taiji_pool')).toBe(false);
    expect(get().placeCaveBuilding(1, 2, 'taiji_pool')).toBe(true);
    expect(get().placeCaveBuilding(2, 3, 'spirit_spring')).toBe(false);
    expect(get().placeCaveBuilding(2, 4, 'spirit_spring')).toBe(true);
    expect(get().placeCaveBuilding(1, 0, 'thunder_hall')).toBe(true);
    expect(get().placeCaveBuilding(1, 4, 'sword_corridor')).toBe(true);
    const cave = evaluateGameCave(get());
    expect(cave.cells[2][3].qiPerSec).toBe(0);
    expect(cave.cells[2][4].generatesBonusCount).toBeGreaterThan(0);
    expect(cave.thunderDamageBonus).toBeGreaterThan(0);
    expect(cave.relations).toContainEqual(expect.objectContaining({ from: { row: 2, col: 3 }, to: { row: 2, col: 4 }, kind: 'generate' }));
    expect(moveCaveFootprint(get().caveGrid, { row: 1, col: 2 }, { row: 5, col: 5 })).toBeNull();
    expect(get().moveOrSwapCaveCell(4, 4, 5, 5)).toBe(true);
    expect(get().moveOrSwapCaveCell(1, 0, 1, 4)).toBe(false);
    expect(get().moveOrSwapCaveCell(1, 2, 3, 2)).toBe(true);
    expect(caveOccupants(get().caveGrid).get('4:3')?.buildingId).toBe('taiji_pool');
    expect(canPlaceFootprint(get().caveGrid, 'sword_corridor', { row: 3, col: 1 })).toBe(false);
    get().saveCaveBlueprint();
    const restored = parseSave(serializeSave(get(), now), now)!;
    expect(restored.caveGrid[5][5].farm).toEqual(farm.farm);
    expect(restored.caveGrid[3][2].buildingId).toBe('taiji_pool');
    expect(restored.caveBlueprint).toHaveLength(6);
    expect(() => planCaveRestoration({ ...restored, caveGrid: base().caveGrid })).not.toThrow();
  });

  it('锁定奇货可跨刷新、八小时闭关和储存；过期货与重复购买均不结算', () => {
    const state = base();
    state.daoTiers.alchemy_sage = 2;
    const rolled = { ...state, ...rerollBazaar(state, 'stones', () => 0, now)! };
    const slot = marketSlot(rolled.bazaar, ODDITY_SLOT_INDEX, now)!;
    expect(slot.productId).toBe('spirit-fire:nether');
    expect(marketSlot(rolled.bazaar, ODDITY_SLOT_INDEX, now + ODDITY_LIFETIME_MS)).toBeUndefined();
    expect(buyBazaarSlot(rolled, ODDITY_SLOT_INDEX, now + ODDITY_LIFETIME_MS)).toBeNull();
    const locked = { ...rolled, ...toggleLockBazaarSlot(rolled, ODDITY_SLOT_INDEX, now)! };
    const refreshed = { ...locked, ...rerollBazaar(locked, 'stones', () => .99, now + 5000)! };
    const rested = { ...refreshed, ...calculateOfflineProgress(refreshed, 8 * 3600, () => .99).nextState };
    const later = now + 8 * 3600 * 1000;
    const restored = parseSave(serializeSave(rested, later), later)!;
    expect(marketSlot(restored.bazaar, ODDITY_SLOT_INDEX, later)).toEqual({ ...slot, locked: true });
    const purchased = { ...restored, ...buyBazaarSlot(restored, ODDITY_SLOT_INDEX, later)! };
    expect(purchased.spiritFires).toContain('nether');
    expect(purchased.spiritStones).toBe(restored.spiritStones - slot.price);
    expect(buyBazaarSlot(purchased, ODDITY_SLOT_INDEX, later)).toBeNull();
  });

  it('黑市图纸、洗练石和器胚各走自己的交付路径', () => {
    for (const id of ['blueprint:taiji_pool', 'reforge-stone:superb', 'relic-blank:relic_thunder_box']) {
      const state = base();
      state.bazaar.oddity = { slot: makeBazaarSlot(BAZAAR_PRODUCT_MAP[id]), expiresAt: now + ODDITY_LIFETIME_MS };
      const update = buyBazaarSlot(state, ODDITY_SLOT_INDEX, now, () => .6)!;
      if (id.startsWith('blueprint')) expect(update.bazaar?.blueprints.taiji_pool).toBe(1);
      if (id.startsWith('reforge')) expect(update.reforgeStones).toBe(2);
      if (id.startsWith('relic')) {
        expect(update.ownedRelics).toContain('relic_thunder_box');
        expect(update.relicAffixes?.relic_thunder_box.map(({ grade }) => grade)).toEqual([2, 2]);
      }
    }
  });

  it('分身遇险可经历真实擂台并一次结算双份，旧擂台不得重复领奖', () => {
    const state = base();
    state.clones.slots[0].job = 'travel';
    const { nextState } = advanceClones(state, CLONE_JOBS.travel.seconds, 1, () => 0);
    const incoming = { ...state, ...nextState };
    expect(incoming.rescueEvent).toEqual({ source: 'clones', serial: 1 });
    expect(resolveJourney(incoming, 1, { pass: true })).toBeNull();
    const restored = parseSave(serializeSave(incoming, now), now)!;
    expect(restored.rescueEvent).toEqual(incoming.rescueEvent);
    set({ ...restored, bodyTemperExp: 1e7, ownedRelics: ['relic_roaring_sword'], equippedRelics: ['relic_roaring_sword'],
      relicStars: { relic_roaring_sword: 5 }, daoUpgrades: { dao_sword_mult: 5 } });
    const duel = get().createCultivationDuel('rescue')!;
    duel.setAssist(true);
    for (let tick = 0; tick < 60 * 90 && !duel.getHud().result; tick++) {
      duel.step();
      if (duel.getHud().dashCooldown < .02) duel.triggerDash();
    }
    expect(duel.getHud().result).toBe('victory');
    expect(get()).toMatchObject({ rescueEvent: null, herbs: { nether_lotus: 4 }, bazaar: { blueprints: { taiji_pool: 2 } } });
    expect(get().createCultivationDuel('rescue')).toBeNull();
  });

  it('高危宗门远征发出求援，护回弟子后接管在途灵脉', () => {
    const state = base(6);
    state.sect = { name: '云山宗', faith: 10, serial: 2, controlledVeins: ['jade_spring'],
      expedition: { veinId: 'bamboo_glen', discipleId: 1, remainingSec: 1, contested: false },
      disciples: [{ id: 1, name: '陆承松', root: 'metal', trait: 'blade_bone', rank: 1, job: 'guard', progressSec: 0 }] };
    const contested = { ...state, ...advanceSect(state, 10, () => 0).nextState };
    expect(contested.rescueEvent).toEqual({ source: 'sect', veinId: 'bamboo_glen', discipleId: 1 });
    const restored = parseSave(serializeSave(contested, now), now)!;
    const key = rescueKey(restored.rescueEvent!);
    const changes = settleRescue(restored, key)!;
    expect(changes).toMatchObject({ rescueEvent: null, sect: { expedition: null, controlledVeins: ['jade_spring', 'bamboo_glen'] },
      herbs: { ancient_star_lotus: 8 }, bazaar: { blueprints: { thunder_hall: 2 } } });
    expect(settleRescue({ ...restored, ...changes }, key)).toBeNull();
  });
});
