// One in-memory coordinator per open save. Never stores or claims a thing.
// A scene change is an observation; an import/load/new owner is a hard boundary.
import type { GameState } from '../../types/game';
import { journeyAttentionFocus, projectJourneyBadges, type gameAttention } from '../attentionEngine';
import type { NextQuery, NextTarget } from '../nextAction';
import { reconcileOpeningVisit } from '../onboardingProgress';
import { publishVisit28 } from './visit28';
import { assessTeaching } from './disclosure';
import { beginTaskPursuit, isTaskTarget, listTaskOffers, readJourneyTasks, resumeTaskPursuit, type TaskHost } from './taskRoutes';
import { advanceTeachingVisit, matchesTeachingVisit, startTeachingVisit, teachingObservations, type TeachingEvent } from './teaching';

type Live = GameState & {saveEpoch:number};
export type JourneyGesture = TeachingEvent extends infer E ? E extends TeachingEvent ? Omit<E, 'key'|'seq'> : never : never;
export interface GuideQuery extends Omit<NextQuery,'onboarding'|'mounted'> {
  /** The existing tower UI observes attempts and equipment decisions as they happen. */
  opening?: NextQuery['onboarding'];
  host?: TaskHost;
  reducedMotion?: boolean;
  /** Existing gameAttention from the same snapshot: do not recalculate it per badge. */
  availability?:ReturnType<typeof gameAttention>;
}

/** Create once around the actual Store getter, not its current snapshot. For an
 * external import into another Store with an identical numerical epoch, clear()
 * before swapping the getter's backing Store. Old bound callbacks then fail. */
