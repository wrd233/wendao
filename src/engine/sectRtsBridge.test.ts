import { describe, expect, it } from 'vitest';
import { RELICS, TECHNIQUES } from '../data/relicsAndTechniques';
import { SPIRIT_VEINS } from '../data/sect';
import { REGULAR_RTS_MAPS, RTS_SKILLS, daoAuthorities, rtsDaoPressure, type RtsMapId } from '../data/sectRts';
import type { GameState } from '../types/game';
import { daoTierDetail } from './daoLadderEngine';
import { computeDerivedStats } from './modifierEngine';
import { resetMortalLife } from './prestigeEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { manifestationPower, recordSectDefense } from './sectEngine';
import { buildSectRtsContext, canChallengeRival, settleSectRts, unlockedRtsRivals, type SectRtsLaunchConfig } from './sectRtsBridge';
import { castCommanderSkill, createSectRts, reforgeNode, RTS_STEP, setRally, stepSectRts } from './sectRtsEngine';

function founded(): GameState {
  const state = createInitialState(1000);
  return {
    ...state, realmIndex: 6, daoTiers: { sect_court: 2 },
    sect: {
      ...state.sect, name: '青川宗', faith: 500, serial: 2,
      disciples: [
        { id: 1, name: '江月', rank: 7, root: 'earth', trait: 'thunder_child', job: 'garden', progressSec: 0 },
        { id: 2, name: '青梧', rank: 1, root: 'wood', trait: 'steady_hand', job: 'guard', progressSec: 0 },
      ],
    },
  };
}

const start = (launch: SectRtsLaunchConfig) =>
  createSectRts(launch.mapId, launch.root, launch.ai, launch.attackBonus, launch.trait, launch);
const win = { won: true, clearSec: 68.4, flankTriggered: true, recaptureTriggered: true };

