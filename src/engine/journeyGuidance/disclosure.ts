import { ARENA_UNLOCK_REALM } from '../../data/arena';
import { DAO_IDS } from '../../data/daoLadder';
import { PILL_MAP } from '../../data/pills';
import { REFINING_TIERS } from '../../data/refining';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { SCHOOL_LIST } from '../../data/schools';
import { SYSTEM_LABELS } from '../../data/systems';
import { TALENT_NODES } from '../../data/talents';
import type { GameState, SystemId } from '../../types/game';
import { isKnownRecipe } from '../alchemyEngine';
import { arenaTierUnlocked } from '../arenaRules';
import { evaluateGameCave } from '../caveGrid';
import { cloneCapacity } from '../cloneEngine';
import { daoTierStatus } from '../daoLadderEngine';
import { equipRelicSlot } from '../gearSetEngine';
import { nextWeavableLaw } from '../lawEngine';
import { daoVisibleInScroll, nextAction, type NextDecision, type NextQuery } from '../nextAction';
import { onboardingProgress } from '../onboardingProgress';
import { canReincarnate, canReturnToMortalRealm } from '../prestigeEngine';
import { sectFoundingUnlocked } from '../progressionUnlocks';
import { canBeginRefining } from '../refiningEngine';
import { schoolAdmission } from '../schoolEngine';
import { sectFoundingCost } from '../sectEngine';
import { talentUnlockStatus } from '../talentEngine';
import { equipmentDisclosure } from '../equipmentDisclosure';
import { matchesTeachingVisit, teachingObservations, type NativeLesson, type TeachingVisit } from './teaching';

/** Handles for the EXISTING local handholds. Meta only: never load a scene, training
 * bundle or a companion ledger from the home screen. An entry here is not a write permission. */
const LOCAL = {
  meridian: ['meridian-trial'], combat: [], gear: ['sword-deck'], forge: [], annals: [], cave: ['valley-defense'],
  market: ['appraisal-table'], codex: [], arena: [], alchemy: [], talents: ['star-observatory'],
  school: [], clones: [], prestige: ['ferry-practice'], sect: ['sect-march'], refining: [], laws: [],
} as const satisfies Record<SystemId, readonly NativeLesson[]>;

export type TeachingSignal = 'reserve-breath' | 'attempt-bout' | 'compare-relic' | 'observe-existing-spring' |
  'inspect-stall' | 'inspect-discovery' | 'preview-opponent' | 'inspect-kiln' | 'inspect-star' |
  'inspect-assignment' | 'inspect-school' | 'preview-inheritance' | 'inspect-founding' |
  'inspect-retinue' | 'preview-refining' | 'inspect-law';
interface Opportunity { action: TeachingSignal; id?: string }

/** Neutral, optional things the player could actually inspect now, not a prescription to
 * purchase, join, reforge, switch gear or reset. Reasons of absence are still owned by the UI/action. */
