/**
 * V11 玩家循环 · 去古文化高燃现代网文文案总库
 *
 * 风格红线：短促、利落、直指爽点（贴近《蛊真人》硬核算计与割草爆发感），
 * 严禁晦涩文言堆砌，严禁系统彩色 Emoji。
 */

import type {
  ArtifactTier,
  CapOverrideLine,
  DailyBeatId,
  ReincarnationArtifactId,
  StarterGuardianChoiceId,
  WorldBossId,
} from './playerLoopContract';
import {
  DAO_ORDINALS,
} from './daoLadder';
import type { SingularityId } from '../types/game';

/* ============================================================================
 * 一、开局 10 分钟「星宿初降」首发护道人 3 选 1 仪式文案
 * ========================================================================== */

export interface StarterGuardianPitch {
  id: StarterGuardianChoiceId;
  /** 极简大白话定位标签（3~7字，一眼看懂） */
  hookBadge: string;
  /** 推荐人群标签 */
  recommendLabel: string;
  /** 一句话选人推荐（现代直白爽点） */
  pitchLine: string;
  /** 实战最直观的三字/四字特点 */
  strengthTags: readonly [string, string];
  /** 入队宣言（短促霸气） */
  joinQuote: string;
}

export const STARTER_CEREMONY_COPY = {
  eyebrow: '开局十息 · 星宿初降',
  title: '择定你的首位护道人',
  skipIntroLabel: '跳过引子',
  bonusBannerTitle: '首领即赠 10 张请星令',
  bonusBannerDesc: '选完立刻直出第 2 位大能，自身境界 × 护道人 × 武器三核当场合龙！',
  introLines: [
    '你刚冲破炼气十关，头顶星盘却猛然裂开一道金缝——三道跨越星穹的五转大能真意正朝你压来。',
    '单打独斗太慢，从今天起，修仙不用一个人硬扛弹幕。',
    '挑一位最合手的大能带队进塔，再顺手收下十张请星令，直接开启小队割草！',
  ] as readonly [string, string, string],
  confirmPrefix: '迎请',
  confirmSuffix: '护道 · 领 10 张请星令',
} as const;

export const STARTER_GUARDIAN_PITCHES: Record<StarterGuardianChoiceId, StarterGuardianPitch> = {
  long_gong: {
    id: 'long_gong',
    hookBadge: '替你挡子弹',
    recommendLabel: '手残懒人首选',
    pitchLine: '自动卡在你前面用气墙硬吃弹幕，站他身后安心输出，绝不暴毙。',
    strengthTags: ['前排挡弹', '越残越硬'],
    joinQuote: '站在我背后，天塌了有气墙顶着。',
  },
  wu_yong: {
    id: 'wu_yong',
    hookBadge: '全屏风刃割草',
    recommendLabel: '极致割草爽感',
    pitchLine: '大龙卷一卷清半屏小怪，怪越多回怒越快，连闯挂机最省心。',
    strengthTags: ['龙卷清屏', '挂机神速'],
    joinQuote: '风起之处，杂鱼一扫而空。',
  },
  bo_qing: {
    id: 'bo_qing',
    hookBadge: '一剑斩杀妖王',
    recommendLabel: '专砍厚血妖王',
    pitchLine: '五指拳心剑专破重甲与霸体，妖王残血一刀直接斩首，过关最快。',
    strengthTags: ['破甲削定', '残血斩首'],
    joinQuote: '管他什么重甲妖王，一剑劈开便是。',
  },
};

/* ============================================================================
 * 二、五尊世界 BOSS 高燃文案、破局口诀与镇世魂晶商店清单
 * ========================================================================== */

export interface WorldBossCopy {
  id: WorldBossId;
  /** 登场 1 行霸气横幅 */
  entranceBanner: string;
  /** 1 句核心破局口诀（醒目提醒玩家怎么用割草打爆 BOSS） */
  counterMantra: string;
  /** 简短氛围句 */
  loreHook: string;
  /** 机制触发时的战内爆字 */
  mechanicCallout: string;
  /** 机制破局成功的战内爆字 */
  breakCallout: string;
  /** 日常 75s 讨伐结算语 */
  raidVictoryLine: string;
  /** 真身斩杀结算语 */
  trueKillVictoryLine: string;
  /** 真身未破鼓励语 */
  trueKillFailLine: string;
}

