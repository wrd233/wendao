import { RELICS, RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { seededRandom } from '../../utils/random';

const delayed: Readonly<Record<string, number>> = {
  relic_venom_gourd: 23, relic_earth_seal: 26, relic_wood_token: 30, relic_water_mirror: 31,
  relic_star_cannon: 35, relic_spider_ring: 37, relic_qingming_robe: 40, relic_qingming_case: 44,
  relic_roaring_sword: 45, relic_jiuyou_blade: 46, relic_qingming_mark: 50, relic_jiuyou_robe: 54,
};

/** The published destination is an exact encounter, not a minimum which backfills the rest.
 * Upper-only relics whose old minima were mortal floors first become due in the upper tower. */
export function towerRelicFloor(id: string): number | undefined {
  const r = RELIC_MAP[id];
  return r?.upperRealm && r.dropWave !== undefined && r.dropWave <= 100
    ? r.dropWave + 40 : delayed[id] ?? r?.dropWave;
}

/** Neither visiting the codex nor inheriting an echo is owning a real item.
 * A disciple's existing original is not available to her teacher. */
export function excludedTowerRelics(s: GameState) {
  const held = new Set(s.ownedRelics.filter(id => !s.phantomRelicIds.includes(id) && !s.starterReplicaIds.includes(id)));
  for (const p of s.lives?.students ?? []) if (p.gift) held.add(p.gift.id);
  for (const p of Object.values(s.sectTeaching)) if (p.relicId) held.add(p.relicId);
  return held;
}

export function towerRoll(s: GameState, floor: number) {
  return seededRandom(Math.imul(floor, 0x9e3779b1) ^ Math.imul(s.ascensionCount + 1, 0x85ebca6b) ^
    Math.imul(s.reincarnationCount + 1, 0x27d4eb2f));
}

/** One advance on a future dated guarantee, not a second original. The lot is fixed
 * before looking at the backpack: selling, lending or sealing an item cannot reroll the hall.
 * The actual cleared special-floor mark survives a sale (lives.finds may not). Prior historical
 * collection alone is not proof of having opened this hall. */
export function towerHallTarget(s: GameState, hall: number) {
  if (hall !== 23) return;
  const roll = towerRoll(s, hall);
  if (roll() >= .25) return;
  const future = RELICS.filter(r => !r.upperRealm && r.dropWave !== undefined && r.dropWave <= hall && (delayed[r.id] ?? 0) > hall);
  return future[Math.floor(roll() * future.length)]?.id;
}

/** Roll only for a completed frontier event, with a separate stream per life/floor.
 * Conversion is an explicit first-clear input to traditional training: no item is generated,
 * starred, dissolved or automatically worn. High floors do not scale this up indefinitely. */
export function towerFrontierLoot(s: GameState, floor: number, held: ReadonlySet<string>) {
  const items: string[] = [];
  if (floor !== s.bestTowerWave + 1 || !Number.isSafeInteger(floor) || floor < 1) return { items, essence: 0 };
  const advanced = floor >= 23 ? towerHallTarget(s, 23) : undefined;
  for (const r of RELICS) {
    const alreadySettled = r.id === advanced && floor > 23 && s.clearedSpecialFloors.includes(23) && s.historicalRelics.includes(r.id);
    if (!alreadySettled && towerRelicFloor(r.id) === floor && (!r.upperRealm || s.ascensionCount) && !held.has(r.id)) items.push(r.id);
  }
  if (floor === 23 && advanced && !s.clearedSpecialFloors.includes(23) && !held.has(advanced)) items.push(advanced);
  return { items, essence: floor > 5 && !items.length ? Math.min(6, 1 + Math.floor(floor / 12)) : 0 };
}
