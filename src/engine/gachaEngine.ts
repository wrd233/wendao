import { Math_ceil, Math_max, Math_min } from '../data/natalCraft/builtinRules';
import { K_activeSchoolId, K_archetype, K_ascensionCount, K_awardReceipts, K_filter, K_gacha, K_heavenShards, K_history, K_includes, K_items, K_legacyRank, K_legacyRefine, K_mythic, K_nextState, K_ownedRelics, K_rarity, K_relic, K_relicEssence, K_relicLifetime, K_result, K_schoolRank, K_slice, K_starterReplicaIds, K_stones, K_target, K_unlockedSystems, K_unlockedTechniques, K_upperRealm, K_value, V_equippedBySlot, V_historicalRelics, V_historicalTechniques, V_mythic, V_reincarnationCount, V_relic, V_relicRefineLevels, V_relicStars, V_sectTeaching, V_spiritStones, V_stones, V_sword, V_techniqueRefineLevels, V_techniqueStars } from '../data/natalCraft/compactKeys';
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
import { awardKey23, collectRelics, collectTechniques, receivedAward23, expiredAward28, type AwardOrigin23 } from './equipmentCollection';
import { validLifetime23 } from './natalCraft/lifetime/validate';
import { exactTransfer28 } from './natalCraft/lifetime/transfer28';
import { ambiguous23, awaitingOriginal24, readLifetime } from './natalCraft/lifetime/core';

export const createGachaState = (): GachaState => ({
  pityEpic: 0, pityMythic: 0, totalDraws: 0, [K_heavenShards]: 0, upRelicId: null, upTechniqueId: null, upMissRelic: 0, upMissTechnique: 0,
});

const UP_FIELDS = {
  [K_relic]: { [K_target]: 'upRelicId', misses: 'upMissRelic', [K_history]: V_historicalRelics },
  technique: { [K_target]: 'upTechniqueId', misses: 'upMissTechnique', [K_history]: V_historicalTechniques },
} as const;

export function treasureUpStatus(state: Pick<GameState, 'gacha'>, kind: TreasureKind) {
  const fields = UP_FIELDS[kind];
  const id = state[K_gacha][fields[K_target]];
  const missed = state[K_gacha][fields.misses];
  if (!id) return null;
  const relic = kind === V_relic ? RELIC_MAP[id] : undefined;
  const item = relic ?? TECHNIQUE_MAP[id];
  return { itemId: id, kind, name: item.name, [K_rarity]: relic?.[K_rarity] ?? TECHNIQUE_TREASURE_RARITIES[id],
    [K_archetype]: item[K_archetype], missed };
}

export function setTreasureUp(state: Pick<GameState, 'gacha' | 'historicalRelics' | 'historicalTechniques'>, kind: TreasureKind, id: string | null) {
  const fields = UP_FIELDS[kind];
  if (id !== null && !state[fields[K_history]][K_includes](id)) return null;
  return { [K_gacha]: state[K_gacha][fields[K_target]] === id ? state[K_gacha]
    : { ...state[K_gacha], [fields[K_target]]: id, [fields.misses]: 0 } };
}

function treasureTrack(state: Pick<GameState, 'gacha'>, rarity: MarketRarity, kind: TreasureKind) {
  const preferred = treasureUpStatus(state, kind);
  const other = treasureUpStatus(state, kind === V_relic ? 'technique' : V_relic);
  const matching = preferred?.[K_rarity] === rarity ? preferred : null;
  const alternate = other?.[K_rarity] === rarity ? other : null;
  if (matching?.missed) return matching;
  if (alternate?.missed) return alternate;
  return matching ?? alternate;
}

export function marketFortune(state: GameState) {
  return fortunePotential(computeSixAttributes(state).fortune[K_value]);
}

export function wishWeight(archetype: ArchetypeTag, wish: ArchetypeTag | null) {
  return archetype === wish ? WISH_WEIGHT : 1;
}

