import { CARDS } from '../../data/swordDeck/cards';
import { EXAMINERS } from '../../data/swordDeck/examiners';
import { RELICS, SPIRITS } from '../../data/swordDeck/relics';
import { announce, critical, cut, endTurn, heat, hit, light, note, shock, type TurnTrace } from './flow';
import {
  bounded, conjure, draw, echoReady, initialDeck, isStrike, lendEmber, next, price, shuffle,
  swordAuthorities, turnDraw, turnEnergy,
} from './pack';
import { afterPlay, resolveRider } from './riders';
import type { Battle, BattleAction, BattleOptions, Card, CardDef, Enemy } from './types';

const potionIds = new Set(['heal', 'guard', 'energy', 'draw', 'might']);

export function createBattle(options: BattleOptions): Battle {
  const rights = swordAuthorities(options.playerRank);
  const rank = bounded(options.enemyRank, 1, 7);
  const exam = EXAMINERS[rank - 1];
  const elite = options.mode === 'exam' || !!options.elite || !!options.boss;
  const hpScale = options.mode === 'exam' ? 100 : options.boss ? 95 : elite ? 80 : 56;
  const enemyHp = Math.round(exam.hp * hpScale / 100);
  const maxPoise = Math.max(12, Math.round(exam.poise * (elite ? 1 : 0.85)));
  const relics = [...new Set([...(options.relics ?? []), options.boon ?? ''])]
    .filter(key => Object.hasOwn(RELICS, key));
  const spirits = [...new Set(options.spirits)]
    .filter(key => Object.hasOwn(SPIRITS, key)).slice(0, rights.spiritSlots);
  const enemy: Enemy = {
    rank, form: exam.form, name: exam.name, hp: enemyHp, maxHp: enemyHp, block: 0,
    poise: maxPoise - (relics.includes('knot') ? 3 : 0), basePoise: maxPoise, maxPoise,
    open: false, fortified: false, fortitude: 0, intent: exam.intents[0],
    shock: 0, poison: 0, pressure: 0, lamps: 0, healed: false,
  };
  const seed = options.seed >>> 0;
  const maxHp = bounded(options.maxHp ?? 80, 80, 89);
  const beforeSalve = bounded(options.hp ?? maxHp, 1, maxHp);
  const hp = Math.min(maxHp, beforeSalve + (relics.includes('salve') ? 4 : 0));
  const powers = [...new Set(options.powers)].filter(id => Object.hasOwn(CARDS, id) && CARDS[id].kind === 'power');
  const deck = initialDeck(options);
  const inscription = rights.soul ? bounded(options.inscription ?? 0, 0, 9) : 0;
  const b: Battle = {
    seed, rng: seed, nextUid: Math.max(...deck.map(c => c.uid)) + 1,
    mode: options.mode, elite, form: options.form,
    secondary: rights.swap && options.secondary !== options.form ? options.secondary : undefined,
    playerRank: rights.rank, enemy, intentOffset: options.mode === 'exam' ? 0 : next(seed) % exam.intents.length,
    hp, maxHp, energy: 0,
    block: bounded(options.openingBlock ?? 0, 0, 6) + (relics.includes('mirror') ? 6 : 0)
      + (relics.includes('salve') && beforeSalve * 10 <= maxHp * 3 ? 8 : 0) + (relics.includes('cloak') ? 14 : 0),
    lamps: Number(rights.lamps && relics.includes('bronze')), stars: powers.includes('zhoutianSeal') ? 2 : 0,
    parry: 0, focused: false,
    powers, emptyDraws: 0, scatterCount: 0, bloodEdge: 0, inscribed: false, firstGuard: true,
    flintReady: relics.includes('flint'),
    turn: 1, plays: 0, heat: 0, hand: [], draw: [], discard: [], exhaust: [],
    relics, spirits, inscription, thunderReady: spirits.includes('thunder') && inscription > 0,
    pulseReady: true, switched: false, soulReady: rights.soul && !!options.soul, domainReady: rights.domain,
    potions: (options.potions ?? []).slice(0, rights.potionSlots).map(id => potionIds.has(id) ? id : ''),
    attacked: false, rhythm: 'none',
    stats: {
      plays: 0, breaks: 0, interrupts: 0, openDamage: 0, openKill: false, lit: 0, echoes: 0,
      overheats: 0, idleTurns: 0, blocked: 0, taken: 0, wastedEnergy: 0, tempered: 0,
      switches: 0, desperate: 0, parries: 0, byCard: {}, seedTempered: 0, scattered: 0,
    },
    log: [], result: 'playing',
  };
  if (options.proofGap !== undefined) b.proof = { phase: 1, hit: false, gap: bounded(options.proofGap, 0, 2), count: 0 };
  b.energy = turnEnergy(b) + Number(relics.includes('flint'));
  b.draw = deck;
  if (relics.includes('wedge')) lendEmber(b, 2, true);
  b.warmedUid = rights.temper ? b.draw.find(c => c.id === 'ember' || c.id === 'tempered')?.uid : undefined;
  b.draw = shuffle(b.draw, b);
  // Each named slip is still the original card with its original UID. No
  // free copies when a carried deck is reshuffled or a fight is restored.
  for (const id of [...new Set(options.signatures)].reverse()) {
    const at = b.draw.findIndex(c => c.id === id && CARDS[c.id].signature);
    if (at >= 0) b.draw.unshift(...b.draw.splice(at, 1));
  }
  const locked = rights.lock ? b.draw.findIndex(c => c.id === options.lockId) : -1;
  if (locked >= 0) b.draw.unshift(...b.draw.splice(locked, 1));
  draw(b, turnDraw(b) + Number(relics.includes('reed')));
  enemy.intent = announce(b);
  return b;
}