export const WORLD_BOSS_COPY: Record<WorldBossId, WorldBossCopy> = {
  red_furnace_lord: {
    id: 'red_furnace_lord',
    entranceBanner: '赤炉倾天，冥渊镇世——第一世巨兽降临！',
    counterMantra: '别硬刮铁壳！先割小妖用煞火把盾炸碎，8 秒 2.8 倍易伤直接灌爆！',
    loreHook: '背负熔岩赤炉的太古凶兽，肉身坚如神铁，却唯独怕座下妖潮反噬煞火。',
    mechanicCallout: '冥渊厚壳展开 · 速割小妖引煞火！',
    breakCallout: '破壳 · 2.8× 易伤！',
    raidVictoryLine: '煞火连环轰碎冥壳，今天又比昨天多拆了几管血！',
    trueKillVictoryLine: '赤炉崩碎！镇世碑刻名落印，第一世轮回「镇世印」正式点亮！',
    trueKillFailLine: '真身还差一口气——提一波武器与护道人，或手操聚怪更快炸盾再来！',
  },
  nether_bone_emperor: {
    id: 'nether_bone_emperor',
    entranceBanner: '万骨成海，幽火封疆——九幽万骨皇苏醒！',
    counterMantra: '专割骨兵叠满 20 层杀意！走位磁吸碧绿魂火，万魂齐射直接灌穿骨皇！',
    loreHook: '坐镇九幽白骨王座的旧纪魔皇，越是人海战术，越会成为你的杀意燃料。',
    mechanicCallout: '招魂骨海涌至 · 割草叠杀意吃魂火！',
    breakCallout: '万魂穿心齐射！',
    raidVictoryLine: '二十层杀意拉满，满屏魂火把万骨皇砸得节节碎管！',
    trueKillVictoryLine: '骨座倾颓！第二世轮回「镇世印」已亮，仙阶精粹与星陨玉常驻掉落开启！',
    trueKillFailLine: '前 20 秒把骨兵割满层再集中吃魂火，输出能再翻一截！',
  },
  vermilion_phoenix: {
    id: 'vermilion_phoenix',
    entranceBanner: '焚空羽落，烈焰涅槃——焚天朱雀残灵现世！',
    counterMantra: '别站桩！立刻冲阵割掉 3 座火羽柱断涅槃，捡满怒灵珠全队连开大招！',
    loreHook: '古神陨落后残留的不灭凤火，一旦让三柱合拢涅槃，满天火雨避无可避。',
    mechanicCallout: '焚天涅槃蓄力 · 速拆 3 座火羽柱！',
    breakCallout: '涅槃打断 · 满怒球雨！',
    raidVictoryLine: '三柱齐断、满怒连轰，硬生生把古神残灵按在地上拆了个痛快！',
    trueKillVictoryLine: '凤焰熄灭！第三世「镇世印」落成，仙窍灵材与星砂渠道全面打通！',
    trueKillFailLine: '手操切入三角妖柱拆柱不断大，比纯托管稳多打碎 3~5 管血！',
  },
  abyss_kun: {
    id: 'abyss_kun',
    entranceBanner: '吞星噬界，巨影遮穹——太古噬界鲲破空而来！',
    counterMantra: '擦弹、挡弹、割幼鲲狂充中央星核！满 100% 反手一炮清空弹幕炸回它脸上！',
    loreHook: '盘踞凡间天门前的星渊巨鲲，吞吐万千弹幕，却拦不住星核以彼之道还施彼身。',
    mechanicCallout: '星渊弹幕来袭 · 充能反噬星核！',
    breakCallout: '星核反噬 · 清屏真伤！',
    raidVictoryLine: '把鲲皇自己的漫天弹幕全炸回它脸上，这波以毒攻毒太解压！',
    trueKillVictoryLine: '噬界鲲伏诛！凡间终极「镇世印」圆满，九霄飞升仙劫额外庇护已就绪！',
    trueKillFailLine: '带龙公或气海老祖挡弹充能更快，星核一满立刻引爆反杀！',
  },
  chaos_sovereign: {
    id: 'chaos_sovereign',
    entranceBanner: '混沌初开，万法归墟——上界原初魔神降临！',
    counterMantra: '盯紧顶部双相轮转胶囊！割草破机制同步拉满，冲击无尽碎管极限！',
    loreHook: '盘踞上界无尽深渊的原初魔神，轮转诸界法则，是检验满星太古神器的终极试金石。',
    mechanicCallout: '混沌双相轮转 · 顺势割草破招！',
    breakCallout: '法则反噬 · 魔神震颤！',
    raidVictoryLine: '深渊魔神又被多削数管，上界仙源与满星神器触手可及！',
    trueKillVictoryLine: '原初魔神真身斩落！你的名号已刻入上界无尽镇世碑！',
    trueKillFailLine: '调整神器星阶与护道阵容，看准双相切换窗口打满爆发！',
  },
};

