/** On-demand observation of the same fixed-step duel. No rolls, rendering, grants or Store writes.
 * A warning's intended destruction time is not proof that it struck. A visual cue is not a hit. */
import type { GameState } from '../../../types/game';
import { ARENA_HZ, type ArenaEffect, type ArenaHazard, type ArenaHit, type ArenaState } from '../../towerInk';
import { forgeOccupancy23 } from '../../natalCraft/combat/fitted';
import { CARRIERS } from '../../natalCraft/combat/carriers';
import { readGrowthBattle } from '../../natalCraft/growth/battle';
import { readLifetime } from '../../natalCraft/lifetime/core';
import type { relicTrail } from '../../towerInk/lifetime';

const point = ({ x, y }: { x: number; y: number }) => ({ x, y });
function field(s: ArenaState) {
  return { tick: s.tick, player: { ...point(s.player), hp: s.player.hp, shield: s.player.shield },
    enemies: s.enemies.map(e => ({ id: e.id, ...point(e), hp: e.hp, poise: e.poise, spawnTick: e.spawnTick })) };
}
type BankEvent = { tick: number; lane: number; action: 'armed' | 'expired' };
// Same admission as the live tower ticket. Snapshot IDs, not an entire Store or an equipment forecast.
export const participants25 = (owner: GameState) =>
  readGrowthBattle(owner.relicLifetime ? owner : { ...owner, relicLifetime: readLifetime(owner) }).carriers;
export function captureFight25(s: ArenaState, participants: ReturnType<typeof participants25>) {
  const origin = field(s);
  const lanes = (s.living ?? []).map(({ spec }, index) => ({ index, id: spec.objectId, species: spec.species,
    source: spec.source ?? 'forge', ...(spec.study26&&{study26:spec.study26}), trait: spec.trait ?? null, resonance: spec.link ?? null, partners: [...spec.parties ?? []],
    shape: { ...spec.shape }, sources: [...spec.sources], occupied: forgeOccupancy23(spec.shape), capacity: CARRIERS[spec.species].capacity }));
  const casts: ArenaEffect[] = [], warnings: ArenaHazard[] = [], bank: BankEvent[] = [];
  const expired = lanes.map(() => 0);
  return {
    sample() {
      // The arena owns and may move its hazards; preserve only the observed opening geometry.
      for (const v of s.effects) if (v.start === s.tick) casts.push({ ...v, from: point(v.from), to: point(v.to) });
      for (const v of s.hazards) if (v.start === s.tick) warnings.push({ ...v, from: point(v.from), to: point(v.to) });
      for (const [lane, { channel }] of (s.living ?? []).entries()) {
        if (channel.armedAt === s.tick) bank.push({ tick: s.tick, lane, action: 'armed' });
        if ((channel.expiredWindows ?? 0) > expired[lane]) {
          bank.push({ tick: s.tick, lane, action: 'expired' }); expired[lane] = channel.expiredWindows!;
        }
      }
    },
    finish() {
      if (s.status === 'running') throw Error('unfinished-trial');
      return { version: 1 as const, authority: 'trial-observation' as const, clock: { unit: 'simulation-tick' as const, perSecond: ARENA_HZ },
        space: 'arena-world' as const, origin, terminal: { ...field(s), status: s.status }, floor: s.setup.floor,
        participants, lanes, casts, warnings, bank, decisions: s.decisions, inputs: s.inputs };
    },
  };
}

type Detail25 = ReturnType<ReturnType<typeof captureFight25>['finish']>;
type Trail25 = ReturnType<typeof relicTrail>;
type RecordedSide = { events25?: Detail25; hits: ArenaHit[]; relicEvents: Trail25 };
/** Old trials deliberately omit the optional visualization tracks. Do not substitute made-up frames. */
export function readOriginalBout25(side: RecordedSide) {
  const d = side.events25;
  if (!d) return null;
  // Keep ticks and source ordinals. Cross-channel events in one tick do NOT imply causal ordering.
  const order: { tick: number; track: 'cast'|'warning'|'impact'|'relic'|'input'|'decision'|'bank'; index: number }[] = [];
  const add = (track: typeof order[number]['track'], list: ReadonlyArray<{ tick: number } | { start: number }>) => {
    for (const [index, event] of list.entries()) order.push({ tick: 'tick' in event ? event.tick : event.start, track, index });
  };
  add('input', d.inputs); add('decision', d.decisions); add('warning', d.warnings); add('cast', d.casts);
  add('impact', side.hits); add('relic', side.relicEvents); add('bank', d.bank);
  order.sort((a,b) => a.tick-b.tick);
  return { ...d, impacts: side.hits, traces: side.relicEvents, order };
}
export type OriginalBout25 = NonNullable<ReturnType<typeof readOriginalBout25>>;

