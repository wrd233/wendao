import {rememberOriginal24} from '../natalCraft/lifetime/journal';
import {readLifetime,projectLifetime,resolveOriginal} from '../natalCraft/lifetime/core';
import { EQUIPMENT_SLOTS } from '../../data/gearSets';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { TECHNIQUE_MASTERY_RANKS } from '../../data/gearDepth';
import type { GameState } from '../../types/game';
import { equipmentPatch } from '../gearSetEngine';
import { canGive, gardenOf, keepsake, leafOf, signed, validFarewell } from './livesCarry';
import { canReceiveVisitors, livesOf, studentReady, worldYear } from './livesClock';
import { arriving, scenes, studentOf } from './livesScenes';
import type { Farewell, LifeLeaf, LivesAction, Persona, Pupil } from './livesTypes';

export type * from './livesTypes';

function visitors(s: GameState) {
  const names: Persona[] = [];
  if (!s.pendingDestinyChoices.length) {
    if (canReceiveVisitors(s)) names.push('qingxuan');
    if (s.realmIndex >= 3 && (s.bestTowerWave >= 15 || s.realmIndex >= 5)) names.push('asheng');
    if (s.realmIndex >= 4 && (s.alchemyBrewCount > 0 || s.realmIndex >= 6)) names.push('zhiyao');
  }
  return names.filter((persona) => !s.lives?.students.some(p => p.persona === persona));
}

export function readLives(s: GameState) {
  const year = worldYear(s);
  const book = livesOf(s);
  const students = book.students.map(p => studentOf(s, p, year, true));
  const current: LifeLeaf = { ...leafOf(s), students,
    ...(s.realmIndex === 11 && s.ascensionCount ? { ending: 'ascension' } : {}) };
  const history: LifeLeaf[] = book.history.map(h => ({
    ...h, students: h.students.map(p => studentOf(s, p, h.end, false)),
  }));
  return {
    year, life: current.life, current, history, students,
    candidates: visitors(s).map(persona => studentOf(s, arriving(s, persona), year, false)),
    echoes: scenes(s), garden: gardenOf(s),
    gifts: s.ownedRelics.filter(id => canGive(s, id)),
    recipes: current.recipes.map(r => r.id),
    techniques: s.unlockedTechniques.filter(id => Object.hasOwn(TECHNIQUE_MAP, id)),
    plan: validFarewell(s, book.plan) ? book.plan : {} as Farewell,
  };
}

function without<T>(items: Record<string, T>, id: string) {
  const rest = { ...items };
  delete rest[id];
  return rest;
}

/** Transfer one physical item. History/codex and personal arts stay with the
 * teacher, but all strength attached to this instance leaves the inventory. */
function relinquish(s: GameState, id: string): Partial<GameState> {
  const slots = { ...s.equippedBySlot };
  for (const key of EQUIPMENT_SLOTS) if (slots[key] === id) slots[key] = null;
  const other = (item: string) => item !== id;
  return {
    ...equipmentPatch(slots), ownedRelics: s.ownedRelics.filter(other),
    phantomRelicIds: s.phantomRelicIds.filter(other),
    natalWeaponId: s.natalWeaponId === id ? null : s.natalWeaponId,
    relicStars: without(s.relicStars, id), relicRefineLevels: without(s.relicRefineLevels, id),
    relicSpiritExp: without(s.relicSpiritExp, id), relicInscriptions: without(s.relicInscriptions, id),
    relicAffixes: without(s.relicAffixes, id), relicLockedAffix: without(s.relicLockedAffix, id),
    weaponForgeTier: without(s.weaponForgeTier, id), boundSwordSpirits: without(s.boundSwordSpirits, id),
    swordTrials: { ...s.swordTrials, nineThunderRelics: s.swordTrials.nineThunderRelics.filter(other) },
  };
}

function lesson(s: GameState, p: Pupil): Partial<GameState> {
  if (!p.technique) {
    return { deductionPoints: s.deductionPoints + 1, deductionPointsEarned: s.deductionPointsEarned + 1 };
  }
  // A variant deepens the actual technique, never grants an unopened art or
  // bypasses a trial. Its mastery applies when the new body can use the art.
  const id = p.technique;
  const cap = TECHNIQUE_MASTERY_RANKS.at(-1)!.exp;
  const exp = Math.min(cap, (s.techniqueMasteryExp[id] ?? 0) + 120);
  return {
    techniqueMasteryExp: { ...s.techniqueMasteryExp, [id]: exp },
    ...(exp >= cap && !s.techniqueManuals.includes(id) && { techniqueManuals: [...s.techniqueManuals, id] }),
  };
}

