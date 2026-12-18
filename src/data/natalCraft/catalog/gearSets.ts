// Editable master: schema and traditional displayed values.
import type { ArchetypeTag } from '../../../types/game';
import type { StatId } from '../../../types/modifiers';

export const RELIC_SLOTS = ['weapon', 'armor', 'artifact', 'ornament'] as const;
export const EQUIPMENT_SLOTS = [...RELIC_SLOTS, 'natal'] as const;
export type RelicSlot = typeof RELIC_SLOTS[number];
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type EquippedBySlot = Record<EquipmentSlot, string | null>;

export const LEGENDARY_EFFECTS = {
  execution: '额外斩杀低于一成气血的目标。',
  frost: '释放神通冻结敌方弹幕。',
  retaliation: '挨击时反震近敌。',
  ember: '飞剑附加异火伤害。',
  toxin: '飞剑附毒，毒伤随构筑增幅。',
  puppet: '剑傀定期出剑。',
  chain: '星轨折向附近敌人。',
  red_dash: '闪避后下一剑红暴。',
  kill_shield: '斩敌积蓄护盾。',
  toxin_focus: '毒伤回补神通。',
  siphon: '命中后汲取护体气血。',
  thunder_echo: '周期引雷攻击敌人。',
  stone_rain: '斩妖额外获得灵石。',
  pulse: '周期张开护体盾。',
  sword_echo: '首次剑击附带破甲追斩。',
  rage: '加快神通积蓄。',
} as const;
export type LegendaryEffect = keyof typeof LEGENDARY_EFFECTS;

type SetPiece = readonly [id: string, name: string, effect: LegendaryEffect | null, existing?: true];
type SetPieces = readonly [SetPiece, SetPiece, SetPiece, SetPiece];

interface SetDefinition {
  id: string;
  name: string;
  archetype: ArchetypeTag;
  wave: number;
  stat: StatId;
  value: number;
  bonuses: readonly [two: string, four: string];
  pieces: SetPieces;
}

export const GEAR_SETS = [
  { id: 'qingming', name: '青冥剑君', archetype: 'sword', wave: 12, stat: 'swordDamage', value: 1.10,
    bonuses: ['暴击留下追击剑影。', '释放神通后八息人剑合一，飞剑贯穿。'],
    pieces: [['cloud_sword', '折云霜锋', null, true], ['qingming_robe', '青冥剑衣', 'sword_echo'], ['qingming_case', '青冥剑匣', 'execution'], ['qingming_mark', '青冥剑佩', 'red_dash']] },
  { id: 'jiuyou', name: '九幽万蛊', archetype: 'poison', wave: 17, stat: 'poisonDamageMultiplier', value: 1.14,
    bonuses: ['毒击施加蚀甲。', '毒伤可暴击，每三息生成百蛊巢。'],
    pieces: [['jiuyou_blade', '万蛊刺', 'toxin'], ['jiuyou_robe', '幽蝉蜕', 'toxin_focus'], ['venom_gourd', '幽冥万毒葫芦', null, true], ['spider_ring', '千丝蝎环', null, true]] },
  { id: 'zhoutian', name: '太初周天', archetype: 'formation', wave: 22, stat: 'caveLaserDps', value: 1.16,
    bonuses: ['阵法每座独立提高一成二伤害。', '星轨折射至其他敌人。'],
    pieces: [['zhoutian_ruler', '太初量天尺', 'chain'], ['zhoutian_robe', '四象星衣', 'pulse'], ['star_cannon', '聚灵星轨阵盘', null, true], ['zhoutian_beads', '列宿珠', 'rage']] },
  { id: 'jiuxiao', name: '九霄镇雷', archetype: 'thunder', wave: 27, stat: 'thunderDamageMultiplier', value: 1.18,
    bonuses: ['闪避后惊雷落在原地。', '每六次雷击引发一次小型紫霄天劫。'],
    pieces: [['jiuxiao_spear', '镇雷枪', 'thunder_echo'], ['jiuxiao_armor', '紫霄雷甲', 'retaliation'], ['thunder_box', '噬雷剑匣', null, true], ['jade_thunder_chime', '青霄引雷磬', null, true]] },
  { id: 'mingwang', name: '不动明王', archetype: 'universal', wave: 32, stat: 'swordDamage', value: 1.14,
    bonuses: ['每十二息结成二成半气血的盾。', '护盾反伤增强，破盾时金刚伏魔震。'],
    pieces: [['mingwang_staff', '伏魔禅杖', 'retaliation'], ['mingwang_armor', '明王金身甲', 'kill_shield'], ['mingwang_pagoda', '不动琉璃塔', 'pulse'], ['moon_bell', '霜月铃', null, true]] },
  { id: 'danhuo', name: '丹火焚天', archetype: 'thunder', wave: 37, stat: 'ultimateDamageMultiplier', value: 1.16,
    bonuses: ['异火为剑击注入灼烧、回神或毒伤。', '战备丹可免耗，暴击引爆火莲。'],
    pieces: [['danhuo_fan', '焚天羽扇', 'ember'], ['danhuo_robe', '火浣霞衣', 'frost'], ['sun_furnace', '赤阳宝鼎', null, true], ['danhuo_beads', '莲心火珠', 'toxin_focus']] },
  { id: 'tianji', name: '天机富甲', archetype: 'universal', wave: 42, stat: 'dropRateMultiplier', value: 1.08,
    bonuses: ['灵石和图鉴转化为战力。', '斩敌落灵石雨，黑市奇货概率提高。'],
    pieces: [['tianji_sword', '问钱宝剑', 'stone_rain'], ['tianji_robe', '金缕法衣', 'siphon'], ['ink_lantern', '照夜玄灯', null, true], ['tianji_coin', '通宝古钱', 'kill_shield']] },
  { id: 'shennian', name: '神念御灵', archetype: 'sword', wave: 48, stat: 'spiritPerSec', value: 1.13,
    bonuses: ['神识增强对高手的伤害与分身速率。', '剑傀分身周期出剑。'],
    pieces: [['shennian_sword', '御灵飞锋', 'sword_echo'], ['shennian_armor', '百念法衣', 'siphon'], ['wandering_seal', '巡天道印', null, true], ['shennian_mask', '神傀面', 'puppet']] },
  { id: 'taixu', name: '太虚星辰', archetype: 'formation', wave: 66, stat: 'caveLaserDps', value: 1.18,
    bonuses: ['星宿威力提高三成半，神通积蓄加快。', '神通冻弹两息并斩杀低血线目标。'],
    pieces: [['taixu_blade', '太虚斩辰剑', 'execution'], ['dusk_brocade', '归墟霞绫', null, true], ['star_palace', '周天星宿盘', 'chain', true], ['taixu_orbit', '天心环', 'frost']] },
] as const satisfies readonly SetDefinition[];

export type GearSetId = typeof GEAR_SETS[number]['id'];

export const GEAR_SET_PIECES = GEAR_SETS.flatMap((set) => (set.pieces as SetPieces)
  .map(([id, name, effect, existing], index) => ({
    id, name, effect, existing, slot: RELIC_SLOTS[index], setId: set.id, stat: set.stat, value: set.value,
    wave: set.wave + index * 2, archetype: set.archetype,
  })));
