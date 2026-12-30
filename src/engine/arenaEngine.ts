import { ARENA_GAUNTLET, GAUNTLET_BOONS, type GauntletBoon, type GauntletBoonId } from '../data/arena';
import { DuelEngine, type DuelOptions, type DuelPlayerStats, type DuelResult } from './combat/DuelEngine';
import type { DuelOpponent } from './combat/duelPatterns';
import type { KarmaBattleProfile } from './karmaEngine';

import { openRanked27 } from './hunt27/arenaBout';

export * from './arenaRules';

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
  // The lazy duel runtime also supplies the shared ranked constructor to the cold Store.
  static readonly ranked = openRanked27;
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