export function actLives(s: GameState, a: LivesAction): Partial<GameState> | null {
  if (s.pendingDestinyChoices.length || s.tribulation || s.refiningTrial || s.ascensionTrial) return null;
  const book = livesOf(s);
  const year = worldYear(s);
  const life = s.reincarnationCount + 1;
  if (a.type === 'admit') {
    const student = visitors(s).map(key => arriving(s, key)).find(p => p.id === a.id);
    return student && book.students.length < 3 ? { lives: { ...book, students: [...book.students, student] } } : null;
  }
  if (a.type === 'plan') {
    const { gift, recipe, cave, sect } = a.plan;
    if ((gift !== undefined && (!gift || typeof gift.item !== 'string' || typeof gift.id !== 'string')) ||
        [cave, sect].some(value => value !== undefined && typeof value !== 'boolean') ||
        !validFarewell(s, a.plan)) return null;
    const plan: Farewell = {
      ...(gift && { gift: { id: gift.id, item: gift.item } }),
      ...(recipe && { recipe }), ...(cave && { cave }), ...(sect && { sect }),
    };
    return { lives: { ...book, plan } };
  }
  if (a.type === 'visit' || a.type === 'learn') {
    const echo = scenes(s).find(e => e.id === a.id);
    if (!echo || (a.type === 'visit' ? !!echo.met : !echo.met || !!echo.learned)) return null;
    const visit = a.type === 'visit' ? { met: year, metLife: life } :
      { ...book.visits[a.id], learned: year, learnedLife: life };
    // Only a recorded in-person meeting with this pupil and this signed gift.
    // Reading the echo, meeting another pupil, or opening the later letter is not a reunion.
    let reunion: Partial<GameState> = {};
    if (a.type==='visit' && !echo.dead && echo.student.gift && s.relicLifetime) {
      const gift=echo.student.gift, b=readLifetime(s);
      const o=b.items.find(i=>i.id===(gift.originalId??'gift:'+gift.uid)&&i.species===gift.id&&i.owner==='pupil:'+echo.student.id);
      if(o) {
        rememberOriginal24(o,s,'reunion',echo.id);
        reunion={relicLifetime:{...b,rev:b.rev+1}};
      }
    }
    return { ...reunion,
      lives: { ...book, visits: { ...book.visits, [a.id]: visit } },
      ...(a.type === 'learn' && lesson(s, echo.student)),
    };
  }
  const current = book.students.find(p => p.id === a.id);
  if (!current) return null;
  const p = { ...current };
  const plan = { ...book.plan };
  let patch: Partial<GameState> = {};
  switch (a.type) {
    case 'teach':
      if (p.technique || !s.unlockedTechniques.includes(a.item) || !Object.hasOwn(TECHNIQUE_MAP, a.item)) return null;
      p.technique = a.item;
      p.taught = year;
      break;
    case 'gift':
      if (p.gift || !canGive(s, a.item,a.originalId)) return null;
      p.gift = keepsake(s, p, a.item,a.originalId);
      if(s.relicLifetime||a.originalId){
        const b=readLifetime(s),o=resolveOriginal(b,a.originalId??a.item);
        if(!o||o.species!==a.item||o.locked||o.holder!=='self'||o.owner!=='self'||o.phase!=='body')return null;
        p.gift.originalId=o.id;o.owner=o.holder='pupil:'+p.id;
        rememberOriginal24(o,s,'gift',p.gift.uid);
        if(b.contract===o.id)b.contract=null;
        for(const slot of EQUIPMENT_SLOTS)if(b.slots[slot]===o.id)delete b.slots[slot];
        if(b.focus?.[o.species]===o.id)delete b.focus[o.species];
        if(b.carry?.[o.species]===o.id)delete b.carry[o.species];
        patch=projectLifetime(s,b);
      } else patch = relinquish(s, a.item);
      if (plan.gift?.id === p.id || plan.gift?.item === a.item) delete plan.gift;
      break;
    case 'recipe': {
      const signature = signed(s).find(r => r.id === a.item);
      if (!signature || p.recipe) return null;
      p.recipe = { ...signature, year };
      break;
    }
    case 'choose':
      if (!studentReady(s, p) || !['free', 'stay', 'wait'].includes(a.choice)) return null;
      p.choice = a.choice;
      p.decided = year;
      break;
    case 'reply':
      if (!p.choice || p.read) return null;
      p.read = year;
      break;
    default:
      return null;
  }
  if (a.type !== 'reply' && replyChanged(current, p)) delete p.read;
  return {
    ...patch,
    lives: { ...book, plan, ...(a.type === 'gift' && book.finds && { finds: without(book.finds, a.item) }),
      students: book.students.map(other => other.id === p.id ? p : other) },
  };
}

// No fresh lamp for the very same note after a later teaching.
function replyChanged(before: Pupil, after: Pupil) {
  return before.choice !== after.choice || before.recipe !== after.recipe ||
    (!after.recipe && before.gift !== after.gift) ||
    (!after.recipe && !after.gift && before.technique !== after.technique);
}
