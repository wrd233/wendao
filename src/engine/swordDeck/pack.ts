import { CARDS, STARTERS } from '../../data/swordDeck/cards';
import { SCROLLS } from '../../data/swordDeck/relics';
import type { Battle, BattleOptions, Card, CardDef, CombatFormId } from './types';

export const bounded = (n: number, min: number, max: number) =>
  Number.isFinite(n) ? Math.max(min, Math.min(max, Math.trunc(n))) : min;

/** A serializable 32-bit stream. Nothing reads a clock or consumes global entropy. */
export function next(rng: number) {
  return (Math.imul(rng, 1664525) + 1013904223) >>> 0;
}

export function shuffle<T>(input: readonly T[], stream: { rng: number }) {
  const out = input.slice();
  for (let i = out.length - 1; i > 0; --i) {
    stream.rng = next(stream.rng);
    const j = Math.floor((stream.rng / 4294967296) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The same gates are used when resolving an examiner's scripted response. */
export function swordAuthorities(tier: number) {
  const rank = bounded(tier, 1, 7);
  return {
    rank, potionSlots: rank >= 4 ? 2 : 1, lock: rank >= 2, lamps: rank >= 3,
    spiritSlots: rank >= 6 ? 2 : Number(rank >= 3), soul: rank >= 4,
    swap: rank >= 5, scrollSlots: rank >= 6 ? 3 : rank >= 5 ? 2 : 0,
    temper: rank >= 6, domain: rank >= 7,
  };
}

export const freshCard = (id: string, uid: number): Card => ({ id, uid, upgraded: false, warmth: 0 });
export const starterDeck = (form: CombatFormId): Card[] => STARTERS[form].map((id, i) => freshCard(id, i + 1));

export function initialDeck(options: BattleOptions): Card[] {
  // A carried deck already contains the one-time effects of scrolls and tempering.
  if (options.deck?.length) return options.deck.map(card => ({ ...card }));
  const deck = starterDeck(options.form);
  const auth = swordAuthorities(options.playerRank);
  const scrolls = [...new Set(options.scrolls)].slice(0, auth.scrollSlots);
  for (const id of scrolls) {
    const slip = SCROLLS[id]?.card;
    if (slip && Object.hasOwn(CARDS, slip)) deck.push(freshCard(slip, deck.length + 1));
  }
  for (const id of new Set(options.signatures)) {
    if (Object.hasOwn(CARDS, id) && CARDS[id].signature) deck.push(freshCard(id, deck.length + 1));
  }
  if (options.mode === 'tomb') {
    for (let i = 0; i < bounded(options.embers ?? 0, 0, 2); i++) {
      deck.push({ ...freshCard('ember', deck.length + 1), seedEmber: true, warmth: 1 });
    }
  }
  const chosen = auth.lock && deck.find(card => card.id === options.upgradeId);
  if (chosen) chosen.upgraded = true;
  return deck;
}

export function collectDeck(battle: Battle) {
  return [...battle.draw, ...battle.hand, ...battle.exhaust, ...battle.discard]
    .filter(card => !card.temporary && !card.borrowed).sort((a, b) => a.uid - b.uid)
    .map(({ held: _held, ...card }) => card);
}

export const handLimit = (b: Battle) => 8 - Number(b.spirits.includes('lone')) - Number(b.relics.includes('willow'));
export const playLimit = (b: Battle) => b.relics.includes('willow') ? 8 : swordAuthorities(b.enemy.rank).temper ? 12 : 14;
export const turnDraw = (b: Battle) => 5 - Number(b.relics.includes('stillCloud')) + 2 * Number(b.relics.includes('willow'));
export const turnEnergy = (b: Battle) => 3 + Number(b.relics.includes('wedge'));
export const echoReady = (b: Battle, card: CardDef) => b.playerRank >= 3 && b.lamps === 5 && card.kind === 'core';
export const isStrike = (c: CardDef) => c.damage > 0 || c.poise > 0;

/** A discount belongs to one physical slip, not every copy of a title. */
export function price(b: Battle, card: Card) {
  if (card.uid === b.freeUid) return 0;
  const c = CARDS[card.id];
  const ink = c.kind === 'power' && b.relics.includes('inkstone') && !b.inscribed;
  const reduction = Number(echoReady(b, c)) + Number(b.discountUid === card.uid)
    + Number(b.thunderReady && c.kind === 'core') + (card.held ?? 0);
  return Math.max(0, (ink ? Math.floor(c.cost / 2) : c.cost) - reduction);
}

/** The pile top is index zero. Do not reshuffle or advance RNG when the hand is full. */
export function draw(battle: Battle, count: number) {
  while (count-- > 0 && battle.hand.length < handLimit(battle)) {
    if (!battle.draw.length) {
      if (!battle.discard.length) break;
      battle.draw = shuffle(battle.discard, battle);
      battle.discard = [];
    }
    const card = battle.draw.shift();
    if (card) battle.hand.push(card);
  }
}

export function conjure(battle: Battle, id: string, count = 1) {
  for (let n = 0; n < count; ++n) {
    const card = { ...freshCard(id, battle.nextUid++), temporary: true };
    if (battle.hand.length < handLimit(battle)) battle.hand.push(card);
    else battle.exhaust.push(card);
  }
}

export function lendEmber(b: Battle, count: number, opening = false) {
  for (let i = 0; i < count; i++) {
    const scar = { ...freshCard('ember', b.nextUid++), borrowed: true };
    if (opening) b.draw.push(scar);
    else if (b.hand.length < handLimit(b)) b.hand.push(scar);
    else b.discard.push(scar);
  }
}

/** Only the first scar in this run gets the rank-six shortcut. */
export function warmCard(card: Card, short: boolean, flint = false): Card {
  const warmth = card.warmth + 1 + Number(flint);
  if (warmth < (short ? 2 : 3)) return { ...card, warmth };
  const { seedEmber: _consumed, ...blade } = card;
  return { ...blade, warmth, id: 'tempered' };
}