describe('宗道 V5 主线桥接', () => {
  it('真实弟子与外部底蕴只在硬顶内改变开局、香火与技能冷却', () => {
    const state = founded();
    const stats = computeDerivedStats(state);
    const low = buildSectRtsContext(state, 2, 'jade_spring', 'conquest', stats)!;
    expect(low.attackBonus).toBeCloseTo(Math.min(.12, .04 * Math.log2(1 + manifestationPower(state, stats) / 300)));
    const launch = buildSectRtsContext(state, 1, 'jade_spring', 'conquest', { ...stats, swordDamage: 1e24 })!;
    expect(launch).toMatchObject({
      root: 'earth', trait: 'thunder_child', attackBonus: .12, cooldownScale: .88,
      startingFaithBonus: 24, startingHqBonus: 4, faithIncomeBonus: 1,
      builds: { enemy: { daoTier: 1, trait: 'thunder_child' } },
    });
    const battle = start(launch);
    const ordinary = createSectRts('jade_spring', 'earth');
    expect(battle.nodes.home.troops - ordinary.nodes.home.troops).toBe(6);
    expect(battle.sides.player.faith).toBe(54);
    expect(battle.sides.player.morale).toBe(50);
    expect(castCommanderSkill(battle, 'minor', 'home')).toBe(true);
    expect(battle.sides.player.readyAt.minor).toBeCloseTo(RTS_SKILLS.minor.cooldown * .88 * .9);
    stepSectRts(battle, RTS_STEP);
    expect(battle.sides.player.faith).toBeCloseTo(9 + 3.5 * RTS_STEP);
    battle.time = 20;
    stepSectRts(battle, RTS_STEP);
    expect(battle.sides.player.faith).toBeCloseTo(9 + 6 * RTS_STEP);
    state.sect.expedition = { veinId: launch.veinId, discipleId: 1, remainingSec: 90, contested: false };
    expect(buildSectRtsContext(state, 1, 'jade_spring', 'conquest')).toBeNull();
  });

  it('十六脉按挂帅宗道开放权柄，高阶地图单独决定三方配置', () => {
    const state = founded();
    expect(new Set(Object.keys(REGULAR_RTS_MAPS))).toEqual(new Set(SPIRIT_VEINS.map(({ id }) => id)));
    for (const vein of SPIRIT_VEINS) {
      state.sect.controlledVeins = vein.prerequisite;
      const launch = buildSectRtsContext(state, 1, vein.id, 'conquest')!;
      const battle = start(launch);
      const ffa = ['broken_tide', 'nether_crossroads'].includes(vein.id);
      expect(battle.features).toEqual({ allowReforge: true, allowRally: false, allowFfa: ffa });
      expect(battle.activeSides).toHaveLength(ffa ? 3 : 2);
      const target = Object.values(battle.nodes).find((node) => node.id !== 'home')!;
      target.owner = 'player';
      expect(setRally(battle, 'home', target.id)).toBe(false);
      expect(reforgeNode(battle, 'home', 'forge')).toBe(true);
      expect(createSectRts(vein.id as RtsMapId, 'metal').sides.player.modifiers.authorities).toEqual(daoAuthorities(7));
      expect(battle.daoGap).toBe(launch.builds.enemy.daoTier - 2);
    }
  });

  it('夺脉即占、发一次首赏、接通首脉实证并清理同一灵脉的求援', () => {
    const state = founded();
    state.sect.faith = 500;
    state.sect.expedition = { veinId: 'jade_spring', discipleId: 2, remainingSec: 0, contested: true };
    state.rescueEvent = { source: 'sect', veinId: 'jade_spring', discipleId: 2 };
    const launch = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
    const next = { ...state, ...settleSectRts(state, launch, win) };
    expect(next.sect).toMatchObject({ controlledVeins: ['jade_spring'], expedition: null, faith: 620 });
    expect(next.rescueEvent).toBeNull();
    expect(next.spiritStones).toBe(state.spiritStones + 1200);
    expect(next.daoEvidence).toMatchObject({ sectRtsWins: 1, sectRtsFlankTriggered: true, sectRtsRecaptureTriggered: true });
    expect(daoTierDetail(next, 'sect_court', 2).checklist).toContainEqual(expect.objectContaining({ label: '攻占灵脉', current: 1 }));
    expect(next.sectRts).toEqual({ ...state.sectRts, firstClearedVeins: ['jade_spring'], everVictories: 1, everClearedRoots: ['earth'], bestClearSec: { jade_spring: 68.4 } });
    expect(settleSectRts(next, launch, win)).toBeNull();
    const alreadyTaken = { ...state, sect: { ...state.sect, controlledVeins: ['jade_spring'], expedition: null } };
    expect(settleSectRts(alreadyTaken, launch, win)).toMatchObject({
      sect: { controlledVeins: ['jade_spring'] }, sectRts: next.sectRts, spiritStones: next.spiritStones,
    });
    expect(settleSectRts(state, launch, { ...win, won: false })).toEqual({
      daoEvidence: { sectRtsFlankTriggered: true, sectRtsRecaptureTriggered: true },
    });
  });

  it('高阶护宗开出双敌强攻，按来犯编号复用擂台赏和宗道实证', () => {
    const state = founded();
    const veinId = 'thunder_ridge';
    state.sect.controlledVeins = [veinId];
    state.sectInvasion = { veinId, serial: 1 };
    const launch = buildSectRtsContext(state, 1, veinId, 'defense')!;
    const battle = start(launch);
    expect(battle.activeSides).toEqual(['player', 'enemy', 'rival']);
    expect(battle.ai).toBe('flanker');
    expect(battle.rivalAi).toBe('turtle');
    expect(battle.sides.enemy).toMatchObject({ powerScale: 1.12, trait: 'wanderer', sectId: 'youming', daoTier: 5 });
    expect(battle.sides.rival).toMatchObject({ powerScale: 1.12, trait: 'steady_hand', sectId: 'houtu', daoTier: 5 });
    expect(Object.values(battle.nodes).filter((node) => node.owner === 'player').map(({ kind }) => kind).sort()).toEqual(['camp', 'tower']);
    expect(battle.nodes.enemy.troops).toBeCloseTo(createSectRts(veinId, 'fire').nodes.enemy.troops * 1.15);

    const next = { ...state, ...settleSectRts(state, launch, win) };
    const reward = recordSectDefense(state, 1)!;
    expect(next).toMatchObject({ ...reward, spiritStones: state.spiritStones + 10080, daoEvidence: { sectRescueWon: true, sectRtsWins: 1 } });
    expect(next.sect.controlledVeins).toEqual([veinId]);
    expect(next.sectRts.firstClearedVeins).toEqual([]);
    expect(settleSectRts(next, launch, win)).toBeNull();
  });

  it('断潮古渡首胜发放祖脉赏，兵解只清除本世首胜与实证', () => {
    const state = founded();
    state.sect.controlledVeins = ['nine_horizons'];
    const launch = buildSectRtsContext(state, 2, 'broken_tide', 'conquest')!;
    const next = { ...state, ...settleSectRts(state, launch, win) };
    expect(next.sect.controlledVeins).toEqual(['nine_horizons', 'broken_tide']);
    expect(next.sect.faith).toBe(3625);
    expect(next.sectRts.maxUpsetGap).toBe(3);
    expect(next.talentPoints).toBe(state.talentPoints + 2);
    expect(next.ownedCurios).toContain('ancestral_focus');
    expect(next.daoEvidence.sectRtsFfaWon).toBe(true);
    const reborn = resetMortalLife(next, createInitialState(1000), null, 0);
    expect(reborn.sectRts).toEqual({ ...next.sectRts, firstClearedVeins: [] });
    expect(reborn.daoEvidence.sectRtsFfaWon).toBeUndefined();
  });

  it('V21 开战并保存、刷新本世战果', () => {
    const initial = founded();
    expect(parseSave(JSON.stringify({ ...initial, schemaVersion: 19 }), 1000)).toBeNull();
    const loaded = parseSave(serializeSave(initial, 1000), 1000)!;
    const launch = buildSectRtsContext(loaded, 1, 'jade_spring', 'conquest')!;
    const next = { ...loaded, ...settleSectRts(loaded, launch, win) };
    expect(parseSave(serializeSave(next, 1000), 1000)).toMatchObject({
      schemaVersion: 21, sect: { controlledVeins: ['jade_spring'] }, sectRts: next.sectRts, daoEvidence: next.daoEvidence,
    });
  });
});

