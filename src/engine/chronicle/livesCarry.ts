import { Object_entries, Object_fromEntries, Object_hasOwn } from '../../data/natalCraft/builtinRules';
import { K_affixes, K_alchemy, K_boundSwordSpirits, K_caveGrid, K_epochInheritance, K_epochOriginal, K_filter, K_flatMap, K_floor, K_history, K_includes, K_inheritedRelicIds, K_inscription, K_items, K_length, K_lifeDoctrine, K_lifeManualTowerWave, K_lives, K_origin, K_originalId, K_ownedRelics, K_pendingRelicRoll, K_realmIndex, K_refinement, K_refiningTrial, K_reincarnationCount, K_relicAffixes, K_relicId, K_relicInscriptions, K_relicLifetime, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_signatures, K_source, K_species, K_spirit, K_stars, K_start, K_starterReplicaIds, K_students, K_swordSpirit, K_weaponForgeTier, V_relic } from '../../data/natalCraft/compactKeys';
import {ambiguous23,body23,readLifetime,resolveOriginal} from '../natalCraft/lifetime/core';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { IMMORTAL_REALM_INDEX } from '../../data/realms';
import type { GameState } from '../../types/game';
import { phantomStage } from '../phantomEngine';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { INTERVAL_YEARS, livesOf, worldYear } from './livesClock';
import type { Farewell, Garden, Keepsake, LivesState, Pupil, SavedLeaf, SignatureGift } from './livesTypes';

export const canGive = (s: GameState, id: string,originalId?:string) =>
  (!s[K_relicLifetime] || (originalId ? s[K_relicLifetime][K_items].some(o=>o.id===originalId&&o[K_species]===id&&body23(o)&&!o.locked) : !ambiguous23(s,id))) && Object_hasOwn(RELIC_MAP, id) && s[K_ownedRelics][K_includes](id) && !s[K_starterReplicaIds][K_includes](id)
  && !isSectRelicGifted(s, id) && phantomStage(s, id,originalId) === 4 && (!s[K_inheritedRelicIds][K_includes](id)||(!!originalId&&!!s[K_relicLifetime]?.carry?.[id]&&s[K_relicLifetime].carry[id]!==originalId))
  && !(s[K_epochInheritance]?.kind === V_relic && s[K_epochInheritance].id === id&&(!originalId||!s[K_relicLifetime]?.[K_epochOriginal]||s[K_relicLifetime][K_epochOriginal]===originalId))
  && s[K_pendingRelicRoll]?.[K_relicId] !== id && s[K_refiningTrial]?.[K_relicId] !== id;

export const gardenOf = (s: GameState): Garden => ({
  herbs: s[K_caveGrid][K_flatMap](row => row[K_flatMap](({ farm }) => farm?.herbId && farm.keptSec !== undefined
    ? [{ id: farm.herbId, keptSec: farm.keptSec }] : [])),
  decor: [...s.caveCare?.decor ?? []],
});

export function signed(s: GameState): SignatureGift[] {
  const previous = s[K_lives]?.[K_history].at(-1)?.recipes;
  return Object_entries(s[K_alchemy][K_signatures] ?? {})[K_flatMap](([id, value]) => {
    if (!value || !s[K_alchemy].mastered?.[id]) return [];
    const same = (r: SignatureGift) => r.id === id && r.name === value.name && r.note === value.note;
    const dated = s[K_lives]?.inscribed?.find(same);
    return [{ id, ...value, authored: !!dated || !previous?.some(same), ...(dated ? { year: dated.year } : {}) }];
  });
}

export function markSignatures(s: GameState, kiln: GameState['alchemy'], book = livesOf(s)) {
  if (s[K_alchemy][K_signatures] === kiln[K_signatures]) return book;
  const inscribed = [...book.inscribed ?? []];
  for (const [id, v] of Object_entries(kiln[K_signatures] ?? {})) {
    const old = s[K_alchemy][K_signatures]?.[id];
    if (!v || (v.name === old?.name && v.note === old.note)) continue;
    const prior = inscribed.findIndex(r => r.id === id);
    if (prior >= 0) inscribed.splice(prior, 1);
    inscribed.push({ id, ...v, year: worldYear({ ...s, [K_lives]: book }) });
  }
  return { ...book, inscribed };
}