type TreasureInventory = Pick<GameState, 'ownedRelics' | 'unlockedTechniques' | 'relicStars' | 'techniqueStars' |
  'historicalRelics' | 'historicalTechniques' | 'starterReplicaIds' | 'phantomRelicIds' | 'relicRefineLevels' | 'techniqueRefineLevels' | 'discoveredCodex' | 'gacha' | 'relicLifetime'> & { relicEssence?: number };
type TreasureGrant = { nextState: Partial<TreasureInventory>; result: DrawResultItem };

export function grantTreasure(state: TreasureInventory, { itemId, kind, [K_rarity]: rarity }: Pick<TreasureItem, 'itemId' | 'kind' | 'rarity'>,
  origin?: AwardOrigin23): TreasureGrant {
  const relic = kind === V_relic;
  const owned = relic ? state[K_ownedRelics] : state[K_unlockedTechniques];
  const starsKey = relic ? V_relicStars : V_techniqueStars;
  const refineKey = relic ? V_relicRefineLevels : V_techniqueRefineLevels;
  const stars = state[starsKey];
  const isNew = !owned[K_includes](itemId) || state[K_starterReplicaIds][K_includes](itemId);
  const recalled = isNew && state[UP_FIELDS[kind][K_history]][K_includes](itemId);
  const waiting = relic ? awaitingOriginal24(state.relicLifetime,itemId) : undefined;
  // A legacy duplicate pays the old entitlement, not a newly guessed original.
  const book = relic && !isNew && ambiguous23(state, itemId) ? state[K_relicLifetime] : undefined;
  const track = book?.[K_legacyRank]?.[itemId];
  const fromStar = track?.[0] ?? stars[itemId] ?? (isNew ? 0 : 1);
  const key = awardKey23(origin);
  if (key && (receivedAward23(state, key)||expiredAward28(state,origin))) {
    const fromRefine = track?.[1] ?? state[refineKey][itemId] ?? 0;
    return { [K_result]: { itemId, kind, [K_rarity]: rarity, isNew: false, fromStar, toStar: fromStar, shardsGained: 0,
      fromRefine, toRefine: fromRefine, recalled: false, brokePhantom: false }, [K_nextState]: {} };
  }
  const toStar = isNew ? Math_max(1, fromStar) : Math_min(MAX_ITEM_STARS, fromStar + 1);
  const shardsGained = !isNew && fromStar === MAX_ITEM_STARS ? DUPLICATE_SHARDS[rarity] : 0;
  const essenceGained = relic && !isNew ? OVERFLOW_RELIC_ESSENCE[rarity as keyof typeof OVERFLOW_RELIC_ESSENCE] * (shardsGained ? 2 : 1) : 0;
  const fromRefine = track?.[1] ?? state[refineKey][itemId] ?? 0;
  const toRefine = shardsGained ? Math_min(MAX_ITEM_REFINE, fromRefine + 1) : fromRefine;
  const collected = relic ? collectRelics(state, [itemId], origin) : collectTechniques(state, [itemId]);
  const credited = 'relicLifetime' in collected ? collected.relicLifetime : undefined;
  const brokePhantom = relic && (waiting ? !!credited?.items.some(o=>o.id===waiting.id&&o.phase==='body')
    : waiting!==null&&state.phantomRelicIds.includes(itemId));
  const result = { itemId, kind, [K_rarity]: rarity, isNew, fromStar, toStar, shardsGained, recalled, brokePhantom, fromRefine, toRefine };
  let nextState: Partial<TreasureInventory> = {
      ...collected,
      // Merge the original just rematerialized by collectRelics with the one
      // ordinary duplicate entitlement; never overwrite one transaction with the pre-award book.
      ...(book ? { [K_relicLifetime]: { ...(credited??book), rev: (credited??book).rev + 1,
        [K_legacyRank]: { ...book[K_legacyRank], [itemId]: [toStar, toRefine] as [number, number] },
        ...(toStar > fromStar ? { legacyStars: { ...book.legacyStars, [itemId]: (book.legacyStars?.[itemId] ?? 0) + 1 } } : {}),
        ...(toRefine > fromRefine ? { [K_legacyRefine]: { ...book[K_legacyRefine], [itemId]: (book[K_legacyRefine]?.[itemId] ?? 0) + 1 } } : {}),
      } } : { [starsKey]: { ...stars, [itemId]: toStar },
        ...(toRefine > fromRefine ? { [refineKey]: { ...state[refineKey], [itemId]: toRefine } } : {}),
      }),
      ...(essenceGained ? { [K_relicEssence]: (state[K_relicEssence] ?? 0) + essenceGained } : {}),
      ...(shardsGained ? { [K_gacha]: { ...state[K_gacha], [K_heavenShards]: state[K_gacha][K_heavenShards] + shardsGained } } : {}),
  };
  // Pure catalogue credit (including methods) may have no physical line. Remember the receipt
  // separately in the one V21 book. The issuing subsystem still owns its durable award boundary.
  if (key && !receivedAward23({ ...state, ...nextState }, key)) {
    const b = nextState[K_relicLifetime] ?? state[K_relicLifetime] ??
      (V_equippedBySlot in state && V_reincarnationCount in state && V_sectTeaching in state
        ? readLifetime(state as GameState) : undefined);
    if (b) nextState = { ...nextState, [K_relicLifetime]: { ...b, rev: b.rev + 1,
      [K_awardReceipts]: [...(b[K_awardReceipts] ?? [])[K_slice](-255), key] } };
  }
  return { [K_result]: result, [K_nextState]: nextState };
}

