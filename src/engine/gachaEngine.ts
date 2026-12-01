import { schoolRankScale } from '../data/schools';
import { pickWeighted } from '../utils/random';
import { fortunePotential } from '../data/attributes';
import {
  DUPLICATE_SHARDS, EPIC_PITY, HEAVEN_EXCHANGE_COST, MAX_ITEM_STARS, MYTHIC_PITY, TREASURE_BASE_WEIGHTS,
  TREASURE_DRAW_COST, TREASURE_POOL, TREASURE_RARITIES, WISH_WEIGHT, type TreasureItem,
} from '../data/gacha';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { ArchetypeTag, GameState } from '../types/game';
import type { DrawResultItem, GachaState, MarketRarity, TreasureCurrency, TreasureKind } from '../types/market';
import { hasTalent } from './talentEngine';
import { computeSixAttributes } from './attributeEngine';

export const createGachaState = (): GachaState => ({ pityEpic: 0, pityMythic: 0, totalDraws: 0, heavenShards: 0 });

export function marketFortune(state: GameState) {
  return fortunePotential(computeSixAttributes(state).fortune.value);
}

export function wishWeight(archetype: ArchetypeTag, wish: ArchetypeTag | null) {
  return archetype === wish ? WISH_WEIGHT : 1;
}

type TreasureInventory = Pick<GameState, 'ownedRelics' | 'unlockedTechniques' | 'relicStars' | 'techniqueStars' | 'discoveredCodex' | 'gacha'>;
type TreasureGrant = { nextState: Partial<TreasureInventory>; result: DrawResultItem };

export function grantTreasure(state: TreasureInventory, { itemId, kind, rarity }: Pick<TreasureItem, 'itemId' | 'kind' | 'rarity'>): TreasureGrant {
  const ownedKey = kind === 'relic' ? 'ownedRelics' : 'unlockedTechniques';
  const starsKey = kind === 'relic' ? 'relicStars' : 'techniqueStars';
  const owned = state[ownedKey];
  const stars = state[starsKey];
  const isNew = !owned.includes(itemId);
  const fromStar = isNew ? 0 : (stars[itemId] ?? 1);
  const toStar = Math.min(MAX_ITEM_STARS, fromStar + 1);
  const shardsGained = fromStar === MAX_ITEM_STARS ? DUPLICATE_SHARDS[rarity] : 0;
  const result = { itemId, kind, rarity, isNew, fromStar, toStar, shardsGained };
  if (shardsGained) {
    return { result, nextState: { gacha: { ...state.gacha, heavenShards: state.gacha.heavenShards + shardsGained } } };
  }
  const codex = (kind === 'relic' ? RELIC_MAP : TECHNIQUE_MAP)[itemId].codexId;
  return {
    result,
    nextState: isNew ? {
      [ownedKey]: [...owned, itemId],
      [starsKey]: { ...stars, [itemId]: toStar },
      discoveredCodex: state.discoveredCodex.includes(codex) ? state.discoveredCodex : [...state.discoveredCodex, codex],
    } : { [starsKey]: { ...stars, [itemId]: toStar } },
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

export function drawTreasurePool(
  state: GameState, count: 1 | 10, currency: TreasureCurrency, random = Math.random,
): { items: DrawResultItem[]; nextState: Partial<GameState> } | null {
  const wallet = currency === 'token' ? 'immortalSeekTokens' : 'spiritStones';
  const cost = count * TREASURE_DRAW_COST[currency];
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
    const item = pickWeighted(pool.filter((candidate) => candidate.rarity === rarity),
      (candidate) => wishWeight(candidate.archetype, state.wishArchetype) *
        (state.activeSchoolId === 'qingyun' && candidate.archetype === 'sword' ? 1 + .45 * schoolRankScale(state.schoolRank) : 1), random);
    const grant = grantTreasure(current, item);
    items.push(grant.result);
    nextState = {
      ...nextState, ...grant.nextState,
      gacha: {
        totalDraws: gacha.totalDraws + 1,
        pityEpic: rarity === 'epic' || rarity === 'mythic' ? 0 : gacha.pityEpic + 1,
        pityMythic: rarity === 'mythic' ? 0 : gacha.pityMythic + 1,
        heavenShards: gacha.heavenShards + grant.result.shardsGained,
      },
    };
  }
  return { items, nextState: { ...nextState, [wallet]: state[wallet] - cost } };
}

export function exchangeHeavenShards(state: GameState, kind: TreasureKind, id: string) {
  if (!state.unlockedSystems.includes('market') || state.gacha.heavenShards < HEAVEN_EXCHANGE_COST) return null;
  const item = TREASURE_POOL.find((entry) => entry.itemId === id && entry.kind === kind && entry.rarity === 'mythic');
  if (!item || (item.upperRealm && !state.ascensionCount)) return null;
  const { nextState, result } = grantTreasure(state, item);
  if (result.shardsGained) return null;
  return { result, nextState: { ...nextState, gacha: { ...state.gacha, heavenShards: state.gacha.heavenShards - HEAVEN_EXCHANGE_COST } } };
}
