import type { ArenaState } from '../../towerInk/types';

/** Observed facts for one finished tower run. No odds, reward, roster edits or new battle events.
 * "Through" means an entered body still fighting at the terminal tick, not an off-map escape.
 * Gated reserves are separate; even a boss has a real body and a 0/1 count. */
export function trialBattleFacts24(arena: ArenaState) {
  if (arena.status === 'running') throw new Error('unfinished-trial');
  const byMove: Record<string, { hits: number; damage: number }> = {};
  let hits = 0, damage = 0, incomingContacts = 0, damageTaken = 0;
  for (const h of arena.log) {
    if (h.target > 0 && h.actual > 0) {
      const row = byMove[h.kind] ??= { hits: 0, damage: 0 };
      ++row.hits; row.damage += h.actual; ++hits; damage += h.actual;
    } else if (h.source > 0 && h.kind === '来') {
      ++incomingContacts; damageTaken += h.actual; // HP only, excludes absorbed ward.
    }
  }
  const round = (n: number) => Math.round(n * 10000) / 10000;
  for (const row of Object.values(byMove)) row.damage = round(row.damage);
  const standingIds = arena.enemies.filter(e => e.hp > 0 && e.spawnTick <= arena.tick).map(e => e.id);
  const reserveIds = arena.enemies.filter(e => e.hp > 0 && e.spawnTick > arena.tick).map(e => e.id);
  const defeated = arena.enemies.length - standingIds.length - reserveIds.length;
  return {
    status: arena.status, ticks: arena.tick, seconds: arena.tick / 120,
    hits, damage: round(damage), damageTaken: round(damageTaken), incomingContacts, byMove,
    intercepted: arena.living?.reduce((n, lane) => n + lane.channel.defused, 0) ?? 0,
    parried: arena.tally.counters, defeated, standingIds, reserveIds,
  };
}
