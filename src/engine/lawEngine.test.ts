import { describe, expect, it } from 'vitest';
import { LAWS, LAW_MAP } from '../data/laws';
import { CONCORD_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX } from '../data/realms';
import { evaluateGameCave } from './caveGrid';
import { advanceClones } from './cloneEngine';
import { towerDamage } from './combat/runRules';
import { activeLaws, lawSlots, learnLaw, sweepEssence, toggleLaw, towerEssence } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from './offlineEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { advanceSect } from './sectEngine';

describe('天道法则', () => {
  it('合体才可领悟，扣除一次道韵，满槽可继续领悟并主动替换', () => {
    const initial = { ...createInitialState(), daoEssence: 250 };
    expect(learnLaw(initial, 'reverse_venom')).toBeNull();
    const concord = { ...initial, realmIndex: CONCORD_REALM_INDEX };
    const first = { ...concord, ...learnLaw(concord, 'reverse_venom') };
    expect(first.daoEssence).toBe(concord.daoEssence - LAW_MAP.reverse_venom.cost);
    expect(activeLaws(first).map((law) => law.id)).toEqual(['reverse_venom']);
    expect(learnLaw(first, 'reverse_venom')).toBeNull();
    const second = { ...first, ...learnLaw(first, 'inverted_elements') };
    const third = { ...second, ...learnLaw(second, 'double_pupil') };
    expect(third.learnedLaws).toContain('double_pupil');
    expect(activeLaws(third)).toHaveLength(2);
    expect(toggleLaw(third, 'double_pupil')).toBeNull();
    expect(toggleLaw({ ...third, ...toggleLaw(third, 'reverse_venom') }, 'double_pupil')).toMatchObject({
      equippedLaws: ['inverted_elements','double_pupil'],
    });
    expect(lawSlots({ realmIndex: MAHAYANA_REALM_INDEX })).toBe(3);
  });

  it('十二道符印的领悟与有限装配可跨保存读取', () => {
    const state = { ...createInitialState(), realmIndex: CONCORD_REALM_INDEX,
      learnedLaws: LAWS.map((law) => law.id), equippedLaws: ['reverse_venom', 'inverted_elements'], daoEssence: 17.5 };
    expect(new Set(state.learnedLaws).size).toBe(12);
    const restored = parseSave(serializeSave(state))!;
    expect(restored.learnedLaws).toEqual(state.learnedLaws);
    expect(restored.daoEssence).toBe(17.5);
    expect(restored.equippedLaws).toEqual(['reverse_venom', 'inverted_elements']);
  });

  it('真仙开启四槽，四象天轮只将大乘提前扩为四槽', () => {
    const equippedLaws = ['wall_word', 'double_pupil', 'astral_echo', 'mirror_imprint'];
    const loadout = { ...weave(...equippedLaws), realmIndex: MAHAYANA_REALM_INDEX };
    expect(activeLaws(loadout)).toHaveLength(3);
    const early = { ...loadout, immortalTalents: { fourth_heaven: 1 } };
    expect(activeLaws(early)).toHaveLength(4);
    expect(activeLaws({ ...early, realmIndex: CONCORD_REALM_INDEX })).toHaveLength(2);
    expect(activeLaws({ ...loadout, realmIndex: IMMORTAL_REALM_INDEX })).toHaveLength(4);
  });

  it('逆毒提高毒伤转化，倒悬把真实相克变为增益并保留废丹', () => {
    const state = weave('reverse_venom', 'inverted_elements');
    state.pillToxicity = 2200;
    state.equippedTechniques.push('tech_poison_sutra');
    state.caveGrid[0][0].buildingId = 'spirit_spring';
    state.caveGrid[0][1].buildingId = 'pill_furnace_node';
    const ordinary = { ...state, equippedLaws: [] };
    expect(computeDerivedStats(state).poisonDamageMultiplier).toBeGreaterThan(computeDerivedStats(ordinary).poisonDamageMultiplier);
    const cave = evaluateGameCave(state);
    expect(cave.relations).toContainEqual(expect.objectContaining({ kind: 'resonate', delta: .45 }));
    expect(cave.totalQiPerSec).toBeGreaterThan(evaluateGameCave(ordinary).totalQiPerSec);
    expect(cave.wastePillToxicityBonus).toBe(evaluateGameCave(ordinary).wastePillToxicityBonus);
  });

  it('岁轮与时印真实改变过夜满效、暴收、凝露、扫荡次数和道韵', () => {
    const state = weave('sumeru_wheel', 'mirror_imprint');
    state.daoUpgrades.dao_offline_extend = 3;
    state.towerPeakWave = state.bestTowerWave;
    const ordinary = { ...state, equippedLaws: [] };
    expect(offlineEfficiencyCap(state)).toBe(50 * 3600);
    const night = calculateOfflineProgress(state, 8 * 3600, () => .1).summary;
    const unenriched = calculateOfflineProgress(ordinary, 8 * 3600, () => .1).summary;
    expect(night.lawBounty).toBe(8);
    expect(night.sweepRuns).toBeGreaterThan(unenriched.sweepRuns);
    expect(night.daoEssenceGained).toBeGreaterThan(unenriched.daoEssenceGained);
    expect(night.spiritStonesGained).toBeGreaterThan(unenriched.spiritStonesGained);
    const fullyCultivated = { ...state, qi: 3_000_000_000 };
    const unwind = calculateOfflineProgress(fullyCultivated, 52 * 3600, () => .1).summary;
    expect(unwind.effectiveSec).toBe(50 * 3600);
    expect(unwind).toMatchObject({ overflowSec: 2 * 3600, longevityChestsGained: 0, longevityChestProgressSec: 2 * 3600 });
    expect(unwind.timeDewGained).toBeGreaterThan(calculateOfflineProgress({ ...fullyCultivated, equippedLaws: [] }, 52 * 3600, () => .1).summary.timeDewGained);
  });

  it('甲木改变实际采收，归途在满信札时仍另收高阶灵材', () => {
    const state = weave('emerald_rebirth', 'return_journey');
    const ordinary = { ...state, equippedLaws: [] };
    state.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'herb_plot',
      farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: 0 } };
    state.clones.slots[0].job = 'travel';
    state.clones.notices = Array.from({ length: 8 }, (_, index) => ({ serial: index + 1, eventId: 'lot_jade' }));
    const elapsed = 8 * 3600;
    const surplus = calculateOfflineProgress(state, elapsed, () => .9).summary;
    const normal = calculateOfflineProgress(ordinary, elapsed, () => .9).summary;
    expect(surplus.herbsHarvested.green_spirit_grass).toBeGreaterThan(normal.herbsHarvested.green_spirit_grass * 1.5);
    const journey = advanceClones(state, 2160, 1).report;
    expect(journey.notices).toHaveLength(0);
    expect(journey.herbs.ancient_star_lotus).toBe(1);
  });

  it('道韵仅从高层结算，满香火的炼虚宗门仍能转换新增产出', () => {
    expect(towerEssence(49)).toBe(0);
    expect(sweepEssence(55, 120)).toBeGreaterThan(50);
    expect(towerEssence(120)).toBeGreaterThan(towerEssence(50));
    const state = weave();
    state.sect = { ...state.sect, name: '朝元宗', faith: 100_000, controlledVeins: ['jade_spring', 'ember_valley'] };
    expect(advanceSect(state, 8 * 3600).nextState.daoEssence).toBeGreaterThan(0);
    expect(advanceSect({ ...state, realmIndex: 7 }, 8 * 3600).nextState.daoEssence).toBeUndefined();
    expect(towerDamage(56, 500, 10_000, 'poison', LAW_MAP.wall_word.rules.towerWardBreak))
      .toBeGreaterThan(towerDamage(56, 500, 10_000, 'poison') * 1.5);
    expect(towerDamage(76, 200, 10_000, 'sword', LAW_MAP.wall_word.rules.towerWardBreak))
      .toBeGreaterThan(towerDamage(76, 200, 10_000, 'sword') * 1.5);
  });
});