export function treasurePityLimits(state: GameState) {
  return hasTalent(state, 'fortune_pity') ? { epic: 8, [K_mythic]: 40 } : { epic: EPIC_PITY, [K_mythic]: MYTHIC_PITY };
}

function rollRarity(gacha: GachaState, fortune: number, elevated: number, limits: ReturnType<typeof treasurePityLimits>, random: () => number): MarketRarity {
  if (gacha.pityMythic + 1 >= limits[K_mythic]) return V_mythic;
  const candidates = gacha.pityEpic + 1 >= limits.epic ? TREASURE_RARITIES[K_slice](2) : TREASURE_RARITIES;
  const weights = { ...TREASURE_BASE_WEIGHTS, epic: TREASURE_BASE_WEIGHTS.epic + 4 * fortune,
    [K_mythic]: TREASURE_BASE_WEIGHTS[K_mythic] + fortune };
  const rolled = pickWeighted(candidates, (rarity) => weights[rarity], random);
  if (elevated > 0 && rolled !== V_mythic && random() < .24 * elevated) {
    return TREASURE_RARITIES[TREASURE_RARITIES.indexOf(rolled) + 1];
  }
  return rolled;
}

export function treasureDrawUnitCost(state: GameState, currency: TreasureCurrency) {
  const base = TREASURE_DRAW_COST[currency];
  return currency === V_stones && daoTier(state, 'market_tycoon') >= 3
    ? Math_ceil(base * doctrineCost(state, 'market_tycoon')) : base;
}

// Reserve before rolling. Count only outcomes that would actually introduce a new UID:
// genuine carried projections and ordinary duplicate training are not physical admissions.
// The batch either fits the paid warehouse (384) or costs nothing; its hidden draw is not
// sampled to decide whether the button succeeds. The other 128 spaces remain for field awards.
function paidRoom28(s:GameState,count:number,candidates:readonly Pick<TreasureItem,'kind'|'itemId'>[]){
  const b=readLifetime(s);
  if(b.items.length>512||!Number.isSafeInteger(b.seq)||!Number.isSafeInteger(b.rev+1))return false;
  if(b.items.length+count<=384 && b.seq+count<=1e9)return true;
  const space=Math.max(0,Math.min(384-b.items.length,1e9-b.seq)), needed=new Set<string>();
  for(const x of candidates)if(x.kind==='relic'&&!awaitingOriginal24(b,x.itemId)&&
      !b.items.some(o=>o.species===x.itemId&&o.phase==='body'&&o.owner==='self'&&o.holder==='self')){
    needed.add(x.itemId); if(Math.min(needed.size,count)>space)return false;
  }
  return true;
}

