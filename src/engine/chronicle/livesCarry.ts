import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { IMMORTAL_REALM_INDEX } from '../../data/realms';
import type { GameState } from '../../types/game';
import { phantomStage } from '../phantomEngine';
import { isSectRelicGifted } from '../sectLegacyEngine';
import { INTERVAL_YEARS, livesOf, worldYear } from './livesClock';
import type { Farewell, Garden, Keepsake, LivesState, Pupil, SavedLeaf, SignatureGift } from './livesTypes';

export const canGive = (s: GameState, id: string) =>
  Object.hasOwn(RELIC_MAP, id) && s.ownedRelics.includes(id) && !s.starterReplicaIds.includes(id)
  && !isSectRelicGifted(s, id) && phantomStage(s, id) === 4 && !s.inheritedRelicIds.includes(id)
  && !(s.epochInheritance?.kind === 'relic' && s.epochInheritance.id === id)
  && s.pendingRelicRoll?.relicId !== id && s.refiningTrial?.relicId !== id;

export const gardenOf = (s: GameState): Garden => ({
  herbs: s.caveGrid.flatMap(row => row.flatMap(({ farm }) => farm?.herbId && farm.keptSec !== undefined
    ? [{ id: farm.herbId, keptSec: farm.keptSec }] : [])),
  decor: [...s.caveCare?.decor ?? []],
});

export function signed(s: GameState): SignatureGift[] {
  const previous = s.lives?.history.at(-1)?.recipes;
  return Object.entries(s.alchemy.signatures ?? {}).flatMap(([id, value]) => {
    if (!value || !s.alchemy.mastered?.[id]) return [];
    const same = (r: SignatureGift) => r.id === id && r.name === value.name && r.note === value.note;
    const dated = s.lives?.inscribed?.find(same);
    return [{ id, ...value, authored: !!dated || !previous?.some(same), ...(dated ? { year: dated.year } : {}) }];
  });
}

export function markSignatures(s: GameState, kiln: GameState['alchemy'], book = livesOf(s)) {
  if (s.alchemy.signatures === kiln.signatures) return book;
  const inscribed = [...book.inscribed ?? []];
  for (const [id, v] of Object.entries(kiln.signatures ?? {})) {
    const old = s.alchemy.signatures?.[id];
    if (!v || (v.name === old?.name && v.note === old.note)) continue;
    const prior = inscribed.findIndex(r => r.id === id);
    if (prior >= 0) inscribed.splice(prior, 1);
    inscribed.push({ id, ...v, year: worldYear({ ...s, lives: book }) });
  }
  return { ...book, inscribed };
}

export function keepsake(s: GameState, p: Pupil, id: string): Keepsake {
  const find = s.lives?.finds?.[id];
  const inscription = s.relicInscriptions[id];
  const affixes = s.relicAffixes[id];
  return {
    uid: p.id + ':' + id, id, name: RELIC_MAP[id].name, year: worldYear(s),
    origin: find ? '天地' + find.year + '年，锁妖塔第' + find.floor + '层所得' : '早年所得，来处未记',
    stars: s.relicStars[id] ?? 1, refinement: s.relicRefineLevels[id] ?? 0,
    spirit: s.relicSpiritExp[id] ?? 0, forge: s.weaponForgeTier[id] ?? 0,
    ...(inscription && { inscription: { ...inscription } }),
    ...(affixes && { affixes: [{ ...affixes[0] }, { ...affixes[1] }] }),
    ...(s.boundSwordSpirits[id] && { swordSpirit: s.boundSwordSpirits[id] }),
  };
}

export function validFarewell(s: GameState, plan: Farewell) {
  const { gift, cave, sect, recipe } = plan;
  const students = livesOf(s).students;
  if (gift && (!canGive(s, gift.item) || !students.some(p => p.id === gift.id && !p.gift))) return false;
  if ((cave || recipe) && !s.sect.name && !students.length) return false;
  if (sect && !s.sect.name) return false;
  if (cave) {
    const garden = gardenOf(s);
    if (!garden.decor.length && !garden.herbs.length) return false;
  }
  return recipe === undefined || signed(s).some(r => r.id === recipe);
}

/** Only the active plan can transfer anything. A missing item is never replaced
 * with another of the same name, and a new selection is never auto-approved. */
export function departingItem(s: GameState) {
  const plan = s.lives?.plan;
  return plan?.gift && validFarewell(s, plan) ? plan.gift.item : undefined;
}

export function leafOf(s: GameState) {
  const book = livesOf(s);
  return {
    life: s.reincarnationCount + 1, start: book.start, doctrine: s.lifeDoctrine,
    realm: s.realmIndex, tower: s.lifeManualTowerWave,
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
    ...leafOf(s), end: year, ending: s.realmIndex === IMMORTAL_REALM_INDEX ? 'return' : 'rebirth',
    students: book.students.map(p => p.id === plan.gift?.id
      ? { ...p, gift: { ...keepsake(s, p, plan.gift.item), onDeparture: true } } : p),
    estate: {
      ...(recipe && { recipe: { ...recipe, year } }),
      ...(plan.cave && { cave: gardenOf(s) }),
      ...(plan.sect && s.sect.name && { sect: s.sect.name }),
    },
  };
  return { start: year + INTERVAL_YEARS, elapsed: 0, history: [...book.history, leaf],
    ...(book.prologue && { prologue: book.prologue }),
    students: [], visits: book.visits, plan: {} };
}

export function clearPlannedGift(s: GameState, item: string): Partial<GameState> {
  if (s.lives?.plan.gift?.item !== item) return {};
  const plan = { ...s.lives.plan };
  delete plan.gift;
  return { lives: { ...s.lives, plan } };
}

/** First-hand acquisition, never a guess from dropWave or the collection. */
export function towerFinds(s: GameState, floor: number, ids: string[]) {
  const book = livesOf(s);
  if (!ids.length) return book;
  const finds = { ...book.finds };
  for (const id of ids) if (!s.ownedRelics.includes(id)) finds[id] = { floor, year: worldYear(s) };
  return { ...book, finds };
}

export function afterDissolution(s: GameState, patch: Partial<GameState>) {
  if (!s.lives || !patch.ownedRelics) return patch;
  const book = s.lives;
  const plan = { ...book.plan };
  if (plan.gift && !patch.ownedRelics.includes(plan.gift.item)) delete plan.gift;
  const finds = Object.fromEntries(Object.entries(book.finds ?? {}).filter(([id]) => patch.ownedRelics!.includes(id)));
  return { ...patch, lives: { ...book, finds, plan } };
}
