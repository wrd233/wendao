import { marketTokenMultiplier } from '../data/singularities';
import { realmForce } from '../data/heartDemon';
import { grantStarCore } from './constellationEngine';
import {
  ARENA_GAUNTLET, ARENA_PACTS, ARENA_MASTERS, ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, GAUNTLET_BOONS, MORTAL_MASTERS,
  PRESTIGE_PER_MASTER, XIAN_MASTERS,
  type ArenaPactId, type ArenaTierId, type GauntletBoon, type GauntletBoonId, type MasterId,
} from '../data/arena';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { computeDerivedStats } from './modifierEngine';
import type { ArchetypeTag, GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { DuelEngine, type DuelOptions, type DuelPlayerStats, type DuelResult, type DuelStyle } from './combat/DuelEngine';
import type { DuelOpponent } from './combat/duelPatterns';
import { grantCurio } from './curioEngine';
import { effectiveRelics, gearCombat } from './gearSetEngine';
import { schoolCombatPerks } from './schoolEngine';
import { hasTalent, talentPointGrant } from './talentEngine';
import { queueCuratedPick } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { calamityTokenReward, type KarmaBattleProfile } from './karmaEngine';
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

export function recordMasterVictory(
  state: GameState,
  masterId: MasterId,
  pactsOrRandom: readonly ArenaPactId[] | (() => number) = [],
  randomArg = Math.random,
): Partial<GameState> | null {
  const pacts = typeof pactsOrRandom === 'function' ? [] : pactsOrRandom;
  const random = typeof pactsOrRandom === 'function' ? pactsOrRandom : randomArg;
  if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return null;
  const master = ARENA_MASTER_MAP[masterId];
  const { style, reward: { prize, bonusBlueprint, spiritFire } } = master;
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
  if (!terms.fullReward) return next;
  if (!prize || (prize.kind === 'blueprint' && !terms.firstPrize)) return { ...next, ...queueCuratedPick({ ...state, ...next }, style, random) };
  if (prize.kind === 'blueprint') {
    const { bazaar } = state;
    const blueprints = { ...bazaar.blueprints, [prize.itemId]: (bazaar.blueprints[prize.itemId] ?? 0) + 1 };
    if (bonusBlueprint) blueprints[bonusBlueprint] = (blueprints[bonusBlueprint] ?? 0) + 1;
    const updatedBazaar = { ...bazaar, blueprints };
    return { ...next, bazaar: updatedBazaar, ...queueCuratedPick({ ...state, ...next, bazaar: updatedBazaar }, style, random) };
  }
  const rewarded = { ...state, ...next };
  const item = grantTreasure(rewarded, prize).nextState;
  return { ...next, ...item, ...queueCuratedPick({ ...rewarded, ...item }, style, random) };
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
  const swordDps = stats.swordDamage * stats.swordAttackSpeed * Math.sqrt(stats.swordCount) *
    (1 + stats.critChance * (stats.critMultiplier - 1));
  const sealMight = stats.singularities?.multiplier ?? 1;
  // Normalize out double-compounding REALM_FORCE already embedded inside swordDps so same-realm duels stay in 25-45s window.
  const rf = Math.max(1, realmForce(realmIndex));
  const normalizedDps = (swordDps + .65 * stats.caveLaserDps) / (sealMight * Math.pow(rf, .52));
  const equipment = Math.pow((normalizedDps + 14) / 52, .44) * Math.pow(rf, .23);
  const swordDamage = 25 * equipment * Math.pow(sealMight, .75);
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
    singularities: stats.singularities,
    stars: stats.stars,
    gear: stats.gear, chief: stats.chief,
    natalSpirit: stats.natalSpirit, techCombat: stats.techCombat, activeTriggers: stats.activeTriggers,
    schoolPerks: schoolCombatPerks(state),
    swordApex: stats.talentCombat.swordApex, bodyApex: stats.talentCombat.bodyApex, swordTrueFraction: stats.swordTrueFraction,
    critChance: stats.critChance, critMultiplier: stats.critMultiplier,
    thunderPower: Math.sqrt(stats.thunderDamageMultiplier),
    poisonPower: 1 + .35 * Math.log1p(stats.poisonDamageMultiplier),
    swordInterval: Math.max(.38, .68 / Math.pow(stats.swordAttackSpeed / 1.1, .4)),
    ultimateDamage: swordDamage * 5.2 * Math.sqrt(stats.ultimateDamageMultiplier),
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

export type GauntletMode = 'five' | 'endless';

export interface ArenaGauntletView {
  mode: GauntletMode;
  stage: number;
  total: number | null;
  playerHp: number;
  playerMaxHp: number;
  rage: number;
  opponent: DuelOpponent | null;
  activeBoons: readonly GauntletBoon[];
  pendingBoons: readonly GauntletBoon[];
  result: DuelResult | null;
}

function rollGauntletBoons(owned: readonly GauntletBoonId[], random = Math.random): GauntletBoon[] {
  const pool = GAUNTLET_BOONS.filter((b) => !owned.includes(b.id));
  const picked: GauntletBoon[] = [];
  const copy = [...pool];
  while (picked.length < 3 && copy.length > 0) {
    picked.push(copy.splice(Math.floor(random() * copy.length), 1)[0]);
  }
  return picked;
}

export class ArenaGauntlet {
  private stage = 0;
  private hp: number;
  private rage = 20;
  private result: DuelResult | null = null;
  private duel: DuelEngine | null = null;
  private activeBoonIds: GauntletBoonId[] = [];
  private pendingBoons: GauntletBoon[] = [];

  constructor(
    private readonly baseOpponents: readonly DuelOpponent[],
    private readonly stats: DuelPlayerStats,
    private readonly onSettle: (roundsCleared: number, victory: boolean) => void,
    private readonly medicine: DuelOptions['onStart'],
    private readonly karma?: KarmaBattleProfile,
    readonly mode: GauntletMode = 'five',
    private readonly witnesses?: Pick<DuelOptions, 'onDaoMoment' | 'onLawWitness' | 'onTechniqueMastery'>,
    private readonly onRound?: (won: boolean) => void,
  ) {
    this.hp = stats.maxHp;
  }

  private opponentAt(stage: number): DuelOpponent | null {
    if (this.mode === 'five') return this.baseOpponents[stage] ?? null;
    const base = this.baseOpponents[stage % this.baseOpponents.length];
    const loop = Math.floor(stage / this.baseOpponents.length);
    if (loop === 0) return base;
    return {
      ...base,
      id: `${base.id}_endless_${stage}`,
      name: `${base.name}·${loop + 1}重`,
      maxHp: Math.round(base.maxHp * 1.24 ** loop),
      damage: Math.round(base.damage * 1.12 ** loop),
    };
  }

  getView(): ArenaGauntletView {
    return {
      mode: this.mode,
      stage: this.stage,
      total: this.mode === 'five' ? this.baseOpponents.length : null,
      playerHp: this.duel?.getHud().playerHp ?? this.hp,
      playerMaxHp: this.stats.maxHp,
      rage: this.duel?.getHud().rage ?? this.rage,
      opponent: this.opponentAt(this.stage),
      activeBoons: this.activeBoonIds.map((id) => GAUNTLET_BOONS.find((b) => b.id === id)!),
      pendingBoons: this.pendingBoons,
      result: this.result,
    };
  }

  pickBoon(id: GauntletBoonId): boolean {
    if (!this.pendingBoons.some((b) => b.id === id)) return false;
    this.activeBoonIds = [...this.activeBoonIds, id];
    this.pendingBoons = [];
    return true;
  }

  nextDuel(options: DuelOptions = {}): DuelEngine | null {
    const opp = this.opponentAt(this.stage);
    if (this.result || this.duel || this.pendingBoons.length > 0 || !opp) return null;
    const duel = new DuelEngine(opp, { ...this.stats, gauntletBoons: this.activeBoonIds }, {
      ...options,
      ...this.witnesses,
      initialHp: this.hp,
      initialRage: this.rage,
      karma: this.karma ?? options.karma,
      onStart: this.stage === 0 ? this.medicine : undefined,
      onEnd: (result) => {
        if (this.duel !== duel) return;
        this.duel = null;
        const hud = duel.getHud();
        this.hp = hud.playerHp;
        this.rage = hud.rage;
        this.onRound?.(result === 'victory');
        if (result === 'defeat') {
          this.result = 'defeat';
          if (this.mode === 'endless' && this.stage > 0) this.onSettle(this.stage, false);
        } else {
          this.stage++;
          if (this.mode === 'five' && this.stage >= this.baseOpponents.length) {
            this.result = 'victory';
            this.onSettle(this.stage, true);
          } else {
            this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * ARENA_GAUNTLET.healFraction);
            this.pendingBoons = rollGauntletBoons(this.activeBoonIds);
          }
        }
        options.onEnd?.(result);
      },
    });
    this.duel = duel;
    return duel;
  }

  abandon() {
    this.duel?.stop();
    this.duel = null;
    if (!this.result) {
      this.result = 'defeat';
      if (this.mode === 'endless' && this.stage > 0) this.onSettle(this.stage, false);
    }
  }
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
