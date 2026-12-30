/** Optional on-demand coordinate reader, isolated from Store. No render loop, wall clock,
 * settlement, rewards, saved cursor or per-tick trajectory buffers. Seeking backwards reruns the tape. */
import { ARENA_HZ, createArena, inkResult, queueInput, stepArena } from '../../towerInk';
import { bezier } from '../../natalCraft/combat/trajectory';
import type { compareOriginalTrial23 } from './trial';
type Trial = Extract<ReturnType<typeof compareOriginalTrial23>, { ok: true }>;
const point = ({ x, y }: { x: number, y: number }) => ({ x, y });

export function openOriginalPlayback25(trial: Trial, side: 'before' | 'after') {
  const setup = structuredClone(trial.opening[side]), expected = structuredClone(trial[side].result), tape = expected.tape ?? [];
  let arena = createArena(setup), cursor = 0;
  return { floor: setup.floor, perSecond: ARENA_HZ, endTick: expected.ticks, authority: 'playback-only' as const,
    frameAt(tick: number) {
      if (!Number.isSafeInteger(tick) || tick < 0 || tick > expected.ticks) return null;
      if (tick < arena.tick) { arena = createArena(setup); cursor = 0; }
      while (arena.tick < tick && arena.status === 'running') {
        while (tape[cursor]?.tick === arena.tick + 1) queueInput(arena,tape[cursor++].input);
        stepArena(arena);
      }
      if (arena.tick !== tick) return null;
      const player = arena.player;
      return { tick, status: arena.status, mode: arena.mode, player: { ...point(player), facing: point(player.facing),
        hp: player.hp, maxHp: player.maxHp, shield: player.shield, charge: player.charge },
        enemies: arena.enemies.map(e=>({ id:e.id, ...point(e), hp:e.hp, maxHp:e.maxHp, poise:e.poise,
          entered:e.spawnTick<=tick, role:e.role, radius:e.radius })),
        warnings: structuredClone(arena.hazards), cues: structuredClone(arena.effects), shots: structuredClone(arena.shots),
        strands: (arena.living ?? []).flatMap(({ channel,spec },lane)=>channel.flights.map(f=>{
          const t=Math.max(0,Math.min(1,(tick-f.start)/Math.max(1,f.arrives-f.start)));
          return { objectId:spec.objectId, lane, root:f.root, strand:f.id, target:f.target, mechanism:f.mechanism,
            start:f.start, intendedArrival:f.arrives, from:point(f.from), via:point(f.via), to:point(f.to),
            at:bezier(f.from,f.via,f.to,t), returning:f.returning===true };
        })),
        // A completed *simulation* comparison. Never a paid-game receipt or incentive.
        terminalMatches: arena.status==='running' ? null : JSON.stringify(inkResult(arena))===JSON.stringify(expected) };
    },
  };
}
