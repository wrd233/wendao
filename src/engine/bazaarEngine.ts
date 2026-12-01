import {
  BAZAAR_DISCOUNT, BAZAAR_FREE_REROLLS, BAZAAR_PRODUCTS, BAZAAR_PRODUCT_MAP, BAZAAR_REROLL_BASE, BAZAAR_SLOT_COUNT,
  TECHNIQUE_SCROLLS_REQUIRED, type BazaarProduct,
} from '../data/bazaar';
import { TECHNIQUE_TREASURE_RARITIES } from '../data/gacha';
import type { ArchetypeTag, GameState } from '../types/game';
import type { BazaarPayment, BazaarSlot, BazaarState } from '../types/market';
import { pickWeighted } from '../utils/random';
import { grantTreasure, marketFortune, wishWeight } from './gachaEngine';

export function makeBazaarSlot(product: BazaarProduct, discount = 0, bonusCopy = false): BazaarSlot {
  return { productId: product.id, category: product.category, rarity: product.rarity,
    price: Math.ceil(product.price * (1 - discount)), discount, bonusCopy, locked: false, sold: false };
}

function rollBazaarSlot(remaining: BazaarProduct[], random: () => number, fortune = 0, wish: ArchetypeTag | null = null) {
  const weights = { common: 12, rare: 7, epic: 3 + 3 * fortune, mythic: .7 + 1.6 * fortune };
  const product = pickWeighted(remaining, (item) => weights[item.rarity] * wishWeight(item.archetype, wish), random);
  remaining.splice(remaining.indexOf(product), 1);
  const discount = random() < .12 + .24 * fortune ? BAZAAR_DISCOUNT : 0;
  const bonusCopy = (product.category === 'seed' || product.category === 'pill' || product.category === 'token') &&
    random() < .03 + .09 * fortune;
  return makeBazaarSlot(product, discount, bonusCopy);
}

export function createBazaarState(random: () => number): BazaarState {
  const remaining = [...BAZAAR_PRODUCTS];
  return {
    slots: Array.from({ length: BAZAAR_SLOT_COUNT }, () => rollBazaarSlot(remaining, random)),
    rerollCount: 0, freeRerolls: BAZAAR_FREE_REROLLS, seeds: {}, scrolls: {}, blueprints: {},
  };
}

export function bazaarRerollCost(bazaar: BazaarState, payWith: BazaarPayment) {
  return bazaar.freeRerolls > 0 ? 0 : Math.ceil(BAZAAR_REROLL_BASE[payWith] * (1 + .25 * bazaar.rerollCount));
}

export function rerollBazaar(state: GameState, payWith: BazaarPayment, random = Math.random): Partial<GameState> | null {
  const { bazaar } = state;
  if (!state.unlockedSystems.includes('market') || bazaar.slots.every((slot) => slot.locked)) return null;
  const wallet = payWith === 'stones' ? 'spiritStones' : 'spirit';
  const cost = bazaarRerollCost(bazaar, payWith);
  if (state[wallet] < cost) return null;
  const fortune = marketFortune(state);
  const locked = new Set(bazaar.slots.filter((slot) => slot.locked).map((slot) => slot.productId));
  const remaining = BAZAAR_PRODUCTS.filter((item) => !locked.has(item.id) &&
    (item.category !== 'codex' || !state.discoveredCodex.includes(item.targetId)));
  const slots = bazaar.slots.map((slot) => slot.locked ? slot : rollBazaarSlot(remaining, random, fortune, state.wishArchetype));
  return {
    [wallet]: state[wallet] - cost,
    bazaar: { ...bazaar, slots, rerollCount: bazaar.rerollCount + 1,
      freeRerolls: bazaar.freeRerolls - Number(cost === 0) },
  };
}

export function toggleLockBazaarSlot(state: GameState, index: number): Partial<GameState> | null {
  if (!state.unlockedSystems.includes('market') || !state.bazaar.slots[index]) return null;
  const slots = state.bazaar.slots.map((slot, position) => index === position ? { ...slot, locked: !slot.locked } : slot);
  return { bazaar: { ...state.bazaar, slots } };
}

export function buyBazaarSlot(state: GameState, index: number): Partial<GameState> | null {
  const slot = state.bazaar.slots[index];
  if (!state.unlockedSystems.includes('market') || !slot || slot.sold || state.spiritStones < slot.price) return null;
  const { category, targetId, amount } = BAZAAR_PRODUCT_MAP[slot.productId];
  if (category === 'codex' && state.discoveredCodex.includes(targetId)) return null;
  const count = amount * (slot.bonusCopy ? 2 : 1);
  const bazaar = { ...state.bazaar, slots: state.bazaar.slots.map((item, position) =>
    position === index ? { ...item, sold: true } : item) };
  const payment = { bazaar, spiritStones: state.spiritStones - slot.price };
  switch (category) {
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
      return { ...payment, discoveredCodex: [...state.discoveredCodex, targetId] };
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
