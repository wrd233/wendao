import { afterEach, describe, expect, it } from 'vitest';
import { DISCLOSURE_REGISTRY } from '../data/fiveDomainsContract';
import { REALMS } from '../data/realms';
import { LIGHT_TUTORIALS, STRONG_TUTORIALS, mainWeapon, pair, springSite, type TutorialId } from '../data/strongTutorials';
import { useWorldStore as store } from '../store/worldStore';
import type { GameState } from '../types/game';
import { inFurnaceWindow } from './alchemyEngine';
import { buildCaveCell } from './caveBlueprint';
import { CAVE_LOOP } from '../test/lifeSimulation';
import { createStarterCaveGrid, evaluateGameCave } from './caveGrid';
import { resolveCuratedPick } from './curatedPickEngine';
import { equipRelicSlot } from './gearSetEngine';
import { applyGrowth, type GrowthCommand } from './natalCraft/growth';
import { resetMortalLife } from './prestigeEngine';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine';
import { performStarCall } from './starGuardians/engine';
import { readStoryJournal } from './storyJournalEngine';
import { settleGrandTowerClearPatch } from './towerAutoEngine';
import { advanceGrandTribulationPatch, beginGrandBreakthroughPatch } from './tribulationEngine';
import {
  finished, forgePlan, frictionCoach, frictionResolved, initializeTutorials, lessonComplete, lightEligible,
  markTutorialBeat, nextTutorial, starterGrant, tutorialSeen, tutorialStep, type Surface,
} from './tutorialDirector';
import { settleWorldBossBattlePatch } from './worldBossMetaEngine';

const now = 1_800_000_000_000;
const original = store.getState();
const { getState: get, setState: set } = store;
afterEach(() => set(original));

function start() {
  const s = createGrandInitialState(now);
  return { ...s, ...initializeTutorials(s) };
}

function reload(s: GameState) {
  const restored = parseSave(serializeSave(s, now), now);
  expect(restored).not.toBeNull();
  return restored!;
}

function advance(stage: number, realmIndex: number) {
  const before = { ...get(), bestTowerWave: stage - 1, realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems };
  const result = settleGrandTowerClearPatch(before, { stage });
  expect(result?.bestTowerWave).toBe(stage);
  set({ ...before, ...result, spiritStones: 0, spirit: 0, relicEssence: 0 });
}

function grow(cmd: GrowthCommand) {
  const res = applyGrowth(get(), cmd);
  if (!res.ok) throw Error(res.reason);
  set(res.patch);
}

const tower = { view: 'combat' };
const gear = { view: 'gear', section: 'gear' };
const cave = { view: 'cave' };

function enter(id: TutorialId) {
  expect(nextTutorial(get())).toBe(id);
  expect(get().claimTutorialStarterGrant(id)).toBe(true);
  expect(tutorialSeen(get(), 'tut_grant:' + id)).toBe(true);
  expect(get().claimTutorialStarterGrant(id)).toBe(false);
  const check = (ui: Surface, index: number) => {
    expect(tutorialStep(get(), id, ui)).toBe(index);
    expect(lessonComplete(get(), id, ui)).toBe(false);
  };
  const finish = (ui: Surface) => {
    expect(lessonComplete(get(), id, ui)).toBe(true);
    expect(get().markTutorialBeat('tut_done:' + id)).toBe(true);
    expect(get().markTutorialBeat('tut_skip:' + id)).toBe(false);
    expect(starterGrant(get(), id, now)).toBeNull();
  };
  return { check, finish };
}