it('五种绝学原标签映射构筑，真身法宝、战备和英灵按宗道分别开启', () => {
  const state = founded();
  const relic = RELICS.find(({ archetype, rarity }) => archetype === 'universal' && rarity === 'mythic')!;
  state.ownedRelics.push(relic.id);
  state.pills.battle_life = 1;
  const supply = { kind: 'pill', id: 'battle_life' } as const;
  const map = { thunder: 'blitz', formation: 'fortress', sword: 'flank', poison: 'arcane', universal: 'bloom' } as const;
  for (const [tag, doctrine] of Object.entries(map)) {
    const technique = TECHNIQUES.find(({ archetype }) => archetype === tag)!;
    state.sectTeaching[1] = { art: { techniqueId: technique.id, score: 3 }, relicId: relic.id, supply };
    state.daoTiers.sect_court = 2;
    const low = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
    expect(low.builds.player).toMatchObject({ doctrine: 'fortress', doctrineFull: false, relicEffect: null, supplyEffect: null });
    state.daoTiers.sect_court = 3;
    const trained = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
    expect(trained.builds.player).toMatchObject({ doctrine, doctrineFull: true, relicEffect: { archetype: 'universal', rarity: 'mythic' }, supplyEffect: null });
    state.daoTiers.sect_court = 4;
    const prepared = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
    expect(prepared.builds.player.supplyEffect).toEqual(supply);
  }
  const art = state.sectTeaching[1].art!;
  state.sectSteles = [{ id: '1:2', lifeNumber: 1, discipleId: 2, name: '青梧', root: 'wood', art, traits: ['tireless', 'lucky'] }];
  expect(buildSectRtsContext(state, 1, 'jade_spring', 'conquest', undefined, '1:2')).toBeNull();
  state.daoTiers.sect_court = 5;
  const mixed = start(buildSectRtsContext(state, 1, 'jade_spring', 'conquest', undefined, '1:2')!);
  expect(mixed.sides.player.deputy).toMatchObject({ root: 'wood', trait: 'tireless', resonant: false });
  expect(mixed.sides.player.modifiers.production).toBeCloseTo(1.06);
  expect(mixed.sides.player.modifiers.traitValue('tireless', 'production', 1)).toBeCloseTo(1.045);
  state.sectSteles[0].root = 'earth';
  const same = start(buildSectRtsContext(state, 1, 'jade_spring', 'conquest', undefined, '1:2')!);
  expect(same.sides.player.modifiers.cost).toBeCloseTo(1 - .22 * 1.35);
  expect(same.sides.player.modifiers.qiRate).toBeCloseTo(1.35);
});

