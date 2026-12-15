import type { AttributeId } from '../types/attributes';
import type { SystemId } from '../types/game';

export type GlossaryReadingKey = AttributeId | 'spiritStones' | 'relicEssence' | 'talentPoints' | 'swordDamage' | 'swordAttackSpeed' | 'qi' | 'spirit' | 'swordIntentStacks' | 'pillToxicity' | 'heartDemon'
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
  spiritQi: { id: 'spiritQi', term: '灵气', summary: '吐纳与放置积累的修为，用于冲穴和破境。',
    howToGain: '先冲开基础穴位，筑基后还可布阵聚灵。', system: 'meridian', readingKey: 'qi' },
  stones: { id: 'stones', term: '灵石', summary: '营造、升阶与仙坊交易的花费。',
    howToGain: '过塔、离塔挂机及洞府产石。', system: 'combat', readingKey: 'spiritStones' },
  essence: { id: 'essence', term: '器魄', summary: '用于法宝养炼。',
    howToGain: '锁妖塔挂机或炼化闲器。炼化会消耗器物。', system: 'combat', readingKey: 'relicEssence' },
  herbs: { id: 'herbs', term: '灵草', summary: '丹方按品种消耗，合计数量不等于可炼炉数。',
    howToGain: '灵田播种，成熟后自动入库。回丹房核对每味余量。', system: 'cave' },
  pills: { id: 'pills', term: '丹药', summary: '服用前看丹毒和境界限制，战备丹进入实战才扣除。',
    howToGain: '在丹房投药，或用文火温炉续炼。', system: 'alchemy' },
  points: { id: 'points', term: '悟道点', summary: '留在手中不会自动分配，点亮星印时消耗。',
    howToGain: '过塔与星盘静悟，静悟额度用尽后转积星辉。', system: 'talents', readingKey: 'talentPoints' },
  bladeHit: { id: 'bladeHit', term: '剑伤', summary: '单次剑击的面板伤害，不代表每秒总输出。',
    howToGain: '主兵、功法和剑道均会影响实战。试换时再看攻速和兵形。', system: 'gear', readingKey: 'swordDamage' },
  bladeSpeed: { id: 'bladeSpeed', term: '攻速', summary: '攻击频率，比较时以换装前的实际值为基准。',
    howToGain: '从装备与功法调整，在战力明细查看乘区。', system: 'gear', readingKey: 'swordAttackSpeed' },
  form: { id: 'form', term: '兵形', summary: '决定攻击的形态与节奏。换装后即使剑伤提高，命中范围也可能改变。',
    howToGain: '主兵与主修搭配后入塔试剑。', system: 'gear' },
  warm: { id: 'warm', term: '文火温炉', summary: '药足时自动耗用所选丹方的材料续炉。接手手炼会重新计时并停止续炉。',
    howToGain: '选普通丹方，调为文火，卸下异火。手动压炉另耗神识。', system: 'alchemy' },
  natalBlade: { id: 'natalBlade', term: '本命道兵', summary: '祭炼认主的器物。与穿戴用的本命位分开判定。',
    howToGain: '在藏剑阁鉴兵，穿戴后查看祭炼门槛与消耗。', system: 'gear' },

  talentBoard: {
    id: 'talentBoard', term: '问道天赋星盘', summary: '沿主干大道与五条旁系配置当世天赋，首洗免费。',
    howToGain: '炼气圆满开启。破境、镇妖塔首通、万念推演兑换与师门秘试可得悟道点。', system: 'talents',
  },
  talentKeystone: {
    id: 'talentKeystone', term: '质变节点', summary: '每条旁系末端的天赋，可打开新的跨系统联动，并首次赠予定向择宝。',
    howToGain: '点亮该旁系前置天赋，达成境界后投入 3 点悟道点。', system: 'talents',
  },
  schools: {
    id: 'schools', term: '五大名门', summary: '青云剑宗、百草丹谷、玄天阵阁、万宝天机楼与九幽魔殿。',
    howToGain: '筑基后可查阅全部准入门槛。每世只拜入一派，拜师可开启仙坊师门特供。', system: 'school',
  },
  schoolSeal: {
    id: 'schoolSeal', term: '师门道印', summary: '完成同一门派三阶秘试后永久刻印，随兵解与飞升保留。',
    howToGain: '拜师后依次完成秘试并领取奖励。', system: 'school',
  },
  curatedPick: {
    id: 'curatedPick', term: '定向择宝', summary: '三选一收集倾向本世心愿或主修天赋，候选包括图纸、升星碎片、灵种与图鉴。碎片可解锁对应器物或提升一星。',
    howToGain: '首次点亮质变节点、领师门秘试奖励或购入仙坊定向匣。', system: 'talents',
  },
  caveLeylines: {
    id: 'caveLeylines', term: '先天灵脉地眼', summary: '建筑落在地眼上时产出 ×1.5，并获得地眼对应的道体属性。',
    howToGain: '每世开局生成三个固定地眼。', system: 'cave',
  },
  yinYangSwords: {
    id: 'yinYangSwords', term: '两仪剑阵', summary: '提升剑道与飞剑暴击。',
    howToGain: '用两座剑类建筑夹住水系建筑或引雷阁，可成直线或直角。', system: 'cave',
  },
  reverseBane: {
    id: 'reverseBane', term: '逆行聚煞阵', summary: '提升异煞、废丹产量与毒爆威力。',
    howToGain: '令同一座建筑承受至少两处相克，或放置聚煞魔幡。', system: 'cave',
  },
  celestialPalace: {
    id: 'celestialPalace', term: '天枢九宫阵', summary: '阵内建筑的六维属性贡献 ×1.8。',
    howToGain: '填满任意三乘三方阵，并在中心放置光环建筑、奇观或掌中洞天核。', system: 'cave',
  },
  buildingUpgrade: {
    id: 'buildingUpgrade', term: '建筑升阶', summary: '提高单座建筑的产出与功能，最高十二级，每三等级一个品阶。',
    howToGain: '用灵气和灵石升阶。同一图纸的复本可提高对应建筑产出。', system: 'cave',
  },
  meridianOverclock: {
    id: 'meridianOverclock', term: '经脉注能', summary: '提升灵力、剑道与神识，当前导流对应的属性增幅最高。',
    howToGain: '达到金丹并贯通小周天后，用灵气和神识持续注能。', system: 'meridian',
  },
  bazaar: {
    id: 'bazaar', term: '万宝仙坊', summary: '五格货架可用灵石或神识刷新，锁定的货品会保留。',
    howToGain: '筑基初期开放。闭关满两小时恢复免费刷新并重置刷新费用。', system: 'market',
  },
  treasurePool: {
    id: 'treasurePool', term: '问剑寻宝', summary: '以寻仙令或灵石抽取法宝和功法，分别在 10 抽与 50 抽内保底玄品及天品。',
    howToGain: '进入万宝仙坊，选择单抽或十连。', system: 'market',
  },
  immortalSeekTokens: {
    id: 'immortalSeekTokens', term: '寻仙令', summary: '每枚可在问剑寻宝抽取一次。',
    howToGain: '首斩锁妖塔每五层妖王、闭关扫荡第 20 层以上、开启岁华匣或购买仙坊礼包。', system: 'market',
  },
  wishArchetype: {
    id: 'wishArchetype', term: '道心牵引', summary: '本世可随时切换的流派心愿，对应流派在同次商品或奖品选择中的权重提高 35%。',
    howToGain: '在万宝仙坊设置流派心愿。', system: 'market',
  },
  heavenShards: {
    id: 'heavenShards', term: '天机碎片', summary: '用来定向兑换问剑寻宝池中的天品法宝或功法。',
    howToGain: '重复获得已满五星的法宝或功法时转化。', system: 'market',
  },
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
    id: 'fortune', term: '气运', summary: '增加灵田变异机会、基础掉落倍率、仙坊高品与折扣机会，并略微提升寻宝玄品和天品机会。',
    howToGain: '攻破锁妖塔碑文首通、收录图鉴或进行万念推演。', system: 'codex', readingKey: 'fortune',
  },
  karmaBane: {
    id: 'karmaBane', term: '异煞', summary: '丹毒、心魔等煞气形成的底蕴，增强毒爆、落雷与主动神通。',
    howToGain: '积累丹毒或心魔，或搭配聚煞丹台和相关功法。', system: 'alchemy', readingKey: 'karmaBane',
  },
  swordIntent: {
    id: 'swordIntent', term: '剑意', summary: '部分剑雷效果叠加的局内层数，搭配剑雨效果时八层引发全场攻击。',
    howToGain: '装配剑雷功法或在锁妖塔幻境中选取使落雷累积剑意的机缘签。', system: 'combat', readingKey: 'swordIntentStacks',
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
    id: 'timeDew', term: '岁月凝露', summary: '每滴加速 900 秒，额外聚灵最多为基础产出的四倍，与丹药共用本境补灵额度。',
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
