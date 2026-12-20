import { signatures } from './sectSignatures';
import type { LegendaryEffect } from './gearSets';
import { RELIC_MAP } from './relicsAndTechniques';
import type { GameState } from '../types/game';
import { RTS_RELIC_EFFECTS, type RtsDoctrineId, type RtsRelicBuildEffect } from './sectRts';

export interface RtsRelicSoulSpec {
  key: string;
  name: string;
  doctrine?: RtsDoctrineId;
  soulDesc: string;
  signatureDesc?: string;
}

export const RTS_SIGNATURE_RELICS: Readonly<Record<string, RtsRelicSoulSpec>> = {
  // 1. 焚城快攻流 (blitz / thunder)
  relic_jiuxiao_spear: {
    key: 'relic_jiuxiao_spear',
    name: '疾雷穿关',
    doctrine: signatures.relic_jiuxiao_spear,
    soulDesc: '行军途经敌方守关时截杀损失减半',
    signatureDesc: '夺点触发「掠火加速」半径 +30%，并返还 2 兵入点',
  },
  relic_sun_furnace: {
    key: 'relic_sun_furnace',
    name: '阳鼎淬锋',
    doctrine: signatures.relic_sun_furnace,
    soulDesc: '每座己方炼剑炉额外 +2% 破城、+0.2/s 香火',
    signatureDesc: '重铸转炼剑炉耗时 -25%、兵耗 −2',
  },
  relic_jade_thunder_chime: {
    key: 'relic_jade_thunder_chime',
    name: '引雷催锋',
    doctrine: signatures.relic_jade_thunder_chime,
    soulDesc: '主帅双技冷却额外 −6%',
    signatureDesc: '首次夺下敌方据点触发全军 3.5s 疾行（移速 +25%）',
  },
  relic_danhuo_fan: {
    key: 'relic_danhuo_fan',
    name: '焚天火羽',
    doctrine: signatures.relic_danhuo_fan,
    soulDesc: 'Q/E 命中敌点附带 4s 灼烧（每秒烧损 1 兵）',
    signatureDesc: '破升阶/重铸中敌点额外 +15% 伤害，并掠夺 +12 宗气',
  },
  relic_thunder_box: {
    key: 'relic_thunder_box',
    name: '噬雷连轰',
    doctrine: signatures.relic_thunder_box,
    soulDesc: '每次施放 Q/E 后全军获 4s 移速 +12%',
    signatureDesc: '宗印【赤霄战旗】持续 +1.5s，且旗内免受减速',
  },
  relic_heaven_drum: {
    key: 'relic_heaven_drum',
    name: '雷鼓震军',
    doctrine: signatures.relic_heaven_drum,
    soulDesc: '全军战意获取速度 +20%',
    signatureDesc: '战意每升 1 档，祖庭立刻增援 3 兵',
  },

  // 2. 万剑合围流 (flank / sword)
  relic_cloud_sword: {
    key: 'relic_cloud_sword',
    name: '霜锋叠浪',
    doctrine: signatures.relic_cloud_sword,
    soulDesc: '发兵排间隔 −10%',
    signatureDesc: '双路合围额外穿透 +1 兵，三路及以上翻倍',
  },
  relic_qingming_case: {
    key: 'relic_qingming_case',
    name: '斩锋绝杀',
    doctrine: signatures.relic_qingming_case,
    soulDesc: '攻打残兵 ≤4 的敌点时直接一击斩杀吞并',
    signatureDesc: '合围破防后 5s 内全军移速 +14%',
  },
  relic_roaring_sword: {
    key: 'relic_roaring_sword',
    name: '断岳穿关',
    doctrine: signatures.relic_roaring_sword,
    soulDesc: '合围攻打关隘/剑塔时额外无视 20% 建筑防',
    signatureDesc: '宗印【万剑天幕】额外多召 1 路剑影（3→4 路）',
  },
  relic_shennian_sword: {
    key: 'relic_shennian_sword',
    name: '剑傀协击',
    doctrine: signatures.relic_shennian_sword,
    soulDesc: '满兵己营每 8s 向最近敌点自动射出 2 兵剑傀',
    signatureDesc: '剑傀命中计入合围路数，单营也能借傀合围',
  },
  relic_taichu_edge: {
    key: 'relic_taichu_edge',
    name: '太初断界',
    doctrine: signatures.relic_taichu_edge,
    soulDesc: '合围破防额外削减敌方 12 点战意',
    signatureDesc: '合围失防停火 +1.5s，合围总倍率 +0.12',
  },

  // 3. 铁壁炉阵流 (fortress / formation)
  relic_water_mirror: {
    key: 'relic_water_mirror',
    name: '镜水反震',
    doctrine: signatures.relic_water_mirror,
    soulDesc: '敌军撞击己方祖庭/关隘时额外折损 1 兵',
    signatureDesc: '每次反震为我方回复 4 点香火',
  },
  relic_zhoutian_ruler: {
    key: 'relic_zhoutian_ruler',
    name: '量天筑垒',
    doctrine: signatures.relic_zhoutian_ruler,
    soulDesc: '升阶与升圣筑兵耗 −10%',
    signatureDesc: '剑塔每第 4 箭折射命中另一支射程内敌军',
  },
  relic_star_cannon: {
    key: 'relic_star_cannon',
    name: '星轨锁关',
    doctrine: signatures.relic_star_cannon,
    soulDesc: '己方剑塔射程 +15%，关隘单排截杀 +1',
    signatureDesc: '触发「固守蓄意」额外回补 2 兵与 +8 宗气',
  },
  relic_star_sail: {
    key: 'relic_star_sail',
    name: '星幡护脉',
    doctrine: signatures.relic_star_sail,
    soulDesc: '「一息护脉」反夺窗口由 1.0s 放宽至 1.8s',
    signatureDesc: '宗印【山河镇岳】护盾 +1.5s，护盾结束再回 2 兵',
  },
  relic_taixu_blade: {
    key: 'relic_taixu_blade',
    name: '斩辰定岳',
    doctrine: signatures.relic_taixu_blade,
    soulDesc: '攻打刚被己方剑塔击中的敌方行军/目标伤害 +14%',
    signatureDesc: '满级剑塔与四阶圣筑获得 12% 最终减伤',
  },
  relic_star_palace: {
    key: 'relic_star_palace',
    name: '周天炉阵',
    doctrine: signatures.relic_star_palace,
    soulDesc: '炼剑炉防御系数 +0.25，单炉权重 +0.2',
    signatureDesc: '己方全建筑防御 +6%，祖庭开局自带 6s 护盾',
  },

  // 4. 玄冰神通流 (arcane / poison)
  relic_jiuyou_blade: {
    key: 'relic_jiuyou_blade',
    name: '蚀脉毒刺',
    doctrine: signatures.relic_jiuyou_blade,
    soulDesc: '我军攻打敌点施加 2.5s 轻微蚀脉（产兵 −25%）',
    signatureDesc: 'Q/E 技能附加的蚀脉持续 +1.5s',
  },
  relic_venom_gourd: {
    key: 'relic_venom_gourd',
    name: '毒爆疫染',
    doctrine: signatures.relic_venom_gourd,
    soulDesc: '夺下敌点时向最近 1 座敌营扩散 4s 蚀脉',
    signatureDesc: '敌方在蚀脉期损兵时，每损 4 兵我方回 3 香火',
  },
  relic_spider_ring: {
    key: 'relic_spider_ring',
    name: '千丝缚行',
    doctrine: signatures.relic_spider_ring,
    soulDesc: '被我方技能命中的敌点，4s 内发兵移速 −20%',
    signatureDesc: '减速扩至 −30%，并额外压制敌方 10 点战意',
  },
  relic_hidden_jade: {
    key: 'relic_hidden_jade',
    name: '敛息蓄势',
    doctrine: signatures.relic_hidden_jade,
    soulDesc: '战意衰减速率 −40%，悲愿回能 +15%',
    signatureDesc: '宗印【玄溟禁域】额外多抽 10 香火并冻结 +0.8s',
  },
  relic_primordial_gourd: {
    key: 'relic_primordial_gourd',
    name: '万化逆流',
    doctrine: signatures.relic_primordial_gourd,
    soulDesc: '敌方每次施放技能，我方窃取 15 香火与 8 宗气',
    signatureDesc: '我方施放 Q/E 后，全军 3.5s 移速 +18%',
  },

  // 5. 生生不息流 (bloom / universal)
  relic_ink_lantern: {
    key: 'relic_ink_lantern',
    name: '玄灯照营',
    doctrine: signatures.relic_ink_lantern,
    soulDesc: '己方神坛与兵营容量 +8%',
    signatureDesc: '宗印【青木祖林】召回阵亡兵比例 +8%',
  },
  relic_moon_bell: {
    key: 'relic_moon_bell',
    name: '霜月润心',
    doctrine: signatures.relic_moon_bell,
    soulDesc: '每 12s 为兵力最薄弱的己方前营补 2 兵',
    signatureDesc: '援兵抵达目标点时，额外回复 1 兵驻军',
  },
  relic_wandering_seal: {
    key: 'relic_wandering_seal',
    name: '巡天驰援',
    doctrine: signatures.relic_wandering_seal,
    soulDesc: '援兵线行军移速 +20%',
    signatureDesc: '跨传送阵出兵后 3.5s 内攻城 +12%',
  },
  relic_mingwang_staff: {
    key: 'relic_mingwang_staff',
    name: '明王镇营',
    doctrine: signatures.relic_mingwang_staff,
    soulDesc: '满兵己营自动结 3 兵护营金光（每 18s）',
    signatureDesc: '「一息护脉」额外反补 +10% 驻军',
  },
  relic_tianji_sword: {
    key: 'relic_tianji_sword',
    name: '以财养兵',
    doctrine: signatures.relic_tianji_sword,
    soulDesc: '每次占领据点，立即向祖庭空投 2 兵',
    signatureDesc: '援兵线留守阈值由 70% 放宽至 62%',
  },
  relic_lucent_vessel: {
    key: 'relic_lucent_vessel',
    name: '净瓶甘露',
    doctrine: signatures.relic_lucent_vessel,
    soulDesc: '全图兵营自然产兵 +7%',
    signatureDesc: '施放小技「催生」时，邻近 1 座己营同步获半效催生',
  },
  relic_dusk_brocade: {
    key: 'relic_dusk_brocade',
    name: '归墟化生',
    doctrine: signatures.relic_dusk_brocade,
    soulDesc: '每 10s 将近期 8% 阵亡兵力返还至祖庭',
    signatureDesc: '返还比例提至 14%，且叠加 10 点战意',
  },
};

