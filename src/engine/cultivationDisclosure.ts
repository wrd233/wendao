import type { GearSetId } from '../data/gearSets';
import { EXTRAORDINARY_MERIDIANS, REGULAR_MERIDIANS } from '../data/meridians';
import { CONCORD_REALM_INDEX } from '../data/realms';
import { TALENT_MAP } from '../data/talents';
import type { GameState, SingularityId } from '../types/game';
import { overflowQiAmount } from './glossaryCounters';

// 只决定初次展开哪些内容，不授予操作权限。新一世仍看得见曾经修到的内容；
// 消耗、境界、可穿戴位置和实际生效条件一律交还原引擎。
type History = Pick<GameState, 'daoTiers' | 'everDaoTiers' | 'awakenedSingularities' |
  'everAwakenedSingularities' | 'legacyV20Privileges' | 'daoEvidence'>;

function knownTier(state: History, id: SingularityId) {
  const sealed = state.awakenedSingularities.includes(id) || state.everAwakenedSingularities.includes(id) ||
    state.legacyV20Privileges?.fullSeals.includes(id);
  return Math.max(state.daoTiers[id] ?? 0, state.everDaoTiers[id] ?? 0, sealed ? 4 : 0);
}

type SwordPage = History & Pick<GameState, 'trials' | 'gearFocusPath' | 'equippedBySlot' | 'weaponForgeTier' |
  'pendingRelicRoll' | 'relicLockedAffix' | 'relicAffixes' | 'techniqueBranch' | 'relicInscriptions' |
  'swordTrials' | 'swordGrimoire' | 'equippedGrimoire' | 'tamedSwordSpirits' | 'boundSwordSpirits'> &
  { trackedGearSetId?: GearSetId | null };

export function swordDisclosure(s: SwordPage) {
  const tier = knownTier(s, 'gear_soul');
  const forged = Object.values(s.weaponForgeTier).some(rank => rank > 0);
  const proof = s.daoEvidence;
  // 当前成套、合击另由藏剑阁复用实装计算；追踪的套装只在本次打开游戏时有效。
  const sets = tier >= 2 || !!s.trackedGearSetId || s.gearFocusPath === 'set' ||
    s.trials.completed.includes('lone_sword') || !!proof.bossSets?.length;
  // 锁住第一条的值是 0，不按真假判断。
  const lock = tier >= 2 || forged || !!s.pendingRelicRoll || !!proof.lockedMythic ||
    Object.keys(s.relicLockedAffix).length > 0 || Object.keys(s.relicAffixes).length > 0;
  const combos = tier >= 2 || !!proof.combatCombos?.length || Object.keys(s.techniqueBranch).length > 0;
  const natal = tier >= 3 || forged || !!s.equippedBySlot.natal || !!s.legacyV20Privileges?.natalSlot;
  const inscriptions = tier >= 3 || Object.keys(s.relicInscriptions).length > 0 ||
    !!proof.thunderInscribed || s.swordTrials.thunderProof || s.swordTrials.nineThunderRelics.length > 0;
  const scrolls = tier >= 3 || s.swordGrimoire.length > 0 || s.equippedGrimoire.length > 0 ||
    s.tamedSwordSpirits.length > 0 || Object.keys(s.boundSwordSpirits).length > 0;
  const arts = tier >= 1 || sets || lock || combos || natal || inscriptions || scrolls || s.swordTrials.tombCleared > 0;
  return { arts, sets, lock, combos, natal, inscriptions, scrolls };
}

type StarPage = History & Pick<GameState, 'realmIndex' | 'ownedStarCores' | 'starCoreSockets' |
  'litConstellations' | 'activeConstellations' | 'unlockedTalents' | 'talentPresets' | 'learnedLaws' | 'equippedLaws'>;

export function starDisclosure(s: StarPage) {
  const tier = knownTier(s, 'talent_sovereign');
  const fusion = tier >= 2 || !!s.daoEvidence.fusionTriggered ||
    s.unlockedTalents.some(id => TALENT_MAP[id]?.branch === 'hybrid');
  const extensions = fusion || s.ownedStarCores.length > 0 || s.starCoreSockets.some(Boolean) ||
    s.litConstellations.length > 0 || s.activeConstellations.length > 0 || !!s.daoEvidence.constellationTriggered ||
    s.talentPresets.some(p => p && (p.starCoreSockets.some(Boolean) || p.activeConstellations.length > 0)) ||
    s.unlockedTalents.some(id => TALENT_MAP[id]?.branch === 'outer');
  const laws = tier >= 3 || s.realmIndex >= CONCORD_REALM_INDEX || s.learnedLaws.length > 0 ||
    s.equippedLaws.length > 0 || !!s.daoEvidence.verifiedLaws?.length;
  return { extensions, fusion, laws };
}

type MeridianPage = History & Pick<GameState, 'realmIndex' | 'qi' | 'unlockedMeridians' | 'bodyTemperExp' |
  'greaterMeridianRoute' | 'carriedProofId' | 'meridianOverclockLevel'>;

export function meridianDisclosure(s: MeridianPage) {
  const tier = knownTier(s, 'meridian_innate');
  const proof = s.daoEvidence;
  const extraordinary = tier >= 3 || s.carriedProofId === 'meridian_innate' || !!s.greaterMeridianRoute ||
    !!proof.selectedMeridianRoute || !!proof.previousMeridianRoute || !!proof.usedMeridianRoutes?.length ||
    s.meridianOverclockLevel > 0 || EXTRAORDINARY_MERIDIANS.some(({ id }) => s.unlockedMeridians.includes(id));
  const regular = extraordinary || tier >= 2 || s.unlockedMeridians.includes('small_cycle') ||
    REGULAR_MERIDIANS.some(({ id }) => s.unlockedMeridians.includes(id)) ||
    s.bodyTemperExp > 0 || overflowQiAmount(s) > 0;
  return { regular, temper: regular, extraordinary, routes: extraordinary };
}
