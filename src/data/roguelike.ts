import type { CombatEncounter } from '../types/combat';
import type { ArchetypeTag } from '../types/game';
import { ABYSS_START, abyssAffixes } from './abyss';

export const ARCHETYPE_LABEL: Record<ArchetypeTag, string> = {
  sword: '万剑', poison: '丹毒', formation: '灵脉', thunder: '焰雷', universal: '通用',
};

export { BOON_MAP, ROGUELIKE_BOONS } from './towerBoons';

export const ENCOUNTERS: CombatEncounter[] = [
  {
    id: 'ancient_remains', name: '古修遗骸', minWave: 4, archetype: 'sword', codexId: 'codex_event_remains',
    description: '曲折甬道尽头，一具银骨拢着发烫的玉简。封禁随脚步震鸣。',
    choices: [
      { id: 'pay_respect', name: '行礼收殓', description: '取 70 灵石，回复 24% 气血。', reward: { stones: 70, heal: .24 } },
      { id: 'read_scroll', name: '冒险破禁', description: '六成机会得「千峰剑雨」；失利损失 20% 气血。', chance: .6, reward: { boonId: 'boon_rain' }, fallback: { heal: -.2 } },
      { id: 'will', name: '神识强读', description: '稳取「无相剑影」并回复 20% 气血。', spiritMin: 110, reward: { boonId: 'boon_void_edge', heal: .2 } },
    ],
  },
  {
    id: 'stone_altar', name: '赌石祭坛', minWave: 8, archetype: 'formation', codexId: 'codex_event_stone',
    description: '祭坛上三块顽石，无风自响。隐约有星芒顺着玉皮游动。',
    choices: [
      { id: 'take_shards', name: '收走边角', description: '取两株赤血参。', reward: { herb: ['crimson_ginseng', 2] } },
      { id: 'crack_gem', name: '押注开玉', description: '三成五得紫微太虚芝和 420 灵石；落空损失 16% 气血。', costStones: 65, chance: .35, reward: { stones: 420, herb: ['star_purple_lingzhi', 1] }, fallback: { heal: -.16 } },
      { id: 'pressure', name: '威压震玉', description: '以筑基修为震碎玉皮，得「伏辰落阵」。', realmMin: 2, reward: { boonId: 'boon_formation_starfall' } },
    ],
  },
  {
    id: 'black_market', name: '黑市灵商', minWave: 12, archetype: 'thunder', codexId: 'codex_event_market',
    description: '披蓑人挑着烛灯而来，灯影里浮出价签与丹匣。',
    choices: [
      { id: 'tea', name: '饮下一盏', description: '回复 38% 气血，神通充能 +20。', reward: { heal: .38, charge: 20 } },
      { id: 'buy', name: '兑一匣雷火', description: '购得「神火引劫」，附赠一株雷纹赤芝。', costStones: 135, reward: { boonId: 'boon_thunder_ultimate', herb: ['thunder_fungus', 1] } },
      { id: 'seize', name: '金丹镇商', description: '以金丹灵压取走「北斗倾星」与 200 灵石。', realmMin: 4, reward: { boonId: 'boon_formation_meteor', stones: 200 } },
    ],
  },
  {
    id: 'demon_deal', name: '魔尊交易', minWave: 16, archetype: 'poison', codexId: 'codex_event_demon',
    description: '血玉镜中传来笑声。镜后魔尊愿以一缕旧业，换你一口精血。',
    choices: [
      { id: 'seal', name: '封镜息魔', description: '神通充能 +45，取 120 灵石。', reward: { charge: 45, stones: 120 } },
      { id: 'blood', name: '割血换蛊', description: '损失 28% 气血，得「万蛊成海」与一株幽蝎草。', reward: { heal: -.28, boonId: 'boon_toxic_sea', herb: ['scorpion_grass', 1] } },
      { id: 'dominate', name: '一念镇魔', description: '以神识夺得「赤劫焚天」和九幽冥毒莲。', spiritMin: 420, reward: { boonId: 'boon_thunder_judgment', herb: ['nether_lotus', 1] } },
    ],
  },
];

