import type { SpiritFireId } from './alchemyDepth';
import { realmForce } from './heartDemon';
import type { DuelOpponent } from '../engine/combat/duelPatterns';
import type { ArchetypeTag } from '../types/game';
import type { TreasureItem } from './gacha';

type MasterPrize = Pick<TreasureItem, 'kind' | 'itemId' | 'rarity'> | { kind: 'blueprint'; itemId: string };

export type ArenaTierId = 'ren' | 'di' | 'tian' | 'xian';

export const ARENA_TIERS: ReadonlyArray<{ id: ArenaTierId; name: string; range: string; unlockHint: string }> = [
  { id: 'ren', name: '人榜', range: '15–11席', unlockHint: '筑基初启即可揭榜切磋' },
  { id: 'di', name: '地榜', range: '10–6席', unlockHint: '称雄人榜前二（或胜 4 位人榜）或踏入元婴揭榜' },
  { id: 'tian', name: '天榜', range: '5–1席', unlockHint: '破 3 位地榜强敌或踏入化神揭榜' },
  { id: 'xian', name: '仙榜三绝', range: '上界绝巅', unlockHint: '飞升太初真仙纪元开启' },
];

export type ArenaPactId = 'realm_sync' | 'no_ultimate' | 'one_sword' | 'twin_masters';

export const ARENA_PACTS: ReadonlyArray<{ id: ArenaPactId; name: string; desc: string }> = [
  { id: 'realm_sync', name: '同境压制', desc: '将自身境界与基础面板压至与对手齐平，纯拼构筑与手操。' },
  { id: 'no_ultimate', name: '封禁神通', desc: '禁用空格神通大招，全凭飞剑走位、Q 战技与 E 弹反决胜。' },
  { id: 'one_sword', name: '一剑生死', desc: '双方所有伤害翻倍，容错极窄的极速生死对决。' },
  { id: 'twin_masters', name: '双骄同台', desc: '同榜另一位天骄联手入场 1v2 围攻，弹幕交织！' },
];

export type GauntletBoonId =
  | 'parry_heal'
  | 'quick_skill'
  | 'dodge_phantom'
  | 'low_hp_poise'
  | 'crit_storm'
  | 'vampiric_blade'
  | 'double_counter'
  | 'stagger_execute'
  | 'rage_overflow'
  | 'iron_lotus';

export interface GauntletBoon {
  id: GauntletBoonId;
  name: string;
  tag: string;
  desc: string;
}

export const GAUNTLET_BOONS: readonly GauntletBoon[] = [
  { id: 'parry_heal', name: '借力回春', tag: '续航', desc: 'E 弹反成功回复 20% 气血并额外回怒 20。' },
  { id: 'quick_skill', name: '连招行云', tag: '极速', desc: 'Q 主动战技冷却时间减半（×0.50）。' },
  { id: 'dodge_phantom', name: '残影留锋', tag: '身法', desc: '每次闪避留下一道追踪剑影，斩出 240% 剑伤与破定。' },
  { id: 'low_hp_poise', name: '绝境破岳', tag: '破防', desc: '气血低于 60% 时破定效率翻倍，受击减伤 +15%。' },
  { id: 'crit_storm', name: '暴雷惊鸿', tag: '爆发', desc: '飞剑暴击 35% 概率唤落天雷并充能 8 怒气。' },
  { id: 'vampiric_blade', name: '饮血长锋', tag: '吸血', desc: '飞剑与战技命中回复相当于伤害 4% 的护体气血。' },
  { id: 'double_counter', name: '乘胜追击', tag: '破绽', desc: '极限闪避「破绽」增伤翻倍（×2.2）且延长至 4 秒。' },
  { id: 'stagger_execute', name: '破防绝杀', tag: '处决', desc: '敌方气海失守期间受击伤害 ×3 并延长硬直 1 秒。' },
  { id: 'rage_overflow', name: '怒意滔天', tag: '神通', desc: '怒气自然积蓄 ×2，释放神通后立即返还 25 怒气。' },
  { id: 'iron_lotus', name: '金莲护体', tag: '护盾', desc: '每轮开战凝结 35% 气血金莲盾，破盾震削 20% 定力。' },
];

