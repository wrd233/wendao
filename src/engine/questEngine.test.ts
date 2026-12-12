import { describe, expect, it } from 'vitest';
import { MAIN_QUEST, type MainQuestId } from '../data/mainQuest';
import { MERIDIAN_NODES } from '../data/meridians';
import { PILL_MAP } from '../data/pills';
import { CONCORD_REALM_INDEX, REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import { alchemyPlan } from './alchemyEngine';
import { buildCaveCell } from './caveBlueprint';
import { evaluateGameCave } from './caveGrid';
import { calculateOfflineProgress } from './offlineEngine';
import { fixedRewardReady, claimQuestReward, mainQuestView, rememberBeforeRebirth, rememberCaveGeneration, rememberQuest } from './questEngine';
import { TIME_DEW_CAP } from './progressionEngine';
import { followImprint } from './towerAutoEngine';
import { createInitialState } from './saveEngine';
import { sheetForGuide } from '../components/layout/sceneRouting';

function atRealm(index: number): GameState {
  return { ...createInitialState(1000), realmIndex: index, unlockedSystems: REALMS[index].unlocksSystems, spiritStones: 2000 };
}

const claimedBefore = (id: MainQuestId): GameState['mainQuest'] =>
  Object.fromEntries(MAIN_QUEST.slice(0, MAIN_QUEST.findIndex((step) => step.id === id)).map((step) => [step.id, 'claimed']));

describe('仙途主线', () => {
  it('新档要求实际吐纳，按顺序且每步仅领一次', () => {
    let state = createInitialState(1000);
    expect(MAIN_QUEST.length).toBeGreaterThan(24);
    expect(new Set(MAIN_QUEST.map(({ id }) => id)).size).toBe(MAIN_QUEST.length);
    expect(mainQuestView({ ...state, qi: 150 })).toMatchObject({
      step: { id: 'meditate' }, ready: false, route: { system: 'meridian', anchor: 'dantian' },
    });
    expect(claimQuestReward(state, 'meditate')).toBeNull();
    state.mainQuest = rememberQuest(state.mainQuest, 'meditate');
    state.unlockedMeridians.push('qi_1');
    expect(claimQuestReward(state, 'first_meridian')).toBeNull();
    const reward = claimQuestReward(state, 'meditate');
    expect(reward).toMatchObject({ spiritStones: 83, mainQuest: { meditate: 'claimed' } });
    state = { ...state, ...reward };
    expect(claimQuestReward(state, 'meditate')).toBeNull();
    expect(mainQuestView(state)).toMatchObject({ step: { id: 'first_meridian' }, position: 2, ready: true, progress: 1 });
  });

  it('真仙重开后先补足锁妖塔第 100 层，再聚光深渊入口', () => {
    const state: GameState = {
      ...atRealm(CONCORD_REALM_INDEX), ascensionCount: 1, bestTowerWave: 55,
      mainQuest: claimedBefore('abyss_first'),
    };
    expect(mainQuestView(state)).toMatchObject({
      step: { id: 'abyss_first' }, route: { system: 'combat', anchor: 'tower-enter' },
    });
    expect(mainQuestView({ ...state, bestTowerWave: 100 })).toMatchObject({
      step: { id: 'abyss_first' }, route: { system: 'combat', anchor: 'abyss-enter' },
    });
  });

  it('小周天在炼气灵气上限不足时指向实际破境按钮', () => {
    const state = createInitialState(1000);
    state.mainQuest = { meditate: 'claimed', first_meridian: 'claimed', tower_two: 'claimed' };
    state.unlockedMeridians = MERIDIAN_NODES.filter(({ id }) => id !== 'small_cycle').map(({ id }) => id);
    state.qi = 200;
    state.bestTowerWave = 2;
    expect(mainQuestView(state)).toMatchObject({ step: { id: 'small_cycle' }, route: { anchor: 'breakthrough' }, progress: 6 / 7 });
    expect(mainQuestView({ ...state, realmIndex: 1, qi: 1280 })).toMatchObject({ route: { anchor: 'meridian-small_cycle' } });
  });

  it('相生遵循本世规则，拆阵后已达成的步骤仍可领奖', () => {
    const state = atRealm(2);
    state.trials.activeId = 'reversed_elements';
    state.mainQuest = claimedBefore('first_generation');
    state.caveGrid[0][0].buildingId = 'spirit_spring';
    expect(mainQuestView(state)).toMatchObject({ route: { anchor: 'cave-building-pill_furnace_node' } });
    const caveGrid = createInitialState().caveGrid;
    caveGrid[0][0].buildingId = 'spirit_spring';
    caveGrid[0][1].buildingId = 'pill_furnace_node';
    state.mainQuest = rememberCaveGeneration(state, caveGrid);
    expect(mainQuestView(state)).toMatchObject({ step: { id: 'first_generation' }, ready: true });
    expect(claimQuestReward(state, 'first_generation')?.spiritStones).toBe(2020);
  });

  it('出关炼成丹药会记入主线，废丹和单纯投料不会', () => {
    const state = atRealm(4);
    state.mainQuest = claimedBefore('first_pill');
    state.alchemy.batch = alchemyPlan(PILL_MAP.qi_gathering_pill, 'gentle', 0, evaluateGameCave(state));
    expect(mainQuestView(state)).toMatchObject({ step: { id: 'first_pill' }, ready: false });
    const failed = calculateOfflineProgress(state, 9, () => 0).nextState;
    expect(mainQuestView({ ...state, ...failed })).toMatchObject({ ready: false });
    const brewed = calculateOfflineProgress(state, 9, () => .99).nextState;
    const consumed = { ...state, ...brewed, pills: {} };
    expect(mainQuestView(consumed)).toMatchObject({ step: { id: 'first_pill' }, ready: true });
  });

  it('新档建灵田附带青灵草，主线会教玩家亲手选择另一颗种子', () => {
    const state = atRealm(2);
    state.mainQuest = claimedBefore('plant_herb');
    state.caveGrid[0][0] = buildCaveCell(0, 0, 'herb_plot', 1000);
    expect(mainQuestView(state)).toMatchObject({ step: { id: 'plant_herb' }, ready: false, route: { anchor: 'cave-seed-corrosive_vine' } });
    state.selectedSeedId = 'corrosive_vine';
    expect(mainQuestView(state)).toMatchObject({ route: { anchor: 'cave-cell-0-0' } });
    state.mainQuest = rememberQuest(state.mainQuest, 'plant_herb');
    expect(mainQuestView(state)).toMatchObject({ ready: true });
  });

  it('兵解可完成轮回步骤，回到炼气后先择命格，再按本世境界回到宗门', () => {
    const state = atRealm(5);
    state.mainQuest = claimedBefore('deity_or_rebirth');
    expect(mainQuestView(state)?.step.id).toBe('deity_or_rebirth');
    const reborn = { ...atRealm(0), mainQuest: rememberBeforeRebirth(state), reincarnationCount: 1,
      unlockedSystems: [...REALMS[0].unlocksSystems, 'prestige'] as GameState['unlockedSystems'],
      pendingDestinyChoices: ['destiny_thunder_body'] };
    const storyReward = claimQuestReward(reborn, 'deity_or_rebirth');
    const returned = { ...reborn, ...storyReward };
    expect(returned.mainQuest).toMatchObject({ dispatch_clone: 'claimed', journey_letter: 'claimed', deity_or_rebirth: 'claimed' });
    expect(mainQuestView(returned)).toMatchObject({
      step: { id: 'found_sect' }, lockedUntil: '化神尊者', route: { system: 'prestige', anchor: 'destiny-choice' },
    });
    expect(mainQuestView({ ...returned, pendingDestinyChoices: [] })?.route?.system).toBe('combat');
    expect(claimQuestReward(returned, 'deity_or_rebirth')).toBeNull();
  });

  it('元婴先派游历与修行分身，再聚光首颗星印，最后引出轮回推演', () => {
    const state = atRealm(5);
    state.mainQuest = claimedBefore('dispatch_clone');
    state.clones.slots = [{ job: 'tower', progressSec: 0, cycles: 0 }, { job: 'tower', progressSec: 0, cycles: 0 }];
    expect(mainQuestView(state)).toMatchObject({ ready: false, route: { anchor: 'clone-job-0' } });
    state.clones.slots[0].job = 'travel';
    const dispatch = claimQuestReward(state, 'dispatch_clone');
    expect(dispatch).not.toBeNull();
    Object.assign(state, dispatch, { talentPoints: 1 });
    expect(mainQuestView(state)?.route).toMatchObject({ system: 'talents', anchor: 'nascent-first-star' });
    state.unlockedTalents = ['path_breath'];
    expect(mainQuestView(state)?.route).toMatchObject({ system: 'clones', anchor: 'journey-wait' });
    state.mainQuest = claimedBefore('deity_or_rebirth');
    state.bestTowerWave = 45;
    expect(mainQuestView(state)).toMatchObject({ rebirthPreview: true });
    expect(sheetForGuide({ system: 'prestige', anchor: 'rebirth-preview', hint: '' })).toBe('prestige:preview');
  });

  it('前五卷二十四步按已有实绩结算后接入卷六', () => {
    let state = atRealm(8);
    state = {
      ...state, bestTowerWave: 52, imprintedSweepWave: 51, unlockedMeridians: MERIDIAN_NODES.map(({ id }) => id),
      learnedRecipes: ['hidden_venom_pill'], equippedTechniques: ['tech_qingyun_sword', 'tech_poison_sutra'],
      relicInscriptions: { relic_wooden_sword: { id: 'piercing_etch', tierId: 'violet' } },
      mainQuest: { meditate: 'complete', plant_herb: 'complete', first_generation: 'complete', inspect_sword: 'complete',
        journey_letter: 'complete', dispatch_clone: 'complete', recruit_disciple: 'complete' },
      sect: { ...state.sect, name: '问鼎宗', controlledVeins: ['jade_spring', 'ember_valley'] },
    };
    for (const [index, step] of MAIN_QUEST.slice(0, 24).entries()) {
      expect(mainQuestView(state)).toMatchObject({ step: { id: step.id }, position: index + 1, ready: true });
      const reward = claimQuestReward(state, step.id);
      expect(reward?.mainQuest?.[step.id]).toBe('claimed');
      state = { ...state, ...reward };
    }
    expect(Object.values(state.mainQuest)).toEqual(Array(24).fill('claimed'));
    expect(mainQuestView(state)).toMatchObject({
      step: { id: 'seal_pocket', volume: '卷六 · 洞天法则' }, route: { system: 'cave', anchor: 'pocket-prepare' },
    });
  });
});

it('凝露满额暂存，腾出空间后自动补发一次，归档旧任务不重发', () => {
  const state = atRealm(1);
  state.mainQuest = { ...claimedBefore('small_cycle'), meditate: 'archived', small_cycle: 'complete' };
  state.timeDew = TIME_DEW_CAP;
  expect(fixedRewardReady(state)).toBeNull();
  expect(claimQuestReward(state, 'small_cycle')).toBeNull();
  state.timeDew--;
  expect(fixedRewardReady(state)?.id).toBe('small_cycle');
  Object.assign(state, claimQuestReward(state, 'small_cycle'));
  expect(state.timeDew).toBe(TIME_DEW_CAP);
  expect(state.mainQuest.meditate).toBe('archived');
  state.timeDew--;
  expect(fixedRewardReady(state)).toBeNull();
  expect(claimQuestReward(state, 'small_cycle')).toBeNull();
});

it('只有首拓后且超越当世纪录才跟进拓印', () => {
  const progress = { bestTowerWave: 23, imprintedSweepWave: 20 };
  expect(followImprint({ ...progress, imprintedSweepWave: 0 }, 24)).toEqual({});
  expect(followImprint(progress, 23)).toEqual({});
  expect(followImprint(progress, 24)).toEqual({ imprintedSweepWave: 24 });
});
