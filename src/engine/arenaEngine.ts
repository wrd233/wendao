import { grantStarCore } from './constellationEngine';
import { ARENA_GAUNTLET, ARENA_MASTERS, ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, PRESTIGE_PER_MASTER, type MasterId } from '../data/arena';
import type { GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { DuelEngine, type DuelOptions, type DuelPlayerStats, type DuelResult } from './combat/DuelEngine';
import type { DuelOpponent } from './combat/duelPatterns';
import { grantCurio } from './curioEngine';
import { gearCombat } from './gearSetEngine';
import { talentPointGrant } from './talentEngine';
import { queueCuratedPick } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { calamityTokenReward, type KarmaBattleProfile } from './karmaEngine';

export function arenaPrestige(state: Pick<GameState, 'defeatedMasters'>): number {
  return state.defeatedMasters.length * PRESTIGE_PER_MASTER;
}

export function arenaStandings(state: Pick<GameState, 'defeatedMasters'>) {
  const defeated = new Set(state.defeatedMasters);
  const ordered = ARENA_MASTERS.slice().reverse();
  const best = ordered.findIndex(({ id }) => defeated.has(id));
  const playerRank = best < 0 ? ordered.length + 1 : best + 1;
  return {
    playerRank,
    prestige: arenaPrestige(state),
    masters: ordered.map((master, index) => ({
      ...master, rank: index + 1 + Number(index + 1 >= playerRank), defeated: defeated.has(master.id),
    })),
  };
}

export function recordMasterVictory(state: GameState, masterId: MasterId, random = Math.random): Partial<GameState> | null {
  if (state.realmIndex < ARENA_UNLOCK_REALM || state.defeatedMasters.includes(masterId)) return null;
  const { style, reward: { stones, tokens, prize, bonusBlueprint, spiritFire } } = ARENA_MASTER_MAP[masterId];
  const next = {
    ...(spiritFire && !state.spiritFires.includes(spiritFire) ? { spiritFires: [...state.spiritFires, spiritFire] } : {}),
    ownedStarCores: grantStarCore(state, state.defeatedMasters.length % 2 ? 'spirit_core' : 'fortune_core'),
    defeatedMasters: [...state.defeatedMasters, masterId],
    spiritStones: state.spiritStones + stones + (gearCombat(state).stoneRain ? Math.ceil(stones * .18) : 0),
    immortalSeekTokens: state.immortalSeekTokens + calamityTokenReward(tokens, state.calamityLevel),
  };
  if (!prize) return { ...next, ...queueCuratedPick(state, style, random) };
  if (prize.kind === 'blueprint') {
    const { bazaar } = state;
    const blueprints = { ...bazaar.blueprints, [prize.itemId]: (bazaar.blueprints[prize.itemId] ?? 0) + 1 };
    if (bonusBlueprint) blueprints[bonusBlueprint] = (blueprints[bonusBlueprint] ?? 0) + 1;
    const updatedBazaar = { ...bazaar, blueprints };
    return { ...next, bazaar: updatedBazaar, ...queueCuratedPick({ ...state, bazaar: updatedBazaar }, style, random) };
  }
  const item = grantTreasure(state, prize).nextState;
  return { ...next, ...item, ...queueCuratedPick({ ...state, ...item }, style, random) };
}

export function battlePower(stats: DerivedStats): number {
  return stats.swordDamage * stats.swordAttackSpeed * stats.swordCount *
    (1 + stats.critChance * (stats.critMultiplier - 1)) + stats.caveLaserDps;
}

export function duelPlayerStats(realmIndex: number, stats: DerivedStats): DuelPlayerStats {
  const swordDps = stats.swordDamage * stats.swordAttackSpeed * Math.sqrt(stats.swordCount) *
    (1 + stats.critChance * (stats.critMultiplier - 1));
  const equipment = Math.pow((swordDps + .65 * stats.caveLaserDps + 12) / 54, .46);
  const realmDamage = 1.24 ** (realmIndex - 1);
  const swordDamage = 22 * realmDamage * equipment;
  return {
    maxHp: 106 * 1.16 ** (realmIndex - 1) * stats.playerHealthMultiplier,
    damageReduction: stats.playerDamageReduction,
    swordDamage: swordDamage * (stats.style?.heavySword ? 6.5 ** .54 : 1),
    style: stats.style,
    stars: stats.stars,
    gear: stats.gear, chief: stats.chief,
    swordApex: stats.talentCombat.swordApex, bodyApex: stats.talentCombat.bodyApex, swordTrueFraction: stats.swordTrueFraction,
    critChance: stats.critChance,
    thunderPower: Math.sqrt(stats.thunderDamageMultiplier),
    poisonPower: 1 + .35 * Math.log1p(stats.poisonDamageMultiplier),
    swordInterval: Math.max(.38, .68 / Math.pow(stats.swordAttackSpeed / 1.1, .4)),
    ultimateDamage: swordDamage * 5.2 * Math.sqrt(stats.ultimateDamageMultiplier),
  };
}

export interface ArenaGauntletView {
  stage: number;
  total: number;
  playerHp: number;
  playerMaxHp: number;
  opponent: DuelOpponent | null;
  result: DuelResult | null;
}

export class ArenaGauntlet {
  private stage = 0;
  private hp: number;
  private result: DuelResult | null = null;
  private duel: DuelEngine | null = null;

  constructor(private readonly opponents: readonly DuelOpponent[], private readonly stats: DuelPlayerStats,
    private readonly onClear: () => void, private readonly medicine: DuelOptions['onStart'], private readonly karma?: KarmaBattleProfile) {
    this.hp = stats.maxHp;
  }

  getView(): ArenaGauntletView {
    return { stage: this.stage, total: this.opponents.length, playerHp: this.duel?.getHud().playerHp ?? this.hp,
      playerMaxHp: this.stats.maxHp, opponent: this.opponents[this.stage] ?? null, result: this.result };
  }

  nextDuel(options: DuelOptions = {}): DuelEngine | null {
    if (this.result || this.duel || !this.opponents[this.stage]) return null;
    const duel = new DuelEngine(this.opponents[this.stage], this.stats, {
      ...options, initialHp: this.hp, karma: this.karma ?? options.karma,
      onStart: this.stage === 0 ? this.medicine : undefined,
      onEnd: (result) => {
        if (this.duel !== duel) return;
        this.duel = null;
        this.hp = duel.getHud().playerHp;
        if (result === 'defeat') this.result = result;
        else if (++this.stage === this.opponents.length) {
          this.result = 'victory';
          this.onClear();
        } else this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * ARENA_GAUNTLET.healFraction);
        options.onEnd?.(result);
      },
    });
    this.duel = duel;
    return duel;
  }

  abandon() {
    this.duel?.stop();
    this.duel = null;
    this.result ??= 'defeat';
  }
}

export function gauntletReward(state: GameState): Partial<GameState> {
  const first = state.arenaGauntletWins === 0;
  return { ...grantCurio(state, 'arena_banner'), ...talentPointGrant(state, first ? 3 : 0),
    arenaGauntletWins: state.arenaGauntletWins + 1, immortalSeekTokens: state.immortalSeekTokens + calamityTokenReward(first ? 20 : 8, state.calamityLevel),
    spiritStones: state.spiritStones + (gearCombat(state).stoneRain ? 180 * state.realmIndex : 0),
    ownedStarCores: grantStarCore(state, 'dawn_core') };
}
