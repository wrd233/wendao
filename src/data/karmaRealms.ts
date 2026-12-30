import { scalingChallenger } from './heartDemon';
import type { DuelOpponent } from '../engine/combat/duelPatterns';
import type { GameState } from '../types/game';

export type DaoPressureTier = 0 | 1 | 2 | 3;
export const DAO_PRESSURE_REQUIREMENTS = [0, 1, 2.5, 4] as const;
export const MAX_CALAMITY_LEVEL = 9;

const realms = {
  sword_abyss: {
    name: '太古剑冢深渊', condition: '带天生剑胎命格，或穿齐青冥剑套 4 件。',
    reward: '本命法宝加成 +20%（额外视作淬锋 +2）。首通送剑道星核。',
    opponent: { ...scalingChallenger('karma-sword_abyss', '残魂剑尊', '太古剑冢深渊', 10, ['blink_slash', 'orbit_blades', 'sword_rain', 'mirror_clones']),
      arenaTheme: 'sword', arenaMechanic: 'sword_graves',
      forceAwakening: true, daoPressureTier: 1, openingLine: '听过这无主之剑的鸣声么？且来试锋。', awakeningLine: '剑冢诸剑，借我半息锋芒！' },
  },
  venom_chasm: {
    name: '九幽万毒渊', condition: '带万毒圣体命格，或穿九幽万毒套 2 件并装备幽冥毒火。',
    reward: '异火丹劫出仙品概率翻倍，战备丹效果永久 +35%。',
    opponent: { ...scalingChallenger('karma-venom_chasm', '守渊毒蛟', '九幽万毒渊', 13, ['toxic_tide', 'hazard_zones', 'vortex_pull', 'spiral_barrage']),
      arenaTheme: 'venom', arenaMechanic: 'venom_pools',
      forceAwakening: true, daoPressureTier: 1, openingLine: '渊底的毒还温着。你也想留下么？', awakeningLine: '九泉俱沸，万毒归潮！' },
  },
  five_ruins: {
    name: '五行归墟秘境', condition: '带先天五行灵体命格，或完成过逆行五行试炼。',
    reward: '洞府永久多 1 处灵脉地眼，多格奇观向外相生加成 +25%。',
    opponent: { ...scalingChallenger('karma-five_ruins', '归墟阵灵', '五行归墟秘境', 15, ['safe_eye', 'turret_summon', 'vortex_pull', 'expanding_rings']),
      arenaTheme: 'five_elements', arenaMechanic: 'five_nodes',
      forceAwakening: true, daoPressureTier: 1, openingLine: '五气各归其位。来者，报上你的阵眼。', awakeningLine: '生克易位，万象归墟！' },
  },
  thunder_pool: {
    name: '九霄雷池秘境', condition: '带雷劫道体命格，或穿九霄天雷套 2 件且有 1 件带铭文法宝。',
    reward: '万能套装铭文出率翻倍，所有天劫铭文效果永久 +25%。',
    opponent: { ...scalingChallenger('karma-thunder_pool', '雷池天将', '九霄雷池秘境', 20, ['thunder_pillars', 'cross_grid', 'quake_slam', 'safe_eye']),
      arenaTheme: 'thunder', arenaMechanic: 'lightning_rods',
      forceAwakening: true, daoPressureTier: 1, openingLine: '雷池无岸。行至此处，便接我一记天雷。', awakeningLine: '九霄雷部，听令落印！' },
  },
  astral_palace: {
    name: '星穹太初古殿', condition: '至少转生 2 次，且本世点亮至少 3 座十二星宿。',
    reward: '星宿同时激活上限永久 +1，悟道点上限永久 +12。',
    opponent: { ...scalingChallenger('karma-astral_palace', '司星古尊', '星穹太初古殿', 42, ['star_beams', 'safe_eye', 'mirror_clones', 'expanding_rings']),
      arenaTheme: 'astral', arenaMechanic: 'star_eyes',
      forceAwakening: true, daoPressureTier: 2, openingLine: '两世星图熄而复明。我记得你的命星。', awakeningLine: '群星归位，太初重现！' },
  },
} satisfies Record<string, { name: string; condition: string; reward: string; opponent: DuelOpponent }>;

export type KarmaRealmId = keyof typeof realms;
export const KARMA_REALM_MAP = realms;
export const KARMA_REALMS = Object.entries(realms).map(([id, realm]) => ({ ...realm, id: id as KarmaRealmId }));

export const hasKarmaClear = (state: Pick<GameState, 'clearedKarmaRealms'>, id: KarmaRealmId) => state.clearedKarmaRealms.includes(id);
