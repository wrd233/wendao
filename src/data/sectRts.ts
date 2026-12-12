import type { ArchetypeTag } from '../types/game';
import type { SectSupply } from '../types/longLife';
import { DISCIPLE_TRAITS, SPIRIT_ROOTS, VEIN_MAP } from './sect';
import { REGULAR_RTS_MAPS } from './sectRtsMaps';
import { RIVAL_RTS_MAPS, RIVALS } from './sectRivals';
import { DRILL_RTS_MAPS, RTS_DRILLS } from './sectRtsDrills';

export type RtsSide = 'player' | 'enemy' | 'rival';
export type RtsOwner = RtsSide | 'neutral';
export type RtsRoot = keyof typeof SPIRIT_ROOTS;
export const RTS_REFORGE_KINDS = ['camp', 'tower', 'forge'] as const;
export type RtsReforgeKind = typeof RTS_REFORGE_KINDS[number];
export type RtsNodeKind = RtsReforgeKind | 'shrine' | 'pass' | 'portal';
export type RtsAi = 'rusher' | 'breaker' | 'turtle' | 'flanker' | 'attrition';
export type RtsRatio = 0.25 | 0.5 | 0.75 | 1;
export type RtsSkill = 'minor' | 'major';
export const RTS_WORLD = { width: 200, height: 126 } as const;
export interface RtsPoint { x: number; y: number }

export interface RtsNodeSetup extends RtsPoint {
  id: string;
  name: string;
  kind: RtsNodeKind;
  troops: number;
  owner?: RtsSide;
  hq?: boolean;
  level?: number;
  holy?: RtsHolyKind;
}

type RtsEdge = readonly [from: string, to: string];
type TerrainStroke = readonly (readonly [x: number, y: number])[];

export interface RtsMap {
  duration: number;
  mutators?: RtsMapMutators;
  defaultAi: RtsAi;
  rivalAi?: RtsAi;
  defenseTower: string;
  defenseRival?: string;
  nodes: readonly RtsNodeSetup[];
  waypoints: Readonly<Record<string, RtsPoint>>;
  edges: readonly RtsEdge[];
  portals?: readonly (readonly [from: string, to: string, twoWay?: true])[];
  terrain: {
    rivers?: readonly TerrainStroke[];
    cliffs?: readonly TerrainStroke[];
    bridges?: readonly { at: string; angle: number }[];
  };
}

export { REGULAR_RTS_MAPS, RIVAL_RTS_MAPS, DRILL_RTS_MAPS };
export const RTS_MAPS = { ...REGULAR_RTS_MAPS, ...RIVAL_RTS_MAPS, ...DRILL_RTS_MAPS };
export type RtsMapId = keyof typeof RTS_MAPS;
export const RTS_MAP_IDS = Object.keys(RTS_MAPS) as RtsMapId[];
export const rtsMapName = (id: RtsMapId) => VEIN_MAP[id]?.name ??
  RIVALS.flatMap((rival) => rival.stages).find((stage) => stage.mapId === id)?.name ??
  RTS_DRILLS.find((drill) => drill.mapId === id)?.name ?? id;

export const RTS_AI_LABELS: Record<RtsAi, string> = {
  rusher: '火 · 快攻', breaker: '金 · 合围', turtle: '土 · 固守', flanker: '水 · 奇袭', attrition: '木 · 运营',
};
export const RTS_AI_ROOTS: Record<RtsAi, RtsRoot> = {
  rusher: 'fire', breaker: 'metal', turtle: 'earth', flanker: 'water', attrition: 'wood',
};
export const RTS_NODE_LABELS: Record<RtsNodeKind, string> = {
  camp: '兵营', tower: '剑意塔', forge: '炼剑炉', shrine: '灵脉神坛', pass: '古渡关隘', portal: '残破传送阵',
};
export const RTS_NODES = {
  camp: { capacity: [35, 55, 85], production: [1.15, 1.75, 2.55], upgrade: [12, 24], defense: [1.05, 1.12, 1.20] },
  tower: { capacity: [40, 55], production: [0, 0], upgrade: [16], defense: [1.30, 1.45] },
  forge: { capacity: [30], production: [0], upgrade: [], defense: [0.85] },
  shrine: { capacity: [35], production: [0], upgrade: [], defense: [1.10] },
  pass: { capacity: [60, 75], production: [0.55, 0.55], upgrade: [18], defense: [1.42, 1.58] },
  portal: { capacity: [30], production: [0], upgrade: [], defense: [1] },
} satisfies Record<RtsNodeKind, { capacity: number[]; production: number[]; upgrade: number[]; defense: number[] }>;