function turnCopy(b: Battle): Battle {
  // Cards are immutable values. Every collection that can change is detached
  // before resolving the action; no browser clone API, timers or ambient RNG.
  return {
    ...b, hand: b.hand.slice(), draw: b.draw.slice(), discard: b.discard.slice(), exhaust: b.exhaust.slice(),
    potions: b.potions.slice(), powers: b.powers.slice(), enemy: { ...b.enemy }, log: b.log.slice(),
    proof: b.proof && { ...b.proof }, stats: { ...b.stats, byCard: { ...b.stats.byCard } },
  };
}

/** Up-front numbers used by both the UI and resolution. Enemy block and the
 * closed proof's half-way stop are separate; future hits use their own window. */
export function cardInfo(b: Battle, card: Card): CardDef {
  const base = CARDS[card.id];
  const cost = price(b, card);
  let { damage, poise, block, description } = base;
  const e = b.enemy;
  if (card.upgraded) {
    if (damage) damage += 3;
    if (poise) poise += 2;
    if (block || (!damage && !poise)) block += 3;
  }
  if (base.effect === 'warm') {
    const needed = b.warmedUid === card.uid ? 2 : 3;
    const steps = Math.max(1, needed - card.warmth - Number(b.flintReady));
    description = `再温养${steps}次化剑，留掌中伤二。`;
  }
  if (base.effect === 'distill') block += Math.min(e.poison, 9);
  if (base.effect === 'blood' && b.hp <= 3)
    description = description.replace('舍三血回二气', b.hp > 1 ? '留一血回一气' : '仅余一血，不舍不回');
  if (base.effect === 'thunder') {
    damage += 4 * e.shock;
    poise += 2 * e.shock;
  }
  if (base.effect === 'burst') {
    damage += 2 * e.poison;
    poise += e.poison;
  }
  if (base.effect === 'allIn') {
    const rest = Math.max(0, b.energy - cost);
    damage += rest * 9;
    poise += rest * 4;
  }
  if (base.effect === 'bulwark') {
    damage += Math.floor(b.block / 2);
    poise += Math.floor(b.block / 2);
  }
  if (base.effect === 'constellation') {
    damage += 4 * b.stars;
    poise += 3 * b.stars;
  }
  if (base.effect === 'wildfire') damage += 6 * b.hand.filter(c => c.id === 'ember').length;
  if (base.effect === 'scatter') damage += Math.min(16, 2 * b.stats.scattered);
  if (base.effect === 'pursuit') poise += Math.min(12, 2 * b.plays);
  if (block && b.relics.includes('river')) block += 2;
  if (block && b.relics.includes('cloak')) block = Math.floor(block * 130 / 100);
  if (isStrike(base)) {
    damage += 3 * (card.held ?? 0) + b.bloodEdge;
    if (!b.attacked && critical(b)) poise += 4;
    if (!b.attacked && b.relics.includes('quill')) poise++;
    if (critical(b) && b.relics.includes('bone')) damage += 2;
    if (base.effect === 'finisher' && e.open) damage += 6;
    if (b.focused) {
      damage = Math.floor(damage * 1.5);
      if (base.effect === 'cleave') poise = Math.floor(poise * 1.5);
      if (b.powers.includes('peakPact')) poise += 7;
    }
    if (e.open && b.spirits.includes('lone')) damage += 5;
    // No per-hit multiplier on zero-cost generated blades.
    if (b.spirits.includes('breaker')) poise += 4 * cost;
    if (base.kind === 'core' && b.pulseReady) {
      damage += Math.ceil(b.inscription / 3);
      if (b.spirits.length === 2) poise += 2;
    }
    if (!cost && e.open && b.powers.includes('snowPact')) damage *= 2;
    damage = cut(b, damage);
  }
  if (base.kind === 'guard' && b.powers.includes('ironPact')) poise += Math.floor(block / 2);
  return { ...base, damage, poise, block, cost, description };
}

