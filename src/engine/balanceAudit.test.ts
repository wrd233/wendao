import { WORLD_BOSS_SPECS, REINCARNATION_ARTIFACTS, type WorldBossSpec } from '../data/playerLoopContract'
import { createWorldBossArena, finalizeWorldBossOutcome, stepWorldBossArena, type WorldBossArena } from './towerInk/worldBossArena'
import { distance, nearest, point } from './towerInk/geometry'
import type { ArenaInput } from './towerInk/types'
import { DAO_MIN_REALMS, DAO_IDS } from '../data/daoLadder'
import { domainBudgetFor } from '../data/grandTowerContract'
import { daoMasteryScale } from '../data/daoAttachment'
import type { SingularityId } from '../types/game'
import { originalMaturity, originalStarMultiplier, wornOriginals23 } from './natalCraft/growth/battle'
import { enhanceCapFor } from './natalCraft/growth/training'
import { startingEquipment } from './gearSetEngine'
import { createStarGuardiansState, grantGuardianCopy } from './starGuardians/engine'
import { makeHordeSetup, makeWorldBossSetup, type InkSetup, type TowerPlan } from './towerFusion'
import { createArena, stepArena } from './towerInk'
import { guardianDamageMitigation } from './towerInk/guardians'
import { daoAspectIncomingMult } from './towerInk/daoAspect'
import { applyGrowth } from './natalCraft/growth';
import { readLifetime } from './natalCraft/lifetime/core';
import { enhanceCumulativeCost, enhanceMultiplierFor } from './natalCraft/growth/training';
import { previewHerbImmediateUse } from './herbImmediateUse';
import { readResourceEfficiency } from './resourceDisclosure';
import { bossInsightBonuses, buyBossInsight, buySinkLevels, combinePills, refinePills, tributePills } from './sinkEngine';
import { advanceDaoTier, recordDaoActivity } from './daoLadderEngine';
import { battlePower } from './arenaEngine';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import { ABYSS_START } from '../data/abyss';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES, getActiveSynergies } from '../data/codex';
import { DESTINIES } from '../data/destinies';
import { ALL_MERIDIANS, MERIDIAN_NODES } from '../data/meridians';
import { HIDDEN_PILLS, FIRE_MODES } from '../data/pills';
import { CONCORD_REALM_INDEX, IMMORTAL_REALM_INDEX, REALMS, VOID_REALM_INDEX } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { REFINING_TIER_MAP } from '../data/refining';
import { getTowerSegment } from '../data/roguelike';
import { useGameStore } from '../store/useGameStore';
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from '../test/combatHarness';
import { CAVE_LOOP } from '../test/lifeSimulation';
import type { ArchetypeTag, GameState } from '../types/game';
import type { CombatHudSnapshot } from '../types/combat';
import { immortalProtection } from './ascensionEngine';
import { advanceClones, resolveJourney } from './cloneEngine';
import { evaluateGameCave } from './caveGrid';
import { karmaBattleProfile } from './karmaEngine';
import { CombatEngine } from './combat/CombatEngine';
import { subStageCost } from '../data/heartDemon';
import { ARENA_HZ, runInkDuel } from './towerInk';
import { checkpointUnlocked, towerCheckpoints, towerDamage } from './combat/runRules';
import { softcap } from './mathCurves';
import { computeDerivedStats } from './modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap } from './offlineEngine';
import { placePocketCore, sealPocketCosmos } from './pocketCosmosEngine';
import { calculatePrestigeDaoFruits, prestigeBreakdown, rollDestinyChoices } from './prestigeEngine';
import { refiningCosts, startRefining } from './refiningEngine';
import { createInitialState, decodeSave, resumeCultivation, SAVE_KEY, parseSave } from './saveEngine';
import { manifestationPower } from './sectEngine';
import { meetsBreakthroughRequirements, TRIBULATION_GUARD_WINDOW } from './tribulationEngine';