export interface WorldBossShopItemSpec {
  id: string;
  name: string;
  tag: string;
  costCrystals: number;
  desc: string;
  limitLabel: string;
  maxPurchases?: number;
  highlight?: boolean;
}

export const WORLD_BOSS_SHOP_CATALOG: readonly WorldBossShopItemSpec[] = [
  {
    id: 'rebirth_seal',
    name: '轮回信物',
    tag: '天门必备',
    costCrystals: 8,
    desc: '点亮本世轮回天门「天命印」的唯一信物，约 3~4 天日常稳定集齐。',
    limitLabel: '本世按需兑换',
    highlight: true,
  },
  {
    id: 'venerable_jade_pack',
    name: '尊者星陨玉 ×3',
    tag: '尊者追梦',
    costCrystals: 14,
    desc: '用于在尊者占星台定向锁定星宿、红莲或幽魂魔尊。',
    limitLabel: '限购 3 次/世',
    maxPurchases: 3,
  },
  {
    id: 'star_tokens_pack',
    name: '请星令 ×5',
    tag: '护道补强',
    costCrystals: 10,
    desc: '直接补足请星台半组十连，加速主力护道人冲七转/八转。',
    limitLabel: '限购 4 次/世',
    maxPurchases: 4,
  },
  {
    id: 'immortal_gu_essence',
    name: '仙阶仙蛊精粹 ×25',
    tag: '本命改命',
    costCrystals: 9,
    desc: '直冲护道人 L2 本命仙蛊 10/20 级关键机制拐点。',
    limitLabel: '限购 6 次/世',
    maxPurchases: 6,
  },
  {
    id: 'aperture_material_box',
    name: '仙窍灵材匣 ×12',
    tag: '仙窍联动',
    costCrystals: 11,
    desc: '加速点亮八转护道人 3/9 格仙窍联动，激活全队质变。',
    limitLabel: '限购 5 次/世',
    maxPurchases: 5,
  },
] as const;

/* ============================================================================
 * 三、九件太古轮回神器文案 × 3/6/9 收藏羁绊
 * ========================================================================== */

export interface ArtifactStoryCopy {
  id: ReincarnationArtifactId;
  /** 首转揭幕霸气台词 */
  revealQuote: string;
  /** 1★ 大白话爽点 */
  thrill1Star: string;
  /** 5★ 满星终极质变 */
  thrill5Star: string;
  /** 适合什么打法 */
  bestFor: string;
}

export const ARTIFACT_TIER_LABELS: Record<ArtifactTier, { label: string; badge: string }> = {
  genesis: { label: '启世三神器', badge: '首转必现' },
  breach: { label: '破界神器', badge: '二世入池' },
  sovereign: { label: '执天神物', badge: '三世入池' },
};

