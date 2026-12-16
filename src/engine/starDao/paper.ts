import { omenLaws, STAR_SIGNS } from '../../data/starDao/omens';
import type { GameState } from '../../types/game';
import { livesOf } from '../chronicle/livesClock';
import { describeDraft, isPair, linkedLaws, settle, type Draft, type Leaf } from './inquiry';
import type { StarAct, StarBook, StarChoice, StarEntry } from './model';
import { natural, skyIds, tick, validSky } from './sky';

export const acts: StarAct[] = ['well', 'ferry', 'river'];
export const isSign = (sign: unknown) => sign === null || STAR_SIGNS.some(s => s.id === sign);
const echoes = new Set(Object.values(omenLaws).flat());
const KEEP = 24;
const ORIGINS = 3;

interface Reading { choice: StarChoice; page: number; tick: number }
interface Earlier { count: number; broken: boolean; laws: string[]; counterLaws?: string[] }
export interface Paper {
  version: 1;
  life: number;
  start: number;
  earlier: Earlier;
  leaves: Leaf[];
  pending: Draft | null;
  readings: Reading[];
}
interface Binding { paper: Paper; seal: number }
export interface Decoded { paper: Paper; book: StarBook }

const blank: StarBook = {
  revision: 0, total: 0, broken: false, damaged: false, pending: null, entries: [], choices: {},
};
export const damaged: StarBook = { ...blank, damaged: true };

