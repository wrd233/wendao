import { CARDS } from '../../data/swordDeck/cards';
import { playLimit } from './pack';
import { projectCard, projectGuard, type CardProjection, type GuardProjection } from './projection';
import type { Battle, BattleAction } from './types';

export type FilmPower = 'rich' | 'eco' | 'still';
export type BeatName = 'cast' | 'hit' | 'intent' | 'lunge' | 'resolve' | 'deal' | 'still';
type Preview = CardProjection | GuardProjection | null;
export interface Beat { name: BeatName; ms: number; paintMs?: number; shown: Battle }
export interface Impact {
  hero: string[];
  foe: string[];
  breaks: boolean;
  strikes: boolean;
  guards: boolean;
  wounded: boolean;
}
interface FilmOptions { power: FilmPower; fast: boolean; preview?: Preview }
export interface BattleFilm {
  beats: Beat[];
  power: FilmPower;
  action: BattleAction;
  target: 'hero' | 'foe';
  cast: Impact;
  reply: Impact;
  discard: number[];
  deal: number[];
  spacing: number;
  travel: number;
}

const signed = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);

// All displayed losses are actual deltas. A closed proof, armor or the last
// point of HP may bound a much larger printed attack. Expired guard is not
// damage blocked; a broken charge, fatal ember or riposte may cancel a strike.
function impact(a: Battle, b: Battle, guard?: GuardProjection): Impact {
  const hero: string[] = [], foe: string[] = [];
  const breaks = b.stats.breaks > a.stats.breaks;
  const health = b.enemy.hp - a.enemy.hp;
  const poise = breaks ? a.enemy.poise : a.enemy.poise - b.enemy.poise;
  const blocked = b.stats.blocked - a.stats.blocked;
  const struck = !!guard?.incoming;
  if (health) foe.push(signed(health));
  if (poise > 0) foe.push('削定 −' + poise);
  if (breaks) foe.push(b.stats.interrupts > a.stats.interrupts ? '破定！蓄力已断' : '破定！');
  if (!guard && b.enemy.block < a.enemy.block) foe.push('护盾 −' + (a.enemy.block - b.enemy.block));
  if (guard && b.enemy.block > a.enemy.block) foe.push('护盾 +' + (b.enemy.block - a.enemy.block));
  if (blocked) hero.push('挡下 ' + blocked);
  if (guard?.emberDamage) hero.push('余烬 −' + guard.emberDamage);
  if (guard?.damageTaken) hero.push(signed(-guard.damageTaken));
  if (!guard && b.hp !== a.hp) hero.push(signed(b.hp - a.hp));
  if (!guard && b.block > a.block) hero.push('护盾 +' + (b.block - a.block));
  if (!guard && b.energy > a.energy) hero.push('剑气 +' + (b.energy - a.energy));
  return { hero, foe, breaks, strikes: struck, guards: !!blocked || (!guard && b.block > a.block),
    wounded: guard ? !!guard.damageTaken : b.hp < a.hp };
}

// On a forced end the guard/poise just gained may already have been cleared.
// The projection's scalar trace is for display only, never passed to commit.
function beforeReply(b: Battle, uid: number, p: CardProjection): Battle {
  const m = p.immediate;
  return {
    ...b, ...m, stats: { ...b.stats, ...m.stats }, hand: b.hand.filter(c => c.uid !== uid),
    enemy: { ...b.enemy, ...m.enemy, open: b.enemy.open || p.breaks,
      intent: p.interrupts ? { ...b.enemy.intent, damage: 0, block: 0, name: '蓄力已断' } : b.enemy.intent },
  };
}

function handChange(a: Battle, b: Battle) {
  const discard: number[] = [], keep = new Set<number>();
  // A reshuffle can deal a discarded UID straight back. Only slips that
  // actually stay on the table should be exempt from both movements.
  a.hand.forEach((c, i) => {
    const retained = CARDS[c.id].retain || a.relics.includes('stillCloud')
      || (i === 0 && a.turn === 1 && a.relics.includes('reed'));
    if (retained && b.hand.some(next => next.uid === c.uid)) keep.add(c.uid);
    else if (!b.exhaust.some(next => next.uid === c.uid)) discard.push(c.uid);
  });
  return { discard, deal: b.hand.filter(c => !keep.has(c.uid)).map(c => c.uid) };
}

/** Plan a single accepted action. No clock, ambient randomness or writes.
 * The last beat always displays the actual committed object, not a preview. */
