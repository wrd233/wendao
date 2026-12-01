import { afterEach, describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import type { AttributeId } from '../types/attributes';
import { useGameStore } from '../store/useGameStore';
import { computeSixAttributes } from './attributeEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, FULL_EFFICIENCY_CAP_SEC } from './offlineEngine';
import { createInitialState, parseSave, SCHEMA_VERSION, serializeSave } from './saveEngine';

const get = useGameStore.getState;
afterEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

describe('V4.1 道体与资源底座', () => {
  it('V10 的超额储备可继续生产、投入淬体和推演，并无损写回当前存档', () => {
    const base = createInitialState(1000);
    const cap = REALMS[0].qiCap;
    const legacy = { ...base, schemaVersion: 10, qi: cap + 4000, spirit: 400 };
    const migrated = parseSave(JSON.stringify(legacy), 1000)!;
    expect(migrated).toMatchObject({ schemaVersion: SCHEMA_VERSION, qi: cap + 4000, spirit: 400,
      bodyTemperExp: 0, deductionPoints: 0, longevityChests: {}, longevityChestProgressSec: 0 });
    const offline = calculateOfflineProgress(migrated, 1).nextState;
    expect(offline.qi).toBeGreaterThan(migrated.qi);
    expect(offline.spirit).toBeGreaterThan(migrated.spirit);

    useGameStore.setState(migrated);
    const before = computeDerivedStats(get());
    expect(get().temperBody(.25)).toBe(true);
    expect(get().myriadDeduce(.25)).toBe(true);
    expect(get()).toMatchObject({ qi: cap + 3000, spirit: 300, bodyTemperExp: 1000, deductionPoints: 1 });
    const attributes = computeSixAttributes(get());
    expect(attributes.qiPower.value - before.attributes.qiPower.value).toBeCloseTo(24 * (2 ** .30 - 1));
    expect(attributes.spiritSense.value - before.attributes.spiritSense.value).toBeCloseTo(25 * (2 ** .30 - 1));
    for (const id of Object.keys(attributes) as AttributeId[]) {
      const reading = attributes[id];
      expect(reading.value).toBeCloseTo(reading.sources.reduce((sum, source) => sum + source.value, 0));
    }
    expect(computeDerivedStats(get())).toMatchObject({ attributes });
    expect(computeSixAttributes({ ...get(), deductionPoints: 0 })).toEqual(attributes);
    expect(computeDerivedStats(get()).playerHealthMultiplier).toBeGreaterThan(before.playerHealthMultiplier);
    expect(computeDerivedStats(get()).critChance).toBeGreaterThan(before.critChance);
    expect(get().temperBody(1)).toBe(true);
    expect(get().myriadDeduce(1)).toBe(true);
    expect(get().temperBody(1)).toBe(false);
    expect(get().myriadDeduce(1)).toBe(false);
    expect(parseSave(serializeSave(get(), 1000), 1000)).toMatchObject({
      qi: cap, spirit: 0, bodyTemperExp: 4000, deductionPoints: 4, deductionPointsEarned: 4,
    });
  });

  it('岁华匣跨读档累计余时，按凝成境界入库，单开和全开只兑付一次', () => {
    const base = createInitialState(1000);
    const first = calculateOfflineProgress(base, FULL_EFFICIENCY_CAP_SEC + 3 * 3600).nextState;
    const restored = parseSave(serializeSave({ ...base, ...first }, 1000), 1000)!;
    expect(restored.longevityChests).toEqual({});
    expect(restored.longevityChestProgressSec).toBe(3 * 3600);
    const later = calculateOfflineProgress(restored, FULL_EFFICIENCY_CAP_SEC + 5 * 3600).nextState;
    useGameStore.setState({ ...restored, ...later, realmIndex: 4 });
    expect(get().longevityChests).toEqual({ 0: 2 });
    const before = get();
    expect(get().openLongevityChest()).toMatchObject({ count: 1, spiritStones: 160, spirit: 120,
      mutatedHerbs: { jade_dew_orchid: 1 }, timeDew: 4, daoEssence: 0, immortalSeekTokens: 1 });
    expect(get().openLongevityChest(true)?.count).toBe(1);
    expect(get().openLongevityChest()).toBeNull();
    expect(get().spirit).toBeCloseTo(before.spirit + 240);
    expect(get().immortalSeekTokens).toBe(2);
    expect(get().discoveredCodex).toContain('codex_herb_jade_orchid');
  });
});
