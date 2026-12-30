import { GRAND_DOMAINS } from '../data/grandTower';
import { GRAND_ABYSS_BAND_SIZE, MORTAL_GRAND_CAP, grandDomShape, grandStageHpBudget, toGrandStageRef } from '../data/grandTowerContract';
import { grandAbyssMultiplier } from '../data/abyss';
import { enhanceMultiplierFor } from './natalCraft/growth/training';
import { SPECIAL_TOWER_FLOORS, type SpecialTowerFloor, type TowerSegmentRule } from '../data/roguelike';
import { ABYSS_BAND_SIZE, ABYSS_START } from '../data/abyss';
import { SOFT_CAPS } from '../data/balance';
import { ABYSS_TREASURE, GRAND_TOWER_MILESTONES, TOWER_MILESTONES, type TowerMilestone } from '../data/towerMilestones';
import type { GameState } from '../types/game';
import { hyperbolic, softcap } from './mathCurves';

const LAST_MORTAL_MILESTONE = ABYSS_START - 1;
const LAST_MILESTONE_INTERVAL = 10;

export function mortalTowerVitality(wave: number) {
  const depth = Math.min(LAST_MORTAL_MILESTONE - 1, wave - 1);
  return 28 * 1.11 ** Math.min(depth, 29) * 1.135 ** Math.min(25, Math.max(0, depth - 29)) *
    1.14 ** Math.min(20, Math.max(0, depth - 54)) * 1.145 ** Math.max(0, depth - 74);
}

export function towerWaveVitality(wave: number, segment: TowerSegmentRule, special: SpecialTowerFloor | null) {
  const rawDepth = Math.max(0, wave - ABYSS_START);
  const rawBand = Math.floor(rawDepth / ABYSS_BAND_SIZE);
  const depth = rawDepth > 74 ? 74 + 60 * Math.log1p((rawDepth - 74) / 60) : rawDepth;
  const band = rawBand > 4 ? 4 + 8 * Math.log1p((rawBand - 4) / 8) : rawBand;
  const upper = segment.abyss ? 1.22 * Math.exp(.023 * depth + .14 * band) * (1 + .035 * segment.poisonResist) : 1;
  return mortalTowerVitality(wave) * upper * (special ? SPECIAL_TOWER_FLOORS[special].enemyVitality : 1);
}

const smoothKnee = (x: number, k: number) => (x + Math.hypot(x, k) - k) / 2;
const kneeSlope = (x: number, k: number) => .5 + .5 * x / Math.hypot(x, k);
const tailSlope = .147 - .098 * kneeSlope(136, 5) - .030 * kneeSlope(75, 7);

export function towerIncome(wave: number) {
  if (wave < 1) return 0;
  const d = Math.min(wave - 1, 174);
  const base = 177 * Math.exp(.147 * d - .098 * (smoothKnee(d - 38, 5) - smoothKnee(-38, 5)) -
    .030 * (smoothKnee(d - 99, 7) - smoothKnee(-99, 7)));
  return wave <= 175 ? base : base * (1 + 8 * hyperbolic(wave - 175, 8 / tailSlope));
}

export const towerBossWeight = (wave: number) => wave % 10 === 0 ? 1.22 : 1;

type Scale = Pick<GameState, 'grandTowerScale'>;
type TowerRecord = Pick<GameState, 'bestTowerWave' | 'abyssBestWave' | 'towerPeakWave'> & Scale;
const grand = (s?: Scale) => s?.grandTowerScale === 600;
const milestones = (s?: Scale) => grand(s) ? GRAND_TOWER_MILESTONES : TOWER_MILESTONES;
type TowerTreasures = TowerRecord & Pick<GameState, 'towerRewardWave'>;

export function towerHistory(state: TowerRecord): number {
  return Math.max(state.towerPeakWave, state.abyssBestWave);
}

export function lastTowerMilestone(wave: number, state?: Scale): number {
  if (grand(state)) return wave > MORTAL_GRAND_CAP
    ? MORTAL_GRAND_CAP + abyssTreasureCount(wave, state) * GRAND_ABYSS_BAND_SIZE
    : GRAND_TOWER_MILESTONES.filter(m => m.wave <= wave).at(-1)?.wave ?? 0;
  if (wave <= LAST_MORTAL_MILESTONE) return Math.floor(wave / LAST_MILESTONE_INTERVAL) * LAST_MILESTONE_INTERVAL;
  return LAST_MORTAL_MILESTONE + abyssTreasureCount(wave) * ABYSS_BAND_SIZE;
}

function abyssTreasureCount(wave: number, state?: Scale): number {
  if (grand(state)) return Math.max(0, Math.floor((wave - MORTAL_GRAND_CAP) / GRAND_ABYSS_BAND_SIZE));
  return Math.max(0, Math.floor((wave - LAST_MORTAL_MILESTONE) / ABYSS_BAND_SIZE));
}

export function towerMilestoneAt(wave: number, state?: Scale): TowerMilestone | undefined {
  if (grand(state)) return wave > MORTAL_GRAND_CAP && lastTowerMilestone(wave, state) === wave
    ? { wave, ...ABYSS_TREASURE } : GRAND_TOWER_MILESTONES.find(m => m.wave === wave);
  if (!Number.isSafeInteger(wave) || wave < LAST_MILESTONE_INTERVAL || lastTowerMilestone(wave) !== wave) return;
  if (wave <= LAST_MORTAL_MILESTONE) return TOWER_MILESTONES[wave / LAST_MILESTONE_INTERVAL - 1];
  return { wave, ...ABYSS_TREASURE };
}

