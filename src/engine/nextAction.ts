import { resolveEarlyChainStep, type ChainedStepDecision } from './chainedOnboarding';
import { ABYSS_START } from '../data/abyss';
import { MERIDIAN_NODES } from '../data/meridians';
import { DAO_LADDER, DAO_MIN_REALMS } from '../data/daoLadder';
import { rankGateWave } from '../data/heartDemon';
import { MAIN_QUEST, STORY_GOAL_DETAILS, type HeartChoice, type StoryChapterId, type StoryGoal } from '../data/mainQuest';
import { REALMS } from '../data/realms';
import type { SideQuestId } from '../data/sideQuests';
import { SINGULARITIES } from '../data/singularities';
import type { GameState, SingularityId, SystemId, Tracking } from '../types/game';
import { cultivationGoal } from './attentionEngine';
import { evaluateGameCave } from './caveGrid';
import { previewChapterReward, previewFixedReward, previewMasteredMeditation } from './chapterRewards';
import { checkpointUnlocked } from './combat/runRules';
import { activePracticeTrial, practiceTrialProgress } from './trialEngine';
import { daoTierStatus } from './daoLadderEngine';
import { offlineReturnFacts, type OfflineReceipt } from './offlineReturnEngine';
import { onboardingProgress, type OnboardingEvents, type OpeningReason, type OpeningSkill } from './onboardingProgress';
import { cultivationRoute, daoProgressRoute, sideProgressRoute, sideQuestView, storyChaptersView,
  storyGoalProgress, storyProgressRoute, type QuestRoute } from './questEngine';
import { sectFoundingUnlocked } from './progressionUnlocks';

export type NextTarget =
  | { kind: 'goal'; id: StoryGoal }
  | { kind: 'chapter'; id: StoryChapterId }
  | { kind: 'side'; id: SideQuestId }
  | { kind: 'dao'; id: SingularityId }
  | { kind: 'cultivation' } | { kind: 'trial' }
  | { kind: 'system'; id: 'combat' | 'gear' | 'sect' | 'prestige' };
type Target = NextTarget | { kind: 'opening'; id: OpeningSkill } | { kind: 'return'; id: 'relic' | 'furnace' | 'dispatch' }
  | { kind: 'invitation'; id: 'cave' };
export interface NextQuery {
  source: 'home' | 'chapter' | 'offline';
  target?: NextTarget;
  tracking?: Tracking;
  onboarding?: OnboardingEvents;
  /** Omit to use the retained receipt. Null explicitly means there is no receipt for THIS visit. */
  summary?: OfflineReceipt | null;
  before?: GameState;
  /** Optional host observation AFTER opening a scene/sheet. Omission never implies mounted. */
  mounted?: { system: SystemId; anchors: readonly string[] };
}
export type NextStatus = 'ready' | 'locate' | 'claim' | 'continue' | 'wait' | 'complete';
export type NextReason = OpeningReason | 'goal-progress' | 'goal-reached' | 'fixed-reward' | 'reward-capacity' |
  'chapter-choice' | 'chapter-boss' | 'chapter-won' | 'chapter-realm' | 'reward-system' | 'already-settled' |
  'mastered-no-record' | 'needs-tower-record' | 'needs-imprint' | 'needs-sect-proof' | 'system-locked' |
  'side-stage' | 'side-progress' | 'side-finished' | 'dao-tier' | 'dao-exam' | 'dao-proof' | 'dao-realm' | 'dao-finished' |
  'cultivation-gap' | 'minor-pass' | 'major-pass' | 'ascension' | 'trial' | 'immortal-rank' | 'immortal-complete' |
  'resource-gap' | 'destiny' | 'pending-ritual' | 'trial-inactive' | 'trial-finished' |
  'tracked-system' | 'return-relic' | 'return-furnace' | 'return-dispatch' | 'cave-qi';
