import type { GameState } from '../../types/game';

const resources = (s: GameState) => ({
  spirit: s.spirit, stones: s.spiritStones, essence: s.relicEssence,
  karma: s.heartDemon, fragments: s.sectLegacySupplies.fragments,
  reforgeStones: s.reforgeStones, tokens: s.immortalSeekTokens,
});
type Counter24 = keyof ReturnType<typeof resources>;
export type CraftResource24 = Counter24 | `herb:${string}`;
export interface DebitLine24 { resource: CraftResource24; before: number; after: number; change: number }

/** Net resources actually persisted by the one already-confirmed action. Not a drop or a price guide. */
export function settledResourceChanges24(before: GameState, after: GameState): DebitLine24[] {
  const a = resources(before), b = resources(after), changes: DebitLine24[] = [];
  const add = (resource: CraftResource24, from: number, to: number) => {
    if (from !== to) changes.push({ resource, before: from, after: to, change: to - from });
  };
  for (const k of Object.keys(a) as Counter24[]) add(k, a[k], b[k]);
  for (const id of [...new Set([...Object.keys(before.herbs), ...Object.keys(after.herbs)])].sort())
    add(`herb:${id}`, before.herbs[id] ?? 0, after.herbs[id] ?? 0);
  return changes;
}
