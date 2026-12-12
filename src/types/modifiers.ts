import type { SixAttributes } from './attributes';
import type { LawRules } from '../data/laws';
import type { towerBenefits } from '../engine/towerProgress';

export type StatId =
  | 'qiPerSec'
  | 'spiritPerSec'
  | 'spiritMax'
  | 'swordDamage'
  | 'thunderDamageMultiplier'
  | 'ultimateDamageMultiplier'
  | 'swordTrueFraction'
  | 'swordCount'
  | 'swordAttackSpeed'
  | 'critChance'
  | 'critMultiplier'
  | 'poisonDamageMultiplier'
  | 'caveLaserDps'
  | 'herbGrowthSpeed'
  | 'alchemyQualityBonus'
  | 'breakthroughSuccessBonus'
  | 'dropRateMultiplier';

export type ModifierBucket = 'flat' | 'additive' | 'more';

export interface StatModifier {
  id: string;
  source: string;
  stat: StatId;
  bucket: ModifierBucket;
  value: number;
}

export interface StatLayers {
  flat: number;
  additive: number;
  more: number;
  bridgeFlat: number;
  bridgeMore: number;
  compression?: number;
  result: number;
}

export type CombatLayers = Record<'sword' | 'poison' | 'laser' | 'thunder' | 'sect', StatLayers>;

export type TriggerEventType =
  | 'onSwordHit'
  | 'onCrit'
  | 'onKill'
  | 'onPoisonExplode'
  | 'onThunderStrike'
  | 'onUltimateCast'
  | 'onWastePillCreated';

export interface TriggerRule {
  id: string;
  name: string;
  event: TriggerEventType;
  description: string;
  /** 逻辑处理标签，由 CombatEngine / TriggerBus 解释执行 */
  effectKey:
    | 'crit_spawn_thunder'
    | 'inscribed_thunder'
    | 'thunder_gain_sword_intent'
    | 'intent_release_sword_rain'
    | 'poison_explode_spread'
    | 'cave_qi_orbital_beam'
    | 'waste_pill_boost_toxicity'
    | 'crit_void_sword'
    | 'ultimate_thunderstorm'
    | 'cave_overload'
    | 'combat_leech'
    | 'poison_chain_mastery';
  params?: Record<string, number>;
}

export interface DerivedStats {
  growthLayers: {
    sinkMight: number;
    leylineMight: number;
    vaultMight: number;
    starDustMight: number;
    starMight: number;
    martialTraining: number;
    caveInfusion: number;
    cultivation: number;
    celestialMight: number;
  };
  combatForm: import('../engine/combat/combatForm').CombatForm;
  attributes: SixAttributes;
  playerHealthMultiplier: number;
  playerDamageReduction: number;
  suppressionHeatRelief: number;
  farmMutationBonus: number;
  qiPerSec: number;
  caveQiPerSec: number;
  spiritPerSec: number;
  spiritMax: number; // 神识强度参考线，储备可超过此值
  swordDamage: number;
  swordCount: number;
  swordAttackSpeed: number;
  critChance: number;
  critMultiplier: number;
  poisonDamageMultiplier: number;
  caveLaserDps: number;
  sectFormationDps: number;
  thunderDamageMultiplier: number;
  ultimateDamageMultiplier: number;
  swordTrueFraction: number;
  herbGrowthSpeed: number;
  furnaceSpeed: number;
  tower: ReturnType<typeof towerBenefits>;
  alchemyQualityBonus: number;
  breakthroughSuccessBonus: number;
  dropRateMultiplier: number;
  activeTriggers: TriggerRule[];
  swordDao?: ReturnType<typeof import('../engine/swordDaoEngine').swordCombat>;
  singularities?: {
    multiplier: number;
    swordExecution: number;
    styleSkill: number;
    toxinShield: number;
    goldRain: number;
    elders: ReturnType<typeof import('../engine/sectEngine').elderCombat>;
  };
  chief?: ReturnType<typeof import('../engine/sectEngine').chiefDiscipleCombat>;
  gear?: ReturnType<typeof import('../engine/gearSetEngine').gearCombat>;
  stars?: ReturnType<typeof import('../engine/constellationEngine').constellationCombat>;
  natalSpirit?: ReturnType<typeof import('../engine/gearDepthEngine').natalSpiritCombat>;
  techCombat?: ReturnType<typeof import('../engine/gearDepthEngine').activeTechniqueCombat>;
  talentCombat: {
    redCrit: boolean;
    killStreak: boolean;
    infiniteSword: boolean;
    swordApex?: boolean;
    bodyApex?: boolean;
    baneTalent: boolean;
    spiritOutputMultiplier: number;
    heartDemonPrimer: number;
    openingSwordIntent: number;
  };
  style?: ReturnType<typeof import('../engine/combat/styleEffects').combatStyle>;
  lawRules?: LawRules;
  activeLawIds?: string[];
  /** 便于 UI 透明展示跨系统黑科技桥接数值 */
  bridges: {
    poisonMultiplierFromToxicity: number;
    laserDpsFromCaveQi: number;
    codexCritBonus: number;
  };
}
