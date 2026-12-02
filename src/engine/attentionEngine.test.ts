import { describe, expect, it } from 'vitest';
import { FRAGMENT_RELIC, FRAGMENTS_PER_RELIC } from '../data/clones';
import { realmStageDisplay } from '../data/heartDemon';
import { SYSTEM_DOMAINS } from '../data/navigation';
import { PILL_MAP } from '../data/pills';
import { CONCORD_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { VEIN_MAP } from '../data/sect';
import { CAVE_LOOP } from '../test/lifeSimulation';
import type { GameState } from '../types/game';
import { alchemyPlan, canSuppress, suppressionCost } from './alchemyEngine';
import { startAscension } from './ascensionEngine';
import { cultivationGoal, gameAttention } from './attentionEngine';
import { evaluateGameCave } from './caveGrid';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineFollowUps } from './offlineEngine';
import { sealPocketCosmos } from './pocketCosmosEngine';
import { createInitialState } from './saveEngine';
import { manifestationCost, manifestationPower } from './sectEngine';
import { breakthroughGates, startTribulation } from './tribulationEngine';

function atRealm(index: number): GameState {
  return { ...createInitialState(), realmIndex: index, realmSubStage: 2, unlockedSystems: REALMS[index].unlocksSystems };
}

function attention(state: GameState) {
  const stats = computeDerivedStats(state);
  return gameAttention(state, stats, cultivationGoal(state, stats.caveQiPerSec).ready);
}