function useful(s: GameState, id: SystemId): Opportunity | null {
  switch (id) {
    case 'meridian': return { action: 'reserve-breath' };
    case 'combat': return { action: 'attempt-bout' };
    case 'gear': {
      const other = s.ownedRelics.find(k => RELIC_MAP[k] && !s.equippedRelics.includes(k) &&
        equipRelicSlot(s, RELIC_MAP[k].slot, k));
      return other ? { action: 'compare-relic', id: other } : null;
    }
    case 'cave': return evaluateGameCave(s).totalQiPerSec > 0 ? { action: 'observe-existing-spring' } : null;
    case 'market': {
      const stock = s.bazaar.slots.find(x => !x.sold);
      return stock ? { action: 'inspect-stall', id: stock.productId } : null;
    }
    case 'codex': return s.discoveredCodex.length > 0 ? { action: 'inspect-discovery', id: s.discoveredCodex[0] } : null;
    case 'arena': return arenaTierUnlocked(s, 'ren') ? { action: 'preview-opponent', id: 'lu_qingsong' } : null;
    case 'alchemy': {
      const recipe = s.alchemy.batch?.recipeId ?? s.alchemy.selectedRecipeId;
      return isKnownRecipe(PILL_MAP[recipe], s.learnedRecipes) ? { action: 'inspect-kiln', id: recipe } : null;
    }
    case 'talents': {
      const node = TALENT_NODES.find(n => talentUnlockStatus(s, n) === 'available');
      return node ? { action: 'inspect-star', id: node.id } : null;
    }
    case 'clones': return cloneCapacity(s) > 0 && s.clones.slots.length > 0 ? { action: 'inspect-assignment' } : null;
    case 'school': {
      const school = s.activeSchoolId ?? SCHOOL_LIST.find(([k]) => schoolAdmission(s, k).eligible)?.[0];
      return school ? { action: 'inspect-school', id: school } : null;
    }
    case 'prestige': return canReincarnate(s) || canReturnToMortalRealm(s) ? { action: 'preview-inheritance' } : null;
    case 'sect': return s.sect.name ? { action: 'inspect-retinue' } :
      sectFoundingUnlocked(s) && s.spiritStones >= sectFoundingCost(s) ? { action: 'inspect-founding' } : null;
    case 'refining': {
      const relic = s.ownedRelics.find(k => REFINING_TIERS.some(t =>
        canBeginRefining(s, k, t, 'stones') || canBeginRefining(s, k, t, 'karma')));
      return relic ? { action: 'preview-refining', id: relic } : null;
    }
    case 'forge': return s.unlockedSystems.includes('forge') || equipmentDisclosure(s).showForgeHall ? { action: 'compare-relic' } : null;
    case 'annals': return s.unlockedSystems.includes('annals') || equipmentDisclosure(s).showAnnalsHall ? { action: 'compare-relic' } : null;
    case 'laws': {
      const law = nextWeavableLaw(s);
      return law ? { action: 'inspect-law', id: law.id } : null;
    }
    default:
      return null;
  }
}

/** Normal home/scroll route, plus notable safe alternate operations. An alternate does not open a locked scene. */
function entry(s: GameState, id: SystemId) {
  const unlocked = s.unlockedSystems.includes(id);
  const visible = unlocked && (id === 'meridian'
    ? s.qi >= 18 || s.unlockedMeridians.length > 1 || s.realmIndex > 0 || s.reincarnationCount > 0 || !!s.mainQuest.meditate
    : id === 'codex' ? s.discoveredCodex.length > 3 || s.bestTowerWave > 0 || s.reincarnationCount > 0
    : id === 'arena' ? s.realmIndex >= ARENA_UNLOCK_REALM : true);
  return { unlocked, normalEntrance: visible,
    alternate: id === 'gear' && s.unlockedSystems.includes('combat') ? 'combat:prepare' :
      id === 'meridian' ? 'hub:dantian' :
      id === 'prestige' && s.pendingDestinyChoices.length ? 'pending-destiny' : null,
    // arena duel eligibility precedes the common mountain route. Do not invent a mounted button.
    actionEligibility: id === 'arena' ? arenaTierUnlocked(s, 'ren') : null,
  } as const;
}

const SYSTEMS = (Object.keys(SYSTEM_LABELS) as SystemId[]).filter((k) => k !== 'forge' && k !== 'annals');
export const teachingSystems: readonly SystemId[] = SYSTEMS;
const playerBusy = (s: GameState) => !!(s.tribulation || s.tribulationResult || s.ascensionTrial || s.ascensionResult ||
  s.refiningTrial || s.refiningResult || s.realmCelebration || s.pendingOfflineSummary || s.pendingDestinyChoices.length);

/** For loading/scene changes, post-action and actual host observations; not an animation-frame hook.
 * The 21A evaluator is authoritative. No log, timer, save mutation or player text. */
