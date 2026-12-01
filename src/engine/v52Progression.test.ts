import { afterEach, describe, expect, it } from 'vitest';
import { immortalRankName, rankGateWave, realmForce, subStageCost } from '../data/heartDemon';
import { IMMORTAL_REALM_INDEX, REALMS } from '../data/realms';
import { cultivationOpponent, useGameStore } from '../store/useGameStore';
import { battlePower } from './arenaEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';

const get = useGameStore.getState;
const set = useGameStore.setState;
afterEach(() => set(useGameStore.getInitialState(), true));

describe('境内冲关与上界道果', () => {
  it('两次小阶按灵气结算并即时提高六维，旧档承接原瓶颈', () => {
    const base = createInitialState(1000);
    const index = 4;
    const qi = REALMS[index].qiCap;
    set({ ...base, realmIndex: index, qi });
    const before = computeDerivedStats(get());
    const cost = subStageCost(get());
    get().attemptBreakthrough();
    expect(get()).toMatchObject({ realmIndex: index, realmSubStage: 1, qi: qi - cost });
    const middle = computeDerivedStats(get());
    for (const id of Object.keys(before.attributes) as (keyof typeof before.attributes)[]) {
      expect(middle.attributes[id].value).toBeGreaterThan(before.attributes[id].value);
    }
    get().attemptBreakthrough();
    expect(get().realmSubStage).toBe(2);
    expect(get().attemptBreakthrough()).toBeUndefined();
    expect(get().tribulation).toBeNull();
    expect(parseSave(serializeSave(get(), 1000), 1000)?.realmSubStage).toBe(2);
    expect(parseSave(JSON.stringify({ ...base, realmIndex: index, realmSubStage: undefined }), 1000)?.realmSubStage).toBe(2);
    expect(realmForce(index + 1) / realmForce(index)).toBeGreaterThan(2);
    expect(battlePower(computeDerivedStats({ ...base, realmIndex: index + 1 }))).toBeGreaterThan(battlePower(computeDerivedStats({ ...base, realmIndex: index })) * 2);
  });

  it('达深渊门槛后才见仙尊，实战胜出只晋升一次并保留道果', () => {
    const base = { ...createInitialState(1000), realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1, abyssBestWave: rankGateWave(1) - 1 };
    set(base);
    expect(cultivationOpponent(get(), 'rank')).toBeNull();
    set({ abyssBestWave: rankGateWave(1), bodyTemperExp: 1e9,
      equippedRelics: ['relic_cloud_sword', 'relic_roaring_sword'],
      relicStars: { relic_cloud_sword: 5, relic_roaring_sword: 5 }, daoUpgrades: { dao_sword_mult: 5 },
      goldenCoreGrade: 1, immortalTalents: { immortal_vigor: 5 } });
    const duel = get().createCultivationDuel('rank')!;
    duel.setAssist(true);
    for (let i = 0; i < 60 * 180 && !duel.getHud().result; i++) {
      duel.step();
      if (duel.getHud().dashCooldown < .02) duel.triggerDash();
    }
    expect(duel.getHud().result).toBe('victory');
    expect(get()).toMatchObject({ immortalRank: 1, immortalSource: 20 });
    expect(immortalRankName(get().immortalRank)).toBe('地仙');
    expect(get().createCultivationDuel('rank')).toBeNull();
    expect(parseSave(serializeSave(get(), 1000), 1000)?.immortalRank).toBe(1);
  });
});
