import { rankGateWave } from '../../data/heartDemon';
import { ABYSS_START } from '../../data/abyss';
import { COMBAT_FORMS } from './combatForm';
import { pickWeighted } from '../../utils/random';
import { TOWER_BOSS_INTERVAL, WISH_WEIGHT } from '../../data/gacha';
import { BOON_MAP, ENCOUNTERS, getTowerSegment, ROGUELIKE_BOONS } from '../../data/roguelike';
import type { TowerSegmentRule } from '../../data/roguelike';
import type { TowerEventOffer } from '../../data/towerEvents';
import type { ArchetypeTag } from '../../types/game';
import type { CombatProfile, EncounterChoice, EncounterReward, RoguelikeBoon } from '../../types/combat';

export function isFirstTowerBoss(wave: number, receipts: readonly number[]) {
  return wave > 0 && wave % TOWER_BOSS_INTERVAL === 0 && !receipts.includes(wave);
}

export function towerWorldLimit(ascended: boolean, rank: number) {
  return ascended ? rank >= 5 ? Infinity : rankGateWave(rank + 1) : ABYSS_START - 1;
}

export function towerWorldLimitHint(worldLimit: number) {
  return worldLimit < ABYSS_START
    ? '凡间锁妖塔已登顶第 100 层，前往【兵解与飞升】踏入无尽混沌深渊'
    : `当前仙阶封顶第 ${worldLimit} 层，击败守关仙尊解锁下一深渊域`;
}

const RARITY_WEIGHT = { common: 1, rare: .85, epic: .62, mythic: .35 };

function matchesFormPool(boon: RoguelikeBoon, profile: CombatProfile) {
  if (!boon.form || boon.form === profile.combatForm) return true;
  // Sword and heavy melee share a school tag but their exclusive tricks do not.
  return boon.archetype !== 'sword' && profile.archetypes.includes(boon.archetype);
}

export function rollBoonChoices(
  wave: number,
  profile: CombatProfile,
  taken: readonly RoguelikeBoon[],
  random = Math.random,
): RoguelikeBoon[] {
  const pool = ROGUELIKE_BOONS.filter((boon) => wave >= (boon.minWave ?? 1) && matchesFormPool(boon, profile) && !taken.some(({ id }) => id === boon.id));
  const choices: RoguelikeBoon[] = [];
  while (choices.length < 3 && pool.length > 0) {
    const weights = pool.map((boon) => {
      const matching = profile.archetypes.filter((tag) => tag !== 'universal' && tag === boon.archetype).length;
      return RARITY_WEIGHT[boon.rarity] * (1 + Math.min(3, matching) * .15) *
        (boon.archetype === profile.wishArchetype ? WISH_WEIGHT : 1);
    });
    let ticket = random() * weights.reduce((sum, weight) => sum + weight, 0);
    const index = weights.findIndex((weight) => (ticket -= weight) < 0);
    choices.push(...pool.splice(index < 0 ? pool.length - 1 : index, 1));
  }
  return choices;
}

export function hasRerollChoice(wave: number, profile: CombatProfile, taken: readonly RoguelikeBoon[], shown: readonly RoguelikeBoon[]): boolean {
  return shown.length > 0 && ROGUELIKE_BOONS.some((boon) => wave >= (boon.minWave ?? 1) &&
    matchesFormPool(boon, profile) && !taken.includes(boon) && !shown.includes(boon));
}

export function rollEncounter(wave: number, seen: ReadonlySet<string>, random = Math.random, wish?: ArchetypeTag | null) {
  const pool = ENCOUNTERS.filter((event) => wave >= event.minWave && !seen.has(event.id));
  return pool.length ? pickWeighted(pool, (event) => event.archetype === wish ? WISH_WEIGHT : 1, random) : null;
}

export function encounterLock(choice: EncounterChoice, profile: Pick<CombatProfile, 'realmIndex' | 'spirit' | 'spiritStones'>): string | null {
  if (profile.realmIndex < (choice.realmMin ?? 0)) {
    return choice.realmMin === 2 ? '需要筑基境界' : '需要金丹境界';
  }
  if (profile.spirit < (choice.spiritMin ?? 0)) return `需要 ${choice.spiritMin} 神识`;
  if (profile.spiritStones < (choice.costStones ?? 0)) return `需要 ${choice.costStones} 灵石`;
  return null;
}

export function resolveEncounter(choice: EncounterChoice, random = Math.random) {
  const succeeded = choice.chance === undefined || random() < choice.chance;
  return { succeeded, reward: succeeded ? choice.reward : choice.fallback ?? {} };
}

export type DamageKind = 'sword' | 'poison' | 'true';

export function checkpointUnlocked(wave: number, bestWave: number, worldLimit = Infinity) {
  return Number.isSafeInteger(wave) && wave >= 1 && wave <= worldLimit && (wave - 1) % 5 === 0 && wave - 1 <= bestWave;
}

export function latestTowerCheckpoint(bestWave: number, worldLimit = Infinity) {
  return Math.floor(Math.min(bestWave, worldLimit - 1) / 5) * 5 + 1;
}

export function openingBoonCount(wave: number) {
  return Math.min(3, Math.max(0, Math.floor((wave - 1) / 10)));
}