export const RTS_MARCH = { size: 6, interval: 0.28, minLaunchGap: 0.10, speed: 15, portalTime: 1.65, flankWindow: 2 };
export const RTS_TRANSIT = {
  neutral: { cost: 8, radius: 10, speed: .80, delay: .35 },
  hostile: { cost: 13, radius: 10, speed: .70, delay: .35 },
  guardedPass: { cost: 24, radius: 12, speed: .60, delay: 1, minimumGarrison: 6, losses: 1 },
} as const;
export const RTS_TOWER = { range: 24, intervals: [1.15, 0.78] };
export const RTS_DEFENSE = { garrison: 24, reliefSpeed: 1.25 } as const;
export const RTS_FORGE = { cap: 3, attack: [0, .10, .22, .38], extraAttack: .16, defense: .06, cost: 22, duration: 0.8 } as const;
export const RTS_MORALE = {
  neutralCapture: 40,
  hostileCapture: 65,
  attack: [1, 1.06, 1.12, 1.18, 1.24, 1.30],
  defense: [1, 1.04, 1.08, 1.12, 1.16, 1.20],
  speed: [1, 1.08, 1.16, 1.24, 1.32, 1.40],
  lament: [2.60, 2, 1.50, 1.10, 0.70, 0.50],
};
export const RTS_SKILLS = { minor: { cost: 45, cooldown: 12 }, major: { cost: 100, cooldown: 28 } };
export const RTS_FAITH_CAP = 155;
export const RTS_RUSH_LENGTH = 50;

export const RTS_TRAITS = {
  blade_bone: { attack: 1.05, waveInterval: 0.88, tip: '破城 +5%，排间隔 −12%' },
  furnace_fan: { forgeAttack: 0.03, tip: '每座炼剑炉额外攻击 +3%' },
  plant_tender: { campCapacity: 1.12, tip: '兵营驻军容量 +12%' },
  lucky: { startingFaith: 18, tip: '初始香火 +18' },
  cursed: { lament: 1.18, buildingDefense: 0.96, tip: '悲愿回能 +18%，建筑防御 −4%' },
  tireless: { production: 1.06, tip: '兵营与关隘产兵 +6%' },
  spirit_eye: { towerRange: 1.18, towerRate: 1.10, tip: '剑塔射程 +18%，射速 +10%' },
  river_heart: { idleDelay: 10, moraleDecay: 0.70, tip: '10 秒后衰减战意，衰减速率 −30%' },
  thunder_child: { cooldown: 0.90, tip: '主帅技能冷却 −10%' },
  stone_whisperer: { fortDefense: 1.10, tip: '关隘与剑塔建筑防御 +10%' },
  wanderer: { speed: 1.08, portalTime: 0.80, tip: '行军移速 +8%，传送耗时 −20%' },
  steady_hand: { upgradeDiscount: 1, reforgeTime: 0.65, reforgeDiscount: 2, tip: '升阶兵耗 −1，重铸耗时 −35%、兵耗 −2' },
};
export type RtsTrait = keyof typeof RTS_TRAITS;
export const RTS_TRAIT_IDS = Object.keys(DISCIPLE_TRAITS) as RtsTrait[];
export const rtsTraitName = (trait: RtsTrait) => DISCIPLE_TRAITS[trait].name;