function weave(...laws: string[]) {
  return { ...createInitialState(1000), realmIndex: CONCORD_REALM_INDEX,
    bestTowerWave: 55, imprintedSweepWave: 55, learnedLaws: laws, equippedLaws: laws };
}


it('五行倒悬织入后仍待印证，洞府相克共鸣却可证成破境真法', () => {
  const initial = weave('inverted_elements');
  const caveGrid = initial.caveGrid.map((row) => [...row]);
  caveGrid[0][0] = { row: 0, col: 0, buildingId: 'spirit_spring', level: 1 };
  caveGrid[0][1] = { row: 0, col: 1, buildingId: 'pill_furnace_node', level: 1 };
  const state = { ...initial, caveGrid };
  const result = calculateOfflineProgress(state, 600, () => .5);
  expect([state.daoEvidence.verifiedLaws, result.nextState.daoEvidence?.verifiedLaws]).toEqual([undefined, ['inverted_elements']]);
});

it('满槽换法保持另一槽、不耗道韵，拒绝重复和无效替换', () => {
  const state = { ...createInitialState(), realmIndex: CONCORD_REALM_INDEX, daoEssence: 99,
    learnedLaws: ['reverse_venom', 'inverted_elements', 'double_pupil'],
    equippedLaws: ['reverse_venom', 'inverted_elements'] };
  expect(toggleLaw(state, 'double_pupil', 'reverse_venom')).toEqual({ equippedLaws: ['double_pupil', 'inverted_elements'] });
  expect(toggleLaw(state, 'inverted_elements', 'reverse_venom')).toBeNull();
  expect(toggleLaw(state, 'double_pupil', 'life_guard')).toBeNull();
  expect(toggleLaw(state, 'life_guard', 'reverse_venom')).toBeNull();
});
