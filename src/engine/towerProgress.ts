import { ABYSS_BAND_SIZE, ABYSS_START } from '../data/abyss';
import { SOFT_CAPS } from '../data/balance';
import { ABYSS_TREASURE, TOWER_MILESTONES, type TowerMilestone } from '../data/towerMilestones';
import type { GameState } from '../types/game';
import { softcap } from './mathCurves';

const LAST_MORTAL_MILESTONE = ABYSS_START - 1;
const LAST_MILESTONE_INTERVAL = 5;

type TowerRecord = Pick<GameState, 'bestTowerWave' | 'abyssBestWave' | 'towerPeakWave'>;
type TowerTreasures = TowerRecord & Pick<GameState, 'towerRewardWave'>;

export function towerHistory(state: TowerRecord): number {
  return Math.max(state.towerPeakWave, state.bestTowerWave, state.abyssBestWave);
}

export function lastTowerMilestone(wave: number): number {
  if (wave <= LAST_MORTAL_MILESTONE) return Math.floor(wave / LAST_MILESTONE_INTERVAL) * LAST_MILESTONE_INTERVAL;
  return LAST_MORTAL_MILESTONE + abyssTreasureCount(wave) * ABYSS_BAND_SIZE;
}

function abyssTreasureCount(wave: number): number {
  return Math.max(0, Math.floor((wave - LAST_MORTAL_MILESTONE) / ABYSS_BAND_SIZE));
}

export function towerMilestoneAt(wave: number): TowerMilestone | undefined {
  if (!Number.isSafeInteger(wave) || wave < 5 || lastTowerMilestone(wave) !== wave) return;
  if (wave <= LAST_MORTAL_MILESTONE) return TOWER_MILESTONES[wave / LAST_MILESTONE_INTERVAL - 1];
  return { wave, ...ABYSS_TREASURE };
}

export function achievedTowerMilestone(state: TowerTreasures): number {
  return Math.max(lastTowerMilestone(towerHistory(state)), state.towerRewardWave);
}

export function nextTowerMilestone(achieved: number): TowerMilestone | undefined {
  return towerMilestoneAt(achieved + (achieved < LAST_MORTAL_MILESTONE ? LAST_MILESTONE_INTERVAL : ABYSS_BAND_SIZE));
}

export function towerPressure(wave: number) {
  const { threshold, exponent } = SOFT_CAPS.towerPressure;
  const compressed = softcap(wave, threshold, exponent);
  const weight = compressed / (1 + compressed / 180);
  return { qi: 1 + weight * .0026, spirit: 1 + weight * .0022, farm: 1 + weight * .0025, offline: 1 + weight * .0018 };
}

export function towerBenefits(state: TowerTreasures) {
  const peak = towerHistory(state);
  const achieved = achievedTowerMilestone(state);
  const pressure = towerPressure(peak);
  const { threshold, exponent } = SOFT_CAPS.towerSeals;
  const seals = softcap(abyssTreasureCount(achieved), threshold, exponent);
  return {
    peak, achieved, pressure,
    qiRate: pressure.qi * (achieved >= 20 ? 1.05 : 1),
    spiritRate: pressure.spirit * (achieved >= 40 ? 1.08 : 1),
    farmRate: pressure.farm * (achieved >= 30 ? 1.08 : 1),
    offlineRate: pressure.offline * (achieved >= 50 ? 1.06 : 1) * (achieved >= 60 ? 1.04 : 1)
      * (1 + seals / (1 + seals / 40) * .005),
    relicRate: (achieved >= 15 ? 1.15 : 1) * (achieved >= 45 ? 1.1 : 1),
    furnaceRate: achieved >= 35 ? 1.15 : 1,
    mutChance: (achieved >= 5 ? .1 : 0) + (achieved >= 55 ? .05 : 0),
    offlineHours: achieved >= 25 ? 2 : 0,
    rerolls: achieved >= 10 ? 1 : 0,
  };
}

export function towerTreasurePayout(paid: number, wave: number, ascended: boolean) {
  const through = lastTowerMilestone(wave);
  if (through <= paid) return null;
  const seals = abyssTreasureCount(through) - abyssTreasureCount(paid);
  const total = {
    through, stones: 0, dew: 0, essence: seals * ABYSS_TREASURE.essence,
    source: ascended ? seals * ABYSS_TREASURE.source : 0,
    count: seals,
  };
  for (const reward of TOWER_MILESTONES) {
    if (reward.wave <= paid || reward.wave > through) continue;
    total.stones += reward.stones ?? 0;
    total.dew += reward.dew ?? 0;
    total.essence += reward.essence ?? 0;
    total.count += 1;
  }
  return total;
}

export const FIRST_TOWER_CHRONICLE = 50;
const MORTAL_CHRONICLES = (LAST_MORTAL_MILESTONE - FIRST_TOWER_CHRONICLE) / LAST_MILESTONE_INTERVAL + 1;

export function towerChronicleCount(wave: number): number {
  const mortalEntries = Math.max(0, (Math.min(LAST_MORTAL_MILESTONE, lastTowerMilestone(wave)) - FIRST_TOWER_CHRONICLE)
    / LAST_MILESTONE_INTERVAL + 1);
  return mortalEntries + abyssTreasureCount(wave);
}

export function towerChronicleWave(index: number): number {
  if (index < MORTAL_CHRONICLES) return FIRST_TOWER_CHRONICLE + index * LAST_MILESTONE_INTERVAL;
  return LAST_MORTAL_MILESTONE + (index - MORTAL_CHRONICLES + 1) * ABYSS_BAND_SIZE;
}
