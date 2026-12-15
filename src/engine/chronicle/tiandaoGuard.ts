import type { GameState } from '../../types/game';
import { worldYear } from './livesClock';
import { foldedPaper, readTiandao, type Volume, type TiandaoState } from './tiandaoRead';
import { ORIGINALS, readPack } from './tiandaoSchema';

export const originalId = (id: string) => ORIGINALS.some(name => name === id);
export function folded(v: Volume) {
  return v.pack.version === 1 ? v : { ...v, seal: foldedPaper(v) };
}

/** Keep synchronous storage checks small; recheck all authority before use.
 * Errors never turn into a fresh writable shelf, not even on a second install. */
export function verified(s: GameState): Volume[] {
  const volumes = readTiandao(s.tiandao, s)?.volumes ?? [];
  for (const v of volumes) if (v.pack.version === 2) {
    readPack(v.pack);
    if (!!v.builtin !== originalId(v.pack.id)) throw new Error('此卷来历有疑。');
  }
  return volumes;
}

/** A large finished shelf may be inspected on every world tick. Cache a
 * detached, immutable projection only. The exact JSON (not a hash or reference)
 * and every date bound are compared each time. Installs/answers never consume
 * this cache, even on a hit. Nothing from the caller is frozen or rewritten. */
const projections = new WeakMap<TiandaoState, { text: string; times: string; books: Volume[] }>();
function lock<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) lock(child);
    Object.freeze(value);
  }
  return value;
}

export function readable(s: GameState): Volume[] {
  const shelf = s.tiandao;
  if (!shelf) return [];
  try {
    const text = JSON.stringify(shelf);
    const times = JSON.stringify([s.reincarnationCount, worldYear(s), s.lives?.start,
      s.lives?.history.map(l => [l.life, l.start, l.end])]);
    const old = projections.get(shelf);
    if (old && old.text === text && old.times === times) return old.books;
    const copy: TiandaoState = JSON.parse(text);
    const books = lock(verified({ ...s, tiandao: copy }));
    projections.set(shelf, { text, times, books });
    return books;
  } catch {
    return [];
  }
}
