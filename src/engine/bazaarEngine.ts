import { getEffectiveCapsWithDao } from './realmCapEngine';
import { realmSpiritReference, realmStonePrice } from '../data/realms';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { DAO_CLUES } from '../data/daoLadder';
import { CURIO_RESONANCES } from '../data/curios';
import { daoTier, recordDaoActivity } from './daoLadderEngine';
import { marketDisclosure } from './craftDisclosure';
import { isResourceSinkUnlocked } from './resourceDisclosure';
import { migrateLegacyFloorToGrandStage } from '../data/grandTower';
import { TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { alchemyFireUnlocked, caveWondersUnlocked, curioRackUnlocked, gearRefiningUnlocked, curioSynthesisUnlocked } from './progressionUnlocks';
import { doctrineCost, singularityActive } from '../data/singularities';
import type { CurioId } from '../data/curios';
import type { StarCoreId } from '../data/starCores';
import { grantStarCore } from './constellationEngine';
import { grantCurio, reconcileCurios } from './curioEngine';
import { hasSetBonus } from './gearSetEngine';
import { hasConstellation } from './constellationEngine';
import type { SpiritFireId } from '../data/alchemyDepth';
import { rollRelicAffixes } from './gearDepthEngine';
import {
  bazaarBasePrice, BLACK_MARKET_PRODUCTS, FOUNDATION_PACK, CURIO_RESERVATIONS, ODDITY_LIFETIME_MS, ODDITY_SLOT_INDEX,
  BAZAAR_DISCOUNT, BAZAAR_FREE_REROLLS, BAZAAR_PRODUCTS, BAZAAR_PRODUCT_MAP, BAZAAR_REROLL_BASE, BAZAAR_SLOT_COUNT,
  TECHNIQUE_SCROLLS_REQUIRED, type BazaarProduct,
} from '../data/bazaar';
import { SCHOOLS, type SchoolId, type SchoolRank } from '../data/schools';
import { queueCuratedPick } from './curatedPickEngine';
import { hasTalent } from './talentEngine';
import { TECHNIQUE_TREASURE_RARITIES } from '../data/gacha';
import type { ArchetypeTag, GameState } from '../types/game';
import type { BazaarPayment, BazaarSlot, BazaarState } from '../types/market';
import { pickWeighted } from '../utils/random';
import { grantTreasure, marketFortune, wishWeight } from './gachaEngine';
import { calamityModifiers } from './karmaEngine';
import { collectSpiritFire } from './alchemyEngine';

export function makeBazaarSlot(product: BazaarProduct, discount = 0, bonusCopy = false, realm = 0): BazaarSlot {
  return { productId: product.id, category: product.category, rarity: product.rarity,
    price: Math.ceil(bazaarBasePrice(product, realm) * (100 - Math.round(discount * 100)) / 100), discount, bonusCopy, locked: false, sold: false };
}

export function schoolBazaarDiscount(school: SchoolId | null, rank: SchoolRank | 0) {
  return school === 'wanbao' ? (15 + 3 * Math.max(0, rank - 1)) / 100 : 0;
}

export function combineBazaarDiscount(discount: number, schoolDiscount: number) {
  return Math.round((1 - (1 - discount) * (1 - schoolDiscount)) * 100) / 100;
}

// Prices on locked or sold shelves are historical, not recalculated offers.
function repriceOpen(state:GameState, price:(slot:BazaarSlot)=>number) {
  return state.bazaar.slots.map(slot=>slot.locked || slot.sold ? slot :
    makeBazaarSlot(BAZAAR_PRODUCT_MAP[slot.productId],price(slot),slot.bonusCopy,state.realmIndex));
}

export function repriceSchoolBazaar(state: GameState, rank: SchoolRank): BazaarState {
  const previous = schoolBazaarDiscount(state.activeSchoolId, state.schoolRank);
  const next = schoolBazaarDiscount(state.activeSchoolId, rank);
  const onSale = combineBazaarDiscount(BAZAAR_DISCOUNT, previous);
  return { ...state.bazaar, slots: repriceOpen(state,slot=>slot.discount===onSale ?
    combineBazaarDiscount(BAZAAR_DISCOUNT,next) : next) };
}

export function isBazaarProductEligible(product: BazaarProduct, state: GameState): boolean {
  const { category, targetId: id } = product;
  const realm = state.realmIndex;
  const has = (system: GameState['unlockedSystems'][number]) => state.unlockedSystems.includes(system);
  switch (category) {
    case 'seed':
      return has('cave') && realm >= (id === 'nether_lotus' ? 5 :
        id === 'ancient_star_lotus' ? 4 : id === 'moon_spirit_rice' ? 3 : 2);
    case 'pill': return has('alchemy');
    case 'blueprint':
      return has('cave') && caveWondersUnlocked(state) && !state.bazaar.blueprints[id] &&
        realm + (state.grandTowerScale === 600 ? getEffectiveCapsWithDao(state).marketRealmLift : 0) >=
          (product.rarity === 'mythic' ? 5 : product.rarity === 'epic' ? 4 : 2);
    case 'token': return marketDisclosure(state).seeking && isResourceSinkUnlocked(state, 'immortalSeekTokens');
    case 'scroll':
    case 'technique': {
      const tech = TECHNIQUE_MAP[id];
      const wave = tech.unlockWave ?? 0;
      return has('gear') && realm + 1 >= (tech.minRealmIndex ?? 4) &&
        state.bestTowerWave >= (state.grandTowerScale === 600 ? migrateLegacyFloorToGrandStage(wave) : wave);
    }
    case 'codex': return has('codex') && (id !== 'codex_herb_nether_lotus' || realm >= 5);
    case 'curated': return !!state.activeSchoolId || has('school');
    case 'reforge-stone': return gearRefiningUnlocked(state);
    case 'spirit-fire': return has('alchemy') && alchemyFireUnlocked(state) && !state.spiritFires.includes(id as SpiritFireId);
    case 'star-core': return has('talents') && !state.ownedStarCores.includes(id as StarCoreId);
    case 'curio': return curioRackUnlocked(state) && !state.ownedCurios.includes(id as CurioId);
    case 'relic-blank': return realm >= 4;
  }
}

const shelfKinds: BazaarProduct['category'][][] = [
  ['seed', 'pill'], ['scroll', 'technique'], ['blueprint'], ['codex', 'token'], [],
];

function commonShelf(stock: BazaarProduct[], previous: BazaarSlot[], roll: (items: BazaarProduct[], sale: boolean) => BazaarSlot) {
  const pool = [...stock];
  return shelfKinds.map((kinds, i) => {
    if (previous[i]?.locked) return previous[i];
    if (!pool.length) pool.push(...stock);
    const preferred = pool.filter(p => kinds.includes(p.category));
    const basics = pool.filter(p => p.category === 'seed' || p.category === 'pill');
    const sale = i === BAZAAR_SLOT_COUNT - 1;
    const slot = roll(preferred.length ? preferred : !sale && basics.length ? basics : pool, sale);
    pool.splice(pool.findIndex(p => p.id === slot.productId), 1);
    return slot;
  });
}

function rollBazaarSlot(remaining: BazaarProduct[], random: () => number, fortune = 0, wish: ArchetypeTag | null = null,
  schoolDiscount = 0, curioWeight = 1, realm = 0, sale = false) {
  const weights = { common: 12, rare: 7, epic: 3 + 3 * fortune, mythic: .7 + 1.6 * fortune };
  const product = pickWeighted(remaining, (item) => weights[item.rarity] * wishWeight(item.archetype, wish) *
    (item.category === 'curio' ? curioWeight : 1), random);
  const discount = sale || random() < .12 + .24 * fortune ? BAZAAR_DISCOUNT : 0;
  const bonusCopy = (product.category === 'seed' || product.category === 'pill' || product.category === 'token') &&
    random() < .03 + .09 * fortune;
  return makeBazaarSlot(product, combineBazaarDiscount(discount, schoolDiscount), bonusCopy, realm);
}

export function createBazaarState(random: () => number, realm = 0): BazaarState {
  // Preserve the dormant pre-market V19 rolls until the first real shop is opened.
  const legacy = [...BAZAAR_PRODUCTS];
  const remaining = legacy.filter(p => ['seed:crimson_ginseng','seed:jade_dew_orchid','seed:moon_spirit_rice','scroll:tech_wind_edge'].includes(p.id) ||
    (p.category === 'codex' && p.targetId !== 'codex_herb_nether_lotus'));
  return {
    slots: realm >= 3 ? commonShelf(remaining, [], (pool, sale) => rollBazaarSlot(pool, random, 0, null, 0, 1, realm, sale)) :
      Array.from({ length: BAZAAR_SLOT_COUNT }, () => {
        const slot = rollBazaarSlot(legacy, random, 0, null, 0, 1, realm);
        legacy.splice(legacy.findIndex(item => item.id === slot.productId), 1);
        return slot;
      }),
    rerollCount: 0, freeRerolls: BAZAAR_FREE_REROLLS, seeds: {}, scrolls: {}, blueprints: {},
  };
}

export function bazaarLockLimit(state: GameState) {
  return 2 + 2 * Number(hasTalent(state, 'fortune_broker')) + Number(hasTalent(state, 'fortune_lock')) + Number(state.activeSchoolId === 'wanbao');
}

export function addSchoolBazaarSlot(state: GameState, id: SchoolId, random = Math.random): BazaarState {
  const school = SCHOOLS[id];
  const discount = schoolBazaarDiscount(id, state.schoolRank);
  const slots = discount ? repriceOpen(state,slot=>combineBazaarDiscount(slot.discount,discount)) : state.bazaar.slots;
  const onShelf = new Set(slots.map((slot) => slot.productId));
  const stock = school.stock.filter((product) => !onShelf.has(product)).map((product) => BAZAAR_PRODUCT_MAP[product]).filter(p => isBazaarProductEligible(p, state));
  return { ...state.bazaar, slots: [...slots, rollBazaarSlot(stock, random, marketFortune(state), state.wishArchetype, discount, 1, state.realmIndex)] };
}

export function bazaarRerollCost(bazaar: BazaarState, payWith: BazaarPayment, state?: GameState) {
  const base = !state ? BAZAAR_REROLL_BASE[payWith] : payWith === 'stones'
    ? Math.max(55, Math.ceil(.006 * realmStonePrice(state.realmIndex)))
    : Math.max(20, Math.ceil(.008 * realmSpiritReference(state.realmIndex)));
  return bazaar.freeRerolls > 0 ? 0 : Math.ceil(base * (1 + .25 * bazaar.rerollCount) *
    (state && hasTalent(state, 'fortune_reroll') ? .70 : 1) *
    (state && daoTier(state, 'market_tycoon') >= 3 ? doctrineCost(state, 'market_tycoon') : 1));
}

export function marketSlot(bazaar: BazaarState, index: number, now = Date.now(), halfPrice = false) {
  if (index !== ODDITY_SLOT_INDEX) return bazaar.slots[index];
  const oddity = bazaar.oddity;
  if (!oddity || !oddity.slot.locked && oddity.expiresAt <= now) return undefined;
  return halfPrice ? { ...oddity.slot, price: Math.ceil(oddity.slot.price / 2) } : oddity.slot;
}

export function lockedBazaarSlots(bazaar: BazaarState) {
  return bazaar.slots.filter((slot) => slot.locked).length + Number(bazaar.oddity?.slot.locked ?? false);
}

export function oddityChance(state: GameState, fortune: number) {
  return Math.min(.8, (.18 + .12 * fortune) * (hasTalent(state, 'fortune_broker') ? 2 : 1) * (state.activeSchoolId === 'xingqiong' ? 2 : 1) * (hasConstellation(state, 'tianji') ? 2 : 1) * (hasSetBonus(state, 'tianji', 4) ? 1.5 : 1) * (hasTalent(state, 'fortune_apex') ? 1.35 : 1));
}

function heldOddity(o:BazaarState['oddity']) {
  return o?.slot.locked || o?.clueSource && !o.slot.sold;
}

function rollOddity(state: GameState, fortune: number, discount: number, random: () => number, now: number) {
  if (heldOddity(state.bazaar.oddity)) return state.bazaar.oddity;
  const permanent = singularityActive(state, 'market_tycoon');
  if (!permanent && (state.realmIndex < 3 || random() >= oddityChance(state, fortune))) return undefined;
  if (state.realmIndex < 4) {
    if (!isBazaarProductEligible(FOUNDATION_PACK, state)) return undefined;
    return { slot: makeBazaarSlot(FOUNDATION_PACK, combineBazaarDiscount(.35, discount), true, state.realmIndex),
      expiresAt: permanent ? Number.MAX_SAFE_INTEGER : now + ODDITY_LIFETIME_MS };
  }
  const available = BLACK_MARKET_PRODUCTS.filter(p => isBazaarProductEligible(p, state));
  if (!available.length) return undefined;
  return { slot: rollBazaarSlot(available, random, fortune, state.wishArchetype, discount, calamityModifiers(state.calamityLevel).treasure, state.realmIndex),
    expiresAt: permanent ? Number.MAX_SAFE_INTEGER : now + ODDITY_LIFETIME_MS };
}

export function syncTycoonOddity(state: GameState, now = Date.now(), random = Math.random): BazaarState {
  const { bazaar } = state;
  if (singularityActive(state, 'market_tycoon')) {
    if (bazaar.oddity && !bazaar.oddity.slot.sold) {
      return { ...bazaar, oddity: { ...bazaar.oddity, expiresAt: Number.MAX_SAFE_INTEGER } };
    }
    return { ...bazaar, oddity: rollOddity(state, marketFortune(state), 0, random, now) };
  }
  return bazaar.oddity?.expiresAt === Number.MAX_SAFE_INTEGER && !bazaar.oddity.clueSource ?
    { ...bazaar, oddity: { ...bazaar.oddity, expiresAt: now + ODDITY_LIFETIME_MS } } : bazaar;
}

export function rerollBazaar(state: GameState, payWith: BazaarPayment, random = Math.random, now = Date.now(), reserved?: CurioId): Partial<GameState> | null {
  const { bazaar } = state;
  const held = heldOddity(bazaar.oddity);
  if (!state.unlockedSystems.includes('market') || (bazaar.slots.every((slot) => slot.locked) && (state.realmIndex < 3 || held))) return null;
  const reservedProduct = reserved ? BAZAAR_PRODUCT_MAP['curio:' + reserved] : undefined;
  if (reserved && (!curioSynthesisUnlocked(state) || held || lockedBazaarSlots(bazaar) >= bazaarLockLimit(state) || state.ownedCurios.includes(reserved) || !reservedProduct)) return null;
  const wallet = payWith === 'stones' ? 'spiritStones' : 'spirit';
  const cost = bazaarRerollCost(bazaar, payWith, state);
  if (state[wallet] < cost) return null;
  const fortune = marketFortune(state);
  const locked = new Set(bazaar.slots.filter((slot) => slot.locked).map((slot) => slot.productId));
  const discounts = combineBazaarDiscount(combineBazaarDiscount(schoolBazaarDiscount(state.activeSchoolId, state.schoolRank),
    hasTalent(state, 'fortune_broker') ? .20 : 0), hasConstellation(state, 'tianji') ? .15 : 0);
  const discount = combineBazaarDiscount(discounts, hasTalent(state, 'fortune_apex') ? .10 : 0);
  const roll = (pool: BazaarProduct[], sale = false) =>
    rollBazaarSlot(pool, random, fortune, state.wishArchetype, discount, 1, state.realmIndex, sale);
  let specialty = bazaar.slots[BAZAAR_SLOT_COUNT];
  if (state.activeSchoolId && !specialty?.locked) {
    const stock = SCHOOLS[state.activeSchoolId].stock.filter((id) => !locked.has(id)).map((id) => BAZAAR_PRODUCT_MAP[id])
      .filter(p => isBazaarProductEligible(p, state));
    specialty = roll(stock);
  }
  const remaining = BAZAAR_PRODUCTS.filter(item => !locked.has(item.id) && item.id !== specialty?.productId &&
    isBazaarProductEligible(item, state));
  if (!remaining.length) return null;
  const slots = commonShelf(remaining, bazaar.slots, roll);
  if (state.activeSchoolId) slots.push(specialty);
  let oddity = rollOddity(state, fortune, discount, random, now);
  const carried = carriesUnusedProof(state, 'market_tycoon');
  let clues: ReturnType<typeof recordDaoActivity> = {};
  if (reservedProduct) {
    oddity = { slot: makeBazaarSlot(reservedProduct, discount, false, state.realmIndex),
      expiresAt: now + ODDITY_LIFETIME_MS };
  }
  if ((!reserved || carried) && !held &&
      (state.realmIndex >= 3 || carried) && !state.awakenedSingularities.includes('market_tycoon')) {
    const candidates = (['combat', 'alchemy', 'clones'] as const)
      .filter((source) => state.unlockedSystems.includes(source) && DAO_CLUES.market_tycoon[source])
      .map((source) => ({ source }));
    const first = carried && candidates.find(({ source }) => !state.daoClues.some((clue) => clue.dao === 'market_tycoon' && clue.source === source));
    if (first) clues = { daoClues: [...state.daoClues, { dao: 'market_tycoon', source: first.source, verified: false }],
      daoPity: { ...state.daoPity, market_tycoon: 0 } };
    else if (!reserved) clues = recordDaoActivity(state, 'market_tycoon', candidates, random);
    const clue = clues.daoClues?.at(-1);
    if (clue) {
      let slot: BazaarSlot;
      if (reservedProduct) {
        slot = makeBazaarSlot(reservedProduct, discount, false, state.realmIndex);
      } else {
        const missing = CURIO_RESERVATIONS.filter(p => isBazaarProductEligible(p, state));
        const group = [...CURIO_RESONANCES].filter(({ members }) => members.some((id) => !state.ownedCurios.includes(id)))
          .sort((a, b) => b.members.filter((id) => state.equippedCurios.includes(id)).length - a.members.filter((id) => state.equippedCurios.includes(id)).length)
          .find(({ members }) => members.some((id) => state.ownedCurios.includes(id)));
        const supplement = daoTier(state, 'market_tycoon') >= 3 && group
          ? missing.filter(({ targetId }) => group.members.some((id) => id === targetId)) : [];
        const stock = supplement.length ? supplement : missing.length ? missing :
          BLACK_MARKET_PRODUCTS.filter(p => p.category === 'relic-blank' && isBazaarProductEligible(p,state));
        slot = stock.length ? rollBazaarSlot(stock, random, fortune, state.wishArchetype, 0, 1, state.realmIndex)
          : makeBazaarSlot(FOUNDATION_PACK, combineBazaarDiscount(.35, discount), true, state.realmIndex);
      }
      oddity = { slot, expiresAt: Number.MAX_SAFE_INTEGER, clueSource: clue.source };
    }
  }
  return {
    ...clues,
    ...(carried && clues.daoClues ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
    [wallet]: state[wallet] - cost,
    marketTurnover: state.marketTurnover + (wallet === 'spiritStones' ? cost : cost * 2),
    bazaar: { ...bazaar, slots, rerollCount: bazaar.rerollCount + 1,
      freeRerolls: bazaar.freeRerolls - Number(cost === 0), oddity },
  };
}

export function toggleLockBazaarSlot(state: GameState, index: number, now = Date.now()): Partial<GameState> | null {
  const slot = marketSlot(state.bazaar, index, now);
  if (!state.unlockedSystems.includes('market') || !slot) return null;
  if (!slot.locked && (slot.sold || lockedBazaarSlots(state.bazaar) >= bazaarLockLimit(state))) return null;
  if (index === ODDITY_SLOT_INDEX) {
    if (state.bazaar.oddity?.clueSource) return null;
    return { bazaar: { ...state.bazaar, oddity: {
      ...state.bazaar.oddity!, slot: { ...slot, locked: !slot.locked }, expiresAt: slot.locked && !singularityActive(state, 'market_tycoon') ? now + ODDITY_LIFETIME_MS : state.bazaar.oddity!.expiresAt,
    } } };
  }
  const slots = state.bazaar.slots.map((slot, position) => index === position ? { ...slot, locked: !slot.locked } : slot);
  return { bazaar: { ...state.bazaar, slots } };
}

export function bazaarClue(state: GameState) {
  const source = state.bazaar.oddity?.clueSource;
  return source ? state.daoClues.find((clue) => clue.dao === 'market_tycoon' && clue.source === source) : undefined;
}

export function buyBazaarSlot(state: GameState, index: number, now = Date.now(), random = Math.random): Partial<GameState> | null {
  const clue = index === ODDITY_SLOT_INDEX ? bazaarClue(state) : undefined;
  if (clue && !clue.verified) return null;
  const slot = marketSlot(state.bazaar, index, now, !!clue || singularityActive(state, 'market_tycoon'));
  if (!state.unlockedSystems.includes('market') || !slot || slot.sold || state.spiritStones < slot.price) return null;
  const { category, targetId, amount } = BAZAAR_PRODUCT_MAP[slot.productId];

  if (category === 'spirit-fire' && state.spiritFires.includes(targetId as SpiritFireId)) return null;
  const count = amount * (slot.bonusCopy ? 2 : 1);
  const bazaar = index === ODDITY_SLOT_INDEX ? {
    ...state.bazaar, oddity: { ...state.bazaar.oddity!, slot: { ...state.bazaar.oddity!.slot, sold: true, locked: false } },
  } : { ...state.bazaar, slots: state.bazaar.slots.map((item, position) =>
    position === index ? { ...item, sold: true } : item) };
  const payment = { bazaar, spiritStones: state.spiritStones - slot.price, marketTurnover: state.marketTurnover + slot.price,
    ...(slot.locked && (index === ODDITY_SLOT_INDEX || category === 'relic-blank') ? { daoEvidence: { ...state.daoEvidence, lockedPurchase: true } } : {}),
    ...(clue ? { daoClues: state.daoClues.map((item) => item === clue ? { ...item, purchased: true } : item) } : {}),
  };
  switch (category) {
    case 'curio':
      return state.ownedCurios.includes(targetId as CurioId) && !clue ? null : { ...payment, ...grantCurio(state, targetId as CurioId) };
    case 'star-core': {
      if (state.ownedStarCores.includes(targetId as StarCoreId)) return null;
      const ownedStarCores = grantStarCore(state, targetId as StarCoreId);
      return { ...payment, ownedStarCores, ...reconcileCurios({ ...state, ownedStarCores }) };
    }
    case 'spirit-fire':
      return { ...payment, ...collectSpiritFire(state, targetId as SpiritFireId) };
    case 'reforge-stone':
      return { ...payment, reforgeStones: state.reforgeStones + count };
    case 'relic-blank': {
      const granted = grantTreasure(state, { kind: 'relic', itemId: targetId, rarity: slot.rarity });
      return { ...payment, ...granted.nextState,
        relicAffixes: state.relicAffixes[targetId] ? state.relicAffixes : {
          ...state.relicAffixes, [targetId]: rollRelicAffixes(random, true).map((affix) => ({ ...affix, grade: 2 })) as ReturnType<typeof rollRelicAffixes>,
        } };
    }
    case 'seed':
      bazaar.seeds = { ...bazaar.seeds, [targetId]: (bazaar.seeds[targetId] ?? 0) + count };
      return payment;
    case 'blueprint':
      bazaar.blueprints = { ...bazaar.blueprints, [targetId]: (bazaar.blueprints[targetId] ?? 0) + count };
      return payment;
    case 'pill':
      return { ...payment, pills: { ...state.pills, [targetId]: (state.pills[targetId] ?? 0) + count } };
    case 'token':
      return { ...payment, immortalSeekTokens: state.immortalSeekTokens + count };
    case 'codex':
    case 'curated':
      return { ...payment, ...queueCuratedPick(state, BAZAAR_PRODUCT_MAP[slot.productId].archetype) };
    case 'scroll': {
      const total = (bazaar.scrolls[targetId] ?? 0) + count;
      bazaar.scrolls = { ...bazaar.scrolls, [targetId]: total % TECHNIQUE_SCROLLS_REQUIRED };
      if (total < TECHNIQUE_SCROLLS_REQUIRED) return payment;
      const rarity = TECHNIQUE_TREASURE_RARITIES[targetId];
      return { ...payment, ...grantTreasure(state, { itemId: targetId, kind: 'technique', rarity }).nextState };
    }
    case 'technique': {
      const rarity = TECHNIQUE_TREASURE_RARITIES[targetId];
      return { ...payment, ...grantTreasure(state, { itemId: targetId, kind: 'technique', rarity }).nextState };
    }
  }
}
