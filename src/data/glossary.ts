import type { AttributeId } from '../types/attributes';
import type { SystemId } from '../types/game';

export type GlossaryReadingKey = AttributeId | 'qi' | 'spirit' | 'swordIntentStacks' | 'pillToxicity' | 'heartDemon'
  | 'hasFiveElementCycle' | 'swordTrueFraction' | 'timeDew' | 'longevityChests' | 'bodyTemperExp' | 'deductionPoints'
  | 'imprintedSweepWave' | 'towerPeakWave' | 'pocketCores' | 'activeLawIds' | 'daoEssence';

export interface GlossaryEntry {
  id: string;
  term: string;
  summary: string;
  howToGain: string;
  system: SystemId;
  readingKey?: GlossaryReadingKey;
}

const entries = {
  qiPower: {
    id: 'qiPower', term: '灵力', summary: '道体的真元底蕴，提高吐纳与星轨伤害。',
    howToGain: '冲开吐纳经脉、布置聚灵阵或投入溢出灵气淬体。', system: 'meridian', readingKey: 'qiPower',
  },
  physique: {
    id: 'physique', term: '根骨', summary: '在锁妖塔提高气血上限，并减轻受击伤害。',
    howToGain: '灵力淬体、渡劫、布置蒲团或积累宗门香火。', system: 'meridian', readingKey: 'physique',
  },
  swordDao: {
    id: 'swordDao', term: '剑道', summary: '提高飞剑伤害与攻击频率。',
    howToGain: '冲剑心经脉，装配剑诀与飞剑，或用剑池温养器灵。', system: 'gear', readingKey: 'swordDao',
  },
  spiritSense: {
    id: 'spiritSense', term: '神识', summary: '神识强度提高暴击与暴伤并放宽压炉火候。神识储备是可消耗、可持续积攒的资源。',
    howToGain: '贯通悟道经脉、布置蒲团、收录图鉴或进行万念推演。', system: 'meridian', readingKey: 'spiritSense',
  },
  fortune: {
    id: 'fortune', term: '气运', summary: '增加灵田变异机会与基础掉落倍率。',
    howToGain: '攻破锁妖塔碑文首通、收录图鉴或进行万念推演。', system: 'codex', readingKey: 'fortune',
  },
  karmaBane: {
    id: 'karmaBane', term: '异煞', summary: '丹毒、心魔等煞气形成的底蕴，增强毒爆、落雷与主动神通。',
    howToGain: '积累丹毒或心魔，或搭配聚煞丹台和相关功法。', system: 'alchemy', readingKey: 'karmaBane',
  },
  swordIntent: {
    id: 'swordIntent', term: '剑意', summary: '部分剑雷效果叠加的局内层数，搭配剑雨效果时八层引发全场攻击。',
    howToGain: '装配剑雷功法或选取锁妖塔中使落雷累积剑意的机缘签。', system: 'combat', readingKey: 'swordIntentStacks',
  },
  pillToxicity: {
    id: 'pillToxicity', term: '丹毒', summary: '服丹积下的毒素。它可能加重雷劫，也能被化毒功法转为毒爆伤害。',
    howToGain: '服用含丹毒的丹药。废丹和毒煞丹尤其容易积累。', system: 'alchemy', readingKey: 'pillToxicity',
  },
  heartDemon: {
    id: 'heartDemon', term: '心魔', summary: '用威压夺宝累积的负担，会加重部分雷劫，也会增强丹毒转化。',
    howToGain: '在分身游历或拍卖中使用威压类决策。', system: 'clones', readingKey: 'heartDemon',
  },
  elementGeneration: {
    id: 'elementGeneration', term: '五行相生', summary: '正交相邻的建筑按水、木、火、土、金顺序滋养下一属性。',
    howToGain: '在洞府让不同五行相邻，例如以灵泉滋养青木灵田。', system: 'cave',
  },
  fiveElementCycle: {
    id: 'fiveElementCycle', term: '五行大周天', summary: '五行相生接成完整闭环后，全洞府产出成倍提升。',
    howToGain: '在正交相邻的格子里铺出两轮连续相生，首尾相接。', system: 'cave', readingKey: 'hasFiveElementCycle',
  },
  armorPiercing: {
    id: 'armorPiercing', term: '破甲', summary: '让部分剑伤以额外真伤结算，绕过敌方护甲。',
    howToGain: '在引雷台淬出裂甲词条，或装配具备破甲效果的法宝。', system: 'refining', readingKey: 'swordTrueFraction',
  },
  voidSword: {
    id: 'voidSword', term: '虚空剑影', summary: '特定剑诀或羁绊在累计五次飞剑暴击后唤出的真伤追击。',
    howToGain: '参悟照胆青龙篇、装配开天太初剑或点亮相关图鉴羁绊。', system: 'gear',
  },
  redCrit: {
    id: 'redCrit', term: '天道红暴', summary: '织入重瞳剑意后，飞剑暴击有机会追加一次等量伤害。',
    howToGain: '在天道星盘领悟并装配重瞳剑意。', system: 'laws',
  },
  softCap: {
    id: 'softCap', term: '软上限', summary: '越过阈值后数值仍有收益，新增收益逐渐变小。',
    howToGain: '继续提高丹毒、香火、拓印或掉落倍率即可看到边际收益变化。', system: 'meridian',
  },
  timeDew: {
    id: 'timeDew', term: '岁月凝露', summary: '用于开启短时五倍修炼加速的资源。',
    howToGain: '积累溢出灵气、领取镇妖碑首通奖励或开启长生岁华匣。', system: 'meridian', readingKey: 'timeDew',
  },
  longevityChests: {
    id: 'longevityChests', term: '长生岁华匣', summary: '积攒满效闭关之外的时间，每满四小时凝成一匣，按凝成时的境界给付。',
    howToGain: '闭关超过满效时长。未凑满四小时的余时继续累计。', system: 'meridian', readingKey: 'longevityChests',
  },
  temperBody: {
    id: 'temperBody', term: '灵力淬体', summary: '投入溢出灵气，持续提升本世灵力与根骨，投入越高，边际收益越小。',
    howToGain: '吐纳超过本境灵气参考线，投入溢出部分的四分之一或全部。', system: 'meridian', readingKey: 'bodyTemperExp',
  },
  myriadDeduce: {
    id: 'myriadDeduce', term: '万念推演', summary: '以神识储备换取悟道筹码，即时提升本世神识底蕴与气运。',
    howToGain: '投入当前神识储备的四分之一或全部。', system: 'meridian', readingKey: 'deductionPoints',
  },
  imprint: {
    id: 'imprint', term: '拓印', summary: '将当前塔层纪录抄成闭关扫荡凭据，决定离线战利品。',
    howToGain: '刷新当世最高通关层数后，在锁妖塔更新拓印。', system: 'combat', readingKey: 'imprintedSweepWave',
  },
  towerPressure: {
    id: 'towerPressure', term: '镇妖威压', summary: '历世最高塔层提供的永久威势，增强吐纳、神识回复、灵田和离线产出。',
    howToGain: '刷新历世锁妖塔最高通关层数。', system: 'combat', readingKey: 'towerPeakWave',
  },
  pocketCosmos: {
    id: 'pocketCosmos', term: '掌中洞天', summary: '将达标的整座洞府封入一格洞天核，落位后可以继续供灵并嵌套升代。',
    howToGain: '炼虚后在洞府达成五行大周天及聚灵门槛，再进行封装。', system: 'cave', readingKey: 'pocketCores',
  },
  laws: {
    id: 'laws', term: '天道法则', summary: '领悟后可装配的规则效果，能改变实战、洞府或闭关结算。',
    howToGain: '合体后在天道星盘消耗道韵领悟，并织入可用槽位。', system: 'laws', readingKey: 'activeLawIds',
  },
  daoEssence: {
    id: 'daoEssence', term: '道韵', summary: '领悟天道法则的资源。',
    howToGain: '攻破高塔、封装洞天、积攒高阶香火或在闭关中扫荡高层拓印。', system: 'laws', readingKey: 'daoEssence',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryId = keyof typeof entries;
export const GLOSSARY: Readonly<Record<GlossaryId, GlossaryEntry>> = entries;
