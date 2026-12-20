/** Opt-in visit, never a serialized entitlement. Combat and every payout stay with towerActions. */
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { readHuntCapacity27, readRecovery27 } from '../../engine/battleRewards/recovery27';
import { eligibleMissedFourth, towerRelicFloor } from '../../engine/battleRewards/tower';
import { holdTowerFrontier, isBattleActive, setBattleActive } from '../../engine/combat/battleActivity';
import { readTowerSettlement } from '../../engine/lootReceipt';
import { body23, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { openInkFloor, type InkResult, type TowerPlan } from '../../engine/towerFusion';
import type { useWorldStore } from '../worldStore';

export type HuntHost27 = ReturnType<typeof useWorldStore.getState>;
export interface HuntVisit27 { signal: AbortSignal; subscribe: (notify: () => void) => () => void }
export type HuntIntent27 = 'first' | 'encounter';
interface Selection { species: string; intent: HuntIntent27 }
type Challenge = Selection & { kind: 'challenge'; floor: number };
export type HuntWin27 = Readonly<Selection & {
  floor: number; bout: number; epoch: number; life: number; ascension: number;
  ticks: number; hp: number; hpMax: number; dodges: number; casts: number; breaks: number;
  manual: boolean; form: TowerPlan['form']; stance: TowerPlan['stance'];
}>;
export const huntBusy27 = (s: HuntHost27) => s.saveStatus !== 'ready' || !!(
  s.tribulation || s.refiningTrial || s.ascensionTrial || s.pendingDestinyChoices.length ||
  s.pendingOfflineSummary || s.realmCelebration || s.tribulationResult || s.refiningResult || s.ascensionResult
);
const actor = (s: HuntHost27) => [s.saveEpoch, s.reincarnationCount, s.ascensionCount].join(':');
const quiet = (reason: string): { primary: Challenge | null; reason: string } => ({primary:null, reason});

/** The host closes its AbortController when leaving, even if the same world remains mounted.
 * subscribe invalidates an old ticket across an A→B→A switch with no intermediate read. */
export function createHuntTracker27(get: () => HuntHost27, visit: HuntVisit27) {
  let actorKey = actor(get()), closed = false, paused = false, goal: Selection | null = null;
  let cancelBout: (() => void) | null = null, win: HuntWin27 | null = null;
  function clear() { cancelBout?.(); goal = null; paused = false; win = null; }
  function sync() { const next = actor(get()); if (next !== actorKey) { clear(); actorKey = next; } }
  const unsubscribe = visit.subscribe(sync);
  function close() {
    if (closed) return;
    closed = true; clear(); unsubscribe(); visit.signal.removeEventListener('abort', close);
  }
  visit.signal.addEventListener('abort', close, {once:true});
  if (visit.signal.aborted) close();
  function track(species: string | null, intent: HuntIntent27 = 'first') {
    sync(); clear();
    if (!closed && species && Object.hasOwn(RELIC_MAP, species) && (intent === 'first' || intent === 'encounter'))
      goal = {species,intent};
    return !!goal;
  }
  function offer() {
    sync();
    if (closed || !goal) return quiet('no-goal');
    if (paused) return quiet('paused');
    const s = get(), {species,intent} = goal;
    if (huntBusy27(s)) return quiet('local-owner');
    const exact = towerRelicFloor(species);
    if (!exact) return quiet('not-source');
    const floor = intent === 'first' && exact === 4 && species === 'relic_silk_sword' &&
      s.bestTowerWave >= 4 && eligibleMissedFourth(s) ? 5 : exact;
    if (!openInkFloor(s, floor)) return quiet('closed');
    const status = readRecovery27(s, exact, species).status;
    // Only the historical, actual fifth-door compensation is allowed off the exact floor.
    if (intent === 'first' && floor === exact && status !== 'recoverable' && status !== 'frontier')
      return quiet(status);
    const capacity = readHuntCapacity27(s, floor);
    if (!capacity.canAccept) return {...quiet('original-capacity'), capacity};
    return {primary:{kind:'challenge' as const, species, floor, intent}, reason:null};
  }
  function read() {
    sync();
    return cancelBout || isBattleActive() ? quiet('in-bout') : offer();
  }
  function begin(plan: TowerPlan) {
    const proposed = read().primary;
    if (!proposed) return null;
    const p = proposed;
    const issued = get().beginInk(plan, p.floor, 'chosen');
    if (!issued) return null;
    const setup = issued, owner = {}, key = actorKey;
    let phase: 'issued'|'live'|'closed' = 'issued';
    win = null;
    function leave() {
      if (phase === 'closed') return;
      phase = 'closed';
      if (cancelBout === leave) cancelBout = null;
      get().leaveInk(setup);
      setBattleActive(owner, false); holdTowerFrontier(owner, false);
    }
    function current() {
      sync();
      return !closed && !paused && actorKey === key && cancelBout === leave &&
        goal?.species === p.species && goal.intent === p.intent && !huntBusy27(get());
    }
    cancelBout = leave; setBattleActive(owner, true); holdTowerFrontier(owner, true);
    return {setup, leave,
      launch() {
        if (phase !== 'issued') return false;
        const fresh = current() && offer().primary;
        if (!fresh || fresh.floor !== p.floor || !get().launchInk(setup)) { leave(); return false; }
        if (!current()) { leave(); return false; }
        phase = 'live'; return true;
      },
      settle(result: InkResult) {
        if (phase !== 'live' || !current()) { leave(); return null; }
        const before = get();
        // Never accept a callback, setup or claimed win as evidence without the Store verdict.
        if (!before.settleInk(setup, result)) { leave(); return null; }
        const after = get(), bundle = readTowerSettlement(before, after, {floor:p.floor,won:result.won});
        const stillHere = current();
        leave();
        if (!bundle) return null;
        if (result.won && stillHere) win = Object.freeze({species:p.species,intent:p.intent,floor:p.floor,
          bout:after.towerInk.bouts,epoch:after.saveEpoch,life:after.reincarnationCount,ascension:after.ascensionCount,
          ticks:result.ticks,hp:result.hp,hpMax:setup.player.hp,dodges:result.dodges,casts:result.casts,
          breaks:result.breaks ?? 0, manual:result.manual,form:setup.form,stance:setup.stance});
        const prior = new Map(readLifetime(before).items.map(o => [o.id,o]));
        const originalTransitions = readLifetime(after).items.filter(o => {
          const old = prior.get(o.id); return body23(o) && (!old || !body23(old));
        }).map(o => ({objectId:o.id, species:o.species, source:o.source, kind:prior.has(o.id)?'restored' as const:'new' as const}));
        return {...bundle, originals:originalTransitions.filter(o => o.kind === 'new'), originalTransitions};
      }};
  }
  function lastWin() {
    sync(); const s = get();
    return win && !paused && !closed && !huntBusy27(s) && !isBattleActive() && s.towerInk.bouts === win.bout ? win : null;
  }
  return {track, read, begin, lastWin, clear, close,
    selection(){ sync(); return goal && {...goal}; },
    pause(){ sync(); cancelBout?.(); win = null; paused = true; },
    resume(){ sync(); if (!closed) paused = false; },
    isPaused(){ sync(); return paused; }};
}
