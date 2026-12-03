import { daoTier } from './daoLadderEngine';
import { doctrineCost } from '../data/singularities';
import { schoolRankScale } from '../data/schools';
import { pickWeighted } from '../utils/random';
import { fortunePotential } from '../data/attributes';
import {
  DUPLICATE_SHARDS, EPIC_PITY, HEAVEN_EXCHANGE_COST, MAX_ITEM_REFINE, MAX_ITEM_STARS, MYTHIC_PITY, TECHNIQUE_TREASURE_RARITIES,
  TREASURE_BASE_WEIGHTS, TREASURE_DRAW_COST, TREASURE_POOL, TREASURE_RARITIES, TREASURE_UP_RATE, WISH_WEIGHT, type TreasureItem,
} from '../data/gacha';
import { OVERFLOW_RELIC_ESSENCE } from '../data/gearDepth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { ArchetypeTag, GameState } from '../types/game';
import type { DrawResultItem, GachaState, MarketRarity, TreasureCurrency, TreasureKind } from '../types/market';
import { hasTalent } from './talentEngine';
import { computeSixAttributes } from './attributeEngine';
import { collectRelics, collectTechniques } from './equipmentCollection';

export const createGachaState = (): GachaState => ({
  pityEpic: 0, pityMythic: 0, totalDraws: 0, heavenShards: 0, upRelicId: null, upTechniqueId: null, upMissRelic: 0, upMissTechnique: 0,
});

const UP_FIELDS = {
  relic: { target: 'upRelicId', misses: 'upMissRelic', history: 'historicalRelics' },
  technique: { target: 'upTechniqueId', misses: 'upMissTechnique', history: 'historicalTechniques' },
} as const;

export function treasureUpStatus(state: Pick<GameState, 'gacha'>, kind: TreasureKind) {
  const fields = UP_FIELDS[kind];
  const id = state.gacha[fields.target];
  const missed = state.gacha[fields.misses];
  if (!id) return null;
  const relic = kind === 'relic' ? RELIC_MAP[id] : undefined;
  const item = relic ?? TECHNIQUE_MAP[id];
  return { itemId: id, kind, name: item.name, rarity: relic?.rarity ?? TECHNIQUE_TREASURE_RARITIES[id],
    archetype: item.archetype, missed };
}

export function setTreasureUp(state: Pick<GameState, 'gacha' | 'historicalRelics' | 'historicalTechniques'>, kind: TreasureKind, id: string | null) {
  const fields = UP_FIELDS[kind];
  if (id !== null && !state[fields.history].includes(id)) return null;
  return { gacha: state.gacha[fields.target] === id ? state.gacha
    : { ...state.gacha, [fields.target]: id, [fields.misses]: 0 } };
}

function treasureTrack(state: Pick<GameState, 'gacha'>, rarity: MarketRarity, kind: TreasureKind) {
  const preferred = treasureUpStatus(state, kind);
  const other = treasureUpStatus(state, kind === 'relic' ? 'technique' : 'relic');
  const matching = preferred?.rarity === rarity ? preferred : null;
  const alternate = other?.rarity === rarity ? other : null;
  if (matching?.missed) return matching;
  if (alternate?.missed) return alternate;
  return matching ?? alternate;
}

export function marketFortune(state: GameState) {
  return fortunePotential(computeSixAttributes(state).fortune.value);
}

export function wishWeight(archetype: ArchetypeTag, wish: ArchetypeTag | null) {
  return archetype === wish ? WISH_WEIGHT : 1;
}

type TreasureInventory = Pick<GameState, 'ownedRelics' | 'unlockedTechniques' | 'relicStars' | 'techniqueStars' |
  'historicalRelics' | 'historicalTechniques' | 'starterReplicaIds' | 'phantomRelicIds' | 'relicRefineLevels' | 'techniqueRefineLevels' | 'discoveredCodex' | 'gacha'> & { relicEssence?: number };
type TreasureGrant = { nextState: Partial<TreasureInventory>; result: DrawResultItem };

export function grantTreasure(state: TreasureInventory, { itemId, kind, rarity }: Pick<TreasureItem, 'itemId' | 'kind' | 'rarity'>): TreasureGrant {
  const relic = kind === 'relic';
  const owned = relic ? state.ownedRelics : state.unlockedTechniques;
  const starsKey = relic ? 'relicStars' : 'techniqueStars';
  const refineKey = relic ? 'relicRefineLevels' : 'techniqueRefineLevels';
  const stars = state[starsKey];
  const isNew = !owned.includes(itemId) || state.starterReplicaIds.includes(itemId);
  const recalled = isNew && state[UP_FIELDS[kind].history].includes(itemId);
  const brokePhantom = relic && state.phantomRelicIds.includes(itemId);
  const fromStar = stars[itemId] ?? (isNew ? 0 : 1);
  const toStar = isNew ? Math.max(1, fromStar) : Math.min(MAX_ITEM_STARS, fromStar + 1);
  const shardsGained = !isNew && fromStar === MAX_ITEM_STARS ? DUPLICATE_SHARDS[rarity] : 0;
  const essenceGained = relic && !isNew ? OVERFLOW_RELIC_ESSENCE[rarity as keyof typeof OVERFLOW_RELIC_ESSENCE] * (shardsGained ? 2 : 1) : 0;
  const fromRefine = state[refineKey][itemId] ?? 0;
  const toRefine = shardsGained ? Math.min(MAX_ITEM_REFINE, fromRefine + 1) : fromRefine;
  const result = { itemId, kind, rarity, isNew, fromStar, toStar, shardsGained, recalled, brokePhantom, fromRefine, toRefine };
  return {
    result,
    nextState: {
      ...(relic ? collectRelics(state, [itemId]) : collectTechniques(state, [itemId])),
      [starsKey]: { ...stars, [itemId]: toStar },
      ...(toRefine > fromRefine ? { [refineKey]: { ...state[refineKey], [itemId]: toRefine } } : {}),
      ...(essenceGained ? { relicEssence: (state.relicEssence ?? 0) + essenceGained } : {}),
      ...(shardsGained ? { gacha: { ...state.gacha, heavenShards: state.gacha.heavenShards + shardsGained } } : {}),
    },
  };
}