export function drawTreasurePool(
  state: GameState, count: 1 | 10, currency: TreasureCurrency, random = Math.random,
): { items: DrawResultItem[]; nextState: Partial<GameState> } | null {
  const wallet = currency === 'token' ? 'immortalSeekTokens' : V_spiritStones;
  const cost = count * treasureDrawUnitCost(state, currency);
  if ((count!==1&&count!==10)||(currency!=='token'&&currency!==V_stones)||!state[K_unlockedSystems][K_includes]('market') || !exactTransfer28(state[wallet],-cost)) return null;
  const fortune = marketFortune(state);
  const limits = treasurePityLimits(state);
  const elevated = (hasTalent(state, 'fortune_embodied') || hasTalent(state, 'fortune_weapon')) ? fortune : 0;
  const pool = TREASURE_POOL[K_filter]((item) => !item[K_upperRealm] || state[K_ascensionCount] > 0);
  if(!paidRoom28(state,count,pool))return null;
  const items: DrawResultItem[] = [];
  let nextState: Partial<TreasureInventory> = { [K_gacha]: state[K_gacha] };
  for (let index = 0; index < count; index++) {
    const current = { ...state, ...nextState };
    const { [K_gacha]: gacha } = current;
    const rarity = rollRarity(gacha, fortune, elevated, limits, random);
    const weight = (candidate: TreasureItem) => wishWeight(candidate[K_archetype], state.wishArchetype) *
      (state[K_activeSchoolId] === 'qingyun' && candidate[K_archetype] === V_sword ? 1 + .45 * schoolRankScale(state[K_schoolRank]) : 1);
    const candidates = pool[K_filter]((candidate) => candidate[K_rarity] === rarity);
    let item = pickWeighted(candidates, weight, random);
    const track = treasureTrack(current, rarity, item.kind);
    const hit = !!track && (track.missed >= 1 || random() < TREASURE_UP_RATE);
    if (hit && track) item = track;
    else if (track && item.itemId === track.itemId) {
      item = pickWeighted(candidates[K_filter]((candidate) => candidate.kind === track.kind && candidate.itemId !== track.itemId), weight, random);
    }
    const grant = grantTreasure(current, item);
    items.push(hit ? { ...grant[K_result], onTarget: true } : grant[K_result]);
    nextState = {
      ...nextState, ...grant[K_nextState],
      [K_gacha]: {
        ...gacha,
        ...(track ? { [UP_FIELDS[track.kind].misses]: Number(!hit) } : {}),
        totalDraws: gacha.totalDraws + 1,
        pityEpic: rarity === 'epic' || rarity === V_mythic ? 0 : gacha.pityEpic + 1,
        pityMythic: rarity === V_mythic ? 0 : gacha.pityMythic + 1,
        [K_heavenShards]: gacha[K_heavenShards] + grant[K_result].shardsGained,
      },
    };
  }
  if(nextState.relicLifetime&&!validLifetime23({...state,...nextState}))return null;
  return { [K_items]: items, [K_nextState]: { ...nextState, [wallet]: state[wallet] - cost,
    marketTurnover: state.marketTurnover + (currency === V_stones ? cost : count * TREASURE_DRAW_COST[K_stones]) } };
}

export function exchangeHeavenShards(state: GameState, kind: TreasureKind, id: string) {
  if (!state[K_unlockedSystems][K_includes]('market') || !exactTransfer28(state[K_gacha][K_heavenShards],-HEAVEN_EXCHANGE_COST)) return null;
  const item = TREASURE_POOL.find((entry) => entry.itemId === id && entry.kind === kind && entry[K_rarity] === V_mythic);
  if (!item || (item[K_upperRealm] && !state[K_ascensionCount]) || !paidRoom28(state,1,[item])) return null;
  const { [K_nextState]: nextState, [K_result]: result } = grantTreasure(state, item);
  if (result.shardsGained||nextState.relicLifetime&&!validLifetime23({...state,...nextState})) return null;
  return { [K_result]: result, [K_nextState]: { ...nextState, [K_gacha]: { ...state[K_gacha], [K_heavenShards]: state[K_gacha][K_heavenShards] - HEAVEN_EXCHANGE_COST } } };
}