export function createJourneyGuide(getState:()=>Live) {
  const publisher = {};
  let generation = 0, navigation = 0, lessonVersion = 0;
  let state = getState();
  let visit = startTeachingVisit(state.saveEpoch, state, generation);
  let pursuit: ReturnType<typeof beginTaskPursuit> | null = null;
  const deferred = new Set<string>();
  function clear() {
    publishVisit28(getState,publisher);
    state = getState();
    visit = startTeachingVisit(state.saveEpoch,state,++generation);
    pursuit = null;
    navigation++; lessonVersion++;
    deferred.clear();
  }
  function live() {
    state = getState();
    if (!matchesTeachingVisit(visit,state)) clear();
    return state;
  }
  function bind() {
    live();
    const key = visit.key, page = navigation;
    return (input:JourneyGesture) => {
      const current = live();
      if (key === visit.key && page !== navigation) return {status:'stale' as const,seq:visit.seq};
      const result = advanceTeachingVisit(visit, {...input, key, seq:visit.seq + 1}, current);
      if(result.status==='accepted' && (input.type==='arrived'||input.type==='native-open'||input.type==='dismiss'||input.type==='confirmation-open'))lessonVersion++;
      if (result.status === 'accepted' && input.type !== 'pursuit-selected') publishVisit28(getState,publisher,result.visit);
      visit = result.visit;
      return {status:result.status, seq:visit.seq};
    };
  }
  /** Capture before starting an asynchronous scene change. A superseded mount
   * cannot claim that the user is now at the earlier destination. */
  function beginNavigation() {
    lessonVersion++; const order=++navigation, send=bind();
    return (location:Extract<JourneyGesture,{type:'arrived'}>['location'], via:'chosen'|'guide') =>
      order===navigation ? send({type:'arrived',location,via}) : {status:'stale' as const,seq:visit.seq};
  }
  function track(target:NextTarget | null) {
    const current = live();
    if (target && !isTaskTarget(target)) return false;
    pursuit = target ? beginTaskPursuit(current.saveEpoch, target) : null;
    bind()({ type:'pursuit-selected' });
    return true;
  }
  function read({opening, host = {}, reducedMotion = false, availability, ...query}:GuideQuery = {source:'home'}) {
    const s = live();
    let target = query.target ?? pursuit?.target;
    // Opening a passive tab must not silently select a different goal.
    const q = {...query, target, source: !target && query.source === 'chapter' ? 'home' as const : query.source};
    const witnessed = teachingObservations(visit,s);
    const observation = opening ? reconcileOpeningVisit(s, {...witnessed, ...opening,
      pendingConfirmation: witnessed.pendingConfirmation || opening.pendingConfirmation,
      dismissed: witnessed.dismissed || opening.dismissed}, witnessed.gear) : witnessed;
    const evaluated = {...q,onboarding:observation};
    const resumed = pursuit && !query.target ? resumeTaskPursuit(s, s.saveEpoch, pursuit, host, evaluated) : null;
    let tasks = resumed?.ok ? resumed.result : readJourneyTasks(s, evaluated, host);
    // A paid fixed task or a finished chapter must not hold the home card
    // forever. Explicit history reads and unfinished/claimable stages remain addressable.
    if (pursuit && !query.target && query.source !== 'chapter' && tasks.primary?.status === 'complete') {
      pursuit = null; target = undefined;
      delete q.target; delete evaluated.target;
      tasks = readJourneyTasks(s, evaluated, host);
    }
    // The optional first-breath entitlement can remain open forever. A new
    // visitor who finished the four-part loop on passive qi and genuinely
    // returned after a settled rematch may follow cultivation, not an old debt.
    if (!tasks.primary && !target && (q.source === 'home' || q.source === 'offline' && !s.pendingOfflineSummary) && (q.tracking ?? s.tracking) === 'main' &&
        s.realmIndex === 2 && tasks.pending.meditationCandidate &&
        (visit.firstOpening ? visit.compared?.retried && observation.returnedHome :
          s.towerInk.conquered.includes(5) && s.unlockedMeridians.includes('small_cycle')) && !observation.dismissed &&
        !observation.exploring && !observation.pendingConfirmation)
      tasks = readJourneyTasks(s,{...evaluated,target:{kind:'cultivation'}},host);
    const offers = listTaskOffers(tasks,[...deferred]);
    const match = (item: typeof offers.available[number]) => {
      const p = tasks.primary;
      return p && p.target.kind === item.target.kind && 'id' in p.target && 'id' in item.target && p.target.id === item.target.id &&
        (p.status === 'claim' || p.reason === 'chapter-boss');
    };
    let postponed = !target && offers.deferred.some(match);
    if (postponed) {
      const other = offers.available.find(o => o.visible && !['capacity-held','explicit-compensation'].includes(o.phase));
      if (other) {
        tasks = readJourneyTasks(s, {...q, target:other.target,onboarding:observation},host);
        postponed = false;
      }
    }
    const teaching = assessTeaching(s,visit,q,postponed ? null : tasks.primary, observation);
    const busy = host.busy ?? (visit.native ? 'local-lesson' : visit.confirmation !== null ? 'confirmation' :
      visit.attempt?.outcome === null ? 'battle' : teaching.quiet === 'confirmation' ? 'confirmation' : null);
    // A host-owned transition suppresses both global and specialist invitations.
    const exposed = host.busy ? {...teaching, focus:null,
      systems:teaching.systems.map(row=>({...row,recommendNow:false})),
      daos:teaching.daos.map(row=>({...row,recommended:false}))} : teaching;
    const asked = !busy && visit.help && teaching.focus?.system === visit.help ? visit.help : null;
    const primary = busy || postponed || asked ? null : tasks.primary;
    // All surfaces render this ONE primary. The complete inventories below are pull-only.
    const accent = journeyAttentionFocus(primary, asked);
    return {primary, pending:tasks.pending, route: primary ? tasks.route : null, attention:accent, badges:availability ? projectJourneyBadges(availability,primary,accent) : null,
      readiness: busy ?? (postponed ? 'deferred' : asked ? 'local-help' : primary ? tasks.route.step : 'quiet'),
      pursuit, offers, teaching:exposed,
      // Required local owners remain addressable while a global lesson is silent.
      localRequirement:s.pendingDestinyChoices.length ? 'destiny' as const : s.pendingOfflineSummary ? 'return-summary' as const :
        s.realmCelebration ? 'realm-celebration' as const : s.tribulation || s.tribulationResult ? 'tribulation' as const :
        s.ascensionTrial || s.ascensionResult ? 'ascension' as const : s.refiningTrial || s.refiningResult ? 'refining' as const : null, nextAfterDismiss:query.source==='offline' && busy==='confirmation' ? tasks.primary : null, evidence: {fixed:tasks.fixed, chapters:tasks.chapters, sides:tasks.sides, dao:tasks.dao,
        gates:tasks.gates, history:tasks.history, opening:teaching.opening, journal:tasks.journal},
      effect:reducedMotion ? 'static' as const : 'host-preference' as const};
  }
  return {read, bind, beginNavigation, track, clear, lessonVersion(){live();return lessonVersion}, defer(key:string) {
    const s=live();
    const available=listTaskOffers(readJourneyTasks(s,{source:'home'})).available;
    if (!available.some(item=>item.key===key)) return false;
    deferred.add(key); return true;
  }};
}

/** Optional detailed view over the *same* visit. Ordinary guide users do not load or compute it. */
export async function attachGrowthGoals25(getState:()=>Live, guide:ReturnType<typeof createJourneyGuide>) {
  const {createGrowthGoals25} = await import('./growthGoals25');
  return createGrowthGoals25(getState,guide);
}