export const ARTIFACT_CEREMONY_COPY = {
  eyebrow: '轮回功成 · 永不封印',
  title: '太古轮回神器殿',
  ceremonyHeadline: '天门已开，择一件太古神器入魂！',
  ceremonySub: '所选神器跨世 100% 永不封印，重回炼气第一关即刻生效——把前世卡关的旧塔像割草一样踩平！',
  codexSubtitle: '跨世永久生效，消耗「镇世魂晶」可将已拥有的神器一路升至 5★ 终极质变。',
  confirmPickLabel: '选定入魂 · 永驻丹田',
} as const;

export const ARTIFACT_STORY_COPY: Record<ReincarnationArtifactId, ArtifactStoryCopy> = {
  ten_thousand_swords_box: {
    id: 'ten_thousand_swords_box',
    revealQuote: '匣开万剑出，旧世两百关不过一剑割草之地。',
    thrill1Star: '炼气进图直接自带护体剑域自动清怪，打前世通过的旧层伤害翻 2.5 倍！',
    thrill5Star: '剑域扩大一倍、旧层伤害翻 4 倍，每杀 12 只怪自动齐射无视防御剑雨轰 Boss！',
    bestFor: '进图割草秒清屏，重修手感最炸裂',
  },
  spring_autumn_mirror: {
    id: 'spring_autumn_mirror',
    revealQuote: '镜映春秋路，缩地连跳五关，印钞速度直接翻倍。',
    thrill1Star: '全盘挂机灵石和修为永久翻倍；旧域碾压时赢 1 关连跳 5 关，跳过的灵石全额照发！',
    thrill5Star: '挂机翻 3.2 倍，旧域每战直跳 10 关直奔大妖王，20 分钟重返前世巅峰！',
    bestFor: '极速跳关收菜党，重修节奏最快',
  },
  star_myriad_seal: {
    id: 'star_myriad_seal',
    revealQuote: '一印镇群星，炼气之身亦敢放九转大能横推凡尘。',
    thrill1Star: '护道人境界解封永久提前 +2 阶、全属性 +35%，每天打世界 BOSS 魂晶还多拿 25%！',
    thrill5Star: '提前解封 +3 阶、全属性 +75%，进场全队护道人直接满怒起手放一轮大招！',
    bestFor: '死命养护道人流，前期直接带大哥横扫',
  },
  heaven_palm_bottle: {
    id: 'heaven_palm_bottle',
    revealQuote: '青瓶滴绿液，灵田翻倍催熟，一炉出双丹。',
    thrill1Star: '洞府灵草与练功大阵效率 ×2.2，成丹必出双份，丹道阵道经验涨速 +80%！',
    thrill5Star: '洞府效率 ×3.5，炼丹无视火候稳出上品/仙品，种田嗑药彻底永动！',
    bestFor: '丹阵双修与高倍挂机修为流',
  },
  demon_blood_gourd: {
    id: 'demon_blood_gourd',
    revealQuote: '越是心魔肆虐，我兜里的劫池翻得越疯。',
    thrill1Star: '贪宝妖与劫化妖将出现率翻倍，劫池保底 +0.5×，翻车折损从 50% 骤降到 15%！',
    thrill5Star: '劫池保底 +1.2×，砍死心魔化身额外爆镇世魂晶并刷新聚宝匣金光单元！',
    bestFor: '高倍率连闯赌狗与暴富收割流',
  },
  kunlun_forge_anvil: {
    id: 'kunlun_forge_anvil',
    revealQuote: '昆仑神砧落锤处，凡胎境界也锁不住神兵锋芒。',
    thrill1Star: '全部武器强化上限无视境界直接 +25 级，免费跳级概率翻倍，拆武器器魄 +60%！',
    thrill5Star: '武器上限硬顶 +50 级，器魄 +120%，每强 20 级再挂一条永久锻神破甲伤！',
    bestFor: '死磕主武器暴力数值党',
  },
  primordial_dao_stele: {
    id: 'primordial_dao_stele',
    revealQuote: '鸿蒙刻七道，举手投足皆是道行暴涨。',
    thrill1Star: '全七大道自然经验获取永久翻倍，每升 1 重大道给主角叠加独立全伤 +3%！',
    thrill5Star: '七大道经验 ×3.2，境界破限时可同时吃下副大道 50% 破限额度！',
    bestFor: '中后期冲刺多大道尊者破限流',
  },
  world_bell: {
    id: 'world_bell',
    revealQuote: '钟鸣镇四海，割草炸盾效率翻倍，天天多刷一回。',
    thrill1Star: '世界 BOSS 割草炸盾与叠层效率翻倍，讨伐令上限 +2 且每天白送 1 次免费讨伐！',
    thrill5Star: '世界 BOSS 最后 15 秒触发洪钟镇界（全队必爆+攻速暴涨），魂晶再 +40%！',
    bestFor: '冲刺世界 BOSS 高碎管榜与速刷魂晶',
  },
  eternal_chronicle: {
    id: 'eternal_chronicle',
    revealQuote: '集齐万古神物之日，凡间一切界壁尽数崩塌。',
    thrill1Star: '每多 1 件其他神器，全队攻防与修为产速独立 +12%；每次轮回还能多留 1 道命格！',
    thrill5Star: '每件增益冲至 +20%，凡间所有境界压制衰减统一砍半，终局质变登顶！',
    bestFor: '集卡大后期全属性暴涨核心',
  },
};

