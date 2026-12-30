import {
  counterpart, eclipse, farBank, ferry, mooring, omenLaws, shoal, studies, type Inquiry,
} from '../../data/starDao/omens';
import { YEAR_SEC } from '../chronicle/livesClock';
import type { GuessId, OmenId, StarBook, StarEntry, StarGuess, StarPrediction, StarSign } from './model';
import { compare, landmark, outcome, type Sky } from './sky';

export type Pair = [OmenId, OmenId];
export interface Draft {
  pair: Pair;
  guess: GuessId;
  sign: StarSign | null;
  before: Sky;
  links?: string[]; // The earliest leaves predate written marginal law names.
}
export interface Leaf extends Draft { after: Sky }

export function isPair(ids: readonly OmenId[]): ids is Pair {
  return Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] &&
    ids.every(id => typeof id === 'string' && Object.hasOwn(counterpart, id));
}

function question(total: number, broken: boolean, [first, second]: Pair): Inquiry {
  if (total === 0) return eclipse;
  if (total === 1) return broken ? mooring : ferry;
  if (total === 2) return broken ? farBank : shoal;
  // The exception opens a second channel: alternate near and distant sites.
  // A theory is no longer forced on someone just because they discarded it.
  return studies[broken && total % 2 ? second : first];
}

function hypotheses(q: Inquiry, second: OmenId): StarGuess[] {
  const prediction = q.prediction;
  return [
    { id: 'moon', prediction, explanation: q.claim },
    { id: 'channel', prediction, explanation: q.doubt },
    { id: 'calendar', prediction, explanation: counterpart[second].claim },
  ];
}

export function starGuesses(book: StarBook, pair: readonly OmenId[]) {
  if (book.pending || book.damaged || !isPair(pair)) return [];
  return hypotheses(question(book.total, book.broken, pair), pair[1]);
}

const year = (start: number, sky: Sky) => start + Math.floor(sky.tick / (10 * YEAR_SEC));
export function describeDraft(start: number, total: number, broken: boolean, draft: Draft): StarPrediction {
  const { pair, sign, before } = draft;
  const guesses = hypotheses(question(total, broken, pair), pair[1]);
  return {
    round: total + 1, year: year(start, before), sign,
    omens: [landmark(pair[0], before), landmark(pair[1], before)],
    guess: guesses.find(g => g.id === draft.guess)!,
  };
}

/** The opening stories have one fixed affinity. Afterwards a landmark's
 * role is chosen by the reader: leading, or corroborating like a sign.
 * Never let the parity of the offering wheel hide half a site's echoes. */
export function linkedLaws(total: number, pair: Pair, sign: StarSign | null, legacy = false) {
  const laws = new Set<string>();
  if (total < 3) laws.add(['sumeru_wheel', 'return_journey', 'inverted_elements'][total]);
  const places = sign ? [...pair, sign] : pair;
  places.forEach((site, index) => {
    const echoes = omenLaws[site];
    const slot = legacy ? total % echoes.length : index === 0 && echoes.length > 1 ? 1 : 0;
    laws.add(echoes[slot]);
  });
  return [...laws];
}

export function settle(start: number, total: number, broken: boolean, leaf: Leaf): StarEntry | null {
  const { pair, guess, sign, before, after } = leaf;
  const witness = outcome(sign, before, after);
  if (!witness) return null;
  const q = question(total, broken, pair);
  const comparison = compare(pair[1], before, after);
  // The second site tests a necessary condition, not the date of the
  // forecast. In particular, a coincidence does not establish a cause.
  const refuted = guess === 'calendar' ? comparison.contradicted : guess === 'moon';
  const observation = q.testimony + (guess === 'calendar' ? comparison.record : '');
  const insight = guess === 'calendar'
    ? refuted ? '时辰相合，另一处却没有照着那句话走。' : '这一次两处相合。谁牵动了谁，容后再看。'
    : refuted ? q.lesson : '日子应了。那一句「' + q.doubt + '」，仍写在纸边，不落朱。';
  return {
    ...describeDraft(start, total, broken, leaf), ...witness,
    yearEnd: year(start, after), verdict: refuted ? 'refuted' : 'answered',
    title: refuted ? '破妄星律' : '识候星律', observation, insight,
    hidden: refuted ? q.leaf : null,
    lawIds: leaf.links?.slice() ?? linkedLaws(total, pair, sign, true),
  };
}