export const RTS_LEGENDARY_SOULS: Readonly<Record<LegendaryEffect, RtsRelicSoulSpec>> = {
  execution: { key: 'legendary:execution', name: '斩锋器魂', soulDesc: '攻打残兵 ≤3 的敌点时直接斩杀吞并' },
  frost: { key: 'legendary:frost', name: '寒霜器魂', soulDesc: '我方技能命中的敌点，3s 内发兵移速 −18%' },
  retaliation: { key: 'legendary:retaliation', name: '反震器魂', soulDesc: '敌军攻打己方据点时额外折损 1 兵' },
  ember: { key: 'legendary:ember', name: '异火器魂', soulDesc: 'Q/E 命中敌点附带 3s 灼烧（每秒损 0.8 兵）' },
  toxin: { key: 'legendary:toxin', name: '毒蚀器魂', soulDesc: '我军攻打敌点施加 2s 轻微蚀脉（产兵 −20%）' },
  puppet: { key: 'legendary:puppet', name: '剑傀器魂', soulDesc: '满兵己营每 10s 自动射出 1.5 兵剑傀协击' },
  chain: { key: 'legendary:chain', name: '星链器魂', soulDesc: '己方剑塔每第 5 箭折射命中另一支敌军' },
  red_dash: { key: 'legendary:red_dash', name: '疾锋器魂', soulDesc: '夺点后 2.5s 内全军移速 +10%' },
  kill_shield: { key: 'legendary:kill_shield', name: '护脉器魂', soulDesc: '夺下敌方据点时赋予该点 2s 护盾' },
  toxin_focus: { key: 'legendary:toxin_focus', name: '回神器魂', soulDesc: '悲愿回能 +12%，技能冷却 −4%' },
  siphon: { key: 'legendary:siphon', name: '汲魂器魂', soulDesc: '夺下敌方据点时额外回收 1.5 兵入点' },
  thunder_echo: { key: 'legendary:thunder_echo', name: '雷鸣器魂', soulDesc: '每 18s 劈落一道惊雷削弱最近敌营 2 兵' },
  stone_rain: { key: 'legendary:stone_rain', name: '聚财器魂', soulDesc: '每次占领据点向祖庭补给 1.5 兵' },
  pulse: { key: 'legendary:pulse', name: '灵盾器魂', soulDesc: '每 16s 为兵力最薄弱的前营补 1.5 兵' },
  sword_echo: { key: 'legendary:sword_echo', name: '破甲器魂', soulDesc: '发兵排间隔 −8%，破城伤害 +3%' },
  rage: { key: 'legendary:rage', name: '激昂器魂', soulDesc: '宗气充能 +12%，战意获取 +10%' },
};

