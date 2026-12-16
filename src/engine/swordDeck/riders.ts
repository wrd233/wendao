import { CARDS } from '../../data/swordDeck/cards';
import { hit, light, note, shock } from './flow';
import { conjure, draw, lendEmber, next, warmCard } from './pack';
import type { Battle, Card, CardDef } from './types';

/** Only entering a new sword, not playing its new face, consumes a seed. */
function temper(b: Battle, card: Card) {
  const next = warmCard(card, card.uid === b.warmedUid, b.flintReady);
  b.flintReady = false;
  if (next.id === 'tempered') {
    b.stats.tempered++;
    if (card.seedEmber) b.stats.seedTempered++;
    note(b, '雷烬褪尽 · 百炼破劫斩已成。');
  }
  return next;
}

export function resolveRider(b: Battle, info: CardDef, embers: readonly Card[]) {
  switch (info.effect) {
    case 'volley': conjure(b, 'flying', 2); break;
    case 'wind': conjure(b, 'flying'); break;
    case 'focus': b.focused = true; break;
    case 'shock': shock(b, 2); break;
    case 'venom': b.enemy.poison = Math.min(18, b.enemy.poison + 3); break;
    case 'orbit': b.stars = Math.min(6, b.stars + 2); break;
    case 'reflect': {
      const reflected = Math.min(3, b.stars);
      b.parry += 4 * reflected;
      b.stars -= reflected;
      break;
    }
    case 'energy': b.energy++; break;
    case 'seedEmber': lendEmber(b, 1); break;
    case 'forkEmber': lendEmber(b, 2); break;
    case 'wildfire':
      // Only the scars visible when the move was chosen. A scar just drawn
      // by a break cannot retroactively strengthen this strike.
      b.hand = b.hand.map(c => embers.includes(c) ? temper(b, c) : c);
      break;
    case 'multiply': b.enemy.poison = Math.min(18, b.enemy.poison * 2); break;
    case 'blood': {
      const wound = Math.min(3, b.hp - 1);
      b.hp -= wound;
      b.stats.taken += wound;
      b.energy += wound === 3 ? 2 : Number(wound > 0);
      if (wound && b.powers.includes('shellPact')) b.bloodEdge += 6;
      break;
    }
    case 'leech': b.hp = Math.min(b.maxHp, b.hp + Math.min(6, b.enemy.poison)); break;
    case 'constellation': b.stars = 0; break;
    case 'riposte':
      if (b.enemy.intent.damage) b.parry += 10;
      else b.stars = Math.min(6, b.stars + 3);
      break;
    case 'lantern': light(b, 2); break;
  }
}

/** A single *played* card can scatter once. Overflow, unplayed phantoms,
 * echoes and the residue of an active pact never cast additional cards. */
function scatter(b: Battle) {
  b.stats.scattered++;
  b.scatterCount++;
  if (b.relics.includes('pearl')) hit(b, 0, 2, false);
  if (b.relics.includes('twig')) {
    const pool = Object.values(CARDS).filter(c => c.form === b.form && !c.seal && !c.signature);
    if (pool.length) {
      b.rng = next(b.rng);
      const learnt = pool[Math.floor(b.rng * pool.length / 4294967296)];
      conjure(b, learnt.id);
      note(b, '枯木生枝 · 偶悟' + learnt.name + '。');
    }
  }
  if (b.powers.includes('windPact')) {
    b.block += 2;
    if (b.scatterCount <= 2) draw(b, 1);
  }
}

/** Resolve once after the cut. A new stance sits out this fight but returns
 * to the persistent deck via collectDeck. No triggers invoke the reducer. */
export function afterPlay(b: Battle, card: Card, info: CardDef) {
  if (info.draw) draw(b, info.draw);
  if (info.kind === 'power') {
    if (!b.inscribed && b.relics.includes('inkstone')) draw(b, 1);
    b.inscribed = true;
    if (b.powers.includes(card.id)) {
      note(b, info.name + '已明，另抽一简。');
      draw(b, 1);
    } else {
      b.powers.push(card.id);
      note(b, info.name + ' · 此战心法常明。');
    }
    b.exhaust.push(card);
  } else if (info.effect === 'warm') {
    const warmed = temper(b, card);
    if (warmed.id === 'tempered') b.hand.push(warmed);
    else {
      b.discard.push(warmed);
      note(b, '煨过一回。刃上已有一点光。');
    }
    if (b.powers.includes('emberPact')) {
      b.energy++;
      shock(b, 2);
    }
  } else if (card.temporary || info.exhaust) {
    b.exhaust.push(card);
    scatter(b);
  } else b.discard.push(card);
  if (b.relics.includes('sheath') && b.stats.plays % 6 === 0) {
    hit(b, 0, 7, false);
    note(b, '无刃剑鞘 · 六简一鸣。');
  }
  if (b.relics.includes('bamboo') && !b.hand.length && b.emptyDraws < 2) {
    draw(b, 1);
    if (b.hand.length) {
      b.emptyDraws++;
      note(b, '空手竹环 · 掌中又来一简。');
    }
  }
}
