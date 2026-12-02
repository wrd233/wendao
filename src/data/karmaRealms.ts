import { scalingChallenger } from './heartDemon';
import type { DuelOpponent } from '../engine/combat/duelPatterns';
import type { GameState } from '../types/game';

export type DaoPressureTier = 0 | 1 | 2 | 3;
export const DAO_PRESSURE_REQUIREMENTS = [0, 1, 2.5, 4] as const;
export const MAX_CALAMITY_LEVEL = 9;

const realms = {
  sword_abyss: {
    name: '太古剑冢深渊', condition: '天生剑胎，或穿齐青冥剑君四件法宝。',
    reward: '本命位法宝效能额外 +20%，视为淬锋 +2。首破获得剑魄星核。',
    opponent: { ...scalingChallenger('karma-sword_abyss', '残魂剑尊', '太古剑冢深渊', 10, ['blink_slash', 'orbit_blades', 'sword_rain', 'mirror_clones']),
      arenaTheme: 'sword', arenaMechanic: 'sword_graves',
      forceAwakening: true, daoPressureTier: 1, openingLine: '听过这无主之剑的鸣声么？且来试锋。', awakeningLine: '剑冢诸剑，借我半息锋芒！' },
  },
  venom_chasm: {
    name: '九幽万毒渊', condition: '万毒圣体，或穿九幽万蛊两件并引燃幽冥毒火。',
    reward: '异火丹劫的仙品率翻倍，战备神丹药效永久 +35%。',
    opponent: { ...scalingChallenger('karma-venom_chasm', '守渊毒蛟', '九幽万毒渊', 13, ['toxic_tide', 'hazard_zones', 'vortex_pull', 'spiral_barrage']),
      arenaTheme: 'venom', arenaMechanic: 'venom_pools',
      forceAwakening: true, daoPressureTier: 1, openingLine: '渊底的毒还温着。你也想留下么？', awakeningLine: '九泉俱沸，万毒归潮！' },
  },
  five_ruins: {
    name: '五行归墟秘境', condition: '先天五行灵体，或完成逆行五行试炼。',
    reward: '永久多一枚先天地眼，多格奇观向外共鸣额外 +25%。',
    opponent: { ...scalingChallenger('karma-five_ruins', '归墟阵灵', '五行归墟秘境', 15, ['safe_eye', 'turret_summon', 'vortex_pull', 'expanding_rings']),
      arenaTheme: 'five_elements', arenaMechanic: 'five_nodes',
      forceAwakening: true, daoPressureTier: 1, openingLine: '五气各归其位。来者，报上你的阵眼。', awakeningLine: '生克易位，万象归墟！' },
  },
  thunder_pool: {
    name: '九霄雷池秘境', condition: '雷劫道体，或穿九霄镇雷两件并持有一件已淬铭法宝。',
    reward: '万象神铭出率翻倍，天劫铭文强度永久 +25%。',
    opponent: { ...scalingChallenger('karma-thunder_pool', '雷池天将', '九霄雷池秘境', 20, ['thunder_pillars', 'cross_grid', 'quake_slam', 'safe_eye']),
      arenaTheme: 'thunder', arenaMechanic: 'lightning_rods',
      forceAwakening: true, daoPressureTier: 1, openingLine: '雷池无岸。行至此处，便接我一记天雷。', awakeningLine: '九霄雷部，听令落印！' },
  },
  astral_palace: {
    name: '星穹太初古殿', condition: '至少历经两世轮回，本世点亮至少三座上古星宿。',
    reward: '星宿常驻席位永久 +1，悟道点上限永久 +12。',
    opponent: { ...scalingChallenger('karma-astral_palace', '司星古尊', '星穹太初古殿', 42, ['star_beams', 'safe_eye', 'mirror_clones', 'expanding_rings']),
      arenaTheme: 'astral', arenaMechanic: 'star_eyes',
      forceAwakening: true, daoPressureTier: 2, openingLine: '两世星图熄而复明。我记得你的命星。', awakeningLine: '群星归位，太初重现！' },
  },
} satisfies Record<string, { name: string; condition: string; reward: string; opponent: DuelOpponent }>;

export type KarmaRealmId = keyof typeof realms;
export const KARMA_REALM_MAP = realms;
export const KARMA_REALMS = Object.entries(realms).map(([id, realm]) => ({ ...realm, id: id as KarmaRealmId }));

export const hasKarmaClear = (state: Pick<GameState, 'clearedKarmaRealms'>, id: KarmaRealmId) => state.clearedKarmaRealms.includes(id);
