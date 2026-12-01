import { afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { CODEX_SYNERGIES } from '../data/codex';
import { DESTINIES } from '../data/destinies';
import { MERIDIAN_NODES } from '../data/meridians';
import { FIRE_MODES } from '../data/pills';
import { REALMS } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { REFINING_TIER_MAP } from '../data/refining';
import { useGameStore } from '../store/useGameStore';
import { createCombatTestEnvironment, seedCombatRandom } from '../test/combatHarness';
import { CAVE_LOOP, simulateFirstLife } from '../test/lifeSimulation';
import type { ArchetypeTag, GameState } from '../types/game';
import { advanceClones, resolveJourney } from './cloneEngine';
import { evaluateGameCave } from './caveGrid';
import { CombatEngine } from './combat/CombatEngine';
import { towerDamage } from './combat/runRules';
import { softcap } from './mathCurves';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from './offlineEngine';
import { placePocketCore, sealPocketCosmos } from './pocketCosmosEngine';
import { calculatePrestigeDaoFruits, prestigeBreakdown, rollDestinyChoices } from './prestigeEngine';
import { refiningCosts, startRefining } from './refiningEngine';
import { createInitialState, decodeSave, resumeCultivation } from './saveEngine';
import { manifestationPower } from './sectEngine';
import { meetsBreakthroughRequirements, TRIBULATION_GUARD_WINDOW } from './tribulationEngine';

const ORDINARY_CAVE = [
  [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'],
  [2, 0, 'spirit_spring'], [2, 1, 'herb_plot'],
  [4, 0, 'spirit_spring'], [4, 1, 'herb_plot'],
] as const;

function loadout(state: GameState, techniques: string[], relics: string[], synergies: string[] = []): GameState {
  const discoveries = [
    ...techniques.map((id) => TECHNIQUE_MAP[id].codexId),
    ...relics.map((id) => RELIC_MAP[id].codexId),
    ...CODEX_SYNERGIES.filter((synergy) => synergies.includes(synergy.id)).flatMap((synergy) => synergy.requiredCodexIds),
  ];
  return {
    ...state, ownedRelics: relics, equippedRelics: relics, unlockedTechniques: techniques, equippedTechniques: techniques,
    relicSpiritExp: Object.fromEntries(relics.map((id) => [id, state.realmIndex >= 6 ? 900 : 225])),
    discoveredCodex: [...new Set([...state.discoveredCodex, ...discoveries])],
  };
}

function preparedRealm(realmIndex: number, wave: number) {
  const state: GameState = {
    ...createInitialState(1_790_000_000_000), realmIndex, unlockedSystems: REALMS[realmIndex].unlocksSystems,
    goldenCoreGrade: 4, spirit: realmIndex >= 6 ? 2100 : 400,
    bestTowerWave: wave - 1, imprintedSweepWave: wave - 1,
    unlockedMeridians: MERIDIAN_NODES.map((node) => node.id), meridianFlowFocus: 'sword',
    daoUpgrades: realmIndex >= 6 ? { dao_sword_mult: 2 } : {},
    tribulationFoundation: realmIndex >= 6 ? 15 : 6,
  };
  for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col].buildingId = id;
  return state;
}

function withSect(state: GameState, faith = 15_000): GameState {
  return {
    ...state,
    sect: {
      ...state.sect, name: '听松宗', faith, controlledVeins: ['jade_spring', 'ember_valley'], serial: 4,
      disciples: [1, 2, 3].map((id) => ({ id, name: `战堂弟子 ${id}`, job: 'guard', rank: 5, root: 'fire', trait: 'blade_bone', progressSec: 0 })),
    },
  };
}

interface BuildCase {
  name: string;
  wave: number;
  realm: number;
  equip: (state: GameState) => GameState;
}

const BUILDS: BuildCase[] = [
  { name: '废丹毒爆', wave: 30, realm: 4,
    equip: (state) => loadout({ ...state, pillToxicity: 650, heartDemon: 60 },
      ['tech_qingyun_sword', 'tech_poison_sutra', 'tech_toad_codex'],
      ['relic_venom_gourd', 'relic_spider_ring'], ['syn_toxic_mastery', 'syn_five_venoms']) },
  { name: '灵脉星轨', wave: 30, realm: 4,
    equip: (state) => loadout(state, ['tech_qingyun_sword', 'tech_five_elements_cannon', 'tech_earth_manual'],
      ['relic_star_cannon', 'relic_star_sail'], ['syn_five_elements']) },
  { name: '万剑雷链', wave: 35, realm: 5,
    equip: (state) => loadout({ ...state, activeDestinyId: 'destiny_sword_fetus' },
      ['tech_qingyun_sword', 'tech_sword_rain_intent', 'tech_jade_dragon'],
      ['relic_cloud_sword', 'relic_roaring_sword'], ['syn_sword_heart']) },
  { name: '焰雷神通', wave: 50, realm: 6,
    equip: (state) => loadout({ ...state, activeDestinyId: 'destiny_thunder_body',
      relicInscriptions: { relic_thunder_box: { id: 'storm_etch', tierId: 'violet' }, relic_roaring_sword: { id: 'piercing_etch', tierId: 'silver' } },
    }, ['tech_qingyun_sword', 'tech_thunder_gate', 'tech_jade_dragon'], ['relic_thunder_box', 'relic_roaring_sword'], ['syn_ember_thunder']) },
  { name: '宗门香火', wave: 50, realm: 6,
    equip: (state) => withSect({ ...state, activeDestinyId: 'destiny_sect_ancestor',
      daoUpgrades: { ...state.daoUpgrades, dao_sect_resonance: 2 } }) },
];

function ordinaryLoadout(state: GameState) {
  return loadout(state, ['tech_qingyun_sword', 'tech_wind_edge', 'tech_cloud_step'], ['relic_wooden_sword', 'relic_silk_sword']);
}

function runFight(state: GameState, seed: number, startWave: number, reachWave: number, seconds: number, auto: boolean) {
  const combatCues = new Set<string>();
  const { canvas, frame } = createCombatTestEnvironment(state.equippedLaws.length
    ? (text) => { if (/^[\p{Script=Han}]+$/u.test(text)) combatCues.add(text); } : undefined);
  seedCombatRandom(seed);
  const stats = computeDerivedStats(state);
  const tags: ArchetypeTag[] = [
    ...state.equippedTechniques.map((id) => TECHNIQUE_MAP[id].archetype),
    ...state.equippedRelics.map((id) => RELIC_MAP[id].archetype),
  ];
  let currentFrame = 0;
  let bossDamage = 0;
  let bossPeak = 0;
  let expired = 0;
  const bossHits: { frame: number; damage: number }[] = [];
  let cleared = startWave - 1;
  let ended = false;
  let maxIntent = 0;
  let previousCharge = 50;
  let casts = 0;
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => state.pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({ archetypes: tags, realmIndex: state.realmIndex, spirit: state.spirit, spiritStones: state.spiritStones }),
    spendEncounterStones: () => false,
    onEnemyDamage(damage, isBoss) {
      if (!isBoss) return;
      while (expired < bossHits.length && bossHits[expired].frame <= currentFrame - 30) bossDamage -= bossHits[expired++].damage;
      bossHits.push({ frame: currentFrame, damage });
      bossDamage += damage;
      bossPeak = Math.max(bossPeak, bossDamage);
    },
    onWaveClear: (wave) => { cleared = wave; },
    onRunEnd: () => { ended = true; },
    onHudUpdate(snapshot) {
      maxIntent = Math.max(maxIntent, snapshot.swordIntentStacks);
      if (snapshot.running && snapshot.ultimateCharge < previousCharge) casts++;
      previousCharge = snapshot.ultimateCharge;
    },
  });
  engine.setControlMode(auto ? 'auto_pilot' : 'manual_kite');
  engine.startRun(startWave);
  for (; currentFrame < seconds * 30 && cleared < reachWave && !ended; currentFrame++) {
    if (!auto) {
      const angle = currentFrame / 120 * Math.PI * 2;
      engine.setCursorTarget({ x: 400 + 190 * Math.cos(angle), y: 240 + 145 * Math.sin(angle) });
      engine.castUltimate();
    }
    frame();
  }
  const result = { peak: Math.round(bossPeak), cleared, ended, maxIntent, casts, combatCues };
  engine.destroy();
  return result;
}

afterEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  inkSynth.enabled = true;
});

describe('V2.5 数值体检', () => {
  it('三组水生木从新档走到结丹，全程使用正常战斗、建造与渡劫入口', () => {
    const ordinary = simulateFirstLife(17, ORDINARY_CAVE, 4);
    console.info('普通相生 · 各境界抵达秒数', ordinary.milestones.join(' / '));
    expect(ordinary.cave.hasFiveElementCycle).toBe(false);
    expect(ordinary.cave.totalQiPerSec).toBeGreaterThanOrEqual(60);
    expect(ordinary.cave.relations.map((relation) => relation.kind)).toEqual(['generate', 'generate', 'generate']);
    expect(ordinary.reached).toBe(4);
    expect(ordinary.milestones[4] - ordinary.milestones[3]).toBeGreaterThan(5 * 60);
    expect(ordinary.milestones[4] - ordinary.milestones[3]).toBeLessThan(25 * 60);
    expect(ordinary.tower).toBeGreaterThanOrEqual(10);
  });

  it.each(BUILDS)('$name 第 $wave 层兑现阶段爆发，固定配装托管无法直通 60 层', ({ name, wave, realm, equip }) => {
    const original = preparedRealm(realm, wave);
    if (name === '灵脉星轨') {
      for (const row of original.caveGrid) for (const cell of row) cell.buildingId ??= 'spirit_spring';
    }
    const baseline = ordinaryLoadout(original);
    const specialized = equip(baseline);
    const seeds = [3109, 9713, 20704];
    const samples = seeds.map((seed) => {
      const base = runFight(baseline, seed, wave, wave, 60, false);
      const build = runFight(specialized, seed, wave, wave, 60, false);
      return { base: base.peak, build: build.peak, ratio: build.peak / base.peak, casts: build.casts, maxIntent: build.maxIntent };
    }).sort((a, b) => a.ratio - b.ratio);
    const median = samples[1];
    const wall = Math.max(...seeds.map((seed) => runFight(specialized, seed, 46, 60, 720, true).cleared));
    console.info(`${name} · 第 ${wave} 层首领一秒峰值及托管最高层`, median, wall, '全部种子', samples.map(({ ratio }) => ratio.toFixed(2)));
    expect(median.base).toBeGreaterThan(0);
    expect(median.ratio).toBeGreaterThanOrEqual(2.5);
    expect(wall).toBeLessThan(60);
    if (name === '万剑雷链') expect(median.maxIntent).toBeGreaterThan(0);
    if (name === '焰雷神通') expect(median.casts).toBeGreaterThan(0);
  });

  it('玄铁护甲、琉璃净毒与明王单发门槛确实改变命中结果', () => {
    expect(towerDamage(26, 1000, 5000, 'sword')).toBeCloseTo(550);
    expect(towerDamage(26, 1000, 5000, 'true')).toBe(1000);
    expect(towerDamage(31, 1000, 5000, 'poison')).toBeCloseTo(400);
    expect(towerDamage(31, 1000, 5000, 'true')).toBe(1000);
    expect(towerDamage(46, 290, 5000, 'true')).toBeCloseTo(130.5);
    expect(towerDamage(46, 310, 5000, 'true')).toBe(310);
  });

  it('阈值两侧同斜率，丹毒、香火与高层拓印继续正增长', () => {
    const threshold = 600;
    const eps = .01;
    const curve = (x: number) => softcap(x, threshold, .55);
    expect((curve(threshold) - curve(threshold - eps)) / eps).toBeCloseTo(1, 4);
    expect((curve(threshold + eps) - curve(threshold)) / eps).toBeCloseTo(1, 4);
    expect(curve(1300) - curve(1200)).toBeLessThan(curve(1000) - curve(900));
    expect(Number.isFinite(curve(Number.MAX_SAFE_INTEGER))).toBe(true);
    const assertIncreasing = (values: number[]) => {
      values.forEach((value, index) => {
        expect(Number.isFinite(value)).toBe(true);
        if (index) expect(value).toBeGreaterThan(values[index - 1]);
      });
    };
    const poison = loadout(preparedRealm(6, 46), ['tech_poison_sutra'], ['relic_venom_gourd']);
    assertIncreasing([600, 900, 1200, 2400].map((pillToxicity) => computeDerivedStats({ ...poison, pillToxicity }).poisonDamageMultiplier));
    assertIncreasing([240, 360, 720, 1800].map((heartDemon) => computeDerivedStats({ ...poison, pillToxicity: 1200, heartDemon }).poisonDamageMultiplier));
    const sect = withSect(preparedRealm(7, 50), 0);
    const formation = [5000, 15_000, 30_000, 36_000].map((faith) => computeDerivedStats({ ...sect, sect: { ...sect.sect, faith } }).sectFormationDps);
    expect(formation[0]).toBeGreaterThan(1750);
    assertIncreasing(formation);
    sect.clones.slots[0].job = 'tower';
    const waves = [45, 50, 70, 90].map((imprintedSweepWave) => ({ ...sect, imprintedSweepWave }));
    assertIncreasing(waves.map((state) => calculateOfflineProgress(state, 28_800).summary.spiritStonesGained));
    assertIncreasing(waves.map((state) => advanceClones(state, 28_800, 4).report.fragments));
    assertIncreasing([3.5, 4, 5, 7].map((drop) => advanceClones(waves[2], 28_800, drop).report.stones));
  });

  it('八小时让灵田、器灵、分身、宗门与凝露都有实际产出，闭关仍受破境门槛限制', () => {
    const cultivator = withSect(preparedRealm(6, 43), 500);
    cultivator.qi = REALMS[6].qiCap - 15;
    cultivator.timeDew = 0;
    cultivator.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', plantedAt: cultivator.lastSavedAt, progressSec: 900 };
    cultivator.clones.slots[0].job = 'travel';
    cultivator.clones.slots[1].job = 'tower';
    const night = calculateOfflineProgress(cultivator, 8 * 3600, () => 0);
    expect(night.summary.mutatedHerbs.star_purple_lingzhi).toBeGreaterThanOrEqual(1);
    expect(night.summary.relicGrowth[0].exp).toBeGreaterThan(1000);
    expect(night.summary.relicDrops.length).toBeGreaterThan(0);
    expect(night.summary.clones).toMatchObject({ towerRuns: 192, trips: 40 });
    expect(night.summary.clones.fragments).toBeGreaterThan(10);
    expect(night.summary.sect.veinFaith).toBeGreaterThan(1000);
    expect(night.summary.sect.stones).toBeGreaterThan(10000);
    expect(night.summary.timeDewGained).toBeGreaterThan(0);
    expect({ ...cultivator, ...night.nextState }.realmIndex).toBe(6);

    const gold = preparedRealm(4, 17);
    gold.qi = REALMS[4].breakthroughReq.qi - 1;
    const waking = { ...gold, ...calculateOfflineProgress(gold, 8 * 3600).nextState };
    expect(waking.realmIndex).toBe(4);
    expect(waking.qi).toBe(REALMS[4].qiCap);
    expect(waking.bestTowerWave).toBe(16);
    expect(meetsBreakthroughRequirements(waking)).toBe(false);
    expect(offlineEfficiencyCap({ ...gold, daoUpgrades: { dao_offline_extend: 1 } })).toBe(16 * 3600);
    expect(offlineEfficiencyCap({ ...gold, daoUpgrades: { dao_offline_extend: 3 }, activeDestinyId: 'destiny_year_walker' })).toBe(24 * 3600);
  });

  it('前世道忆与阵图铭心经正常购买和兵解入口生效，复原只支付实际落位的建筑', () => {
    const { storage } = createCombatTestEnvironment();
    seedCombatRandom(17);
    const store = useGameStore.getState;
    const life = preparedRealm(5, 25);
    life.daoFruits = 120;
    life.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', progressSec: 777, plantedAt: life.lastSavedAt };
    useGameStore.setState(life);
    store().buyDaoUpgrade('dao_cave_blueprint');
    store().buyDaoUpgrade('dao_auto_meridian');
    expect(store().daoFruits).toBe(36);
    store().saveCaveBlueprint();
    const blueprint = store().caveBlueprint;
    expect(blueprint?.[0].slice(0, 4)).toEqual(['spirit_spring', 'herb_plot', 'pill_furnace_node', 'meditation_mat']);
    const encoded = store().exportSaveBase64();
    expect(decodeSave(encoded)).toMatchObject({ caveBlueprint: blueprint, daoUpgrades: { dao_cave_blueprint: 1, dao_auto_meridian: 1 } });
    expect(storage.size).toBe(1);

    store().performReincarnation();
    expect(store().realmIndex).toBe(0);
    store().chooseDestiny(store().pendingDestinyChoices[0]);
    expect(store().caveBlueprint).toEqual(blueprint);
    expect(store().caveGrid.flat().every((cell) => cell.buildingId === null)).toBe(true);
    store().rebuildCaveBlueprint();
    expect(store().spiritStones).toBe(75);
    for (let step = 0; step < 1500; step++) store().tick(.1);
    expect(store().unlockedMeridians).toEqual(['dantian', 'qi_1', 'spirit_1', 'sword_1', 'qi_2', 'spirit_2', 'sword_2']);
    store().attemptBreakthrough();
    expect(store().realmIndex).toBe(1);

    const clock = store().lastSavedAt;
    const revived = resumeCultivation(store(), clock + 900_000);
    expect(revived.pendingOfflineSummary?.openedMeridians).toEqual(['百会·小周天']);
    expect(revived.qi).toBeGreaterThanOrEqual(1100);
    useGameStore.setState({ qi: revived.qi, spirit: revived.spirit, unlockedMeridians: revived.unlockedMeridians });
    store().recordCombatProgress(2, { spiritStones: 220, herbs: {}, newCodexIds: [] });
    store().attemptBreakthrough();
    for (let step = 0; step < 200 && store().tribulation; step++) {
      const trial = store().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        store().guardTribulation(trial.relicCharges ? 'relic' : 'spirit');
      }
      store().tick(.1);
    }
    expect(store().realmIndex).toBe(2);
    store().selectBuilding('meditation_mat');
    store().clickCaveCell(0, 0);
    useGameStore.setState({ spiritStones: 55 });
    store().rebuildCaveBlueprint();
    expect(store().caveGrid[0][0].buildingId).toBe('meditation_mat');
    expect(store().caveGrid[0][1].farm).toMatchObject({ herbId: 'green_spirit_grass', progressSec: 0 });
    expect(store().caveGrid[0][2].buildingId).toBeNull();
    expect(store().spiritStones).toBe(0);
    useGameStore.setState({ spiritStones: 1000 });
    store().rebuildCaveBlueprint();
    const after = store().spiritStones;
    expect(after).toBeLessThan(1000);
    expect(store().caveGrid[0][2].buildingId).toBe('pill_furnace_node');
    store().rebuildCaveBlueprint();
    expect(store().spiritStones).toBe(after);
  });

  it('四种新命格分别落在淬宝、试药、游历与过夜的真实生产路径', () => {
    expect(new Set(rollDestinyChoices(8, () => 0)).size).toBe(8);
    expect(DESTINIES).toHaveLength(8);
    const trialState = preparedRealm(6, 45);
    const thunder = { ...trialState, activeDestinyId: 'destiny_thunder_body', spiritStones: 6800 };
    const tier = REFINING_TIER_MAP.silver;
    expect(refiningCosts(thunder, tier)).toEqual({ stones: 4760, karma: 53, minSpirit: 434, guardCost: 20 });
    expect(startRefining(thunder, thunder.ownedRelics[0], tier.id, 'stones', () => 0)?.spiritStones).toBe(2040);
    const thunderStats = computeDerivedStats(thunder);
    expect(thunderStats.thunderDamageMultiplier).toBeCloseTo(computeDerivedStats(trialState).thunderDamageMultiplier * 1.65);
    expect(thunderStats.ultimateDamageMultiplier).toBeCloseTo(1.65);

    const master = preparedRealm(5, 28);
    master.activeDestinyId = 'destiny_pill_master';
    master.herbs = { scorpion_grass: 1, corrosive_vine: 1 };
    master.alchemy.fireMode = 'fierce';
    master.clones.slots[0].job = 'furnace';
    useGameStore.setState(master);
    const store = useGameStore.getState;
    store().experimentPill('scorpion_grass', 'corrosive_vine');
    expect(store().alchemy.batch?.durationSec).toBeCloseTo(FIRE_MODES.fierce.seconds / 1.5);
    const refined = calculateOfflineProgress(store(), 20, () => .99);
    expect(refined.summary.clones.suppressions).toBe(1);
    expect(refined.summary.pillsCrafted.hidden_venom_pill).toBe(3);

    const sect = withSect(preparedRealm(6, 45));
    sect.clones.slots[0].job = 'travel';
    sect.clones.slots[1].job = 'tower';
    const ancestor = { ...sect, activeDestinyId: 'destiny_sect_ancestor' };
    expect(advanceClones(sect, 2160, 1).report.trips).toBe(3);
    expect(advanceClones(ancestor, 2160, 1).report.trips).toBe(4);
    expect(manifestationPower(ancestor, computeDerivedStats(sect))).toBeGreaterThan(manifestationPower(sect, computeDerivedStats(sect)));
    const resonance = { ...ancestor, daoUpgrades: { ...ancestor.daoUpgrades, dao_sect_resonance: 1 } };
    expect(advanceClones(resonance, 2160, 1).report.towerRuns).toBeGreaterThan(advanceClones(ancestor, 2160, 1).report.towerRuns);
    expect(computeDerivedStats(resonance).sectFormationDps).toBeGreaterThan(computeDerivedStats(ancestor).sectFormationDps);

    const year = preparedRealm(4, 10);
    year.qi = REALMS[4].qiCap;
    year.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', plantedAt: year.lastSavedAt, progressSec: 0 };
    const traveler = { ...year, activeDestinyId: 'destiny_year_walker' };
    expect(offlineEfficiencyCap(traveler)).toBe(18 * 3600);
    const ordinary = calculateOfflineProgress(year, 8 * 3600, () => .30);
    const special = calculateOfflineProgress(traveler, 8 * 3600, () => .30);
    expect(Object.keys(ordinary.summary.mutatedHerbs)).toHaveLength(0);
    expect(special.summary.mutatedHerbs.star_purple_lingzhi).toBeGreaterThan(0);
    expect(special.summary.timeDewGained).toBeCloseTo(ordinary.summary.timeDewGained * 1.6);
  });

  it('高丹毒和业障可由正常行动获得并保存，灵脉与淬印增加兵解收益', () => {
    const state = withSect(preparedRealm(6, 45));
    state.pills.refined_waste_pill = 18;
    state.heartDemon = 235;
    state.clones.notices = [{ serial: 1, eventId: 'robber_pass' }];
    state.clones.trips = 1;
    state.relicInscriptions.relic_wooden_sword = { id: 'piercing_etch', tierId: 'silver' };
    useGameStore.setState(state);
    const store = useGameStore.getState;
    store().consumePill('refined_waste_pill', 18);
    expect(store().pillToxicity).toBeGreaterThan(1200);
    expect(decodeSave(store().exportSaveBase64())?.pillToxicity).toBe(store().pillToxicity);
    expect(resolveJourney(state, 1, { choice: 'dominate' })?.nextState.heartDemon).toBeGreaterThan(240);
    const report = prestigeBreakdown(state);
    expect(report).toMatchObject({ veinScore: 84, inscriptionScore: 24 });
    const immature = { ...state, realmIndex: 5, sect: { ...state.sect, controlledVeins: [] }, relicInscriptions: {} };
    expect(calculatePrestigeDaoFruits(state)).toBeGreaterThan(calculatePrestigeDaoFruits(immature) + 140);
  });

  it('洞天核反复套娃百代仍收敛，早期升代带来真实产出跃升', () => {
    let state = preparedRealm(8, 55);
    const firstCave = evaluateGameCave(state);
    const rates: number[] = [];
    for (let generation = 1; generation <= 100; generation++) {
      const sealed = sealPocketCosmos(state)!;
      expect(sealed.core.generation).toBe(generation);
      for (const rate of [sealed.core.qiPerSec, sealed.core.spiritPerSec, sealed.core.relicExpPerSec]) {
        expect(Number.isFinite(rate)).toBe(true);
      }
      rates.push(sealed.core.qiPerSec);
      state = { ...state, ...sealed };
      state.caveGrid = placePocketCore(state, sealed.core.id, 1, 1)!;
      for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col].buildingId = id;
    }
    expect(rates[1]).toBeGreaterThan(rates[0] * 1.7);
    expect(rates.at(-1)!).toBeLessThan(1_000_000);
    expect(rates.at(-1)!).toBeCloseTo(rates[85], 4);
    expect(evaluateGameCave(state).totalQiPerSec).toBeGreaterThan(firstCave.totalQiPerSec);
  });

  it('重瞳、香火双法则在 Canvas 实战发红暴与共振，破壁提高实伤', () => {
    const state = withSect(ordinaryLoadout(preparedRealm(9, 50)));
    const axes = ['double_pupil', 'incense_mandate', 'wall_word'];
    const woven = { ...state, learnedLaws: axes, equippedLaws: axes.slice(0, 2) };
    const first = runFight(woven, 456, 50, 51, 60, false);
    expect(first.combatCues).toContain('天道红暴');
    expect(first.combatCues).toContain('香火天威');
    const ordinary = runFight(state, 729, 50, 51, 60, false);
    const breach = runFight({ ...woven, equippedLaws: ['wall_word'] }, 729, 50, 51, 60, false);
    expect(breach.combatCues).toContain('破壁真言');
    expect(breach.peak).toBeGreaterThan(ordinary.peak);
  });
});
