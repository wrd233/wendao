import { DISCLOSURE_NODE_MAP, DISCLOSURE_REGISTRY, type DisclosureNodeId } from '../data/fiveDomainsContract';
import {
  STRONG_TUTORIALS, breathTaken, forgeTarget, hasSpringLink, hasWeaponOffer, mainWeapon, pair, pickedWeapon, scriptFor,
  type TutorialId,
} from '../data/strongTutorials';
import { PILL_MAP } from '../data/pills';
import { LAWS } from '../data/laws';
import { REFINING_TIERS } from '../data/refining';
import type { GameState } from '../types/game';
import { getStoryJournal, isTutorialBeat } from './storyJournalEngine';
import { evaluateDisclosureNode } from './disclosureEngine';
import { evaluateRealmSuppression } from './realmSuppression';
import { cultivationGoal } from './attentionEngine';
import { hasInvitationSeat } from './progressionEconomy/invitationClock';
import { type InvitationId, INVITATION_FLOORS } from '../data/progressionEconomy/invitations';
import { cloneCapacity, assignClone } from './cloneEngine';
import { body23, readLifetime } from './natalCraft/lifetime/core';
import { resonancePatch } from './resonanceEngine';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import { canStartAscension } from './ascensionEngine';
import { openInkFloor } from './towerFusion';
import { canClaimFirstStarCallGift, claimFirstStarCallGiftPatch } from './starGuardians/engine';
import { applyGrowth } from './natalCraft/growth';
import { enhanceCapFor, enhanceCumulativeCost, trainingPrice24 } from './natalCraft/growth/training';
import { caveBuildCost } from './caveGrid';
import { getWorldBossAvailability, readWorldBossState } from './worldBossMetaEngine';
import { preserveFormationCost } from './pocketCosmosEngine';
import { sectFoundingCost } from './sectEngine';
import { refiningCosts } from './refiningEngine';

export const TARGET_TIMEOUT = 2500;
export function tutorialSeen(s: GameState, key: string) {
  return !!s.storyJournal?.seenBeats?.includes(key);
}
export const finished = (s: GameState, id: string) =>
  tutorialSeen(s, 'tut_done:' + id) || tutorialSeen(s, 'tut_skip:' + id);
export const veteran = (s: GameState) => s.reincarnationCount > 0 || s.ascensionCount > 0;

function append(s: GameState, keys: string[]): Partial<GameState> | null {
  const journal = getStoryJournal(s);
  const extra = keys.filter(key => isTutorialBeat(key) && !journal.seenBeats?.includes(key));
  return extra.length ? { storyJournal: { ...journal, seenBeats: [...(journal.seenBeats ?? []), ...new Set(extra)] } } : null;
}

// Only the first observation of a save establishes the baseline. Never infer a live
// unlock from a load, and never infer mastery of a new skill from a scene visit.
export function initializeTutorials(s: GameState) {
  if (s.grandTowerScale !== 600 || tutorialSeen(s, 'tut_ready')) return null;
  const keys = ['tut_ready'];
  const old = veteran(s) || s.realmIndex > 0 ||
    s.bestTowerWave > 0 || s.towerInk.bouts > 0 || s.towerPeakWave > 0;
  if (old) {
    for (const node of DISCLOSURE_REGISTRY) {
      if (node.teachingTier === 'T0') continue;
      if (evaluateDisclosureNode(s, node.id).unlocked || (veteran(s) && node.unlockStage <= 200))
        keys.push('tut_done:' + node.id);
    }
    if (s.realmIndex >= 2 || s.bestTowerWave >= 50 || veteran(s))
      keys.push('tut_done:pressure', 'tut_done:defeat', 'tut_done:overflow');
  }
  return append(s, keys);
}

export function markTutorialBeat(s: GameState, key: string) {
  if (!isTutorialBeat(key) || key === 'tut_ready' || key.startsWith('tut_grant:')) return null;
  const id = key.split(':')[1];
  if (key.startsWith('tut_pick:')) {
    if (pickedWeapon(s) || !s.ownedRelics.includes(id) || !tutorialSeen(s, 'tut_grant:gear_form_compare')) return null;
  } else if (finished(s, id)) return null;
  return append(s, [key]);
}

