import type { GameState } from '../../types/game';
import { body23, readLifetime } from '../natalCraft/lifetime/core';
import type { Original23 } from '../natalCraft/lifetime/types';

function describe(s: GameState, book: ReturnType<typeof readLifetime>, o: Original23) {
  const pupilId = o.owner.startsWith('pupil:') ? o.owner.slice(6) : null;
  const observedAt = pupilId && s.lives?.visits[pupilId]?.metLife === s.reincarnationCount + 1;
  return { id: o.id, species: o.species, name: o.name, ownsBody: body23(o), owner: o.owner, holder: o.holder,
    phase: o.phase, source: o.source === 'unknown' ? null : o.source, innate: o.innate, form: o.form,
    heldSlot: Object.entries(book.slots).find(([, id]) => id === o.id)?.[0] ?? null,
    contract: book.contract === o.id, evidenceOfUse: o.used, scars: o.scars.length,
    pupilId, reunitedThisLife: !!observedAt, availableToNewPlayer: body23(o) };
}

/** A catalog row answers “what species?”; this view answers “whose real object?”. */
export function listOriginalProvenance23(s: GameState, species: string) {
  const b = readLifetime(s);
  const rows = b.items.filter(o => o.species === species).map(o => describe(s, b, o));
  return { rows, heldOriginalCount: rows.filter(o => o.ownsBody).length,
    needsOriginalId: rows.filter(o => o.ownsBody).length > 1 };
}
export function readOriginalProvenance23(s: GameState, id: string) {
  const b = readLifetime(s), o = b.items.find(o => o.id === id);
  return o ? describe(s, b, o) : null;
}
