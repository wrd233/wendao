import { DAO_LADDER, DAO_MIN_REALMS } from '../../data/daoLadder';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX } from '../../data/realms';
import type { GameState, SingularityId } from '../../types/game';
import { canStartAscension } from '../ascensionEngine';
import { daoTierStatus } from '../daoLadderEngine';
import { nextAction, type NextDecision, type NextTarget } from '../nextAction';
import { canReincarnate, canReturnToMortalRealm } from '../prestigeEngine';
import { daoProgressRoute } from '../questEngine';
import { canSuppress, suppressionCost } from '../alchemyEngine';
import { computeDerivedStats } from '../modifierEngine';
import { pathGates } from '../questProgressFacts';
import { TRIBULATION_GUARD_WINDOW } from '../tribulationEngine';
import { inkMedicine, makeHordeSetup, openInkFloor, type InkResult, type InkSetup } from '../towerFusion';

/** What the current tier actually asks for, not a seven-path shopping list for crossing a realm. */
export function readDaoFrontier(state: GameState, id: SingularityId) {
  const current = daoTierStatus(state, id);
  const { detail, tier, ready, canExam } = current;
  const target = { kind: 'dao', id } as const;
  const route = nextAction(state, {source: 'chapter', target}).primary;
  return {
    id, tier, targetTier: detail ? tier + 1 : null, maxTier: DAO_LADDER[id].maxTier,
    minRealm: detail ? DAO_MIN_REALMS[id][tier] : null,
    nominalRealm: current.next?.[1] ?? null, examPressure: detail?.terms?.pressure ?? null,
    proofSource: !detail ? 'finished' : current.familiar ? 'familiar' : 'this-life',
    // Host battle focus is not a GameState field. Do not issue the action from a modal arena.
    requirementsReady: ready, canAdvance: ready && !state.tribulation && !state.ascensionTrial && !state.refiningTrial,
    canExam: canExam && !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult &&
      !state.ascensionTrial && !state.ascensionResult, route,
    proofs: detail?.checklist.map(p => ({
      action: p.action, label: p.label, current: p.current, required: p.required, met: p.met,
      // A checked or legally waived requirement is never a place to spend again.
      route: !detail.realmMet || !state.unlockedSystems.includes(current.system) || p.met || current.familiar
        ? null : daoProgressRoute(state, id, p, state.lastSavedAt),
    })) ?? [],
  };
}

/** The three breakthrough seals are independent of the seven Dao ladders. No invented fourth seal. */
export function readLifeBoundary(state: GameState) {
  const {paths,gates} = pathGates(state, canStartAscension);
  const summarise = (g: (typeof gates)[number]) => ({id:g.id,have:g.current,need:g.required,met:g.current>=g.required});
  const soul = nextAction(state, {source: 'chapter',target:{kind:'cultivation'}}).primary;
  return {
    life: state.reincarnationCount + 1, epoch: state.ascensionCount, realm: state.realmIndex, subStage: state.realmSubStage,
    region: state.realmIndex === IMMORTAL_REALM_INDEX ? 'upper' : state.realmIndex === MAHAYANA_REALM_INDEX ? 'mahayana' : 'mortal',
    gates: soul, requirements:gates.map(summarise), common:paths?.common.map(summarise) ?? [],
    legacy:paths?.legacy.map(summarise) ?? [],
    // Ascension readiness only allows the mirror; surviving the mirror is not possession of the next world.
    ascend: state.ascensionTrial ? 'trial' : state.ascensionResult ? 'result' :
      !canStartAscension(state) ? 'unavailable' : state.ascensionMirrorCleared ? 'start-rite' : 'mirror',
    mayReincarnate: canReincarnate(state), mayReturnToMortals: canReturnToMortalRealm(state),
    sealScope: paths ? 'greater-mortal-boundary' : null,
    permittedSeals: paths?.seals.map(x=>({id:x.id,system:x.system,progress:x.progress})) ?? [],
    legacySatisfied: paths?.polymath ?? null, provenSeal: paths?.proof ?? null,
  };
}

