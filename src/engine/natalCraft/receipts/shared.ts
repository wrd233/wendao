import type { GameState } from '../../../types/game';
import { CURATED_OPTION_MAP, isWeaponPick } from '../../curatedPickEngine';
import { readLootReceipt } from '../../lootReceipt';

export type Snapshot = GameState & { saveEpoch?: number; saveStatus?: string };
/** Value equality of JSON records. Not a hash, a transaction identifier, or an ownership claim. */
export function stable(value: unknown): string {
  if (!value || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  const r = value as Record<string, unknown>;
  return '{' + Object.keys(r).filter(k => r[k] !== undefined && typeof r[k] !== 'function').sort()
    .map(k => JSON.stringify(k) + ':' + stable(r[k])).join(',') + '}';
}
export const equal = (a: unknown, b: unknown) => stable(a) === stable(b);

export function queue(s: GameState) {
  const head = s.pendingCuratedPick?.optionIds.slice() ?? null;
  const directions = [...s.queuedCuratedPicks];
  return { head, directions, total: Number(head !== null) + directions.length };
}
export function validHead(q: ReturnType<typeof queue>) {
  if (q.head === null) return q.directions.length === 0;
  return isWeaponPick(q.head) || (q.head.length === 3 && new Set(q.head).size === 3 &&
    q.head.every(id => Object.prototype.propertyIsEnumerable.call(CURATED_OPTION_MAP, id)));
}
/** Delta reader in neutral mode. The legacy source placeholder is intentionally not exposed. */
export function stock(before: GameState, after: GameState) {
  const r = readLootReceipt(before, after, { kind: 'treasure' });
  return { amounts: r.amounts, collection: r.collection, equipment: r.equipment, longevityByRealm: r.longevityByRealm };
}
export function sameStock(a: GameState, b: GameState) {
  const r = stock(a, b);
  return !r.amounts.length && !r.collection.length && !r.equipment.length && !r.longevityByRealm.length;
}
export const pity = (s: GameState) => {
  const { heavenShards: _currency, ...state } = s.gacha;
  return state;
};

/** Local read cursor only; never touches Math.random or any game's stream. */
export function replayTape(values:readonly number[]) {
  if(values.length>512 || values.some(x=>!Number.isFinite(x) || x<0 || x>=1))return null;
  let pos=0;
  return {take(){if(pos>=values.length)throw Error('incomplete-rng-tape');return values[pos++];},used:()=>pos};
}
