import { MAIN_QUEST, STORY_CHAPTERS } from '../../data/mainQuest';
import { SIDE_QUESTS } from '../../data/sideQuests';
import { SINGULARITIES } from '../../data/singularities';
import type { GameState, SingularityId, SystemId } from '../../types/game';
import { previewFixedReward } from '../chapterRewards';
import { cultivationGoal } from '../attentionEngine';
import { evaluateGameCave } from '../caveGrid';
import { daoTierStatus } from '../daoLadderEngine';
import { daoVisibleInScroll, nextAction, sideVisibleInScroll, type NextDecision, type NextQuery, type NextTarget } from '../nextAction';
import { onboardingProgress } from '../onboardingProgress';
import { currentStep, sideQuestView, storyChaptersView, storyGoalProgress } from '../questEngine';

type FixedPhase = 'paid' | 'archived' | 'pending' | 'capacity-held' | 'earned-out-of-order' | 'current' | 'later';
type Scene = { system: SystemId; anchor: string };
/** The host can inject the existing sheet resolver. No DOM, routing component, save, or clock in the rules. */
export interface TaskHost {
  sheetFor?: (scene: Scene) => string | null;
  busy?: 'story' | 'confirmation' | 'battle' | 'transition';
  observed?: { system: SystemId; sheet: string | null; anchors: readonly string[]; disabled?: readonly string[];
    mounting?: boolean; controls?: readonly { attribute:string; value:string; forRelic?:string; disabled?:boolean }[] };
}

function locate(decision: NextDecision | null, host: TaskHost) {
  if (!decision || decision.status === 'complete' || decision.status === 'wait')
    return { step: 'none', sheet: null, anchor: null } as const;
  const scene = decision.system && decision.anchor ? { system: decision.system, anchor: decision.anchor } : null;
  const sheet = decision.sheet ?? (scene ? host.sheetFor?.(scene) ?? null : null);
  const anchor = decision.anchor;
  const obs = host.observed;
  if (host.busy) return {step:'host-busy', sheet, anchor, busy:host.busy} as const;
  if (!obs) return { step: 'unobserved', sheet, anchor } as const;
  if (decision.system && obs.system !== decision.system && !sheet?.startsWith('shell:'))
    return { step: 'open-scene', sheet, anchor } as const;
  if (sheet && obs.sheet !== sheet) return { step: 'open-sheet', sheet, anchor } as const;
  if (obs.mounting) return {step:'wait-for-mount', sheet, anchor} as const;
  if (decision.control) {
    const {attribute,value} = decision.control;
    const selected = 'forRelic' in decision.control ? decision.control.forRelic : undefined;
    const control = obs.controls?.find(c => c.attribute === attribute && c.value === value && (!selected || c.forRelic === selected));
    return {step: !control ? 'missing-control' : control.disabled ? 'disabled-control' : 'inspect-control', sheet, anchor, control:decision.control} as const;
  }
  if (anchor && !obs.anchors.includes(anchor)) return { step: 'missing-control', sheet, anchor } as const;
  if (anchor && obs.disabled?.includes(anchor)) return { step: 'disabled-control', sheet, anchor } as const;
  // A mounted anchor can be a label or a portal. No command or reward is implied.
  return { step: anchor ? 'inspect-control' : sheet ? 'inspect-sheet' : 'read-result', sheet, anchor } as const;
}

