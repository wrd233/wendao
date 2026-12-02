import { afterEach, describe, expect, it } from 'vitest';
import { ASCENSION_RITE } from '../data/ascension';
import { BAZAAR_FREE_REROLLS, BAZAAR_PRODUCT_MAP, BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { REALMS } from '../data/realms';
import { SCHOOL_LIST, SCHOOLS } from '../data/schools';
import { TALENT_NODES, TALENT_POINT_LIMIT } from '../data/talents';
import { useGameStore } from '../store/useGameStore';
import { CAVE_LOOP } from '../test/lifeSimulation';
import { completeAscension } from './ascensionEngine';
import { startExperiment } from './alchemyEngine';
import { computeSixAttributes } from './attributeEngine';
import { bazaarLockLimit, makeBazaarSlot } from './bazaarEngine';
import { buildCaveCell } from './caveBlueprint';
import { caveBuildCost, caveUpgradeCost, evaluateGameCave } from './caveGrid';
import { CURATED_OPTION_MAP } from './curatedPickEngine';
import { drawTreasurePool, treasurePityLimits } from './gachaEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, OFFLINE_NOTICE_SEC } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { schoolAdmission, schoolLegacy } from './schoolEngine';

const get = useGameStore.getState;
const set = useGameStore.setState;
const setup = (realmIndex: number, seed = 1000) => ({
  ...createInitialState(seed), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems,
});
afterEach(() => set(useGameStore.getInitialState(), true));

describe('V4.4 问道星盘与师门', () => {
  it('破境与塔层只发当世点，旧剑道旁系有前置，洗点退回投入且质变择宝发放一次', () => {
    expect(TALENT_NODES.filter((node) => node.branch === 'path')).toHaveLength(9);
    const first = { ...setup(0), qi: 200 };
    set(first);
    get().attemptBreakthrough();
    expect(get()).toMatchObject({ realmIndex: 1, talentPoints: 1 });
    const loot = { spiritStones: 0, herbs: {}, newCodexIds: [] };
    get().recordCombatProgress(5, loot);
    get().recordCombatProgress(5, loot);
    expect(get().talentPoints).toBe(2);
    set({ bestTowerWave: 60 });
    get().recordCombatProgress(65, loot);
    expect(get().talentPoints).toBe(3);

    set({ ...setup(6), talentPoints: 12, talentPointsEarned: 12, deductionPoints: 50, spirit: 1_000 });
    const sword = TALENT_NODES.filter((node) => node.branch === 'sword').slice(0, 5);
    expect(get().unlockTalent(sword[0].id)).toBe(false);
    expect(get().convertDeductionToTalentPoint()).toBe(true);
    expect(get().unlockTalent('path_breath')).toBe(true);
    for (const node of sword) expect(get().unlockTalent(node.id)).toBe(true);
    expect(computeDerivedStats(get()).talentCombat).toMatchObject({ infiniteSword: true, redCrit: true, killStreak: true });
    const pick = get().pendingCuratedPick!;
    expect(new Set(pick.optionIds).size).toBe(3);
    expect(pick.optionIds.every((id) => CURATED_OPTION_MAP[id])).toBe(true);
    expect(get().respecTalents()).toBe(true);
    expect(get()).toMatchObject({ talentPoints: 13, unlockedTalents: [], spirit: 1_000, deductionPoints: 38 });
    expect(get().unlockTalent('path_breath')).toBe(true);
    for (const node of sword) expect(get().unlockTalent(node.id)).toBe(true);
    expect(get().queuedCuratedPicks).toHaveLength(0);
    expect(get().resolveCuratedPick('missing')).toBe(false);
    expect(get().resolveCuratedPick(pick.optionIds[0])).toBe(true);
    expect(get().resolveCuratedPick(pick.optionIds[0])).toBe(false);
    expect(get().respecTalents()).toBe(true);
    expect(get().spirit).toBe(520);
    set({ talentPointsEarned: TALENT_POINT_LIMIT, deductionPoints: 100 });
    expect(get().convertDeductionToTalentPoint()).toBe(false);
  });

  it('五派按六维和洞府准入，每世仅一派；特权走真实洞府、丹房、仙坊与寻宝路径', () => {
    const state = { ...setup(6), bodyTemperExp: 150_000, deductionPointsEarned: 500,
      pillToxicity: 650, heartDemon: 400, spirit: 4_000, spiritStones: 5_000, immortalSeekTokens: 1,
      wishArchetype: 'sword' as const };
    const layout = [...CAVE_LOOP, [0, 4, 'pill_furnace_node'], [4, 0, 'meditation_mat'], [4, 4, 'sword_pool']] as const;
    for (const [row, col, id] of layout) state.caveGrid[row][col] = buildCaveCell(row, col, id, 1000);
    state.discoveredCodex = [...state.discoveredCodex, ...Array.from({ length: 12 }, (_, index) => `fixture_${index}`)];
    for (const [id, school] of SCHOOL_LIST.filter(([, school]) => !school.minRealm)) {
      const check = schoolAdmission(state, id);
      expect(check.gates.map((gate) => gate.id)).toEqual([
        ...Object.keys(school.requirements), ...('caveRequirement' in school ? ['formations', 'buildings'] : []),
      ]);
      expect(check.eligible, school.name).toBe(true);
      set(state);
      expect(get().joinSchool(id), school.name).toBe(true);
      expect(school.stock).toContain(get().bazaar.slots[5].productId);
      expect(get().joinSchool(id === 'qingyun' ? 'wanbao' : 'qingyun')).toBe(false);
    }
    set({ ...state, activeSchoolId: 'xuantian', unlockedTalents: ['cave_mason'] });
    expect(caveBuildCost(get(), 'spirit_spring')).toBe(32);
    expect(caveUpgradeCost(get(), 'spirit_spring', 1)).toEqual({ qi: 150, stones: 17 });
    expect(evaluateGameCave(get()).totalQiPerSec).toBeGreaterThan(evaluateGameCave(state).totalQiPerSec);
    const caveState = get();
    const cave = evaluateGameCave(caveState);
    const noKeystone = { ...caveState, unlockedTalents: ['cave_mason', 'cave_ray'] };
    const keystone = { ...noKeystone, unlockedTalents: [...noKeystone.unlockedTalents, 'cave_body'] };
    const baseAttributes = computeSixAttributes(noKeystone);
    const boostedAttributes = computeSixAttributes(keystone);
    for (const attribute of Object.keys(baseAttributes) as (keyof typeof baseAttributes)[]) {
      expect(boostedAttributes[attribute].value / baseAttributes[attribute].value).toBeCloseTo(1.06 ** cave.formations.length);
    }
    expect(computeDerivedStats(keystone).bridges.laserDpsFromCaveQi).toBeCloseTo(cave.totalQiPerSec * (1.65 + .30 * cave.formations.length));
    set({ ...state, activeSchoolId: 'baicao' });
    const herbs = { green_spirit_grass: 2, snowbell: 1 };
    expect(startExperiment('green_spirit_grass', 'snowbell', 'gentle', herbs, 0, evaluateGameCave(get()), 1, true)?.herbs)
      .toEqual({ green_spirit_grass: 2, snowbell: 0 });
    expect(computeDerivedStats(get()).farmMutationBonus - computeDerivedStats(state).farmMutationBonus).toBeCloseTo(.16);

    set(state);
    expect(get().joinSchool('wanbao')).toBe(true);
    get().bazaar.slots.forEach((slot) => expect(slot.price).toBe(Math.ceil(BAZAAR_PRODUCT_MAP[slot.productId].price * (1 - slot.discount) - 1e-9)));
    expect(get().bazaar.slots.every((slot) => slot.discount >= .15)).toBe(true);
    expect(bazaarLockLimit(get())).toBe(bazaarLockLimit(state) + 1);
    expect(calculateOfflineProgress(get(), OFFLINE_NOTICE_SEC).nextState.bazaar?.freeRerolls).toBe(BAZAAR_FREE_REROLLS + 1);
    expect(calculateOfflineProgress(get(), BAZAAR_REFRESH_RESET_SEC).nextState.bazaar?.freeRerolls).toBe(BAZAAR_FREE_REROLLS + 1);
    set({ unlockedTalents: ['fortune_pity'], gacha: { ...get().gacha, pityEpic: 7, pityMythic: 39 } });
    expect(treasurePityLimits(get())).toEqual({ epic: 8, mythic: 40 });
    expect(drawTreasurePool(get(), 1, 'token', () => 0)?.items[0].rarity).toBe('mythic');
  });

  it('三阶秘试按实绩领赏，择宝顺次兑现，兵解清当世天赋并保留道印', () => {
    const state = { ...setup(5), bestTowerWave: 10, spiritStones: 10_000,
      relicSpiritExp: { relic_wooden_sword: 625 }, relicStars: { relic_wooden_sword: 3 } };
    set(state);
    expect(get().joinSchool('qingyun')).toBe(true);
    expect(get().claimSchoolTrial('qingyun_sword')).toBe(false);
    for (const { id } of SCHOOLS.qingyun.trials) expect(get().claimSchoolTrial(id)).toBe(true);
    expect(get()).toMatchObject({ earnedSchoolSeals: ['qingyun'], talentPoints: 3, queuedCuratedPicks: ['sword', 'sword'] });
    expect(get().claimSchoolTrial('qingyun_sword')).toBe(false);
    expect(get().unlockTalent('path_breath')).toBe(true);
    const selected = get().pendingCuratedPick;
    const trial = { strike: ASCENSION_RITE.lightning.length, hp: 1, insight: 0, inheritance: null,
      strikeTimeLeft: 0, maxHp: 100, relicCharges: 0, lawCharges: 0, strain: 0, guard: null, lastHit: null };
    const ascended = completeAscension({ ...get(), realmIndex: 10, ascensionTrial: trial }, trial, createInitialState(1010));
    expect(ascended).toMatchObject({ activeSchoolId: null, claimedSchoolTrials: [], earnedSchoolSeals: ['qingyun'],
      pendingCuratedPick: selected, unlockedTalents: [], talentPoints: 21 });
    get().performReincarnation();
    expect(get()).toMatchObject({ activeSchoolId: null, claimedSchoolTrials: [], earnedSchoolSeals: ['qingyun'],
      pendingCuratedPick: selected, unlockedTalents: [], talentPoints: 0 });
    expect(computeSixAttributes(get()).swordDao.value).toBeCloseTo(
      computeSixAttributes({ ...get(), earnedSchoolSeals: [] }).swordDao.value * 1.05,
    );
    const base = createInitialState(1010);
    const carried = schoolLegacy({ ...get(), earnedSchoolSeals: ['xuantian', 'wanbao'] }, base);
    expect(carried.caveLeylines).toHaveLength(4);
    expect(carried.bazaar.freeRerolls).toBe(base.bazaar.freeRerolls + 2);
  });

  it('V13 无损补发已有境界及塔层奖励，当前版本往返保留师门特供和待择宝', () => {
    const state = { ...setup(4), activeTab: 'cave', bestTowerWave: 14, bodyTemperExp: 500_000,
      deductionPoints: 25, gacha: { pityEpic: 7, pityMythic: 31, totalDraws: 31, heavenShards: 3 } };
    const migrated = parseSave(JSON.stringify({ ...state, schemaVersion: 13 }), 1000)!;
    expect(migrated).toMatchObject({ schemaVersion: 17, activeTab: 'cave', talentPoints: 5, lifeStartTreasureDraws: 31,
      deductionPoints: 25, caveLeylines: state.caveLeylines, gacha: state.gacha, bazaar: state.bazaar });
    expect(migrated.unlockedSystems).toEqual(expect.arrayContaining(['talents', 'school']));
    set({ ...migrated, spiritStones: 3_000, deductionPointsEarned: 100 });
    expect(get().joinSchool('wanbao')).toBe(true);
    const { bazaar } = get();
    set({ bazaar: { ...bazaar, slots: [...bazaar.slots.slice(0, 5), makeBazaarSlot(BAZAAR_PRODUCT_MAP['curated:fortune'], .15)] } });
    expect(get().buyBazaarSlot(5)).toBe(true);
    expect(get().unlockTalent('path_breath')).toBe(true);
    expect(parseSave(serializeSave(get(), 1000), 1000)).toMatchObject({
      activeSchoolId: 'wanbao', bazaar: get().bazaar, pendingCuratedPick: get().pendingCuratedPick,
      talentPoints: 4, unlockedTalents: ['path_breath'],
    });
  });

  it('筑基卡关闭关 8 小时，淬体、洞府升阶、推演点天赋后实战输出稳定提升至少 1.7 倍', () => {
    function dps() {
      const stats = computeDerivedStats(get());
      return stats.swordDamage * stats.swordCount * stats.swordAttackSpeed *
        (1 + stats.critChance * (stats.critMultiplier - 1)) + stats.caveLaserDps + stats.sectFormationDps;
    }
    for (const seed of [1000, 2026, 3900]) {
      const state = { ...setup(2, seed), qi: 6_000, spirit: 100, spiritStones: 20, bestTowerWave: 4,
        imprintedSweepWave: 4, talentPoints: 0, talentPointsEarned: 2,
        unlockedTalents: ['path_breath', 'path_foundation'] };
      state.caveGrid[0][0] = buildCaveCell(0, 0, 'spirit_spring', seed);
      state.caveGrid[0][1] = buildCaveCell(0, 1, 'herb_plot', seed);
      set(state);
      const before = dps();
      const { nextState } = calculateOfflineProgress(state, 8 * 3600);
      set(nextState);
      expect(get().upgradeCaveCell(0, 0)).toBe(true);
      expect(get().temperBody(1)).toBe(true);
      expect(get().myriadDeduce(1)).toBe(true);
      expect(get().convertDeductionToTalentPoint()).toBe(true);
      expect(get().unlockTalent('sword_pair')).toBe(true);
      expect(dps() / before).toBeGreaterThanOrEqual(1.7);
    }
  });
});
