import { expect, it } from 'vitest';
import { MERIDIAN_NODES } from '../data/meridians';
import { REALMS } from '../data/realms';
import { TALENT_NODES } from '../data/talents';
import type { GameState } from '../types/game';
import { lightConstellation, setConstellationActive } from './constellationEngine';
import { computeDerivedStats } from './modifierEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { unlockTalent } from './talentEngine';
import { advanceLivingTower, towerProbe } from './towerAutoEngine';
import { autoSetup } from './towerFusion';
import { ARENA_LIMIT, runInkDuel } from './towerInk';
import { LAST_RANK_SEAL, passage, RETRY_BUDGET } from './towerPassage';

// A mature synthetic inventory, not a supplied attack value. Even the
// constellation allocation must pass the original point and prerequisite gates.
function summit(wave: number) {
  const equipment = {
    weapon: 'relic_taichu_edge', armor: 'relic_shennian_armor', artifact: 'relic_heaven_drum',
    ornament: 'relic_shennian_mask', natal: 'relic_roaring_sword',
  };
  const items = Object.values(equipment);
  const levels = (list: string[], n: number) => Object.fromEntries(list.map((id) => [id, n]));
  const manuals = ['tech_qingyun_sword', 'tech_sword_rain_intent', 'tech_jade_dragon', 'tech_immortal_blade'];
  const seals: GameState['activeSingularities'] = ['gear_soul', 'meridian_innate', 'talent_sovereign', 'sect_court', 'cave_world'];
  const tiers = { gear_soul: 7, meridian_innate: 4, sect_court: 7, talent_sovereign: 4, cave_world: 4 };
  const powers = ['wall_word', 'double_pupil', 'thunder_reprise', 'life_guard'];
  const state = createInitialState(812);
  const s: GameState = {
    ...state, realmIndex: 11, ascensionCount: 6, reincarnationCount: 7, immortalRank: 5,
    goldenCoreGrade: 1, tribulationFoundation: 22, spirit: 32001, spiritStones: 250000, bodyTemperExp: 10000000,
    lifeDoctrine: 'polymath', activeSchoolId: 'qingyun', schoolRank: 6, talentPoints: 96, talentPointsEarned: 96,
    unlockedMeridians: MERIDIAN_NODES.map((node) => node.id), meridianFlowFocus: 'sword',
    daoUpgrades: { dao_sword_mult: 5 }, daoTiers: tiers, everDaoTiers: tiers,
    activeSingularities: seals, everAwakenedSingularities: seals, awakenedSingularities: seals,
    unlockedSystems: [...new Set([...state.unlockedSystems, ...REALMS[11].unlocksSystems])],
    towerInk: { ...state.towerInk, started: true }, towerRewardWave: 100 + 15 * Math.floor((wave - 101) / 15),
    bestTowerWave: wave - 1, towerPeakWave: wave - 1, abyssBestWave: wave - 1,
    swordVaultLevel: 26, leylineLevel: 20, starDustLevel: 20, immortalTalents: { immortal_vigor: 20, fourth_heaven: 1 },
    equippedBySlot: equipment, equippedRelics: items, ownedRelics: items, historicalRelics: items,
    relicSpiritExp: levels(items, 15000), relicStars: levels(items, 5), relicRefineLevels: levels(items, 10),
    natalWeaponId: equipment.natal, weaponForgeTier: { [equipment.natal]: 3 },
    swordGrimoire: ['lake', 'echo', 'heart'], equippedGrimoire: ['lake', 'echo', 'heart'],
    tamedSwordSpirits: ['thunder', 'blood'], boundSwordSpirits: { [equipment.natal]: 'blood', [equipment.weapon]: 'thunder' },
    swordTrials: { ...state.swordTrials, tombCleared: 6, thunderProof: true, nineThunderRelics: [equipment.natal] },
    trials: { ...state.trials, completed: ['no_pills'] }, equippedTechniques: manuals, unlockedTechniques: manuals,
    historicalTechniques: manuals, techniqueStars: levels(manuals, 5), techniqueRefineLevels: levels(manuals, 10),
    mainTechniqueId: manuals[0], techniqueMasteryExp: levels(manuals, 2000), learnedLaws: powers, equippedLaws: powers,
  };
  for (const branch of ['path', 'sword', 'body', 'thunder']) {
    for (const node of TALENT_NODES.filter((node) => node.branch === branch)) {
      for (let i = 0; i < node.maxRank; i++) {
        const patch = unlockTalent(s, node.id);
        if (!patch || patch.talentPoints < 12) break;
        Object.assign(s, patch);
      }
    }
  }
  for (const id of ['qisha', 'ziwei', 'tianfu', 'pojun'] as const) {
    Object.assign(s, lightConstellation(s, id));
    Object.assign(s, setConstellationActive(s, id, true));
  }
  return s;
}

it('山外峰仍需亲赴，同敌同装换招有解，既不改血量也不延时', () => {
  const s = parseSave(serializeSave(summit(1000), 812), 812)!;
  expect(s.activeConstellations).toHaveLength(4);
  const strong = autoSetup(s, { ...s.towerInk, form: 'thunder', stance: 'B' }, 1000);
  const weak = autoSetup(s, { ...s.towerInk, form: 'star', stance: 'A' }, 1000);
  expect(strong.enemy.hp).toBe(465709042743);
  expect(weak.enemy).toEqual(strong.enemy);
  expect(runInkDuel(strong).won).toBe(true);
  expect(runInkDuel(weak)).toMatchObject({ won: false, reason: 'timeout', ticks: ARENA_LIMIT });
  const stop = advanceLivingTower(s, 500, computeDerivedStats(s));
  expect(stop.towerAuto?.blockedBossWave).toBe(1000);
  expect(stop.towerInk).toMatchObject({ seen: [], conquered: [], momentum: 1800 });
});

it('五仙尊原估阻不变；旧法漏算的高阶巡王须以实战纠正，不冒领亲临或回头重发', () => {
  const s = summit(995);
  const stats = computeDerivedStats(s);
  const old = { ...s, towerInk: { ...s.towerInk, started: false } };
  expect(LAST_RANK_SEAL).toBe(175);
  for (const wave of [5, 10, 50, 100, 115, 130, 145, 160, 175]) {
    const baseline = towerProbe(old, stats, wave);
    expect(towerProbe(s, stats, wave).required).toBeCloseTo(baseline.required * 1.15, 5);
  }
  const probe = towerProbe(s, stats, 995);
  expect(probe.ratio).toBeLessThan(1);
  expect(passage(s, s.towerInk, stats, 995, probe.ratio, 12, ARENA_LIMIT - 1)).toMatchObject({
    deferred: true, allowed: false, waiting: false,
  });
  expect(RETRY_BUDGET).toBe(86400);
  const path = passage(s, s.towerInk, stats, 995, probe.ratio, 12);
  expect(path.allowed).toBe(true);
  expect(path.simulatedTicks).toBeGreaterThan(0);
  const route = { ...s, ...advanceLivingTower(s, 600, stats) };
  expect(route.bestTowerWave).toBe(999);
  expect(route.towerInk.seen).toEqual([]);
  expect(route.towerInk.conquered).toEqual([]);
  expect(route.towerManualFirstClears).toEqual([]);
  const repeated = { ...route, ...advanceLivingTower(route, 0, computeDerivedStats(route)) };
  expect(repeated.immortalSource).toBe(route.immortalSource);
  expect(repeated.spiritStones).toBe(route.spiritStones);
  expect(repeated.bestTowerWave).toBe(route.bestTowerWave);
});
