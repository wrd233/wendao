// Offline test driver. There is deliberately no import from the table, the
// save system or a bot in the shipped game. Every tap goes through stepBattle.
import { CARDS, STARTERS } from '../../data/swordDeck/cards';
import type { CombatFormId } from '../combat/combatForm';
import { cardInfo, createBattle, legalActions, stepBattle } from './index';
import type { Battle, BattleAction, BattleOptions, CardDef } from './index';

export const forms = ['flying_sword', 'heavy_melee', 'thunder_cast', 'venom_aura', 'orbit_array'] as const satisfies readonly CombatFormId[];
export const policies = ['read', 'rush', 'first', 'guard'] as const;
export type Policy = typeof policies[number];

// Same seeds for every form, route and policy; no restart on an unlucky draw.
export function cohort(start: number, count: number) {
  return Array.from({ length: count }, (_, i) =>
    (Math.imul(start + i + 1, 0x9e3779b1) ^ 0x093a2026) >>> 0);
}

export type Counter = {
  fights: number; wins: number; turns: number; broken: number; breaks: number;
  interrupts: number; openKills: number; lit: number; peak: number; cards: Record<string, number>;
};
export function counter(): Counter {
  return { fights: 0, wins: 0, turns: 0, broken: 0, breaks: 0, interrupts: 0, openKills: 0, lit: 0, peak: 0, cards: {} };
}
export function total(rows: Counter[]) {
  const sum = counter();
  for (const row of rows) {
    for (const key of ['fights', 'wins', 'turns', 'broken', 'breaks', 'interrupts', 'openKills', 'lit'] as const) sum[key] += row[key];
    sum.peak = Math.max(sum.peak, row.peak);
    for (const [id, n] of Object.entries(row.cards)) sum.cards[id] = (sum.cards[id] ?? 0) + n;
  }
  return sum;
}

type Play = Extract<BattleAction, { type: 'play' }>;

// Score only the current hand and announced intent. No deck inspection,
// hidden random state, replaying a draw, or rollouts until a win is found.
type Preference = (b: Battle, card: CardDef) => number;
function score(b: Battle, action: Play, policy: Policy, preference?: Preference): number {
  const card = b.hand.find(c => c.uid === action.uid);
  if (!card) throw Error('出牌候选不在掌中');
  const c = cardInfo(b, card);
  if (policy === 'first') return -b.hand.indexOf(card);
  if (policy === 'guard') return c.kind === 'guard' ? c.block : -Infinity;
  if (policy === 'rush') return c.damage > 0 ? c.damage : -Infinity;
  const e = b.enemy;
  const threat = Math.max(0, e.intent.damage - (e.intent.kind === 'disrupt' ? Math.floor(b.block / 2) : b.block));
  const pressing = e.intent.kind === 'charge' && !e.open;
  const breakable = !e.open && e.poise > 0 && c.poise >= e.poise;
  const parry = Math.min(threat, c.block);
  const finish = c.damage >= e.hp + e.block && (!b.proof || (b.proof.phase === 2 && b.proof.count >= b.proof.gap));
  if (finish) return 1000;
  // A cheaper opening leaves room to spend the refund. Core cards get
  // priority only after approach, except when they themselves open the guard.
  const offense = c.damage + Math.min(e.poise, c.poise) * (pressing ? 2.1 : 1);
  const defense = parry * (b.hp <= threat ? 2.4 : .95);
  const setup = (c.draw ?? 0) * 2 + (
    c.effect === 'focus' && !b.focused && b.hand.some(h => h.id === 'cleave') ? 12
      : c.effect === 'volley' ? 9 : c.effect === 'wind' ? 5
        : c.effect === 'shock' ? 5 : c.effect === 'venom' ? 5
          : c.effect === 'orbit' ? 6 : c.effect === 'reflect' && threat > 0 ? b.stars * 4
            : c.effect === 'energy' ? 15 : c.kind === 'wound' && threat < b.hp ? 2 : 0);
  const tempo = breakable ? (pressing ? 34 : 17) : 0;
  return (offense + defense + setup + tempo) / (.6 + c.cost) + (preference?.(b, c) ?? 0);
}

export function decide(b: Battle, policy: Policy, preference?: Preference): BattleAction {
  let chosen: BattleAction = { type: 'end' };
  let best = -Infinity;
  for (const action of legalActions(b)) {
    // Identical support rules on all three offensive policies. The fourth
    // is a deliberately pure stall: neither a soul strike nor a counter.
    if (policy !== 'guard') {
      if (action.type === 'potion') {
        const id = b.potions[action.slot];
        if (id === 'heal' && b.hp <= b.maxHp - 20) return action;
        if (id === 'energy' && b.energy === 0 && b.hand.length && b.enemy.open) return action;
      }
      if (action.type === 'soul' && (b.enemy.open || b.enemy.intent.kind === 'charge')) return action;
      if (action.type === 'domain' && b.enemy.open) return action;
    }
    if (action.type !== 'play') continue;
    const weight = score(b, action, policy, preference);
    if (weight > best) { best = weight; chosen = action; }
  }
  return chosen;
}

export function fight(start: Battle, policy: Policy, row: Counter, trace?: BattleAction[], swap = false): Battle {
  let b = start;
  let lit = false;
  let inTurn = 0;
  let moves = 0;
  while (b.result === 'playing') {
    if (++moves > 800 || b.turn > 60) throw Error('未能收束：' + JSON.stringify({ policy, start }));
    const action = (swap && legalActions(b).find(a => a.type === 'switch')) || decide(b, policy);
    trace?.push(action);
    if (action.type === 'play') {
      const card = b.hand.find(c => c.uid === action.uid);
      if (!card) throw Error('手牌已失效');
      row.cards[card.id] = (row.cards[card.id] ?? 0) + 1;
      row.peak = Math.max(row.peak, ++inTurn);
    }
    const next = stepBattle(b, action);
    if (next === b) throw Error('合法行动没有推进：' + JSON.stringify({ action, b }));
    if (next.lamps === 5) lit = true;
    if (next.turn !== b.turn) inTurn = 0;
    b = next;
  }
  row.fights++;
  row.wins += Number(b.result === 'won');
  row.turns += b.turn;
  row.broken += Number(b.stats.breaks > 0);
  row.breaks += b.stats.breaks;
  row.interrupts += b.stats.interrupts;
  row.openKills += Number(b.stats.openKill);
  row.lit += Number(lit);
  return b;
}

export function nativeCore(form: CombatFormId) {
  return STARTERS[form].find(id => CARDS[id].form === form && CARDS[id].kind === 'core');
}

export function exam(form: CombatFormId, enemyRank: number, seed: number, proof = false): BattleOptions {
  const playerRank = Math.max(1, enemyRank - 1);
  return {
    mode: 'exam', form, seed, enemyRank, playerRank, soul: true, potions: ['heal', 'energy'],
    // First tier has no formal examiner. Top stress uses the maximum legal
    // realm gap (one tier at rank 2; two tiers thereafter) and a real kit.
    ...(proof && enemyRank > 1 && {
      proofGap: Math.min(2, enemyRank - 1), spirits: ['blood'], lockId: 'sunder', upgradeId: nativeCore(form),
    }),
  };
}

export function exams(seeds: number[], policy: Policy, proof = false) {
  return forms.map(form => Array.from({ length: proof ? 6 : 7 }, (_, i) => {
    const row = counter();
    for (const seed of seeds) fight(createBattle(exam(form, i + (proof ? 2 : 1), seed, proof)), policy, row);
    return row;
  }));
}
