import { BAZAAR_PRODUCTS } from '../data/bazaar';
import { MAX_ITEM_STARS, TREASURE_POOL, type TreasureItem } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { ArchetypeTag, GameState } from '../types/game';
import type { CuratedPick, MarketRarity } from '../types/market';
import { pickWeighted } from '../utils/random';
import { grantTreasure } from './gachaEngine';
import { primaryTalentWish } from './talentEngine';

type CuratedKind = 'blueprint' | 'seed' | 'codex' | 'relic' | 'technique';
interface CuratedOption {
  id: string;
  targetId: string;
  name: string;
  kind: CuratedKind;
  rarity: MarketRarity;
  archetype: ArchetypeTag;
  treasure?: TreasureItem;
}

const COLLECTIBLES: CuratedOption[] = BAZAAR_PRODUCTS.flatMap<CuratedOption>((item) => {
  const { id, targetId, category, name, rarity, archetype } = item;
  if (category === 'codex') return [{ id, targetId, name: name.replace('定向匣', '图鉴'), kind: category, rarity, archetype }];
  if ((category === 'blueprint' || category === 'seed') && (rarity === 'epic' || rarity === 'mythic')) {
    return [{ id, targetId, name, kind: category, rarity, archetype }];
  }
  return [];
});

const OPTIONS = [...COLLECTIBLES, ...TREASURE_POOL.filter(({ rarity }) => rarity === 'epic' || rarity === 'mythic')
  .map((treasure): CuratedOption => {
    const { itemId, kind, rarity, archetype } = treasure;
    const item = (kind === 'relic' ? RELIC_MAP : TECHNIQUE_MAP)[itemId];
    return { id: `${kind}:${itemId}`, targetId: itemId, name: `${item.name}·升星碎片`, kind, rarity, archetype, treasure };
  })];
export const CURATED_OPTION_MAP = Object.fromEntries(OPTIONS.map((option) => [option.id, option]));

function rollCuratedPick(state: GameState, direction: ArchetypeTag | null, random: () => number): CuratedPick {
  const pool = OPTIONS.filter(({ targetId, kind, treasure }) => {
    if (kind === 'codex') return !state.discoveredCodex.includes(targetId);
    if (kind === 'seed') return !HERB_MAP[targetId].upperRealm || state.ascensionCount > 0;
    if (treasure?.upperRealm) return state.ascensionCount > 0;
    return true;
  });
  function draw() {
    const option = pickWeighted(pool, ({ targetId, kind, archetype }) => {
      const collected = kind === 'blueprint' ? state.bazaar.blueprints[targetId] > 0 :
        kind === 'seed' ? state.bazaar.seeds[targetId] > 0 :
        kind === 'relic' ? state.relicStars[targetId] >= MAX_ITEM_STARS :
        kind === 'technique' && state.techniqueStars[targetId] >= MAX_ITEM_STARS;
      return (archetype === direction ? 7 : 1) * (collected ? .2 : 1);
    }, random);
    pool.splice(pool.indexOf(option), 1);
    return option.id;
  }
  return { optionIds: [draw(), draw(), draw()] };
}

export const curatedDirection = (state: GameState, fallback: ArchetypeTag | null) =>
  state.wishArchetype ?? primaryTalentWish(state) ?? fallback;

export function queueCuratedPick(state: GameState, fallback: ArchetypeTag | null = null, random = Math.random) {
  const direction = curatedDirection(state, fallback);
  return state.pendingCuratedPick
    ? { queuedCuratedPicks: [...state.queuedCuratedPicks, direction] }
    : { pendingCuratedPick: rollCuratedPick(state, direction, random) };
}

export function resolveCuratedPick(state: GameState, optionId: string, random = Math.random,
  grant: (s: GameState, item: Parameters<typeof grantTreasure>[1]) => ReturnType<typeof grantTreasure> = grantTreasure) {
  if (!state.pendingCuratedPick?.optionIds.includes(optionId)) return null;
  const option = CURATED_OPTION_MAP[optionId];
  const { targetId, kind, treasure } = option;
  let payout: Partial<GameState>;
  if (treasure) {
    payout = grant(state, treasure).nextState;
  } else if (kind === 'codex') {
    payout = state.discoveredCodex.includes(targetId)
      ? { gacha: { ...state.gacha, heavenShards: state.gacha.heavenShards + 3 } }
      : { discoveredCodex: [...state.discoveredCodex, targetId] };
  } else {
    const key = kind === 'blueprint' ? 'blueprints' : 'seeds';
    const stock = state.bazaar[key];
    payout = { bazaar: { ...state.bazaar, [key]: { ...stock, [targetId]: (stock[targetId] ?? 0) + 1 } } };
  }
  const [next, ...queuedCuratedPicks] = state.queuedCuratedPicks;
  return {
    ...payout, queuedCuratedPicks,
    pendingCuratedPick: next === undefined ? null : rollCuratedPick({ ...state, ...payout }, next, random),
  };
}
