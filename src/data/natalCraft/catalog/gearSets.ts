// Editable master: schema and traditional displayed values.
import type { ArchetypeTag } from '../../../types/game';
import type { StatId } from '../../../types/modifiers';

export const RELIC_SLOTS = ['weapon', 'armor', 'artifact', 'ornament'] as const;
export const EQUIPMENT_SLOTS = [...RELIC_SLOTS, 'natal'] as const;
export type RelicSlot = typeof RELIC_SLOTS[number];
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export type EquippedBySlot = Record<EquipmentSlot, string | null>;

export const LEGENDARY_EFFECTS = {
  execution: '直接斩杀血量低于 10% 的敌人。',
  frost: '放大招（神通）时冻结敌方弹幕。',
  retaliation: '受击时反震周围近身敌人。',
  ember: '飞剑附带异火灼烧伤害。',
  toxin: '飞剑附带剧毒，伤害随毒修加成放大。',
  puppet: '剑傀定期自动出剑攻击。',
  chain: '星轨光束自动折射攻击附近敌人。',
  red_dash: '闪避后下一剑必定打出红暴。',
  kill_shield: '击杀敌人叠加护盾。',
  toxin_focus: '毒伤命中时回复神通怒气。',
  siphon: '命中敌人回复护体气血。',
  thunder_echo: '每隔几秒自动落雷劈敌。',
  stone_rain: '击杀妖兽额外掉落灵石。',
  pulse: '每隔几秒自动张开护盾。',
  sword_echo: '首次剑击附带破甲追斩。',
  rage: '加快神通怒气积攒速度。',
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
  { id: 'qingming', name: '青冥剑套', archetype: 'sword', wave: 12, stat: 'swordDamage', value: 1.10,
    bonuses: ['暴击时追加一道剑影追击。', '放大招后 8 秒内人剑合一，飞剑全贯穿。'],
    pieces: [['cloud_sword', '冰霜流云剑', null, true], ['qingming_robe', '青冥剑衣', 'sword_echo'], ['qingming_case', '青冥剑匣', 'execution'], ['qingming_mark', '青冥剑佩', 'red_dash']] },
  { id: 'jiuyou', name: '九幽万毒套', archetype: 'poison', wave: 17, stat: 'poisonDamageMultiplier', value: 1.14,
    bonuses: ['毒伤附带破甲效果。', '毒伤可以暴击，每 3 秒召唤一次毒虫群。'],
    pieces: [['jiuyou_blade', '万毒短刺', 'toxin'], ['jiuyou_robe', '毒蝉法衣', 'toxin_focus'], ['venom_gourd', '万毒葫芦', null, true], ['spider_ring', '毒蝎指环', null, true]] },
  { id: 'zhoutian', name: '周天星阵套', archetype: 'formation', wave: 22, stat: 'caveLaserDps', value: 1.16,
    bonuses: ['洞府每激活 1 个阵法，独立增伤 +12%。', '星轨光束自动折射攻击其他敌人。'],
    pieces: [['zhoutian_ruler', '星阵量天尺', 'chain'], ['zhoutian_robe', '星辰法衣', 'pulse'], ['star_cannon', '聚灵星阵盘', null, true], ['zhoutian_beads', '聚星佛珠', 'rage']] },
  { id: 'jiuxiao', name: '九霄天雷套', archetype: 'thunder', wave: 27, stat: 'thunderDamageMultiplier', value: 1.18,
    bonuses: ['闪避后在原地留下一道落雷。', '每触发 6 次落雷，额外降下一次小天劫。'],
    pieces: [['jiuxiao_spear', '镇雷长枪', 'thunder_echo'], ['jiuxiao_armor', '紫霄雷甲', 'retaliation'], ['thunder_box', '蓄雷剑匣', null, true], ['jade_thunder_chime', '青雷玉佩', null, true]] },
  { id: 'mingwang', name: '金刚护体套', archetype: 'universal', wave: 32, stat: 'swordDamage', value: 1.14,
    bonuses: ['每 12 秒获得 25% 最大气血的护盾。', '护盾反伤提高，破盾时震退并重创周围敌人。'],
    pieces: [['mingwang_staff', '伏魔禅杖', 'retaliation'], ['mingwang_armor', '金刚护甲', 'kill_shield'], ['mingwang_pagoda', '琉璃宝塔', 'pulse'], ['moon_bell', '霜月灵铃', null, true]] },
  { id: 'danhuo', name: '异火焚天套', archetype: 'thunder', wave: 37, stat: 'ultimateDamageMultiplier', value: 1.16,
    bonuses: ['飞剑继承当前异火特效（灼烧、回神识或附毒）。', '战备丹有概率免消耗，暴击引爆火莲。'],
    pieces: [['danhuo_fan', '烈火羽扇', 'ember'], ['danhuo_robe', '烈火法衣', 'frost'], ['sun_furnace', '赤阳丹鼎', null, true], ['danhuo_beads', '火莲念珠', 'toxin_focus']] },
  { id: 'tianji', name: '天机招财套', archetype: 'universal', wave: 42, stat: 'dropRateMultiplier', value: 1.08,
    bonuses: ['身上的灵石和图鉴数量按比例转为战力。', '击杀敌人下灵石雨，黑市出奇货概率提高。'],
    pieces: [['tianji_sword', '招财灵剑', 'stone_rain'], ['tianji_robe', '金丝法衣', 'siphon'], ['ink_lantern', '招财夜明灯', null, true], ['tianji_coin', '聚宝古钱', 'kill_shield']] },
  { id: 'shennian', name: '神念剑傀套', archetype: 'sword', wave: 48, stat: 'spiritPerSec', value: 1.13,
    bonuses: ['神识越高，打首领/高手越痛，分身干活也越快。', '剑傀分身每隔几秒自动出剑。'],
    pieces: [['shennian_sword', '御灵飞剑', 'sword_echo'], ['shennian_armor', '神念法衣', 'siphon'], ['wandering_seal', '寻宝仙印', null, true], ['shennian_mask', '剑傀面具', 'puppet']] },
  { id: 'taixu', name: '太虚星辰套', archetype: 'formation', wave: 66, stat: 'caveLaserDps', value: 1.18,
    bonuses: ['十二星宿威力 +35%，神通攒怒更快。', '放大招冻结敌方弹幕 2 秒，并斩杀低血量敌人。'],
    pieces: [['taixu_blade', '斩星仙剑', 'execution'], ['dusk_brocade', '仙霞法带', null, true], ['star_palace', '星海大阵盘', 'chain', true], ['taixu_orbit', '星辰灵环', 'frost']] },
] as const satisfies readonly SetDefinition[];

export type GearSetId = typeof GEAR_SETS[number]['id'];

export const GEAR_SET_PIECES = GEAR_SETS.flatMap((set) => (set.pieces as SetPieces)
  .map(([id, name, effect, existing], index) => ({
    id, name, effect, existing, slot: RELIC_SLOTS[index], setId: set.id, stat: set.stat, value: set.value,
    wave: set.wave + index * 2, archetype: set.archetype,
  })));
