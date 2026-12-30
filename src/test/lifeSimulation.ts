import { REALMS } from '../data/realms';
import { MERIDIAN_NODES } from '../data/meridians';
import { evaluateGameCave } from '../engine/caveGrid';
import { CombatEngine } from '../engine/combat/CombatEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState } from '../engine/saveEngine';
import { TRIBULATION_GUARD_WINDOW } from '../engine/tribulationEngine';
import { useGameStore } from '../store/useGameStore';
import type { CombatHudSnapshot } from '../types/combat';
import { chooseOpeningBoons, createCombatTestEnvironment, seedCombatRandom } from './combatHarness';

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
  for (let frame = 0; frame < 60 * 110 && !duel.getHud().result; frame++) {
    const angle = frame / 117;
    duel.setPointerTarget({ x: 470 + 250 * Math.cos(angle), y: 260 + 150 * Math.sin(angle) });
    if (frame % 48 === 0) { duel.castUltimate(); duel.triggerDash(); }
    if (frame % 63 === 0) duel.castStyleSkill();
    if (frame % 68 === 0) duel.triggerParry();
    duel.step();
  }
  return duel.getHud().result;
}

export function simulateFirstFoundation(seed: number) {
  const { canvas, frame } = createCombatTestEnvironment();
  seedCombatRandom(seed);
  useGameStore.setState(createInitialState(seed));
  const milestones = [0];
  let hud: CombatHudSnapshot | undefined;
  let stats = computeDerivedStats(get());
  const engine = new CombatEngine(canvas, {
    getStats: () => stats, getToxicity: () => 0, screenShakeEnabled: () => false,
    getProfile: () => ({
      archetypes: ['sword'], realmIndex: get().realmIndex, spirit: get().spirit, spiritStones: get().spiritStones,
      manualFirstClears: get().towerManualFirstClears,
    }),
    spendEncounterStones: (cost) => get().spendEncounterStones(cost),
    onHudUpdate: (snapshot) => { hud = snapshot; },
    onRunEnd: (wave, loot) => get().recordCombatProgress(wave, loot),
    onWaveClear: (wave, loot, manual) => get().recordCombatProgress(wave, loot, manual),
    onBossDefeat: (wave, manual, doubleBreak) => get().recordTowerBossDefeat(wave, manual, doubleBreak),
  });

  let seconds = 0;
  for (let i = 0; i < 30 * 2400 && get().realmIndex < 2; i++) {
    seconds = i / 30;
    if (i % 3 === 0 && get().tribulation) {
      const trial = get().tribulation!;
      if (trial.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW && !trial.guard) {
        get().guardTribulation(trial.relicCharges ? 'relic' : 'spirit');
      }
      get().tick(.1);
    }
    if (i % 30 === 0) {
      const state = get();
      if (!state.tribulation) state.tick(1);
      if (state.realmIndex !== milestones.length - 1) milestones.push(seconds);
      if (state.realmCelebration) state.dismissRealmCelebration();
      for (const node of meridians) {
        if (node.id !== 'mingmen' && (state.realmIndex > 0 || node.qiCost <= REALMS[0].qiCap)) state.unlockMeridian(node.id);
      }
      if (get().bestTowerWave > get().imprintedSweepWave) state.imprintBestWave();
      const goal = REALMS[state.realmIndex].breakthroughReq.minTowerWave!;
      if (hud?.running && get().bestTowerWave >= goal) engine.stopRun();
      if (!hud?.running && get().bestTowerWave < goal && get().unlockedMeridians.includes('sword_1')) {
        engine.startRun(Math.floor(get().bestTowerWave / 5) * 5 + 1);
        chooseOpeningBoons(engine, () => hud);
      }
      if (!hud?.running && !state.tribulation) get().attemptBreakthrough();
      stats = computeDerivedStats(get());
    }
    if (hud?.running) {
      const angle = i / 160 * Math.PI * 2;
      engine.setCursorTarget({ x: 400 + 185 * Math.cos(angle), y: 240 + 128 * Math.sin(angle) });
      engine.castUltimate();
      frame();
    }
  }
  engine.destroy();
  return { milestones: [...milestones, seconds], state: get(), cave: evaluateGameCave(get()) };
}
