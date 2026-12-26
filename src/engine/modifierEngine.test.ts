import { describe, expect, it } from 'vitest';
import { CODEX_SYNERGIES } from '../data/codex';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState } from './saveEngine';

describe('分层乘区与跨系统桥接', () => {
  it('基础和固定值先求和，加算层相加，金丹、周天和道果独立相乘', () => {
    const state = createInitialState(42);
    state.discoveredCodex.push('codex_herb_green');
    state.caveGrid[0][0].buildingId = 'spirit_spring';
    state.unlockedMeridians = ['dantian', 'qi_1', 'qi_2', 'small_cycle'];
    state.goldenCoreGrade = 1;
    state.daoUpgrades.dao_qi_mult = 1;
    const stats = computeDerivedStats(state);
    expect(stats.qiPerSec / stats.attributes.qiPower.effects.qiRateMultiplier).toBeCloseTo((1.5 + 4 + 9 + 9) * (1 + .35 + .45 + .05 * .15) * 1.6 * 1.45 * (1 + 1.5 / 4));
    expect(stats.caveQiPerSec).toBe(9);
  });

  it('丹毒需要装备桥接，叠到 500 层时放大毒伤并激活毒爆', () => {
    const state = { ...createInitialState(), pillToxicity: 500 };
    const unconverted = computeDerivedStats(state);
    expect(unconverted.bridges.poisonMultiplierFromToxicity).toBe(1);
    state.equippedTechniques.push('tech_poison_sutra');
    state.equippedRelics.push('relic_venom_gourd');
    const stats = computeDerivedStats(state);
    expect(stats.bridges.poisonMultiplierFromToxicity).toBeCloseTo(1 + 500 / 665);
    expect(stats.poisonDamageMultiplier).toBeGreaterThan(unconverted.poisonDamageMultiplier);
    expect(stats.poisonDamageMultiplier).toBeLessThan(2.35);
    expect(stats.activeTriggers.some((trigger) => trigger.effectKey === 'poison_explode_spread')).toBe(true);
    expect(computeDerivedStats({ ...state, pillToxicity: 3000 }).poisonDamageMultiplier)
      .toBeGreaterThan(computeDerivedStats({ ...state, pillToxicity: 900 }).poisonDamageMultiplier);
  });

  it('五行圆满和星轨阵盘使用实际洞府产量，断开阵盘取消桥接', () => {
    const state = createInitialState(42);
    const synergy = CODEX_SYNERGIES.find((option) => option.id === 'syn_five_elements')!;
    state.discoveredCodex = [...new Set([...state.discoveredCodex, ...synergy.requiredCodexIds])];
    state.caveGrid[0][0].buildingId = 'spirit_spring';
    state.caveGrid[0][1].buildingId = 'herb_plot';
    expect(computeDerivedStats(state).caveLaserDps).toBe(0);
    state.equippedRelics.push('relic_star_cannon');
    const stats = computeDerivedStats(state);
    expect(stats.bridges.laserDpsFromCaveQi).toBeCloseTo(15 * .85 * stats.caveQiPerSec / (200 + stats.caveQiPerSec));
    expect(stats.caveLaserDps / stats.attributes.qiPower.effects.laserMultiplier).toBeGreaterThan(stats.bridges.laserDpsFromCaveQi);
  });

  it('万剑功法接通暴击、雷击和剑雨，器灵达到等级上限后不会无限叠伤', () => {
    const state = createInitialState(42);
    state.equippedTechniques.push('tech_sword_rain_intent');
    const stats = computeDerivedStats(state);
    expect(stats.activeTriggers.map((trigger) => trigger.effectKey)).toEqual(expect.arrayContaining([
      'crit_spawn_thunder', 'thunder_gain_sword_intent', 'intent_release_sword_rain',
    ]));
    const damageAtTen = computeDerivedStats({ ...state, relicSpiritExp: { relic_wooden_sword: 2500 } }).swordDamage;
    expect(damageAtTen).toBeGreaterThan(stats.swordDamage);
    expect(computeDerivedStats({ ...state, relicSpiritExp: { relic_wooden_sword: 250000 } }).swordDamage).toBe(damageAtTen);
  });
});
