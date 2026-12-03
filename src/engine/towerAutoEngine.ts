import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { getTowerSegment, specialTowerFloor, type TowerSegmentRule } from '../data/roguelike';
import type { GameState, TowerAutoState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { calamityModifiers } from './karmaEngine';
import { immortalProtection } from './ascensionEngine';
import { talentPointGrant, towerTalentMilestones } from './talentEngine';
import { towerWaveVitality, towerBossWeight } from './towerProgress';

const FARM_ROUND_SEC = 15;
const HERB_ID = 'green_spirit_grass';

const pushLoot = (wave: number) => ({ spiritStones: 8 + wave * 2, relicEssence: 1 + Math.floor(wave * .22), herbs: 0 });
const farmLoot = (wave: number) => ({ spiritStones: 10 + wave * 2, relicEssence: 2 + Math.floor(wave * .45), herbs: 1 / 3 });
const pushSeconds = (wave: number) => wave % TOWER_BOSS_INTERVAL === 0 ? 12 : 8;

export function towerAutoRates(state: GameState) {
  const { enabled, mode, currentWave } = state.towerAuto;
  if (!enabled || state.bestTowerWave < 1 || !state.unlockedSystems.includes('combat')) return { stones: 0, essence: 0, herbs: 0 };
  const wave = mode === 'farm' ? currentWave : Math.max(currentWave, state.bestTowerWave + 1);
  const seconds = mode === 'farm' ? FARM_ROUND_SEC : pushSeconds(wave);
  const loot = mode === 'farm' ? farmLoot(wave) : pushLoot(wave);
  return { stones: loot.spiritStones / seconds, essence: loot.relicEssence / seconds, herbs: loot.herbs / seconds };
}

export function towerChallengeLabel(wave: number) {
  return `亲临破关 · 第 ${wave} 层${wave % TOWER_BOSS_INTERVAL === 0 ? '妖王' : ''}`;
}

export function retryTowerPush(auto: TowerAutoState, wave: number): TowerAutoState {
  return { ...auto, enabled: true, mode: 'push', currentWave: wave, blockedBossWave: null, progressSec: 0 };
}

export function followManualTowerClear(auto: TowerAutoState, wave: number): TowerAutoState {
  if (auto.blockedBossWave !== null && wave >= auto.blockedBossWave) return retryTowerPush(auto, wave + 1);
  if (auto.mode === 'push' && wave >= auto.currentWave) return { ...auto, currentWave: wave + 1, progressSec: 0 };
  return auto;
}

function waveRequiredPower(wave: number, segment: TowerSegmentRule) {
  const boss = wave % TOWER_BOSS_INTERVAL === 0;
  return towerWaveVitality(wave, segment, specialTowerFloor(wave)) * (boss ? .65 * towerBossWeight(wave) : .24);
}

function combatPower(stats: DerivedStats, wave: number, segment: TowerSegmentRule, healthFactor: number) {
  const { armorReduction, poisonResist } = segment;
  const base = stats.swordDamage * stats.swordAttackSpeed * (1 + stats.critChance * (stats.critMultiplier - 1));
  const dps = base * stats.swordCount ** .72;
  const form = stats.combatForm.id;
  const output = form === 'thunder_cast' ? dps * stats.thunderDamageMultiplier * .96
    : form === 'venom_aura' ? dps * stats.poisonDamageMultiplier * (1 - poisonResist) * .64
    : form === 'orbit_array' ? Math.max(dps * .67, stats.caveLaserDps * .38)
    : dps * (1 - armorReduction);
  const bossFactor = wave % 10 === 0 ? .72 : wave % TOWER_BOSS_INTERVAL === 0 ? .78 : 1;
  return (output + stats.sectFormationDps + (form === 'orbit_array' ? 0 : stats.caveLaserDps * .45)) *
    healthFactor * bossFactor;
}

export function advanceTowerAuto(state: GameState, seconds: number, stats: DerivedStats): Partial<GameState> {
  const auto = state.towerAuto;
  if (!auto.enabled || state.bestTowerWave < 1 || !state.unlockedSystems.includes('combat')) return {};

  let bestTowerWave = state.bestTowerWave;
  let { mode, currentWave, blockedBossWave, progressSec, bankedLoot } = auto;
  if (mode === 'push') currentWave = Math.max(currentWave, bestTowerWave + 1);
  const earned = { spiritStones: 0, relicEssence: 0, herbs: 0 };
  const hp = (150 + state.realmIndex * 33) * stats.playerHealthMultiplier * immortalProtection(state);
  const healthFactor = Math.sqrt(hp / 150);
  const enemyHp = calamityModifiers(state.calamityLevel).enemyHp;

  const previousFarmProgress = mode === 'farm' ? progressSec : 0;
  progressSec += seconds;
  while (mode === 'push') {
    const duration = pushSeconds(currentWave);
    if (progressSec < duration) break;
    progressSec -= duration;
    const segment = getTowerSegment(currentWave);
    if (combatPower(stats, currentWave, segment, healthFactor) < waveRequiredPower(currentWave, segment) * enemyHp) {
      mode = 'farm';
      blockedBossWave = currentWave;
      currentWave = Math.max(1, currentWave - 1);
      break;
    }
    bankedLoot = pushLoot(currentWave);
    earned.spiritStones += bankedLoot.spiritStones;
    earned.relicEssence += bankedLoot.relicEssence;
    bestTowerWave = currentWave++;
  }
  if (mode === 'farm') {
    // Carry a three-round cycle so short ticks and offline batches grant the same herb.
    const rounds = Math.floor(progressSec / FARM_ROUND_SEC) - Math.floor(previousFarmProgress / FARM_ROUND_SEC);
    if (rounds > 0) {
      const herbs = Math.floor(progressSec / (3 * FARM_ROUND_SEC));
      bankedLoot = {
        ...farmLoot(currentWave),
        herbs: Math.floor(progressSec / FARM_ROUND_SEC) % 3 === 0 ? 1 : 0,
      };
      earned.spiritStones += bankedLoot.spiritStones * rounds;
      earned.relicEssence += bankedLoot.relicEssence * rounds;
      earned.herbs += herbs;
      progressSec %= 3 * FARM_ROUND_SEC;
    }
  }

  return {
    towerAuto: { ...auto, mode, currentWave, blockedBossWave, progressSec, bankedLoot },
    ...(bestTowerWave > state.bestTowerWave ? {
      bestTowerWave,
      ...talentPointGrant(state, towerTalentMilestones(bestTowerWave) - towerTalentMilestones(state.bestTowerWave)),
    } : {}),
    ...(earned.spiritStones ? {
      spiritStones: state.spiritStones + earned.spiritStones,
      relicEssence: state.relicEssence + earned.relicEssence,
    } : {}),
    ...(earned.herbs ? {
      herbs: { ...state.herbs, [HERB_ID]: (state.herbs[HERB_ID] ?? 0) + earned.herbs },
      discoveredCodex: [...new Set([...state.discoveredCodex, HERB_MAP[HERB_ID].codexId])],
    } : {}),
  };
}