const ORDINARY_CAVE = [
  [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'],
  [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'],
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
    ...createInitialState(1_790_000_000_000), realmIndex, realmSubStage: 2 as const, unlockedSystems: REALMS[realmIndex].unlocksSystems,
    goldenCoreGrade: 4, spirit: realmIndex >= 6 ? 2100 : 400,
    bestTowerWave: wave - 1, imprintedSweepWave: wave - 1,
    unlockedMeridians: MERIDIAN_NODES.map((node) => node.id), meridianFlowFocus: 'sword',
    daoUpgrades: realmIndex >= 6 ? { dao_sword_mult: 2 } : {},
    reincarnationCount: realmIndex >= VOID_REALM_INDEX ? 3 : realmIndex >= 6 ? 2 : 0,
    clearedKarmaRealms: realmIndex >= 6 ? ['sword_abyss', 'five_ruins'] : [],
    tribulationFoundation: realmIndex >= 6 ? 15 : 6,
  };
  for (const [row, col, id] of CAVE_LOOP) state.caveGrid[row][col].buildingId = id;
  return state;
}

function withSect(state: GameState, faith = 15_000): GameState {
  return {
    ...state,
    sectRts: { ...state.sectRts, firstClearedVeins: ['jade_spring', 'ember_valley'] },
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
    equip: (state) => loadout({ ...state, relicStars: { relic_star_cannon: 3 } }, ['tech_qingyun_sword', 'tech_five_elements_cannon', 'tech_earth_manual'],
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
  let bossStartedFrame = -1;
  let bossDefeatFrame = -1;
  let sawEnrage = false;
  let bossDamage = 0;
  let bossPeak = 0;
  let expired = 0;
  const bossHits: { frame: number; damage: number }[] = [];
  let herbs = 0;
  let cleared = startWave - 1;
  let ended = false;
  let maxIntent = 0;
  let previousCharge = 50;
  let casts = 0;
  let lastHud: CombatHudSnapshot | undefined;
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => state.pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({ archetypes: tags, unlockedSystems: state.unlockedSystems, realmIndex: state.realmIndex, spirit: state.spirit, spiritStones: state.spiritStones,
      ascended: state.ascensionCount > 0, immortalHpMultiplier: immortalProtection(state), karma: karmaBattleProfile(state) }),
    spendEncounterStones: () => false,
    onEnemyDamage(damage, isBoss) {
      if (!isBoss) return;
      while (expired < bossHits.length && bossHits[expired].frame <= currentFrame - 30) bossDamage -= bossHits[expired++].damage;
      bossHits.push({ frame: currentFrame, damage });
      bossDamage += damage;
      bossPeak = Math.max(bossPeak, bossDamage);
    },
    onWaveClear: (wave, loot) => {
      cleared = wave;
      herbs += Object.values(loot.herbs).reduce((sum, amount) => sum + amount, 0);
    },
    onRunEnd: () => { ended = true; },
    onHudUpdate(snapshot) {
      lastHud = snapshot;
      if (snapshot.boss && bossStartedFrame === -1) bossStartedFrame = currentFrame;
      if (snapshot.boss?.enraged) sawEnrage = true;
      if (!snapshot.boss && sawEnrage && snapshot.running && bossDefeatFrame === -1) bossDefeatFrame = currentFrame;
      maxIntent = Math.max(maxIntent, snapshot.swordIntentStacks);
      if (snapshot.running && snapshot.ultimateCharge < previousCharge) casts++;
      previousCharge = snapshot.ultimateCharge;
    },
  });
  engine.setControlMode(auto ? 'auto_pilot' : 'manual_kite');
  engine.startRun(startWave);
  if (!auto) chooseOpeningBoons(engine, () => lastHud);
  for (; currentFrame < seconds * 30 && cleared < reachWave && !ended; currentFrame++) {
    if (!auto) {
      const angle = currentFrame / 120 * Math.PI * 2;
      engine.setCursorTarget({ x: 400 + 190 * Math.cos(angle), y: 240 + 145 * Math.sin(angle) });
      engine.castUltimate();
    }
    frame();
  }
  const bossSeconds = bossDefeatFrame === -1 ? Infinity : (bossDefeatFrame - bossStartedFrame) / 30;
  const result = { peak: Math.round(bossPeak), herbs, cleared, ended, maxIntent, casts, combatCues, bossSeconds, sawEnrage,
    clearSeconds: cleared >= reachWave ? currentFrame / 30 : Infinity };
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
  it('三组水生木满足结丹阵需，五行环的实际聚灵超过两倍', () => {
    const state = { ...preparedRealm(3, 25), caveLeylines: [], meridianFlowFocus: 'qi' as const };
    const ordinary = { ...state, caveGrid: createInitialState().caveGrid };
    for (const [row, col, id] of ORDINARY_CAVE) ordinary.caveGrid[row][col].buildingId = id;
    const plain = computeDerivedStats(ordinary);
    const ring = computeDerivedStats(state);
    expect(plain.caveQiPerSec).toBeGreaterThanOrEqual(45);
    expect(evaluateGameCave(ordinary).hasFiveElementCycle).toBe(false);
    expect(evaluateGameCave(state).hasFiveElementCycle).toBe(true);
    expect(ring.qiPerSec / plain.qiPerSec).toBeGreaterThan(2.1);
    expect(ring.qiPerSec / plain.qiPerSec).toBeLessThan(2.5);
    const night = calculateOfflineProgress(ordinary, 8 * 3600);
    expect(night.summary.qiGained / REALMS[3].breakthroughReq.qi).toBeGreaterThan(.7);
    expect(night.summary.qiGained / REALMS[3].breakthroughReq.qi).toBeLessThan(1.2);
  });

  it.each(BUILDS)('$name 从段首托管，稳健攻破第 $wave 层妖王', ({ name, wave, realm, equip }) => {
    const original = preparedRealm(realm, wave);
    if (name === '废丹毒爆') {
      // Keep the reference poison loadout's cave free of leyline bonuses.
      original.caveLeylines = [
        { row: 4, col: 0, kind: 'qi' }, { row: 4, col: 2, kind: 'qi' }, { row: 4, col: 4, kind: 'qi' },
      ];
    }
    if (name === '灵脉星轨') {
      for (const row of original.caveGrid) for (const cell of row) cell.buildingId ??= 'spirit_spring';
    }
    const baseline = ordinaryLoadout(original);
    const loadout = equip(baseline);
    const primaryByBuild: Partial<Record<string, string>> = {
      废丹毒爆: 'tech_poison_sutra', 灵脉星轨: 'tech_five_elements_cannon', 焰雷神通: 'tech_thunder_gate',
    };
    const coreTechnique = primaryByBuild[name];
    const specialized = coreTechnique ? { ...loadout, mainTechniqueId: coreTechnique } : loadout;
    const seeds = [3109, 9713, 20704];
    const samples = seeds.map((seed) => ({
      base: runFight(baseline, seed, wave - 4, wave, 240, true),
      build: runFight(specialized, seed, wave - 4, wave, 240, true),
    }));
    const beyond = seeds.map((seed) => runFight(specialized, seed, 81, 100, 240, true));
    const bestBeyond = Math.max(...beyond.map((run) => run.cleared));
    console.info(`${name} · 第 ${wave} 层托管`, samples.map(({ base, build }) => [
      base.clearSeconds, build.clearSeconds, base.bossSeconds, build.bossSeconds, build.peak, build.cleared, build.ended,
    ]), '向上挑战', bestBeyond);
    expect(samples.every(({ build }) => build.cleared >= wave && build.sawEnrage)).toBe(true);
    // Smart auto picks different boons for each loadout. Compare their boss times in aggregate.
    const totalBossTime = (key: 'base' | 'build') => samples.reduce((time, sample) => time + sample[key].bossSeconds, 0);
    expect(totalBossTime('build')).toBeLessThan(totalBossTime('base') * 1.4);
    if (name === '焰雷神通') {
      // The dedicated thunder form can clear this tier. It still needs a sustained run.
      expect(Math.min(...beyond.map((run) => run.clearSeconds))).toBeGreaterThan(120);
    } else expect(bestBeyond).toBeLessThan(100);
    if (name === '万剑雷链') expect(samples.every(({ build }) => build.maxIntent > 0)).toBe(true);
    if (name === '焰雷神通') expect(samples.every(({ build }) => build.casts > 0)).toBe(true);
  }, 30_000);

  it('玄铁护甲、琉璃净毒与明王单发门槛确实改变命中结果', () => {
    expect(towerDamage(36, 1000, 5000, 'sword')).toBeCloseTo(620);
    expect(towerDamage(36, 1000, 5000, 'true')).toBe(1000);
    expect(towerDamage(56, 1000, 5000, 'poison')).toBeCloseTo(450);
    expect(towerDamage(56, 1000, 5000, 'true')).toBe(1000);
    expect(towerDamage(76, 270, 5000, 'true')).toBeCloseTo(135);
    expect(towerDamage(76, 275, 5000, 'true')).toBe(275);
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
    assertIncreasing(waves.map((state) => calculateOfflineProgress({ ...state, bestTowerWave: state.imprintedSweepWave }, 28_800).summary.spiritStonesGained));
    assertIncreasing(waves.map((state) => advanceClones(state, 28_800, 4).report.fragments));
    assertIncreasing([3.5, 4, 5, 7].map((drop) => advanceClones(waves[2], 28_800, drop).report.stones));
  });

  it('八小时让灵田、器灵、分身、宗门与凝露都有实际产出，闭关推塔后仍需亲自破境', () => {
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
    expect(night.summary.spiritStonesBreakdown.clones + night.summary.spiritStonesBreakdown.sect).toBeGreaterThan(0);
    expect(night.summary.timeDewGained).toBeGreaterThan(0);
    expect({ ...cultivator, ...night.nextState }.realmIndex).toBe(6);

    const gold = preparedRealm(4, 17);
    gold.qi = REALMS[4].breakthroughReq.qi - 1;
    const waking = { ...gold, ...calculateOfflineProgress(gold, 8 * 3600).nextState };
    expect(waking.realmIndex).toBe(4);
    expect(waking.qi).toBeGreaterThan(gold.qi);
    expect(waking.bestTowerWave).toBeGreaterThanOrEqual(REALMS[4].breakthroughReq.minTowerWave!);
    expect(waking.towerManualFirstClears).toEqual(gold.towerManualFirstClears);
    expect(meetsBreakthroughRequirements(waking)).toBe(true);
    expect(offlineEfficiencyCap({ ...gold, daoUpgrades: { dao_offline_extend: 1 } })).toBe(28 * 3600);
    expect(offlineEfficiencyCap({ ...gold, daoUpgrades: { dao_offline_extend: 3 }, activeDestinyId: 'destiny_year_walker' })).toBe(42 * 3600);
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
    expect([...storage.keys()]).toEqual([SAVE_KEY, SAVE_KEY + ':previous']);
    expect(parseSave(storage.get(SAVE_KEY)!)?.caveBlueprint).toEqual(blueprint);
    expect(parseSave(storage.get(SAVE_KEY + ':previous')!)).toBeTruthy();

    store().performReincarnation();
    expect(store().realmIndex).toBe(0);
    store().chooseDestiny(store().pendingDestinyChoices[0]);
    expect(store().caveBlueprint).toEqual(blueprint);
    expect(store().caveGrid.flat().every((cell) => cell.buildingId === null)).toBe(true);
    store().rebuildCaveBlueprint();
    expect(store().spiritStones).toBe(75);
    for (let step = 0; step < 1500 && (store().unlockedMeridians.length < 7 || store().qi < REALMS[0].breakthroughReq.qi); step++) store().tick(.1);
    expect(store().unlockedMeridians).toEqual(['dantian', 'qi_1', 'spirit_1', 'sword_1', 'qi_2', 'spirit_2', 'sword_2']);
    const play = (floor: number) => {
      const setup = store().beginInk({ form:'sword', stance:'A', auto:true }, floor);
      if (!setup || !store().launchInk(setup)) throw new Error('battle not admitted at '+floor);
      const result = runInkDuel(setup);
      expect(result.won).toBe(true); expect(store().settleInk(setup, result)).toBe(true);
    };
    play(1);
    store().attemptBreakthrough();
    expect(store().realmIndex).toBe(1);

    const clock = store().lastSavedAt;
    const revived = resumeCultivation(store(), clock + 2400_000);
    expect(revived.pendingOfflineSummary?.openedMeridians).toEqual(['百会·小周天']);
    expect(revived.qi).toBeGreaterThanOrEqual(REALMS[1].breakthroughReq.qi);
    useGameStore.setState({ ...revived, spiritStones: revived.spiritStones + 80 });
    for (let floor = store().bestTowerWave+1; floor <= 5; floor++) play(floor);
    if (!store().towerManualFirstClears.includes(5)) {
      const setup = store().beginInk({form:'sword',stance:'A',auto:false},5)!;
      expect(store().launchInk(setup)).toBe(true);
      const result = runInkDuel(setup); expect(result.won && store().settleInk(setup,result)).toBe(true);
    }
    for (let pass = 0; pass < 3; pass++) store().attemptBreakthrough();
    for (let step = 0; step < 200 && store().tribulation; step++) {
      const trial = store().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        store().guardTribulation(trial.relicCharges ? 'relic' : 'spirit');
      }
      store().tick(.1);
    }
    expect(store().realmIndex).toBe(2);
    expect(store().herbs.green_spirit_grass).toBe(4);
    expect(store().discoveredCodex.filter(id => id === 'codex_herb_green')).toHaveLength(1);
    useGameStore.setState({ spiritStones: 245 });
    store().selectBuilding('meditation_mat');
    store().clickCaveCell(0, 0);
    useGameStore.setState({ spiritStones: 190 });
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
    const bane = thunderStats.attributes.karmaBane.effects;
    expect(thunderStats.thunderDamageMultiplier / bane.thunderMultiplier).toBeGreaterThan(1.25);
    expect(thunderStats.ultimateDamageMultiplier / bane.ultimateMultiplier).toBeGreaterThan(1.25);

    const master = preparedRealm(5, 28);
    master.activeDestinyId = 'destiny_pill_master';
    master.daoTiers.alchemy_sage = 1;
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

    const year = preparedRealm(4, 11);
    year.towerAuto.enabled = false;
    year.qi = REALMS[4].qiCap;
    year.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', plantedAt: year.lastSavedAt, progressSec: 0 };
    const traveler = { ...year, activeDestinyId: 'destiny_year_walker' };
    expect(offlineEfficiencyCap(traveler)).toBe(30 * 3600);
    const ordinary = calculateOfflineProgress(year, 8 * 3600, () => .34);
    const special = calculateOfflineProgress(traveler, 8 * 3600, () => .34);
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
    expect(report.veinScore).toBeGreaterThan(0);
    expect(report.inscriptionScore).toBeGreaterThan(0);
    const immature = { ...state, realmIndex: 5, sect: { ...state.sect, controlledVeins: [] }, relicInscriptions: {} };
    expect(calculatePrestigeDaoFruits(state)).toBeGreaterThan(calculatePrestigeDaoFruits(immature) + 10);
  });

});