export function achievedTowerMilestone(state: TowerTreasures): number {
  return Math.max(lastTowerMilestone(towerHistory(state), state), lastTowerMilestone(state.towerRewardWave, state));
}

export function nextTowerMilestone(achieved: number, state?: Scale): TowerMilestone | undefined {
  if (grand(state)) return GRAND_TOWER_MILESTONES.find(m => m.wave > achieved) ??
    towerMilestoneAt(lastTowerMilestone(achieved, state) + GRAND_ABYSS_BAND_SIZE, state);
  return towerMilestoneAt(lastTowerMilestone(achieved) + (achieved < LAST_MORTAL_MILESTONE ? LAST_MILESTONE_INTERVAL : ABYSS_BAND_SIZE));
}

export function towerPressure(wave: number) {
  const { threshold, exponent } = SOFT_CAPS.towerPressure;
  const compressed = softcap(wave, threshold, exponent);
  const weight = compressed / (1 + compressed / 180);
  return { qi: 1 + weight * .0026, spirit: 1 + weight * .0022, farm: 1 + weight * .0025, offline: 1 + weight * .0018 };
}

export function towerBenefits(state: TowerTreasures) {
  const peak = towerHistory(state);
  const through = achievedTowerMilestone(state);
  const achieved = grand(state) ? GRAND_TOWER_MILESTONES.filter(m => m.wave <= through).at(-1)?.legacyId ?? 0 : through;
  const pressure = towerPressure(peak);
  const { threshold, exponent } = SOFT_CAPS.towerSeals;
  const seals = softcap(abyssTreasureCount(through, state), threshold, exponent);
  return {
    peak, achieved: through, pressure,
    qiRate: (grand(state) ? 1.003 ** Math.min(state.bestTowerWave, MORTAL_GRAND_CAP) : pressure.qi) * (achieved >= 20 ? 1.05 : 1),
    spiritRate: pressure.spirit * (achieved >= 60 ? 1.08 : 1),
    farmRate: pressure.farm * (achieved >= 40 ? 1.08 : 1),
    offlineRate: pressure.offline * (achieved >= 80 ? 1.06 : 1) * (achieved >= 100 ? 1.04 : 1)
      * (1 + seals / (1 + seals / 40) * .005),
    relicRate: (achieved >= 20 ? 1.15 : 1) * (achieved >= 70 ? 1.1 : 1),
    furnaceRate: achieved >= 50 ? 1.15 : 1,
    mutChance: (achieved >= 10 ? .1 : 0) + (achieved >= 90 ? .05 : 0),
    offlineHours: achieved >= 30 ? 2 : 0,
    rerolls: achieved >= 10 ? 1 : 0,
  };
}

export function towerTreasurePayout(paid: number, wave: number, ascended: boolean, state?: Scale) {
  const through = lastTowerMilestone(wave, state);
  if (through <= paid) return null;
  const seals = abyssTreasureCount(through, state) - abyssTreasureCount(paid, state);
  const total = {
    through, stones: 0, dew: 0, essence: seals * ABYSS_TREASURE.essence,
    source: ascended ? seals * ABYSS_TREASURE.source : 0,
    count: seals,
  };
  for (const reward of milestones(state)) {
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

export function towerChronicleCount(wave: number, state?: Scale): number {
  if (grand(state)) return GRAND_TOWER_MILESTONES.filter(m => m.legacyId >= FIRST_TOWER_CHRONICLE && m.wave <= wave).length +
    abyssTreasureCount(wave, state);
  const mortalEntries = Math.max(0, (Math.min(LAST_MORTAL_MILESTONE, lastTowerMilestone(wave)) - FIRST_TOWER_CHRONICLE)
    / LAST_MILESTONE_INTERVAL + 1);
  return mortalEntries + abyssTreasureCount(wave);
}

export function towerChronicleWave(index: number, state?: Scale): number {
  if (grand(state)) return GRAND_TOWER_MILESTONES.filter(m => m.legacyId >= FIRST_TOWER_CHRONICLE)[index]?.wave ??
    MORTAL_GRAND_CAP + (index - MORTAL_CHRONICLES + 1) * GRAND_ABYSS_BAND_SIZE;
  if (index < MORTAL_CHRONICLES) return FIRST_TOWER_CHRONICLE + index * LAST_MILESTONE_INTERVAL;
  return LAST_MORTAL_MILESTONE + (index - MORTAL_CHRONICLES + 1) * ABYSS_BAND_SIZE;
}

export function grandStageBudget(stage: number, entryDps: number) {
  const { domain, slot, abyss } = toGrandStageRef(stage);
  const plan = GRAND_DOMAINS[domain - 1];
  let shape = grandDomShape(slot);
  if (plan && domain >= 6 && slot > 36) {
    const start = grandDomShape(36);
    const ratio = enhanceMultiplierFor(plan.endLevel) / enhanceMultiplierFor(plan.startLevel);
    const t = Math.log(grandDomShape(Math.min(slot, 49)) / start) / Math.log(grandDomShape(49) / start);
    shape = start * ratio ** t * (slot === 50 ? grandDomShape(50) / grandDomShape(49) : 1);
  }
  const required = entryDps / 1.65 * shape * (abyss ? grandAbyssMultiplier(stage) : 1);
  return { required, hp: required * grandStageHpBudget(slot) };
}
