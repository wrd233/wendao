import type { RtsAi, RtsDoctrineId, RtsRivalSectId, RtsRoot, RtsTrait } from './sectRts';
import type { CurioId } from './curios';

// The world needs opponents and their tactics before it needs battlefield geometry.
export const RIVAL_AI = {
  chixiao_1: 'rusher',
  chixiao_2: 'rusher',
  chixiao_3: 'rusher',
  houtu_1: 'turtle',
  houtu_2: 'turtle',
  houtu_3: 'turtle',
  qinglan_1: 'breaker',
  qinglan_2: 'breaker',
  qinglan_3: 'breaker',
  guichao_1: 'flanker',
  guichao_2: 'flanker',
  guichao_3: 'flanker',
  yaowang_1: 'attrition',
  yaowang_2: 'attrition',
  yaowang_3: 'attrition',
  youming_1: 'flanker',
  youming_2: 'flanker',
  youming_3: 'flanker',
  taixuan_1: 'turtle',
  taixuan_2: 'breaker',
  taixuan_3: 'breaker',
} as const satisfies Record<string, RtsAi>;
export type RtsRivalStageId = keyof typeof RIVAL_AI;
export interface RtsRivalStage {
  mapId: RtsRivalStageId;
  name: string;
  daoTier: number;
  ai: RtsAi;
  doctrine: RtsDoctrineId;
  deputyRoot: RtsRoot | null;
  rewards: { faith: number; stones: number };
}
export interface RtsRivalSect {
  id: RtsRivalSectId;
  name: string;
  commander: string;
  title: string;
  color: string;
  root: RtsRoot;
  doctrine: RtsDoctrineId;
  trait: RtsTrait;
  lore: string;
  opening: string;
  seal: string;
  defeat: string;
  advice: string;
  stages: RtsRivalStage[];
  rewards: { points: number; curio: CurioId };
}
type RivalProfile = Omit<RtsRivalSect, 'stages' | 'rewards'>;
function rival(profile: RivalProfile, stages: readonly [string, number][], curio: CurioId): RtsRivalSect {
  return {
    ...profile, rewards: { points: 2, curio },
    stages: stages.map(([name, daoTier], index) => {
      const mapId = `${profile.id}_${index + 1}` as RtsRivalStageId;
      return { mapId, name, daoTier, ai: RIVAL_AI[mapId], doctrine: profile.doctrine,
        deputyRoot: daoTier >= 5 ? profile.root : null,
        rewards: { faith: 200 * (index + 1) + 80 * daoTier, stones: 350 * (index + 1) + 120 * daoTier } };
    }),
  };
}