export interface MoveKey25 { objectId: string; lane: number; root: number }
export function readOriginalMove25(b: OriginalBout25, key: MoveKey25) {
  const lane = b.lanes[key.lane];
  if (!lane || lane.id !== key.objectId) return { ok: false, reason: 'unobserved-carrier' } as const;
  const events = b.traces.filter(e => e.lane === key.lane && e.objectId === key.objectId && e.root === key.root);
  const launches = events.filter(e => e.phase === 'launch');
  if (!launches.length) return { ok: false, reason: 'unobserved-release' } as const;
  const strands = launches.map(first => {
    const rows = events.filter(e => e.strand === first.strand), end = rows.slice().reverse().find(e => e.phase === 'end');
    return { strand: first.strand, target: first.target, firstTick: first.tick, from: first.from, trigger: first.why,
      // A still-airborne strand at terminal does not get an invented impact at its proposed destination.
      end: end ? { tick: end.tick, at: end.why === 'arena-closed' ? null : end.at, recordedAt: end.at,
        why: end.why } : null,
      hits: rows.filter(e => e.phase === 'hit').map(e => ({ tick: e.tick, target: e.target, at: e.at,
        hpDamage: e.amount, reason: e.why, ...(e.pressure25 && { pressure: e.pressure25 }) })),
      misses: rows.filter(e => e.phase === 'miss').map(e => ({ tick: e.tick, at: e.at, reason: e.why })) };
  });
  const contacts = events.filter(e => e.phase === 'hit'), prevented = events.filter(e => e.why === 'intercepted-locked-threat');
  return { ok: true, floor: b.floor, clock: b.clock, key: { ...key }, carrier: lane, strands, events,
    contribution: { scope: lane.source === 'link' ? 'shared-link' as const : 'named-carrier' as const,
      participants: lane.source === 'link' ? lane.partners : [lane.id], hits: contacts.length, hpDamage: contacts.reduce((n,e) => n + e.amount, 0),
      intercepted: prevented.length }, finished: strands.every(s => s.end !== null) } as const;
}

/** A native cast need not be attributable to any one item. Show its real geometry and same-tick
 * impact records separately. Do not add their damage to a relic strand, nor assign another's hit. */
export function readNativeCast25(b: OriginalBout25, index: number) {
  const cue = b.casts[index];
  if (!cue) return null;
  const impacts = b.impacts.filter(h => h.tick === cue.start && h.kind === cue.kind);
  return { floor: b.floor, clock: b.clock, cue, coincident: impacts, originalId: null, contribution: null };
}

/** On-demand evidence from an observed tower bout. Learning source and bearer remain distinct.
 * A guard may genuinely absorb a hit without the reflected strand landing. Do not infer a kill
 * or a lasting lifesaving memory from these contact records; only the accepted journal owns it. */
export function readStudyContacts26(b: OriginalBout25, recipientId: string) {
  const lane = b.lanes.find(l => l.id === recipientId && l.study26?.recipientId === recipientId);
  if (!lane?.study26) return null;
  const events = b.traces.filter(e => e.lane === lane.index && e.study26?.originId === lane.study26!.originId);
  const impacts = events.filter(e => e.phase === 'hit');
  return {
    study: { ...lane.study26 }, originalSpecies: lane.species, motionModel: lane.species,
    thunderRightsUsed: [...lane.sources],
    contacts: impacts.map(e => ({ tick:e.tick, target:e.target, root:e.root, strand:e.strand,
      at:{ ...e.at }, debit:e.amount, why:e.why, ...(e.pressure25 && { pressure:{ ...e.pressure25 } }) })),
    opportunities: events.filter(e => e.phase === 'launch' && e.strand === 0).map(e => ({ tick:e.tick, root:e.root, why:e.why })),
    missed: events.filter(e => e.phase === 'miss').map(e => ({ tick:e.tick, target:e.target, why:e.why })),
    castInterrupts: events.filter(e => e.why === 'intercepted-locked-threat').map(e => ({ tick:e.tick, target:e.target })),
    guards: b.impacts.flatMap(h => h.intercept26?.objectId === recipientId ? [{ ...h.intercept26 }] : []),
  };
}