export const GAUNTLET_BOON_MAP = Object.fromEntries(GAUNTLET_BOONS.map((b) => [b.id, b])) as Record<GauntletBoonId, GauntletBoon>;

interface ArenaMaster extends DuelOpponent {
  title: string;
  tier: ArenaTierId;
  realmIndex: number;
  style: ArchetypeTag;
  reward: { stones: number; tokens: number; prize?: MasterPrize; bonusBlueprint?: string; spiritFire?: SpiritFireId };
}

// One record constructor for every opponent; the optional field mechanics keep
// their original order, identity and native combat data.
function master(name: string, title: string, tier: ArenaTierId, realmIndex: number, style: ArchetypeTag,
  maxHp: number, damage: number, speed: number, preferredRange: number, arenaTheme: DuelOpponent['arenaTheme'],
  patterns: DuelOpponent['patterns'], openingLine: string, awakeningLine: string, reward: ArenaMaster['reward'],
  special?: Pick<DuelOpponent, 'forceAwakening' | 'arenaMechanic'>): Omit<ArenaMaster,'id'> {
  return { name, title, tier, realmIndex, style, maxHp, damage, speed, preferredRange, arenaTheme,
    ...special, patterns, openingLine, awakeningLine, reward };
}

const purse = (stones: number, tokens: number, fixed?: Omit<ArenaMaster['reward'], 'stones' | 'tokens'>) =>
  ({ stones, tokens, ...fixed });