export const RTS_COMMANDERS = {
  fire: { minor: '炎锋突进', major: '焚城剑雨', seals: ['炎锋', '焚城'], passive: '全军移速 +16%', minorTip: '点选行军或目的地：4.5 秒移速 +55%，攻城 +22%', majorTip: '点选敌方据点：削减 28% 驻军，至少 8 兵' },
  metal: { minor: '庚金破甲', major: '万剑归巢', seals: ['破甲', '万剑'], passive: '合围倍率 1.45 倍', minorTip: '点选敌点：无视建筑防御，剑塔停火 5 秒', majorTip: '己方所有兵营立即增援 8 兵' },
  earth: { minor: '磐石固守', major: '移山填脉', seals: ['金钟', '移山'], passive: '升阶与重铸兵耗 −22%', minorTip: '点选己方据点：无敌 6 秒', majorTip: '点选可升阶的己方据点：免费升 1 阶，额外战意 +25' },
  water: { minor: '玄冰封道', major: '沧澜倒卷', seals: ['玄冰', '沧澜'], passive: '己方防守倍率 +12%', minorTip: '点选敌方据点：冻结全部功能 6 秒', majorTip: '敌方全体行军折损 35%，减速 50% 持续 5 秒' },
  wood: { minor: '青木催生', major: '枯荣逆转', seals: ['催生', '枯荣'], passive: '己方兵营产兵 +10%', minorTip: '点选己方产兵据点：产兵翻倍 6 秒', majorTip: '点选己方据点：召回全场近 6 秒阵亡兵力的 35%' },
} satisfies Record<RtsRoot, { minor: string; major: string; seals: [string, string]; passive: string; minorTip: string; majorTip: string }>;

export const RTS_ROOTS = Object.keys(RTS_COMMANDERS) as RtsRoot[];
export const rtsRootName = (root: RtsRoot) => SPIRIT_ROOTS[root].name;

export function rtsMap(id: RtsMapId): RtsMap {
  return RTS_MAPS[id];
}

export type RtsDoctrineId = 'blitz' | 'fortress' | 'flank' | 'arcane' | 'bloom';
export type RtsRivalSectId = 'chixiao' | 'houtu' | 'qinglan' | 'guichao' | 'yaowang' | 'youming' | 'taixuan';
export type RtsHolyKind = 'imperial_camp' | 'slayer_tower' | 'void_forge';
export type RtsZoneKind = 'fire_vein' | 'frost_mist' | 'metal_vein' | 'fertile_soil' | 'thunder_ridge';

export interface RtsTerrainZone extends RtsPoint { id: string; kind: RtsZoneKind; rx: number; ry: number }
export interface RtsMapMutators {
  tideBridges?: readonly { waypointId: string; openSec: number; closedSec: number; phaseOffset?: number }[];
  spiritSurges?: readonly { nodeIds: readonly string[]; intervalSec: number; warnSec: number; troops: number; faith: number }[];
  demonNests?: readonly (RtsPoint & { id: string; targetNodeIds?: readonly string[]; intervalSec: number; troops: number })[];
  zones?: readonly RtsTerrainZone[];
}
export interface RtsRelicBuildEffect {
  relicId?: string;
  archetype: ArchetypeTag;
  rarity: 'rare' | 'epic' | 'mythic';
  powerScale?: number;
  signatureDoctrine?: RtsDoctrineId;
  signatureActive?: boolean;
  awakened?: boolean;
  soulKey?: string;
}

export interface RtsSideBuild {
  root: RtsRoot;
  daoTier: number;
  doctrine: RtsDoctrineId;
  doctrineFull: boolean;
  artScore?: 1 | 2 | 3;
  discipleRank?: number;
  training?: number;
  trait: RtsTrait | null;
  deputy: { name: string; root: RtsRoot; trait: RtsTrait | null; resonant: boolean } | null;
  relicEffect: RtsRelicBuildEffect | null;
  supplyEffect: SectSupply | null;
  sectId?: RtsRivalSectId;
  commanderName?: string;
  sectName?: string;
}

export const RTS_ARCHETYPE_DOCTRINE: Record<ArchetypeTag, RtsDoctrineId> =
  { thunder: 'blitz', formation: 'fortress', sword: 'flank', poison: 'arcane', universal: 'bloom' };
export const RTS_ROOT_DOCTRINE: Record<RtsRoot, RtsDoctrineId> =
  { fire: 'blitz', earth: 'fortress', metal: 'flank', water: 'arcane', wood: 'bloom' };