function usable(b: Battle, a: BattleAction) {
  if (b.result !== 'playing') return false;
  switch (a.type) {
    case 'play': return b.hand.some(c => c.uid === a.uid && price(b, c) <= b.energy);
    case 'end': return true;
    case 'switch': return !!b.secondary && !b.switched && b.playerRank >= 5;
    case 'soul': return b.soulReady && b.playerRank >= 4;
    case 'domain': return b.domainReady && b.playerRank === 7;
    case 'potion': return Number.isInteger(a.slot) && potionIds.has(b.potions[a.slot])
      && (b.potions[a.slot] !== 'heal' || b.hp < b.maxHp);
    default: return false;
  }
}

export function legalActions(b: Battle): BattleAction[] {
  if (b.result !== 'playing') return [];
  const actions: BattleAction[] = [
    ...b.hand.map(c => ({ type: 'play' as const, uid: c.uid })),
    ...b.potions.map((_, slot) => ({ type: 'potion' as const, slot })),
    { type: 'switch' }, { type: 'soul' }, { type: 'domain' }, { type: 'end' },
  ];
  return actions.filter(a => usable(b, a));
}

function switchForm(b: Battle) {
  if (!b.secondary) return;
  [b.form, b.secondary] = [b.secondary, b.form];
  b.switched = true;
  b.stats.switches++;
  light(b, 1);
  if (b.relics.includes('rattle')) draw(b, 1);
  switch (b.form) {
    case 'flying_sword': conjure(b, 'flying'); break;
    case 'heavy_melee': b.focused = true; break;
    case 'thunder_cast': shock(b, 2); draw(b, 1); break;
    case 'venom_aura': b.block += Math.min(10, 3 + b.enemy.poison); break;
    case 'orbit_array': {
      b.block += 4;
      const chosen = shuffle(b.hand.filter(c => price(b, c) > 0), b)[0];
      if (chosen) b.discountUid = chosen.uid;
      break;
    }
  }
  note(b, '易兵变招 · 心灯相应。');
}

