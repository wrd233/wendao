import type { RtsAi, RtsDoctrineId, RtsMap, RtsRivalSectId, RtsRoot, RtsTrait } from './sectRts';
import type { CurioId } from './curios';
import { defineRtsMap, rtsZone as z } from './sectRtsMaps';

export const RIVAL_RTS_MAPS = {
  chixiao_1: defineRtsMap({ ai: 'rusher', duration: 210,
    rows: ['c . c . . c . c', '. c . f . c . .', 'c . c+!:home . c- . c-!:enemy .', '. c . p . c . c', 'c . . c . . c .'],
    crosses: ['00-11-20-31-40', '02-home-33-43', '05-15-24-35-46', '07-enemy-37', '13-24', 'home-24', '15-enemy', '02-15', '33-24'],
    zones: [z('fire_vein', 98, 62, 65, 55)] }),
  chixiao_2: defineRtsMap({ ai: 'rusher', duration: 210,
    rows: ['c . s . f . c c', '. t . f . c- . c', 'c+!:home c . . f c- . c-!:enemy', '. c . f . c . c', 'c . c . . t . c'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '04-15-24-35-45', '06-17-enemy-37-47', '07-enemy', '13-24', '33-35'],
    zones: [z('fire_vein', 110, 63, 65, 48)] }),
  chixiao_3: defineRtsMap({ ai: 'rusher', duration: 240, surges: ['spring'],
    rows: ['c c . t . f c c', 'c . c . c-!:north . c .', 'c+!:home c p s:spring f . c- .', '. c . f . c-!:south . c', 'c . c . t c . c'],
    crosses: ['00-10-home-31-40', '01-12-21-33-42', '03-north-spring-south-44', '05-16-26-37-47', '07-16', '24-45', '12-spring-31', 'north-26-south'],
    zones: [z('fire_vein', 120, 54, 53, 49)] }),
  houtu_1: defineRtsMap({ ai: 'turtle', duration: 210,
    rows: ['c . p . t . c .', '. s . . c . . c', 'c+!:home c . p2 . t . c-!:enemy', '. c . . t . c .', 'c . p . c . s .'],
    crosses: ['00-11-home-31-40', '02-23-42', '04-14-25-34-44', '06-17-enemy-36-46', '14-23-34'],
    bridges: ['02-04', '21-23', '42-44'] }),
  houtu_2: defineRtsMap({ ai: 'turtle', duration: 210,
    rows: ['c c s . t . c c', '. c . t . t- . c', 'c+!:home c . p . t- . c-!:enemy', '. c . t . t- . c', 'c . f . c . s .'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '04-15-23-35-44', '06-17-enemy-37-46', '07-enemy', '13-25-33', '15-enemy-35'],
    bridges: ['13-15', '23-25', '33-35'] }),
  houtu_3: defineRtsMap({ ai: 'turtle', duration: 240,
    rows: ['c c . p . t . c', 'c . t . t-2:slayer . f .', 'c+!:home c . p2 t-2 p-2!:enemy c- .', 'c . t . t- . s c', 'c c . p . f c c'],
    crosses: ['00-10-home-30-41', '01-12-21-32-43', '03-slayer-23-34-45', '05-16-enemy-36-47', '07-16-26-37', 'slayer-24-34', '12-23-32', '16-24-36'],
    bridges: ['12-slayer', '32-34'], holy: { slayer: 'slayer_tower' } }),
  qinglan_1: defineRtsMap({ ai: 'breaker', duration: 210,
    rows: ['c . s . c . f .', '. c . p . c . .', 'c+!:home c . p:spoke . t . c-!:enemy', '. c . f . c . c', 'c . c . s . c .'],
    crosses: ['00-11-home-31-40', '02-13-21', '04-15-25-35-44', '06-enemy-37-46', '31-42-33', '11-spoke-37', '13-spoke-33', 'spoke-15', 'spoke-35', 'spoke-44'],
    bridges: ['11-spoke', '13-spoke', '33-spoke', '15-spoke', '35-spoke', '21-spoke', 'spoke-44'] }),
  qinglan_2: defineRtsMap({ ai: 'breaker', duration: 210,
    rows: ['c c s . f . c c', '. c . f . c- . c', 'c+!:home c . s . p . c-!:enemy', '. c . f . c- . c', 'c . c . f . s .'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '04-15-23-35-44', '06-17-enemy-37-46', '07-enemy', '13-25-33', '23-33', '15-enemy-35'],
    zones: [z('metal_vein', 111, 63, 71, 59)] }),
  qinglan_3: defineRtsMap({ ai: 'breaker', duration: 240,
    rows: ['c c s . c- . p c', 'c . f . t- . c- c', 'c . c+ c+!:home . f-:void c-!:enemy .', 'c . f . t- . c- c', 'c c . s . p c c'],
    crosses: ['00-10-20-30-40', '02-12-22-32-41', '04-14-home-34-43', '06-16-void-36-45', '07-17-enemy-37-47', '14-void-34', '02-home-45', '06-enemy-36', 'home-32'],
    bridges: ['home-void', '12-14', '32-34'], zones: [z('metal_vein', 120, 62, 65, 46)], holy: { void: 'void_forge' } }),
  guichao_1: defineRtsMap({ ai: 'flanker', duration: 210, water: true,
    rows: ['c . c . . s . c', '. c . p . s- . c', 'c+!:home c . s . c- . c-!:enemy', '. c . p . s . c', 'c . f . . c . .'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '05-15-23-35-45', '07-17-enemy-37', '15-25-35'],
    bridges: ['13-15', '21-23', '33-35'], zones: [z('frost_mist', 124, 64, 60, 52)] }),
  guichao_2: defineRtsMap({ ai: 'flanker', duration: 210, water: true, tides: true,
    rows: ['c . s . p . c c', '. c . t . s- . c', 'c+!:home c . s . p c- c-!:enemy', '. c . f . s- . c', 'c . s . c . c c'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '04-15-23-35-44', '06-17-enemy-37-46', '07-enemy-47', '15-26-35', '25-35'],
    bridges: ['02-04', '13-15', '23-25', '33-35'], zones: [z('frost_mist', 121, 63, 64, 55)] }),
  guichao_3: defineRtsMap({ ai: 'flanker', duration: 240, water: true,
    rows: ['c c s s . p . c', 'c . s . p s- . c', 'c+!:home c . s . s- . c-!:enemy', 'c . p . s- . t c', 'c c . f . c c c'],
    crosses: ['00-10-home-30-40', '01-12-21-32-41', '03-14-23-34-43', '05-15-25-36-45', '07-17-enemy-37-47', '15-enemy-34', '12-23-32', '25-37'],
    bridges: ['12-14', '23-25', '32-34'], zones: [z('frost_mist', 119, 63, 75, 55)] }),
  yaowang_1: defineRtsMap({ ai: 'attrition', duration: 210,
    rows: ['c . p . c . c .', '. c . f . c- . c', 'c+!:home c . s . c- . c-!:enemy', '. c . p . c- . c', 'c . f . . c . .'],
    crosses: ['00-11-home-31-40', '02-13-21-33-42', '04-15-23-35-45', '06-17-enemy-37', '06-15', '25-37'],
    zones: [z('fertile_soil', 150, 62, 46, 56)] }),
  yaowang_2: defineRtsMap({ ai: 'attrition', duration: 210, surges: ['northSpring', 'southSpring'],
    rows: ['c c . s:northSpring . c . c', '. c . f . c- . c', 'c+!:home c . p . c- c- c-!:enemy', '. c . t . c- . c', 'c c . s:southSpring . f . c'],
    crosses: ['00-11-home-31-40', '01-21-41', 'northSpring-13-23-33-southSpring', '05-15-25-35-45', '07-17-enemy-37-47', '15-26-35', '13-25-33'],
    zones: [z('fertile_soil', 149, 63, 47, 55)] }),
  yaowang_3: defineRtsMap({ ai: 'attrition', duration: 240, surges: ['spring', 'well'],
    rows: ['c c c s:spring . c- c-!:north c', 'c . t . f . c- .', 'c+!:home c . s:well . c-3:imperial c- c-!:enemy', '. c . p . c- . c', 'c c . c c f . c'],
    crosses: ['00-10-home-31-40', '01-12-21-33-41', 'spring-14-well-45', '05-imperial-35', 'north-16-26-37-47', '07-enemy', 'imperial-enemy', '14-35', '33-35', '21-43'],
    holy: { imperial: 'imperial_camp' }, zones: [z('fertile_soil', 145, 62, 52, 58)] }),
  youming_1: defineRtsMap({ ai: 'flanker', duration: 210,
    rows: ['c . o:a . f . c c', '. c . p . o:b . c', 'c+!:home c . s . t . c-!:enemy', '. c . o:d . f . c', 'c . c . o:e . c .'],
    crosses: ['00-11-home-31-40', 'a-13-21-d-42', '04-b-23-35-e', '06-17-enemy-37-46', '07-enemy', 'b-25-35'],
    bridges: ['13-b', '21-23', 'd-35'], portals: [['a', '35'], ['b', 'home'], ['d', '04'], ['e', '25']] }),
  youming_2: defineRtsMap({ ai: 'flanker', duration: 210,
    rows: ['c c c o:a . f . c', 'c . c . p . c- .', 'c+!:home c . s . o:b . c-!:enemy', 'c . f . p . o:d c', 'c c . o:e . f . c'],
    crosses: ['00-10-home-30-40', '01-12-21-32-41', 'a-14-23-34-e', '05-16-b-d-45', '07-16-enemy-37-47', '14-b', '23-e', 'd-47'],
    nests: [{ id: 'upperNest', x: 92, y: 31 }, { id: 'lowerNest', x: 109, y: 93 }],
    portals: [['a', '45'], ['b', '32'], ['d', 'e', true], ['e', 'a']] }),
  youming_3: defineRtsMap({ ai: 'flanker', duration: 240,
    rows: ['c c c o:a . s . c-!:enemy', 'c . t . c . c- c', 'c+!:home c . p . o:b c- c', 'c . f . o:d . f c', 'c c . o:e c*!:rival . c* c'],
    crosses: ['00-10-home-30-40', '01-12-21-32-41', 'a-14-23-d-e', '05-16-b-36-rival', 'enemy-17-27-37-47', '26-46', '14-b-d', '21-23-32'],
    portals: [['a', 'b', true], ['d', 'e', true], ['b', 'e']], zones: [z('thunder_ridge', 113, 66, 47, 54)] }),
  taixuan_1: defineRtsMap({ ai: 'turtle', duration: 210, surges: ['spring'],
    rows: ['c c t . p . s c', 'c . c . t . c- .', 'c+!:home c . s:spring p . t- c-!:enemy', '. c . f . p . c', 'c . t . c . f .'],
    crosses: ['00-10-home-31-40', '02-12-21-33-42', '04-14-spring-35-44', '06-16-26-37-46', '07-enemy', '14-24-35', '12-spring'],
    bridges: ['02-04', 'spring-24', '33-35'] }),
  taixuan_2: defineRtsMap({ ai: 'breaker', duration: 210,
    rows: ['c c . f . p . c', 'c . c . s . c- c', 'c+!:home c . s . t-2:slayer f-:void c-!:enemy', 'c . f . t . c c', 'c c c p . s . c'],
    crosses: ['00-10-home-30-40', '01-12-21-32-41', '03-14-23-34-43', '05-16-slayer-36-45', '07-17-enemy-37-47', 'void-36', '14-slayer-34', '23-32'],
    zones: [z('fire_vein', 70, 33), z('frost_mist', 140, 92), z('metal_vein', 132, 37), z('fertile_soil', 42, 96), z('thunder_ridge', 98, 62, 25, 24)],
    holy: { slayer: 'slayer_tower', void: 'void_forge' } }),
  taixuan_3: defineRtsMap({ ai: 'breaker', duration: 240, water: true, tides: true, surges: ['spring'],
    rows: ['c c c o:a . p c- c-3!:enemy', 'c . c . f-:void . t-2:slayer c', 'c+3!:home c . s:spring . o:b c- c', 'c . f . p . o:d c', 'c c c o:e c*!:rival . c* c'],
    crosses: ['00-10-home-30-40', '01-12-21-32-41', 'a-void-spring-34-e', '05-slayer-b-d-rival', 'enemy-17-27-37-47', '26-46', 'void-b', 'spring-b', '32-34'],
    bridges: ['12-void', 'spring-b', '34-d'], portals: [['a', 'e', true], ['b', 'd', true], ['e', 'b']],
    holy: { slayer: 'slayer_tower', void: 'void_forge' } }),
} satisfies Record<string, RtsMap>;

export type RtsRivalStageId = keyof typeof RIVAL_RTS_MAPS;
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
      return { mapId, name, daoTier, ai: RIVAL_RTS_MAPS[mapId].defaultAi, doctrine: profile.doctrine,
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
