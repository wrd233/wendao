import type { SystemId } from '../types/game';

export interface SystemGuideSegment {
  text: string;
  tone?: 'jade' | 'gold' | 'violet';
}

export const SYSTEM_GUIDES: Record<SystemId, readonly SystemGuideSegment[]> = {
  talents: [
    { text: '破境、镇妖塔首通、万念推演和师门秘试皆可获悟道点。', tone: 'jade' },
    { text: '沿主干点亮旁系，凝成质变节点可获一次定向择宝。', tone: 'gold' },
  ],
  school: [
    { text: '五大名门凭道体六维拜师，每世只入一派。', tone: 'jade' },
    { text: '领完三阶秘试，师门道印可跨世生效。', tone: 'gold' },
  ],
  meridian: [{ text: '吐纳与冲穴积攒' }, { text: '灵气、神识', tone: 'jade' },
    { text: '，供' }, { text: '破境、淬体与推演', tone: 'gold' }, { text: '。前世道忆可自动冲穴', tone: 'violet' }],
  arena: [{ text: '选高手上擂台，冲刺躲招攒怒气，首胜加六维并领秘宝。' }],
  combat: [{ text: '锁妖塔掉落' }, { text: '灵石与古宝', tone: 'jade' },
    { text: '，供' }, { text: '布阵与藏剑', tone: 'gold' }, { text: '。拓印可在闭关中扫荡', tone: 'violet' }],
  cave: [{ text: '相生洞府产' }, { text: '灵气、神识与灵草', tone: 'jade' },
    { text: '，供' }, { text: '丹房与淬体', tone: 'gold' }, { text: '。聚灵可化为星轨伤害', tone: 'violet' }],
  market: [{ text: '锁妖塔首通与闭关扫荡产' }, { text: '寻仙令', tone: 'jade' },
    { text: '，供' }, { text: '问剑寻宝抽取法宝与功法', tone: 'gold' },
    { text: '。道心牵引同时影响万宝仙坊，天机碎片可换天品', tone: 'violet' }],
  alchemy: [{ text: '控火炼成' }, { text: '丹药', tone: 'jade' },
    { text: '，供' }, { text: '补充灵气与神识', tone: 'gold' }, { text: '。废丹可积异煞', tone: 'violet' }],
  gear: [{ text: '法宝与功法提升' }, { text: '剑道和器灵', tone: 'jade' },
    { text: '，助' }, { text: '锁妖塔闯关', tone: 'gold' }, { text: '。剑雷相引可化剑雨', tone: 'violet' }],
  clones: [{ text: '分身带回' }, { text: '灵材、灵石和信札', tone: 'jade' },
    { text: '，供' }, { text: '丹房与拍卖', tone: 'gold' }, { text: '。坐镇丹炉可代为压炉', tone: 'violet' }],
  sect: [{ text: '弟子与灵脉汇聚' }, { text: '香火', tone: 'jade' },
    { text: '，助' }, { text: '破境', tone: 'gold' }, { text: '。战堂香火化为护宗合击', tone: 'violet' }],
  refining: [{ text: '引雷淬出' }, { text: '法宝铭文', tone: 'jade' },
    { text: '，助' }, { text: '藏剑与破境', tone: 'gold' }, { text: '。霆鸣可在实战中引雷', tone: 'violet' }],
  codex: [{ text: '仙录收集积攒' }, { text: '永久底蕴', tone: 'jade' },
    { text: '，助' }, { text: '各世修行', tone: 'gold' }, { text: '。成套解锁跨系统羁绊', tone: 'violet' }],
  prestige: [{ text: '兵解与飞升结算' }, { text: '道果与仙源', tone: 'jade' },
    { text: '，供' }, { text: '永久升级与天赋', tone: 'gold' }, { text: '。传承可延续法宝或洞天', tone: 'violet' }],
  laws: [{ text: '织入法则获得' }, { text: '符印加持', tone: 'jade' },
    { text: '，助' }, { text: '通塔、布阵及闭关', tone: 'gold' }, { text: '。须弥岁轮延长满效闭关', tone: 'violet' }],
};
