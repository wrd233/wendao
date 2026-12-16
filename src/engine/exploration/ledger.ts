import { LIFE_DOCTRINES } from '../../data/singularities';
import type { GameState } from '../../types/game';
import { livesOf, worldYear } from '../chronicle/livesClock';
import { SCROLLS, type Choice, type ScrollId, type Scrolls, type Witness } from './model';
import { intact } from './paper';
import { validPoolHistory } from './pool';

export const POND = ['stele', 'pool', 'plum'] as const;
export const isChoice = (v: unknown): v is Choice => v === 0 || v === 1;
export const isSpot = (v: unknown) => isChoice(v) || v === 2;
export const isScroll = (id: string): id is ScrollId => SCROLLS.some(key => key === id);

/** The same gate is checked on a new decision and on a remembered decision.
 * Never test a former life's choice against the present body's abilities. */
export function recalls(id: ScrollId, w: Witness): boolean {
  switch (id) {
    case 'pool': return w.root || w.frost || w.return || w.array > 0;
    case 'tomb': return w.sword >= 2 || w.duel || w.blade || (w.realm >= 4 && w.form === 'blade');
    case 'kiln': return w.alchemy > 0 || w.recipe || w.plant || w.favor || w.fire;
    case 'ferry': return w.market || w.snub || w.life > 1 || w.gift || w.taught;
    case 'star': return w.realm >= 6 || w.array > 0 || w.ascended || w.past || (w.realm >= 5 && w.dao !== 'free');
  }
}

const flags = ['blade', 'duel', 'fire', 'recipe', 'plant', 'favor', 'market', 'snub',
  'gift', 'taught', 'past', 'ascended', 'root', 'frost', 'return'] as const;
const tuple = (v: object, size: number) => !!v && Object.getPrototypeOf(v) === Object.prototype &&
  Object.keys(v).length === size;
const natural = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;

export function validWitness(w: Witness, earlier: Witness['earlier'], discoveries: string[]) {
  return tuple(w, 8 + flags.length) && natural(w.realm, 11) && natural(w.life) && w.life > 0 &&
    typeof w.dao === 'string' && Object.hasOwn(LIFE_DOCTRINES, w.dao) &&
    ['sword', 'blade', 'thunder', 'gu', 'star'].includes(w.form) &&
    natural(w.sword, 7) && natural(w.alchemy, 4) && natural(w.array, 4) &&
    flags.every(key => typeof w[key] === 'boolean') &&
    (['root', 'frost', 'return'] as const).every(key => !w[key] || discoveries.includes(key)) &&
    tuple(w.earlier, Object.keys(earlier).length) && SCROLLS.every(key => w.earlier[key] === earlier[key]);
}

/** Replay the complete book, including the order of crossing the five gates.
 * A damaged page must never become a spare choice or export a forged line. */
export function validExploration(s: GameState, book: Scrolls | undefined = s.towerInk.scrolls) {
  const pond = s.towerInk.discoveries;
  if (!validPoolHistory(pond)) return false;
  if (book === undefined) return true;
  if (!intact(book) || !tuple(book, 3)) return false;
  for (const [id, seen] of Object.entries(book.seen)) {
    if (!isScroll(id) || id === 'pool' || !Array.isArray(seen) || !seen.length || seen.length > 3 ||
        !seen.every(isSpot) || new Set(seen).size !== seen.length) return false;
  }
  const witnessed: Witness['earlier'] = {};
  const deep = new Set<ScrollId>();
  const current = s.reincarnationCount + 1;
  const lives = livesOf(s);
  let life = 1, year = 1;
  for (const entry of book.memories) {
    if (!tuple(entry, 5)) return false;
    const { id, act, choice, witness: w } = entry;
    if (!isScroll(id) || !isChoice(choice) || !validWitness(w, witnessed, pond) ||
        !natural(entry.year, worldYear(s)) || entry.year < year || w.life < life || w.life > current) return false;
    const leaf = w.life === current ? lives : lives.history.find(previous => previous.life === w.life);
    if (!leaf || entry.year < leaf.start || ('end' in leaf && entry.year > leaf.end)) return false;
    if (act === 'core') {
      if (witnessed[id] !== undefined || (id === 'pool' ? !POND.every(key => pond.includes(key)) :
        book.seen[id]?.length !== 3)) return false;
      witnessed[id] = choice;
    } else if (act === 'deep' && witnessed[id] !== undefined && !deep.has(id) && recalls(id, w)) {
      deep.add(id);
    } else return false;
    life = w.life;
    year = entry.year;
  }
  return true;
}

export const recorded = (s: GameState) => validExploration(s) ? s.towerInk.scrolls?.memories ?? [] : [];
