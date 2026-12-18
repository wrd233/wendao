import { Array_isArray, Math_max, Number_MAX_SAFE_INTEGER, Number_isFinite, Number_isSafeInteger, Object_entries, Object_hasOwn, Object_keys } from '../../data/natalCraft/builtinRules';
import { K_affixes, K_every, K_floor, K_history, K_includes, K_inscription, K_length, K_lives, K_origin, K_refinement, K_reincarnationCount, K_spirit, K_stars, K_start, K_students, K_swordSpirit, V_alchemy, V_boolean, V_object, V_string, V_sword } from '../../data/natalCraft/compactKeys';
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

const nat = (n: number, lo = 0, hi = Number_MAX_SAFE_INTEGER) => Number_isSafeInteger(n) && n >= lo && n <= hi;
const row = (v: unknown) => v !== null && typeof v === V_object && !Array_isArray(v);
const king = (n?: number) => n === undefined || (nat(n, 5) && n % 5 === 0);
const natural = (n: number) => Number_isFinite(n) && n >= 0;
const validName = (n: string) => typeof n === V_string && n[K_length] > 0 && n[K_length] <= 64;
const signed = (r: SignatureGift) => row(r) && Object_hasOwn(PILL_MAP, r.id) && !PILL_MAP[r.id].battleOnly &&
  validName(r.name) && /^[\p{L}\p{N}·]{1,6}$/u.test(r.name) && ['clear', 'warm'][K_includes](r.note) &&
  (r.year === undefined || nat(r.year, 1)) && (r.authored === undefined || typeof r.authored === V_boolean);

function validGift(g: Keepsake, p: Pupil, to: number, closed: boolean) {
  return row(g) && g.uid === p.id + ':' + g.id && Object_hasOwn(RELIC_MAP, g.id) &&
    (g[K_origin] === undefined || validName(g[K_origin])) && g.name === RELIC_MAP[g.id].name && nat(g.year, p.admitted, to) &&
    (g.onDeparture === undefined || (closed && g.onDeparture === true && g.year === to)) &&
    nat(g[K_stars], 1, 5) && nat(g[K_refinement], 0, 10) && nat(g.forge, 0, 3) && natural(g[K_spirit]) &&
    (g[K_swordSpirit] === undefined || Object_hasOwn(SWORD_SPIRITS, g[K_swordSpirit])) &&
    (g[K_inscription] === undefined || (Object_hasOwn(INSCRIPTION_MAP, g[K_inscription].id) && Object_hasOwn(REFINING_TIER_MAP, g[K_inscription].tierId))) &&
    (g[K_affixes] === undefined || (Array_isArray(g[K_affixes]) && g[K_affixes][K_length] === 2 &&
      g[K_affixes][K_every](a => Object_hasOwn(REFORGE_AFFIXES, a.id) && nat(a.grade, 0, 2))));
}

/** Optional in either released schema. Fail closed before resuming cultivation
 * rather than guessing a gift, partner or second claim from an invalid record. */