describe('问道罗盘与行动信号', () => {
  it.each([
    [1, '炼气圆满', ['一重', '二重', '极境']],
    [3, '筑基圆满', ['一重', '二重', '极境']],
    [VOID_REALM_INDEX, null, ['炼虚初期', '炼虚中期', '炼虚圆满']],
    [CONCORD_REALM_INDEX, null, ['合体初期', '合体中期', '合体圆满']],
    [MAHAYANA_REALM_INDEX, '大乘圆满', ['一重', '二重', '极境']],
    [4, '金丹大道', ['初期', '中期', '圆满']],
  ] as const)('境界 %i 的道印与下一微阶沿用同一套文案', (realmIndex, name, labels) => {
    const state = atRealm(realmIndex);
    for (const stage of [0, 1, 2] as const) {
      expect(realmStageDisplay(REALMS[realmIndex].name, stage)).toEqual(
        name ? { name, badge: labels[stage] } : { name: labels[stage] },
      );
      if (stage < 2) {
        expect(cultivationGoal({ ...state, realmSubStage: stage }).title).toBe(`境内冲关 · ${labels[stage + 1]}`);
      }
    }
  });

  it('初始渐进解锁三域，常规属性增长保持安静，只计入实际可冲开的穴位', () => {
    const initial = createInitialState();
    expect(SYSTEM_DOMAINS.filter((domain) => [...domain.systems].some((system) => initial.unlockedSystems.includes(system)))
      .map((domain) => domain.label)).toEqual(['修行', '历练', '大道']);
    expect(attention({ ...initial, spiritStones: 999_999, spirit: 50, timeDew: 120 })).toMatchObject({ domains: {}, systems: {} });
    const affordable = { ...initial, qi: 40 };
    expect(attention(affordable).systems.meridian).toEqual([
      { system: 'meridian', label: '可冲穴', count: 2, level: 'todo' },
    ]);
    expect(attention(affordable).domains.cultivation).toEqual(attention(affordable).systems.meridian);
    affordable.unlockedMeridians.push('qi_1');
    expect(attention(affordable).systems.meridian?.[0].count).toBe(1);
  });

  it('额外拓印、空闲分身、游历信札和合成组成静谧待办，达成后及时清除', () => {
    const state = atRealm(5);
    state.bestTowerWave = 25;
    state.imprintedSweepWave = 20;
    state.clones.slots[0].job = 'tower';
    state.clones.fragments = FRAGMENTS_PER_RELIC;
    state.clones.notices = [{ serial: 3, eventId: 'lot_jade' }, { serial: 6, eventId: 'lot_moon' }];
    const pending = attention(state);
    expect(pending.domains.adventure?.map((item) => item.level)).toEqual(['todo']);
    expect(pending.domains.retreat?.map(({ label, count, level }) => [label, count, level])).toEqual([
      ['空闲分身', 1, 'todo'], ['待办游历与拍卖信札', 2, 'todo'], ['可合成古宝', 1, 'todo'],
    ]);
    expect(pending.shortcut?.system).toBe('clones');
    state.imprintedSweepWave = 25;
    state.clones.slots[1].job = 'furnace';
    state.clones.notices = [];
    state.ownedRelics.push(FRAGMENT_RELIC);
    expect(attention(state).domains.retreat).toBeUndefined();
    expect(attention(state).domains.adventure).toBeUndefined();
  });

  it('只在黄金窗口和支付得起时提示压炉，锁定系统不冒出徽章', () => {
    const state = atRealm(4);
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', 0, evaluateGameCave(state));
    const golden = Array.from({ length: 100 }, (_, i) => ({ ...plan, elapsedSec: plan.durationSec * i / 100 }))
      .find((batch) => canSuppress(batch, 1000))!;
    state.alchemy.batch = golden;
    state.spirit = suppressionCost(golden) - 1;
    expect(attention(state).systems.alchemy).toBeUndefined();
    state.spirit++;
    expect(attention(state).systems.alchemy).toEqual([{ system: 'alchemy', label: '可神识压炉', count: 1, level: 'focus' }]);
    expect(attention({ ...state, unlockedSystems: REALMS[3].unlocksSystems }).domains.retreat).toBeUndefined();
    state.alchemy.batch = { ...golden, elapsedSec: golden.durationSec };
    expect(attention(state).systems.alchemy).toBeUndefined();
  });

  it('宗门强敌需要战力、神识与灵气都达标；兵解后选命格单独记为焦点', () => {
    const state = atRealm(6);
    state.sect.name = '听松宗';
    state.sect.expedition = { veinId: 'jade_spring', discipleId: 1, remainingSec: 0, contested: true };
    const defense = VEIN_MAP.jade_spring;
    state.qi = manifestationCost(state);
    state.spirit = defense.spiritMin;
    const stats = { ...computeDerivedStats(state), swordDamage: 1000 };
    expect(manifestationPower(state, stats)).toBeGreaterThanOrEqual(defense.defense);
    expect(gameAttention(state, stats, false).systems.sect?.[0].level).toBe('focus');
    expect(gameAttention({ ...state, spirit: state.spirit - 1 }, stats, false).systems.sect).toBeUndefined();
    expect(gameAttention({ ...state, qi: state.qi - 1 }, stats, false).systems.sect).toBeUndefined();
    expect(gameAttention(state, { ...stats, swordDamage: 0 }, false).systems.sect).toBeUndefined();
    state.sect.expedition.contested = false;
    expect(gameAttention(state, stats, false).systems.sect).toBeUndefined();

    const reborn = { ...createInitialState(), reincarnationCount: 1, pendingDestinyChoices: ['destiny_thunder_body'],
      unlockedSystems: [...REALMS[0].unlocksSystems, 'prestige'] as const };
    const pending = attention({ ...reborn, unlockedSystems: [...reborn.unlockedSystems] });
    expect(pending.domains.legacy?.[0]).toEqual({ system: 'prestige', label: '待选先天命格', count: 1, level: 'focus' });
  });

  it('罗盘门槛与实际破境共享，当前最多三项，雷劫中和最高境界静默', () => {
    const state = atRealm(3);
    const first = cultivationGoal(state);
    expect(first.title).toContain('金丹大道');
    expect(first.missing).toHaveLength(3);
    expect(first.hiddenCount).toBe(2);
    const req = REALMS[3].breakthroughReq;
    state.qi = req.qi;
    state.spirit = req.spiritMin;
    state.bestTowerWave = req.minTowerWave!;
    state.spiritStones = req.spiritStones!;
    expect(cultivationGoal(state).missing).toEqual([expect.objectContaining({ id: 'cave', system: 'cave', required: 45 })]);
    for (const [r, c] of [[0, 0], [2, 0], [4, 0]]) {
      state.caveGrid[r][c].buildingId = 'spirit_spring';
      state.caveGrid[r][c + 1].buildingId = 'herb_plot';
    }
    expect(cultivationGoal(state)).toMatchObject({ missing: [], ready: true, requiresLightning: true });
    expect(attention(state).systems.meridian?.[0].level).toBe('focus');
    state.tribulation = startTribulation(state);
    expect(cultivationGoal(state)).toMatchObject({ ritualInProgress: true, ready: false });
    expect(attention(state).focus).toEqual([]);
    expect(cultivationGoal({ ...atRealm(IMMORTAL_REALM_INDEX), ascensionCount: 1 })).toMatchObject({
      ready: false, missing: [], hiddenCount: 0, detail: expect.stringContaining('太初真仙'),
    });
    const early = { ...atRealm(0), qi: REALMS[0].breakthroughReq.qi };
    expect(cultivationGoal(early)).toMatchObject({ ready: true, requiresLightning: false });
    expect(breakthroughGates(atRealm(7)).map(({ system }) => system)).toEqual([
      'meridian', 'meridian', 'combat', 'codex', 'sect', 'sect', 'refining', 'combat',
    ]);
  });

  it('洞天大周天达标时只提示青玉待办，封装后由合体门槛读取核心', () => {
    const state = atRealm(VOID_REALM_INDEX);
    for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col].buildingId = id;
    expect(attention({ ...state, realmIndex: 7 }).systems.cave).toBeUndefined();
    expect(attention(state).systems.cave).toEqual([{ system: 'cave', label: '可封装洞天', count: 1, level: 'todo' }]);
    const result = sealPocketCosmos(state)!;
    const next = { ...state, ...result };
    expect(attention(next).systems.cave).toBeUndefined();
    expect(breakthroughGates(next).find(({ id }) => id === 'pocket')).toMatchObject({ current: 1, required: 1 });
  });

  it('法则只有可领悟或可织入时才在大道提示，破境读取实际装配', () => {
    const concord = { ...atRealm(CONCORD_REALM_INDEX), daoEssence: 100 };
    expect(attention(concord).domains.legacy).toContainEqual({ system: 'laws', label: '可织入法则', count: 1, level: 'todo' });
    const ready = { ...concord, learnedLaws: ['double_pupil', 'wall_word'], equippedLaws: ['double_pupil', 'wall_word'] };
    expect(attention(ready).systems.laws).toBeUndefined();
    expect(breakthroughGates(ready).find(({ id }) => id === 'laws')).toMatchObject({ current: 2, required: 2 });
    expect(attention({ ...atRealm(VOID_REALM_INDEX), daoEssence: 100 }).systems.laws).toBeUndefined();
  });

  it('大乘备足底蕴时，大道只提示仙劫，承雷后清除焦点', () => {
    const state = atRealm(MAHAYANA_REALM_INDEX);
    const requirement = REALMS[state.realmIndex].breakthroughReq;
    Object.assign(state, {
      qi: requirement.qi, spirit: requirement.spiritMin, bestTowerWave: requirement.minTowerWave, spiritStones: requirement.spiritStones,
      pocketCores: [{ id: 1, generation: 2, qiPerSec: 900, spiritPerSec: 70, relicExpPerSec: .4 }],
      learnedLaws: ['wall_word', 'double_pupil'], equippedLaws: ['wall_word', 'double_pupil'],
    });
    expect(cultivationGoal(state)).toMatchObject({ ready: true, requiresLightning: true, requiresAscension: true });
    expect(attention(state).focus).toEqual([{ system: 'prestige', label: '可飞升', count: 1, level: 'focus' }]);
    expect(attention(state).domains.legacy).toContainEqual(attention(state).focus[0]);
    expect(cultivationGoal({ ...state, equippedLaws: ['wall_word'] })).toMatchObject({
      ready: false, missing: [expect.objectContaining({ id: 'laws', current: 1, required: 2 })],
    });
    state.ascensionTrial = startAscension({ ...state, ascensionMirrorCleared: true });
    expect(state.ascensionTrial).toBeTruthy();
    expect(cultivationGoal(state)).toMatchObject({ ritualInProgress: true, ready: false });
    expect(attention(state).focus).toEqual([]);
  });

  it('进行中的试炼只有一个主目标，已达成后仍说明本世约束', () => {
    const state = atRealm(3);
    state.trials.activeId = 'lone_sword';
    state.bestTowerWave = 15;
    expect(cultivationGoal(state)).toMatchObject({
      title: '当前试炼 · 孤剑破天', missing: [{ system: 'combat', current: 15, required: 20 }], hiddenCount: 0,
    });
    state.trials.activeId = 'no_pills';
    expect(cultivationGoal(state)).toMatchObject({ title: '当前试炼 · 绝丹证道', detail: '结成金丹 · 下一境 金丹大道' });
    state.trials.completed.push('no_pills');
    expect(cultivationGoal(state)).toMatchObject({ title: '下一境 · 金丹大道', detail: '试炼道果已入碑，本世规则仍生效。' });
  });

  it('晨起最多两个实际收益相关的入口，锁定的面板不出现在简报中', () => {
    const state = atRealm(6);
    const { summary } = calculateOfflineProgress(state, 0);
    expect(offlineFollowUps(summary, state.unlockedSystems)).toEqual([]);
    summary.mutatedHerbs.star_purple_lingzhi = 1;
    summary.relicDrops.push('relic_moon_bell');
    summary.clones.notices.push('黑市拍卖');
    expect(offlineFollowUps(summary, state.unlockedSystems).map(({ system }) => system)).toEqual(['clones', 'gear']);
    expect(offlineFollowUps(summary, REALMS[3].unlocksSystems).map(({ system }) => system)).toEqual(['gear', 'cave']);
    expect(offlineFollowUps(summary, REALMS[0].unlocksSystems)).toEqual([]);
  });
});
