import assert from 'node:assert/strict';
import { createInitialState, parseSave, serializeSave } from './src/engine/saveEngine';
import { REALMS } from './src/data/realms';
import { cultivationGoal } from './src/engine/attentionEngine';
import type { GameState } from './src/types/game';

const now = Date.UTC(2026, 4, 29, 12);
const bamboo = 'relic_wooden_sword';
const blade = 'relic_iron_cleaver';
const meridians = ['dantian', 'qi_1', 'qi_2', 'sword_1', 'sword_2', 'spirit_1', 'spirit_2', 'small_cycle'];
function at(realmIndex = 1) {
  const game = createInitialState(now);
  Object.assign(game, {
    realmIndex, unlockedSystems: [...REALMS[realmIndex].unlocksSystems],
    sceneIntrosSeen: [...REALMS[realmIndex].unlocksSystems],
    soundEnabled: false, logs: [], mainQuest: {meditate:'claimed'}
  });
  game.towerAuto.enabled = false;
  return game;
}
function addBlade(game: GameState) {
  game.ownedRelics.push(blade);
  game.historicalRelics.push(blade);
  game.relicStars[blade] = 1;
  game.relicSpiritExp[blade] = 0;
  return game;
}
function serial(game: GameState) {
  const raw = serializeSave(game, now);
  const rt = parseSave(raw, now);
  assert.equal(rt?.schemaVersion,21);
  assert.equal(rt.realmIndex, game.realmIndex);
  assert.equal(rt.equippedBySlot.weapon,bamboo);
  assert.deepEqual(rt.ownedRelics,game.ownedRelics);
  return raw;
}
export function generate() {
  const tribulation = Object.assign(at(), {
    realmSubStage: 2, qi: 9000, spirit: 120, spiritStones: 270,
    unlockedMeridians: [...meridians], bestTowerWave: 5, towerPeakWave: 5, imprintedSweepWave: 5
  });
  assert(cultivationGoal(tribulation).ready);
  const equipment = Object.assign(addBlade(at()), {qi: 1200, spirit: 120, spiritStones: 300});
  const frontier = Object.assign(addBlade(at()), {
    qi: 2700, spirit: 120, spiritStones: 300, unlockedMeridians: [...meridians],
    bestTowerWave: 4, towerPeakWave: 4
  });
  frontier.towerInk.auto = false;
  return {now, records:{equipment:serial(equipment),frontier:serial(frontier),tribulation:serial(tribulation)}, extras:{},chapters:[],tasks:[]};
}
