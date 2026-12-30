import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { EquipmentSlot } from '../../data/gearSets';
import type { GameState, SystemId } from '../../types/game';
import { equipRelicSlot } from '../gearSetEngine';
import type { TowerLegReceipt } from '../lootReceipt';
import type { OnboardingEvents } from '../onboardingProgress';

type Mode = 'auto' | 'manual';
type Location = SystemId | 'hub' | 'world';
type NativeOwner = 'scene-intro' | 'specialist' | 'prologue';
export type NativeLesson = 'sword-deck' | 'valley-defense' | 'appraisal-table' | 'sect-march' | 'ferry-practice' | 'meridian-trial' | 'star-observatory';
const OWNER: Record<NativeLesson, SystemId> = { 'sword-deck': 'gear', 'valley-defense': 'cave', 'appraisal-table': 'market',
  'sect-march': 'sect', 'ferry-practice': 'prestige', 'meridian-trial': 'meridian', 'star-observatory': 'talents' };
type Identity = Pick<GameState, 'reincarnationCount' | 'ascensionCount'>;
type Boundary = Identity & { saveEpoch?: number };

/** A fresh serial per actual load/import/restart, including a different save of the same life.
 * No wall clock, account ID, user identifier or storage is needed. */
export function teachingVisitKey(epoch: number, s: Identity, generation = 0) {
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw new RangeError('invalid teaching epoch');
  if (!Number.isSafeInteger(generation) || generation < 0) throw new RangeError('invalid teaching generation');
  return `${epoch}/${s.reincarnationCount}/${s.ascensionCount}/${generation}`;
}

interface Compared {
  id: string; slot: EquipmentSlot; original: string | null;
  decision: 'seen' | 'kept' | 'equipped' | 'reverted';
  retried: Mode | null;
}
export interface TeachingVisit {
  firstOpening: boolean;
  key: string; epoch: number; generation: number; seq: number;
  location: Location; exploring: SystemId | null;
  returnedHome: boolean; dismissed: boolean;
  native: { owner: NativeOwner; token: number; system?: SystemId; lesson?: NativeLesson } | null;
  finished: readonly NativeLesson[];
  confirmation: number | null; help: SystemId | null;
  attempt: { bout: number; floor: number; mode: Mode; outcome: 'win' | 'loss' | 'left' | null; retryOf: string | null } | null;
  acquired: { id: string; bout: number } | null; compared: Compared | null;
}

export function startTeachingVisit(epoch: number, s: Identity & Partial<Pick<GameState, 'realmIndex'|'bestTowerWave'>>, generation = 0): TeachingVisit {
  return { firstOpening: !s.reincarnationCount && !s.ascensionCount && s.realmIndex === 0 && s.bestTowerWave === 0, key: teachingVisitKey(epoch, s, generation), epoch, generation, seq: 0, location: 'hub', exploring: null,
    returnedHome: false, dismissed: false, native: null, confirmation: null, help: null,
    attempt: null, acquired: null, compared: null, finished: [] };
}

type Payload =
  | { type: 'arrived'; location: Location; via: 'chosen' | 'guide' }
  | { type: 'native-open'; owner: NativeOwner; system?: SystemId; lesson?: NativeLesson }
  | { type: 'native-close' | 'confirmation-close' | 'practice-finished'; openedAt: number }
  | { type: 'dismiss' | 'confirmation-open' | 'pursuit-selected' }
  | { type: 'request-help'; system: SystemId }
  | { type: 'compare'; id: string }
  | { type: 'decision'; id: string; choice: 'kept' | 'equipped' | 'reverted' }
  | { type: 'bout-start'; bout: number; floor: number; mode: Mode }
  | { type: 'bout-left'; bout: number }
  | { type: 'bout-end'; leg: TowerLegReceipt };
export type TeachingEvent = { key: string; seq: number } & Payload;
export type TeachingEventStatus = 'accepted' | 'wrong-visit' | 'stale' | 'bad-order' | 'no-evidence';
export interface TeachingUpdate { visit: TeachingVisit; status: TeachingEventStatus }

export function matchesTeachingVisit(v: TeachingVisit, state: Boundary) {
  return (state.saveEpoch === undefined || state.saveEpoch === v.epoch) &&
    teachingVisitKey(v.epoch, state, v.generation) === v.key;
}

/** Call AFTER the host action with the real resulting state. Rejected in-visit events consume
 * their serial (a future callback must not resurrect them). Old visits never touch the current one. */