describe('V3 终局数值体检', () => {
  it('洞天核反复套娃百代仍收敛，早期升代带来真实产出跃升', () => {
    let state = { ...preparedRealm(8, 55), daoTiers: { cave_world: 3 } };
    for (const [r, c] of CAVE_LOOP) state.caveGrid[r][c].level = 3;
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
    const state = withSect(ordinaryLoadout(preparedRealm(9, 90)));
    const axes = ['double_pupil', 'incense_mandate', 'wall_word'];
    const woven = { ...state, learnedLaws: axes, equippedLaws: axes.slice(0, 2) };
    const first = runFight(woven, 456, 80, 81, 60, false);
    expect(computeDerivedStats(woven).lawRules?.redCrit).toBeTruthy();
    expect(first.combatCues).toContain('香火天威');
    const ordinary = runFight(state, 729, 95, 96, 60, false);
    const breach = runFight({ ...woven, equippedLaws: ['wall_word'] }, 729, 95, 96, 60, false);
    expect(breach.combatCues).toContain('破壁真言');
    expect(breach.peak).toBeGreaterThan(ordinary.peak);
  });

  it('飞升前后八小时都有纳气、温养和扫荡收益，深一域还能提升闭关结算', () => {
    const mortal = withSect(preparedRealm(VOID_REALM_INDEX, 56), 6200);
    for (const [r, c] of CAVE_LOOP) mortal.caveGrid[r][c].level = 3;
    const sealed = sealPocketCosmos(mortal)!;
    Object.assign(mortal, sealed);
    mortal.caveGrid = placePocketCore(mortal, sealed.core.id, 1, 1)!;
    for (const [row, col, id] of CAVE_LOOP) mortal.caveGrid[row][col].buildingId = id;
    mortal.caveGrid[0][1].farm = { herbId: 'ancient_star_lotus', progressSec: 8000, plantedAt: mortal.lastSavedAt };
    mortal.clones.slots[0].job = 'travel';
    mortal.clones.slots[1].job = 'tower';
    const night = 8 * 3600;
    // Compare imprinted sweep income with the same background progression settings.
    mortal.towerAuto.enabled = false;
    const before = calculateOfflineProgress(mortal, night, () => 0).summary;
    expect(before.effectiveSec).toBe(night);
    expect(before.qiGained).toBeGreaterThan(95_000_000);
    expect(before.daoEssenceGained).toBeGreaterThan(96);
    expect(before.relicGrowth[0].exp).toBeGreaterThan(200);
    expect(before.spiritStonesGained).toBeGreaterThan(6000);
    expect(before.mutatedHerbs.star_purple_lingzhi).toBeGreaterThan(0);
    expect(before.newCodexUnlocked).not.toContain('codex_herb_immortal_peach');

    const laws = ['sumeru_wheel', 'mirror_imprint'];
    const upper = { ...mortal, realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1, immortalRank: 2, bestTowerWave: 130, imprintedSweepWave: 115,
      learnedLaws: laws, equippedLaws: laws, immortalTalents: { heavenly_garden: 1, dao_divination: 1 } };
    upper.caveGrid[2][2].farm = { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: upper.lastSavedAt };
    const after = calculateOfflineProgress(upper, night, () => 0).summary;
    expect(after.effectiveSec).toBe(night);
    expect(after.qiGained).toBeGreaterThan(before.qiGained * 4);
    expect(after.spiritStonesGained).toBeGreaterThan(before.spiritStonesGained);
    expect(after.daoEssenceGained).toBeGreaterThan(before.daoEssenceGained);
    expect(after.relicGrowth[0].exp).toBeGreaterThan(200);
    expect(after.lawBounty).toBe(8);
    expect(after.mutatedHerbs.pearl_fern).toBeGreaterThan(0);
    expect(after.mutatedHerbs.heaven_orchid).toBeGreaterThan(0);
    expect(after.clones.herbs).toMatchObject({ immortal_peach: 5, chaos_tea: 5 });
    expect(after.relicDrops).toContain('relic_lucent_vessel');
    const deeper = calculateOfflineProgress({ ...upper, imprintedSweepWave: 145, bestTowerWave: 145 }, night, () => 0).summary;
    expect(deeper.daoEssenceGained).toBeGreaterThan(after.daoEssenceGained);
    expect(deeper.spiritStonesGained).toBeGreaterThan(after.spiritStonesGained);
    expect(deeper.clones.stones).toBeGreaterThan(after.clones.stones);
    console.info('八小时 · 炼虚 / 太初 115 层 / 太初 145 层', [before, after, deeper].map((report) => ({
      qi: Math.round(report.qiGained), stones: report.spiritStonesGained, essence: Math.round(report.daoEssenceGained),
    })));
  });

  it('深渊每十五层换词缀与实际抗性，太初道身可从 101 层杀入后续新域', () => {
    expect(getTowerSegment(100).abyss).toBeUndefined();
    expect(getTowerSegment(101)).toEqual(getTowerSegment(115));
    const bands = [101, 116, 131].map((wave) => getTowerSegment(wave).abyss!);
    expect(bands.map(({ minWave }) => minWave)).toEqual([101, 116, 131]);
    expect(new Set(bands.map(({ ward, threat }) => `${ward.name}/${threat.name}`)).size).toBe(3);
    expect(new Set(bands.map(({ minWave }) => towerDamage(minWave, 3000, 20_000, 'poison'))).size).toBe(3);
    expect(towerCheckpoints(20_000, 756)).toContain(756);
    expect(towerCheckpoints(20_000, 756)).toContain(20_001);
    expect(towerCheckpoints(20_000, 756).length).toBeLessThanOrEqual(30);
    expect(checkpointUnlocked(20_002, 20_000)).toBe(false);

    const laws = ['wall_word', 'astral_echo', 'thunder_reprise'];
    const ascended: GameState = { ...createInitialState(1000), realmIndex: IMMORTAL_REALM_INDEX, ascensionCount: 1,
      reincarnationCount: 3, clearedKarmaRealms: ['sword_abyss', 'five_ruins', 'thunder_pool'],
      learnedLaws: laws, equippedLaws: laws, bestTowerWave: 100, imprintedSweepWave: 100 };
    const first = runFight(ascended, 619, ABYSS_START, ABYSS_START, 120, true);
    expect(first.cleared).toBe(ABYSS_START);
    expect([...first.combatCues]).toEqual(expect.arrayContaining(['雷池返照', '破壁真言']));
    const next = { ...ascended, abyssBestWave: 115, bestTowerWave: 115, immortalTalents: { immortal_vigor: 1 } };
    expect(runFight(next, 761, 116, 116, 180, true).cleared).toBe(116);
    const third = { ...next, abyssBestWave: 130, bestTowerWave: 130, immortalTalents: { immortal_vigor: 2 } };
    expect(runFight(third, 911, 131, 131, 180, true).cleared).toBe(131);
    const deep = { ...third, abyssBestWave: 20_000, bestTowerWave: 20_000 };
    expect(Number.isFinite(computeDerivedStats(deep).swordDamage)).toBe(true);
    expect(computeDerivedStats(deep).swordDamage).toBeGreaterThan(computeDerivedStats(third).swordDamage);
  });

  it('天道与上界档案、羁绊都使用唯一有效的实收条目', () => {
    expect(CODEX_ENTRIES.length).toBeGreaterThanOrEqual(70);
    expect(new Set(CODEX_ENTRIES.map(({ id }) => id)).size).toBe(CODEX_ENTRIES.length);
    const celestial = CODEX_SYNERGIES.filter(({ requiredCodexIds }) => requiredCodexIds.some((id) => CODEX_MAP[id]?.category === 'upper'));
    expect(celestial).toHaveLength(4);
    const ordinary = loadout(preparedRealm(CONCORD_REALM_INDEX, 61), ['tech_five_elements_cannon'], ['relic_wooden_sword']);
    for (const link of celestial) {
      expect(link.requiredCodexIds.every((id) => Object.hasOwn(CODEX_MAP, id))).toBe(true);
      const partial = { ...ordinary, discoveredCodex: link.requiredCodexIds.slice(1) };
      const complete = { ...ordinary, discoveredCodex: link.requiredCodexIds };
      expect(getActiveSynergies(partial.discoveredCodex)).not.toContain(link);
      expect(getActiveSynergies(complete.discoveredCodex)).toContain(link);
      for (const { stat } of link.modifiers) {
        expect(computeDerivedStats(complete)[stat], link.name).toBeGreaterThan(computeDerivedStats(partial)[stat]);
      }
    }
  });
});

describe('V6 跨系统构筑', () => {
  it('套装、星宿、博古和路线叠加时，战力增长有界且线下产出有限', () => {
    const base = { ...preparedRealm(8, 45), daoTiers: { gear_soul: 2, market_tycoon: 2, meridian_innate: 2, talent_sovereign: 1 } };
    const kit = {
      ...base, equippedRelics: ['relic_cloud_sword', 'relic_qingming_robe', 'relic_qingming_case', 'relic_qingming_mark'],
      activeConstellations: ['ziwei', 'gouchen', 'pojun'] as const,
      equippedCurios: ['sword_rubbing', 'hero_tassel'] as const,
      greaterMeridianRoute: 'thunder' as const, unlockedMeridians: [...base.unlockedMeridians, 'great_cycle'],
    };
    const state = { ...kit, activeConstellations: [...kit.activeConstellations], equippedCurios: [...kit.equippedCurios] };
    const normal = computeDerivedStats(base);
    const build = computeDerivedStats(state);
    expect(build.swordDamage).toBeGreaterThan(normal.swordDamage);
    expect(build.swordDamage).toBeLessThan(normal.swordDamage * 8);
    expect(build.ultimateDamageMultiplier).toBeGreaterThan(normal.ultimateDamageMultiplier);
    const offline = calculateOfflineProgress(state, 8 * 3600, () => .8);
    expect(offline.summary.qiGained).toBeGreaterThan(0);
    expect(Number.isFinite(offline.summary.qiGained)).toBe(true);
  });
});