it('丹堂修为、绝学熟练度与法宝星级淬炼及专武共鸣在 RTS 中产生可验证反馈', () => {
  const state = founded();
  state.daoTiers.sect_court = 4;
  state.discipleTraining[1] = 800;
  state.ownedRelics.push('relic_roaring_sword');
  state.relicStars.relic_roaring_sword = 4;
  state.weaponForgeTier.relic_roaring_sword = 2;
  state.sectTeaching[1] = {
    art: { techniqueId: 'tech_qingyun_sword', score: 3 },
    relicId: 'relic_roaring_sword',
  };
  const launch = buildSectRtsContext(state, 1, 'jade_spring', 'conquest')!;
  expect(launch.builds.player.relicEffect).toMatchObject({
    relicId: 'relic_roaring_sword',
    signatureDoctrine: 'flank',
    signatureActive: true,
    awakened: true,
  });
  expect(launch.builds.player.relicEffect!.powerScale).toBeCloseTo(1.44);
  const battle = start(launch);
  expect(battle.sides.player.sectQi).toBe(15);
  expect(battle.sides.player.modifiers.production).toBeCloseTo(1.06);
  expect(battle.sides.player.modifiers.startingHqExtra).toBe(6); // rank>=4 (+2) + training 800 (+4)
  expect(battle.sides.player.modifiers.relicSwordPen).toBe(Math.round(3 * 1.44));
});

it('压力只加于较高敌宗且封顶三阶，叩山首通只发一次并记录真实越阶差', () => {
  expect(rtsDaoPressure(7, 1)).toEqual({ daoGap: -6, steps: 0, faith: 0, morale: 0, power: 1 });
  expect(rtsDaoPressure(3, 4)).toEqual({ daoGap: 1, steps: 1, faith: 12, morale: 35, power: 1.04 });
  expect(rtsDaoPressure(1, 7)).toEqual({ daoGap: 6, steps: 3, faith: 36, morale: 105, power: 1.12 });
  let state = founded();
  expect(canChallengeRival(state, 'chixiao_2')).toBe(false);
  for (const id of ['chixiao_1', 'chixiao_2', 'chixiao_3']) {
    const launch = buildSectRtsContext(state, 1, id, 'rival')!;
    const pressure = rtsDaoPressure(2, launch.builds.enemy.daoTier);
    expect(start(launch).sides.enemy).toMatchObject({ faith: 30 + pressure.faith, morale: pressure.morale, powerScale: pressure.power });
    const update = settleSectRts(state, launch, win)!;
    state = { ...state, ...update };
    expect(settleSectRts(state, launch, win)?.spiritStones).toBeUndefined();
    expect(state.sectRts.clearedRivalStages).toContain(id);
  }
  expect(state.sectRts).toMatchObject({ maxUpsetGap: 3, clearedRivalSects: ['chixiao'] });
  expect(state.sect.controlledVeins).toEqual([]);
  expect(state.ownedCurios).toContain('vein_globe');
  expect(unlockedRtsRivals(state).map(({ id }) => id)).toEqual(['chixiao']);
});

it('演武首通发奖并可复演，预设构筑与真人战绩独立', () => {
  const state = founded();
  const launch = buildSectRtsContext(state, 1, 'drill_flank', 'drill')!;
  expect(launch.builds.player).toMatchObject({ root: 'metal', daoTier: 1, relicEffect: null, supplyEffect: null });
  const updated = { ...state, ...settleSectRts(state, launch, win) };
  expect(updated.sectRts.clearedDrills).toEqual(['drill_flank']);
  expect(updated.sectRts.everVictories).toBe(0);
  expect(updated.daoEvidence).toEqual(state.daoEvidence);
  expect(updated.sect.faith - state.sect.faith).toBe(100);
  expect(settleSectRts(updated, launch, win)?.sect).toBeUndefined();
});