function play(b: Battle, uid: number, trace?: TurnTrace) {
  const [held] = b.hand.splice(b.hand.findIndex(c => c.uid === uid), 1);
  const info = cardInfo(b, held);
  const { held: _spent, ...card } = held;
  const isCore = info.kind === 'core';
  const firstCore = isCore && b.pulseReady;
  const echo = echoReady(b, info);
  const attacking = isStrike(CARDS[card.id]);
  const firstAttack = attacking && !b.attacked;
  const scars = info.effect === 'wildfire' ? b.hand.filter(c => c.id === 'ember') : [];
  b.energy = info.effect === 'allIn' ? 0 : b.energy - info.cost;
  if (b.freeUid === uid) delete b.freeUid;
  if (b.discountUid === uid) delete b.discountUid;
  b.plays++;
  b.stats.plays++;
  b.stats.byCard[card.id] = (b.stats.byCard[card.id] ?? 0) + 1;
  if (echo) {
    b.lamps = 0;
    b.stats.echoes++;
  }
  if (attacking || info.block) {
    const rhythm = attacking ? 'offense' : 'guard';
    if (b.rhythm !== 'none' && b.rhythm !== rhythm) light(b, 1);
    b.rhythm = rhythm;
  }
  if (attacking) {
    if (firstAttack && critical(b)) b.stats.desperate++;
    b.attacked = true;
    b.focused = false;
    b.bloodEdge = 0;
  }
  if (isCore) b.pulseReady = false;
  if (info.effect === 'thunder') b.enemy.shock = b.powers.includes('cloudPact') ? Math.floor(b.enemy.shock / 2) : 0;
  if (info.effect === 'burst') b.enemy.poison = b.powers.includes('poisonPact') ? Math.floor(b.enemy.poison / 2) : 0;
  b.block += info.block;
  // A guard may strip poise with a pact, but never stands in for a manual sword proof.
  hit(b, info.damage, info.poise, attacking);
  if (echo) {
    b.block += Math.floor(info.block / 2);
    // A shadow copies numbers, not triggers: no second draw, cast, thaw or refund.
    hit(b, Math.floor(info.damage / 2), Math.floor(info.poise / 2), false);
    if (b.relics.includes('candle')) light(b, 2);
    if (b.relics.includes('bronze')) draw(b, 1);
    note(b, '剑心通明 · 残影回锋。');
  }
  if (isCore && b.thunderReady) {
    b.thunderReady = false;
    shock(b, 2);
  }
  if (firstAttack && b.powers.includes('qingmingSeal')) conjure(b, 'flying');
  if (firstCore && b.powers.includes('jiuxiaoSeal')) shock(b, 2);
  if (firstCore && b.powers.includes('mingwangSeal')) b.block += 6;
  if (b.firstGuard && info.kind === 'guard') {
    b.firstGuard = false;
    if (b.powers.includes('jiuyouSeal')) b.enemy.poison = Math.min(18, b.enemy.poison + 3);
  }
  resolveRider(b, info, scars);
  afterPlay(b, card, info);
  if (b.result === 'playing') heat(b, trace);
}

export function stepBattle(battle: Battle, action: BattleAction): Battle {
  return resolveAction(battle, action);
}

// Shared with the projection, not a second implementation of the rules.
export function resolveAction(battle: Battle, action: BattleAction, trace?: TurnTrace): Battle {
  if (!usable(battle, action)) return battle;
  const b = turnCopy(battle);
  switch (action.type) {
    case 'play': play(b, action.uid, trace); break;
    case 'end': endTurn(b, trace); break;
    case 'switch': switchForm(b); break;
    case 'potion':
      switch (b.potions[action.slot]) {
        case 'heal': b.hp = Math.min(b.maxHp, b.hp + 14); break;
        case 'guard': b.block += 10; break;
        case 'draw': draw(b, 2); break;
        case 'energy': b.energy++; break;
        case 'might': b.focused = true; break;
      }
      b.potions[action.slot] = '';
      break;
    case 'soul':
      b.soulReady = false;
      hit(b, cut(b, 7), 5, false);
      note(b, '器魂出鞘，替你试探虚实。');
      break;
    case 'domain':
      b.domainReady = false;
      b.lamps = 5;
      b.energy++;
      draw(b, 1);
      note(b, '万兵归宗 · 剑域开，五灯明。');
      break;
  }
  return b;
}