it('V9 浅点共用加算池，苦修深挖觉醒后跨过战力分水岭', () => {
  const base = ordinaryLoadout(preparedRealm(6, 35));
  const shallow: GameState = { ...base, activeSchoolId: 'qingyun', schoolRank: 1,
    greaterMeridianRoute: 'sword', meridianOverclockLevel: 2, daoTiers: { meridian_innate: 2 },
    unlockedMeridians: [...base.unlockedMeridians, 'great_cycle'],
    unlockedTalents: ['sword_break'], talentRanks: { sword_break: 1 },
    equippedCurios: ['sword_rubbing', 'hero_tassel'] };
  const deep = { ...base, lifeDoctrine: 'body' as const, unlockedMeridians: ALL_MERIDIANS.map(({ id }) => id),
    meridianOverclockLevel: 9, bodyTemperExp: 180_000 };
  const proven: GameState = { ...deep, daoTiers: { meridian_innate: 3 },
    daoClues: (['cave', 'alchemy', 'combat'] as const).map((source) => ({ dao: 'meridian_innate', source, verified: true })) };
  const awakened = { ...proven, ...advanceDaoTier(proven, 'meridian_innate') };
  expect(battlePower(computeDerivedStats(shallow))).toBeLessThan(2.8 * battlePower(computeDerivedStats(base)));
  expect(computeDerivedStats(awakened).singularities!.multiplier).toBeGreaterThan(1);
  expect(computeDerivedStats(awakened).singularities!.multiplier).toBeLessThan(1.85);
  expect(battlePower(computeDerivedStats(awakened))).toBeGreaterThan(battlePower(computeDerivedStats(deep)));
});


it('丹道按序落四重破壁，气机三次不中后一试得残方', () => {
  let state: GameState = { ...preparedRealm(6, 35), daoEvidence: { manualBrews: 1 } };
  state = { ...state, ...advanceDaoTier(state, 'alchemy_sage') };
  for (let n = 0; n < 3; n++) state = { ...state, ...recordDaoActivity(state, 'alchemy_sage', [{ source: 'cave' }], () => .99) };
  expect([state.daoPity.alchemy_sage, state.daoClues.length]).toEqual([3, 0]);
  state = { ...state, ...recordDaoActivity(state, 'alchemy_sage', [{ source: 'cave' }], () => .99) };
  state = { ...state, daoClues: state.daoClues.map((clue) => ({ ...clue, verified: true })),
    learnedRecipes: HIDDEN_PILLS.map(({ id }) => id),
    daoEvidence: { ...state.daoEvidence, experimentalRecipes: HIDDEN_PILLS.slice(0, 2).map(({ id }) => id), fireBrews: 3, potionTrials: 1 } };
  const stages = [state.daoTiers.alchemy_sage];
  for (let n = 0; n < 3; n++) {
    state = { ...state, ...advanceDaoTier(state, 'alchemy_sage') };
    stages.push(state.daoTiers.alchemy_sage);
  }
  expect([stages, state.daoPity.alchemy_sage, state.awakenedSingularities]).toEqual([[1, 2, 3, 4], 0, ['alchemy_sage']]);
});

describe('V20 资源回收', () => {
  it.each(['leyline', 'swordVault', 'starDust'] as const)('%s 批升逐级扣费并受实战乘区上界约束', (id) => {
    const state = { ...preparedRealm(5, 45), spiritStones: 100_000, relicEssence: 100_000, starDust: 100_000 };
    const batched = { ...state, ...buySinkLevels(state, id, true) };
    let staged = state;
    for (let i = 0; i < 5; i++) staged = { ...staged, ...buySinkLevels(staged, id) };
    expect(batched).toEqual(staged);
    expect(computeDerivedStats(batched).growthLayers.sinkMight).toBeGreaterThan(1);
    expect(computeDerivedStats({ ...state, leylineLevel: 10_000, swordVaultLevel: 10_000, starDustLevel: 10_000 })
      .growthLayers.sinkMight).toBeLessThan(2.25);
  });

  it('同一批普通丹只能合炼、反哺或供奉一次，保留二十颗', () => {
    const start = { ...withSect(preparedRealm(6, 55)), pills: { qi_gathering_pill: 140 }, spirit: 300, bodyTemperExp: 0 };
    const mixed = { ...start, ...combinePills(start, 'qi_gathering_pill') };
    expect(mixed.pills).toMatchObject({ qi_gathering_pill: 130, qi_gathering_pill_fine: 1 });
    expect(mixed.spirit).toBe(285);
    const refined = { ...mixed, ...refinePills(mixed, 'qi_gathering_pill') };
    expect(refined.bodyTemperExp).toBeGreaterThan(0);
    expect(refined.pills.qi_gathering_pill).toBe(20);
    expect(tributePills(refined, 'qi_gathering_pill', 1)).toBeNull();
    const tribute = tributePills(mixed, 'qi_gathering_pill', 1)!;
    expect(tribute.sect.faith).toBeGreaterThan(mixed.sect.faith);
    expect(tribute.pills.qi_gathering_pill).toBe(20);
    expect(mixed.sectRts.firstClearedVeins).toEqual(start.sectRts.firstClearedVeins);
  });

  it('参悟保存雷劫预算，只增强目标破定且最多三重', () => {
    const state = { ...preparedRealm(3, 25), spirit: 8000 };
    let current = state;
    for (let i = 0; i < 3; i++) current = { ...current, ...buyBossInsight(current, 'tower', 25) };
    expect(current.bossInsightLevels).toEqual({ 'tower:25': 3 });
    expect(buyBossInsight(current, 'tower', 25)).toBeNull();
    expect(buyBossInsight({ ...state, spirit: 540 }, 'tower', 25)).toBeNull();
    expect(bossInsightBonuses(3, 4).breakBonus).toBeCloseTo(.94);
  });
});