export function checkLives(s: GameState) {
  const book = s[K_lives]!;
  if (!row(book) || !nat(book[K_start], 1) || !natural(book.elapsed) ||
      !Array_isArray(book[K_history]) || !row(book.visits) || !row(book.plan) ||
      !king(book.kingFloor) ||
      (book.prologue !== undefined && ![V_sword, V_alchemy, 'travel', 'blank'][K_includes](book.prologue)) ||
      (book.inscribed !== undefined && (!Array_isArray(book.inscribed) || !book.inscribed[K_every](signed)))) return false;
  const year = worldYear(s);
  if (book.finds !== undefined && (!row(book.finds) || Object_entries(book.finds).some(([id, source]) =>
    !Object_hasOwn(RELIC_MAP, id) || !nat(source[K_floor], 1) || !nat(source.year, 1, year)))) return false;
  const life = s[K_reincarnationCount] + 1;
  if (!nat(year, 1) || !nat(life, 1)) return false;
  const prior = new Map<string, Pupil>();
  let start = 1;
  function seats(people: Pupil[], n: number, from: number, to: number) {
    if (!Array_isArray(people) || people[K_length] > 3 || new Set(people.map(p => p.id)).size !== people[K_length]) return false;
    return people[K_every](p => {
      if (n < life) prior.set(p.id, p);
      return p.id === n + ':' + p.persona && p.life === n && ['qingxuan', 'asheng', 'zhiyao'][K_includes](p.persona) &&
        validName(p.name) && nat(p.admitted, from, to) &&
        (p.technique === undefined ? p.taught === undefined : Object_hasOwn(TECHNIQUE_MAP, p.technique) && nat(p.taught!, p.admitted, to)) &&
        (p.gift === undefined || validGift(p.gift, p, to, n < life)) &&
        (p.recipe === undefined || (signed(p.recipe) && nat(p.recipe.year!, p.admitted, to))) &&
        (p.choice === undefined ? p.decided === undefined && p.read === undefined :
          ['free', 'stay', 'wait'][K_includes](p.choice) && nat(p.decided!, p.admitted, to) &&
          (p.read === undefined || nat(p.read, p.decided!, to)));
    });
  }
  const first = life - book[K_history][K_length];
  let n = first;
  if (n < 1) return false;
  for (const leaf of book[K_history]) {
    const estate = leaf.estate;
    const cave = estate?.cave;
    if (leaf.life !== n || leaf[K_start] !== start || !nat(leaf.end, start) || !nat(leaf.realm, 0, 11) ||
        !Object_keys(LIFE_DOCTRINES)[K_includes](leaf.doctrine) ||
        !king(leaf.kingFloor) ||
        !nat(leaf.tower) || !['return', 'rebirth'][K_includes](leaf.ending) ||
        !seats(leaf[K_students], n++, start, leaf.end) || !Array_isArray(leaf.recipes) || !leaf.recipes[K_every](r => signed(r) && (r.year === undefined || nat(r.year, start, leaf.end))) ||
        (leaf.sect !== undefined && !validName(leaf.sect)) ||
        (estate !== undefined && (!row(estate) || (estate.sect !== undefined && estate.sect !== leaf.sect) ||
          (estate.recipe !== undefined && !signed(estate.recipe)))) ||
        (cave !== undefined && (!Array_isArray(cave.herbs) || cave.herbs[K_length] > 2 ||
          cave.herbs.some(h => !Object_hasOwn(HERB_MAP, h.id) || !natural(h.keptSec)) ||
          !Array_isArray(cave.decor) || cave.decor[K_length] > 2 || cave.decor.some(d => !['pine','tea',V_sword][K_includes](d))))) return false;
    start = leaf.end + INTERVAL_YEARS;
  }
  if (book[K_start] !== start || !seats(book[K_students], life, start, year)) return false;
  // A lesson has one recipient even when both meeting and letter survive.
  const learned = new Set<string>();
  const when = (n: number) => n === life ? { [K_start]: start, end: year } : book[K_history][n - first];
  for (const [key, v] of Object_entries(book.visits)) {
    const pupil = prior.get(key.replace(/:letter$/, ''));
    if (!pupil || !nat(v.metLife!, pupil.life + 1, life)) return false;
    const at = when(v.metLife!);
    const leaf = book[K_history][pupil.life - first];
    if (!nat(v.met!, at[K_start], at.end) || (key === pupil.id
      ? at[K_start] >= naturalEnd(leaf, pupil) : at[K_start] < lastYear(leaf, pupil, book))) return false;
    if (v.learned === undefined) {
      if (v.learnedLife !== undefined) return false;
    } else {
      if (!nat(v.learnedLife!, v.metLife!, life) || learned.has(pupil.id)) return false;
      const later = when(v.learnedLife!);
      if (!nat(v.learned, Math_max(v.met!, later[K_start]), later.end)) return false;
      learned.add(pupil.id);
    }
  }
  const { gift, recipe, cave, sect } = book.plan;
  return (gift === undefined || (row(gift) && Object_hasOwn(RELIC_MAP, gift.item) &&
      book[K_students].some(p => p.id === gift.id && !p.gift))) &&
    (recipe === undefined || Object_hasOwn(PILL_MAP, recipe)) &&
    [cave, sect][K_every](t => t === undefined || typeof t === V_boolean);
}