export function assessTeaching(s: GameState & { saveEpoch?: number }, v: TeachingVisit,
  query: Omit<NextQuery, 'onboarding'> = { source: 'home' }, selected?:NextDecision | null, observed?:NextQuery['onboarding']) {
  const current = matchesTeachingVisit(v, s);
  const observations = current ? observed ?? teachingObservations(v, s) : { dismissed: true };
  const opening = onboardingProgress(s, observations);
  const decision = selected === undefined ? nextAction(s, { ...query, onboarding: observations }).primary : selected;
  const tracking = query.tracking ?? s.tracking;
  const pursuing = !!query.target || query.source !== 'home';
  const explicit = current && !pursuing ? v.help : null;
  const pause = !current ? 'wrong-visit' : v.native ? 'local-owner' :
    v.confirmation !== null || playerBusy(s) ? 'confirmation' :
    v.attempt?.outcome === null ? 'in-bout' : null;
  const quiet = pause ?? (pursuing ? 'explicit-pursuit' : explicit ? null : v.dismissed ? 'dismissed' : tracking !== 'main' ? 'player-intent' :
    v.exploring || v.location === 'world' ? 'exploring' : opening.invitationBlock === 'returning' ? 'returning' : null);

  const systems = SYSTEMS.map(system => {
    const access = entry(s, system);
    const opportunity = access.normalEntrance || system === 'gear' && access.alternate ? useful(s, system) : null;
    const asked = explicit === system && access.normalEntrance;
    const offered = !explicit && decision?.system === system &&
      (decision.target.kind === 'opening' || decision.target.kind === 'invitation');
    const recommendNow = quiet === null && (asked || offered);
    return { system, ...access, opportunity, recommendNow,
      reason: !access.normalEntrance && !offered ? 'entrance-not-visible' :
        quiet ?? (asked ? 'requested' : offered ? decision.reason : 'not-current-focus'),
      nextObservation: recommendNow && asked ? 'local-help-opened' : recommendNow ? decision?.reason :
        access.normalEntrance ? opportunity?.action ?? 'inspect-scene' : 'entrance-visible',
      // The game marks sceneIntrosSeen even for a quiet quest arrival. It cannot prove reading or learning.
      introRegistered: s.sceneIntrosSeen.includes(system), localHandles: LOCAL[system],
      finishedPractice: current ? v.finished.filter(lesson => (LOCAL[system] as readonly NativeLesson[]).includes(lesson)) : [],
    };
  });
  const focus = systems.find(row => row.recommendNow);
  const daos = DAO_IDS.map(id => {
    const { system, tier, ready, canExam, detail, familiar } = daoTierStatus(s, id);
    return { id, system, tier, visible: daoVisibleInScroll(s, id), systemOpen: s.unlockedSystems.includes(system),
      mayAdvance: ready, mayTakeExam: canExam, historyTier: s.everDaoTiers[id] ?? 0,
      nextProof: detail?.realmMet && !familiar && s.unlockedSystems.includes(system)
        ? detail.checklist.find(f => !f.met)?.action ?? null : null,
      recommended: !!detail?.realmMet && s.unlockedSystems.includes(system) && !pause && !v.dismissed && !explicit && !v.exploring && v.location !== 'world' &&
        (query.target ? query.target.kind === 'dao' && query.target.id === id : tracking === 'dao' && s.trackedDaoId === id) &&
        decision?.target.kind === 'dao' && decision.target.id === id && daoVisibleInScroll(s, id),
      // Inspecting the stele is not mastering its trial. Don't start a second tutorial to explain it.
      host: 'existing-stele' as const };
  });
  return { systems, daos, opening, quiet,
    focus: focus ? { system: focus.system, kind: explicit ? 'requested-help' as const : 'opening' as const,
      reason: focus.reason, anchor: explicit ? null : decision?.anchor ?? null } : null,
    localOwner: current ? v.native : null, pendingTask: decision };
}