describe('600 关引导导演', () => {
  it('与披露表逐项对齐，三步短句，静默节点不能记教学回执', () => {
    const ids = (tier: string) => DISCLOSURE_REGISTRY.filter(n => n.teachingTier === tier).map(n => n.id).sort();
    expect(STRONG_TUTORIALS.map(t => t.id).sort()).toEqual(ids('T1'));
    expect(Object.keys(LIGHT_TUTORIALS).sort()).toEqual(ids('T2'));
    for (const t of STRONG_TUTORIALS) {
      expect(t.steps).toHaveLength(3);
      for (const step of t.steps) expect([...step.tip].length).toBeLessThanOrEqual(16);
    }
    for (const id of ids('T0')) expect(markTutorialBeat(start(), 'tut_done:' + id)).toBeNull();
  });

  it('1-1 到 3-50 披露与真实动作串联，先强化后十连，未行动不能提前完成', () => {
    set({ ...createGrandInitialState(now), saveStatus: 'ready' });
    expect(get().initializeTutorials()).toBe(true);
    expect(get().initializeTutorials()).toBe(false);
    const first = enter('core_tower_cultivation');
    first.check(tower, 0);
    first.check({ view: 'meridian' }, 1);
    get().manualMeditate();
    first.check(tower, 2);
    expect(get().beginGrandChain({ form: 'sword', stance: 'A', auto: true, ecology: true }, 1)).not.toBeNull();
    set(settleGrandTowerClearPatch(get(), { stage: 1 })!);
    first.finish(tower);
    expect(nextTutorial(get())).toBeNull();

    advance(10, 1);
    const enhance = enter('gear_enhance_main');
    enhance.check(tower, 0);
    enhance.check(gear, 1);
    enhance.check({ ...gear, selected: true }, 2);
    grow({ kind: 'enhance', objectId: mainWeapon(get())!.id });
    enhance.finish(gear);

    set({ immortalSeekTokens: 0 });
    const ten = enter('star_call_altar');
    ten.check(gear, 0);
    const altar = { ...gear, section: 'stars' };
    ten.check(altar, 1);
    ten.check({ ...altar, selected: true }, 2);
    expect(get().immortalSeekTokens).toBeGreaterThanOrEqual(10);
    set(performStarCall(get(), 'standard', 10, () => .92)!.nextState);
    ten.finish(altar);

    advance(15, 1);
    const choose = enter('gear_form_compare');
    choose.check(tower, 0);
    const box = { ...tower, sheet: 'shell:curated' };
    choose.check(box, 1);
    const id = pair[0];
    expect(get().pendingCuratedPick?.optionIds).toContain('tower:' + id);
    set(resolveCuratedPick(get(), 'tower:' + id)!);
    expect(get().markTutorialBeat('tut_pick:' + id)).toBe(true);
    choose.check(box, 2);
    set(equipRelicSlot(get(), 'weapon', id)!);
    choose.finish(box);

    advance(50, 1);
    expect(nextTutorial(get())).toBeNull();
    set({ realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems, caveGrid: createStarterCaveGrid(5, now) });
    const spring = enter('cave_formation');
    spring.check({ view: 'hub' }, 0);
    spring.check(cave, 1);
    spring.check({ ...cave, cavePreview: true }, 2);
    const site = springSite(get())!;
    expect(get().placeCaveBuilding(site.row, site.col, 'spirit_spring')).toBe(true);
    expect(evaluateGameCave(get()).relations.some(r => r.kind === 'generate')).toBe(true);
    spring.finish(cave);

    advance(65, 2);
    const forge = enter('gear_forge_star');
    forge.check(tower, 0);
    forge.check({ ...gear, gearTab: 'forge' }, 1);
    for (const action of forgePlan(get())!.actions) grow(action);
    expect(forgePlan(get())?.cost).toBe(0);
    forge.check({ ...gear, selected: true, gearTab: 'enhance' }, 2);
    grow({ kind: 'star', objectId: mainWeapon(get())!.id });
    expect(mainWeapon(get())?.stars).toBe(2);
    forge.finish(gear);

    advance(100, 3);
    const raid = enter('world_boss_1');
    raid.check(tower, 0);
    raid.check({ view: 'world' }, 1);
    const hall = { view: 'world', sheet: 'shell:world-boss' };
    raid.check(hall, 2);
    expect(lessonComplete(get(), 'world_boss_1', { ...hall, raid: true })).toBe(true);
    set(settleWorldBossBattlePatch(get(), { bossId: 'red_furnace_lord', mode: 'daily_raid', victory: false,
      barsBroken: 1, totalDamage: 1200, hordeKills: 0, shieldBreaks: 0, pillarsBroken: 0,
      starCoreBlasts: 0, durationSec: 60, usedManual: true })!);
    raid.finish(hall);

    advance(150, 4);
    set({ herbs: {} });
    const brew = enter('alchemy_furnace');
    brew.check(tower, 0);
    const furnace = { view: 'alchemy' };
    brew.check(furnace, 1);
    get().craftPillNow();
    brew.check(furnace, 2);
    const batch = get().alchemy.batch!;
    const hot = Array.from({ length: 100 }, (_, i) => ({ ...batch, elapsedSec: batch.durationSec * i / 100 }))
      .find(b => inFurnaceWindow(b))!;
    expect(hot).toBeDefined();
    set({ alchemy: { ...get().alchemy, batch: hot } });
    get().suppressFurnaceWithSpirit();
    brew.finish(furnace);
    expect(nextTutorial(get())).toBeNull();
  });

  it('V21 接受封闭回执集合，未发放、越级、刷新、跳过及伪造键均不能刷料', () => {
    const s = start();
    const id = 'core_tower_cultivation';
    expect(starterGrant(s, 'star_call_altar', now)).toBeNull();
    expect(markTutorialBeat(s, 'tut_grant:' + id)).toBeNull();
    const paid = reload({ ...s, ...starterGrant(s, id, now) });
    expect(nextTutorial(paid)).toBe(id);
    expect(paid.spiritStones).toBeGreaterThan(s.spiritStones);
    expect(starterGrant({ ...paid, spiritStones: 0 }, id, now)).toBeNull();
    const skipped = reload({ ...paid, ...markTutorialBeat(paid, 'tut_skip:' + id) });
    expect(skipped.spiritStones).toBe(paid.spiritStones);
    expect(nextTutorial(skipped)).toBeNull();
    expect(starterGrant(skipped, id, now)).toBeNull();
    for (const k of ['tut_done:typo', 'tut_grant:pressure', 'tut_pick:no', 'tut_skip:overflow', 1])
      expect(readStoryJournal({ ...skipped.storyJournal, seenBeats: [k] })).toBeNull();
    expect(parseSave(serializeSave({ ...s, storyJournal: { ...s.storyJournal!, seenBeats: ['tut_grant:fake'] } }))).toBeNull();
  });

  it.each(STRONG_TUTORIALS.slice(8).map(t => t.id))('后段 %s 保留前置，领料、读档与跳过互斥', id => {
    const base = start();
    const node = DISCLOSURE_REGISTRY.find(n => n.id === id)!;
    const earlier = STRONG_TUTORIALS.slice(0, STRONG_TUTORIALS.findIndex(t => t.id === id));
    const s: GameState = { ...base, bestTowerWave: node.unlockStage, realmIndex: node.unlockRealmIndex,
      unlockedSystems: REALMS[node.unlockRealmIndex].unlocksSystems,
      storyJournal: { ...base.storyJournal!, seenBeats: ['tut_ready', ...earlier.map(t => 'tut_done:' + t.id)] },
      spiritStones: 0, spirit: 0, daoEssence: 0 };
    if (id === 'sect_founding') {
      expect(nextTutorial(s)).toBeNull();
      s.daoTiers = { sect_court: 1 };
    }
    if (id === 'mahayana_ascension') {
      expect(nextTutorial(s)).toBeNull();
      s.realmSubStage = 2;
    }
    if (id === 'rebirth_gate_first') {
      expect(nextTutorial(s)).toBeNull();
      s.worldBoss = { tickets: 1, lastTicketAt: now, crystals: 3, lifeRebirthSeals: 3, records: {
        red_furnace_lord: { lifeSlain: true, everSlain: true, bestBarsBroken: 3, totalRaids: 1, claimedBarMilestones: [1,3] },
      } };
    }
    if (id === 'pocket_cosmos_seal') {
      expect(nextTutorial(s)).toBeNull();
      for (const [r, c, building] of CAVE_LOOP)
        s.caveGrid[r][c] = { ...buildCaveCell(r, c, building, now), level: 3 };
    }
    expect(nextTutorial(s)).toBe(id);
    const paid = reload({ ...s, ...starterGrant(s, id, now) });
    expect(tutorialSeen(paid, 'tut_grant:' + id)).toBe(true);
    expect(starterGrant(paid, id, now)).toBeNull();
    const skipped = reload({ ...paid, ...markTutorialBeat(paid, 'tut_skip:' + id) });
    expect(nextTutorial(skipped)).not.toBe(id);
    expect(starterGrant(skipped, id, now)).toBeNull();
  });

  it('已掌握优先于首礼，允许熟手在新世第一次发现后期系统', () => {
    const s = { ...start(), bestTowerWave: 10 };
    const mastered = applyGrowth({ ...s, spiritStones: 5000 }, { kind: 'enhance', objectId: mainWeapon(s)!.id });
    if (!mastered.ok) throw Error(mastered.reason);
    const known = { ...s, ...mastered.patch, ...markTutorialBeat(s, 'tut_skip:core_tower_cultivation') };
    const silent = starterGrant(known, 'gear_enhance_main', now);
    expect(silent?.spiritStones).toBeUndefined();
    expect(finished({ ...known, ...silent }, 'gear_enhance_main')).toBe(true);
    expect(nextTutorial({ ...s, reincarnationCount: 1 })).toBeNull();
    expect(nextTutorial({ ...s, reincarnationCount: 1, realmIndex: 5, bestTowerWave: 250 })).toBe('nascent_clones');
  });

  it('旧进度只记已开放项目，原剧情保留，跨世不重教，百层无改动', () => {
    const old = { ...createGrandInitialState(now), realmIndex: 4, bestTowerWave: 150 };
    const seen = reload({ ...old, ...initializeTutorials(old) });
    for (const { id } of STRONG_TUTORIALS.slice(0, 8)) expect(finished(seen, id)).toBe(true);
    expect(nextTutorial(seen)).toBeNull();
    expect(finished(seen, 'nascent_clones')).toBe(false);
    expect(frictionCoach(seen, 151, true)).toBeNull();
    const reborn = resetMortalLife(seen, createGrandInitialState(now + 1, seen), null, 0);
    expect(reborn.storyJournal?.seenBeats).toEqual(seen.storyJournal?.seenBeats);
    expect(nextTutorial(reborn)).toBeNull();
    expect(lightEligible(reborn, 'tower_auto_push')).toBe(false);
    expect(initializeTutorials(createInitialState(now))).toBeNull();
  });

  it('越境优先能兑现的突破，次选可负担的强化，失败兜底，成长或通关即撤', () => {
    const s = { ...start(), realmIndex: 1, bestTowerWave: 50, minorSubStage: 3 as const, unlockedMeridians: ['small_cycle'], qi: 1e12, spirit: 9999, spiritStones: 1e6 };
    const pressure = frictionCoach(s, 51)!;
    expect(pressure).toMatchObject({ action: 'breakthrough', reason: 'pressure', domain: 'cultivation' });
    expect(frictionResolved(s, pressure)).toBe(false);
    const advanced: GameState = { ...s, ...beginGrandBreakthroughPatch(s) };
    for (let i = 0; advanced.tribulation && i < 10; i++) {
      advanced.tribulation = { ...advanced.tribulation, guard: 'spirit' };
      Object.assign(advanced, advanceGrandTribulationPatch(advanced, 4));
    }
    expect(advanced.realmIndex).toBe(2);
    expect(frictionResolved(advanced, pressure)).toBe(true);
    const poor = { ...s, qi: 0 };
    const gearCoach = frictionCoach(poor, 51)!;
    expect(gearCoach.action).toBe('enhance');
    const grown = applyGrowth(poor, { kind: 'enhance', objectId: mainWeapon(poor)!.id });
    if (!grown.ok) throw Error(grown.reason);
    expect(frictionResolved({ ...poor, ...grown.patch }, gearCoach)).toBe(true);
    const acknowledged = reload({ ...poor, ...markTutorialBeat(poor, 'tut_done:pressure') });
    expect(frictionCoach(acknowledged, 51)).toBeNull();
    expect(frictionCoach({ ...acknowledged, spiritStones: 0 }, 51, true)).toMatchObject({ reason: 'defeat', action: 'meditate' });
    expect(frictionCoach({ ...acknowledged, ...markTutorialBeat(acknowledged, 'tut_done:defeat') }, 51, true)).toBeNull();
  });
});