describe('V8-40A 前十五分钟的资源与战力', () => {
  it('同一批前五层掉落球只在开丹房后产草', () => {
    const s = ordinaryLoadout(preparedRealm(1, 1));
    expect(runFight(s, 721, 1, 5, 180, true)).toMatchObject({ cleared: 5, herbs: 0 });
    const unlocked = { ...s, unlockedSystems: REALMS[4].unlocksSystems };
    expect(runFight(unlocked, 721, 1, 5, 180, true).herbs).toBeGreaterThan(0);
  });

  it.each([false, true])('新档逐笔支付淬锋、十五分钟内筑基并用赠草升星（托管 %s）', (auto) => {
    createCombatTestEnvironment();
    const get = useGameStore.getState;
    useGameStore.setState({ ...createInitialState(101), saveStatus: 'ready' });
    // No background frontier, task payouts, free meridians or injected funds.
    if (get().towerAuto.enabled) get().toggleTowerAuto();
    let elapsed = 0;
    const wait = (seconds: number) => {
      if (seconds <= 0) return;
      get().tick(seconds);
      elapsed += seconds;
    };
    const gather = (cost: number) => wait(Math.ceil((cost - get().qi) / computeDerivedStats(get()).qiPerSec));
    const unlock = (id: string) => {
      gather(MERIDIAN_NODES.find(n => n.id === id)!.qiCost);
      get().unlockMeridian(id);
      expect(get().unlockedMeridians).toContain(id);
    };
    unlock('qi_1');
    for (let floor = 1; floor <= 5; floor++) {
      const setup = get().beginInk({ form: 'sword', stance: 'A', auto }, floor)!;
      expect(get().launchInk(setup)).toBe(true);
      const result = runInkDuel(setup);
      wait(result.ticks / ARENA_HZ);
      expect(result.won, '通关第' + floor + '层').toBe(true);
      expect(get().settleInk(setup, result)).toBe(true);
      expect(get()).toMatchObject({ bestTowerWave: floor, relicEssence: 0, immortalSeekTokens: 0, reforgeStones: 0 });
      expect(get().herbs).toEqual({});
      expect(get().discoveredCodex).not.toContain('codex_herb_green');
      if (floor === 1) {
        gather(REALMS[0].breakthroughReq.qi);
        get().attemptBreakthrough();
        expect(get().realmIndex).toBe(1);
      }
      if (floor === 2) unlock('sword_1');
      if (floor === 4) for (const id of ['spirit_1', 'qi_2', 'spirit_2', 'sword_2', 'small_cycle']) unlock(id);
      const target = [0, 2, 4, 5, 6, 10][floor];
      const book = readLifetime(get());
      const blade = book.items.find(o => o.id === book.slots.weapon)!;
      const cost = enhanceCumulativeCost(target) - enhanceCumulativeCost(blade.enhance ?? 0);
      expect(get().spiritStones).toBeGreaterThanOrEqual(cost);
      const trained = applyGrowth(get(), { kind: 'train-to', objectId: blade.id, axis: 'enhance', to: target,
        credits: 'preserve', goal: 'own' });
      if (!trained.ok) throw Error(trained.reason);
      expect(trained.patch.spiritStones).toBe(get().spiritStones - cost);
      useGameStore.setState(trained.patch);
      expect(readLifetime(get()).items.find(o => o.id === blade.id)?.enhance).toBe(target);
    }
    expect(get().spiritStones).toBeGreaterThanOrEqual(REALMS[1].breakthroughReq.spiritStones!);
    expect(enhanceMultiplierFor(5)).toBe(2);
    expect(enhanceMultiplierFor(10)).toBe(3);

    for (const stage of [1, 2]) {
      gather(subStageCost(get()));
      get().attemptBreakthrough();
      expect(get().realmSubStage).toBe(stage);
    }
    gather(REALMS[1].breakthroughReq.qi);
    get().attemptBreakthrough();
    for (let step = 0; step < 200 && get().tribulation; step++) {
      const trial = get().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges ? 'relic' : 'spirit');
      }
      wait(.1);
    }
    console.info('V8-40A 筑基秒数', { auto, seconds: elapsed.toFixed(2) });
    expect(get().realmIndex).toBe(2);
    expect(elapsed).toBeLessThanOrEqual(900);
    expect(get().immortalSeekTokens).toBe(0);
    expect(get().herbs).toEqual({ green_spirit_grass: 4 });
    let s: GameState = { ...get(), tribulationResult: null, realmCelebration: null };
    for (let i = 0; i < 3; i++) {
      const made = applyGrowth(s, { kind: 'smith', method: 'plain', species: 'relic_wooden_sword', keep: 'all' });
      if (!made.ok) throw Error(made.reason);
      s = { ...s, ...made.patch };
      const reclaimed = applyGrowth(s, { kind: 'reclaim', objectId: made.receipt.target! });
      if (!reclaimed.ok) throw Error(reclaimed.reason);
      s = { ...s, ...reclaimed.patch };
    }
    expect(s.relicEssence).toBe(6);
    const id = readLifetime(s).slots.weapon!;
    const star = applyGrowth(s, { kind: 'star', objectId: id });
    if (!star.ok) throw Error(star.reason);
    expect(star.patch.relicEssence).toBe(0);
    expect(star.patch.relicLifetime!.items.find(o => o.id === id)).toMatchObject({ stars: 2, enhance: 10 });
  });

  it('筑基单株直接汲灵，金丹入炉等效价值翻三倍，种植产速不重复翻倍', () => {
    const s = { ...createInitialState(101), realmIndex: 2, unlockedSystems: REALMS[2].unlocksSystems, herbs: { green_spirit_grass: 1 } };
    const preview = previewHerbImmediateUse(s, 'green_spirit_grass', 'qi');
    expect(preview).toMatchObject({ ok: true, alchemyUnlocked: false, alchemyValueMultiplier: 3 });
    expect(preview.qiGain / computeDerivedStats(s).qiPerSec).toBeCloseTo(150, 0);
    s.caveGrid[0][0] = { row: 0, col: 0, buildingId: 'herb_plot', level: 1,
      farm: { herbId: 'green_spirit_grass', progressSec: 0, plantedAt: 101 } };
    const gold = { ...s, realmIndex: 4, unlockedSystems: REALMS[4].unlocksSystems };
    expect(previewHerbImmediateUse(gold, 'green_spirit_grass', 'qi').alchemyUnlocked).toBe(true);
    // Keep realm-dependent mutation and growth attributes fixed while opening the furnace.
    const farm = readResourceEfficiency(s, 'herb');
    const furnace = readResourceEfficiency({ ...s, unlockedSystems: [...s.unlockedSystems, 'alchemy'] }, 'herb');
    expect(farm.ratePerSec).toBeGreaterThan(0);
    expect(furnace.ratePerSec).toBe(farm.ratePerSec);
    expect(furnace.totalEfficiency).toBe(3 * farm.totalEfficiency);
    expect(readResourceEfficiency(gold, 'herb').factors).toContainEqual(expect.objectContaining({
      id: 'alchemy', multiplier: 3, active: true,
    }));
  });
});

describe('10d 养成边界', () => {
  it('全浅封顶，剑道满释能压过浅尝，最后一重仍有台阶', async () => {
    const { DAO_IDS } = await import('../data/daoLadder')
    const { singularityMultiplier } = await import('./singularityEngine')
    const base = { ...createInitialState(101), realmIndex: 10, lifeDoctrine: 'sword' as const }
    const shallow = singularityMultiplier({ ...base, daoTiers: Object.fromEntries(DAO_IDS.map(id => [id, 2])) })
    const deep = (tier: number) => singularityMultiplier({ ...base, daoTiers: { gear_soul: tier },
      activeSingularities: ['gear_soul'], awakenedSingularities: ['gear_soul'] })
    expect(shallow).toBeCloseTo(1.10)
    expect(deep(7)).toBeGreaterThan(shallow)
    expect(deep(7) / deep(6)).toBeGreaterThanOrEqual(1.10)
    expect(deep(7) / deep(6)).toBeLessThanOrEqual(1.18)
  })

  it('小游戏专精上界与同一套装的吞金槽上界分开守', async () => {
    const { daoMasteryScale } = await import('../data/daoAttachment')
    const s = { ...createInitialState(101), realmIndex: 10, leylineLevel: 10000,
      swordVaultLevel: 10000, starDustLevel: 10000, daoEvidence: { caveTdStars: 75,
        caveTdHeroicClears: 25, caveTdIronClears: 25, marketPokerDeckStamps: 64,
        marketPokerChallenges: 20 } }
    for (const id of ['cave_world','market_tycoon'] as const)
      expect(daoMasteryScale(s, id)).toBeCloseTo(1.40)
    expect(computeDerivedStats(s).growthLayers.sinkMight).toBeLessThan(2.25)
  })

  it('淬锋守星级与五星境界门槛', async () => {
    const { enhanceCapFor, trainingPrice24 } = await import('./natalCraft/growth/training')
    const cap = (stars: number, realmIndex: number) => enhanceCapFor({ stars }, { realmIndex, ascensionCount: 0 })
    expect([1,2,3,4].map(n => cap(n, 10))).toEqual([20,40,60,80])
    expect([4,5,7].map(r => cap(5, r))).toEqual([100,150,200])
    expect([2,3,4,5].map(n => trainingPrice24('star', n).essence)).toEqual([6,9,12,15])
  })
})

// 10d §② inputs, kept in the suite so it never imports the research runner.
// Use the new domain end boss for budget tests, the original 100 for §⑥.
function check(value: unknown, reason: string): asserts value {
  if (!value) throw Error(reason)
}
type Build = 'A' | 'B' | 'C' | 'D'
const builds: Build[] = ['A', 'B', 'C', 'D']
const realms = [1, 3, 4, 5, 7, 8, 9, 10]
const levels = [10, 30, 50, 70, 90, 110, 130, 150]
const domain = [1, 3, 5, 7, 9, 10, 11, 12]
const loop = [
  [0, 0, 'spirit_spring'],
  [0, 1, 'herb_plot'],
  [0, 2, 'pill_furnace_node'],
  [0, 3, 'meditation_mat'],
  [1, 3, 'sword_pool'],
  [2, 3, 'spirit_spring'],
  [2, 2, 'herb_plot'],
  [2, 1, 'pill_furnace_node'],
  [2, 0, 'meditation_mat'],
  [1, 0, 'sword_pool'],
] as const
const setIds = (id: string) =>
  Object.values(RELIC_MAP)
    .filter((r) => r.gearSet === id)
    .map((r) => r.id)