export interface ArtifactBondSpec {
  count: 3 | 6 | 9;
  name: string;
  shortBonus: string;
  detail: string;
}

export const ARTIFACT_COLLECTION_BONDS: readonly ArtifactBondSpec[] = [
  {
    count: 3,
    name: '三器初鸣',
    shortBonus: '全队攻防 +20% · 离线满效 +4h',
    detail: '集齐任意 3 件太古神器，全队基础攻防永久 +20%，挂机离线满效延长 4 小时。',
  },
  {
    count: 6,
    name: '六合镇界',
    shortBonus: '全伤害 +35% · 世界 BOSS 魂晶 +20%',
    detail: '集齐任意 6 件太古神器，全队最终伤害独立 +35%，每日世界 BOSS 镇世魂晶额外 +20%。',
  },
  {
    count: 9,
    name: '问鼎长生',
    shortBonus: '境界压制减半 · 全大道经验 +50%',
    detail: '九件太古神器圆满归位！凡间一切境界压制衰减减半，七大道自然经验获取再 +50%。',
  },
] as const;

/* ============================================================================
 * 四、轮回天门四印 × 每日四拍 × 大道破限大白话文案
 * ========================================================================== */

export const REBIRTH_GATE_COPY = {
  eyebrow: '中长线轮回门槛 · 轮回天门四印',
  compactLabel: '轮回天门',
  readyBadge: '四印齐备',
  readyCta: '推开轮回天门！',
  pendingArtifactCta: '踏入太古神器殿 · 三选一',
  keepPromise: '护道人 · 历史器谱 · 大道阶位 · 镇世碑 · 太古神器 100% 跨世保留',
  barrierPrefix: '柔性凡胎界壁提示：',
  barrierSuffix: '关起受太古界壁压制，凑齐四印推开天门领启世神器后再横推最痛快。',
  sealSubtitles: {
    realm: '稳步渡劫破大境',
    tower: '推塔直通本世末关',
    world_boss: '斩杀当世巨兽真身',
    rebirth_seals: '每日世界 BOSS 攒魂晶兑换',
  } as const,
} as const;

export const DAILY_ROUTINE_COPY = {
  title: '每日 15 分钟四拍',
  subtitle: '四拍走完不漏大头，讨伐令最多蓄积 3 天，漏打也不亏',
  ticketTag: '讨伐令',
  stockpileHint: '每 12 小时补 1 枚 · 最多蓄 3 日',
  allDoneLine: '今日四拍全齐，该爽的都拿满了！放心挂机或随时手操冲新纪录。',
  beatTips: {
    coffer_harvest: '聚宝匣金光 + 洞府灵草练功阵一键入袋',
    world_boss_raid: '打完 75s 割草讨伐或 90% 扫荡领镇世魂晶',
    core_upgrade_push: '资源砸境界/护道人/武器，进塔无缝连闯',
    star_dao_craft: '十连请星、压炉上品丹、看一眼后天大质变',
  } satisfies Record<DailyBeatId, string>,
} as const;

