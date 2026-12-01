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
    steps: [['wind', '凝神吐纳积攒灵气，攒够就沿经脉冲穴'], ['route', '冲穴提高灵气产量，也能增强飞剑和神识'], ['lightning', '打通小周天，再备齐破境条件提升境界']],
  },
  combat: {
    name: '锁妖残塔', verse: '九重界缝叠作残塔，镇万妖于此。',
    steps: [['sword', '移动躲开妖术，让飞剑自动攻击附近妖兽'], ['spark', '遇到神通签就选一张，增强飞剑或其他招式'], ['shield', '打败妖王夺秘宝，通关记录还能用于扫荡']],
  },
  cave: {
    name: '竹下洞天', verse: '凿一泓山水，来日可藏天地。',
    steps: [['grid', '把相生的建筑摆在一起，再给灵田播种'], ['leaf', '阵法提高灵气和神识产量，成熟灵草可收割'], ['gem', '灵草拿去炼丹，洞府产出还能增强灵脉炮']],
  },
  gear: {
    name: '深潭藏剑', verse: '剑沉幽潭多年，犹记仙门钟声。',
    steps: [['sword', '挑选法宝和功法装配，搭配常用的打法'], ['scroll', '用凝露温养法宝，提高器灵等级和法宝效果'], ['spark', '飞剑与神通更强，打锁妖塔就能推进更深']],
  },
  market: {
    name: '仙坊开市', verse: '万宝随缘列架，一念牵引问剑。',
    steps: [['cycle', '用灵石购买货品，锁定后刷新也不会换走'], ['gem', '用寻仙令抽法宝和功法，重复抽到可以升星'], ['sword', '把好装备带去闯塔，图纸和种子带回洞府']],
  },
  alchemy: {
    name: '地火丹房', verse: '地火不辨仙凡，丹毒由人自择。',
    steps: [['leaf', '按丹方投放灵草，也能用两味药试新方'], ['flame', '守住炉温炼出丹药，火候合适时压炉可多得'], ['gem', '用丹药冲穴和破境，有些丹药适合增强战力']],
  },
  clones: {
    name: '镜中元婴', verse: '身在蒲团上，半缕神识已过千山。',
    steps: [['people', '选一具分身，派去扫塔、看丹炉或出门游历'], ['route', '分身能带回灵石和材料，打开信札处理奇遇'], ['scroll', '让分身看守丹炉，离线闭关时也能帮你压炉']],
  },
  sect: {
    name: '重山祖庭', verse: '孤灯传千峰，方知祖庭二字之重。',
    steps: [['people', '招收弟子后灌顶，再派合适的弟子争灵脉'], ['peak', '占下灵脉能获得香火，供养弟子和护山大阵'], ['flame', '香火能增强宗门合击，闯塔时可召来法相']],
  },
  refining: {
    name: '风雷洗剑', verse: '引一线天雷，刻进凡铁骨里。',
    steps: [['gem', '选一件法宝架上引雷台，备好材料再引雷'], ['shield', '落雷前布下护法，撑过九道天雷就能添铭文'], ['lightning', '铭文能增强法宝招式，让飞剑闯塔更有力']],
  },
  laws: {
    name: '天道漏星', verse: '天裂有隙，借星斗盗一笔天律。',
    steps: [['gem', '积攒道韵来领悟法则，再把法则装上星盘'], ['star', '装好的法则可增强毒伤、落雷或洞府收益'], ['grid', '按破境要求装配法则，带着它们去渡仙劫']],
  },
  prestige: {
    name: '彼岸仙门', verse: '渡尽几世长夜，方叩得太初仙门。',
    steps: [['gem', '选好要带走的法宝，再决定兵解还是飞升'], ['cycle', '前世修行可换道果，渡过仙劫还能得仙源'], ['gate', '道果和仙源可强化转世开局与上界战力']],
  },
  talents: {
    name: '问道星盘', verse: '仰观星斗，俯照一心。',
    steps: [['star', '破境和完成首通后，花悟道点点亮天赋'], ['spark', '按流派加点，增强飞剑、丹术或洞府产出'], ['gem', '点亮末端大星还能择宝，给常用流派补装备']],
  },
  school: {
    name: '天下名门', verse: '五门各守一道，登阶先过同门一剑。',
    steps: [['gate', '道体达标后挑一派拜师，再打擂台升职阶'], ['sword', '打赢守关同门可获悟道点和寻仙令奖励'], ['gem', '职阶越高本门特权越强，还可做秘试拿道印']],
  },
  arena: {
    name: '天骄论道', verse: '一方青石台，试尽天下锋芒。',
    steps: [['sword', '任选一位榜上高手切磋，飞剑会自动出击'], ['wind', '用冲刺躲弹幕攒怒气，等对手蓄力再打断'], ['gem', '每位高手首胜都加威望和六维，还能拿秘宝']],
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
