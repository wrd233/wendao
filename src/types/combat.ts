import type { CombatFormId } from '../engine/combat/combatForm';
import type { ArchetypeTag } from './game';
import type { TriggerRule } from './modifiers';
import type { KarmaBattleProfile } from '../engine/karmaEngine';

export type CombatControlMode = 'manual_kite' | 'auto_pilot';

export interface Vec2 {
  x: number;
  y: number;
}

export type BoonRarity = 'common' | 'rare' | 'epic' | 'mythic';

export interface RoguelikeBoon {
  id: string;
  name: string;
  rarity: BoonRarity;
  archetype: ArchetypeTag;
  description: string;
  minWave?: number;
  form?: CombatFormId;
  survival?: boolean;
  effect: {
    swordDamageMore?: number;
    swordCountFlat?: number;
    swordSpeedAdditive?: number;
    critChanceFlat?: number;
    critMultFlat?: number;
    poisonMultMore?: number;
    poisonPrimer?: number;
    caveLaserMore?: number;
    caveLaserFlat?: number;
    thunderMore?: number;
    ultimateMore?: number;
    waveHeal?: number;
    dropRateMore?: number;
    triggers?: TriggerRule['effectKey'][];
  };
}

export interface CombatProfile {
  manualFirstClears?: readonly number[];
  bossInsightLevels?: Readonly<Record<string, number>>;
  bossBreakStacks?: number;
  intentWave?: number | null;
  maxWave?: number;
  combatForm?: CombatFormId;
  ascended?: boolean;
  immortalHpMultiplier?: number;
  karma?: KarmaBattleProfile;
  boonRerolls?: number;
  archetypes: ArchetypeTag[];
  wishArchetype?: ArchetypeTag | null;
  realmIndex: number;
  spirit: number;
  spiritStones: number;
}

export interface EncounterReward {
  stones?: number;
  herb?: [id: string, count: number];
  heal?: number;
  charge?: number;
  boonId?: string;
}

export interface EncounterChoice {
  id: string;
  name: string;
  description: string;
  costStones?: number;
  spiritMin?: number;
  realmMin?: number;
  chance?: number;
  reward: EncounterReward;
  fallback?: EncounterReward;
}

export interface CombatEncounter {
  id: string;
  name: string;
  description: string;
  minWave: number;
  archetype: ArchetypeTag;
  codexId: string;
  choices: readonly [EncounterChoice, EncounterChoice, EncounterChoice];
}

export interface CombatLoot {
  specialFloor?: import('../data/roguelike').SpecialTowerFloor;
  daoEssence?: number;
  spiritStones: number;
  herbs: Record<string, number>;
  newCodexIds: string[];
}

export interface TowerBossSnapshot {
  name: string; verse: string; health: number; enraged: boolean; entering: boolean;
}

export interface CombatHudSnapshot {
  running: boolean;
  pausedForBoon: boolean;
  realmId: string;
  wave: number;
  maxWaveReachedInRun: number;
  reachedWorldLimit?: boolean;
  specialFloor?: import('../data/roguelike').SpecialTowerFloor | null;
  playerHp: number;
  playerMaxHp: number;
  ultimateCharge: number;
  swordIntentStacks: number;
  kills: number;
  dpsEstimate: number;
  controlMode: CombatControlMode;
  activeBoons: RoguelikeBoon[];
  pendingBoonChoices: RoguelikeBoon[];
  openingPicksLeft: number;
  autoBoonId?: string;
  boonRerollsLeft: number;
  boss: TowerBossSnapshot | null;
  bosses?: TowerBossSnapshot[];
  encounter: CombatEncounter | null;
  towerEvent?: import('../data/towerEvents').TowerEventOffer | null;
  encounterOutcome: string | null;
  autoChoiceTimeLeft: number | null;
  runLoot: CombatLoot;
}