export function towerCheckpoints(bestWave: number, include: number, worldLimit = Infinity) {
  const checkpoint = (latestTowerCheckpoint(bestWave, worldLimit) - 1) / 5;
  const indices = [...Array.from({ length: Math.min(Math.ceil(ABYSS_START / 5), checkpoint + 1) }, (_, index) => index),
    ...Array.from({ length: Math.min(8, checkpoint + 1) }, (_, index) => checkpoint - index)];
  const entries = indices.map((index) => index * 5 + 1).filter((wave) => checkpointUnlocked(wave, bestWave, worldLimit));
  if (checkpointUnlocked(include, bestWave, worldLimit)) entries.push(include);
  return [...new Set(entries)].sort((a, b) => a - b);
}

export function towerDamage(wave: number, raw: number, maxHp: number, kind: DamageKind, wardBreak = 0): number {
  return damageInSegment(getTowerSegment(wave), raw, maxHp, kind, wardBreak);
}

export function damageInSegment(segment: TowerSegmentRule, raw: number, maxHp: number, kind: DamageKind, wardBreak = 0): number {
  const ward = 1 - wardBreak;
  let damage = raw;
  if (kind === 'sword') damage *= 1 - segment.armorReduction * ward;
  if (kind === 'poison') damage *= 1 - segment.poisonResist * ward;
  if (segment.glanceThreshold && damage < maxHp * segment.glanceThreshold) {
    const glance = segment.abyss ? .45 : .5;
    damage *= glance + (1 - glance) * wardBreak;
  }
  return Math.max(1, damage);
}

const AUTO_RARITY = { common: 1, rare: 2, epic: 5, mythic: 8 };
export const AUTO_REROLL_BELOW = 5;

interface AutoChoiceContext {
  profile: CombatProfile;
  boons: readonly RoguelikeBoon[];
  health: number;
}

export function scoreBoonForAuto(boon: RoguelikeBoon, { profile, boons, health }: AutoChoiceContext): number {
  const sameSchool = (tag: ArchetypeTag) => tag === boon.archetype && tag !== 'universal';
  const build = profile.archetypes.filter(sameSchool).length;
  const synergy = boons.filter((owned) => sameSchool(owned.archetype) ||
    owned.effect.triggers?.some((trigger) => boon.effect.triggers?.includes(trigger))).length;
  const form = profile.combatForm;
  const formScore = boon.form && form ? (boon.form === form ? 15 : -12) :
    form && sameSchool(COMBAT_FORMS[form].archetype) ? 4 : 0;
  const survival = (!boon.form || boon.form === form) && (boon.survival || boon.effect.waveHeal || boon.effect.triggers?.includes('combat_leech'));
  return AUTO_RARITY[boon.rarity] + formScore + Math.min(3, build) * 2 +
    (sameSchool(profile.wishArchetype ?? 'universal') ? 5 : 0) +
    (health < .55 && survival ? 12 : 0) + Math.min(3, synergy);
}

function healValue(heal: number, health: number) {
  return heal >= 0 ? Math.min(1 - health, heal) * (health < .7 ? 42 : 16) : heal * 30;
}

export function chooseEncounterForAuto(choices: readonly EncounterChoice[], context: AutoChoiceContext) {
  function rewardValue(reward: EncounterReward) {
    const boon = reward.boonId && BOON_MAP[reward.boonId];
    const freshBoon = boon && !context.boons.some(({ id }) => id === boon.id);
    return (reward.stones ?? 0) / 35 + (reward.herb?.[1] ?? 0) * 2 +
      (reward.charge ?? 0) / 10 + healValue(reward.heal ?? 0, context.health) +
      (freshBoon ? 6 + scoreBoonForAuto(boon, context) : 0);
  }

  return choices.filter((choice) => !encounterLock(choice, context.profile) &&
    (choice.chance ?? 1) >= .55 &&
    context.health + Math.min(choice.reward.heal ?? 0, choice.fallback?.heal ?? 0) > .5)
    .map((choice) => {
      const chance = choice.chance ?? 1;
      const score = rewardValue(choice.reward) * chance + rewardValue(choice.fallback ?? {}) * (1 - chance) -
        (choice.costStones ?? 0) / 35;
      return { choice, score };
    }).sort((a, b) => b.score - a.score)[0]?.choice ??
    choices.find((choice) => !encounterLock(choice, context.profile) &&
      choice.chance === undefined && (choice.reward.heal ?? 0) >= 0);
}

export function chooseTowerEventForAuto(offer: TowerEventOffer, context: AutoChoiceContext): 0 | 1 {
  const { health } = context;
  const score = ({ reward, risk }: TowerEventOffer['event']['choices'][number]) => {
    if (risk && (health < .7 || risk.chance < .55 || risk.hurt >= health)) return -Infinity;
    const value = (reward.essence ?? 0) / 2 + (reward.mastery ?? 0) / 4 +
      (reward.herb?.[1] ?? 0) * 7 + (reward.deduction ?? 0) * 3 + (reward.stones ?? 0) / 25 +
      healValue(reward.heal ?? 0, health) +
      (reward.boon ? 8 + scoreBoonForAuto(reward.boon, context) : 0);
    return risk ? value * risk.chance + healValue(-risk.hurt, health) * (1 - risk.chance) : value;
  };
  return score(offer.event.choices[0]) > score(offer.event.choices[1]) ? 0 : 1;
}