export function rtsRelicSoul(relicId: string): RtsRelicSoulSpec | null {
  if (RTS_SIGNATURE_RELICS[relicId]) return RTS_SIGNATURE_RELICS[relicId];
  const relic = RELIC_MAP[relicId];
  if (!relic || relic.rarity === 'rare') return null;
  if (relic.legendaryEffect && RTS_LEGENDARY_SOULS[relic.legendaryEffect]) {
    return RTS_LEGENDARY_SOULS[relic.legendaryEffect];
  }
  return null;
}

export function rtsRelicPowerScale(stars: number, forgeTier: number, grade2Affixes: number): number {
  const s = Math.min(5, Math.max(1, stars));
  const f = Math.min(3, Math.max(0, forgeTier));
  const a = Math.min(2, Math.max(0, grade2Affixes));
  return Math.round(Math.min(1.65, 1 + 0.08 * (s - 1) + 0.10 * f + 0.05 * a) * 100) / 100;
}

export function rtsRelicAwakened(stars: number, forgeTier: number): boolean {
  return stars >= 3 || forgeTier >= 1;
}

export function buildRelicEffectForState(
  state: Pick<GameState, 'relicStars' | 'weaponForgeTier' | 'relicAffixes'>,
  relicId: string,
  doctrine: RtsDoctrineId,
): RtsRelicBuildEffect | null {
  const relic = RELIC_MAP[relicId];
  if (!relic) return null;
  const stars = state.relicStars[relicId] ?? 1;
  const forgeTier = state.weaponForgeTier[relicId] ?? 0;
  const grade2 = state.relicAffixes[relicId]?.filter(({ grade }) => grade === 2).length ?? 0;
  const powerScale = rtsRelicPowerScale(stars, forgeTier, grade2);
  const awakened = rtsRelicAwakened(stars, forgeTier);
  const soul = rtsRelicSoul(relicId);
  const signatureDoctrine = soul?.doctrine;
  const signatureActive = !!signatureDoctrine && signatureDoctrine === doctrine;
  return {
    relicId,
    archetype: relic.archetype,
    rarity: relic.rarity,
    powerScale,
    signatureDoctrine,
    signatureActive,
    awakened,
    soulKey: soul?.key,
  };
}