export const FUTURE_HORIZON_COPY = {
  eyebrow: '仙途前瞻 · 未来三站',
  title: '前方三大爽点与囤货清单',
  subtitle: '只看眼皮底下最近 3 个大节点，不提前塞杂物，该留什么一目了然。',
  unlockLabel: '开启条件',
  hookLabel: '开启后爽在哪',
  hoardLabel: '现在就能提前准备',
  emptyText: '凡间核心系统已悉数洞开，前方唯有上界深渊与九件满星神器等你问鼎！',
} as const;

export const DAO_DISPLAY_NAMES: Record<SingularityId, string> = {
  gear_soul: '剑道',
  talent_sovereign: '星道',
  cave_world: '阵道',
  alchemy_sage: '丹道',
  meridian_innate: '脉道',
  sect_court: '宗道',
  market_tycoon: '商道',
};

export const CAP_DIMENSION_NAMES: Record<CapOverrideLine['dimension'], string> = {
  weapon: '武器强化上限',
  guardian: '护道人解封上限',
  formation: '练功大阵上限',
  alchemy: '可服丹药上限',
  meridian: '肉身神识上限',
  sect: '宗门亲传席位',
  market: '仙坊奇货品阶',
};

export function daoRankTitle(tier: number): string {
  const clamped = Math.max(0, Math.min(DAO_ORDINALS.length - 1, Math.floor(tier)));
  return DAO_ORDINALS[clamped];
}

/**
 * 将 CapOverrideLine 格式化为大白话破限文案
 * - 未破限时：提示「境界上限 · 破境或提升 XX 道可继续放开」
 * - 已破限时：醒目拼接「金丹 Lv.100 + 剑道大宗师破限 +42 = Lv.142」
 */
export function formatCapOverrideCopy(
  line: CapOverrideLine,
  realmName?: string,
): {
  headline: string;
  formula: string;
  hint: string;
  daoBadge: string;
} {
  const daoName = DAO_DISPLAY_NAMES[line.dao];
  const rankName = daoRankTitle(line.daoTier);
  const dimName = CAP_DIMENSION_NAMES[line.dimension];
  const hasRealmPrefix = Boolean(realmName && line.baseLabel.startsWith(realmName));
  const baseWithRealm = !realmName || hasRealmPrefix ? line.baseLabel : `${realmName} ${line.baseLabel}`;

  if (!line.lifted) {
    return {
      headline: `${dimName}：${line.effectiveLabel}`,
      formula: baseWithRealm,
      hint: `受当前境界限制 · 突破下境或提升${daoName}（当前${rankName}）即可放开天花板`,
      daoBadge: `${daoName} · ${rankName}`,
    };
  }

  // realmCapEngine 已在 effectiveLabel 拼好完整等式（如「金丹大道 Lv.100 + 剑道大宗师破限 +42 = Lv.142」）时直接复用
  let formula: string;
  if (line.effectiveLabel.includes(' = ')) {
    formula = line.effectiveLabel;
  } else if (line.overrideLabel) {
    const overrideHasDao = line.overrideLabel.includes(daoName) || line.overrideLabel.includes('破限');
    const overrideSegment = overrideHasDao
      ? line.overrideLabel
      : `${daoName}${rankName}破限 ${line.overrideLabel}`;
    formula = `${baseWithRealm} + ${overrideSegment} = ${line.effectiveLabel}`;
  } else {
    formula = `${baseWithRealm} → ${line.effectiveLabel}`;
  }

  return {
    headline: `${dimName}已破限：${line.effectiveLabel}`,
    formula,
    hint: `${daoName}${rankName}强行击穿境界压制，跨世永久生效！`,
    daoBadge: `${daoName}${rankName}破限`,
  };
}
