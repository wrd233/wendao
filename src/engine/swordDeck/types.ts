import type { CombatFormId } from '../combat/combatForm';
export type { CombatFormId };

export type CardEffect = 'volley' | 'wind' | 'focus' | 'cleave' | 'shock' | 'thunder'
  | 'venom' | 'distill' | 'burst' | 'orbit' | 'reflect' | 'warm' | 'tempered' | 'energy' | 'finisher'
  | 'scatter' | 'pursuit' | 'allIn' | 'bulwark' | 'seedEmber' | 'forkEmber' | 'wildfire'
  | 'multiply' | 'blood' | 'leech' | 'constellation' | 'riposte' | 'lantern';

export interface CardDef {
  id: string;
  name: string;
  form: CombatFormId | 'common';
  kind: 'attack' | 'guard' | 'skill' | 'core' | 'wound' | 'power';
  tier: '凡' | '灵' | '秘';
  path?: string;
  signature?: string;
  seal?: string;
  cost: number;
  damage: number;
  poise: number;
  block: number;
  description: string;
  effect?: CardEffect;
  draw?: number;
  exhaust?: boolean;
  retain?: boolean;
}

export interface Card {
  uid: number;
  id: string;
  upgraded: boolean;
  warmth: number;
  temporary?: boolean;
  /** Seed scars are permanent until tempered. A relic's borrowed wounds never count. */
  seedEmber?: boolean;
  /** A borrowed ember circulates within a fight, unlike a fleeting sword. */
  borrowed?: boolean;
  held?: number;
}

export interface Intent {
  kind: 'attack' | 'charge' | 'defend' | 'disrupt';
  name: string;
  damage: number;
  block: number;
  description: string;
}
export interface Examiner {
  rank: number;
  name: string;
  form: CombatFormId;
  hp: number;
  poise: number;
  intents: readonly Intent[];
}

export interface Enemy {
  name: string;
  hp: number;
  maxHp: number;
  block: number;
  poise: number;
  maxPoise: number;
  basePoise: number;
  open: boolean;
  fortified: boolean;
  fortitude: number;
  rank: number;
  form: CombatFormId;
  intent: Intent;
  shock: number;
  poison: number;
  pressure: number;
  lamps: number;
  healed: boolean;
}

export interface BattleOptions {
  seed: number;
  form: CombatFormId;
  playerRank: number;
  mode: 'exam' | 'tomb';
  enemyRank: number;
  secondary?: CombatFormId;
  deck?: Card[];
  hp?: number;
  maxHp?: number;
  elite?: boolean;
  boss?: boolean;
  relics?: string[];
  spirits?: string[];
  scrolls?: string[];
  potions?: string[];
  lockId?: string;
  upgradeId?: string;
  inscription?: number;
  openingBlock?: number;
  soul?: boolean;
  floor?: number;
  proofGap?: number;
  boon?: string;
  signatures?: string[];
  powers?: string[];
  embers?: number;
}

export type BattleAction =
  | { type: 'play'; uid: number }
  | { type: 'end' }
  | { type: 'switch' }
  | { type: 'potion'; slot: number }
  | { type: 'soul' }
  | { type: 'domain' };

export interface BattleStats {
  plays: number;
  breaks: number;
  interrupts: number;
  openDamage: number;
  openKill: boolean;
  lit: number;
  echoes: number;
  overheats: number;
  idleTurns: number;
  blocked: number;
  taken: number;
  wastedEnergy: number;
  tempered: number;
  seedTempered: number;
  scattered: number;
  switches: number;
  desperate: number;
  parries: number;
  byCard: Record<string, number>;
}

export interface Battle {
  seed: number;
  rng: number;
  nextUid: number;
  mode: 'exam' | 'tomb' | 'trial';
  trial?: number;
  proof?: { phase: 1 | 2; hit: boolean; count: number; gap: number };
  intentOffset: number;
  warmedUid?: number;
  pulseReady: boolean;
  elite: boolean;
  playerRank: number;
  form: CombatFormId;
  secondary?: CombatFormId;
  hp: number;
  maxHp: number;
  block: number;
  energy: number;
  lamps: number;
  stars: number;
  parry: number;
  focused: boolean;
  turn: number;
  plays: number;
  heat: number;
  hand: Card[];
  draw: Card[];
  discard: Card[];
  exhaust: Card[];
  relics: string[];
  spirits: string[];
  potions: string[];
  soulReady: boolean;
  domainReady: boolean;
  switched: boolean;
  inscription: number;
  thunderReady: boolean;
  attacked: boolean;
  rhythm: 'offense' | 'guard' | 'none';
  discountUid?: number;
  freeUid?: number;
  powers: string[];
  emptyDraws: number;
  scatterCount: number;
  inscribed: boolean;
  flintReady: boolean;
  bloodEdge: number;
  firstGuard: boolean;
  enemy: Enemy;
  stats: BattleStats;
  log: string[];
  result: 'playing' | 'won' | 'lost';
}

export interface TombNode {
  kind: 'battle' | 'elite' | 'camp' | 'relic' | 'boss';
  lane: number;
  name: string;
  rank: number;
  story?: number;
}

export type CampChoice = 'heal' | 'upgrade' | 'trim' | 'remove' | 'warm' | 'relic' | 'ember' | 'learn';
export interface TombRun {
  depth: 6 | 15;
  options: BattleOptions;
  floor: number;
  phase: 'map' | 'battle' | 'reward' | 'camp' | 'complete' | 'lost';
  route: TombNode[][];
  path: number[];
  hp: number;
  maxHp: number;
  deck: Card[];
  relics: string[];
  rewards: string[];
  relicChoices: string[];
  /** Actual paid plays across the whole route, not the names of drafted slips. */
  byCard: Record<string, number>;
  seedTempered: number;
  tempered: number;
  log: string[];
  battle?: Battle;
  campId?: number;
}