export const RIVALS = [
  rival({ id: 'chixiao', name: '赤霄剑宗', commander: '谢焚天', title: '赤霄炎君', color: '#f48e79', root: 'fire', doctrine: 'blitz', trait: 'thunder_child',
    lore: '盘踞南疆火脉三百载，宗门上下崇尚“先发夺势、片刻焚营”，最鄙夷龟缩囤兵的慢修之辈。',
    opening: '筑高墙、囤慢兵？待本座赤霄剑火踏平你的前营，看你拿什么守！', seal: '赤霄战旗起——全军焚城！',
    defeat: '好快的手腕……今日竟叫你抢了先机，来日南疆再会！', advice: '先护前哨，等火道上的双路快兵折损后再升营。' },
  [['赤霄外门 · 燎原前哨', 2], ['赤霄内阵 · 焚风双炉谷', 3], ['赤霄祖殿 · 烈焰焚天殿', 5]], 'vein_globe'),
  rival({ id: 'houtu', name: '厚土重山阁', commander: '岳千仞', title: '镇岳阁主', color: '#d9a95b', root: 'earth', doctrine: 'fortress', trait: 'steady_hand',
    lore: '西岳千年大派，擅铸重关剑阁、以静制动，凡叩山轻进者多撞得头破血流。',
    opening: '我重山阁百年阵基，任你千军来冲，不过以卵击石！', seal: '山河镇岳——寸土不让！',
    defeat: '竟能破我连环剑阁……此子破阵之法，老夫记下了。', advice: '先用破甲停塔，随即沿两翼合军拆关。' },
  [['重山外门 · 盘石三关', 2], ['重山内阵 · 剑阁连星阵', 4], ['重山祖殿 · 不动镇岳殿', 6]], 'sect_compass'),
  rival({ id: 'qinglan', name: '青岚剑宗', commander: '沈孤鸿', title: '青岚剑首', color: '#e8d49c', root: 'metal', doctrine: 'flank', trait: 'blade_bone',
    lore: '九州第一正统剑派，门徒御剑分进合击、分毫不差，擅长于电光火石间多路齐发斩断敌脉。',
    opening: '单路孤军何堪一击？且看我青岚万剑如何四面合围！', seal: '万剑天幕——合锋斩阵！',
    defeat: '剑势竟被你拆得支离破碎……痛快，不愧是一代宗主！', advice: '用冰封错开来军的抵达时间，再夺庚金炉。' },
  [['青岚外门 · 七星剑桥', 3], ['青岚内阵 · 庚金铸剑坪', 4], ['青岚祖殿 · 万剑悬崖殿', 6]], 'vein_globe'),
  rival({ id: 'guichao', name: '归潮山庄', commander: '苏寒衣', title: '听澜庄主', color: '#7cc7e8', root: 'water', doctrine: 'arcane', trait: 'river_heart',
    lore: '东海隐世仙庄，控潮汐、御玄冰，极擅借香火神坛与地利反复拖垮对手攻势。',
    opening: '潮生潮落皆在我掌中，你每迈一步，皆入玄冰死局。', seal: '玄溟禁域——万里封潮！',
    defeat: '潮汐竟未能困住你的军势……东海灵脉，愿闻君命。', advice: '趁退潮先抢神坛，分开渡江以免被一印冻住。' },
  [['归潮外门 · 寒洲四坛', 3], ['归潮内阵 · 潮汐冰渡', 5], ['归潮祖殿 · 沧澜水府殿', 6]], 'incense_tablet'),
  rival({ id: 'yaowang', name: '青木药王谷', commander: '柳春归', title: '青囊谷主', color: '#7cd69f', root: 'wood', doctrine: 'bloom', trait: 'plant_tender',
    lore: '南林药修大宗，谷中灵植蔽日、弟子生息不止，一旦放任其站稳脚跟，便成铺天盖地的无尽兵潮。',
    opening: '野火烧不尽，春风吹又生。且看你的锋芒先钝，还是我谷中兵潮先竭！', seal: '青木祖林——枯荣逆转！',
    defeat: '连根拔起、不留喘息之机……你倒真懂如何克制我药王谷。', advice: '压住沃土营和灵泉，切断后排向前线的补给。' },
  [['药王外门 · 百草深涧', 2], ['药王内阵 · 双泉灵林', 4], ['药王祖殿 · 枯荣万生殿', 6]], 'ancestral_focus'),
  rival({ id: 'youming', name: '幽冥鬼宗', commander: '厉无咎', title: '幽冥判官', color: '#c49bff', root: 'water', doctrine: 'arcane', trait: 'wanderer',
    lore: '行走于阴阳裂隙之间的诡道大宗，从不正面硬撼，专爱借虚空古阵偷袭腹地、在乱局中渔翁得利。',
    opening: '正面重兵严阵以待？呵呵，回头看看你的祖庭罢！', seal: '幽冥借道——鬼影袭心！',
    defeat: '桀桀，竟连我的虚空暗道都算死……有趣，太有趣了！', advice: '看守通往祖庭的阵眼，留一队机动兵防妖巢。' },
  [['幽冥外门 · 鬼渡迷津', 4], ['幽冥内阵 · 蚀骨妖窟', 5], ['幽冥祖殿 · 三途黄泉殿', 6]], 'sect_compass'),
  rival({ id: 'taixuan', name: '太玄祖庭', commander: '闻人太虚', title: '太玄仙尊', color: '#f6cd86', root: 'metal', doctrine: 'flank', trait: 'spirit_eye',
    lore: '上古传续至今的九州共主仙庭，囊括五行兵法与上古大阵，唯宗道登峰造极者方有资格叩其南天门。',
    opening: '能踏至太玄阶前，足见道心。今日便以万宗祖法，称一称你的斤两！', seal: '太玄天域——万宗俯首！',
    defeat: '长江后浪推前浪……自今日起，九州宗道尊位，归你所有！', advice: '绕开开局金钟，先夺灵泉，等万宗号令过去再攻祖殿。' },
  [['太玄外门 · 南天问剑阶', 5], ['太玄内阵 · 五行演道台', 6], ['太玄祖殿 · 万宗朝圣殿', 7]], 'ancestral_focus'),
] as const;

export const RIVAL_BY_ID = Object.fromEntries(RIVALS.map((profile) => [profile.id, profile])) as Record<RtsRivalSectId, RtsRivalSect>;
export const RIVAL_STAGE_BY_ID = Object.fromEntries(RIVALS.flatMap((profile) =>
  profile.stages.map((stage) => [stage.mapId, { profile, stage }]))) as Record<RtsRivalStageId, { profile: RtsRivalSect; stage: RtsRivalStage }>;

export const VEIN_RTS_OPPONENTS = {
  jade_spring: ['chixiao', 1], ember_valley: ['chixiao', 1], bamboo_glen: ['yaowang', 2], misty_ford: ['guichao', 2],
  dragon_crown: ['houtu', 2], eastern_tide: ['guichao', 3], western_gold: ['qinglan', 3], vermilion_steppe: ['chixiao', 3],
  cloud_seat: ['guichao', 4], thunder_ridge: ['houtu', 4], nine_horizons: ['youming', 5], emerald_abyss: ['yaowang', 5],
  broken_tide: ['chixiao', 5, 'youming'], sword_grave_rift: ['qinglan', 6], nether_crossroads: ['youming', 6, 'houtu'], taixuan_apex: ['taixuan', 7],
} as const satisfies Record<string, readonly [RtsRivalSectId, number, RtsRivalSectId?]>;