/** Active paid lessons survive refresh. Only new, genuinely reachable lessons compete for a slot. */
export function nextTutorial(s: GameState): TutorialId | null {
  if (s.grandTowerScale !== 600 || !tutorialSeen(s, 'tut_ready')) return null;
  // A new life can still discover a *new* late system. Never tutorialise
  // the road back to the first gate or bring back an old unpaid lesson.
  const eligible = (id: TutorialId) => !finished(s, id) && (!veteran(s) || DISCLOSURE_NODE_MAP[id].unlockStage > 200);
  const paid = STRONG_TUTORIALS.find(({ id }) => tutorialSeen(s, 'tut_grant:' + id) && eligible(id));
  if (paid && evaluateDisclosureNode(s, paid.id).unlocked) return paid.id;
  for (const { id } of STRONG_TUTORIALS) {
    if (!eligible(id)) continue;
    const disclosure = evaluateDisclosureNode(s, id);
    if (!disclosure.unlocked || disclosure.reason === 'legacy') continue;
    const script = scriptFor(id);
    if (script.ready && !script.ready(s) && !script.mastered(s)) continue;
    return id;
  }
  return null;
}

// Training earns sword practice. A newly earned rank can raise the cap
// mid-purchase, so quote again on the projected state until the cap stabilises.
export function forgePlan(s: GameState) {
  const actions: NonNullable<ReturnType<typeof forgeTarget>>[] = [];
  let cost = 0, current = s;
  for (;;) {
    const target = forgeTarget(current);
    if (!target || (mainWeapon(current)?.enhance ?? 0) >= target.to) return { cost, actions };
    const ceiling = enhanceCumulativeCost(target.to);
    const quote = applyGrowth({ ...current, spiritStones: Math.max(current.spiritStones, ceiling) }, target);
    if (!quote.ok) return null;
    const next = { ...current, ...quote.patch };
    if ((mainWeapon(next)?.enhance ?? 0) < target.to) return null;
    actions.push(target);
    cost += quote.receipt.cost.stones;
    current = next;
  }
}

export function starterGrant(s: GameState, id: TutorialId, now: number): Partial<GameState> | null {
  if (nextTutorial(s) !== id || tutorialSeen(s, 'tut_grant:' + id) || finished(s, id)) return null;
  const script = scriptFor(id);
  if (script.mastered(s)) return markTutorialBeat(s, 'tut_done:' + id);
  const patch = append(s, ['tut_grant:' + id]);
  if (!patch) return null;
  const stones = (price: number) => { patch.spiritStones = Math.max(s.spiritStones, price); };
  const spirit = (price: number) => { patch.spirit = Math.max(s.spirit, price); };
  const pill = PILL_MAP[s.alchemy.batch?.recipeId ?? s.alchemy.selectedRecipeId] ?? PILL_MAP.qi_gathering_pill;
  switch (script.starter) {
    case 'breath': patch.spiritStones = s.spiritStones + trainingPrice24('enhance', 1).stones; break;
    case 'enhance': patch.spiritStones = s.spiritStones + trainingPrice24('enhance', 1).stones; break;
    case 'ten': {
      const gift = claimFirstStarCallGiftPatch(s);
      if (gift) Object.assign(patch, gift);
      else if (s.immortalSeekTokens < 10) {
        // Never pay a second first-gift. A player who already spent it knows the altar.
        return markTutorialBeat(s, 'tut_done:' + id);
      }
      break;
    }
    case 'offer': // The unique 1-15 choice is already issued by settleGrandTowerClearPatch.
    case 'free': break;
    case 'spring': {
      const empty = !s.caveGrid.flat().some(c => c.buildingId);
      stones(caveBuildCost(s, 'spirit_spring') + (empty ? caveBuildCost(s, 'herb_plot') : 0));
      break;
    }
    case 'forge': {
      const price = trainingPrice24('star', 2);
      const plan = forgePlan(s);
      if (!plan) return markTutorialBeat(s, 'tut_skip:' + id);
      stones(plan.cost + price.stones);
      patch.relicEssence = Math.max(s.relicEssence, price.essence);
      break;
    }
    case 'raid': {
      const worldBoss = readWorldBossState(s, now);
      patch.worldBoss = { ...worldBoss, tickets: Math.max(1, worldBoss.tickets) };
      break;
    }
    case 'pill':
      patch.herbs = { ...s.herbs };
      for (const [herb, count] of Object.entries(pill.ingredients))
        patch.herbs[herb] = Math.max(s.herbs[herb] ?? 0, count);
      spirit(pill.spiritCostToSuppress);
      break;
    case 'clone': spirit(pill.spiritCostToSuppress); break;
    case 'sect': stones(sectFoundingCost(s)); break;
    case 'thunder': {
      const price = refiningCosts(s, REFINING_TIERS[0]);
      stones(price.stones);
      spirit(price.minSpirit);
      break;
    }
    case 'seal': stones(preserveFormationCost(s)); break;
    case 'law': patch.daoEssence = Math.max(s.daoEssence, ...LAWS.map(l => l.cost)); break;
  }
  return patch;
}