const blade = 'relic_cloud_sword'
const basic = 'relic_wooden_sword'
const techniques = ['tech_qingyun_sword', 'tech_sword_rain_intent', 'tech_jade_dragon']
function profile(i: number, b: Build, kit = 'qingming') {
  const r = realms[i],
    a = b === 'A',
    d = b === 'D',
    c = b === 'C',
    deep = c || d
  const floor = domain[i] * 50
  const s: GameState = {
    ...createInitialState(1000000),
    realmIndex: r,
    grandTowerScale: 600,
    domainSegment: r === 4 || r === 5 ? 1 : 0,
    minorSubStage: 3,
    demonTribulationBonus: i === 0 ? 0 : d ? .25 : b === 'B' ? .12 : 0,
    realmSubStage: 2,
    bestTowerWave: floor - 1,
    towerPeakWave: floor - 1,
    unlockedSystems: [...REALMS[r].unlocksSystems],
    caveLeylines: [],
    spiritStones: r >= 5 ? 36000 : 500,
    spirit: r >= 5 ? 2100 : 120,
    meridianFlowFocus: 'sword',
    goldenCoreGrade: r >= 4 ? { A: 8, B: 5, C: 4, D: 1 }[b] : 0,
    tribulationFoundation: i * { A: 1, B: 2, C: 2, D: 5 }[b],
    heartDemon: d ? 100 : b === 'B' ? 35 : 0,
    pillToxicity: r < 4 ? 0 : d ? 650 : a ? 0 : 80,
    unlockedMeridians: (d && r >= 5 ? ALL_MERIDIANS : MERIDIAN_NODES).map((n) => n.id),
    daoTiers: {},
    activeSingularities: [],
    awakenedSingularities: [],
  }
  const tier = (id: SingularityId) => DAO_MIN_REALMS[id].filter((v) => r >= v).length
  if (d) for (const id of DAO_IDS) s.daoTiers[id] = tier(id)
  if (deep) s.daoTiers.gear_soul = tier('gear_soul')
  if (b === 'B')
    for (const id of ['gear_soul', 'meridian_innate', 'alchemy_sage'] as const) s.daoTiers[id] = Math.min(2, tier(id))
  if (r === 1 && deep) s.daoTiers.meridian_innate = 1
  if (r >= 5 && deep) {
    s.lifeDoctrine = 'sword'
    s.reincarnationCount = d ? 3 : 1
    if (d) s.daoUpgrades = { dao_sword_mult: 4, dao_sect_resonance: 2 }
  }
  if (floor > 200) s.worldBoss = clearedGate(s)
  const sword = s.daoTiers.gear_soul ?? 0
  s.awakenedSingularities = DAO_IDS.filter((id) => (s.daoTiers[id] ?? 0) >= 4)
  const priority: SingularityId[] = ['gear_soul', 'meridian_innate', 'cave_world', 'alchemy_sage', 'talent_sovereign']
  s.activeSingularities = priority
    .filter((id) => s.awakenedSingularities.includes(id))
    .slice(0, 2 + s.reincarnationCount)
  if (r >= 2) {
    const ordinary = [loop[0], loop[1], loop[5], loop[6], [4, 0, 'spirit_spring'], [4, 1, 'herb_plot']] as const
    for (const [row, col, id] of d ? loop : a ? ordinary.slice(0, 2) : ordinary) {
      Object.assign(s.caveGrid[row][col], { buildingId: id, level: d ? 3 : 1 })
    }
    if (d) {
      s.leylineLevel = 5 + 3 * i
      s.swordVaultLevel = 4 + 2 * i
      s.starDustLevel = r >= 5 ? 3 * i : 0
      s.bodyTemperExp = 30000 * i
      s.meridianOverclockLevel = r >= 5 ? 12 : 0
      Object.assign(s.daoEvidence, {
        caveTdStars: 75,
        caveTdChapters: 5,
        caveTdHeroicClears: 25,
        caveTdIronClears: 25,
        caveTdBossesCleared: 5,
        caveTdBestEndless: 50,
        marketPokerMaxStake: 8,
        marketPokerDeckStamps: 64,
        marketPokerUniqueDecks: 8,
        marketPokerWins: 64,
        marketPokerChallenges: 20,
        marketPokerBestEndless: 16,
      })
      for (const id of ['cave_world', 'market_tycoon'] as const) check(daoMasteryScale(s, id) === 1.4, id)
      check(evaluateGameCave(s).hasFiveElementCycle, 'five elements')
    }
  }
  if (r >= 4 && (b === 'B' || d)) {
    s.pills = { battle_fury: 1, battle_focus: 1 }
    s.battlePillSlots = d ? ['battle_fury', 'battle_focus'] : ['battle_focus', null]
  }
  if (d && r >= 5) {
    s.litConstellations = ['tianfu', 'qinglong', 'ziwei']
    s.activeConstellations = [...s.litConstellations]
    s.starCoreSockets[0] = 'set_core'
    s.unlockedTalents = ['sword_break', 'spirit_unified', 'alchemy_bane']
    s.talentRanks = { sword_break: 1, spirit_unified: 1, alchemy_bane: 1 }
    let sg = createStarGuardiansState()
    for (const id of ['long_gong', 'xing_su', 'lu_weiyin'] as const) sg = grantGuardianCopy(sg, id).sg
    sg.activeSquad = ['long_gong', 'xing_su', 'lu_weiyin']
    s.starGuardians = sg
    s.discoveredCodex = CODEX_ENTRIES.filter((x) => x.category !== 'upper').map((x) => x.id)
  }
  if (d && r >= 6) {
    s.sect = {
      ...s.sect,
      name: '听松宗',
      faith: 36000,
      controlledVeins: ['jade_spring', 'ember_valley'],
      serial: 4,
      disciples: [1, 2, 3].map((id) => ({
        id,
        name: '战堂' + id,
        job: 'guard',
        rank: 5,
        root: 'fire',
        trait: 'blade_bone',
        progressSec: 0,
      })),
    }
    if (r >= 9) s.equippedLaws = s.learnedLaws = ['double_pupil', 'incense_mandate']
  }
  const trained = deep && r >= 3
  const pieces = trained ? setIds(kit) : [deep ? blade : basic]
  if (d && r >= 6) pieces.push(basic)
  if (b === 'B' && r >= 3) pieces.push('relic_water_mirror')
  Object.assign(s, startingEquipment(s, pieces))
  const weapon = s.equippedBySlot.weapon!
  const spares = Object.values(RELIC_MAP).filter(
    (x) => !pieces.includes(x.id) && x.archetype === RELIC_MAP[weapon].archetype,
  )
  s.ownedRelics = [...s.equippedRelics, ...(trained && r >= 5 ? spares.slice(0, d ? 10 : 3).map((x) => x.id) : [])]
  s.starterReplicaIds = []
  s.equippedTechniques = a
    ? ['tech_qingyun_sword']
    : deep
      ? techniques.slice(0, r >= 3 ? 3 : 2)
      : ['tech_qingyun_sword', 'tech_wind_edge']
  s.unlockedTechniques = [...s.equippedTechniques]
  if (trained) {
    s.mainTechniqueId = techniques[0]
    s.natalWeaponId = weapon
    s.weaponForgeTier[weapon] = r >= 6 ? 3 : r >= 4 ? 2 : 1
    s.tamedSwordSpirits = ['thunder']
    s.boundSwordSpirits[weapon] = 'thunder'
    if (r >= 6) s.relicInscriptions[weapon] = { id: 'storm_etch', tierId: 'violet' }
    if (sword >= 5) {
      s.swordGrimoire = ['lake', 'echo', 'heart']
      s.equippedGrimoire = s.swordGrimoire.slice(0, sword >= 6 ? 3 : 2)
      s.swordTrials.tombCleared = 6
    }
    if (sword >= 6) s.swordTrials.nineThunderRelics = [weapon]
  }
  for (const id of s.equippedRelics) {
    s.relicStars[id] = r === 1 ? 1 : d ? 5 : id === weapon ? Math.min(5, 1 + i) : c ? Math.min(4, 1 + i) : 1
    s.relicSpiritExp[id] = d ? 900 : trained ? 225 : 0
  }
  delete s.relicLifetime
  s.relicLifetime = readLifetime(s)
  const worn = wornOriginals23(s)
  check(worn.length === s.equippedRelics.length && worn.length > 0, 'originals ' + b + r)
  for (const o of worn) {
    const target = o.species === weapon ? levels[i] : Math.floor(levels[i] * (d ? 0.8 : c ? 0.35 : 0.1))
    o.enhance = Math.min(target, enhanceCapFor(o, s))
  }
  const attachedDao: SingularityId | null = sword ? 'gear_soul' : s.daoTiers.meridian_innate ? 'meridian_innate' : null
  const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true, ecology: true, attachedDao }
  return { s, plan, floor }
}

const variants: [string, TowerPlan['form'], string, RegExp][] = [
  ['御剑', 'sword', 'plain', /去|回/],
  ['斩岳', 'blade', 'plain', /劈|扫/],
  ['引雷', 'thunder', 'plain', /霆|余/],
  ['千蛊', 'gu', 'plain', /^爆$/],
  ['星轨', 'star', 'plain', /环|束/],
  ['暴击星雷', 'sword', 'qingming', /^星雷$/],
  ['六击天劫', 'thunder', 'jiuxiao', /^天劫$/],
  ['叠毒毒爆', 'gu', 'jiuyou', /毒爆|丹劫雷|九转毒焰/],
  ['大招核爆', 'star', 'taixu', /^神通|帝星轰击/],
]
function combatCase(form: TowerPlan['form'], kit: string, stance: TowerPlan['stance'] = 'A') {
  const { s, plan } = profile(7, kit === 'plain' ? 'A' : 'D', kit)
  // Stress the mechanism and its charge return, with the other four-piece sets removed.
  if (kit === 'jiuyou' || kit === 'taixu') {
    plan.attachedDao = kit === 'jiuyou' ? 'alchemy_sage' : 'talent_sovereign'
    s.activeSingularities = [plan.attachedDao, ...s.activeSingularities.filter((x) => x !== plan.attachedDao)]
    s.equippedLaws = kit === 'jiuyou' ? ['reverse_venom'] : ['thunder_reprise']
    s.equippedTechniques =
      kit === 'jiuyou' ? ['tech_poison_sutra', 'tech_toad_codex'] : ['tech_thunder_gate', 'tech_jade_dragon']
    s.mainTechniqueId = s.equippedTechniques[0]
  }
  delete s.grandTowerScale
  return makeHordeSetup(s, { ...plan, form, stance }, 100)
}
function referenceFight(base: InkSetup, chainStacks = 0) {
  const hp = Math.ceil(Math.max(1e6, base.player.attack * 100000))
  const arena = createArena({ ...base, chainStacks, enemy: { ...base.enemy, attack: 1, hp } })
  const ehp = (arena.player.maxHp + arena.player.shield + (arena.blueShield ?? 0)) /
    ((1 - base.player.defense) * guardianDamageMitigation(arena) * daoAspectIncomingMult(arena))
  const trace = [5, 8, 13, 22, 30].map(sec => {
    stepArena(arena, sec * ARENA_HZ - arena.tick)
    expect(arena.status).toBe('running')
    // The exam splits the original HP budget across bodies. Count that
    // budget exactly once, excluding any later summons and intrusions.
    const left=arena.exam ? arena.enemies.filter(e=>!e.summoned&&!e.intrusion&&!e.treasure)
      .reduce((sum,e)=>sum+e.hp,0) : arena.enemies[0].hp
    expect(left).toBeGreaterThan(hp / 2)
    return (hp - left) / sec
  })
  return { arena, trace, dps: trace[4], ehp }
}

