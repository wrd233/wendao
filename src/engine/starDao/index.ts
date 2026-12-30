import type { GameState } from '../../types/game';
import { starPlays } from '../../data/starDao/dramaIndex';
import { append, acts, bind, damaged, decode, isSign } from './paper';
import { isPair, linkedLaws, starGuesses } from './inquiry';
import type { Omen, StarAct, StarBook, StarCommand } from './model';
import { landmark, observe, outcome, skyIds, tick, WATCH } from './sky';

export { STAR_SIGNS } from '../../data/starDao/omens';
export { starGuesses };
export type * from './model';

export function readStars(s: GameState): StarBook {
  return decode(s)?.book ?? damaged;
}

export function starSky(s: GameState, book = readStars(s)): Omen[] {
  if (book.damaged) return [];
  if (book.pending) return book.pending.omens;
  const sky = observe(s);
  return skyIds(sky, book.total).map(id => landmark(id, sky));
}

export function starWait(s: GameState, book = readStars(s)) {
  const record = decode(s);
  if (!record || book.damaged) return { ready: false, note: '手记有残页，暂不添字。' };
  const draft = record.paper.pending;
  if (!draft || record.book.revision !== book.revision) return { ready: false, note: '择两处，看它们如何相应。' };
  const now = observe(s);
  const witness = outcome(draft.sign, draft.before, now);
  if (witness) return { ready: true, note: witness.evidence };
  const remaining = Math.ceil((WATCH - (now.tick - draft.before.tick)) / 10);
  return { ready: false, note: '再候' + remaining + '息，离席修行亦可。' };
}

export function starActStatus(book: StarBook, act: StarAct): 'locked' | 'ready' | 'read' {
  const index = acts.indexOf(act);
  if (book.damaged || index < 0) return 'locked';
  if (book.choices[act] !== undefined) return 'read';
  return book.total > index && (!index || book.choices[acts[index - 1]] !== undefined) ? 'ready' : 'locked';
}

/** An analogy in the player's book is never a paid, equipped or verified law.
 * Active loadouts and their benefits stay entirely with the original engine. */
export function starResonance(book: StarBook, lawId: string) {
  const related = book.entries.filter(e => e.lawIds.includes(lawId));
  // Repeated ordinary confirmations must not paint over a counterexample.
  const exception = related.filter(e => e.verdict === 'refuted').at(-1);
  if (!exception && book.earlierRefutations?.includes(lawId))
    return { title: '旧笺相照', note: '旧说曾有反例，时辰仍可依。', broken: true };
  const entry = exception ?? related[0];
  if (entry) {
    const title = starPlays[acts[entry.round - 1]]?.title ?? entry.omens[0].title;
    return { title, note: entry.insight, broken: !!exception };
  }
  return book.olderLaws?.includes(lawId) ? { title: '旧笺相照', note: '早年手记中也有过相似的天时。', broken: false } : null;
}

/** Submit the returned patch through chronicleAction only. This function
 * never writes storage, advances the world, pays currency or starts a battle. */
export function starAction(s: GameState, command: StarCommand): Partial<GameState> | null {
  const record = decode(s, true);
  if (!record || !s.unlockedSystems.includes('talents') || command.revision !== record.book.revision) return null;
  const { paper, book } = record;
  switch (command.type) {
    case 'predict': {
      const { pair, sign, guess } = command;
      if (paper.pending || !isPair(pair) || !isSign(sign) ||
          !starGuesses(book, pair).some(g => g.id === guess)) return null;
      const before = observe(s);
      const offered = skyIds(before, book.total);
      if (!pair.every(id => offered.includes(id))) return null;
      const links = linkedLaws(book.total, pair, sign);
      return bind(s, { ...paper, pending: { pair: [...pair], guess, sign, before, links } });
    }
    case 'reveal': {
      const draft = paper.pending;
      const after = observe(s);
      if (!draft || !outcome(draft.sign, draft.before, after)) return null;
      return bind(s, append(record, { ...draft, after }));
    }
    case 'choose': {
      const { act, choice } = command;
      if (starActStatus(book, act) !== 'ready' || (choice !== 0 && choice !== 1)) return null;
      const reading = { choice, page: book.total, tick: tick(s) };
      return bind(s, { ...paper, readings: [...paper.readings, reading] });
    }
    default: return null;
  }
}
