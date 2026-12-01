import type { SceneIntroId } from '../types/game';

export type LoreIcon = 'wind' | 'spark' | 'sword' | 'shield' | 'leaf' | 'grid' | 'flame' | 'gem' |
  'route' | 'people' | 'peak' | 'lightning' | 'star' | 'cycle' | 'gate' | 'scroll';

type LoreStep = readonly [LoreIcon, string];
interface SceneLore {
  name: string;
  verse: string;
  steps: readonly [LoreStep, LoreStep, LoreStep];
}

export const SCENE_LORE: Record<SceneIntroId, SceneLore> = {
  meridian: {
    name: '寒山引灵', verse: '仙门坠后，唯寒山一灯还照人间。',
    steps: [['wind', '吐纳引灵'], ['route', '冲穴通周天'], ['lightning', '凝气破境']],
  },
  combat: {
    name: '锁妖残塔', verse: '九重界缝叠作残塔，镇万妖于此。',
    steps: [['sword', '御剑走位'], ['spark', '择签炼神通'], ['shield', '斩妖刻镇碑']],
  },
  cave: {
    name: '竹下洞天', verse: '凿一泓山水，来日可藏天地。',
    steps: [['grid', '布下五行阵'], ['leaf', '种草养灵田'], ['gem', '封山作洞天']],
  },
  gear: {
    name: '深潭藏剑', verse: '剑沉幽潭多年，犹记仙门钟声。',
    steps: [['sword', '佩古宝'], ['scroll', '参悟剑诀'], ['spark', '蕴养器灵']],
  },
  market: {
    name: '仙坊开市', verse: '万宝随缘列架，一念牵引问剑。',
    steps: [['cycle', '以灵石或神识刷新货架'], ['gem', '锁住心仪货品'], ['sword', '携寻仙令问剑寻宝']],
  },
  alchemy: {
    name: '地火丹房', verse: '地火不辨仙凡，丹毒由人自择。',
    steps: [['leaf', '备齐灵草'], ['flame', '投药守火'], ['gem', '压炉收双丹']],
  },
  clones: {
    name: '镜中元婴', verse: '身在蒲团上，半缕神识已过千山。',
    steps: [['people', '差遣分身'], ['route', '扫塔或游历'], ['scroll', '开信札收获']],
  },
  sect: {
    name: '重山祖庭', verse: '孤灯传千峰，方知祖庭二字之重。',
    steps: [['people', '招弟子灌顶'], ['peak', '派弟子争灵脉'], ['flame', '聚香火结阵']],
  },
  refining: {
    name: '风雷洗剑', verse: '引一线天雷，刻进凡铁骨里。',
    steps: [['gem', '择宝上雷台'], ['shield', '临雷布护法'], ['lightning', '九雷刻铭文']],
  },
  laws: {
    name: '天道漏星', verse: '天裂有隙，借星斗盗一笔天律。',
    steps: [['gem', '积道韵'], ['star', '悟出法则'], ['grid', '织入星盘']],
  },
  prestige: {
    name: '彼岸仙门', verse: '渡尽几世长夜，方叩得太初仙门。',
    steps: [['gem', '择一物传承'], ['cycle', '兵解续前缘'], ['gate', '渡九霄飞升']],
  },
};

export function isSceneIntroId(id: unknown): id is SceneIntroId {
  return typeof id === 'string' && Object.hasOwn(SCENE_LORE, id);
}

export const REALM_VERSES = [
  '寒山有灯，气从一息始。', '归息如川，百脉将明。', '问道先立身，身立如松。', '台成寸许，天气自来。',
  '丹有九品，炉火一心。', '一念离身，山海在外。', '香火入鞘，万峰听令。', '神照诸峰，欲渡虚处。',
  '一掌能收山河。', '天书半卷，写入此身。', '九霄垂雷，仙门待叩。', '仙门既开，长夜未尽。',
] as const;