export type Surface = {
  view: string;
  sheet?: string | null;
  section?: string;
  gearTab?: string;
  selected?: boolean;
  claimed?: string;
  raid?: boolean;
  artifact?: boolean;
  cavePreview?: boolean;
};

export function lessonComplete(s: GameState, id: TutorialId, ui: Surface) {
  switch (id) {
    case 'core_tower_cultivation': return breathTaken(s) && scriptFor(id).mastered(s);
    case 'world_boss_1': return !!ui.raid || scriptFor(id).mastered(s);
    case 'rebirth_gate_first': return !!ui.artifact && ui.sheet === 'shell:artifacts';
    case 'mahayana_ascension': return ui.sheet === 'prestige:ascension:inherit' || !!s.ascensionTrial;
    case 'gear_form_compare': return pair.some(k => k === (ui.claimed ?? pickedWeapon(s)) && k === s.equippedBySlot.weapon);
    case 'cave_formation': return scriptFor(id).mastered(s) ||
      (hasSpringLink(s) && s.caveGrid.flat().some(c => c.buildingId === 'herb_plot' && c.level === 1));
    default: return scriptFor(id).mastered(s);
  }
}

/** 0..2 refer to the next real activation. Screen transitions are observations,
 * never receipts for payments, placement, loot, a raid or an equipped original. */
export function tutorialStep(s: GameState, id: TutorialId, ui: Surface): 0 | 1 | 2 {
  const { view, sheet, selected } = ui;
  switch (id) {
    case 'core_tower_cultivation': return breathTaken(s) ? 2 : view === 'meridian' ? 1 : 0;
    case 'gear_enhance_main': return view !== 'gear' || ui.section !== 'gear' ? 0 : selected ? 2 : 1;
    case 'star_call_altar': return ui.section !== 'stars' || !['gear', 'talents'].includes(view) ? 0 : selected ? 2 : 1;
    case 'gear_form_compare': return ui.claimed || pickedWeapon(s) ? 2 : sheet === 'shell:curated' ? 1 : 0;
    case 'cave_formation': return view !== 'cave' ? 0 :
      ui.cavePreview || s.caveGrid.flat().filter(c => c.buildingId).length === 1 ? 2 : 1;
    case 'gear_forge_star': return view !== 'gear' ? 0 : ui.gearTab === 'enhance' && selected ? 2 : 1;
    case 'world_boss_1': return sheet === 'shell:world-boss' ? 2 : view === 'world' ? 1 : 0;
    case 'alchemy_furnace': return view !== 'alchemy' ? 0 : s.alchemy.batch && !s.alchemy.batch.autoWarm ? 2 : 1;
    case 'rebirth_gate_first': return view !== 'prestige' ? 0 : sheet === 'shell:artifacts' ? 2 : 1;
    case 'nascent_clones': return view !== 'clones' ? 0 : sheet === 'clones:job:0' ? 2 : 1;
    case 'sect_founding': return view !== 'sect' ? 0 : selected ? 2 : 1;
    case 'gear_thunder_inscribe': return view !== 'gear' ? 0 : sheet === 'refining:payment' ? 2 : 1;
    case 'pocket_cosmos_seal': return view !== 'cave' ? 0 : sheet === 'cave:pocket-confirm' ? 2 : 1;
    case 'concord_laws': return view !== 'laws' ? 0 : sheet?.startsWith('laws:seal:') ? 2 : 1;
    case 'mahayana_ascension': return view !== 'prestige' ? 0 : sheet === 'prestige:ascension:start' ? 2 : 1;
  }
}

export function frictionCoach(s: GameState, stage: number, defeat = false) {
  if (s.grandTowerScale !== 600 || veteran(s) || stage <= 0) return null;
  const pressure = evaluateRealmSuppression(s, stage).majorGap >= 1;
  const reason = pressure && !finished(s, 'pressure') ? 'pressure' : defeat && !finished(s, 'defeat') ? 'defeat' : null;
  if (!reason) return null;
  const goal = cultivationGoal(s);
  const o = mainWeapon(s);
  const canEnhance = !!o && evaluateDisclosureNode(s, 'gear_enhance_main').unlocked &&
    (o.enhance ?? 0) < enhanceCapFor(o, s) && !s.pendingRelicRoll &&
    s.spiritStones >= trainingPrice24('enhance', (o.enhance ?? 0) + 1).stones;
  const action = goal.ready ? 'breakthrough' : canEnhance ? 'enhance' : 'meditate';
  const domain = action === 'enhance' ? 'armory' : 'cultivation';
  return {
    reason, action, domain, stage, realm: s.realmIndex, segment: s.domainSegment, sub: s.realmSubStage, minor: s.minorSubStage,
    level: o?.enhance ?? 0, weapon: o?.id, best: s.bestTowerWave,
    tip: action === 'breakthrough' ? pressure && !goal.minor ? '有道压，先去破境' : '先破境，再战这关' :
      canEnhance ? '灵石够，去器阵强化' : '去修行，吐纳蓄力',
  } as const;
}

