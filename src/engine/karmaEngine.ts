import { DAO_PRESSURE_REQUIREMENTS, hasKarmaClear, KARMA_REALM_MAP, KARMA_REALMS, MAX_CALAMITY_LEVEL,
  type DaoPressureTier, type KarmaRealmId } from '../data/karmaRealms';
import type { GearSetId } from '../data/gearSets';
import type { GameState } from '../types/game';
import { grantStarCore } from './constellationEngine';
import { activeDestinies } from '../data/destinies';
import { activeGearSets } from './gearSetEngine';
import { activeRelicInscription } from './phantomEngine';
import { permanentCaveLeylines } from './caveGrid';

type KarmaHistory = Pick<GameState, 'reincarnationCount' | 'clearedKarmaRealms' | 'trials' | 'ascensionCount'>;

export function karmaBreakPower(state: KarmaHistory) {
  return (10 * state.reincarnationCount + 8 * state.clearedKarmaRealms.length +
    7 * state.trials.completed.length + (state.ascensionCount > 0 ? 30 : 0)) / 10;
}

export function karmaBattleProfile(state: KarmaHistory & Pick<GameState, 'calamityLevel'>) {
  return { breakPower: karmaBreakPower(state), reincarnationCount: state.reincarnationCount, calamityLevel: state.calamityLevel };
}

export type KarmaBattleProfile = ReturnType<typeof karmaBattleProfile>;

export function daoPressure(tier: DaoPressureTier, profile?: KarmaBattleProfile) {
  const required = DAO_PRESSURE_REQUIREMENTS[tier];
  const power = profile?.breakPower ?? 0;
  const gap = Math.max(0, required - power);
  const taunt = !gap ? null : profile?.reincarnationCount
    ? '这点历世修为，仍压不住我的大道。' : '初世凡胎也敢问鼎？且去轮回重修，再来见我！';
  return { tier, required, power, gap, damageTaken: 1 / (1 + gap * 3.8), attack: 1 + gap * .6, taunt };
}

export const towerDaoPressureTier = (_wave?: number): DaoPressureTier => 0;

export function calamityModifiers(level: number) {
  return { enemyHp: 1 + .35 * level, enemyAttack: 1 + .18 * level, daoFruits: 1 + .45 * level, treasure: 1 + .15 * level };
}

export function calamityTokenReward(tokens: number, level: number) {
  return Math.ceil(tokens * calamityModifiers(level).treasure);
}

export function clearedCalamityLevel(state: Pick<GameState, 'realmIndex' | 'calamityLevel' | 'maxCalamityCleared'>) {
  return Math.max(state.maxCalamityCleared, state.realmIndex >= 5 ? state.calamityLevel : 0);
}

export const maxSelectableCalamity = (state: Parameters<typeof clearedCalamityLevel>[0]) =>
  Math.min(MAX_CALAMITY_LEVEL, clearedCalamityLevel(state) + 1);

export const canSelectCalamity = (state: GameState, level: number) =>
  Number.isInteger(level) && level >= 0 && level <= maxSelectableCalamity(state);

export function karmaRealmStatus(state: GameState, id: KarmaRealmId) {
  const hasDestiny = (target: string) => activeDestinies(state).some((d) => d.id === target);
  const pieces = (set: GearSetId) => activeGearSets(state).find((gear) => gear.id === set)?.count ?? 0;
  let meetsCondition: boolean;
  switch (id) {
    case 'sword_abyss': meetsCondition = hasDestiny('destiny_sword_fetus') || pieces('qingming') >= 4; break;
    case 'venom_chasm': meetsCondition = hasDestiny('destiny_toxic_body') || pieces('jiuyou') >= 2 && state.spiritFire === 'nether'; break;
    case 'five_ruins': meetsCondition = hasDestiny('destiny_five_elements') || state.trials.completed.includes('reversed_elements'); break;
    case 'thunder_pool': meetsCondition = hasDestiny('destiny_thunder_body') || pieces('jiuxiao') >= 2 &&
      state.ownedRelics.some((relic) => activeRelicInscription(state, relic)); break;
    case 'astral_palace': meetsCondition = state.reincarnationCount >= 2 && state.litConstellations.length >= 3; break;
  }
  const cleared = hasKarmaClear(state, id);
  const canEnter = meetsCondition && state.unlockedSystems.includes('prestige') && !state.pendingDestinyChoices.length &&
    !state.tribulation && !state.tribulationResult && !state.refiningTrial && !state.refiningResult &&
    !state.ascensionTrial && !state.ascensionResult;
  return { cleared, canEnter, meetsCondition, pressure: daoPressure(KARMA_REALM_MAP[id].opponent.daoPressureTier, karmaBattleProfile(state)) };
}

export function karmaRealmsView(state: GameState) {
  return KARMA_REALMS.map((realm) => ({ ...realm, ...karmaRealmStatus(state, realm.id) }));
}

export function recordKarmaVictory(state: GameState, id: KarmaRealmId, random = Math.random) {
  const status = karmaRealmStatus(state, id);
  if (!status.canEnter || status.cleared) return null;
  const clearedKarmaRealms = [...state.clearedKarmaRealms, id];
  return {
    clearedKarmaRealms,
    ...(id === 'sword_abyss' ? { ownedStarCores: grantStarCore(state, 'sword_core') } : {}),
    ...(id === 'five_ruins' ? { caveLeylines: permanentCaveLeylines({ ...state, clearedKarmaRealms }, state.caveLeylines, random) } : {}),
  };
}