export function advanceTeachingVisit(v: TeachingVisit, e: TeachingEvent, s: GameState & Boundary): TeachingUpdate {
  if (e.key !== v.key || !matchesTeachingVisit(v, s)) return { visit: v, status: 'wrong-visit' };
  if (!Number.isSafeInteger(e.seq) || e.seq <= v.seq) return { visit: v, status: 'stale' };
  const current = { ...v, seq: e.seq };
  const accept = (patch: Partial<TeachingVisit>): TeachingUpdate =>
    ({ visit: { ...current, ...patch }, status: 'accepted' });
  const reject = (status: 'bad-order' | 'no-evidence'): TeachingUpdate => ({ visit: current, status });
  switch (e.type) {
    case 'arrived': {
      const home = e.location === 'hub';
      return accept({ location: e.location, help: null, returnedHome: home && (v.location !== 'hub' || v.returnedHome),
        exploring: e.via === 'chosen' && e.location !== 'hub' && e.location !== 'world' ? e.location : null,
        native: e.location !== v.location ? null : v.native });
    }
    case 'native-open':
      if ((e.system && e.system !== v.location) || (e.lesson && (e.owner !== 'specialist' || OWNER[e.lesson] !== e.system))) return reject('bad-order');
      return accept({ native: { owner: e.owner, token: e.seq, system: e.system, lesson: e.lesson }, help: null });
    case 'practice-finished': {
      const n = v.native;
      if (n?.token !== e.openedAt || n.owner !== 'specialist' || !n.lesson) return reject('bad-order');
      // Only a terminal practice callback, never an intro acknowledgement, skip, view or close.
      return accept({ native: null, finished: v.finished.includes(n.lesson) ? v.finished : [...v.finished, n.lesson] });
    }
    case 'native-close':
      return v.native?.token === e.openedAt ? accept({ native: null }) : reject('bad-order');
    case 'confirmation-open': return accept({ confirmation: e.seq, help: null });
    case 'confirmation-close':
      return v.confirmation === e.openedAt ? accept({ confirmation: null }) : reject('bad-order');
    case 'pursuit-selected': return accept({ help: null });
    case 'request-help': return accept({ help: e.system });
    case 'dismiss': return accept({ dismissed: true, help: null });
    case 'bout-start': {
      if (v.location !== 'combat' || v.attempt?.outcome === null ||
          !Number.isSafeInteger(e.bout) || e.bout <= (v.attempt?.bout ?? 0) ||
          e.bout !== s.towerInk.bouts || !Number.isSafeInteger(e.floor) || e.floor < 1) return reject('bad-order');
      return accept({ attempt: { bout: e.bout, floor: e.floor, mode: e.mode, outcome: null,
        retryOf: v.compared && v.compared.decision !== 'seen' && comparisonMatches(s, v.compared) ? v.compared.id : null }, returnedHome: false, help: null });
    }
    case 'bout-left':
      return v.attempt?.bout === e.bout && v.attempt.outcome === null
        ? accept({ attempt: { ...v.attempt, outcome: 'left', retryOf: null } }) : reject('bad-order');
    case 'bout-end': {
      const a = v.attempt, last = e.leg.bouts.at(-1);
      if (!a || a.outcome !== null || !last || last.bout !== a.bout || last.floor !== a.floor) return reject('bad-order');
      if (e.leg.life !== s.reincarnationCount || e.leg.ascension !== s.ascensionCount ||
          (e.leg.epoch !== undefined && e.leg.epoch !== v.epoch) || a.bout !== s.towerInk.bouts ||
          last.receipt.source.kind !== 'tower' || last.receipt.source.floor !== a.floor ||
          last.receipt.source.won !== last.won || !s.towerInk.seen.includes(a.floor) ||
          (last.won && !s.towerInk.conquered.includes(a.floor))) return reject('no-evidence');
      const first = last.receipt.newRelicIds.find(id => RELIC_MAP[id] && s.ownedRelics.includes(id) &&
        !s.equippedRelics.includes(id) && !!equipRelicSlot(s, RELIC_MAP[id].slot, id));
      return accept({ attempt: { ...a, outcome: last.won ? 'win' : 'loss' },
        acquired: first ? { id: first, bout: a.bout } : v.acquired,
        compared: v.compared && a.retryOf === v.compared.id
          ? { ...v.compared, retried: a.mode } : v.compared });
    }
    case 'compare': {
      if ((v.location !== 'gear' && v.location !== 'combat') || v.attempt?.outcome === null) return reject('bad-order');
      const slot = RELIC_MAP[e.id]?.slot;
      if (!slot || s.equippedRelics.includes(e.id) || !equipRelicSlot(s, slot, e.id)) return reject('no-evidence');
      return accept({ compared: { id: e.id, slot, original: s.equippedBySlot[slot], decision: 'seen', retried: null },
        returnedHome: false, help: null });
    }
    case 'decision': {
      const c = v.compared;
      if (!c || c.id !== e.id || (v.location !== 'gear' && v.location !== 'combat') ||
          v.attempt?.outcome === null) return reject('bad-order');
      const legal = e.choice === 'reverted' ? c.decision === 'equipped' : c.decision === 'seen' ||
        (e.choice === 'equipped' && c.decision === 'kept');
      if (!legal) return reject('bad-order');
      const held = s.equippedBySlot[c.slot];
      if (!s.ownedRelics.includes(c.id) || (e.choice === 'equipped' ? held !== c.id : held !== c.original))
        return reject('no-evidence');
      return accept({ compared: { ...c, decision: e.choice, retried: null }, returnedHome: false });
    }
  }
}

/** Projection only. A live attempt may be observed; only a settled later attempt closes the gear loop. */
function comparisonMatches(s: GameState, c: Compared) {
  return s.ownedRelics.includes(c.id) && s.equippedBySlot[c.slot] === (c.decision === 'equipped' ? c.id : c.original);
}

export function teachingObservations(v: TeachingVisit, state?: GameState & Boundary): OnboardingEvents {
  if (state && !matchesTeachingVisit(v, state)) return { dismissed: true };
  return {
    // While freely browsing the world, no distant primary competes. This is
    // a read-time mute, not a saved dismissal; arriving home clears it.
    firstOpening:v.firstOpening, dismissed: v.dismissed || v.location === 'world', exploring: v.exploring ?? undefined, returnedHome: v.returnedHome && v.location === 'hub',
    pendingConfirmation: v.confirmation !== null || !!v.native || v.attempt?.outcome === null,
    gearSurface:v.location==='combat'||v.location==='gear' ? v.location : undefined,
    towerAttempt: v.attempt?.mode, acquiredRelicId: v.acquired?.id,
    gear: v.compared && (!state || comparisonMatches(state, v.compared)) ? { id: v.compared.id, comparison: v.compared.decision, retriedTower: v.compared.retried ?? undefined } : undefined,
  };
}