export function describeRelicBaseEffect(relic: RtsRelicBuildEffect): string {
  const r = relic.rarity;
  const scale = relic.powerScale ?? 1;
  const scaleTag = scale > 1.001 ? `（×${scale.toFixed(2)}）` : '';
  switch (relic.archetype) {
    case 'thunder':
      return `雷系器灵 · 前 45s 移速 +${Math.round(RTS_RELIC_EFFECTS.thunder[r] * scale * 100)}%${scaleTag}`;
    case 'formation':
      return `阵道器灵 · 祖庭关隘防 +${Math.round(RTS_RELIC_EFFECTS.formation[r] * scale * 100)}%${scaleTag}`;
    case 'sword':
      return `剑修器灵 · 合围穿透直削 +${Math.max(1, Math.round(RTS_RELIC_EFFECTS.sword[r] * scale))} 兵${scaleTag}`;
    case 'poison':
      return `蛊毒器灵 · 双技冷却 −${Math.round(Math.min(0.25, RTS_RELIC_EFFECTS.poison[r] * scale) * 100)}%${scaleTag}`;
    case 'universal': {
      const val = RTS_RELIC_EFFECTS.universal[r];
      return `通玄器灵 · 初始香火 +${Math.round(val.faith * scale)} · 祖庭 +${Math.round(val.troops * scale)} 兵${scaleTag}`;
    }
  }
}

export { isRelicSignatureForDoctrine } from './sectSignatures';
