import { REALMS } from '../data/realms';
import { MERIDIAN_NODES } from '../data/meridians';
import { evaluateGameCave } from '../engine/caveGrid';
import { CombatEngine } from '../engine/combat/CombatEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState } from '../engine/saveEngine';
import { TRIBULATION_GUARD_WINDOW } from '../engine/tribulationEngine';
import { useGameStore } from '../store/useGameStore';
import type { CombatHudSnapshot } from '../types/combat';
import { createCombatTestEnvironment, seedCombatRandom } from './combatHarness';

const get = useGameStore.getState;
const meridians = MERIDIAN_NODES.filter((node) => node.parents.length > 0);

export const CAVE_LOOP = [
  [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'], [0, 2, 'pill_furnace_node'], [0, 3, 'meditation_mat'],
  [1, 3, 'sword_pool'], [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'], [2, 1, 'pill_furnace_node'],
  [2, 0, 'meditation_mat'], [1, 0, 'sword_pool'],
] as const;


export function fightMirror() {
  const duel = get().createCultivationDuel('mirror');
  if (!duel) return null;
  duel.setAssist(true);
  for (let frame = 0; frame < 60 * 110 && !duel.getHud().result; frame++) {
    duel.step();
    if (duel.getHud().dashCooldown < .02) duel.triggerDash();
  }
  return duel.getHud().result;
}

export function simulateFirstLife(seed: number, layout: readonly (readonly [number, number, string])[] = CAVE_LOOP, stopAtRealm = 5) {
  const { canvas, frame } = createCombatTestEnvironment();
  seedCombatRandom(seed);
  useGameStore.setState(createInitialState(seed));
  const milestones = [0];
  let starterCave: ReturnType<typeof get>['caveGrid'] | undefined;
  let hud: CombatHudSnapshot | undefined;
  let plannedRelic = '';
  let stats = computeDerivedStats(get());
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => get().pillToxicity, screenShakeEnabled: () => false,
    getProfile: () => ({
      archetypes: ['sword'], realmIndex: get().realmIndex, spirit: get().spirit, spiritStones: get().spiritStones,
    }),
    spendEncounterStones: (cost) => get().spendEncounterStones(cost),
    onHudUpdate: (snapshot) => { hud = snapshot; },
    onRunEnd: (wave, loot) => get().recordCombatProgress(wave, loot),
    onWaveClear: (wave, loot) => get().recordCombatProgress(wave, loot),
    onBossDefeat: (wave) => get().recordTowerBossDefeat(wave),
  });
  engine.setControlMode('auto_pilot');

  for (let i = 0; i < 30 * 1800 && get().realmIndex < stopAtRealm; i++) {
    if (i % 3 === 0) {
      get().tick(.1);
      if (get().realmIndex !== milestones.length - 1) {
        milestones.push(i / 30);
        if (get().realmIndex === 2) starterCave = get().caveGrid;
      }
      const trial = get().tribulation;
      if (trial && trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges > 0 ? 'relic' : 'spirit');
      }
    }
    if (i % 30 === 0) {
      const state = get();
      if (state.tribulationResult) state.dismissTribulationResult();
      if (state.realmCelebration) state.dismissRealmCelebration();
      for (const node of meridians) state.unlockMeridian(node.id);
      if (state.realmIndex >= 2) {
        const position = layout.find(([row, col]) => !state.caveGrid[row][col].buildingId);
        if (position) {
          const [row, col, building] = position;
          state.selectBuilding(building);
          state.clickCaveCell(row, col);
        }
        const equip = ['relic_shennian_sword', 'relic_roaring_sword', 'relic_iron_cleaver', 'relic_cloud_sword', 'relic_silk_sword'].find((id) => get().ownedRelics.includes(id));
        if (equip && equip !== plannedRelic) {
          if (plannedRelic) state.toggleEquipRelic(plannedRelic);
          state.toggleEquipRelic(equip);
          plannedRelic = equip;
        }
      }
      if (state.realmIndex === 4) {
        state.unlockTechnique('tech_sword_rain_intent');
        state.unlockTechnique('tech_ember_script');
        if (!get().equippedTechniques.includes('tech_sword_rain_intent')) get().toggleEquipTechnique('tech_sword_rain_intent');
      }
      const goal = REALMS[state.realmIndex].breakthroughReq.minTowerWave ?? 2;
      if (hud?.running && state.bestTowerWave >= goal) engine.stopRun();
      if (!hud?.running && state.bestTowerWave < goal && get().unlockedMeridians.includes('sword_1')) {
        engine.startRun(Math.floor(state.bestTowerWave / 5) * 5 + 1);
      }
      state.setMeridianFlowFocus(hud?.running ? 'sword' : 'qi');
      if (!hud?.running && state.attemptBreakthrough() === 'mirror') fightMirror();
    }
    if (i % 5 === 0) stats = computeDerivedStats(get());
    frame();
  }
  engine.destroy();
  return { milestones, starterCave, reached: get().realmIndex, tower: get().bestTowerWave, grade: get().goldenCoreGrade, cave: evaluateGameCave(get()) };
}

