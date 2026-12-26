import { describe, expect, it } from 'vitest';
import { BATTLE_MOVES } from '../../../engine/towerInk/moves';
import { equipRelicSlot } from '../../../engine/gearSetEngine';
import { createInitialState } from '../../../engine/saveEngine';
import { towerWorldLimit } from '../../../engine/combat/runRules';
import { makeInkSetup, towerRegion, type InkResult, type TowerPlan } from '../../../engine/towerFusion';
import { ARTS, FORMS, STANCES, encounterNote, favoredForm, gearDelta, nextFloor, opposite, spoils } from './approach';

describe('锁妖塔 · 同一位旧敌', () => {
  it('界内只走到下一层，离开调装仍可找回任意曾经交手的关口', () => {
    expect(nextFloor(0, 100, null)).toBe(1);
    expect(nextFloor(4, 100, 5)).toBe(5);
    expect(nextFloor(19, 100, 5)).toBe(5);
    for (const invalid of [null, undefined, -1, 0, 5.1, 21, Infinity, NaN]) {
      expect(nextFloor(19, 100, invalid)).toBe(20);
    }
    expect(nextFloor(100, towerWorldLimit(false, 0), 101)).toBe(100);
    expect(nextFloor(100, towerWorldLimit(true, 0), 101)).toBe(101);
    expect(nextFloor(1080, Infinity)).toBe(1081);
    expect(towerRegion(61).affix).toMatch(/渊影/);
    expect(towerRegion(101).affix).not.toMatch(/渊影/);
  });

  it('十式各有其名；改一式不擅换兵形、操御、敌人和随身器物', () => {
    const state = createInitialState(170);
    const before = JSON.stringify(state);
    const names = new Set<string>();
    for (const form of FORMS) {
      for (const auto of [true, false]) {
        const original: TowerPlan = { form, auto, stance: 'A' };
        const changed = opposite(original);
        expect(changed).toEqual({ form, auto, stance: 'B' });
        expect(opposite(changed)).toEqual(original);
        const a = makeInkSetup(state, original, 5);
        const b = makeInkSetup(state, changed, 5);
        expect(b.enemy).toEqual(a.enemy);
        expect(b.player).toEqual(a.player);
        expect(b.fingerprint).not.toEqual(a.fingerprint);
        names.add(BATTLE_MOVES[ARTS[form].name][STANCES[a.stance]].name);
        names.add(BATTLE_MOVES[ARTS[form].name][STANCES[b.stance]].name);
      }
    }
    expect(names.size).toBe(10);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('只有真实到账的当场所得可见，重访不沿用上一场首破秘宝', () => {
    const old = { spiritStones: 80, daoEssence: 1, immortalSource: 0, timeDew: 0, ownedRelics: [],
      bestTowerWave: 9, towerRewardWave: 0, herbs: { green_spirit_grass: 90 } };
    const won = { ...old, spiritStones: 107, timeDew: 5, bestTowerWave: 10, towerRewardWave: 10,
      herbs: { green_spirit_grass: 91 } };
    expect(spoils(old, won)).toMatchObject({
      newlyCleared: true, gains: ['灵石 +27', '凝露 +5', '青灵草 +1'], milestone: { title: '重抽命签' },
    });
    expect(spoils(won, {...won, spiritStones: 100})).toEqual({
      newlyCleared: false, gains: [], milestone: undefined,
    });
  });

  it('败退只引用本场所见，不把一场普通败仗说成妖王暴走', () => {
    const plan: TowerPlan = { form: 'blade', stance: 'A', auto: true };
    const loss: InkResult = { won: false, hp: 0, ticks: 810, enemyHp: 300, dodges: 0, counters: 0,
      interrupts: 0, casts: 0, enraged: false, manual: true, reason: 'slain', lastMove: '移步' };
    expect(encounterNote(loss, 400, plan)).toContain('化解');
    expect(encounterNote({ ...loss, enraged: true }, 600, plan)).toContain('暴走');
    expect(encounterNote({ ...loss, reason: 'timeout' }, 600, plan)).toContain('久战');
    expect(encounterNote({ ...loss, hp: 51, won: true, reason: 'won', interrupts: 3 }, 600, plan)).toContain('3 次');
  });

  it('神识御战败后解释换式而非只教手势，亲自接手仍给化解线索', () => {
    const loss: InkResult = { won: false, hp: 0, ticks: 1056, enemyHp: 28, dodges: 2, counters: 0,
      interrupts: 0, casts: 1, enraged: true, manual: false, reason: 'slain', lastMove: '分潮' };
    const plan: TowerPlan = { form: 'blade', stance: 'A', auto: true };
    const hint = encounterNote(loss, 100, plan);
    expect(hint).toContain('半血后妖王暴走');
    expect(hint).toContain('乙式「听山」');
    expect(hint).toContain('重劈');
    expect(hint).toContain('破定');
    expect(hint).not.toMatch(/极闪|必胜|定能/);
    expect(encounterNote({ ...loss, manual: true }, 100, plan)).toContain('白尖');
    expect(encounterNote({ ...loss, won: true, reason: 'won', hp: 11 }, 100, plan)).toContain('避过 2 击');
  });

  it('换刀不擅改御剑定式；只比较实变的数值，另看斩岳时不动真身', () => {
    const state = createInitialState(812);
    state.realmIndex = 4;
    state.ownedRelics.push('relic_iron_cleaver');
    state.relicStars.relic_iron_cleaver = 1;
    state.relicSpiritExp.relic_iron_cleaver = 0;
    const original = JSON.stringify(state);
    const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true };
    const before = makeInkSetup(state, plan, 65);
    const patch = equipRelicSlot(state, 'weapon', 'relic_iron_cleaver');
    expect(patch).not.toBeNull();
    const future = { ...state, ...patch };
    const after = makeInkSetup(future, plan, 65);
    expect(after).toMatchObject({form:'sword', stance:'A', floor:65});
    expect(favoredForm(before)).toBe('sword');
    expect(favoredForm(after)).toBe('blade');
    const changes = gearDelta(before, after);
    expect(changes).toContainEqual(expect.objectContaining({ label:'一击', down:false }));
    expect(changes.map(change => change.label)).not.toContain('气血');
    expect(gearDelta(after, after)).toEqual([]);
    expect(makeInkSetup(future, { ...plan, form: 'blade' }, 65).player.attack).toBeGreaterThan(after.player.attack);
    expect(JSON.stringify(state)).toBe(original);
  });
});