export type FrictionCoach = NonNullable<ReturnType<typeof frictionCoach>>;
export function frictionResolved(s: GameState, coach: FrictionCoach) {
  const o = mainWeapon(s);
  return veteran(s) || s.realmIndex !== coach.realm || s.realmSubStage !== coach.sub ||
    s.minorSubStage !== coach.minor || s.domainSegment !== coach.segment || s.bestTowerWave > coach.best ||
    o?.id !== coach.weapon || (o?.enhance ?? 0) > coach.level;
}

export function lightEligible(s: GameState, id: DisclosureNodeId) {
  const tier = DISCLOSURE_NODE_MAP[id].teachingTier;
  return (tier === 'T2' || tier === 'T3') && (!veteran(s) || DISCLOSURE_NODE_MAP[id].unlockStage > 200) && !finished(s, id) &&
    evaluateDisclosureNode(s, id).unlocked;
}

// Public invitations have no tutorial grant, permission or mastery effects.
function canCompareWeapons(s: GameState) {
  if (s.invitations?.compared || s.towerInk.gearPractice || tutorialSeen(s,'tut_done:gear_form_compare') ||
      pickedWeapon(s) === s.equippedBySlot.weapon && !!pickedWeapon(s)) return false
  if (hasWeaponOffer(s)) return true
  const book = readLifetime(s)
  const main = mainWeapon(s)
  return !!main && s.ownedRelics.includes(main.species) && book.items.some(o =>
    o.id !== main.id && body23(o) && o.form === o.species && RELIC_MAP[o.species]?.slot === 'weapon' &&
    s.ownedRelics.includes(o.species) && !!resonancePatch(s,o.id))
}

export function invitationTarget(s: GameState, id: InvitationId, now: number) {
  if (s.grandTowerScale !== 600 || !Object.hasOwn(INVITATION_FLOORS,id) ||
      s.bestTowerWave < INVITATION_FLOORS[id] || !evaluateDisclosureNode(s,id).unlocked) return null
  switch (id) {
    case 'core_tower_cultivation':
      return !veteran(s) && !s.realmIndex && !s.bestTowerWave && !s.towerPeakWave && !s.towerInk.bouts &&
        !finished(s,id) && !breathTaken(s) && openInkFloor(s,1) ? {id} : null
    case 'star_call_altar':
      return canClaimFirstStarCallGift(s) ? {id} : null
    case 'gear_form_compare':
      return canCompareWeapons(s) ? {id, offer:hasWeaponOffer(s)} : null
    case 'world_boss_1': {
      const boss = 'red_furnace_lord'
      const rec = s.worldBoss?.records[boss]
      return !rec?.totalRaids && !rec?.everSlain && getWorldBossAvailability(s,boss,now).canRaid ? {id,boss} : null
    }
    case 'nascent_clones': {
      if (s.realmIndex < 5 || s.invitations?.dispatched || s.clones.trips ||
          s.clones.slots.some(o => o.job !== 'idle' || o.cycles > 0)) return null
      const slot = s.clones.slots.slice(0,cloneCapacity(s)).findIndex((o,i) => o.job === 'idle' && assignClone(s,i,'travel'))
      return slot >= 0 ? {id,slot} : null
    }
    case 'mahayana_ascension':
      return !s.ascensionMirrorCleared && !s.ascensionCount && canStartAscension(s) ? {id} : null
  }
}

export function nextInvitation(s: GameState, now: number) {
  const l = s.invitations
  if (!l?.candidate || !hasInvitationSeat(l,now) || now < s.lastSavedAt ||
      s.pendingOfflineSummary || s.pendingDestinyChoices.length || s.reincarnationArtifacts?.pendingChoices.length ||
      s.realmCelebration || s.tribulation || s.tribulationResult || s.refiningTrial || s.refiningResult ||
      s.ascensionTrial || s.ascensionResult || (s.pendingCuratedPick && l.candidate !== 'gear_form_compare')) return null
  if (STRONG_TUTORIALS.some(({id}) => tutorialSeen(s,'tut_grant:'+id) && !finished(s,id))) return null
  return invitationTarget(s,l.candidate,now)
}