// V21 already stores the whole current volume, with its own exact save cut,
// backup / restore, replacement and stale-tab checks. No timestamp, RNG seed,
// scene id or localStorage handle can safely identify a particular character.
// This optional companion contains only bounded observations and decisions.
function seal(paper: Paper) {
  const text = JSON.stringify(paper);
  if (text.length > 32_768) return null;
  let hash = 2166136261;
  for (let i = 0; i < text.length; ++i) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

export function bind(s: GameState, paper: Paper): Partial<GameState> | null {
  const checksum = seal(paper);
  if (checksum === null) return null;
  const lives = { ...livesOf(s), starDao: { paper, seal: checksum } };
  return { lives };
}

function shape(o: object, width: number) {
  return !!o && Object.getPrototypeOf(o) === Object.prototype && Object.keys(o).length === width;
}

function validDraft(d: Draft, total: number, prior: number, complete: boolean) {
  if (!shape(d, (complete ? 5 : 4) + Number(d?.links !== undefined)) || !isPair(d.pair) || !isSign(d.sign) ||
      !['moon', 'channel', 'calendar'].includes(d.guess) || !validSky(d.before) || d.before.tick < prior) return false;
  if (d.links !== undefined) {
    const expected = linkedLaws(total, d.pair, d.sign);
    if (!Array.isArray(d.links) || d.links.length !== expected.length ||
        d.links.some((id, i) => id !== expected[i])) return false;
  }
  const sky = skyIds(d.before, total);
  return d.pair.every(id => sky.includes(id));
}

/** The checksum detects a torn page. It is not authority: we replay the
 * typed facts and chronology before exposing even a single line of text.
 * The only discarded detail is a run of older observations between the
 * three opening leaves and the newest ones. Their discoveries never lapse. */
function unfold({ paper: p, seal: checksum }: Binding): Decoded | null {
  if (!shape(p, 7) || p.version !== 1 || !natural(p.life) || !natural(p.start) ||
      !natural(checksum) || !shape(p.earlier, 3 + Number(p.earlier?.counterLaws !== undefined)) ||
      !natural(p.earlier.count) ||
      p.earlier.count > 1_000_000_000 || typeof p.earlier.broken !== 'boolean' ||
      !Array.isArray(p.leaves) || p.leaves.length > KEEP ||
      !Array.isArray(p.readings) || p.readings.length > acts.length) return null;
  const { count, laws, counterLaws = [] } = p.earlier;
  if (!Array.isArray(laws) || laws.length > echoes.size || new Set(laws).size !== laws.length ||
      laws.some(id => !echoes.has(id)) || (count ? p.leaves.length !== KEEP || !laws.length : laws.length || p.earlier.broken) ||
      !Array.isArray(counterLaws) || counterLaws.length > laws.length ||
      new Set(counterLaws).size !== counterLaws.length || counterLaws.some(id => !laws.includes(id)) ||
      (counterLaws.length && !p.earlier.broken) || seal(p) !== checksum) return null;
  let broken = false, total = 0, prior = 0;
  const entries: StarEntry[] = [];
  const dates = new Map<number, { start: number; end: number }>();
  for (const row of p.leaves) {
    if (total === ORIGINS) {
      total += count;
      broken ||= p.earlier.broken;
    }
    if (!validDraft(row, total, prior, true) || !validSky(row.after)) return null;
    const result = settle(p.start, total, broken, row);
    if (!result) return null;
    broken ||= result.verdict === 'refuted';
    prior = row.after.tick;
    entries.unshift(result);
    dates.set(++total, { start: row.before.tick, end: prior });
  }
  if (p.pending !== null && !validDraft(p.pending, total, prior, false)) return null;
  const choices: StarBook['choices'] = {};
  let last = 0, lastPage = 0;
  for (let i = 0; i < p.readings.length; i++) {
    const r = p.readings[i];
    if (!shape(r, 3) || (r.choice !== 0 && r.choice !== 1) || !natural(r.page) ||
        !natural(r.tick) || r.page < Math.max(i + 1, lastPage) || r.page > total || r.tick < last ||
        r.tick < (dates.get(r.page)?.end ?? dates.get(ORIGINS)!.end) ||
        r.tick > (dates.get(r.page + 1)?.end ?? Number.MAX_SAFE_INTEGER)) return null;
    lastPage = r.page;
    last = r.tick;
    choices[acts[i]] = r.choice;
  }
  return {
    paper: p,
    book: {
      revision: 2 * total + p.readings.length + Number(p.pending !== null),
      total, broken, damaged: false, entries, choices,
      pending: p.pending && describeDraft(p.start, total, broken, p.pending),
      ...(count && { folded: count, olderLaws: laws.slice(), earlierRefutations: counterLaws.slice() }),
    },
  };
}

const cache = new WeakMap<object, Decoded>();
export function decode(s: GameState, verify = false): Decoded | null {
  const lives = livesOf(s);
  const life = s.reincarnationCount + 1;
  if (!('starDao' in lives)) {
    return { paper: { version: 1, life, start: lives.start, earlier: { count: 0, broken: false, laws: [] },
      leaves: [], pending: null, readings: [] }, book: blank };
  }
  const binding = lives.starDao as Binding;
  try {
    if (!shape(binding, 2)) return null;
    const record = (!verify && cache.get(binding)) || unfold(binding);
    if (!record) return null;
    const { paper } = record;
    if (paper.life !== life || paper.start !== lives.start ||
        Math.max(paper.pending?.before.tick ?? 0, paper.readings.at(-1)?.tick ?? 0,
          paper.leaves.at(-1)?.after.tick ?? 0) > tick(s)) return null;
    if (!verify) cache.set(binding, record);
    return record;
  } catch {
    return null;
  }
}

export function append({ paper, book }: Decoded, page: Leaf): Paper {
  const leaves = [...paper.leaves, page];
  const next = { ...paper, leaves, pending: null };
  if (leaves.length <= KEEP) return next;
  const removed = book.entries[book.entries.length - ORIGINS - 1];
  leaves.splice(ORIGINS, 1);
  const counterLaws = new Set(paper.earlier.counterLaws);
  if (removed.verdict === 'refuted') removed.lawIds.forEach(id => counterLaws.add(id));
  return { ...next, earlier: {
    count: paper.earlier.count + 1,
    broken: paper.earlier.broken || removed.verdict === 'refuted',
    laws: [...new Set([...paper.earlier.laws, ...removed.lawIds])],
    counterLaws: [...counterLaws],
  } };
}