const masters = {
  lu_qingsong: master('陆青松', '听松小剑客', 'ren', 2, 'sword',
    440, 19, 102, 145, 'sword',
    ['blink_slash', 'spiral_barrage', 'orbit_blades', 'sword_rain'],
    '我只出三剑。接得住，再来请教。', '三剑已过，接我听松第四式！',
    purse(520, 2)),
  tang_luoyi: master('唐落衣', '赤砂游侠', 'ren', 2, 'thunder',
    590, 22, 115, 245, 'ember',
    ['hazard_zones', 'spiral_barrage', 'sword_rain', 'expanding_rings'],
    '鞋底沾上赤砂，就别在原地站着。', '风起了，看我把这台子烧到哪头。',
    purse(780, 2)),
  shi_wulei: master('石无垒', '金刚体修', 'ren', 3, 'universal',
    850, 25, 88, 125, 'stone',
    ['golden_reflect', 'quake_slam', 'expanding_rings', 'cross_grid'],
    '你先出剑，我的金钟接得住。', '好剑！现在轮到我撞钟了。',
    purse(1200, 3, { prize: { kind: 'relic', itemId: 'relic_cloud_sword', rarity: 'epic' } })),
  gu_yinpo: master('顾银婆', '五毒姥姥', 'ren', 3, 'poison',
    1170, 34, 96, 285, 'venom',
    ['hazard_zones', 'toxic_tide', 'vortex_pull', 'spiral_barrage'],
    '台上淡紫的水，踩了一回便忘不了。', '我把剩的两坛毒也开了。',
    purse(2400, 3)),
  mo_xuanji: master('墨玄机', '机关傀儡师', 'ren', 4, 'formation',
    1650, 42, 101, 290, 'five_elements',
    ['turret_summon', 'cross_grid', 'mirror_clones', 'safe_eye'],
    '我的傀儡只认阵位。请站稳。', '坏了一架就再起两架，接好了。',
    purse(4200, 4, { bonusBlueprint: 'sword_corridor', prize: { kind: 'blueprint', itemId: 'taiyin_pool' } })),
  shen_zhuyu: master('沈逐雨', '寒江快剑', 'di', 4, 'sword',
    2090, 49, 132, 150, 'sword',
    ['blink_slash', 'orbit_blades', 'sword_rain', 'cross_grid'],
    '寒江的雨比我的剑慢半拍。', '你的脚步还够快，我再试一剑。',
    purse(5600, 4)),
  lei_zhaoheng: master('雷照衡', '掌雷真人', 'di', 5, 'thunder',
    2750, 58, 113, 220, 'thunder',
    ['cross_grid', 'thunder_pillars', 'star_beams', 'quake_slam'],
    '见红线就走，雷到时再走可晚了。', '三重雷阵，落！',
    purse(8500, 5, { spiritFire: 'thunder', prize: { kind: 'technique', itemId: 'tech_thunder_gate', rarity: 'mythic' } })),
  yue_hongqu: master('越红渠', '九幽魔殿护法', 'di', 5, 'poison',
    3450, 67, 120, 185, 'venom',
    ['toxic_tide', 'blink_slash', 'golden_reflect', 'hazard_zones'],
    '你若不怕煞气，就近些说话。', '护心咒解了，看看谁先倒下。',
    purse(11_500, 5)),
  xie_yaojin: master('谢曜金', '覆山武尊', 'di', 6, 'universal',
    4450, 78, 116, 125, 'stone',
    ['quake_slam', 'expanding_rings', 'golden_reflect', 'safe_eye'],
    '我把一座山背上了擂台，你来撼动它。', '此钟响过，力道还会再重三分。',
    purse(17_000, 6, { prize: { kind: 'relic', itemId: 'relic_roaring_sword', rarity: 'mythic' } })),
  ning_jizhen: master('宁寄真', '天枢阵主', 'di', 6, 'formation',
    5550, 90, 120, 285, 'five_elements',
    ['safe_eye', 'turret_summon', 'cross_grid', 'star_beams'],
    '活门就在台上，脚下留心。', '转天枢，换活门！',
    purse(23_000, 6, { prize: { kind: 'blueprint', itemId: 'bagua_furnace' } })),
  ji_xueheng: master('姬雪衡', '北庭剑圣', 'tian', 7, 'sword',
    6950, 104, 144, 155, 'sword',
    ['orbit_blades', 'sword_rain', 'blink_slash', 'mirror_clones'],
    '今日借台一用，试试此剑还有几分锋芒。', '这场值得我用当年那一剑。',
    purse(32_000, 7, { prize: { kind: 'blueprint', itemId: 'sword_tomb' } })),
  rong_huanzhen: master('容还真', '太虚行者', 'tian', 8, 'universal',
    8800, 120, 130, 215, 'void',
    ['mirror_clones', 'vortex_pull', 'safe_eye', 'blink_slash'],
    '我踏的是虚空。你捉得到影子吗？', '我这便舍了虚身，以真身接你。',
    purse(48_000, 8, { prize: { kind: 'technique', itemId: 'tech_taixu_heart', rarity: 'mythic' } })),
  pei_changye: master('裴长夜', '无灯魔君', 'tian', 8, 'poison',
    11_000, 139, 141, 235, 'venom',
    ['toxic_tide', 'vortex_pull', 'mirror_clones', 'hazard_zones'],
    '台边这几盏灯，都要熄在你我开打之前。', '一盏都别留，沉到夜里来。',
    purse(68_000, 9)),
  wen_zhuxing: master('温逐星', '斗极雷君', 'tian', 9, 'thunder',
    14_000, 162, 143, 250, 'astral',
    ['star_beams', 'thunder_pillars', 'cross_grid', 'safe_eye'],
    '天上星宿多，能落脚的阵眼却少。', '斗柄已转，诸雷听令！',
    purse(98_000, 10, { prize: { kind: 'relic', itemId: 'relic_thunder_box', rarity: 'mythic' } })),
  bai_wenshan: master('白问山', '天榜首座 · 隐世散仙', 'tian', 10, 'universal',
    18_500, 192, 150, 205, 'astral',
    ['golden_reflect', 'safe_eye', 'sword_rain', 'star_beams'],
    '山里清静了百年。今日劳你陪我动动手。', '剑意真身显！请再退半步，我要借这整座仙山的灵气！',
    purse(150_000, 12, { bonusBlueprint: 'thunder_hall', prize: { kind: 'blueprint', itemId: 'celestial_observatory' } }), { forceAwakening: true }),
  xian_jianzun: master('谢无涯', '仙榜三绝 · 太初剑尊', 'xian', 11, 'sword',
    26_000, 230, 156, 160, 'sword',
    ['sword_rain', 'orbit_blades', 'mirror_clones', 'blink_slash'],
    '既登太初仙阶，便来试我三万年前那一剑。', '太初剑域开！剑冢诸锋，听吾一斩！',
    purse(260_000, 18), { forceAwakening: true, arenaMechanic: 'sword_graves' }),
  xian_leizu: master('闻天钧', '仙榜三绝 · 九霄雷祖', 'xian', 11, 'thunder',
    32_000, 255, 152, 230, 'thunder',
    ['thunder_pillars', 'star_beams', 'cross_grid', 'safe_eye'],
    '人间雷劫不过儿戏，今日请观九霄本源之雷。', '天钧雷池开，诸天星雷尽落！',
    purse(340_000, 22), { forceAwakening: true, arenaMechanic: 'lightning_rods' }),
  xian_daozhu: master('鸿蒙真君', '仙榜三绝 · 混沌道主', 'xian', 11, 'universal',
    40_000, 280, 158, 210, 'astral',
    ['star_beams', 'vortex_pull', 'golden_reflect', 'safe_eye'],
    '万法归于混沌，你能在这擂台破开几重天道？', '鸿蒙法相现！一剑定纪元！',
    purse(480_000, 28), { forceAwakening: true, arenaMechanic: 'star_eyes' }),
} satisfies Record<string, Omit<ArenaMaster, 'id'>>;