export function planBattleFilm(before: Battle, action: BattleAction, after: Battle,
  { power, fast, preview }: FilmOptions): BattleFilm {
  const ms = (n: number) => Math.round(n * (fast ? .45 : 1));
  const beats: Beat[] = [];
  let played = action.type === 'end' ? before : after;
  let guard: GuardProjection | undefined;
  if (action.type === 'end') guard = preview && !('next' in preview) ? preview : projectGuard(before);
  if (action.type === 'play' && before.plays + 1 >= playLimit(before)) {
    const p = preview && 'next' in preview ? preview : projectCard(before, action.uid);
    if (p?.autoEnded) {
      played = beforeReply(before, action.uid, p);
      guard = p;
    }
  }
  const cast = impact(before, played);
  const reply = impact(played, after, guard);
  const slip = action.type === 'play' && before.hand.find(c => c.uid === action.uid);
  const art = slip && CARDS[slip.id];
  const offensive = art ? art.kind !== 'guard' && (art.damage || art.poise || cast.foe.length)
    : action.type === 'soul' || cast.foe.length;
  const { discard, deal } = after.turn !== before.turn ? handChange(played, after) : { discard: [], deal: [] };
  const spacing = ms(44), travel = ms(152);
  if (power === 'still') {
    beats.push({ name: 'still', ms: ms(260), shown: after });
  } else {
    if (action.type !== 'end') {
      beats.push({ name: 'cast', ms: ms(132), shown: before }, { name: 'hit', ms: ms(208), shown: played });
    }
    if (guard) {
      // Keep the old intent and cards under the defender until the response
      // lands. A non-attacking declaration never animates a phantom sword.
      const resolving: Battle = deal.length ? {
        ...after, turn: played.turn, energy: played.energy, hand: played.hand, draw: played.draw,
        discard: played.discard, enemy: { ...after.enemy, intent: played.enemy.intent },
      } : after;
      beats.push({ name: 'intent', ms: ms(reply.strikes ? 150 : 188), shown: played });
      if (reply.strikes) beats.push({ name: 'lunge', ms: ms(120), shown: played });
      beats.push({ name: 'resolve', ms: ms(205), shown: resolving });
      if (deal.length) beats.push({ name: 'deal', ms: travel + (deal.length - 1) * spacing, shown: after });
    }
  }
  // A finishing blow must not unmount the stage while the last hit points
  // are still on screen. Hold only the final ink, not the sword movement.
  const last = beats[beats.length - 1];
  if (after.result !== 'playing' && power !== 'still') {
    last.paintMs = last.ms;
    last.ms = ms(468); // 180 ms afterimage delay + 220 ms slide + frame budget
  }
  return { beats, power, action, target: offensive ? 'foe' : 'hero', cast, reply, discard, deal, spacing, travel };
}

/** Admission and ownership are independent of the film clocks. A second
 * touch may arrive before React has delivered the first action's receipt. */
export interface FilmTicket {
  before: Battle;
  action: BattleAction;
  receipt?: Battle;
  follow?: BattleAction;
}

// After a turn changes, each rejected fast release restarts this brief
// quiet period. It catches a burst stretching across the end of the film,
// including when a busy browser delivers successive releases more slowly.
const sealQuietMs = 320;

export class FilmGate {
  private ticket?: FilmTicket;
  private justEnded?: { battle: Battle; until: number };

  request(before: Battle, action: BattleAction, shown: Battle, now: number): FilmTicket | 'queued' | 'deny' | 'fold' {
    const current = this.ticket;
    if (before.result !== 'playing') return 'deny';
    if (current && !current.receipt) {
      if (current.before === before && current.action.type === 'play' && !current.follow &&
          (action.type === 'end' || action.type === 'soul' || action.type === 'domain' || action.type === 'switch')) {
        current.follow = action;
        return 'queued';
      }
      return 'deny';
    }
    if (current?.receipt && current.receipt !== before) return 'deny';
    if (action.type === 'end' && this.foldEnd(before, now)) return 'fold';
    if (shown.turn !== before.turn) return 'fold';
    if (current && action.type === 'play' && current.action.type === 'play'
        && current.action.uid === action.uid && current.before.turn === before.turn) return 'deny';
    return this.ticket = { before, action };
  }

  /** A tap on a visually closing seal can shorten its own film, but it
   * must not enter the pending input path or submit any command. */
  foldEnd(battle: Battle, now: number) {
    const seal = this.justEnded;
    if (seal?.battle !== battle || (this.ticket?.receipt !== battle && now >= seal.until)) return false;
    seal.until = Math.max(seal.until, now + sealQuietMs);
    return true;
  }

  owns(ticket: FilmTicket) { return this.ticket === ticket; }

  land(ticket: FilmTicket, after: Battle, now: number, duration: number) {
    if (!this.owns(ticket) || ticket.receipt || after === ticket.before) return;
    ticket.receipt = after;
    if (after.turn !== ticket.before.turn) {
      this.justEnded = { battle: after, until: now + Math.max(sealQuietMs, duration) };
    }
    if (after.result === 'playing' && after.turn === ticket.before.turn) return ticket.follow;
  }

  clear(ticket?: FilmTicket) {
    if (!ticket || this.owns(ticket)) this.ticket = undefined;
  }
}