describe('10e 实战防崩坏', () => {
  it('第五槽不再获得完整主兵成长', () => {
    const { s } = profile(7, 'D')
    const book = s.relicLifetime!
    const extra = book.items.find(o => o.id === book.slots.natal)!
    const before = originalMaturity(s)
    delete book.slots.natal
    const after = originalMaturity(s)
    expect(before.edge - after.edge).toBeCloseTo(.32 * (enhanceMultiplierFor(extra.enhance!) - 1))
    expect(before.starLayer / after.starLayer).toBeCloseTo(1 + .12 * (originalStarMultiplier(extra.stars) - 1))
  })

  describe.each(realms)('境界 %i', r => {
    const i = realms.indexOf(r)
    const L = domainBudgetFor(domain[i]).maxSpreadL
    it.each(variants.slice(0, 5))('同域 A < B < C < D，五兵形与护道 · %s', (name, form) => {
      const rows = builds.map(b => {
        const { s, plan, floor } = profile(i, b)
        const setup = makeHordeSetup(s, { ...plan, form }, floor)
        expect(setup.budget?.domain).toBe(domain[i])
        expect(setup.player.critDamage).toBeLessThanOrEqual(3.2)
        const { dps, ehp } = referenceFight(setup)
        return { dps, ehp, spread: setup.budget!.spread }
      })
      const [a, b, c, d] = rows
      const ratios = rows.map(x => Number((x.dps / a.dps).toFixed(4)))
      if (form === 'sword') console.info('DPS', r, name, ratios, 'EHP', d.ehp / a.ehp)
      const label = name + JSON.stringify(rows)
      expect(a.dps, label).toBeLessThan(b.dps)
      expect(b.dps, label).toBeLessThan(c.dps)
      expect(c.dps, label).toBeLessThan(d.dps)
      expect(d.dps / a.dps, label).toBeLessThanOrEqual(L)
      expect(d.ehp / a.ehp, label).toBeLessThanOrEqual(Math.sqrt(L))
    })
    describe.each([32, 35, 45])('留出关位的阵型、头目和重甲硬墙 · %i', slot => {
      const rows = new Map<Build, number>()
      it.each(builds)('实测构筑 %s', build => {
        const { s, plan, floor } = profile(i, build)
        const setup = makeHordeSetup(s, plan, floor - 50 + slot)
        const hp = Math.ceil(Math.max(1e6, setup.player.attack * 100000))
        const arena = createArena({ ...setup, enemy: { ...setup.enemy, attack: 1, hp } })
        if(arena.exam) stepArena(arena)
        const roster = arena.enemies.slice()
        stepArena(arena, ARENA_HZ * 30-arena.tick)
        expect(roster.every(e => e.hp > 0)).toBe(true)
        const dps = roster.reduce((n, e) => n + e.maxHp - e.hp, 0) / 30
        expect(dps).toBeGreaterThan(0)
        rows.set(build, dps)
      })
      afterAll(() => {
        const [a, b, c, d] = builds.map(key => rows.get(key)!)
        const label = JSON.stringify({ r, slot, a, b, c, d })
        expect(a, label).toBeLessThan(b)
        expect(b, label).toBeLessThan(c)
        expect(c, label).toBeLessThan(d)
        expect(d / a, label).toBeLessThanOrEqual(domainBudgetFor(domain[i]).maxSpreadL)
      })
    })
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('无小游戏，参悟后首通和破境返场，域 %i', d => {
    const indices = [1, 2, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11]
    const { s, plan } = profile(0, 'A')
    const main = wornOriginals23(s)[0]
    s.relicStars[main.species] = main.stars = Math.min(5, d)
    main.enhance = [20, 40, 60, 80, 100, 116, 132, 148, 164, 180, 190, 200][d - 1]
    const floor = d * 50
    if (floor > 200) s.worldBoss = clearedGate(s)
    s.bossInsightLevels['tower:' + floor] = 3
    for (const cleared of [false, true]) {
      const domain = cleared ? d + 1 : d
      s.realmIndex = indices[domain - 1]
      s.domainSegment = domain === 5 || domain === 7 ? 1 : 0
      s.minorSubStage = cleared ? 0 : 3
      s.bestTowerWave = s.towerPeakWave = cleared ? floor : floor - 1
      const setup = makeHordeSetup(s, plan, floor)
      expect(setup.oldBossAwe).toBe(cleared)
      const result = runInkDuel(setup)
      const sec = result.ticks / ARENA_HZ
      console.info('王战', d, cleared ? '返场' : '首通', sec, result.reason)
      expect(result.won).toBe(true)
      expect(sec).toBeGreaterThanOrEqual(cleared ? 2.9 : 22)
      expect(sec).toBeLessThanOrEqual(cleared ? 4.3 : 32)
    }
  })

  it('深耕主印六到七重真实扣血台阶', () => {
    const { s, plan, floor } = profile(7, 'C')
    const damage = (tier: number) => referenceFight(makeHordeSetup(
      { ...s, daoTiers: { gear_soul: tier } }, plan, floor)).dps
    const step = damage(7) / damage(6)
    console.info('主印六升七', step - 1)
    expect(step).toBeGreaterThanOrEqual(1.10)
    expect(step).toBeLessThanOrEqual(1.18)
  })

  it.each(variants)('战意短窗 <70%% · %s', (name, form, kit, pattern) => {
    let peak = -Infinity, events = 0
    const long = [0, 0]
    for (const stance of ['A', 'B'] as const) {
      for (const carryCharge of [0, 71, 100]) {
        const setup = { ...combatCase(form, kit, stance), focus: false, carryCharge }
        const a = referenceFight(setup)
        const b = referenceFight(setup, 12)
        expect(b.arena.config.attack).toBe(a.arena.config.attack)
        expect(b.arena.config.magicPower).toBe(a.arena.config.magicPower)
        expect(b.arena.config.frequency).toBe(Math.round(a.arena.config.frequency * 1.09))
        expect(b.arena.setup.player.cdr).toBe(a.arena.setup.player.cdr)
        events += b.arena.log.filter(h => h.actual > 0 && pattern.test(h.kind)).length
        for (let t = 0; t < 4; t++) {
          const gain = b.trace[t] / a.trace[t] - 1
          peak = Math.max(peak, gain)
          expect(gain, name + stance + carryCharge + '@' + [5,8,13,22][t]).toBeLessThan(.70)
        }
        long[0] += a.dps
        long[1] += b.dps
      }
    }
    expect(events).toBeGreaterThan(0)
    console.info('战意', name, peak, long[1] / long[0] - 1)
  })
})

it('问剑首破加成按关累计，深冢只乘一次，空进度与旧档等价', () => {
  const s = createInitialState(1790000000000);
  const before = computeDerivedStats(s);
  const legacy = { ...s.swordTrials };
  delete legacy.puzzlesCleared;
  delete legacy.examinersCleared;
  delete legacy.shallowBestStage;
  delete legacy.deepClearedCount;
  expect(computeDerivedStats({ ...s, swordTrials: legacy })).toEqual(before);
  const after = computeDerivedStats({ ...s, swordTrials: {
    ...legacy, puzzlesCleared: [1,2,3,4,5], shallowBestStage: 6,
    examinersCleared: [1,2,3,4,5,6,7], deepClearedCount: 3,
  } });
  expect(after.swordDamage).toBeCloseTo(before.swordDamage * 1.3 * 1.15);
  expect(after.swordAttackSpeed).toBeCloseTo(before.swordAttackSpeed * 1.24);
  expect(after.swordTrueFraction).toBeCloseTo(before.swordTrueFraction + .06);
  expect(after.critChance).toBeCloseTo(before.critChance + .075);
  expect(after.critMultiplier).toBeCloseTo(before.critMultiplier + .56);
  expect(after.swordCount).toBe(before.swordCount + 1);
  expect(after.ultimateDamageMultiplier).toBeCloseTo(before.ultimateDamageMultiplier * 1.1);
  expect(after.swordDao!.poiseRate).toBeCloseTo(before.swordDao!.poiseRate * 1.1);
  expect(battlePower(after)).toBeGreaterThan(battlePower(before));
});

// 10e compares equal resistance. Test sealed and unsealed states independently below.
function clearedGate(s: GameState): GameState['worldBoss'] {
  const id = WORLD_BOSS_SPECS[Math.min(3, s.reincarnationCount)].id
  return { tickets: 0, lastTicketAt: 0, crystals: 0, lifeRebirthSeals: 0, records: {
    [id]: { lifeSlain: true, everSlain: true, totalRaids: 0, bestBarsBroken: 0, claimedBarMilestones: [] },
  } }
}

function raidParty(b: WorldBossSpec) {
  const { s } = profile(0, 'A')
  if (b.order === 5) s.minorSubStage = 0
  s.realmIndex = [2, 4, 6, 9, 11][b.order - 1]
  s.domainSegment = b.order === 2 ? 1 : 0
  s.bestTowerWave = s.towerPeakWave = b.raidUnlockStage
  const main = wornOriginals23(s)[0]
  s.relicStars[main.species] = main.stars = Math.min(5, Math.ceil(b.raidUnlockStage / 50))
  main.enhance = [40, 100, 148, 190, 200][b.order - 1]
  let squad = createStarGuardiansState()
  for (const id of ['wu_yong', 'bo_qing'] as const) squad = grantGuardianCopy(squad, id).sg
  squad.activeSquad = ['wu_yong', 'bo_qing']
  s.starGuardians = squad
  return s
}

// Uses only visible geometry and ready skills, exactly like a recorded input tape.
function pilot(a: WorldBossArena): ArenaInput[] {
  const p = a.player
  const r = a.raid
  const pillar = nearest(p, a.enemies.filter(e => e.raidKind === 'pillar'))[0]
  const commands: ArenaInput[] = []
  const chaos = r.mechanics.length > 1
  const holdForDodge = chaos && a.hazards.some(h => h.source === r.boss.id)
  if (a.tick % 12 === 0) {
    const dest = pillar ?? { x: -.4, y: 0 }
    commands.push({ type: 'point', ...point(dest) }, { type: 'aim', ...point(pillar ?? r.boss) })
    if (pillar && distance(p, pillar) > 4 && a.tick >= p.ready.dash) commands.push({ type: 'dash' })
    if (a.tick >= p.ready.q) commands.push({ type: 'q' })
    if (p.charge === 100 && a.tick >= p.ready.art && !holdForDodge && (!r.shieldHp || pillar)) commands.push({ type: 'art' })
  }
  const tell = a.hazards.find(h => h.source === r.boss.id && h.end - a.tick === 4 && distance(p, h.to) < h.radius)
  if (tell || (r.starCore && !holdForDodge && (!chaos || (a.dashCharges ?? 0) === 2) && a.tick >= p.ready.dash && a.shots.some(b => distance(p, b) < .78)))
    commands.push({ type: 'point', ...point(r.boss) }, { type: 'dash' })
  return commands
}

describe('V11 讨伐与前沿', () => {
  it.each(WORLD_BOSS_SPECS)('$name 两种战法', b => {
    const setup = makeWorldBossSetup(raidParty(b), b.id, 'daily_raid')
    for (const seed of [7, 13, 19]) {
      const runs = [false, true].map(manual => {
        const a = createWorldBossArena(setup, seed)
        while (a.status === 'running') stepWorldBossArena(a, manual ? pilot(a) : undefined)
        const r = a.raid
        const out = finalizeWorldBossOutcome(a)
        expect(out.usedManual).toBe(manual)
        expect(out.durationSec).toBe(75)
        expect(out.victory).toBe(true)
        return { damage: out.totalDamage, bars: out.barsBroken, kills: out.hordeKills, breaks: r.shieldBreaks,
          volleys: r.volleys, interrupts: r.interrupts, blasts: r.starCoreBlasts, grazes: r.grazes }
      })
      const ratio = runs[0].damage / runs[1].damage
      console.info('RAID', b.order, seed, ratio, JSON.stringify(runs))
      expect(ratio).toBeGreaterThanOrEqual(1 / 1.28)
      expect(ratio).toBeLessThanOrEqual(1 / 1.15)
    }
  })
  it.each(WORLD_BOSS_SPECS)('$name 真身解锁段实战', b => {
    const s = raidParty(b)
    s.realmIndex = [4, 5, 8, 10, 11][b.order - 1]
    s.domainSegment = b.order === 2 ? 1 : 0
    s.minorSubStage = 3
    s.bestTowerWave = s.towerPeakWave = b.killUnlockStage
    const main = wornOriginals23(s)[0]
    s.relicStars[main.species] = main.stars = Math.min(5, b.killUnlockStage / 50)
    main.enhance = [80, 132, 180, 200, 200][b.order - 1]
    const a = createWorldBossArena(makeWorldBossSetup(s, b.id, 'true_kill'), 7)
    while (a.status === 'running') stepWorldBossArena(a, pilot(a))
    const out = finalizeWorldBossOutcome(a)
    console.info('TRUE', b.order, a.status, a.raid.phase, out.durationSec, a.raid.boss.hp / a.raid.boss.maxHp)
    expect(a.raid.phase).toBe(3)
    expect(out.victory).toBe(true)
    expect(out.durationSec).toBeLessThanOrEqual(120)
  })
  it.each(WORLD_BOSS_SPECS.slice(0, 4))('$name 同装备只打王与割草对照', b => {
    const setup = makeWorldBossSetup(raidParty(b), b.id, 'daily_raid')
    const rows = [false, true].map(cleave => {
      const a = createWorldBossArena(setup, 7)
      // Counterfactual: keep the same boss, casts, incoming waves and pilot. Only
      // suppress the hits on secondary targets, including guardian and splash damage.
      const scale = a.raid.damageScale.bind(a.raid)
      if (!cleave) a.raid.damageScale = (e, t, bypass) => e === a.raid.boss ? scale(e, t, bypass) : 0
      while (a.status === 'running') stepWorldBossArena(a, pilot(a))
      const out = finalizeWorldBossOutcome(a)
      const r = a.raid
      return { dps: out.totalDamage / out.durationSec, kills: out.hordeKills, duration: out.durationSec,
        triggers: [r.shieldBreaks, r.volleys, r.interrupts, r.starCoreBlasts][b.order - 1] }
    })
    console.info('CLEAVE', b.order, JSON.stringify(rows))
    expect(rows[0].kills).toBe(0)
    expect(rows[1].kills).toBeGreaterThan(0)
    expect(rows[1].triggers).toBeGreaterThan(rows[0].triggers)
    expect(rows[1].dps).toBeGreaterThan(rows[0].dps * 1.15)
  })
  describe('200 关实战计时', () => {
    const { s, plan } = profile(0, 'A')
    s.reincarnationCount = 1
    s.towerPeakWave = 200
    s.worldBoss = clearedGate({ ...s, reincarnationCount: 0 })
    s.worldBoss!.records.red_furnace_lord!.lifeSlain = false
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'wu_yong').sg
    s.starGuardians.activeSquad = ['wu_yong']
    const main = wornOriginals23(s)[0]
    const times = [0, 0]
    // Keep both full duels for every floor and add the transition time once.
    it.each(Array.from({ length: 200 }, (_, i) => i + 1))('旧关 %i 有匣与无匣都通关', floor => {
      const d = Math.ceil(floor / 50)
      s.realmIndex = d
      s.bestTowerWave = floor - 1
      s.relicStars[main.species] = main.stars = d
      main.enhance = 20 * d
      for (const i of [0, 1]) {
        s.reincarnationArtifacts = { owned: i ? { ten_thousand_swords_box: 1 } : {}, pendingChoices: [] }
        const a = runInkDuel(makeHordeSetup(s, plan, floor))
        expect(a.won, 'stage ' + floor + ' box ' + i).toBe(true)
        times[i] += a.ticks / ARENA_HZ
      }
      if (floor % 50 === 0) console.info('OLD', floor, times, times[1] / times[0])
    })
    afterAll(() => {
      const transition = 199 * .7
      expect(times[1] + transition).toBeLessThanOrEqual((times[0] + transition) * .4)
      expect(times[1] + transition).toBeLessThan(1200)
    })
  })
  describe.each([582, 585, 595, 600])('大乘新前沿 %i · 五兵形同域实战', stage => {
    describe.each(variants.slice(0, 5))('%s', (_, form) => {
      const rows = new Map<Build, number>()
      function damage(b: Build) {
        const { s, plan } = profile(7, b)
        s.bestTowerWave = s.towerPeakWave = stage - 1
        s.reincarnationCount = 3
        delete s.worldBoss
        if (b === 'D') {
          s.starGuardians = grantGuardianCopy(s.starGuardians!, 'bo_qing').sg
          s.starGuardians.activeSquad.push('bo_qing')
          for (const g of Object.values(s.starGuardians.owned)) {
            Object.assign(g, { rank: 11, natalGuLevel: 30, apertureCount: 9, engraveLevel: 60 })
          }
          s.reincarnationArtifacts = { owned: Object.fromEntries(REINCARNATION_ARTIFACTS.map(a => [a.id, 5])), pendingChoices: [] }
          s.daoMastery = { exp: {}, naturalTier: Object.fromEntries(DAO_IDS.map(id => [id, 7])) }
        }
        const setup = makeHordeSetup(s, { ...plan, form }, stage)
        expect(setup.budget!.spread).toBeLessThanOrEqual(5.8)
        expect(setup.artifacts?.oldDamage ?? 1).toBe(1)
        if (stage === 600) return referenceFight(setup).dps
        // Match domainBudget's 1e10 / 1e4 reference. Four full guardians
        // can execute a formation member on a shorter dummy during the sample.
        const hp = setup.player.attack * 1e6
        const arena = createArena({ ...setup, enemy: { ...setup.enemy, attack: 1, hp } })
        if(arena.exam) stepArena(arena)
        const roster = arena.enemies.slice()
        stepArena(arena, ARENA_HZ * 30-arena.tick)
        expect(roster.every(e => e.hp > 0)).toBe(true)
        return roster.reduce((n, e) => n + e.maxHp - e.hp, 0) / 30
      }
      it.each(builds)('实测构筑 %s', b => {
        const dps = damage(b)
        expect(dps).toBeGreaterThan(0)
        rows.set(b, dps)
      })
      afterAll(() => {
        const [a, b, c, d] = builds.map(key => rows.get(key)!)
        expect(b).toBeGreaterThan(a)
        expect(c).toBeGreaterThan(b)
        expect(d).toBeGreaterThan(c)
        expect(d / a).toBeLessThanOrEqual(5.8)
        console.info('CAP', stage, form, [a,b,c,d].map(n => n / a))
      })
    })
  })
})
