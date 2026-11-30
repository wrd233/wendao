export type CombatControlMode = 'manual_kite' | 'auto_pilot';

export interface Vec2 {
  x: number;
  y: number;
}

export interface RoguelikeBoon {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'mythic';
  archetype: 'sword' | 'poison' | 'formation' | 'universal';
  description: string;
  effect: {
    swordDamageMore?: number;
    swordCountFlat?: number;
    swordSpeedAdditive?: number;
    critChanceFlat?: number;
    critMultFlat?: number;
    poisonMultMore?: number;
    caveLaserMore?: number;
    triggerKey?:
      | 'crit_spawn_thunder'
      | 'thunder_gain_sword_intent'
      | 'intent_release_sword_rain'
      | 'poison_explode_spread';
  };
}

export interface CombatHudSnapshot {
  running: boolean;
  pausedForBoon: boolean;
  realmId: string;
  wave: number;
  maxWaveReachedInRun: number;
  playerHp: number;
  playerMaxHp: number;
  ultimateCharge: number; // 0..100
  swordIntentStacks: number;
  kills: number;
  dpsEstimate: number;
  controlMode: CombatControlMode;
  activeBoons: RoguelikeBoon[];
  pendingBoonChoices: RoguelikeBoon[];
  runLoot: {
    spiritStones: number;
    herbs: Record<string, number>;
    newCodexIds: string[];
  };
}