export type MasterId = keyof typeof masters;
const masterEntries = Object.entries(masters);
export const ARENA_MASTERS = masterEntries.map(([id, master]): ArenaMaster & { id: MasterId } => ({
  id: id as MasterId, ...master,
  daoPressureTier: master.tier === 'xian' ? 3 : master.tier === 'tian' && master.realmIndex >= 8 ? 2 : 0,
  maxHp: Math.round(3300 * (master.maxHp / 440) ** .68 * realmForce(master.realmIndex) ** .20 *
    (master.tier === 'xian' ? 5.2 : 1) *
    (master.realmIndex === 5 && master.style === 'thunder' ? 1.24 : master.realmIndex === 4 && master.style === 'formation' ? 1.16 : 1)),
  damage: Math.round(12.2 * (master.damage / 19) ** .78 * realmForce(master.realmIndex) ** .025 *
    (master.arenaTheme === 'venom' ? .83 : master.tier === 'xian' ? .74 : 1)),
}));
export const MORTAL_MASTERS = ARENA_MASTERS.filter((m) => m.tier !== 'xian');
export const XIAN_MASTERS = ARENA_MASTERS.filter((m) => m.tier === 'xian');
export const ARENA_MASTER_MAP = Object.fromEntries(ARENA_MASTERS.map((master) => [master.id, master])) as
  Record<MasterId, (typeof ARENA_MASTERS)[number]>;
export const ARENA_UNLOCK_REALM = 2;
export const PRESTIGE_PER_MASTER = 12;

export const ARENA_GAUNTLET = { length: 5, healFraction: .22, unlockRealm: 4 } as const;

export function arenaGauntletOpponents(realm: number, count = ARENA_GAUNTLET.length) {
  const pool = MORTAL_MASTERS;
  const match = pool.findIndex((master) => master.realmIndex >= realm);
  const start = match < 0 ? Math.max(0, pool.length - count) : Math.max(0, Math.min(pool.length - count, match - 1));
  return pool.slice(start, start + count);
}