/** One pursuit plus the underlying four books. “Earned” is not “paid”; absent future evidence is not a deficit. */
export function readJourneyTasks(state: GameState, query: NextQuery = { source: 'home' }, host: TaskHost = {}) {
  const observed = host.observed;
  const result = nextAction(state, { ...query, mounted: observed ?? query.mounted });
  const cave = evaluateGameCave(state);
  const fixedPointer = currentStep(state);
  const fixedEntry = (step: typeof MAIN_QUEST[number]) => {
    const mark = state.mainQuest[step.id];
    const [current, required] = storyGoalProgress(state, step.id, cave);
    const atPointer = step.id === fixedPointer?.id;
    const phase: FixedPhase = mark === 'archived' ? 'archived' : mark === 'claimed' ? 'paid' :
      !atPointer ? current >= required ? 'earned-out-of-order' : 'later' :
      result.pending.fixed !== step.id ? 'current' :
      previewFixedReward(state,step.id).reason === 'capacity' ? 'capacity-held' : 'pending';
    return { id: step.id, volume: step.volume, atPointer, phase, current, required,
      paid: mark === 'claimed' || mark === 'archived', blockingPredecessor: !atPointer && mark !== 'claimed' && mark !== 'archived' ? fixedPointer?.id ?? null : null };
  };
  const fixed = MAIN_QUEST.map(fixedEntry);
  const chapters = storyChaptersView(state,cave).map(c => ({
    id:c.id, requiresRealm:c.realm, choice:c.choice ?? null, won:c.won,
    phase: c.won ? 'won' as const : c.choice ? c.challengeReady ? 'boss-available' as const : 'boss-deferred' as const :
      c.ready ? 'pending-choice' as const : state.realmIndex < c.realm ? 'later' as const : 'current' as const,
    complete:c.steps.filter(s => s.completed).map(s=>s.id),
    remaining:c.steps.filter(s => !s.completed).map(s=>({id:s.id,current:s.current,required:s.target})),
  }));
  const sides = sideQuestView(state).map(s => ({
    id:s.id, stagePaid:s.claimed, current:s.current, required:s.goals[s.claimed] ?? null,
    phase:s.claimed >= s.goals.length ? 'paid' as const : s.ready ? 'pending' as const : 'in-progress' as const,
    visibleInScroll:sideVisibleInScroll(state,s),
  }));
  const dao = (Object.keys(SINGULARITIES) as SingularityId[]).map(id => {
    const d = daoTierStatus(state,id);
    return { id, tier:d.tier, historicalTier:state.everDaoTiers[id] ?? 0, visibleInScroll:daoVisibleInScroll(state,id),
      phase:!d.detail ? 'complete' as const : !d.detail.realmMet ? 'realm-gated' as const :
        d.ready ? 'can-advance' as const : d.canExam ? 'can-challenge' as const : 'proof-needed' as const };
  });
  const path = result.primary?.target.kind === 'cultivation' || result.primary?.anchor === 'breakthrough' ||
    result.primary?.reason === 'chapter-realm' || result.primary?.reason === 'dao-realm' ? cultivationGoal(state,cave.totalQiPerSec,cave) : null;
  const tracking = query.tracking ?? state.tracking;
  const quiet = result.primary ? null : tracking === 'off' ? 'tracking-off' : tracking === 'dao' && !state.trackedDaoId ?
    'no-tracked-dao' : onboardingProgress(state,query.onboarding).invitationBlock ?? 'no-established-action';
  return { ...result, quiet, route:locate(result.primary,host), fixed, chapters, sides, dao,
    proof:path?.paths ? { satisfied:path.paths.proof !== null, anyOne:path.paths.seals.map(s => ({id:s.id,system:s.system,progress:s.progress})),
      // Different dimensions (stone, qi, floor, time…) are deliberately not combined into a money score.
      legacy:path.paths.legacy.map(g=>({id:g.id,current:g.current,required:g.required})), legacyMet:path.paths.polymath } : null,
    gates:path?.gates.map(g=>({id:g.id,system:g.system,current:g.current,required:g.required,unit:g.unit ?? null})) ?? [] };
}

export interface PursuitTicket {
  readonly epoch: number;
  readonly target: NextTarget;
}
/** For an explicitly selected item only. Do not create a ticket from a passive suggestion. */
export const beginTaskPursuit = (epoch: number, target: NextTarget): PursuitTicket => ({ epoch, target:{...target} });

/** Call again after a real click/settlement/read-back. The target is not replaced by the immediate prerequisite. */
export function resumeTaskPursuit(state: GameState & { saveEpoch?: number }, epoch: number, ticket: PursuitTicket, host: TaskHost = {},
  query: Omit<NextQuery, 'target'> = {source:'chapter'}) {
  if (!Number.isSafeInteger(epoch) || epoch < 0 || epoch !== ticket.epoch || (state.saveEpoch !== undefined && state.saveEpoch !== epoch)) return { ok:false, reason:'session-changed' } as const;
  return { ok:true, result:readJourneyTasks(state,{...query,target:ticket.target},host) } as const;
}

/** An allowlist of existing IDs for a consumer deserializing a target; never cast untrusted saves or IDs. */
export function isTaskTarget(value: unknown): value is NextTarget {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  if (value.kind === 'cultivation' || value.kind === 'trial') return true;
  if (!('id' in value) || typeof value.id !== 'string') return false;
  const id = value.id;
  switch (value.kind) {
    case 'goal': return MAIN_QUEST.some(s => s.id === id) || STORY_CHAPTERS.some(c=>c.goals.some(g=>g===id));
    case 'chapter': return STORY_CHAPTERS.some(c=>c.id===id);
    case 'dao': return Object.hasOwn(SINGULARITIES,id);
    case 'side': return SIDE_QUESTS.some(s=>s.id===id);
    case 'system': return ['combat','gear','sect','prestige'].includes(id);
    default: return false;
  }
}

/** Explicit “later” is a RAM-only filter over pending items, not another priority engine or a settlement. */
export function listTaskOffers(tasks: ReturnType<typeof readJourneyTasks>, deferredKeys: readonly string[] = []) {
  const offers: { key: string; target: NextTarget; visible: boolean; phase: string }[] = [];
  if (tasks.pending.fixed) {
    const id = tasks.pending.fixed;
    offers.push({ key: 'fixed:'+id, target:{kind:'goal',id}, visible:true, phase:tasks.fixed.find(s=>s.id===id)!.phase });
  }
  if (tasks.pending.meditationCandidate)
    offers.push({key:'mastered:meditate',target:{kind:'goal',id:'meditate'},visible:true,phase:'explicit-compensation'});
  for (const { id, phase } of tasks.pending.chapters)
    offers.push({ key:'chapter:'+id+':'+phase,target:{kind:'chapter',id},visible:true,phase });
  for (const { id, stage, visibleInScroll } of tasks.pending.sides)
    offers.push({ key:'side:'+id+':'+stage,target:{kind:'side',id},visible:visibleInScroll,phase:'stage' });
  const deferred = new Set(deferredKeys);
  return { available:offers.filter(o=>!deferred.has(o.key)), deferred:offers.filter(o=>deferred.has(o.key)) };
}