export const RTS_DOCTRINE_AI: Record<RtsDoctrineId, RtsAi> =
  { blitz: 'rusher', fortress: 'turtle', flank: 'breaker', arcane: 'flanker', bloom: 'attrition' };
export const RTS_DOCTRINES = {
  blitz: { name: '焚城快攻流', lootFaith: 18, rushSec: 2.5, greedDamage: .35 },
  fortress: { name: '铁壁炉阵流', fortDefense: .12, costDiscount: .20, timeDiscount: .35, guardThreshold: 4, guardFaith: 15 },
  flank: { name: '万剑合围流', window: 3, sunderSec: 2.5 },
  arcane: { name: '玄冰神通流', lament: .25, shrineFaith: 1, blightSec: 4.5 },
  bloom: { name: '生生不息流', capacity: .12, rallySec: 2.2, recapture: .20 },
} as const;
export const RTS_SECT_SEALS = {
  blitz: { name: '赤霄战旗', target: 'enemy', radius: 39, duration: 6, speed: .40, attack: .25 },
  fortress: { name: '山河镇岳', target: 'friendly', duration: 4.5, troops: 6 },
  flank: { name: '万剑天幕', target: 'enemy', sources: 3, troops: 6 },
  arcane: { name: '玄溟禁域', target: 'enemy', radius: 43, duration: 3.5, faith: 30 },
  bloom: { name: '青木祖林', target: 'none', duration: 5, recallSec: 8, recall: .25 },
} as const;
export const RTS_HOLY_BUILDINGS = {
  imperial_camp: { name: '仙庭战营', kind: 'camp', level: 3, capacity: 115, production: 3.3, rallySpeed: .15 },
  slayer_tower: { name: '诛仙剑阁', kind: 'tower', level: 2, range: .25, every: 3, damage: 2, slowSec: 2 },
  void_forge: { name: '太虚祖炉', kind: 'forge', level: 1, weight: 1.5, defense: 1.20 },
} as const;
export const RTS_HOLY_COST = 36;
export const RTS_HOLY_DURATION = 1.5;
export const RTS_HOLY_LIMIT = 2;
export const RTS_RELIC_EFFECTS = {
  thunder: { rare: .08, epic: .12, mythic: .16 },
  formation: { rare: .06, epic: .10, mythic: .14 },
  sword: { rare: 1, epic: 2, mythic: 3 },
  poison: { rare: .06, epic: .10, mythic: .14 },
  universal: { rare: { faith: 10, troops: 3 }, epic: { faith: 18, troops: 5 }, mythic: { faith: 26, troops: 8 } },
} as const;
export const RTS_SUPPLY_EFFECTS = {
  vein_globe: { captureDiscount: .20 },
  incense_tablet: { sectQi: 40 },
  sect_compass: { logisticsSpeed: .25 },
  ancestral_focus: { deputyStrength: .30 },
  pill: { attackSec: 20, guardWindow: 25, guardSec: 3 },
} as const;
export const RTS_DAO_AUTHORITIES = {
  allowReforge: 2, allowIntel: 2, allowRally: 3, allowDoctrine: 3, allowSectSeal: 4,
  allowDeputy: 5, allowHolyBuild: 6, allowSovereign: 7,
} as const;
export function daoAuthorities(tier: number) {
  return Object.fromEntries(Object.entries(RTS_DAO_AUTHORITIES).map(([id, level]) => [id, tier >= level])) as
    Record<keyof typeof RTS_DAO_AUTHORITIES, boolean>;
}
export const RTS_AI_OPENING = { seconds: 30, interval: 1.80 } as const;
export const RTS_AI_INTERVALS = [1.70, 1.64, 1.58, 1.52, 1.46, 1.40, 1.35] as const;
export function rtsDaoPressure(playerTier: number, enemyTier: number) {
  const daoGap = enemyTier - playerTier;
  const steps = Math.min(3, Math.max(0, daoGap));
  return { daoGap, steps, faith: 12 * steps, morale: 35 * steps, power: 1 + .04 * steps };
}