/** Host supplies only AFTER a synchronous, accepted settleInk; never inferred from an inventory or an image. */
export interface DefeatWitness {
  life: number; epoch: number; saveSession: number; settledBout: number; floor: number;
  facts: Pick<InkResult,'reason'|'ticks'|'manual'|'casts'|'counters'|'interrupts'|'enemyHp'|'hp'>;
  /** Post-settlement stats may differ from pre-fight stats. Historical V24 witnesses omit this. */
  retryLoadout25?: { fingerprint:string; revision:number };
  setupFingerprint: string; played: Pick<InkSetup,'form'|'stance'|'auto'>;
}
export function witnessTowerDefeat(state: GameState, saveSession: number, setup: InkSetup, result: InkResult, accepted: boolean): DefeatWitness | null {
  if (!accepted || result.won || result.reason === 'won' || (!Number.isSafeInteger(saveSession) || saveSession < 0) || !setup.fingerprint ||
      !state.towerInk.seen.includes(setup.floor) || !state.towerInk.bouts) return null;
  const {reason,ticks,manual,casts,counters,interrupts,enemyHp,hp} = result;
  return {life:state.reincarnationCount+1,epoch:state.ascensionCount,saveSession,settledBout:state.towerInk.bouts,
    floor:setup.floor,setupFingerprint:setup.fingerprint,
    retryLoadout25:{fingerprint:makeHordeSetup(state,setup,setup.floor).fingerprint,revision:state.relicLifetime?.rev??0},played:{form:setup.form,stance:setup.stance,auto:setup.auto},facts:{reason,ticks,manual,casts,counters,interrupts,enemyHp,hp}};
}

export type RecoveryQuery = {host?: {canStartBattle: boolean}; target?: NextTarget; battle?: DefeatWitness | null; session?: number; subject?: 'target'|'tower-defeat'};
export type BlockKind = 'unknown'|'prerequisite'|'resource'|'operation'|'mechanism'|'wait'|'ready'|'complete';
function blockKind(p: NextDecision | null): BlockKind {
  if (!p) return 'unknown';
  if (p.status === 'complete') return 'complete';
  if (p.status === 'ready' || p.status === 'claim') return 'ready';
  if (p.reason === 'resource-gap' || p.reason === 'reward-capacity' || p.reason === 'cultivation-gap' &&
      ['qi','spirit','stones','faith'].includes(p.requirement?.id ?? '')) return 'resource';
  if (p.reason === 'pending-ritual') return 'mechanism';
  if (p.reason === 'dao-proof' || p.reason === 'needs-imprint' || p.reason === 'goal-progress') return 'operation';
  if (p.reason === 'system-locked' || p.reason === 'reward-system' || p.reason === 'chapter-realm' || p.reason === 'dao-realm' ||
      p.reason === 'needs-tower-record' || p.reason === 'needs-sect-proof' || p.reason === 'cultivation-gap') return 'prerequisite';
  if (p.status === 'wait') return 'unknown'; // Refused or unrecorded is not evidence of a timer.
  return 'operation';
}

/** Advisory only. Does not navigate, equip, auto-consume a pill or update any tracking field.
 * Dropping the witness on save switch is mandatory: V21 does not contain a unique player identity. */
