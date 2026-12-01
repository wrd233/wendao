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
    steps: [['wind', '凝神吐纳：手点积攒灵气，够数就沿经脉冲穴'], ['route', '冲穴涨修为：灵气、飞剑威力与神识同步提升'], ['lightning', '打通小周天：集齐破境条件，冲破更高境界']],
  },
  combat: {
    name: '锁妖残塔', verse: '九重界缝叠作残塔，镇万妖于此。',
    steps: [['sword', '走位御剑：滑屏躲妖术，飞剑会自动斩杀妖兽'], ['spark', '挑神通签：每破两层三选一，叠强飞剑或流派'], ['shield', '斩王夺宝：通关掉秘宝，拓印后离线也能扫荡']],
  },
  cave: {
    name: '竹下洞天', verse: '凿一泓山水，来日可藏天地。',
    steps: [['grid', '相生摆阵：相邻五行建筑互促，灵田记得播种'], ['leaf', '收割灵草：阵法暴涨灵气神识，灵草成熟可采'], ['gem', '联动炼丹：灵草供丹房炼丹，洞府能助灵脉炮']],
  },
  gear: {
    name: '深潭藏剑', verse: '剑沉幽潭多年，犹记仙门钟声。',
    steps: [['sword', '装配剑法：挑选趁手法宝与功法，搭核心流派'], ['scroll', '温养器灵：耗凝露喂养法宝，升级解锁强特效'], ['spark', '战力跃升：法宝星阶与器灵越高，闯塔越轻松']],
  },
  market: {
    name: '仙坊开市', verse: '万宝随缘列架，一念牵引问剑。',
    steps: [['cycle', '灵石扫货：买图纸种子丹药，锁定不怕刷新掉'], ['gem', '寻仙抽宝：耗寻仙令抽法宝功法，重复自动升星'], ['sword', '即刻变强：好装备直接带去闯塔，图纸回洞府建']],
  },
  alchemy: {
    name: '地火丹房', verse: '地火不辨仙凡，丹毒由人自择。',
    steps: [['leaf', '投药开炉：照丹方放灵草，两味混试可悟秘方'], ['flame', '黄金压炉：盯紧炉温，进绿区压炉可翻倍成丹'], ['gem', '服丹提速：丹药可冲穴破境，还能补足战斗短板']],
  },
  clones: {
    name: '镜中元婴', verse: '身在蒲团上，半缕神识已过千山。',
    steps: [['people', '派遣分身：指派分身扫塔、看丹炉或出门游历'], ['route', '收信拿宝：分身带回灵石材料，点信札收奇遇'], ['scroll', '离线托管：让分身盯丹炉，关游戏也会帮你压炉']],
  },
  sect: {
    name: '重山祖庭', verse: '孤灯传千峰，方知祖庭二字之重。',
    steps: [['people', '招徒灌顶：广纳高资弟子，灌顶提修再派去出征'], ['peak', '占脉收香火：攻下灵脉源源产香火，滋养护山阵'], ['flame', '法相助阵：香火越旺合击越猛，闯塔可召法相']],
  },
  refining: {
    name: '风雷洗剑', verse: '引一线天雷，刻进凡铁骨里。',
    steps: [['gem', '架宝引雷：选主战法宝上台，备齐材料引天雷'], ['shield', '布阵硬扛：落雷前排好护法，扛过九雷得铭文'], ['lightning', '铭文质变：天雷铭文强化招式，大幅拔高输出']],
  },
  laws: {
    name: '天道漏星', verse: '天裂有隙，借星斗盗一笔天律。',
    steps: [['gem', '攒道韵悟道：积攒道韵领悟法则，再装入星盘'], ['star', '流派倍增：法则可大幅放大毒伤、落雷或洞府'], ['grid', '渡劫必备：按破境门槛装满法则，再叩九霄劫']],
  },
  prestige: {
    name: '彼岸仙门', verse: '渡尽几世长夜，方叩得太初仙门。',
    steps: [['gem', '择宝带走：挑一件心爱法宝传承，再选兵解飞升'], ['cycle', '道果仙源：本世修为换道果，渡仙劫得上界仙源'], ['gate', '转世起飞：道果永久强化开局，越转世越快破境']],
  },
  talents: {
    name: '问道星盘', verse: '仰观星斗，俯照一心。',
    steps: [['star', '攒悟道点：破境、首通、大比与秘试都能拿点'], ['spark', '顺脉加点：挑主力流派点星盘，全面放大收益'], ['gem', '末端择宝：点亮尽头大星，送一次三选一择宝']],
  },
  school: {
    name: '天下名门', verse: '五门各守一道，登阶先过同门一剑。',
    steps: [['gate', '达标拜师：六维够门槛挑一派，享本门专属特权'], ['sword', '大比升阶：赢守关同门升职阶，特权翻倍拿好礼'], ['gem', '秘试刻印：做完三阶秘试刻道印，跨世永久叠加']],
  },
  arena: {
    name: '天骄论道', verse: '一方青石台，试尽天下锋芒。',
    steps: [['sword', '选强敌登台：任挑榜上高手切磋，飞剑自动出击'], ['wind', '闪避破招：冲刺躲弹触发破绽，满怒神通断蓄力'], ['gem', '首胜夺宝：每胜一人涨永久威望，领灵石与秘宝']],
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
