import { CURIO_MAP } from '../data/curios';
import { MAIN_QUEST, STORY_CHAPTER_MAP, type HeartChoice, type MainQuestId, type MainQuestStep, type StoryChapterId } from '../data/mainQuest';
import type { GameState } from '../types/game';
import { payableStep, questSupplies, currentStep, dewRoom, fixedBlock, fixedRewardPatch, type RewardGateLabels, storyRewardDecision } from './questEngine';
import { meditationMastered } from './questProgressFacts';

// Checked against the kernel's individual enum members by type, not by array length.
const gateReason = [null, 'incomplete', 'capacity', 'unknown-target', 'invalid-choice', 'already-claimed', 'system-locked'] as const satisfies RewardGateLabels;
export type RewardRuleBlock = Exclude<(typeof gateReason)[number], null> | 'archived' | 'out-of-order' | 'manual-recorded';
export type RewardBlock = RewardRuleBlock | 'session-changed' | 'save-failed';
export type RewardRequest =
  | { kind: 'fixed'; id: MainQuestId }
  | { kind: 'chapter'; id: StoryChapterId; choice: HeartChoice }
  | { kind: 'mastered-meditation' };

export interface RewardEntry {
  resource: 'stones' | 'dew' | 'grass' | 'spirit' | 'essence' | 'core' | 'curio' | 'codex';
  /** The precise entity for collection items, codex entries and herbs. */
  id?: string;
  nominal: number;
  /** Remaining physical room before settlement; null = not capped. */
  capacity: number | null;
  shortfall: number;
  /** Increment if the whole transaction commits. Always zero on refusal. */
  receivable: number;
}
export type RewardPreview = { entries: RewardEntry[] } & (
  | { ok: true; reason: null }
  | { ok: false; reason: RewardBlock }
);

function balance(s: Partial<GameState>, resource: RewardEntry['resource'], id?: string): number | undefined {
  switch (resource) {
    case 'stones': return s.spiritStones;
    case 'spirit': return s.spirit;
    case 'essence': return s.relicEssence;
    case 'dew': return s.timeDew;
    case 'grass': return s.herbs && (s.herbs.green_spirit_grass ?? 0);
    case 'core': return s.ownedStarCores && Number(s.ownedStarCores.some(item => item === id));
    case 'curio': return s.ownedCurios && Number(s.ownedCurios.some(item => item === id));
    case 'codex': return s.discoveredCodex && Number(s.discoveredCodex.some(item => item === id));
  }
}

function fixedRewardDecision(s: GameState, id: MainQuestId, recognizeMastery: boolean): Partial<GameState> | RewardRuleBlock {
  const mark = s.mainQuest[id];
  if (mark === 'claimed') return 'already-claimed';
  if (mark === 'archived') return 'archived';
  const step = currentStep(s);
  if (step?.id !== id) return MAIN_QUEST.some(q => q.id === id) ? 'out-of-order' : 'unknown-target';
  if (recognizeMastery) {
    if (id !== 'meditate' || !meditationMastered(s)) return 'incomplete';
    if (mark === 'complete') return 'manual-recorded';
  } else {
    const reason = fixedBlock(s, step);
    if (reason) return gateReason[reason];
  }
  return fixedRewardPatch(s, step, recognizeMastery);
}

/** @internal Pure draft for the store. Only its pre-existing writer may commit it. */
export function prepareReward(s: GameState, request: RewardRequest): {
  preview: RewardPreview; patch: Partial<GameState> | null; receiptStep?: MainQuestStep;
} {
  const decision = request.kind === 'chapter' ? storyRewardDecision(s, request.id, request.choice)
    : fixedRewardDecision(s, request.kind === 'fixed' ? request.id : 'meditate', request.kind === 'mastered-meditation');
  const result = typeof decision === 'number' ? gateReason[decision] : decision;
  const patch: Partial<GameState> | null = typeof result === 'string' ? null : result;
  const entries: RewardEntry[] = [];
  function add(resource: RewardEntry['resource'], nominal: number, id?: string) {
    const capacity = resource === 'dew' ? dewRoom(s) : null;
    const before = balance(s, resource, id) ?? 0;
    const after = patch ? balance(patch, resource, id) ?? before : before;
    entries.push({ resource, ...(id && { id }), nominal, capacity,
      shortfall: capacity === null ? 0 : Math.max(0, nominal - capacity), receivable: after - before });
  }

  let receiptStep: MainQuestStep | undefined;
  if (request.kind !== 'chapter') {
    const id = request.kind === 'fixed' ? request.id : 'meditate';
    const source = MAIN_QUEST.find(q => q.id === id);
    const step = source && payableStep(s, source);
    if (step) add(step.reward.kind, step.reward.amount, step.reward.kind === 'grass' ? 'green_spirit_grass' : undefined);
    // A mastery receipt must never log that a manual input occurred.
    if (request.kind === 'fixed') receiptStep = step;
  } else {
    const chapter = Object.hasOwn(STORY_CHAPTER_MAP, request.id) ? STORY_CHAPTER_MAP[request.id] : undefined;
    const reward = chapter && Object.hasOwn(chapter.choices, request.choice) ? chapter.choices[request.choice] : undefined;
    if (reward?.type === 'supplies') {
      const supplies = questSupplies(s, reward);
      if (supplies.stones) add('stones', supplies.stones);
      if (supplies.essence) add('essence', supplies.essence);
      if (supplies.grass) add('grass', supplies.grass, 'green_spirit_grass');
      if (supplies.dew) add('dew', supplies.dew);
    } else if (reward) {
      add(reward.type, 1, reward.reward);
      if (reward.type === 'curio') add('codex', 1, CURIO_MAP[reward.reward].codexId);
    }
  }
  const preview: RewardPreview = typeof result === 'string' ? { ok: false, reason: result, entries } : { ok: true, reason: null, entries };
  return { preview, patch, receiptStep };
}

/** Transient failures (e.g. writer ownership changed after a successful quote) pay nothing. */
export function rejectReward(preview: RewardPreview, reason: 'session-changed' | 'save-failed'): RewardPreview {
  return { ok: false, reason, entries: preview.entries.map(entry => ({ ...entry, receivable: 0 })) };
}

export const previewReward = (s: GameState, request: RewardRequest) => prepareReward(s, request).preview;
export const previewFixedReward = (s: GameState, id: MainQuestId) => previewReward(s, { kind: 'fixed', id });
export const previewChapterReward = (s: GameState, id: StoryChapterId, choice: HeartChoice) =>
  previewReward(s, { kind: 'chapter', id, choice });
export const previewMasteredMeditation = (s: GameState) => previewReward(s, { kind: 'mastered-meditation' });

/** @internal Re-read by the Store after loading this module; synchronous through its sole writer. */
export function settleRewardNow(s: GameState & { saveEpoch: number }, request: RewardRequest, epoch: number,
  commit: (patch: Partial<GameState>, step?: MainQuestStep) => boolean): RewardPreview {
  const { preview, patch, receiptStep } = prepareReward(s, request);
  if (s.saveEpoch !== epoch) return rejectReward(preview, 'session-changed');
  return !patch || commit(patch, receiptStep) ? preview : rejectReward(preview, 'save-failed');
}