const progress = (current: number, required: number) => ({ current, required, gap: Math.max(0, required - current) });
type Progress = ReturnType<typeof progress>;
type Way = Pick<QuestRoute, 'system'> & { anchor?: string };
export interface NextDecision {
  chain?: ChainedStepDecision;
  target: Target;
  status: NextStatus;
  reason: NextReason;
  progress: Progress | null;
  system: SystemId | null;
  /** Coordinate in the existing scene, NOT a claim that a control is mounted. */
  anchor: string | null;
  entityId: string | null;
  visibleInScroll?: boolean;
  control?: {attribute:'data-kit-relic'; value:string} | {attribute:'data-kit';value:'change';forRelic:string};
  sheet: 'combat:prepare' | 'shell:curated' | 'shell:story' | `shell:dao:${SingularityId}` | null;
  needsInspection: boolean;
  needsConfirmation: boolean;
  /** A different immediate prerequisite, distinct from the requested target. */
  requirement?: { id: string; progress: Progress };
  reward?: ReturnType<typeof previewFixedReward>;
  choices?: { id: HeartChoice; preview: ReturnType<typeof previewChapterReward> }[];
  step?: StoryGoal;
  stepProgress?: Progress;
}
function action(target: Target, status: NextStatus, reason: NextReason, p: Progress | null = null,
  way?: Way | null, entityId: string | null = 'id' in target ? target.id : null): NextDecision {
  return { target, status, reason, progress: p, system: way?.system ?? null, anchor: way?.anchor ?? null, entityId,
    sheet: target.kind === 'dao' && (reason === 'dao-tier' || reason === 'dao-exam') ? `shell:dao:${target.id}` :
      (target.kind === 'chapter' || target.kind === 'side') && !way ? 'shell:story' : null,
    needsInspection: status === 'locate' || !!way && status !== 'complete' || reason === 'chapter-choice', needsConfirmation: status === 'claim' || status === 'ready' };
}

type Side = ReturnType<typeof sideQuestView>[number];
const SIDE_SYSTEM: Record<Side['metric'], SystemId> = {
  fires: 'alchemy', qingming: 'gear', constellations: 'talents', jiuyou: 'gear', curios: 'codex', disciples: 'sect',
  meridians: 'meridian', veins: 'sect', journeys: 'clones', masters: 'arena', depth: 'combat', recipes: 'alchemy',
};
/** Mirrors the real quest-scroll predicates; not a probe of the DOM or a restriction on the settlement engine. */
export function sideVisibleInScroll(state: GameState, side: Side) {
  if (state.grandTowerScale === 600) {
    const minRealm: Record<Side['metric'], number> = {
      meridians: 2, qingming: 2, jiuyou: 3, curios: 3, masters: 3, fires: 4, recipes: 4,
      journeys: 5, constellations: 5, disciples: 6, veins: 6, depth: 11,
    };
    return state.realmIndex >= minRealm[side.metric] && state.unlockedSystems.includes(SIDE_SYSTEM[side.metric]) &&
      (side.metric !== 'depth' || state.bestTowerWave >= 600);
  }
  return state.unlockedSystems.includes(SIDE_SYSTEM[side.metric]) &&
    (side.metric !== 'depth' || checkpointUnlocked(ABYSS_START, state.bestTowerWave) || side.current >= ABYSS_START);
}
export function daoVisibleInScroll(state: GameState, id: SingularityId) {
  return (state.unlockedSystems.includes(SINGULARITIES[id].system) ||
    (id === 'sect_court' && state.unlockedSystems.includes('clones'))) &&
    (id !== 'gear_soul' || state.realmIndex >= 2) && (id !== 'market_tycoon' || state.realmIndex >= 4);
}