export function keepsake(s: GameState, p: Pupil, id: string, originalId?:string): Keepsake {
  const selected=s[K_relicLifetime]?resolveOriginal(readLifetime(s),originalId??id):null;
  const provenance=selected?.[K_source];
  const find = s[K_lives]?.finds?.[id];
  const tower = provenance?.match(/^(tower|sweep):(\d+):/);
  let origin = '早年所得，来处未记';
  if (tower || (!selected && find)) {
    const floor = tower ? Number(tower[2]) : find!.floor;
    const year = find?.floor === floor && (!selected || s.relicLifetime?.items.filter(o=>o.species===id).length===1)
      ? '天地' + find.year + '年，' : '';
    origin = year + (tower?.[1] === 'sweep' ? '扫荡' : '') + '锁妖塔第' + floor + '层所得';
  } else if (provenance?.startsWith('arena:')) origin = '擂台论道所得';
  const inscription = selected?selected[K_inscription]:s[K_relicInscriptions][id];
  const affixes = selected?selected[K_affixes]:s[K_relicAffixes][id];
  return {
    uid: p.id + ':' + id, ...(selected&&{[K_originalId]:selected.id}), id, name: RELIC_MAP[id].name, year: worldYear(s),
    [K_origin]: origin,
    [K_stars]: selected?.[K_stars]??s[K_relicStars][id] ?? 1, [K_refinement]: selected?.refine??s[K_relicRefineLevels][id] ?? 0,
    [K_spirit]: selected?.[K_spirit]??s[K_relicSpiritExp][id] ?? 0, forge: selected?.forge??s[K_weaponForgeTier][id] ?? 0,
    ...(inscription && { [K_inscription]: { ...inscription } }),
    ...(affixes && { [K_affixes]: [{ ...affixes[0] }, { ...affixes[1] }] }),
    ...((selected?selected[K_swordSpirit]:s[K_boundSwordSpirits][id]) && { [K_swordSpirit]: selected?selected[K_swordSpirit]:s[K_boundSwordSpirits][id] }),
  };
}

export function validFarewell(s: GameState, plan: Farewell) {
  const { gift, cave, sect, recipe } = plan;
  const students = livesOf(s)[K_students];
  if (gift && (!canGive(s, gift.item) || !students.some(p => p.id === gift.id && !p.gift))) return false;
  if ((cave || recipe) && !s.sect.name && !students[K_length]) return false;
  if (sect && !s.sect.name) return false;
  if (cave) {
    const garden = gardenOf(s);
    if (!garden.decor[K_length] && !garden.herbs[K_length]) return false;
  }
  return recipe === undefined || signed(s).some(r => r.id === recipe);
}

/** Only the active plan can transfer anything. A missing item is never replaced
 * with another of the same name, and a new selection is never auto-approved. */
export function departingItem(s: GameState) {
  const plan = s[K_lives]?.plan;
  return plan?.gift && validFarewell(s, plan) ? plan.gift.item : undefined;
}

export function leafOf(s: GameState) {
  const book = livesOf(s);
  return {
    life: s[K_reincarnationCount] + 1, [K_start]: book[K_start], doctrine: s[K_lifeDoctrine],
    realm: s[K_realmIndex], tower: s[K_lifeManualTowerWave],
    ...(book.kingFloor && { kingFloor: book.kingFloor }),
    ...(s.sect.name && { sect: s.sect.name }), recipes: signed(s),
  };
}

export function nextLives(s: GameState): LivesState {
  const book = livesOf(s);
  const year = worldYear(s);
  const plan = validFarewell(s, book.plan) ? book.plan : {};
  const recipe = plan.recipe && signed(s).find(r => r.id === plan.recipe);
  const leaf: SavedLeaf = {
    ...leafOf(s), end: year, ending: s[K_realmIndex] === IMMORTAL_REALM_INDEX ? 'return' : 'rebirth',
    [K_students]: book[K_students].map(p => p.id === plan.gift?.id
      ? { ...p, gift: { ...keepsake(s, p, plan.gift.item), onDeparture: true } } : p),
    estate: {
      ...(recipe && { recipe: { ...recipe, year } }),
      ...(plan.cave && { cave: gardenOf(s) }),
      ...(plan.sect && s.sect.name && { sect: s.sect.name }),
    },
  };
  return { [K_start]: year + INTERVAL_YEARS, elapsed: 0, [K_history]: [...book[K_history], leaf],
    ...(book.prologue && { prologue: book.prologue }),
    [K_students]: [], visits: book.visits, plan: {} };
}

export function clearPlannedGift(s: GameState, item: string): Partial<GameState> {
  // The legacy sect loan calls this hook *before* its indivisible property write. It has no individual UID.
  // Guard rather than unequipping/stripping every same-species sibling; named transactions use their own APIs.
  if(ambiguous23(s,item))throw new Error('ambiguous-original');
  if (s[K_lives]?.plan.gift?.item !== item) return {};
  const plan = { ...s[K_lives].plan };
  delete plan.gift;
  return { [K_lives]: { ...s[K_lives], plan } };
}

/** First-hand acquisition, never a guess from dropWave or the collection. */
export function towerFinds(s: GameState, floor: number, ids: string[]) {
  const book = livesOf(s);
  if (!ids[K_length]) return book;
  const finds = { ...book.finds };
  for (const id of ids) if (!s[K_ownedRelics][K_includes](id)) finds[id] = { [K_floor]: floor, year: worldYear(s) };
  return { ...book, finds };
}

export function afterDissolution(s: GameState, patch: Partial<GameState>) {
  if (!s[K_lives] || !patch[K_ownedRelics]) return patch;
  const book = s[K_lives];
  const plan = { ...book.plan };
  if (plan.gift && !patch[K_ownedRelics][K_includes](plan.gift.item)) delete plan.gift;
  const finds = Object_fromEntries(Object_entries(book.finds ?? {})[K_filter](([id]) => patch[K_ownedRelics]![K_includes](id)));
  return { ...patch, [K_lives]: { ...book, finds, plan } };
}