export function treasurePityLimits(state: GameState) {
  return hasTalent(state, 'fortune_pity') ? { epic: 8, mythic: 40 } : { epic: EPIC_PITY, mythic: MYTHIC_PITY };
}

function rollRarity(gacha: GachaState, fortune: number, elevated: number, limits: ReturnType<typeof treasurePityLimits>, random: () => number): MarketRarity {
  if (gacha.pityMythic + 1 >= limits.mythic) return 'mythic';
  const candidates = gacha.pityEpic + 1 >= limits.epic ? TREASURE_RARITIES.slice(2) : TREASURE_RARITIES;
  const weights = { ...TREASURE_BASE_WEIGHTS, epic: TREASURE_BASE_WEIGHTS.epic + 4 * fortune,
    mythic: TREASURE_BASE_WEIGHTS.mythic + fortune };
  const rolled = pickWeighted(candidates, (rarity) => weights[rarity], random);
  if (elevated > 0 && rolled !== 'mythic' && random() < .24 * elevated) {
    return TREASURE_RARITIES[TREASURE_RARITIES.indexOf(rolled) + 1];
  }
  return rolled;
}

export function treasureDrawUnitCost(state: GameState, currency: TreasureCurrency) {
  const base = TREASURE_DRAW_COST[currency];
  return currency === 'stones' && daoTier(state, 'market_tycoon') >= 3
    ? Math.ceil(base * doctrineCost(state, 'market_tycoon')) : base;
}

export function drawTreasurePool(
  state: GameState, count: 1 | 10, currency: TreasureCurrency, random = Math.random,
): { items: DrawResultItem[]; nextState: Partial<GameState> } | null {
  const wallet = currency === 'token' ? 'immortalSeekTokens' : 'spiritStones';
  const cost = count * treasureDrawUnitCost(state, currency);
  if (!state.unlockedSystems.includes('market') || state[wallet] < cost) return null;
  const fortune = marketFortune(state);
  const limits = treasurePityLimits(state);
  const elevated = (hasTalent(state, 'fortune_embodied') || hasTalent(state, 'fortune_weapon')) ? fortune : 0;
  const pool = TREASURE_POOL.filter((item) => !item.upperRealm || state.ascensionCount > 0);
  const items: DrawResultItem[] = [];
  let nextState: Partial<TreasureInventory> = { gacha: state.gacha };
  for (let index = 0; index < count; index++) {
    const current = { ...state, ...nextState };
    const { gacha } = current;
    const rarity = rollRarity(gacha, fortune, elevated, limits, random);
    const weight = (candidate: TreasureItem) => wishWeight(candidate.archetype, state.wishArchetype) *
      (state.activeSchoolId === 'qingyun' && candidate.archetype === 'sword' ? 1 + .45 * schoolRankScale(state.schoolRank) : 1);
    const candidates = pool.filter((candidate) => candidate.rarity === rarity);
    let item = pickWeighted(candidates, weight, random);
    const track = treasureTrack(current, rarity, item.kind);
    const hit = !!track && (track.missed >= 1 || random() < TREASURE_UP_RATE);
    if (hit && track) item = track;
    else if (track && item.itemId === track.itemId) {
      item = pickWeighted(candidates.filter((candidate) => candidate.kind === track.kind && candidate.itemId !== track.itemId), weight, random);
    }
    const grant = grantTreasure(current, item);
    items.push(hit ? { ...grant.result, onTarget: true } : grant.result);
    nextState = {
      ...nextState, ...grant.nextState,
      gacha: {
        ...gacha,
        ...(track ? { [UP_FIELDS[track.kind].misses]: Number(!hit) } : {}),
        totalDraws: gacha.totalDraws + 1,
        pityEpic: rarity === 'epic' || rarity === 'mythic' ? 0 : gacha.pityEpic + 1,
        pityMythic: rarity === 'mythic' ? 0 : gacha.pityMythic + 1,
        heavenShards: gacha.heavenShards + grant.result.shardsGained,
      },
    };
  }
  return { items, nextState: { ...nextState, [wallet]: state[wallet] - cost,
    marketTurnover: state.marketTurnover + (currency === 'stones' ? cost : count * TREASURE_DRAW_COST.stones) } };
}

export function exchangeHeavenShards(state: GameState, kind: TreasureKind, id: string) {
  if (!state.unlockedSystems.includes('market') || state.gacha.heavenShards < HEAVEN_EXCHANGE_COST) return null;
  const item = TREASURE_POOL.find((entry) => entry.itemId === id && entry.kind === kind && entry.rarity === 'mythic');
  if (!item || (item.upperRealm && !state.ascensionCount)) return null;
  const { nextState, result } = grantTreasure(state, item);
  if (result.shardsGained) return null;
  return { result, nextState: { ...nextState, gacha: { ...state.gacha, heavenShards: state.gacha.heavenShards - HEAVEN_EXCHANGE_COST } } };
}