export function nextAction(state: GameState, query: NextQuery = { source: 'home' }) {
  const tracking = query.tracking ?? state.tracking;
  const observed=query.onboarding, young=!state.reincarnationCount && !state.ascensionCount;
  const open=(id:SystemId)=>state.unlockedSystems.includes(id);
  const cave = evaluateGameCave(state);
  const chapters = storyChaptersView(state, cave);
  const sides = sideQuestView(state);
  const fixed = MAIN_QUEST.find(s => state.mainQuest[s.id] !== 'claimed' && state.mainQuest[s.id] !== 'archived');
  const activeFixed = fixed && previewFixedReward(state, fixed.id);
  const pending = {
    fixed: fixed && activeFixed && (activeFixed.ok || activeFixed.reason === 'capacity') ? fixed.id : null,
    chapters: chapters.filter(c => c.ready && !c.resolved).map(c => ({ id: c.id, phase: 'choice' as const })),
    sides: sides.filter(s => s.ready).map(s => ({ id: s.id, stage: s.claimed + 1, visibleInScroll: sideVisibleInScroll(state,s) })),
    meditationCandidate: fixed?.id === 'meditate' && previewMasteredMeditation(state).ok,
  };
  const history = {
    recordedGoals: [...state.storyMarks],
    fixed: MAIN_QUEST.flatMap(s => {
      const mark = state.mainQuest[s.id];
      return mark === 'claimed' || mark === 'archived' ? [{ id: s.id, settlement: mark }] : [];
    }),
    chapters: chapters.filter(c => c.won || c.choice).map(c => ({ id: c.id, choice: c.choice ?? null, won: c.won })),
    sides: sides.filter(s => s.claimed).map(s => ({ id: s.id, stages: s.claimed })),
  };
  const receipt = query.summary === undefined ? state.pendingOfflineSummary : query.summary;
  const offline = query.source === 'offline' ? offlineReturnFacts(state, receipt, query.before) : null;
  function cultivation(): NextDecision {
    const target = { kind: 'cultivation' } as const;
    if (state.pendingDestinyChoices.length) return action(target, 'ready', 'destiny', null, cultivationRoute(state, cave));
    if (state.realmCelebration || state.tribulation || state.refiningTrial || state.ascensionTrial ||
        state.tribulationResult || state.refiningResult || state.ascensionResult)
      return action(target, 'continue', 'pending-ritual');
    if (!REALMS[state.realmIndex + 1]) {
      if (state.immortalRank >= 5) return action(target, 'complete', 'immortal-complete', progress(state.immortalRank, 5));
      const p = progress(state.abyssBestWave, rankGateWave(state.immortalRank + 1, state));
      const way = p.gap ? { system: 'combat' as const, anchor: state.grandTowerScale !== 600 && checkpointUnlocked(ABYSS_START, state.bestTowerWave) ? 'abyss-enter' : 'tower-enter' } : cultivationRoute(state, cave);
      return action(target, p.gap ? 'locate' : 'ready', 'immortal-rank', p, way);
    }
    const goal = cultivationGoal(state, cave.totalQiPerSec, cave);
    const way = cultivationRoute(state, cave);
    // Independent trial objectives do not invalidate a legal breakthrough. Match cultivationRoute's ordering.
    const missing = goal.gates.filter(g => g.current < g.required);
    const blocked = missing.find(g => g.id !== 'qi') ?? missing[0];
    const proof = blocked ? { id: blocked.id, progress: progress(blocked.current, blocked.required) } : undefined;
    if (goal.ready) return action(target, 'ready', goal.requiresAscension ? 'ascension' : goal.minor ? 'minor-pass' : 'major-pass',
      progress(goal.gates.length, goal.gates.length), way, state.realmIndex === 0 ? REALMS[1].id : null);
    return { ...action(target, 'locate', 'cultivation-gap', proof?.progress ?? null, way, blocked?.id), requirement: proof };
  }
  function gateToward(t:NextTarget,p:Progress,realm:number):NextDecision {
    const g=cultivation();
    return {...action(t,g.status==='complete'?'wait':'locate','chapter-realm',p,g.system?{system:g.system,anchor:g.anchor??undefined}:null),
      requirement:{id:'realm',progress:progress(state.realmIndex,realm)}};
  }
  function goalStep(id: StoryGoal): NextDecision {
    const t = { kind: 'goal', id } as const;
    const [current, required] = storyGoalProgress(state, id, cave);
    const p = progress(current, required);
    const fixedStep = MAIN_QUEST.find(s => s.id === id);
    const mark = fixedStep && state.mainQuest[fixedStep.id];
    if (mark === 'archived' || mark === 'claimed') return action(t, 'complete', 'already-settled', p);
    if (fixedStep) {
      const reward = previewFixedReward(state, fixedStep.id);
      if (reward.ok) return { ...action(t, 'claim', 'fixed-reward', p), reward };
      if (reward.reason === 'capacity') return { ...action(t, 'wait', 'reward-capacity', p), reward };
    }
    if (!p.gap) return action(t, 'complete', 'goal-reached', p);
    if (id === 'meditate' && pending.meditationCandidate) return query.target
      ? action(t, 'locate', 'mastered-no-record', p, {system:'meridian', anchor:'dantian'})
      : action(t, 'wait', 'mastered-no-record', p);
    const way = storyProgressRoute(state, id);
    if (way.anchor === 'breakthrough' || way.anchor === 'ascend-start') {
      const gate = cultivation();
      if (gate.reason === 'pending-ritual') return { ...gate, target: t, progress: p };
    }
    if(fixedStep && state.realmIndex<fixedStep.realm)return gateToward(t,p,fixedStep.realm);
    const system = fixedStep?.system ?? STORY_GOAL_DETAILS[id as keyof typeof STORY_GOAL_DETAILS].system;
    if (!open(system)) return action(t, 'locate', 'system-locked', p, way);
    if (!open(way.system)) return action(t, 'wait', 'system-locked', p, { system: way.system });
    if (id === 'imprint_ten' || id === 'abyss_imprint') {
      if (state.bestTowerWave < required)
        return { ...action(t, 'continue', 'needs-tower-record', p, way), requirement: { id: 'tower', progress: progress(state.bestTowerWave, required) } };
      return action(t, 'locate', 'needs-imprint', p, way);
    }
    if (system === 'sect' && !state.sect.name && !sectFoundingUnlocked(state)) return beforeFounding(t, p);
    if (id === 'first_meridian' && !state.unlockedMeridians.includes('qi_1')) {
      const node = MERIDIAN_NODES.find(n => n.id === 'qi_1')!;
      if (state.qi < node.qiCost) return { ...action(t, 'continue', 'resource-gap', p, way, node.id),
        requirement: { id: 'qi', progress: progress(state.qi, node.qiCost) } };
    }
    return action(t, 'locate', 'goal-progress', p, way);
  }
  function chapter(id: StoryChapterId): NextDecision {
    const c = chapters.find(c => c.id === id)!;
    const t = { kind: 'chapter', id } as const;
    const p = progress(c.steps.filter(s => s.completed).length, c.steps.length);
    if (c.won) return action(t, 'complete', 'chapter-won', p);
    if (c.challengeReady) return action(t, 'ready', 'chapter-boss', p);
    if (c.ready && !c.choice) {
      const choices = (['resolve', 'mercy'] as const).map(k => ({ id: k, preview: previewChapterReward(state, id, k) }));
      const any = choices.some(x => x.preview.ok);
      return { ...action(t, any ? 'claim' : 'wait', any ? 'chapter-choice' :
        choices.some(x => x.preview.reason === 'capacity') ? 'reward-capacity' : 'reward-system', p), choices };
    }
    if(state.realmIndex<c.realm)return gateToward(t,p,c.realm);
    const missing = c.steps.filter(s => !s.completed);
    const step = missing.find(s => !(s.id === 'meditate' && pending.meditationCandidate)) ?? missing[0];
    if (!step) return action(t, 'wait', 'goal-progress', p);
    const d = goalStep(step.id);
    return { ...d, target: t, progress: p, step: step.id, stepProgress: progress(step.current, step.target) };
  }
  function beforeFounding(target: NextTarget, p: Progress): NextDecision {
    const d = direct({ kind: 'dao', id: 'sect_court' });
    return { ...d, target, status: d.status === 'ready' ? 'locate' : d.status, reason: 'needs-sect-proof',
      progress: p, entityId: 'sect_court', needsConfirmation: false,
      requirement: d.requirement ?? { id: 'sect_court', progress: progress(state.daoTiers.sect_court ?? 0, 1) } };
  }
  function direct(t: NextTarget): NextDecision {
    switch (t.kind) {
      case 'cultivation': return cultivation();
      case 'trial': {
        const trial = activePracticeTrial(state);
        const actual = practiceTrialProgress(state, trial);
        if (!trial || !actual) return action(t, 'wait', 'trial-inactive');
        const p = progress(actual.progress, actual.target);
        if (state.trials.completed.includes(trial.id)) return action(t, 'complete', 'trial-finished', p, null, trial.id);
        if (!p.gap) return action(t, 'continue', 'trial-finished', p, null, trial.id);
        return action(t, 'locate', 'trial', p, 'tower' in trial.target ? { system: 'combat', anchor: 'tower-enter' } :
          cultivationRoute(state, cave), trial.id);
      }
      case 'goal': return goalStep(t.id);
      case 'chapter': return chapter(t.id);
      case 'side': {
        const s = sides.find(s => s.id === t.id)!;
        const finished = s.claimed >= s.goals.length;
        const p = progress(s.current, s.goals[Math.min(s.claimed, s.goals.length - 1)]);
        if (finished) return action(t, 'complete', 'side-finished', p);
        if (!sideVisibleInScroll(state,s)) return action(t, 'wait', 'system-locked', p, { system: SIDE_SYSTEM[s.metric] });
        if (s.ready) return action(t, 'claim', 'side-stage', p);
        if (SIDE_SYSTEM[s.metric] === 'sect' && !state.sect.name && !sectFoundingUnlocked(state)) return beforeFounding(t, p);
        const way = sideProgressRoute(state, s.metric);
        return open(way.system) ? action(t, 'locate', 'side-progress', p, way) :
          action(t, 'wait', 'system-locked', p, { system: way.system });
      }
      case 'dao': {
        const d = daoTierStatus(state, t.id);
        const p = progress(d.tier, DAO_LADDER[t.id].maxTier);
        if (!d.detail) return action(t, 'complete', 'dao-finished', p);
        if (!d.detail.realmMet) return { ...action(t, 'locate', 'dao-realm', p, cultivationRoute(state)),
          requirement: { id: 'realm', progress: progress(state.realmIndex, DAO_MIN_REALMS[t.id][d.tier]) } };
        if (!open(d.system)) return action(t, 'wait', 'system-locked', p, { system: d.system });
        if (d.ready || d.canExam) return action(t, 'ready', d.ready ? 'dao-tier' : 'dao-exam', p, { system: d.system });
        const need = d.detail.checklist.find(x => !x.met);
        if (!need) return action(t, 'wait', 'dao-proof', p, { system: d.system });
        const way = daoProgressRoute(state, t.id, need);
        const reachable = open(way.system);
        return { ...action(t, reachable ? 'locate' : 'wait', reachable ? 'dao-proof' : 'system-locked', p,
          reachable ? way : { system: way.system }), requirement: { id: need.action, progress: progress(need.current, need.required) } };
      }
      case 'system': {
        if (t.id === 'sect' && !sectFoundingUnlocked(state) && !state.sect.name) {
          const d = direct({ kind: 'dao', id: 'sect_court' });
          return { ...d, target: t, reason: 'needs-sect-proof', entityId: 'sect_court' };
        }
        if (!open(t.id)) return action(t, 'wait', 'system-locked', null, { system: t.id });
        const anchor = t.id === 'combat' ? 'tower-enter' : t.id === 'gear' && state.equippedRelics.length ? 'gear-inspect' : undefined;
        return action(t, 'locate', 'tracked-system', null, { system: t.id, anchor });
      }
    }
  }
  function recordedReturn(): NextDecision | null {
    if (!offline || offline.source !== 'summary') return null;
    const report = offline.events;
    if ((report.some(x => x.kind === 'dispatch') || receipt?.clones?.notices.length) && open('clones') &&
        (state.clones.urgentNotice || state.clones.notices.length))
      return action({ kind: 'return', id: 'dispatch' }, 'locate', 'return-dispatch', null, { system: 'clones', anchor: 'clone-notices' });
    const drop = report.find(x => x.kind === 'relic-drop' && state.ownedRelics.includes(x.id));
    if (drop?.kind === 'relic-drop' && open('gear'))
      return action({ kind: 'return', id: 'relic' }, 'locate', 'return-relic', null, { system: 'gear', anchor: 'loot-relic-' + drop.id }, drop.id);
    if (offline.furnace?.stopped && open('alchemy'))
      return action({ kind: 'return', id: 'furnace' }, 'locate', 'return-furnace', null, { system: 'alchemy' });
    return null;
  }
  function openingDecision(s: NonNullable<ReturnType<typeof onboardingProgress>['next']>) {
    const d = action({kind:'opening',id:s.skill},'locate',s.reason,null,s,s.entityId);
    return s.sheet ? {...d,sheet:s.sheet,control:s.control} : d;
  }
  function chainDecision(chain: ChainedStepDecision): NextDecision {
    const { system, anchor } = chain;
    if (anchor === 'breakthrough') return { ...cultivation(), chain };
    if (system === 'hub') return {
      ...action({ kind: 'system', id: 'gear' }, 'continue', 'decide-gear'),
      sheet: 'shell:curated', needsInspection: true, needsConfirmation: true, chain,
    };
    const way = { system, anchor };
    if (system === 'cave' || system === 'forge' || anchor === 'tower-imprint') {
      const id = anchor === 'tower-imprint' ? 'imprint_ten' : system === 'forge' ? 'inspect_sword'
        : chain.id === 'cave_first_generation' ? 'first_generation' : 'plant_herb';
      return { ...action({ kind: 'goal', id }, 'locate', anchor === 'tower-imprint' ? 'needs-imprint' : 'goal-progress', null, way), chain };
    }
    if (system === 'combat' && state.grandTowerScale === 600 && state.bestTowerWave > 0)
      return { ...action({ kind: 'system', id: 'combat' }, 'continue', 'goal-progress', null, way), chain };
    const skill = system === 'gear' ? 'gear' : system === 'combat' ? 'tower' : chain.id === 'meditate_first' ? 'meditate' : 'meridian';
    const reason = skill === 'gear' ? anchor === 'gear-enhance' ? 'enhance-gear' : 'compare-gear' :
      skill === 'tower' ? 'try-tower' : skill === 'meditate' ? 'first-breath' : anchor === 'dantian' ? 'gather-for-node' : 'open-node';
    const entity = skill === 'gear' ? state.equippedBySlot.weapon : reason === 'open-node' ? anchor.slice('meridian-'.length) : null;
    return { ...action({ kind: 'opening', id: skill }, 'locate', reason, null, way, entity ?? null), chain };
  }
  function selected(): NextDecision | null {
    if (query.target) return direct(query.target); // direct inspection is allowed even with tracking off.
    if (tracking === 'off') return null;
    if (tracking === 'gates') return cultivation();
    if (tracking === 'dao') return state.trackedDaoId ? direct({ kind: 'dao', id: state.trackedDaoId }) : null;
    if (tracking !== 'main') return direct({ kind: 'system', id: tracking });
    // Passive opening attention is not a second quest log. Explicit claims,
    // compensation and every earned reward remain in pending/direct inspection.
    const passive=query.source!=='chapter';
    // Older hosts reuse dismissed while browsing the world or ending the
    // first hands-on lesson. A mute on the mountain has no such meaning.
    const legacyPause = observed?.dismissed && !observed.spotlightMuted &&
      (query.source === 'offline' || observed.firstOpening && state.bestTowerWave < 2 ||
        observed.gear && !observed.returnedHome);
    if (passive && (legacyPause || observed?.exploring || observed?.pendingConfirmation && query.source==='home')) return null;
    if (pending.chapters.length) return chapter(pending.chapters[0].id);
    const opening=passive?onboardingProgress(state,observed):null;
    const chain = query.source === 'home'
      ? resolveEarlyChainStep(state.tracking === tracking ? state : { ...state, tracking }, observed) : null;
    // Preserve a witnessed, unfinished hands-on lesson. A home return or
    // muted spotlight always resolves the persistent chain independently.
    if (opening?.next && (opening.next.skill === 'gear' || observed?.gear || observed?.gearSurface ||
        observed && !observed.returnedHome && (state.bestTowerWave < 2 || opening.next.reason === 'try-tower')))
      return openingDecision(opening.next);
    if (chain && (observed?.spotlightMuted || observed?.dismissed || chain.anchor === 'breakthrough' ||
        chain.sheet === 'shell:curated' || observed?.returnedHome && state.bestTowerWave >= 1 && state.realmIndex < 2))
      return chainDecision(chain);
    if (observed && young && (observed.firstOpening || state.realmIndex < 2) && opening?.invitationBlock === 'opening-incomplete')
      return opening.next ? openingDecision(opening.next) : chain && chainDecision(chain);
    if (pending.fixed && activeFixed?.ok) return goalStep(pending.fixed);
    const c = cultivation();
    if (c.status === 'ready') return c;
    const r = recordedReturn();
    if (r) return r;
    if (passive && observed?.pendingConfirmation) return null;
    if (pending.fixed) {
      const side = pending.sides.find(s => s.visibleInScroll);
      return side ? direct({ kind: 'side', id: side.id }) : goalStep(pending.fixed);
    }
    if (chain && !opening?.next && !opening?.nextSystem) return chainDecision(chain);
    if (opening) {
      if (opening.next) {
        return openingDecision(opening.next);
      }
      if (opening.nextSystem) {
        const n = opening.nextSystem;
        return action({ kind: 'invitation', id: 'cave' }, 'locate', 'cave-qi', null, n, 'qi');
      }
      // New returns with an unfinished equipment loop should not be hijacked by a fifth unsolicited lesson.
      if (opening.invitationBlock === 'opening-incomplete' && young && (state.realmIndex <= 2 || observed?.firstOpening) &&
          (!fixed || pending.meditationCandidate || !['meditate', 'first_meridian', 'tower_two', 'small_cycle', 'foundation', 'inspect_sword', 'tower_ten', 'imprint_ten'].some(id => id === fixed.id)))
        return null;
    }
    // A later chapter victory is evidence that early teaching is obsolete. It is NOT
    // a receipt for the missing meditation or permission to pay previous chapters.
    const missingOldBreath = fixed?.id === 'meditate' && !state.mainQuest.meditate && state.storyBossVictories.length > 0;
    if (fixed && !missingOldBreath && !(fixed.id === 'meditate' && pending.meditationCandidate)) return goalStep(fixed.id);
    const lastWon = missingOldBreath ? chapters.reduce((last, c, i) => c.won ? i : last, -1) : -1;
    const remaining = chapters.find((c, i) => i > lastWon && !c.resolved && c.steps.some(s => !s.completed && !(s.id === 'meditate' && pending.meditationCandidate)));
    if (remaining) return chapter(remaining.id);
    return missingOldBreath ? c : null;
  }
  const decision = selected();
  const primary = decision?.target.kind === 'dao' ? { ...decision, visibleInScroll: daoVisibleInScroll(state,decision.target.id) } :
    decision?.target.kind === 'side' ? { ...decision, visibleInScroll: sideVisibleInScroll(state,sides.find(s => decision.target.kind === 'side' && s.id === decision.target.id)!) } : decision;
  const focus: 'none' | 'unverified' | 'mounted' | 'not-mounted' =
    !primary?.anchor ? 'none' : !query.mounted ? 'unverified' :
    query.mounted.system === primary.system && query.mounted.anchors.includes(primary.anchor) ? 'mounted' : 'not-mounted';
  const selectedId = query.target?.kind === 'chapter' ? query.target.id : null;
  const viewed = selectedId ? chapters.find(ch => ch.id === selectedId) : null;
  const journal = viewed ? {
    id: viewed.id,
    remaining: viewed.steps.filter(s => !s.completed).map(s => ({ id: s.id, progress: progress(s.current,s.target) })),
    completed: viewed.steps.filter(s => s.completed).map(s => ({ id: s.id, progress: progress(s.current,s.target) })),
  } : null;
  return { primary, focus, pending, history, journal, offline };
}
