import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARENA_MASTER_MAP, ARENA_MASTERS, PRESTIGE_PER_MASTER } from '../data/arena';
import { REALMS } from '../data/realms';
import { SCHOOL_RANK_DUELS } from '../data/schools';
import { useGameStore } from '../store/useGameStore';
import { arenaStandings } from './arenaEngine';
import { computeSixAttributes } from './attributeEngine';
import { addSchoolBazaarSlot } from './bazaarEngine';
import { DuelEngine, type DuelPlayerStats } from './combat/DuelEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { nextSchoolDuel } from './schoolEngine';

const baseStats: DuelPlayerStats = {
  maxHp: 2000, damageReduction: 0, swordDamage: 20, swordInterval: .36, ultimateDamage: 120,
};
const tickUntil = (duel: DuelEngine, condition: () => boolean, limit = 1800) => {
  for (let i = 0; i < limit && !condition(); i++) duel.step();
  expect(condition()).toBe(true);
};

afterEach(() => useGameStore.setState(useGameStore.getInitialState(), true));

describe('V5.1 擂台底座', () => {
  it('冲刺穿过蓄力轨触发一次完美闪避和顿帧', () => {
    const duel = new DuelEngine(ARENA_MASTER_MAP.lu_qingsong, baseStats);
    tickUntil(duel, () => duel.getHud().charging === 'blink_slash');
    const before = duel.getHud();
    const position = duel.getView().player.x;
    expect(duel.triggerDash()).toBe(true);
    expect(duel.triggerDash()).toBe(false);
    expect(duel.getView().player.x - position).toBe(146);
    expect(duel.getHud()).toMatchObject({ rage: before.rage + 22, dashCooldown: 1.6, counterTimeLeft: 2.5 });
    expect(duel.getHud().perfectDodgeFlash).toBeGreaterThan(0);
    for (let i = 0; i < 7; i++) duel.step();
    expect(duel.getHud()).toMatchObject({ opponentHp: before.opponentHp, playerHp: before.playerHp, counterTimeLeft: 2.5 });
    tickUntil(duel, () => duel.getHud().opponentHp < before.opponentHp);
    expect(before.opponentHp - duel.getHud().opponentHp).toBeCloseTo(baseStats.swordDamage * 1.55);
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
    const state = { ...createInitialState(1000), realmIndex: 1, unlockedSystems: REALMS[1].unlocksSystems };
    useGameStore.setState(state);
    const get = useGameStore.getState;
    expect(arenaStandings(get()).playerRank).toBe(ARENA_MASTERS.length + 1);
    expect(get().recordMasterVictory('bai_wenshan')).toBe(true);
    expect(get().recordMasterVictory('bai_wenshan')).toBe(false);
    expect(get()).toMatchObject({ defeatedMasters: ['bai_wenshan'], spiritStones: state.spiritStones + 150_000,
      immortalSeekTokens: state.immortalSeekTokens + 12, bazaar: { blueprints: { celestial_observatory: 1 } } });
    expect(get().pendingCuratedPick?.optionIds).toHaveLength(3);
    expect(arenaStandings(get())).toMatchObject({ playerRank: 1, prestige: PRESTIGE_PER_MASTER });
    for (const reading of Object.values(computeSixAttributes(get()))) {
      expect(reading.sources).toContainEqual({ label: '天骄威望', value: PRESTIGE_PER_MASTER });
    }
  });

  it('V14 留存师门和货架，从外门开始逐阶晋升并往返 V16', () => {
    const old = { ...createInitialState(1000), schemaVersion: 14, realmIndex: 10, activeTab: 'school' as const,
      activeSchoolId: 'wanbao' as const, talentPoints: 7, talentPointsEarned: 7, schoolRank: undefined, defeatedMasters: undefined };
    const bazaar = addSchoolBazaarSlot({ ...old, schoolRank: 1, defeatedMasters: [] }, 'wanbao', () => .99);
    const migrated = parseSave(JSON.stringify({ ...old, bazaar }), 1000)!;
    expect(migrated).toMatchObject({ schemaVersion: 16, activeTab: 'school', activeSchoolId: 'wanbao', schoolRank: 1,
      bazaar, talentPoints: 7, defeatedMasters: [] });
    expect(migrated.unlockedSystems).toContain('arena');
    useGameStore.setState(migrated);
    const get = useGameStore.getState;
    const onEnd = vi.fn();
    const duel = get().createSchoolDuel({ onEnd })!;
    const duplicate = get().createSchoolDuel()!;
    const firstGate = duel.challenger.id;
    tickUntil(duel, () => duel.getHud().result === 'victory');
    tickUntil(duplicate, () => duplicate.getHud().result === 'victory');
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('victory');
    expect(get().schoolRank).toBe(2);
    expect(get().promoteSchoolRank(firstGate)).toBe(false);
    for (const gate of SCHOOL_RANK_DUELS.wanbao.slice(1)) {
      expect(nextSchoolDuel(get())?.id).toBe(gate.id);
      expect(get().promoteSchoolRank(gate.id)).toBe(true);
    }
    expect(get().createSchoolDuel()).toBeNull();
    expect(get()).toMatchObject({ schoolRank: 5, talentPoints: 17, immortalSeekTokens: migrated.immortalSeekTokens + 18 });
    expect(get().bazaar.slots.at(-1)?.discount).toBe(.27);
    expect(get().recordMasterVictory('mo_xuanji')).toBe(true);
    expect(parseSave(serializeSave(get(), 1000), 1000)).toMatchObject({
      schoolRank: 5, bazaar: get().bazaar, defeatedMasters: ['mo_xuanji'], pendingCuratedPick: get().pendingCuratedPick,
    });
    get().performReincarnation();
    expect(get()).toMatchObject({ activeSchoolId: null, schoolRank: 0, defeatedMasters: ['mo_xuanji'] });
  });
});
