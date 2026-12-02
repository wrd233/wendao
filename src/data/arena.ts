import type { SpiritFireId } from './alchemyDepth';
import { realmForce } from './heartDemon';
import type { DuelOpponent } from '../engine/combat/duelPatterns';
import type { ArchetypeTag } from '../types/game';
import type { TreasureItem } from './gacha';

type MasterPrize = Pick<TreasureItem, 'kind' | 'itemId' | 'rarity'> | { kind: 'blueprint'; itemId: string };

interface ArenaMaster extends DuelOpponent {
  title: string;
  realmIndex: number;
  style: ArchetypeTag;
  reward: { stones: number; tokens: number; prize?: MasterPrize; bonusBlueprint?: string; spiritFire?: SpiritFireId };
}

const masters = {
  lu_qingsong: {
    name: '陆青松', title: '听松小剑客', realmIndex: 1, style: 'sword',
    maxHp: 440, damage: 19, speed: 102, preferredRange: 145, arenaTheme: 'sword',
    patterns: ['blink_slash', 'spiral_barrage', 'orbit_blades', 'sword_rain'],
    openingLine: '我只出三剑。接得住，再来请教。', awakeningLine: '三剑已过，接我听松第四式！',
    reward: { stones: 450, tokens: 2 },
  },
  tang_luoyi: {
    name: '唐落衣', title: '赤砂游侠', realmIndex: 1, style: 'thunder',
    maxHp: 590, damage: 22, speed: 115, preferredRange: 245, arenaTheme: 'ember',
    patterns: ['hazard_zones', 'spiral_barrage', 'sword_rain', 'expanding_rings'],
    openingLine: '鞋底沾上赤砂，就别在原地站着。', awakeningLine: '风起了，看我把这台子烧到哪头。',
    reward: { stones: 700, tokens: 2 },
  },
  shi_wulei: {
    name: '石无垒', title: '金刚体修', realmIndex: 2, style: 'universal',
    maxHp: 850, damage: 28, speed: 88, preferredRange: 125, arenaTheme: 'stone',
    patterns: ['golden_reflect', 'quake_slam', 'expanding_rings', 'cross_grid'],
    openingLine: '你先出剑，我的金钟接得住。', awakeningLine: '好剑！现在轮到我撞钟了。',
    reward: { stones: 1200, tokens: 3, prize: { kind: 'relic', itemId: 'relic_cloud_sword', rarity: 'epic' } },
  },
  gu_yinpo: {
    name: '顾银婆', title: '五毒姥姥', realmIndex: 3, style: 'poison',
    maxHp: 1170, damage: 34, speed: 96, preferredRange: 285, arenaTheme: 'venom',
    patterns: ['hazard_zones', 'toxic_tide', 'vortex_pull', 'spiral_barrage'],
    openingLine: '台上淡紫的水，踩了一回便忘不了。', awakeningLine: '我把剩的两坛毒也开了。',
    reward: { stones: 2400, tokens: 3 },
  },
  mo_xuanji: {
    name: '墨玄机', title: '机关傀儡师', realmIndex: 4, style: 'formation',
    maxHp: 1650, damage: 42, speed: 101, preferredRange: 290, arenaTheme: 'five_elements',
    patterns: ['turret_summon', 'cross_grid', 'mirror_clones', 'safe_eye'],
    openingLine: '我的傀儡只认阵位。请站稳。', awakeningLine: '坏了一架就再起两架，接好了。',
    reward: { stones: 4200, tokens: 4, bonusBlueprint: 'sword_corridor', prize: { kind: 'blueprint', itemId: 'taiyin_pool' } },
  },
  shen_zhuyu: {
    name: '沈逐雨', title: '寒江快剑', realmIndex: 4, style: 'sword',
    maxHp: 2090, damage: 49, speed: 132, preferredRange: 150, arenaTheme: 'sword',
    patterns: ['blink_slash', 'orbit_blades', 'sword_rain', 'cross_grid'],
    openingLine: '寒江的雨比我的剑慢半拍。', awakeningLine: '你的脚步还够快，我再试一剑。',
    reward: { stones: 5600, tokens: 4 },
  },
  lei_zhaoheng: {
    name: '雷照衡', title: '掌雷真人', realmIndex: 5, style: 'thunder',
    maxHp: 2750, damage: 58, speed: 113, preferredRange: 220, arenaTheme: 'thunder',
    patterns: ['cross_grid', 'thunder_pillars', 'star_beams', 'quake_slam'],
    openingLine: '见红线就走，雷到时再走可晚了。', awakeningLine: '三重雷阵，落！',
    reward: { stones: 8500, tokens: 5, spiritFire: 'thunder', prize: { kind: 'technique', itemId: 'tech_thunder_gate', rarity: 'mythic' } },
  },
  yue_hongqu: {
    name: '越红渠', title: '九幽魔殿护法', realmIndex: 5, style: 'poison',
    maxHp: 3450, damage: 67, speed: 120, preferredRange: 185, arenaTheme: 'venom',
    patterns: ['toxic_tide', 'blink_slash', 'golden_reflect', 'hazard_zones'],
    openingLine: '你若不怕煞气，就近些说话。', awakeningLine: '护心咒解了，看看谁先倒下。',
    reward: { stones: 11_500, tokens: 5 },
  },
  xie_yaojin: {
    name: '谢曜金', title: '覆山武尊', realmIndex: 6, style: 'universal',
    maxHp: 4450, damage: 78, speed: 116, preferredRange: 125, arenaTheme: 'stone',
    patterns: ['quake_slam', 'expanding_rings', 'golden_reflect', 'safe_eye'],
    openingLine: '我把一座山背上了擂台，你来撼动它。', awakeningLine: '此钟响过，力道还会再重三分。',
    reward: { stones: 17_000, tokens: 6, prize: { kind: 'relic', itemId: 'relic_roaring_sword', rarity: 'mythic' } },
  },
  ning_jizhen: {
    name: '宁寄真', title: '天枢阵主', realmIndex: 6, style: 'formation',
    maxHp: 5550, damage: 90, speed: 120, preferredRange: 285, arenaTheme: 'five_elements',
    patterns: ['safe_eye', 'turret_summon', 'cross_grid', 'star_beams'],
    openingLine: '活门就在台上，脚下留心。', awakeningLine: '转天枢，换活门！',
    reward: { stones: 23_000, tokens: 6, prize: { kind: 'blueprint', itemId: 'bagua_furnace' } },
  },
  ji_xueheng: {
    name: '姬雪衡', title: '北庭剑圣', realmIndex: 7, style: 'sword',
    maxHp: 6950, damage: 104, speed: 144, preferredRange: 155, arenaTheme: 'sword',
    patterns: ['orbit_blades', 'sword_rain', 'blink_slash', 'mirror_clones'],
    openingLine: '今日借台一用，试试此剑还有几分锋芒。', awakeningLine: '这场值得我用当年那一剑。',
    reward: { stones: 32_000, tokens: 7, prize: { kind: 'blueprint', itemId: 'sword_tomb' } },
  },
  rong_huanzhen: {
    name: '容还真', title: '太虚行者', realmIndex: 8, style: 'universal',
    maxHp: 8800, damage: 120, speed: 130, preferredRange: 215, arenaTheme: 'void',
    patterns: ['mirror_clones', 'vortex_pull', 'safe_eye', 'blink_slash'],
    openingLine: '我踏的是虚空。你捉得到影子吗？', awakeningLine: '我这便舍了虚身，以真身接你。',
    reward: { stones: 48_000, tokens: 8, prize: { kind: 'technique', itemId: 'tech_taixu_heart', rarity: 'mythic' } },
  },
  pei_changye: {
    name: '裴长夜', title: '无灯魔君', realmIndex: 8, style: 'poison',
    maxHp: 11_000, damage: 139, speed: 141, preferredRange: 235, arenaTheme: 'venom',
    patterns: ['toxic_tide', 'vortex_pull', 'mirror_clones', 'hazard_zones'],
    openingLine: '台边这几盏灯，都要熄在你我开打之前。', awakeningLine: '一盏都别留，沉到夜里来。',
    reward: { stones: 68_000, tokens: 9 },
  },
  wen_zhuxing: {
    name: '温逐星', title: '斗极雷君', realmIndex: 9, style: 'thunder',
    maxHp: 14_000, damage: 162, speed: 143, preferredRange: 250, arenaTheme: 'astral',
    patterns: ['star_beams', 'thunder_pillars', 'cross_grid', 'safe_eye'],
    openingLine: '天上星宿多，能落脚的阵眼却少。', awakeningLine: '斗柄已转，诸雷听令！',
    reward: { stones: 98_000, tokens: 10, prize: { kind: 'relic', itemId: 'relic_thunder_box', rarity: 'mythic' } },
  },
  bai_wenshan: {
    name: '白问山', title: '隐世散仙', realmIndex: 10, style: 'universal',
    maxHp: 18_500, damage: 192, speed: 150, preferredRange: 205, arenaTheme: 'astral',
    patterns: ['golden_reflect', 'safe_eye', 'sword_rain', 'star_beams'],
    openingLine: '山里清静了百年。今日劳你陪我动动手。', awakeningLine: '请再退半步，我要借这半座山的灵气。',
    reward: { stones: 150_000, tokens: 12, bonusBlueprint: 'thunder_hall', prize: { kind: 'blueprint', itemId: 'celestial_observatory' } },
  },
} satisfies Record<string, Omit<ArenaMaster, 'id'>>;

