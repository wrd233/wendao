import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARENA_MASTER_MAP, MORTAL_MASTERS, PRESTIGE_PER_MASTER } from '../data/arena';
import { REALMS } from '../data/realms';
import { SCHOOL_RANK_DUELS, SCHOOLS } from '../data/schools';
import { useGameStore } from '../store/useGameStore';
import { arenaStandings, duelPlayerStats } from './arenaEngine';
import { computeSixAttributes } from './attributeEngine';
import { addSchoolBazaarSlot } from './bazaarEngine';
import { DUEL_STEP, DuelEngine, type DuelPlayerStats } from './combat/DuelEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { nextSchoolDuel } from './schoolEngine';

const baseStats: DuelPlayerStats = {
  ...duelPlayerStats(createInitialState()), critChance: 0, primarySwords: 1,
  primaryStyle: 'sword', maxHp: 2000, damageReduction: 0, swordDamage: 20, swordInterval: .36, ultimateDamage: 120,
};
const tickUntil = (duel: DuelEngine, condition: () => boolean, limit = 1800) => {
  for (let i = 0; i < limit && !condition(); i++) duel.step();
  expect(condition()).toBe(true);
};

afterEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

describe('V5.1 擂台底座', () => {
  it('掠过将落剑轨触发一次完美闪避和子弹时间', () => {
    const duel = new DuelEngine({
      ...ARENA_MASTER_MAP.lu_qingsong, speed: 0, patterns: ['blink_slash', 'spiral_barrage', 'cross_grid'],
    }, baseStats);
    tickUntil(duel, () => duel.getHud().charging === 'blink_slash');
    for (let i = 0; i < 80; i++) duel.step();
    const before = duel.getHud();
    const position = duel.getView().player.x;
    expect(duel.triggerDash()).toBe(true);
    expect(duel.triggerDash()).toBe(false);
    expect(duel.getView().player.x).toBe(position);
    duel.step();
    expect(duel.getHud().rage).toBeCloseTo(before.rage + 22 + 3.4 * DUEL_STEP);
    const slowStart = duel.getView().elapsed;
    duel.step();
    expect(duel.getView().elapsed - slowStart).toBeCloseTo(DUEL_STEP * .25, 6);
    expect(duel.getView().shots.some(({ kind }) => kind === 'counter')).toBe(true);
    for (let i = 2; i < 17; i++) duel.step();
    expect(duel.getView().player.x - position).toBeCloseTo(146);
    expect(duel.getView().dashTrail).toHaveLength(6);
    expect(duel.getHud().playerHp).toBe(before.playerHp);
  });

  it('飞剑击中金钟时只造成部分伤害，反击弹可以实际击中玩家', () => {
    const duel = new DuelEngine({ ...ARENA_MASTER_MAP.shi_wulei, speed: 0 }, baseStats);
    tickUntil(duel, () => duel.getHud().reflectTimeLeft > 0);
    expect(duel.getHud().reflectTimeLeft).toBe(2.8);
    const before = duel.getHud();
    tickUntil(duel, () => duel.getView().shots.some(({ kind }) => kind === 'reflection'));
    expect(before.opponentHp - duel.getHud().opponentHp).toBeCloseTo(baseStats.swordDamage * .24);
    tickUntil(duel, () => duel.getHud().playerHp < before.playerHp);
  });

  it('半血觉醒展示台词，满怒神通能打断下一次蓄力', () => {
    const master = { ...ARENA_MASTER_MAP.lu_qingsong, maxHp: 1600, damage: 5 };
    const duel = new DuelEngine(master, { ...baseStats, swordDamage: 68 });
    tickUntil(duel, () => duel.getHud().phase === 2);
    expect(duel.getHud().dialogue).toBe(master.awakeningLine);
    tickUntil(duel, () => duel.getHud().rage >= 100 && duel.getHud().charging !== null);
    expect(duel.castUltimate()).toBe(true);
    expect(duel.getHud()).toMatchObject({ rage: 0, phase: 2, charging: null, stunTimeLeft: 1.15 });
    expect(duel.getView().hazards.every(({ warning }) => !warning)).toBe(true);
  });

  it('越级首胜更新排名、六维和奖励，重复获胜不重复发奖', () => {
    const state = { ...createInitialState(1000), realmIndex: 6, unlockedSystems: REALMS[6].unlocksSystems };
    useGameStore.setState(state);
    const get = useGameStore.getState;
    expect(arenaStandings(get()).playerRank).toBe(MORTAL_MASTERS.length + 1);
    expect(get().recordMasterVictory('bai_wenshan')).toBe(true);
    expect(get().recordMasterVictory('bai_wenshan')).toBe(false);
    expect(arenaStandings(get()).playerRank).toBe(MORTAL_MASTERS.length + 1);
    const beforeSeal = get().bazaar.blueprints.celestial_observatory;
    expect(get().recordMasterVictory('bai_wenshan', ['one_sword'])).toBe(true);
    expect(get().bazaar.blueprints.celestial_observatory).toBe((beforeSeal ?? 0) + 1);
    expect(get()).toMatchObject({ defeatedMasters: ['bai_wenshan'], daoEvidence: { crownedMasters: ['bai_wenshan'] }, bazaar: { blueprints: { celestial_observatory: 1 } } });
    expect(get().pendingCuratedPick?.optionIds).toHaveLength(3);
    expect(arenaStandings(get())).toMatchObject({ playerRank: 1, prestige: PRESTIGE_PER_MASTER });
    for (const reading of Object.values(computeSixAttributes(get()))) {
      expect(reading.sources).toContainEqual({ label: '天骄威望', value: PRESTIGE_PER_MASTER });
    }
  });

  it('逐阶晋升师门，货架与战绩可往返', () => {
    const state = {
      ...createInitialState(1000), realmIndex: 10, activeSchoolId: 'wanbao' as const, schoolRank: 1 as const,
      claimedSchoolTrials: SCHOOLS.wanbao.trials.map((t) => t.id),
      talentPoints: 7, talentPointsEarned: 7, unlockedSystems: REALMS[10].unlocksSystems,
    };
    useGameStore.setState({ ...state, bazaar: addSchoolBazaarSlot(state, 'wanbao', () => .99) });
    const get = useGameStore.getState;
    const onEnd = vi.fn();
    const duel = get().createSchoolDuel({ onEnd })!;
    const duplicate = get().createSchoolDuel()!;
    duel.setAssist(true);
    duplicate.setAssist(true);
    const firstGate = duel.challenger.id;
    tickUntil(duel, () => duel.getHud().result === 'victory', 6000);
    tickUntil(duplicate, () => duplicate.getHud().result === 'victory', 6000);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('victory');
    expect(get().schoolRank).toBe(2);
    expect(get().promoteSchoolRank(firstGate)).toBe(false);
    for (const gate of SCHOOL_RANK_DUELS.wanbao.slice(1)) {
      expect(nextSchoolDuel(get())?.id).toBe(gate.id);
      expect(get().promoteSchoolRank(gate.id)).toBe(true);
    }
    expect(get().createSchoolDuel()).toBeNull();
    expect(get()).toMatchObject({
      schoolRank: 6, schoolGrandmasterCleared: ['wanbao'],
      talentPoints: 23, immortalSeekTokens: state.immortalSeekTokens + 36,
    });
    expect(get().bazaar.slots.at(-1)?.discount).toBeGreaterThanOrEqual(.27);
    expect(get().recordMasterVictory('mo_xuanji')).toBe(true);
    expect(parseSave(serializeSave(get(), 1000), 1000)).toMatchObject({
      schoolRank: 6, bazaar: get().bazaar, defeatedMasters: ['mo_xuanji'], pendingCuratedPick: get().pendingCuratedPick,
    });
    get().performReincarnation();
    expect(get()).toMatchObject({
      activeSchoolId: null, schoolRank: 0, defeatedMasters: ['mo_xuanji'], schoolGrandmasterCleared: ['wanbao'],
    });
  });
});
