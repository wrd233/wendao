import type { CombatEncounter, RoguelikeBoon } from '../types/combat';
import type { ArchetypeTag } from '../types/game';
import { ABYSS_START, abyssAffixes } from './abyss';

export const ARCHETYPE_LABEL: Record<ArchetypeTag, string> = {
  sword: '万剑', poison: '丹毒', formation: '灵脉', thunder: '焰雷', universal: '通用',
};

export const ROGUELIKE_BOONS: RoguelikeBoon[] = [
  // 万剑：飞剑密度、暴击、雷击积剑意、剑雨兑现。
  { id: 'boon_extra_sword', name: '分影化剑', rarity: 'rare', archetype: 'sword', description: '飞剑 +2，攻速 +20%。', effect: { swordCountFlat: 2, swordSpeedAdditive: .2 } },
  { id: 'boon_crit_edge', name: '太阿锋锐', rarity: 'common', archetype: 'sword', description: '暴击率 +12 个百分点，暴击倍率 +0.5。', effect: { critChanceFlat: .12, critMultFlat: .5 } },
  { id: 'boon_thunder_chain', name: '紫霄剑雷印', rarity: 'epic', archetype: 'sword', description: '暴击引雷，雷击叠剑意，剑伤 ×1.25。', effect: { swordDamageMore: 1.25, triggers: ['crit_spawn_thunder', 'thunder_gain_sword_intent'] } },
  { id: 'boon_bamboo_rhythm', name: '竹间听风', rarity: 'common', archetype: 'sword', description: '攻速 +29%，剑伤 ×1.10。', effect: { swordSpeedAdditive: .29, swordDamageMore: 1.1 } },
  { id: 'boon_rain', name: '千峰剑雨', rarity: 'rare', archetype: 'sword', description: '雷击叠剑意，8 层时释放全场剑雨。', effect: { triggers: ['thunder_gain_sword_intent', 'intent_release_sword_rain'] } },
  { id: 'boon_void_edge', name: '无相剑影', rarity: 'epic', archetype: 'sword', description: '每 5 次暴击追加真伤剑影，暴击率 +8 个百分点。', effect: { critChanceFlat: .08, triggers: ['crit_void_sword'] } },
  { id: 'boon_sword_domain', name: '万剑归墟', rarity: 'mythic', archetype: 'sword', description: '飞剑 +3，剑伤 ×1.45；雷击积剑意，满 8 层化剑雨。', minWave: 8, effect: { swordCountFlat: 3, swordDamageMore: 1.45, triggers: ['thunder_gain_sword_intent', 'intent_release_sword_rain'] } },
  // 丹毒：临时毒引保证零丹毒也能开出该流派，局外丹毒决定上限。
  { id: 'boon_toxic_seed', name: '一念生蛊', rarity: 'common', archetype: 'poison', description: '本局视作至少 45 丹毒，毒伤 ×1.4。', effect: { poisonPrimer: 45, poisonMultMore: 1.4 } },
  { id: 'boon_toxic_nova', name: '蚀心毒爆符', rarity: 'epic', archetype: 'poison', description: '击杀引爆；本局视作至少 70 丹毒，毒伤 ×1.55。', effect: { poisonPrimer: 70, poisonMultMore: 1.55, triggers: ['poison_explode_spread'] } },
  { id: 'boon_gourd_echo', name: '葫中回响', rarity: 'rare', archetype: 'poison', description: '毒伤 ×1.6，剑速 +18%。', effect: { poisonMultMore: 1.6, swordSpeedAdditive: .18, poisonPrimer: 30 } },
  { id: 'boon_toxic_harvest', name: '毒火续命', rarity: 'common', archetype: 'poison', description: '斩妖恢复气血；本局视作至少 30 丹毒。', effect: { poisonPrimer: 30, poisonMultMore: 1.3, triggers: ['combat_leech'] } },
  { id: 'boon_toxic_bloom', name: '百蛊齐开', rarity: 'rare', archetype: 'poison', description: '击杀引爆，毒爆半径更大，且可传至更多妖兽。', effect: { poisonPrimer: 50, poisonMultMore: 1.25, triggers: ['poison_explode_spread', 'poison_chain_mastery'] } },
  { id: 'boon_toxic_lotus', name: '九幽莲心', rarity: 'epic', archetype: 'poison', description: '本局视作至少 150 丹毒，毒伤 ×1.7。', effect: { poisonPrimer: 150, poisonMultMore: 1.7 } },
  { id: 'boon_toxic_sea', name: '万蛊成海', rarity: 'mythic', archetype: 'poison', description: '本局视作至少 180 丹毒，毒伤 ×1.9，毒爆广泛传染。', minWave: 10, effect: { poisonPrimer: 180, poisonMultMore: 1.9, triggers: ['poison_explode_spread', 'poison_chain_mastery'] } },
  // 灵脉：底伤保证外出没带阵盘仍能用，后续放大洞府实产。
  { id: 'boon_formation_seed', name: '袖里阵眼', rarity: 'common', archetype: 'formation', description: '建立灵脉光束，基础真伤 +80/秒。', effect: { caveLaserFlat: 80 } },
  { id: 'boon_cave_overdrive', name: '地脉超频阵眼', rarity: 'epic', archetype: 'formation', description: '基础光束 +45/秒，灵脉总伤 ×1.85。', effect: { caveLaserMore: 1.85, caveLaserFlat: 45 } },
  { id: 'boon_formation_lines', name: '合纵灵枢', rarity: 'rare', archetype: 'formation', description: '基础光束 +65/秒，灵脉总伤 ×1.3。', effect: { caveLaserFlat: 65, caveLaserMore: 1.3 } },
  { id: 'boon_formation_starfall', name: '伏辰落阵', rarity: 'epic', archetype: 'formation', description: '光束 +55/秒，每第三次引发一轮范围爆破。', effect: { caveLaserFlat: 55, triggers: ['cave_overload'] } },
  { id: 'boon_formation_shell', name: '地脉回生', rarity: 'common', archetype: 'formation', description: '光束 +40/秒，每层恢复额外 9% 上限气血。', effect: { caveLaserFlat: 40, waveHeal: .09 } },
  { id: 'boon_formation_meteor', name: '北斗倾星', rarity: 'mythic', archetype: 'formation', description: '基础光束 +125/秒，灵脉总伤 ×1.6，每三束触发星陨。', minWave: 10, effect: { caveLaserFlat: 125, caveLaserMore: 1.6, triggers: ['cave_overload'] } },
  // 异火雷劫：暴击触发与终结技两个节奏。
  { id: 'boon_thunder_seed', name: '雷火相召', rarity: 'common', archetype: 'thunder', description: '暴击引雷，雷伤 ×1.3。', effect: { thunderMore: 1.3, triggers: ['crit_spawn_thunder'] } },
  { id: 'boon_thunder_forge', name: '赤霄淬雷', rarity: 'rare', archetype: 'thunder', description: '雷伤 ×1.55，暴击倍率 +0.45。', effect: { thunderMore: 1.55, critMultFlat: .45 } },
  { id: 'boon_thunder_ultimate', name: '神火引劫', rarity: 'epic', archetype: 'thunder', description: '老祖神通 ×1.25，并对场上妖兽唤落雷劫。', effect: { ultimateMore: 1.25, triggers: ['ultimate_thunderstorm'] } },
  { id: 'boon_thunder_mercy', name: '余烬还阳', rarity: 'common', archetype: 'thunder', description: '老祖神通 ×1.18，每层额外回复 7% 气血。', effect: { ultimateMore: 1.18, waveHeal: .07 } },
  { id: 'boon_thunder_arc', name: '九转雷种', rarity: 'rare', archetype: 'thunder', description: '暴击引雷，雷伤 ×1.45，雷击累积剑意。', effect: { thunderMore: 1.45, triggers: ['crit_spawn_thunder', 'thunder_gain_sword_intent'] } },
  { id: 'boon_thunder_judgment', name: '赤劫焚天', rarity: 'mythic', archetype: 'thunder', description: '雷伤 ×1.6，神通 ×1.6，神通引发雷暴。', minWave: 8, effect: { thunderMore: 1.6, ultimateMore: 1.6, triggers: ['ultimate_thunderstorm'] } },
  // 通用：强化生存、搜集和爆发，适合混搭。
  { id: 'boon_heavenly_might', name: '金丹威压', rarity: 'mythic', archetype: 'universal', description: '剑伤 ×1.45，暴击率 +10 个百分点，攻速 +24%。', minWave: 8, effect: { swordDamageMore: 1.45, critChanceFlat: .1, swordSpeedAdditive: .24 } },
  { id: 'boon_jade_skin', name: '玉骨长生', rarity: 'common', archetype: 'universal', description: '每层额外回复 12% 气血，斩妖回复气血。', effect: { waveHeal: .12, triggers: ['combat_leech'] } },
  { id: 'boon_hunter', name: '寻宝照夜', rarity: 'common', archetype: 'universal', description: '战利品倍率 ×1.45，剑伤 ×1.12。', effect: { dropRateMore: 1.45, swordDamageMore: 1.12 } },
  { id: 'boon_iron_heart', name: '铁衣壮胆', rarity: 'rare', archetype: 'universal', description: '每层额外回复 15% 气血，神通伤害 ×1.25。', effect: { waveHeal: .15, ultimateMore: 1.25 } },
  { id: 'boon_ancestral_seal', name: '祖师法印', rarity: 'rare', archetype: 'universal', description: '老祖神通 ×1.65。', effect: { ultimateMore: 1.65 } },
  { id: 'boon_twilight', name: '故剑余辉', rarity: 'epic', archetype: 'universal', description: '剑伤 ×1.32，神通 ×1.32，暴击倍率 +0.45。', effect: { swordDamageMore: 1.32, ultimateMore: 1.32, critMultFlat: .45 } },
  { id: 'boon_ink_pact', name: '玄灯借命', rarity: 'epic', archetype: 'universal', description: '斩妖回复气血，剑伤 ×1.28，每层额外回复 8% 气血。', effect: { swordDamageMore: 1.28, waveHeal: .08, triggers: ['combat_leech'] } },
  { id: 'boon_ascendant', name: '一步登玄', rarity: 'mythic', archetype: 'universal', description: '神通 ×1.5、剑伤 ×1.35、灵脉 ×1.3。', minWave: 12, effect: { ultimateMore: 1.5, swordDamageMore: 1.35, caveLaserMore: 1.3 } },
  { id: 'boon_melee_whirl', name: '巨刃横空', rarity: 'epic', archetype: 'sword', form: 'heavy_melee', description: '横斩扩至 320°–360°，范围 +35%。', effect: {} },
  { id: 'boon_melee_blood', name: '血战不退', rarity: 'epic', archetype: 'sword', form: 'heavy_melee', survival: true, description: '近战吸血翻倍，裂地第三斩破定翻倍。', effect: {} },
  { id: 'boon_thunder_bounce', name: '九霄回链', rarity: 'epic', archetype: 'thunder', form: 'thunder_cast', description: '链电额外跳转 3 次，孤立妖王可回链 2 次。', effect: {} },
  { id: 'boon_thunder_cloud', name: '雷云压顶', rarity: 'epic', archetype: 'thunder', form: 'thunder_cast', description: '雷云持续时间翻倍，雷伤 +45%。', effect: { thunderMore: 1.45 } },
  { id: 'boon_venom_chain', name: '瘟潮连爆', rarity: 'epic', archetype: 'poison', form: 'venom_aura', description: '尸毒殉爆范围翻倍，传染时刷新毒层。', effect: {} },
  { id: 'boon_venom_shell', name: '蛊甲护体', rarity: 'epic', archetype: 'poison', form: 'venom_aura', survival: true, description: '毒伤转化厚盾，毒环半径 +30%。', effect: {} },
  { id: 'boon_orbit_aegis', name: '星壁截弹', rarity: 'epic', archetype: 'formation', form: 'orbit_array', survival: true, description: '星枢 +2（兵形至多 6 枢），截弹充能翻倍。', effect: {} },
  { id: 'boon_orbit_twin', name: '双轨穿星', rarity: 'epic', archetype: 'formation', form: 'orbit_array', description: '站定聚阵后，齐发两束穿透星轨。', effect: {} },
  { id: 'boon_sword_ring', name: '远剑近斩', rarity: 'epic', archetype: 'sword', form: 'flying_sword', description: '护身剑弧扩至周身，飞剑穿透 +2。', effect: {} },
  { id: 'boon_sword_salvo', name: '万剑齐发', rarity: 'epic', archetype: 'sword', form: 'flying_sword', description: '剑意满层齐射持续时间翻倍。', effect: {} },
];

export const BOON_MAP = Object.fromEntries(ROGUELIKE_BOONS.map((boon) => [boon.id, boon]));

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