export function diagnoseJourneyBlock(state: GameState, query: RecoveryQuery = {}) {
  const intent = query.target ?? null;
  const planned = nextAction(state,{source:'home',target:query.target}).primary;
  const witness = query.battle;
  const valid = !!witness && !!witness.setupFingerprint && witness.saveSession === query.session && witness.life === state.reincarnationCount + 1 &&
    witness.epoch === state.ascensionCount && witness.settledBout === state.towerInk.bouts &&
    state.towerInk.seen.includes(witness.floor) && openInkFloor(state, witness.floor);
  const fight = query.subject === 'tower-defeat' || !!witness;
  // A countdown is evidence of waiting only for an already active rite, before its actionable guard window.
  const trial = state.tribulation ?? state.ascensionTrial;
  const guardWait = trial && planned?.reason === 'pending-ritual' && trial.strikeTimeLeft > TRIBULATION_GUARD_WINDOW && !trial.guard
    ? trial.strikeTimeLeft - TRIBULATION_GUARD_WINDOW : null;
  const furnace = state.alchemy.batch;
  const atFurnace = !fight && planned?.system === 'alchemy' && planned.anchor === 'furnace' && !!furnace;
  // Do not call a furnace "waiting" if the immediate blocker is the suppression cost or a legal active window.
  const insufficientSpirit = atFurnace && !furnace.autoWarm && state.spirit < suppressionCost(furnace);
  const stirring = atFurnace && !furnace.autoWarm && canSuppress(furnace, state.spirit, computeDerivedStats(state).suppressionHeatRelief);
  const waitType = guardWait !== null ? 'lightning-window' : atFurnace && !insufficientSpirit && !stirring ? 'current-batch' : null;
  const kind: BlockKind = fight ? 'unknown' : insufficientSpirit ? 'resource' : stirring ? 'operation' : waitType ? 'wait' : blockKind(planned);
  const conflict = !!(state.tribulation || state.ascensionTrial || state.refiningTrial);
  const retry = fight && valid && !conflict && query.host?.canStartBattle !== false && witness ? {
    system: 'combat' as const, floor: witness.floor, anchor: 'tower-enter', expected: 'retry-same-floor' as const,
    confirmationRequired: true, requiresHostAvailabilityCheck:true as const, previousPlan:witness.played, doseOnLaunch: inkMedicine(state,witness.floor).spent,
  } : null;
  return {
    kind, intent, tracking: state.tracking, trackedDao: state.trackedDaoId,
    primary: fight ? null : planned, observed: fight && valid && witness ? witness.facts : null,
    nextStepKind:retry ? 'operation' as const : null,
    certainCause: null, // "slain" and "timeout" are outcomes, never proof of bad gear or a missed dodge.
    retry, waitSeconds: !fight ? guardWait : null, waitType,
    // Only the remaining batch time is known generically. No promise that a gold window opens at the end.
    batchRemainingSeconds: atFurnace ? Math.max(0,furnace.durationSec-furnace.elapsedSec) : null,
    expected: fight ? valid ? 'retry-with-existing-loadout' : 'need-settled-battle-record'
      : kind === 'resource' ? 'cover-observed-shortfall' : kind === 'wait' ? 'reevaluate-at-next-observation'
      : planned?.reason ?? null,
    resume: {target:intent, tracking:state.tracking, trackedDao:state.trackedDaoId, saveSession:query.session ?? null,
      life:state.reincarnationCount+1,epoch:state.ascensionCount,
      when: fight ? 'after-retry-or-dismiss' : 'after-state-change'},
  };
}

/** UI retains this ticket in memory only. A return is an opportunity to offer, not consent to navigate. */
export function resumeJourneyIntent(s: GameState, token: ReturnType<typeof diagnoseJourneyBlock>['resume'],
  observation: {session:number; userChangedGoal:boolean; reason:'settled-retry'|'dismissed'|'state-change'}) {
  if (token.saveSession === null || observation.session !== token.saveSession || observation.userChangedGoal ||
    token.epoch !== s.ascensionCount || token.life !== s.reincarnationCount+1 || s.tracking === 'off' ||
    token.tracking !== s.tracking || token.trackedDao !== s.trackedDaoId || s.pendingDestinyChoices.length ||
    s.realmCelebration || s.tribulationResult || s.refiningResult || s.ascensionResult ||
    s.tribulation || s.refiningTrial || s.ascensionTrial) return null;
  if (token.when === 'after-retry-or-dismiss' && observation.reason === 'state-change') return null;
  const next = nextAction(s,{source:'home',target:token.target ?? undefined}).primary;
  return next?.status === 'complete' ? null : next;
}