export const TOWER_CODEX_MILESTONES = [
  { wave: 35, id: 'codex_event_first_tower', name: '破玄铁前哨', description: '踏入玄铁重甲域前的最后一战。' },
  { wave: 55, id: 'codex_event_second_tower', name: '琉璃界碑', description: '长剑撞碎重甲，前方已见净世琉璃。' },
] as const;

export interface TowerSegmentRule {
  minWave: number;
  title: string;
  description: string;
  armorReduction: number;
  poisonResist: number;
  biome: import('./towerBestiary').TowerBiome;
  glanceThreshold?: number;
  abyss?: ReturnType<typeof abyssAffixes>;
}

export const TOWER_SEGMENTS: TowerSegmentRule[] = [
  { minWave: 1, biome: 'verdant', title: '青冥外域', description: '妖兽尚无法则。试剑、拾取灵草，补足开荒灵石。', armorReduction: 0, poisonResist: 0 },
  { minWave: 21, biome: 'forest', title: '灵雾古林', description: '疾影妖狼与快攻妖兽出没，留心保持距离。', armorReduction: 0, poisonResist: 0 },
  { minWave: 36, biome: 'iron', title: '玄铁重甲域', description: '普通剑伤 −38%。毒爆、星轨与雷击绕开护甲。', armorReduction: .38, poisonResist: 0 },
  { minWave: 56, biome: 'glaze', title: '净世琉璃域', description: '毒伤 −55%，剑伤 −12%。雷剑与灵脉可抗衡净毒佛光。', armorReduction: .12, poisonResist: .55 },
  { minWave: 76, biome: 'king', title: '不动明王域', description: '毒伤 −58%，剑伤 −22%。低于妖兽气血 5.5% 的一击再减半。', armorReduction: .22, poisonResist: .58, glanceThreshold: .055 },
];

export function getTowerSegment(wave: number): TowerSegmentRule {
  if (wave >= ABYSS_START) {
    const abyss = abyssAffixes(wave);
    const { band, ward, threat, minWave } = abyss;
    return {
      minWave, title: `深渊第 ${band + 1} 域`, biome: band === 0 ? 'chaos' : 'abyss', abyss, ...ward,
      description: `${ward.name} · ${threat.name}。剑伤减免 ${Math.round(ward.armorReduction * 100)}%，毒抗 ${Math.round(ward.poisonResist * 100)}%，` +
        `低于气血 ${(ward.glanceThreshold * 100).toFixed(1)}% 的一击再减 55%。妖兽气血 ×${threat.vitality}、速度 ×${threat.speed}，` +
        `接触与警兆伤害 ×${threat.danger}。`,
    };
  }
  for (let i = TOWER_SEGMENTS.length - 1; i > 0; i--) {
    if (wave >= TOWER_SEGMENTS[i].minWave) return TOWER_SEGMENTS[i];
  }
  return TOWER_SEGMENTS[0];
}

export const SPECIAL_TOWER_FLOORS = {
  treasure: { name: '藏宝阁', stonesMultiplier: 2.5, essenceMultiplier: 1, enemyVitality: .85 },
  altar: { name: '祭坛试炼', stonesMultiplier: 1.2, essenceMultiplier: 1.5, enemyVitality: 1.32 },
  twin_kings: { name: '双妖王并临', stonesMultiplier: 2, essenceMultiplier: 2, enemyVitality: 1 },
} as const;
export type SpecialTowerFloor = keyof typeof SPECIAL_TOWER_FLOORS;

export function specialTowerFloor(wave: number): SpecialTowerFloor | null {
  if (wave >= 45 && wave % 30 === 15) return 'twin_kings';
  if (wave >= 37 && wave % 30 === 7) return 'altar';
  if (wave >= 23 && wave % 30 === 23) return 'treasure';
  return null;
}
