// The tower only needs the names of impressions, never the deck or its engine.
// These are the actual equipped-item keys and four-piece keys, not codex keys.
export const SIGNATURES: Record<string, string> = {
  relic_cloud_sword: 'cloudSplit',
  relic_iron_cleaver: 'ironCut',
  relic_thunder_box: 'stormBait',
  relic_venom_gourd: 'venomVessel',
  relic_moon_bell: 'moonBell',
  relic_star_cannon: 'starWheel',
  relic_roaring_sword: 'peakGate',
  relic_jiuxiao_spear: 'stormSpear',
  relic_spider_ring: 'venomRing',
  relic_star_sail: 'starSail',
};

export const SET_POWERS: Record<string, string> = {
  qingming: 'qingmingSeal',
  jiuyou: 'jiuyouSeal',
  zhoutian: 'zhoutianSeal',
  jiuxiao: 'jiuxiaoSeal',
  mingwang: 'mingwangSeal',
};

export const SEAL_NAMES: Record<string, string> = {
  cloudSplit: '折云分影',
  ironCut: '铁衣横溪',
  stormBait: '噬雷引',
  venomVessel: '藏蛊春',
  moonBell: '霜钟照雪',
  starWheel: '周天入袖',
  peakGate: '断岳开阙',
  stormSpear: '叱霆',
  venomRing: '牵丝饮露',
  starSail: '引星渡',
  qingmingSeal: '青冥御阵',
  jiuyouSeal: '九幽留蛊',
  zhoutianSeal: '太初归斗',
  jiuxiaoSeal: '九霄听雷',
  mingwangSeal: '明王伏魔',
};
