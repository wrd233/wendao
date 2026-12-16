import { HERB_MAP } from '../../data/herbs';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { REFORGE_AFFIXES } from '../../data/gearDepth';
import { SWORD_SPIRITS } from '../../data/swordDao';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { LIFE_DOCTRINES } from '../../data/singularities';
import type { GameState } from '../../types/game';
import { INTERVAL_YEARS, lastYear, naturalEnd, worldYear } from './livesClock';
import type { Keepsake, Pupil, SignatureGift } from './livesTypes';

const nat = (n: number, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= lo && n <= hi;
const row = (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v);
const king = (n?: number) => n === undefined || (nat(n, 5) && n % 5 === 0);
const natural = (n: number) => Number.isFinite(n) && n >= 0;
const validName = (n: string) => typeof n === 'string' && n.length > 0 && n.length <= 64;
const signed = (r: SignatureGift) => row(r) && Object.hasOwn(PILL_MAP, r.id) && !PILL_MAP[r.id].battleOnly &&
  validName(r.name) && /^[\p{L}\p{N}·]{1,6}$/u.test(r.name) && ['clear', 'warm'].includes(r.note) &&
  (r.year === undefined || nat(r.year, 1)) && (r.authored === undefined || typeof r.authored === 'boolean');

function validGift(g: Keepsake, p: Pupil, to: number, closed: boolean) {
  return row(g) && g.uid === p.id + ':' + g.id && Object.hasOwn(RELIC_MAP, g.id) &&
    (g.origin === undefined || validName(g.origin)) && g.name === RELIC_MAP[g.id].name && nat(g.year, p.admitted, to) &&
    (g.onDeparture === undefined || (closed && g.onDeparture === true && g.year === to)) &&
    nat(g.stars, 1, 5) && nat(g.refinement, 0, 10) && nat(g.forge, 0, 3) && natural(g.spirit) &&
    (g.swordSpirit === undefined || Object.hasOwn(SWORD_SPIRITS, g.swordSpirit)) &&
    (g.inscription === undefined || (Object.hasOwn(INSCRIPTION_MAP, g.inscription.id) && Object.hasOwn(REFINING_TIER_MAP, g.inscription.tierId))) &&
    (g.affixes === undefined || (Array.isArray(g.affixes) && g.affixes.length === 2 &&
      g.affixes.every(a => Object.hasOwn(REFORGE_AFFIXES, a.id) && nat(a.grade, 0, 2))));
}

/** Optional in either released schema. Fail closed before resuming cultivation
 * rather than guessing a gift, partner or second claim from an invalid record. */
export function checkLives(s: GameState) {
  const book = s.lives!;
  if (!row(book) || !nat(book.start, 1) || !natural(book.elapsed) ||
      !Array.isArray(book.history) || !row(book.visits) || !row(book.plan) ||
      !king(book.kingFloor) ||
      (book.prologue !== undefined && !['sword', 'alchemy', 'travel', 'blank'].includes(book.prologue)) ||
      (book.inscribed !== undefined && (!Array.isArray(book.inscribed) || !book.inscribed.every(signed)))) return false;
  const year = worldYear(s);
  if (book.finds !== undefined && (!row(book.finds) || Object.entries(book.finds).some(([id, source]) =>
    !Object.hasOwn(RELIC_MAP, id) || !nat(source.floor, 1) || !nat(source.year, 1, year)))) return false;
  const life = s.reincarnationCount + 1;
  if (!nat(year, 1) || !nat(life, 1)) return false;
  const prior = new Map<string, Pupil>();
  let start = 1;
  function seats(people: Pupil[], n: number, from: number, to: number) {
    if (!Array.isArray(people) || people.length > 3 || new Set(people.map(p => p.id)).size !== people.length) return false;
    return people.every(p => {
      if (n < life) prior.set(p.id, p);
      return p.id === n + ':' + p.persona && p.life === n && ['qingxuan', 'asheng', 'zhiyao'].includes(p.persona) &&
        validName(p.name) && nat(p.admitted, from, to) &&
        (p.technique === undefined ? p.taught === undefined : Object.hasOwn(TECHNIQUE_MAP, p.technique) && nat(p.taught!, p.admitted, to)) &&
        (p.gift === undefined || validGift(p.gift, p, to, n < life)) &&
        (p.recipe === undefined || (signed(p.recipe) && nat(p.recipe.year!, p.admitted, to))) &&
        (p.choice === undefined ? p.decided === undefined && p.read === undefined :
          ['free', 'stay', 'wait'].includes(p.choice) && nat(p.decided!, p.admitted, to) &&
          (p.read === undefined || nat(p.read, p.decided!, to)));
    });
  }
  const first = life - book.history.length;
  let n = first;
  if (n < 1) return false;
  for (const leaf of book.history) {
    const estate = leaf.estate;
    const cave = estate?.cave;
    if (leaf.life !== n || leaf.start !== start || !nat(leaf.end, start) || !nat(leaf.realm, 0, 11) ||
        !Object.keys(LIFE_DOCTRINES).includes(leaf.doctrine) ||
        !king(leaf.kingFloor) ||
        !nat(leaf.tower) || !['return', 'rebirth'].includes(leaf.ending) ||
        !seats(leaf.students, n++, start, leaf.end) || !Array.isArray(leaf.recipes) || !leaf.recipes.every(r => signed(r) && (r.year === undefined || nat(r.year, start, leaf.end))) ||
        (leaf.sect !== undefined && !validName(leaf.sect)) ||
        (estate !== undefined && (!row(estate) || (estate.sect !== undefined && estate.sect !== leaf.sect) ||
          (estate.recipe !== undefined && !signed(estate.recipe)))) ||
        (cave !== undefined && (!Array.isArray(cave.herbs) || cave.herbs.length > 2 ||
          cave.herbs.some(h => !Object.hasOwn(HERB_MAP, h.id) || !natural(h.keptSec)) ||
          !Array.isArray(cave.decor) || cave.decor.length > 2 || cave.decor.some(d => !['pine','tea','sword'].includes(d))))) return false;
    start = leaf.end + INTERVAL_YEARS;
  }
  if (book.start !== start || !seats(book.students, life, start, year)) return false;
  // A lesson has one recipient even when both meeting and letter survive.
  const learned = new Set<string>();
  const when = (n: number) => n === life ? { start, end: year } : book.history[n - first];
  for (const [key, v] of Object.entries(book.visits)) {
    const pupil = prior.get(key.replace(/:letter$/, ''));
    if (!pupil || !nat(v.metLife!, pupil.life + 1, life)) return false;
    const at = when(v.metLife!);
    const leaf = book.history[pupil.life - first];
    if (!nat(v.met!, at.start, at.end) || (key === pupil.id
      ? at.start >= naturalEnd(leaf, pupil) : at.start < lastYear(leaf, pupil, book))) return false;
    if (v.learned === undefined) {
      if (v.learnedLife !== undefined) return false;
    } else {
      if (!nat(v.learnedLife!, v.metLife!, life) || learned.has(pupil.id)) return false;
      const later = when(v.learnedLife!);
      if (!nat(v.learned, Math.max(v.met!, later.start), later.end)) return false;
      learned.add(pupil.id);
    }
  }
  const { gift, recipe, cave, sect } = book.plan;
  return (gift === undefined || (row(gift) && Object.hasOwn(RELIC_MAP, gift.item) &&
      book.students.some(p => p.id === gift.id && !p.gift))) &&
    (recipe === undefined || Object.hasOwn(PILL_MAP, recipe)) &&
    [cave, sect].every(t => t === undefined || typeof t === 'boolean');
}
