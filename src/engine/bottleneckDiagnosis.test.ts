import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { ALL_MERIDIANS } from '../data/meridians';
import { createInitialState } from './saveEngine';
import { projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { diagnosePrimaryBottleneck as diagnose } from './bottleneckDiagnosis';

const at = (realmIndex: number) => ({ ...createInitialState(17), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems });
describe('V8-40A 单点诊断', () => {
  it('从新档冲穴，到乱序达成后直接破境', () => {
    const s = at(0);
    expect(diagnose(s)).toMatchObject({ kind: 'meridian_node', shortfall: 50, anchor: 'meridian-qi_1' });
    expect(diagnose({ ...s, qi: 360, bestTowerWave: 2 }, { powerRatio: .1 })).toMatchObject({ kind: 'breakthrough_ready', shortfall: 0 });
  });
  it('按实穿原物计算淬锋价差、伤害和升星，不能越过星限', () => {
    const s = { ...at(1), spiritStones: 180, unlockedMeridians: ALL_MERIDIANS.map(n => n.id) };
    expect(diagnose(s)).toMatchObject({ kind: 'weapon_enhance_spike', expectedGainPct: 100, shortfall: 0 });
    expect(diagnose({ ...s, spiritStones: 150 })).toMatchObject({ kind: 'weapon_enhance_spike', shortfall: 30 });
    expect(diagnose({ ...s, spiritStones: 7 })).toMatchObject({ kind: 'tower_farm_stones', shortfall: 173 });
    const book = readLifetime(s);
    book.items[0].enhance = 20;
    const capped = { ...s, ...projectLifetime(s, book), relicEssence: 2 };
    expect(diagnose(capped)).toMatchObject({ kind: 'weapon_star_cap', system: 'combat', expectedGainPct: 35, shortfall: 4 });
    expect(diagnose({ ...capped, relicEssence: 6 })).toMatchObject({ system: 'gear', shortfall: 0 });
  });
  it('缺气时只推荐能改善实际聚灵的布局', () => {
    const s = { ...at(2), spiritStones: 5000, unlockedMeridians: ALL_MERIDIANS.map(n => n.id) };
    s.equippedBySlot.weapon = null;
    const result = diagnose(s);
    expect(result?.kind).toBe('cave_qi_engine');
    expect(result?.expectedGainPct).toBeGreaterThan(0);
  });
  it('战备丹实际可装才推荐，已有大道实证时指向可破壁的一道', () => {
    const s = { ...at(4), unlockedMeridians: ALL_MERIDIANS.map(n => n.id), pills: { battle_fury: 1 } };
    s.daoTiers.alchemy_sage = 2;
    expect(diagnose(s, { blockedFloor: 36 })).toMatchObject({ kind: 'alchemy_power_pill', anchor: 'alchemy-pills' });
    s.daoTiers.alchemy_sage = 0;
    s.daoEvidence.manualBrews = 1;
    expect(diagnose(s, { powerRatio: .5 })).toMatchObject({ kind: 'dao_specialization', system: 'alchemy' });
  });
});