export type MasterId = keyof typeof masters;
const masterEntries = Object.entries(masters);
export const ARENA_MASTERS = masterEntries.map(([id, master], index): ArenaMaster & { id: MasterId } => ({
  id: id as MasterId, ...master,
  daoPressureTier: index >= masterEntries.length - 3 ? 2 : 0,
  maxHp: Math.round(3300 * (master.maxHp / 440) ** .68 * realmForce(master.realmIndex) ** .20 *
    (master.realmIndex === 5 && master.style === 'thunder' ? 1.24 : master.realmIndex === 4 && master.style === 'formation' ? 1.16 : 1)),
  damage: Math.round(12.2 * (master.damage / 19) ** .78 * realmForce(master.realmIndex) ** .025 *
    (master.arenaTheme === 'venom' ? .83 : 1)),
}));
export const ARENA_MASTER_MAP = Object.fromEntries(ARENA_MASTERS.map((master) => [master.id, master])) as
  Record<MasterId, (typeof ARENA_MASTERS)[number]>;
export const ARENA_UNLOCK_REALM = 2;
export const PRESTIGE_PER_MASTER = 12;

export const ARENA_GAUNTLET = { length: 3, healFraction: .30, unlockRealm: 4 } as const;

export function arenaGauntletOpponents(realm: number) {
  const match = ARENA_MASTERS.findIndex((master) => master.realmIndex >= realm);
  const pivot = match < 0 ? ARENA_MASTERS.length - 2 : Math.max(1, Math.min(ARENA_MASTERS.length - 2, match));
  return ARENA_MASTERS.slice(pivot - 1, pivot + 2);
}
