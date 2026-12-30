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
// Fixed offers share the preview/grant catalogue, never the random draw pool.
const weapons = ['relic_silk_sword', 'relic_iron_cleaver'] as const;
const fixed = weapons.map((targetId): CuratedOption => {
  const treasure = TREASURE_POOL.find(t => t.kind === 'relic' && t.itemId === targetId)!;
  return { id: 'tower:' + targetId, targetId, name: RELIC_MAP[targetId].name, kind: 'relic',
    rarity: treasure.rarity, archetype: treasure.archetype, treasure };
});
export const CURATED_OPTION_MAP = Object.fromEntries(OPTIONS.map((option) => [option.id, option]));
// The item catalogue enumerates ordinary offers, while claims and receipts look up an exact ID.
// Use tower-only keys so the arena's relic:<id> membership checks are unchanged too.
for (const option of fixed) Object.defineProperty(CURATED_OPTION_MAP, option.id, { value: option });
const weaponPick = (): CuratedPick => ({ optionIds: [fixed[0].id, fixed[1].id] });

export function isWeaponPick(ids: readonly string[]) {
  return ids.length === 2 && ids[0] === fixed[0].id && ids[1] === fixed[1].id;
}

export function towerWeaponOffer(state: GameState, paid: GameState, floor: number): Partial<GameState> | null {
  const hasBoth = (s: GameState) => weapons.every(id => s.ownedRelics.includes(id));
  // A deferred first-weapon offer lapses only if the natural drop completes the pair.
  // Never withdraw the displayed choice, or disturb other deferred directions.
  const index = state.queuedCuratedPicks.indexOf('tower-weapons');
  if (index >= 0 && (floor === 4 || floor === 5) && !hasBoth(state) && hasBoth(paid)) {
    return { queuedCuratedPicks: state.queuedCuratedPicks.filter((_, i) => i !== index) };
  }
  if (floor !== 3 || state.bestTowerWave !== 2 || paid.bestTowerWave !== 3 || hasBoth(state)) return null;
  return state.pendingCuratedPick
    ? { queuedCuratedPicks: [...state.queuedCuratedPicks, 'tower-weapons'] }
    : { pendingCuratedPick: weaponPick() };
}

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
    pendingCuratedPick: next === undefined ? null : next === 'tower-weapons' ? weaponPick()
      : rollCuratedPick({ ...state, ...payout }, next, random),
  };
}
