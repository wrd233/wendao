import { hyperbolic } from './mathCurves';
import { marketTokenMultiplier } from '../data/singularities';
import { realmForce } from '../data/heartDemon';
import { grantStarCore } from './constellationEngine';
import {
  ARENA_GAUNTLET, ARENA_PACTS, ARENA_MASTERS, ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, MORTAL_MASTERS,
  PRESTIGE_PER_MASTER, XIAN_MASTERS,
  type ArenaPactId, type ArenaTierId, type MasterId,
} from '../data/arena';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { computeDerivedStats } from './modifierEngine';
import type { ArchetypeTag, GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import type { DuelOptions, DuelPlayerStats, DuelStyle } from './combat/DuelEngine';
import { grantCurio } from './curioEngine';
import { effectiveRelics, gearCombat } from './gearSetEngine';
import { schoolCombatPerks } from './schoolEngine';
import { hasTalent, talentPointGrant } from './talentEngine';
import { queueCuratedPick } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { awardOrigin23, grantWithOrigin } from './battleRewards/origin23';
import { calamityTokenReward } from './karmaEngine';
import { collectSpiritFire } from './alchemyEngine';

export function arenaPrestige(state: Pick<GameState, 'defeatedMasters'>): number {
  return state.defeatedMasters.length * PRESTIGE_PER_MASTER;
}

export function arenaTierUnlocked(
  state: Pick<GameState, 'realmIndex' | 'ascensionCount' | 'defeatedMasters' | 'lifeDefeatedMasters'>,
  tier: ArenaTierId,
): boolean {
  if (tier === 'ren') return state.realmIndex >= ARENA_UNLOCK_REALM;
  const beaten = new Set([...state.defeatedMasters, ...state.lifeDefeatedMasters]);
  if (tier === 'di') {
    const renMasters = MORTAL_MASTERS.filter((m) => m.tier === 'ren');
    const renWins = renMasters.filter((m) => beaten.has(m.id)).length;
    const topTwo = beaten.has('gu_yinpo') && beaten.has('mo_xuanji');
    return state.realmIndex >= 5 || renWins >= 4 || topTwo;
  }
  if (tier === 'tian') {
    const diWins = MORTAL_MASTERS.filter((m) => m.tier === 'di' && beaten.has(m.id)).length;
    return state.realmIndex >= 6 || diWins >= 3;
  }
  return state.ascensionCount > 0;
}

export function arenaMasterUnlocked(
  state: Pick<GameState, 'realmIndex' | 'ascensionCount' | 'defeatedMasters' | 'lifeDefeatedMasters'>,
  masterId: MasterId,
) {
  const master = ARENA_MASTER_MAP[masterId];
  return !!master && arenaTierUnlocked(state, master.tier);
}

export function requiresCrownPact(id: MasterId) {
  return id === 'bai_wenshan' || ARENA_MASTER_MAP[id].tier === 'xian';
}

export function canUseArenaPacts(state: Pick<GameState, 'defeatedMasters' | 'lifeDefeatedMasters'>, id: MasterId) {
  return requiresCrownPact(id) || state.defeatedMasters.includes(id) || state.lifeDefeatedMasters.includes(id);
}

export function activeArenaPacts(state: Pick<GameState, 'defeatedMasters' | 'lifeDefeatedMasters'>, id: MasterId, pacts: readonly ArenaPactId[]) {
  return canUseArenaPacts(state, id) ? ARENA_PACTS.filter((pact) => pacts.includes(pact.id)).map(({ id }) => id) : [];
}

export function arenaVictoryTerms(state: GameState, id: MasterId, pactCount: number) {
  const firstWin = !state.lifeDefeatedMasters.includes(id);
  const firstEver = !state.defeatedMasters.includes(id);
  const crownRequired = requiresCrownPact(id);
  const newCrown = crownRequired && pactCount > 0 && !state.daoEvidence.crownedMasters?.includes(id);
  const fullReward = newCrown || firstWin && !crownRequired;
  const { stones: purse, tokens: bounty } = ARENA_MASTER_MAP[id].reward;
  const practice = Math.floor(purse * .4);
  const pactBest = state.arenaPactClears[id] ?? 0;
  const newPactRecord = pactCount > pactBest;
  const pactBonus = pactRewardPreview(id, pactCount, state.calamityLevel, newPactRecord);
  const baseStones = fullReward ? purse - (firstWin ? 0 : practice) : firstWin ? practice : 0;
  const stones = baseStones + pactBonus.stones + (gearCombat(state).stoneRain ? Math.ceil(baseStones * .18) : 0);
  const tokens = (pactBonus.tokens + (fullReward ? calamityTokenReward(bounty, state.calamityLevel) : 0)) * marketTokenMultiplier(state);
  const firstPrize = crownRequired ? newCrown && pactBest === 0 : firstEver;
  return { firstWin, firstEver, firstPrize, crownRequired, newCrown, fullReward, newPactRecord, stones, tokens, reforgeStones: pactBonus.reforgeStones };
}

export function arenaStandings(state: Pick<GameState, 'defeatedMasters' | 'lifeDefeatedMasters' | 'daoEvidence'>) {
  const defeated = new Set(state.lifeDefeatedMasters);
  const ordered = MORTAL_MASTERS.slice().reverse();
  const best = ordered.findIndex(({ id }) => defeated.has(id) && (!requiresCrownPact(id) || state.daoEvidence.crownedMasters?.includes(id)));
  const playerRank = best < 0 ? ordered.length + 1 : best + 1;
  return {
    playerRank,
    prestige: arenaPrestige(state),
    masters: ordered.map((master, index) => ({
      ...master, rank: index + 1 + Number(index + 1 >= playerRank), defeated: defeated.has(master.id),
      historicalVictory: state.defeatedMasters.includes(master.id),
    })),
    xianMasters: XIAN_MASTERS.map((master, index) => ({
      ...master, rank: index + 1, defeated: defeated.has(master.id),
      historicalVictory: state.defeatedMasters.includes(master.id),
    })),
  };
}

export function pactRewardPreview(masterId: MasterId, pactCount: number, calamityLevel: number, isNewRecord: boolean) {
  if (pactCount <= 0) return { stones: 0, tokens: 0, reforgeStones: 0 };
  const master = ARENA_MASTER_MAP[masterId];
  const bonus = isNewRecord ? 1.5 : 1;
  const tier = { ren: .65, di: .85, tian: 1, xian: 1.2 }[master.tier];
  return {
    stones: Math.round(master.reward.stones * .4 * pactCount * bonus),
    tokens: calamityTokenReward(Math.ceil((2 + pactCount) * pactCount * tier * (isNewRecord ? 1.25 : .6)), calamityLevel),
    reforgeStones: Math.max(1, Math.round(pactCount * (isNewRecord ? 2 : 1))),
  };
}

/** Fixed claims are computed before the new, separable victory opportunity. Both entry
 * paths share this function; no fake head, specimen rolls or pay-then-remove operation. */
export function fixedMasterAward(
  state: GameState, masterId: MasterId, pacts: readonly ArenaPactId[],
  grant: (state: GameState, item: Parameters<typeof grantTreasure>[1]) => ReturnType<typeof grantTreasure> = grantTreasure,
) {
  if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return null;
  const master = ARENA_MASTER_MAP[masterId];
  const { reward: { prize, bonusBlueprint, spiritFire } } = master;
  const pactCount = activeArenaPacts(state, masterId, pacts).length;
  const terms = arenaVictoryTerms(state, masterId, pactCount);
  if (!terms.firstWin && pactCount === 0) return null;

  const next: Partial<GameState> = {
    ...(terms.firstPrize && spiritFire ? collectSpiritFire(state, spiritFire) : {}),
    ...(terms.fullReward ? { ownedStarCores: grantStarCore(state, state.lifeDefeatedMasters.length % 2 ? 'spirit_core' : 'fortune_core') } : {}),
    ...(terms.firstEver ? { defeatedMasters: [...state.defeatedMasters, masterId] } : {}),
    ...(terms.firstWin ? { lifeDefeatedMasters: [...state.lifeDefeatedMasters, masterId] } : {}),
    ...(terms.newCrown ? { daoEvidence: { ...state.daoEvidence, crownedMasters: [...state.daoEvidence.crownedMasters ?? [], masterId] } } : {}),
    arenaPactClears: terms.newPactRecord ? { ...state.arenaPactClears, [masterId]: pactCount } : state.arenaPactClears,
    spiritStones: state.spiritStones + terms.stones,
    immortalSeekTokens: state.immortalSeekTokens + terms.tokens,
    reforgeStones: state.reforgeStones + terms.reforgeStones,
  };
  if (terms.fullReward && prize) {
    if (prize.kind === 'blueprint') {
      if (terms.firstPrize) {
        const { bazaar } = state, blueprints = { ...bazaar.blueprints };
        blueprints[prize.itemId] = (blueprints[prize.itemId] ?? 0) + 1;
        if (bonusBlueprint) blueprints[bonusBlueprint] = (blueprints[bonusBlueprint] ?? 0) + 1;
        next.bazaar = { ...bazaar, blueprints };
      }
    } else Object.assign(next, grant({ ...state, ...next }, prize).nextState);
  }
  return { patch: next, terms };
}

export function recordMasterVictory(
  state: GameState,
  masterId: MasterId,
  pactsOrRandom: readonly ArenaPactId[] | (() => number) = [],
  randomArg = Math.random,
): Partial<GameState> | null {
  const pacts = typeof pactsOrRandom === 'function' ? [] : pactsOrRandom;
  const random = typeof pactsOrRandom === 'function' ? pactsOrRandom : randomArg;
  const award = fixedMasterAward(state, masterId, pacts, (s, item) =>
    grantWithOrigin(s, item, awardOrigin23(s, 'arena', masterId, 'full:fixed')));
  return !award ? null : award.terms.fullReward
    ? { ...award.patch, ...queueCuratedPick({ ...state, ...award.patch }, ARENA_MASTER_MAP[masterId].style, random) }
    : award.patch;
}

export function battlePower(stats: DerivedStats): number {
  return stats.swordDamage * stats.swordAttackSpeed * stats.swordCount *
    (1 + stats.critChance * (stats.critMultiplier - 1)) + stats.caveLaserDps;
}

export function duelPrimaryStyle(state: GameState): DuelStyle {
  if (state.activeSchoolId === 'jingang' || hasTalent(state, 'body_reflect') || hasTalent(state, 'body_rage')) return 'body';
  if (hasTalent(state, 'thunder_chain') || hasTalent(state, 'thunder_nova')) return 'thunder';
  if (hasTalent(state, 'sword_apex')) return 'sword';
  if (hasTalent(state, 'alchemy_apex')) return 'poison';
  if (hasTalent(state, 'cave_apex')) return 'formation';
  const weights = new Map<Exclude<DuelStyle, 'body'>, number>();
  const weigh = (style: ArchetypeTag, amount: number) => {
    if (style !== 'universal') weights.set(style, (weights.get(style) ?? 0) + amount);
  };
  for (const id of state.equippedTechniques) weigh(TECHNIQUE_MAP[id].archetype, 2);
  for (const id of effectiveRelics(state)) weigh(RELIC_MAP[id].archetype, 1);
  return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'body';
}

export function duelPlayerStats(state: GameState, stats = computeDerivedStats(state)): DuelPlayerStats {
  const { realmIndex } = state;
  const sword = stats.combatLayers.sword;
  const swordDamage = (24 + 55 * hyperbolic(Math.max(0, sword.flat - 14), 22)) *
    realmForce(realmIndex) ** .58 * sword.additive * sword.bridgeMore;
  return {
    primaryStyle: duelPrimaryStyle(state),
    combatForm: stats.combatForm,
    lawRules: stats.lawRules,
    toxicity: state.pillToxicity,
    primarySwords: Math.min(4, stats.swordCount),
    maxHp: 112 * 1.15 ** Math.max(0, realmIndex - 1) * stats.playerHealthMultiplier,
    damageReduction: stats.playerDamageReduction,
    swordDamage: swordDamage * (stats.combatForm.id === 'heavy_melee' && stats.style?.heavySword ? 6.5 ** .54 : 1),
    style: stats.style,
    singularities: stats.singularities, swordDao: stats.swordDao,
    stars: stats.stars,
    gear: stats.gear, chief: stats.chief,
    natalSpirit: stats.natalSpirit, techCombat: stats.techCombat, activeTriggers: stats.activeTriggers,
    schoolPerks: schoolCombatPerks(state),
    swordApex: stats.talentCombat.swordApex, bodyApex: stats.talentCombat.bodyApex, swordTrueFraction: stats.swordTrueFraction,
    critChance: stats.critChance, critMultiplier: stats.critMultiplier,
    thunderPower: Math.sqrt(stats.thunderDamageMultiplier),
    poisonPower: 1 + .55 * hyperbolic(Math.max(0, stats.poisonDamageMultiplier - 1), .8),
    swordInterval: Math.max(.38, .68 / Math.pow(stats.swordAttackSpeed / 1.1, .4)),
    ultimateDamage: swordDamage * 5.2 * stats.ultimateDamageMultiplier,
  };
}

export function applyArenaPacts(
  masterId: MasterId,
  baseStats: DuelPlayerStats,
  pacts: readonly ArenaPactId[],
): { stats: DuelPlayerStats; duelMods: Pick<DuelOptions, 'forbidUltimate' | 'oneSwordDuel' | 'twinPartner'> } {
  const pactSet = new Set(pacts);
  const master = ARENA_MASTER_MAP[masterId];
  let stats = { ...baseStats };
  if (pactSet.has('realm_sync')) {
    const capHp = 112 * 1.15 ** Math.max(0, master.realmIndex - 1) * 1.38;
    const capDmg = master.maxHp / 42;
    stats = {
      ...stats,
      maxHp: Math.min(stats.maxHp, capHp),
      swordDamage: Math.min(stats.swordDamage, capDmg),
      ultimateDamage: Math.min(stats.ultimateDamage, capDmg * 5.2),
    };
  }
  const twinCandidates = ARENA_MASTERS.filter((m) => m.tier === master.tier && m.id !== master.id);
  const partner = pactSet.has('twin_masters') && twinCandidates.length
    ? twinCandidates[0] : undefined;
  return {
    stats,
    duelMods: {
      forbidUltimate: pactSet.has('no_ultimate'),
      oneSwordDuel: pactSet.has('one_sword'),
      twinPartner: partner ? { name: partner.name, hp: Math.round(master.maxHp * .42), damage: Math.round(partner.damage * .72) } : undefined,
    },
  };
}

export function gauntletPayout(realmIndex: number, lifeGauntletWins: number, calamityLevel: number, rounds: number = ARENA_GAUNTLET.length) {
  const firstThisLife = lifeGauntletWins === 0;
  const scale = rounds <= 5 ? (rounds / 5) ** 1.5 : 1 + (rounds - 5) * .24;
  return {
    stones: Math.round((firstThisLife ? 1400 : 750) * realmIndex * scale),
    tokens: calamityTokenReward(Math.max(2, Math.round((firstThisLife ? 24 : 10) * scale)), calamityLevel),
    reforgeStones: Math.max(1, Math.floor(rounds / 2)),
  };
}

export function gauntletReward(
  state: GameState,
  roundsOrRandom: number | (() => number) = ARENA_GAUNTLET.length,
  victory = true,
  randomArg = Math.random,
): Partial<GameState> {
  const roundsCleared = typeof roundsOrRandom === 'function' ? ARENA_GAUNTLET.length : roundsOrRandom;
  const random = typeof roundsOrRandom === 'function' ? roundsOrRandom : randomArg;
  const { stones, tokens, reforgeStones } = gauntletPayout(state.realmIndex, state.lifeGauntletWins, state.calamityLevel, roundsCleared);
  const fullClear = victory || roundsCleared >= 5;
  const curio = fullClear ? grantCurio(state, 'arena_banner') : {};
  return {
    ...curio,
    ...(fullClear ? talentPointGrant(state, state.arenaGauntletWins === 0 ? 3 : 0) : {}),
    ...(fullClear ? queueCuratedPick({ ...state, ...curio }, null, random) : {}),
    arenaGauntletWins: state.arenaGauntletWins + Number(fullClear),
    lifeGauntletWins: state.lifeGauntletWins + Number(fullClear),
    immortalSeekTokens: state.immortalSeekTokens + tokens,
    reforgeStones: state.reforgeStones + reforgeStones,
    spiritStones: state.spiritStones + stones + (gearCombat(state).stoneRain ? 180 * state.realmIndex : 0),
    ownedStarCores: fullClear ? grantStarCore(state, 'dawn_core') : state.ownedStarCores,
  };
}
