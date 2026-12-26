import type { SingularityId } from '../types/game';

export type GuardianFaction = 'court' | 'shadow' | 'domains' | 'rogue' | 'venerable';
export type GuardianRegularFaction = Exclude<GuardianFaction, 'venerable'>;
export type GuardianRole = 'tank' | 'healer' | 'dps' | 'control' | 'support';
export type GuardianPoolId = 'standard' | 'faction' | 'venerable';
export type StarReflectionId = 'sect' | 'formation' | 'alchemy' | 'meridian' | 'merchant' | 'sword_sync' | 'sword_lone';
export type StarTacticMode = 'balanced' | 'interrupt' | 'protect';

export type GuardianId =
  | 'long_gong' | 'feng_jiuge' | 'chen_yi'
  | 'bo_qing' | 'bai_ningbing' | 'zi_shan'
  | 'wu_yong' | 'lu_weiyin' | 'hei_loulan'
  | 'dongfang_changfan' | 'qihai_laozu' | 'chu_du'
  | 'xing_su' | 'hong_lian' | 'you_hun';

export interface GuardianMilestoneSpec {
  level: number;
  title: string;
  summary: string;
}

export interface GuardianCombatProfile {
  /** 理想与主角的距离（竞技场坐标单位，1单位 ≈ 50px） */
  anchorDistance: number;
  /** 攻击射程 */
  attackRange: number;
  /** 移动速率（相对于主角基础步速倍率） */
  speedScale: number;
  hpScale: number;
  attackScale: number;
  shieldScale: number;
  /** 基础普攻间隔（120Hz ticks） */
  basicInterval: number;
  /** 招牌小技能冷却（ticks） */
  skillCooldown: number;
  /** 是否能物理拦截敌方飞行弹幕 */
  blocksProjectiles?: boolean;
  /** 普攻与特效主色 */
  color: string;
  accent: string;
}

export interface StarGuardianConfig {
  id: GuardianId;
  name: string;
  title: string;
  faction: GuardianFaction;
  role: GuardianRole;
  path: string;
  rarity: 'elite' | 'venerable';
  /** 供美术/生图 Agent 后续无缝替换的立绘路径；缺失时自动降级为高辨识度水墨名章立绘 */
  portraitSrc: string;
  sigil: string;
  tagline: string;
  aiStyle: string;
  ultimateName: string;
  ultimateDesc: string;
  skill2Name: string;
  skill2Desc: string;
  passive3Name: string;
  passive3Desc: string;
  natalGu: {
    name: string;
    milestones: readonly [GuardianMilestoneSpec, GuardianMilestoneSpec, GuardianMilestoneSpec];
  };
  aperture: {
    name: string;
    tier3: GuardianMilestoneSpec;
    tier9: GuardianMilestoneSpec;
  };
  engrave: {
    e30: GuardianMilestoneSpec;
    e60: GuardianMilestoneSpec;
  };
  combat: GuardianCombatProfile;
}

export const GUARDIAN_FACTIONS: Record<GuardianFaction, {
  name: string;
  short: string;
  color: string;
  desc: string;
}> = {
  court: { name: '中洲天庭', short: '天庭', color: '#e5b95c', desc: '铁壁防御、团队续航与大局压制' },
  shadow: { name: '影宗魔道', short: '魔道', color: '#c084fc', desc: '极致爆发、破甲斩杀与冷酷控场' },
  domains: { name: '五域豪强', short: '五域', color: '#5ad6b0', desc: '大范围割草清屏、掩体护主与重装破阵' },
  rogue: { name: '散修奇人', short: '散修', color: '#60b8f0', desc: '极速充能、反弹弹幕与霸体死战' },
  venerable: { name: '九转尊者', short: '尊者', color: '#f26a5b', desc: '超然阵营，自动补齐主力阵营光环并自带尊者压制' },
};

export const REGULAR_FACTIONS: readonly GuardianRegularFaction[] = ['court', 'shadow', 'domains', 'rogue'];

/** 克制链：天庭 → 影宗魔道 → 散修奇人 → 五域豪强 → 天庭 */
export const FACTION_COUNTERS: Record<GuardianRegularFaction, GuardianRegularFaction> = {
  court: 'shadow',
  shadow: 'rogue',
  rogue: 'domains',
  domains: 'court',
};

export const GUARDIAN_ROLES: Record<GuardianRole, { name: string; short: string; color: string }> = {
  tank: { name: '主坦·前排挡弹', short: '主坦', color: '#e5b95c' },
  healer: { name: '治疗·护盾保主', short: '治疗', color: '#4fd1c5' },
  dps: { name: '主C·割草斩杀', short: '主C', color: '#f07167' },
  control: { name: '控场·聚怪打断', short: '控场', color: '#b78bfa' },
  support: { name: '辅助·充能增益', short: '辅助', color: '#6ec3ff' },
};

export interface GuardianRankDef {
  rank: number;
  label: string;
  short: string;
  borderTone: 'violet' | 'violet-bright' | 'gold' | 'gold-bright' | 'crimson' | 'crimson-bright' | 'jade-white' | 'venerable';
  powerMult: number;
  /** 从上一阶升到本阶所需（常规大能 / 先天尊者） */
  eliteCost: { copies: number; traces: number };
  venerableCost: { copies: number; traces: number };
  unlockNote: string;
}

/**
 * 12 档完整转数表（Rank 0 = 五转凡巅 → Rank 6 = 八转大能 → Rank 7 = 九转一重 → Rank 11 = 九转圆满）
 * - 常规 12 大能：初始 Rank 0（五转），累计 5 本体升到 Rank 6（八转大能）
 * - 先天 3 尊者：初始 Rank 2（六转仙躯），累计 8 本体升到 Rank 6（八转巅峰）
 */
export const GUARDIAN_RANKS: readonly GuardianRankDef[] = [
  { rank: 0, label: '五转', short: '五转', borderTone: 'violet', powerMult: 1.00, eliteCost: { copies: 0, traces: 0 }, venerableCost: { copies: 0, traces: 0 }, unlockNote: '解锁普攻、1技能与招牌大招，靠星台共鸣直接上场' },
  { rank: 1, label: '五转巅峰', short: '五转巅', borderTone: 'violet-bright', powerMult: 1.14, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 0, traces: 0 }, unlockNote: '解锁 2 技能，AI 战术行为全面激活' },
  { rank: 2, label: '六转升仙', short: '六转', borderTone: 'gold', powerMult: 1.32, eliteCost: { copies: 0, traces: 60 }, venerableCost: { copies: 0, traces: 0 }, unlockNote: '凡仙质变：解锁 3 技能核心仙道被动光环' },
  { rank: 3, label: '六转巅峰', short: '六转巅', borderTone: 'gold-bright', powerMult: 1.50, eliteCost: { copies: 1, traces: 60 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '招牌大招进化为二阶仙道杀招' },
  { rank: 4, label: '七转大成', short: '七转', borderTone: 'crimson', powerMult: 1.74, eliteCost: { copies: 0, traces: 120 }, venerableCost: { copies: 2, traces: 0 }, unlockNote: '开启 L2【本命仙蛊（1~30级）】，迎来改命大质变' },
  { rank: 5, label: '七转巅峰', short: '七转巅', borderTone: 'crimson-bright', powerMult: 1.96, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 2, traces: 0 }, unlockNote: '杀招破定与覆盖范围大幅提升' },
  { rank: 6, label: '八转大能', short: '八转', borderTone: 'jade-white', powerMult: 2.26, eliteCost: { copies: 1, traces: 120 }, venerableCost: { copies: 2, traces: 0 }, unlockNote: '战场造型蜕变 + 开启 L3【仙窍联动（3/9格）】' },
  { rank: 7, label: '九转一重', short: '九转1', borderTone: 'venerable', powerMult: 2.52, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '开启 L4【道痕铭刻（30/60刻）】，迈入尊者层次' },
  { rank: 8, label: '九转二重', short: '九转2', borderTone: 'venerable', powerMult: 2.74, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '全属性深化，护道压制增强' },
  { rank: 9, label: '九转三重', short: '九转3', borderTone: 'venerable', powerMult: 2.96, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '全属性深化，大招回能加快' },
  { rank: 10, label: '九转四重', short: '九转4', borderTone: 'venerable', powerMult: 3.18, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '全属性深化，破定与生存登顶' },
  { rank: 11, label: '九转圆满', short: '九转满', borderTone: 'venerable', powerMult: 3.45, eliteCost: { copies: 1, traces: 0 }, venerableCost: { copies: 1, traces: 0 }, unlockNote: '圆满无缺，后续重复本体自动转为 30 天机碎玉' },
] as const;

export const MAX_GUARDIAN_RANK = GUARDIAN_RANKS.length - 1;
export const MAX_NATAL_GU_LEVEL = 30;
export const MAX_APERTURE_COUNT = 9;
export const MAX_ENGRAVE_LEVEL = 60;

/** 供美术/生图 Agent 放入 public/art/guardians/<id>.webp 后自动加载，未就绪时由 GuardianPortrait 优雅回退 */
const GUARDIAN_ART_DIR = ['', 'art', 'guardians'].join('/');
export function guardianPortraitUrl(id: GuardianId): string {
  return `${GUARDIAN_ART_DIR}/${id}.webp`;
}

export const STAR_GUARDIANS: readonly StarGuardianConfig[] = [
  // ============ 中洲天庭 ============
  {
    id: 'long_gong',
    name: '龙公',
    title: '气道龙人 · 天庭镇山柱',
    faction: 'court',
    role: 'tank',
    path: '气道 / 变化道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('long_gong'),
    sigil: '龙',
    tagline: '顶在最前面硬吃子弹的第一主坦，濒死还能靠《三气归来》满血复活。',
    aiStyle: '主动插到主角和妖王/弹幕源之间开气墙拦子弹，血量越低护甲越厚。',
    ultimateName: '三气归来',
    ultimateDesc: '强抽天地人三气，回复大量气血与厚重气盾，同时震退周围敌群。',
    skill2Name: '龙人镇岳墙',
    skill2Desc: '在身前撑起弧形气墙，直接吞掉飞向主角的敌方子弹并吸引仇恨。',
    passive3Name: '龙威抗压',
    passive3Desc: '血量每下降 10%，减伤提高 4%，对妖王蓄力技能天然抗性更高。',
    natalGu: {
      name: '气墙仙蛊',
      milestones: [
        { level: 10, title: '吞弹回盾', summary: '气墙每挡下 1 发敌方子弹，回复自身 4% 最大护盾。' },
        { level: 20, title: '龙威嘲讽', summary: '开气墙时强制拉住全屏精英和冲锋怪仇恨，保护主角安稳输出。' },
        { level: 30, title: '三气锁命', summary: '每场首次濒死强制触发满额《三气归来》，满血满盾并炸飞全屏小怪！' },
      ],
    },
    aperture: {
      name: '龙庭仙窍',
      tier3: { level: 3, title: '起手厚盾', summary: '进场直接自带 45% 气血厚盾，开局就能顶脸吃伤害。' },
      tier9: { level: 9, title: '盾后护主', summary: '主角站在龙公身后近距离输出时，同步享受 40% 减伤与免控。' },
    },
    engrave: {
      e30: { level: 30, title: '气墙拓宽', summary: '弹幕拦截范围扩大 45%，能替全队挡住成片扇形弹幕。' },
      e60: { level: 60, title: '龙息反震', summary: '累计挡满 8 发子弹自动震出龙息波，击晕小怪并削减妖王定力。' },
    },
    combat: { anchorDistance: 1.9, attackRange: 2.3, speedScale: 0.96, hpScale: 1.55, attackScale: 0.72, shieldScale: 1.65, basicInterval: 64, skillCooldown: 360, blocksProjectiles: true, color: '#e5b95c', accent: '#fff1c1' },
  },
  {
    id: 'feng_jiuge',
    name: '凤九歌',
    title: '音道奇才 · 命运咏唱者',
    faction: 'court',
    role: 'support',
    path: '音道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('feng_jiuge'),
    sigil: '歌',
    tagline: '边打边给全队猛拉攻速和怒气的全能辅助，唱起《命运歌》直接扭转战局。',
    aiStyle: '中距离灵活游走，持续放音波清小怪并给全队叠加速增益。',
    ultimateName: '命运歌',
    ultimateDesc: '奏响命运乐章，全队攻速与回能暴涨，同时压低妖王的攻击与防御。',
    skill2Name: '九音连环',
    skill2Desc: '连发三道穿透音刃打击敌群，每命中敌人就为全队叠加一层战意加速。',
    passive3Name: '离歌共鸣',
    passive3Desc: '战斗时间越长，凤九歌的音波威力和团队增益越高。',
    natalGu: {
      name: '命运仙蛊',
      milestones: [
        { level: 10, title: '连环加速', summary: '《九音连环》每次命中叠加全队 3% 攻速（最多 10 层）。' },
        { level: 20, title: '清音净尘', summary: '唱响《命运歌》时净化全队负面状态并瞬间补 15% 护盾。' },
        { level: 30, title: '运势偏转', summary: '《命运歌》期间全队暴击率 +25%，敌人攻击有 25% 概率直接打偏！' },
      ],
    },
    aperture: {
      name: '风雅仙窍',
      tier3: { level: 3, title: '先手起调', summary: '开场 3 秒立刻自动甩出一轮小音刃，让全队抢先起速。' },
      tier9: { level: 9, title: '群音和鸣', summary: '任意队友放大招后，凤九歌免费补炸一道音爆并给全队回 15% 怒气。' },
    },
    engrave: {
      e30: { level: 30, title: '音刃贯穿', summary: '普攻音波变为直线贯穿伤害，顺带帮队伍收割远程脆皮。' },
      e60: { level: 60, title: '命运双奏', summary: '《命运歌》持续时间延长 50%，几乎全程覆盖高难 Boss 战。' },
    },
    combat: { anchorDistance: 2.8, attackRange: 6.2, speedScale: 1.06, hpScale: 1.02, attackScale: 0.92, shieldScale: 0.95, basicInterval: 54, skillCooldown: 340, color: '#f0c975', accent: '#9be7d8' },
  },
  {
    id: 'chen_yi',
    name: '陈衣',
    title: '元莲传人 · 因果神树',
    faction: 'court',
    role: 'healer',
    path: '木道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('chen_yi'),
    sigil: '树',
    tagline: '全游戏最稳的核心大奶，在地上种出绿圈神树狂抬血，30 级仙蛊还能替主角挡死！',
    aiStyle: '紧跟后排安全距离，谁血量掉了就在谁脚下种神树回血圈。',
    ultimateName: '因果神树',
    ultimateDesc: '在战场种下一棵大范围青绿神树，圈内主角与护道人持续大口回血并回盾。',
    skill2Name: '青木甘霖',
    skill2Desc: '向血量最低的友军射出青木灵链，瞬间回复气血并清除灼烧与减速。',
    passive3Name: '生生不息',
    passive3Desc: '治疗量越高，全队护体真元的脱战回复速度越快。',
    natalGu: {
      name: '因果神树仙蛊',
      milestones: [
        { level: 10, title: '溢疗转盾', summary: '溢出的治疗量 70% 自动转化为护体护盾，永不浪费。' },
        { level: 20, title: '林荫疾行', summary: '站在神树圈内的友军移速 +25%，免疫减速与毒伤。' },
        { level: 30, title: '枯树替死', summary: '主角吃致命一击时神树自动枯萎替死：锁血无敌 2 秒并瞬间回 50% 血！' },
      ],
    },
    aperture: {
      name: '元莲木窍',
      tier3: { level: 3, title: '开局种树', summary: '进场 2 秒直接种下首棵因果神树，无需苦等攒怒。' },
      tier9: { level: 9, title: '青藤拉魂', summary: '护道人倒地化成星灯时，陈衣远程射出木藤直接将其拉起满盾复活！' },
    },
    engrave: {
      e30: { level: 30, title: '甘霖倍增', summary: '神树范围扩大 30%，单次治疗量再提高 35%。' },
      e60: { level: 60, title: '双树同春', summary: '场上最多可同时存在两棵神树，全图覆盖永动机续航。' },
    },
    combat: { anchorDistance: 3.1, attackRange: 6.4, speedScale: 1.0, hpScale: 1.15, attackScale: 0.65, shieldScale: 1.15, basicInterval: 68, skillCooldown: 300, color: '#4fd1c5', accent: '#b7f7e6' },
  },

  // ============ 影宗 / 魔道 ============
  {
    id: 'bo_qing',
    name: '薄青',
    title: '剑劈五洲 · 剑道亚仙尊',
    faction: 'shadow',
    role: 'dps',
    path: '剑道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('bo_qing'),
    sigil: '剑',
    tagline: '专克重甲与高血妖王的单体斩杀王，一招《五指拳心剑》劈碎一切护盾与霸体。',
    aiStyle: '盯死血量最高的妖王和精英怪贴身猛切，爆发极高。',
    ultimateName: '五指拳心剑',
    ultimateDesc: '短暂蓄势后斩出贯穿全场的极致剑光，造成恐怖单体破甲伤害并巨额削定。',
    skill2Name: '剑劈五洲',
    skill2Desc: '向目标突刺并挥出三道扇形剑气，对破定状态的敌人伤害翻倍。',
    passive3Name: '锋芒毕露',
    passive3Desc: '每次命中同一目标都会叠高剑伤，越打妖王越痛。',
    natalGu: {
      name: '剑刃仙蛊',
      milestones: [
        { level: 10, title: '碎盾破定', summary: '对妖王与盾妖的破定速度直接提高 50%。' },
        { level: 20, title: '裂甲剑痕', summary: '每次剑气命中永久削减目标 4% 防御（上限 48%）。' },
        { level: 30, title: '一剑斩首', summary: '敌人血量低于 16%（妖王 10%）时，五指拳心剑直接无视护盾一刀秒杀！' },
      ],
    },
    aperture: {
      name: '青剑仙窍',
      tier3: { level: 3, title: '首剑三倍', summary: '登场第一发剑气必定触发 3 倍破甲红暴。' },
      tier9: { level: 9, title: '破定处刑', summary: '薄青在场时，全队打在破定妖王身上的伤害独立 ×1.35。' },
    },
    engrave: {
      e30: { level: 30, title: '斩杀扩容', summary: '妖王斩杀线放宽至 14%，小怪斩杀线放宽至 22%。' },
      e60: { level: 60, title: '双指连斩', summary: '释放《五指拳心剑》后 1 秒免费追加一道 65% 威力的余韵剑光。' },
    },
    combat: { anchorDistance: 2.3, attackRange: 4.5, speedScale: 1.15, hpScale: 0.98, attackScale: 1.48, shieldScale: 0.88, basicInterval: 46, skillCooldown: 330, color: '#d8b4fe', accent: '#ffffff' },
  },
  {
    id: 'bai_ningbing',
    name: '白凝冰',
    title: '北冥冰魄 · 极寒狂客',
    faction: 'shadow',
    role: 'control',
    path: '冰雪道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('bai_ningbing'),
    sigil: '冰',
    tagline: '又疯又能冻的冰雪刺客，冻住满屏弹幕和怪群，残血开《白相》无敌反杀。',
    aiStyle: '高速穿梭于怪群边缘释放冰浪，专门冻结冲脸怪与飞行弹幕。',
    ultimateName: '北冥冰潮',
    ultimateDesc: '席卷全场的极寒风暴，冻结大群妖兽并把敌方飞行弹幕冻成龟速冰块！',
    skill2Name: '冰刃突袭',
    skill2Desc: '瞬身切向敌群挥出冰刃，给沿途目标挂上强力减速与冰冻。',
    passive3Name: '北冥冰魄体',
    passive3Desc: '生命越低攻击越疯狂，暴击附带冰屑溅射伤害。',
    natalGu: {
      name: '白相仙蛊',
      milestones: [
        { level: 10, title: '闪避碎弹', summary: '被白凝冰冻住的敌方子弹，主角闪避穿过时可以直接撞碎清屏！' },
        { level: 20, title: '碎冰连锁', summary: '冰冻结束或被击破时触发大范围冰爆伤害。' },
        { level: 30, title: '极寒白相', summary: '血量首次跌破 30% 进入 4 秒绝对无敌冰身，狂喷冰刺并瞬间冻住全场 2.5 秒！' },
      ],
    },
    aperture: {
      name: '北冥冰窍',
      tier3: { level: 3, title: '踏冰无敌', summary: '突进技能自带 0.35 秒无敌帧，高难弹幕下生存翻倍。' },
      tier9: { level: 9, title: '脆冰易伤', summary: '全队攻击被减速或冰冻的敌人时，暴击伤害直接 +45%。' },
    },
    engrave: {
      e30: { level: 30, title: '冰爆扩张', summary: '冰爆半径扩大 40%，割草成片炸裂更爽。' },
      e60: { level: 60, title: '永冻延展', summary: '冰冻与减速持续时间延长 50%，强控压制拉满。' },
    },
    combat: { anchorDistance: 2.5, attackRange: 4.8, speedScale: 1.18, hpScale: 0.94, attackScale: 1.18, shieldScale: 0.95, basicInterval: 48, skillCooldown: 310, color: '#93e5ff', accent: '#e0f7ff' },
  },
  {
    id: 'zi_shan',
    name: '紫山真君',
    title: '智道军师 · 算尽天机',
    faction: 'shadow',
    role: 'control',
    path: '智道 / 魂道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('zi_shan'),
    sigil: '智',
    tagline: '专治各种难缠妖王的冷血军师，给全场挂易伤破绽，还能自动打断妖王读条！',
    aiStyle: '游走后排给所有敌人贴破绽标记，盯着妖王红圈读条放打断技。',
    ultimateName: '智海镇魂',
    ultimateDesc: '展开紫色智道念头风暴，让全场敌人进入易伤破绽状态并削减其攻速。',
    skill2Name: '破绽推演',
    skill2Desc: '锁定最强敌人识破弱点，使其承受伤害大幅提升并缩减全队技能冷却。',
    passive3Name: '紫山余智',
    passive3Desc: '在场时主角和护道人技能回转更快，挂破绽的敌人更容易被打出破定。',
    natalGu: {
      name: '智慧念头蛊',
      milestones: [
        { level: 10, title: '深层破绽', summary: '挂上破绽的敌人受到伤害额外 +25%。' },
        { level: 20, title: '军师调度', summary: '全队所有小技能冷却直接缩短 18%。' },
        { level: 30, title: '算无遗策', summary: '每当妖王刚亮起危险预警红圈，紫山直接瞬发智道禁锢将其强行打断（冷却 14 秒）！' },
      ],
    },
    aperture: {
      name: '紫山智窍',
      tier3: { level: 3, title: '破绽蔓延', summary: '破绽标记自动向周围 3 只敌人传染，群怪清得飞快。' },
      tier9: { level: 9, title: '斩将夺气', summary: '全队击杀带破绽的精英或破妖王定力时，立即返还全员 20% 怒气。' },
    },
    engrave: {
      e30: { level: 30, title: '极速推演', summary: '紫山自身回怒提高 35%，大招覆盖率大幅飙升。' },
      e60: { level: 60, title: '双重破绽', summary: '妖王身上最多可叠 2 层破绽，总易伤冲至 +50%。' },
    },
    combat: { anchorDistance: 3.4, attackRange: 6.8, speedScale: 1.02, hpScale: 0.96, attackScale: 0.95, shieldScale: 1.0, basicInterval: 58, skillCooldown: 320, color: '#b78bfa', accent: '#f3d9ff' },
  },

  // ============ 五域豪强 ============
  {
    id: 'wu_yong',
    name: '武庸',
    title: '南疆第一人 · 风道巨擘',
    faction: 'domains',
    role: 'dps',
    path: '风道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('wu_yong'),
    sigil: '风',
    tagline: '全屏割草清屏之王！玉清竹楼卷起漫天青风龙卷，怪越多他回怒越快停不下来。',
    aiStyle: '远程高频甩风刃清小怪，大招直接把大批妖兽卷进龙卷里绞成碎片。',
    ultimateName: '再见友人风',
    ultimateDesc: '祭出玉清滴风小竹楼卷起巨型青风龙卷，吸附并高速绞杀范围内所有敌人！',
    skill2Name: '青风连刃',
    skill2Desc: '向敌群泼洒扇形风刃，命中多个目标时每多击中 1 个增伤 12%。',
    passive3Name: '乘风破浪',
    passive3Desc: '每清掉一批小妖，武庸自动叠高本场攻速，割草越割越快。',
    natalGu: {
      name: '玉清竹楼仙蛊',
      milestones: [
        { level: 10, title: '分裂风刃', summary: '风刃暴击时额外分裂出 2 道追踪小风刃自动补刀。' },
        { level: 20, title: '风起云涌', summary: '龙卷每卷死 5 只小怪返还 15% 怒气，群怪层无限开大！' },
        { level: 30, title: '再见友人', summary: '大招锁定血量最高的目标持续吹袭 5 秒，每秒附加高额风蚀真伤，打王一样猛！' },
      ],
    },
    aperture: {
      name: '南疆风窍',
      tier3: { level: 3, title: '飓风聚怪', summary: '龙卷风的吸附聚怪范围扩大 40%，把散怪全拢在一起收割。' },
      tier9: { level: 9, title: '随身护风', summary: '主角闪避冲刺时，武庸在主角起跳点免费放一道小旋风帮清追兵。' },
    },
    engrave: {
      e30: { level: 30, title: '长风不息', summary: '龙卷风持续时间延长 40%，控场清屏拉满。' },
      e60: { level: 60, title: '双风齐卷', summary: '释放大招时额外生成一道副龙卷，全屏风海割草。' },
    },
    combat: { anchorDistance: 3.0, attackRange: 6.8, speedScale: 1.12, hpScale: 0.96, attackScale: 1.38, shieldScale: 0.92, basicInterval: 44, skillCooldown: 300, color: '#5ad6b0', accent: '#c9ffea' },
  },
  {
    id: 'lu_weiyin',
    name: '陆畏因',
    title: '乐土传人 · 轮回护壁',
    faction: 'domains',
    role: 'healer',
    path: '土道 / 幻道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('lu_weiyin'),
    sigil: '土',
    tagline: '能在战场上拍下实体石壁当真掩体挡子弹！还能开《三世轮回幻境》让怪群原地发呆。',
    aiStyle: '稳守主角附近，拍下厚土石壁物理挡子弹，并适时开幻境控住大片威胁。',
    ultimateName: '三世轮回幻境',
    ultimateDesc: '铺开金色慈悲幻境，让大片敌人陷入 3.5 秒恍惚定身，并给全队套厚土护盾。',
    skill2Name: '厚土石壁',
    skill2Desc: '在主角面前的危险方向升起一面实体石壁，物理拦截一切普通弹幕与冲锋！',
    passive3Name: '乐土慈悲',
    passive3Desc: '在场时降低全队承受的远程弹幕伤害。',
    natalGu: {
      name: '慈悲土壁蛊',
      milestones: [
        { level: 10, title: '碎壁回春', summary: '场上最多同时存 2 面厚土石壁，石壁被打碎时炸出全队回血波。' },
        { level: 20, title: '倚壁养盾', summary: '友军靠近厚土石壁时，每秒自动恢复 6% 护体护盾。' },
        { level: 30, title: '慈悲分伤', summary: '主角单次受超 25% 血量重击时，伤害直接削半并转由厚土石壁硬扛！' },
      ],
    },
    aperture: {
      name: '乐土仙窍',
      tier3: { level: 3, title: '广域幻境', summary: '《三世轮回幻境》覆盖半径扩大 40%，控住半个战场。' },
      tier9: { level: 9, title: '借壁发威', summary: '主角站在厚土石壁旁释放神通大招时，威力 ×1.35 且怒气消耗减半。' },
    },
    engrave: {
      e30: { level: 30, title: '磐石增厚', summary: '石壁耐久翻倍，能硬吃妖王重击而不轻易碎裂。' },
      e60: { level: 60, title: '醒梦易伤', summary: '从幻境定身中醒来的敌人防御下降 30%，任由全队收割。' },
    },
    combat: { anchorDistance: 2.4, attackRange: 5.5, speedScale: 0.98, hpScale: 1.32, attackScale: 0.68, shieldScale: 1.45, basicInterval: 66, skillCooldown: 340, blocksProjectiles: true, color: '#d4b483', accent: '#fff4d6' },
  },
  {
    id: 'hei_loulan',
    name: '黑楼兰',
    title: '大力真武 · 北原女战神',
    faction: 'domains',
    role: 'tank',
    path: '力道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('hei_loulan'),
    sigil: '力',
    tagline: '狂暴猛冲的力道副坦，一拳把贴脸小怪全砸飞击退，盾破还能召唤虚影反杀！',
    aiStyle: '主动冲进怪堆中心靠拳风大范围击退怪潮，替主角和后排清出大片走位空间。',
    ultimateName: '力道虚影怒砸',
    ultimateDesc: '召唤数具金色力道虚影同时砸地，巨额击退小怪并重创妖王定力条！',
    skill2Name: '真武震拳',
    skill2Desc: '大范围横扫重拳，把冲到脸上的小妖狠狠震飞并给自己叠护盾。',
    passive3Name: '大力真武体',
    passive3Desc: '周围敌人越多，黑楼兰的防御与护盾获取量越高。',
    natalGu: {
      name: '力道虚影仙蛊',
      milestones: [
        { level: 10, title: '越围越硬', summary: '震拳每命中 1 个敌人就叠加 5% 护盾，被怪潮包围反而打不死。' },
        { level: 20, title: '震荡地裂', summary: '砸地留下一片震荡区，大幅减速试图冲脸的妖狼和近战怪。' },
        { level: 30, title: '破盾反杀', summary: '自身护盾被打破瞬间，免费召唤 4 具满威力力道虚影怒砸全场！' },
      ],
    },
    aperture: {
      name: '真武力窍',
      tier3: { level: 3, title: '跳劈开团', summary: '开局直接大跳砸进怪群中心嘲讽 3 秒，把仇恨拉死。' },
      tier9: { level: 9, title: '破定狂飙', summary: '黑楼兰每次把妖王打出破定，全队获得 5 秒霸体与 25% 增伤。' },
    },
    engrave: {
      e30: { level: 30, title: '双倍击退', summary: '拳风击退距离翻倍，把近战怪群推得远远的。' },
      e60: { level: 60, title: '虚影常伴', summary: '每隔 8 秒自动蹦出一具力道虚影帮砸一次最近敌人。' },
    },
    combat: { anchorDistance: 2.1, attackRange: 2.5, speedScale: 1.08, hpScale: 1.38, attackScale: 1.06, shieldScale: 1.32, basicInterval: 54, skillCooldown: 300, color: '#f4a261', accent: '#ffe5b4' },
  },

  // ============ 散修奇人 ============
  {
    id: 'dongfang_changfan',
    name: '东方长凡',
    title: '北原智星 · 聚能充电宝',
    faction: 'rogue',
    role: 'support',
    path: '智道 / 星道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('dongfang_changfan'),
    sigil: '星',
    tagline: '全队永动发动机（对标罗万）！不停往地上丢星念光球，捡到就暴涨怒气和护盾。',
    aiStyle: '贴身跟着主角附近走位，定期往顺路位置投放发光的星念补给球。',
    ultimateName: '星火流星雨',
    ultimateDesc: '召唤漫天星火砸向敌阵，并一次性在全队脚下洒出 3 颗高能星念球！',
    skill2Name: '星念补给',
    skill2Desc: '往地面投下一颗发光星念光球，主角或护道人踩到瞬间回复大量怒气与护盾。',
    passive3Name: '星算余光',
    passive3Desc: '在场时主角和护道人每秒自然回怒速度提高 20%。',
    natalGu: {
      name: '星念仙蛊',
      milestones: [
        { level: 10, title: '光球回盾', summary: '每颗星念光球额外附带瞬间回复 20% 护体护盾。' },
        { level: 20, title: '精准灌能', summary: '优先飞向怒气超过 60% 的友军，帮主力抢先开出关键大招。' },
        { level: 30, title: '太乙聚能', summary: '第一辅助质变：任意友军（含主角）怒气首次达到 50%，直接瞬间灌满到 100%！' },
      ],
    },
    aperture: {
      name: '长凡星窍',
      tier3: { level: 3, title: '连珠铺球', summary: '场上最多同时存 4 颗光球，每 10 秒自动补满。' },
      tier9: { level: 9, title: '星光疾走', summary: '主角吃到星念光球后，6 秒内闪避几乎无冷却且暴击 +25%！' },
    },
    engrave: {
      e30: { level: 30, title: '星盾护身', summary: '东方长凡受击时自动展开反推星盾，防止脆皮辅助暴毙。' },
      e60: { level: 60, title: '双倍灌能', summary: '每颗星念光球回复的怒气与护盾效果再提高 50%。' },
    },
    combat: { anchorDistance: 2.6, attackRange: 6.0, speedScale: 1.05, hpScale: 1.0, attackScale: 0.82, shieldScale: 1.05, basicInterval: 60, skillCooldown: 260, color: '#60b8f0', accent: '#d8f3ff' },
  },
  {
    id: 'qihai_laozu',
    name: '气海老祖',
    title: '东海散修 · 无量气海',
    faction: 'rogue',
    role: 'dps',
    path: '气道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('qihai_laozu'),
    sigil: '气',
    tagline: '弹幕妖王的天敌！身周常驻无量气浪，直接把敌方弹幕弹回去砸烂对面。',
    aiStyle: '中前排推进，用气环反弹敌方子弹并用大范围气浪清扫全场。',
    ultimateName: '无量气海',
    ultimateDesc: '爆发排山倒海的白色气浪横扫全屏，清空附近敌方子弹并重创所有敌人！',
    skill2Name: '护体气环',
    skill2Desc: '撑开旋转气浪，吹偏近身弹幕并将其化作反击气刃射向最近敌人。',
    passive3Name: '海纳百川',
    passive3Desc: '每反弹或清空一发敌方弹幕，自身攻击与回怒都会短时飙升。',
    natalGu: {
      name: '无量气海蛊',
      milestones: [
        { level: 10, title: '弹幕反杀', summary: '气环每弹开 1 发子弹，立刻反射一道高伤追踪气刃。' },
        { level: 20, title: '排山破定', summary: '《无量气海》附带强力击退与高额破定效果。' },
        { level: 30, title: '自动清弹', summary: '每 10 秒自动震出一圈护体气环，直接清空周围大片普通敌方弹幕！' },
      ],
    },
    aperture: {
      name: '东海气窍',
      tier3: { level: 3, title: '气海扩容', summary: '清弹气环和大招范围扩大 35%，站位容错极高。' },
      tier9: { level: 9, title: '借弹生怒', summary: '场上敌方弹幕越密，气海老祖回怒越快，越打高难弹幕关越猛！' },
    },
    engrave: {
      e30: { level: 30, title: '气刃双发', summary: '反弹触发的气刃变为两道齐射。' },
      e60: { level: 60, title: '气海滞留', summary: '大招气浪在场滞留 3 秒持续推怪掉血。' },
    },
    combat: { anchorDistance: 2.4, attackRange: 5.8, speedScale: 1.0, hpScale: 1.18, attackScale: 1.24, shieldScale: 1.18, basicInterval: 54, skillCooldown: 310, blocksProjectiles: true, color: '#9ee6ff', accent: '#ffffff' },
  },
  {
    id: 'chu_du',
    name: '楚度',
    title: '霸仙孤傲 · 莽牛狂战',
    faction: 'rogue',
    role: 'tank',
    path: '力道',
    rarity: 'elite',
    portraitSrc: guardianPortraitUrl('chu_du'),
    sigil: '霸',
    tagline: '越挨打越疯狂的霸仙硬汉，召唤莽牛群撞飞怪潮，残血锁血不死还能疯狂吸血！',
    aiStyle: '主动迎击高压精英怪，挨打狂涨怒气，靠莽牛召唤与残血霸体单扛一路。',
    ultimateName: '莽牛奔潮',
    ultimateDesc: '召唤成排金色力道莽牛向前冲锋，撞飞沿途全部敌人并帮全队吸收伤害！',
    skill2Name: '霸仙硬撼',
    skill2Desc: '猛击面前敌人，血量越低伤害和吸血比例越高。',
    passive3Name: '愈战愈勇',
    passive3Desc: '每次受伤叠加霸意，提高攻速与吸血，极难被单点秒杀。',
    natalGu: {
      name: '霸力仙蛊',
      milestones: [
        { level: 10, title: '挨打涨速', summary: '每承受一次伤害叠加 6% 攻速和吸血（最多 8 层）。' },
        { level: 20, title: '莽牛分伤', summary: '冲锋莽牛会主动截停冲向主角的小怪并替全队分摊伤害。' },
        { level: 30, title: '霸仙不屈', summary: '血量跌破 35% 触发 6 秒霸体锁血不死，期间刀刀暴击且高额吸血！' },
      ],
    },
    aperture: {
      name: '霸仙力窍',
      tier3: { level: 3, title: '冲锋套盾', summary: '每次释放《莽牛奔潮》立刻给全队补 15% 护盾。' },
      tier9: { level: 9, title: '孤胆牵制', summary: '被楚度缠住的精英或妖王造成的伤害降低 25%。' },
    },
    engrave: {
      e30: { level: 30, title: '不屈延长', summary: '《霸仙不屈》锁血时间延长至 8 秒。' },
      e60: { level: 60, title: '双波莽牛', summary: '释放大招连续冲出两波莽牛潮，全场推土机。' },
    },
    combat: { anchorDistance: 2.0, attackRange: 2.4, speedScale: 1.04, hpScale: 1.42, attackScale: 1.08, shieldScale: 1.2, basicInterval: 56, skillCooldown: 320, color: '#e9965b', accent: '#ffd8a8' },
  },

  // ============ 九转尊者（超然阵营） ============
  {
    id: 'xing_su',
    name: '星宿仙尊',
    title: '智道星道开创者 · 九转尊者',
    faction: 'venerable',
    role: 'support',
    path: '星道 / 智道',
    rarity: 'venerable',
    portraitSrc: guardianPortraitUrl('xing_su'),
    sigil: '尊',
    tagline: '星道当之无愧的终极牌面！落星尘棋局吸怪轰炸，还能复制主角大招并激活全队光环。',
    aiStyle: '悬浮中场掌控全局，往敌群中心砸星尘棋局聚怪落星，驱动全队连环开大。',
    ultimateName: '星尘棋局',
    ultimateDesc: '铺开巨型蓝色星尘棋阵吸聚怪群，连落十二道星柱轰炸并给全队提速回怒！',
    skill2Name: '天人感应',
    skill2Desc: '根据场上队伍构成赐予全队增益，同时落下一道精准破甲星光。',
    passive3Name: '星穹统御',
    passive3Desc: '在场时放大星道加成，且自动计入人数最多的阵营帮全队凑满阵营光环。',
    natalGu: {
      name: '智慧星盘蛊',
      milestones: [
        { level: 10, title: '众星增威', summary: '场上所有其他护道人的大招伤害提高 25%。' },
        { level: 20, title: '星柱齐鸣', summary: '每当任意队友释放大招，星宿仙尊免费补落 3 道星柱集火妖王！' },
        { level: 30, title: '天人合一', summary: '场上每多 1 个不同阵营护道人，全队白嫖 1 项强力法则（回能/吸血/破甲/霸体）！' },
      ],
    },
    aperture: {
      name: '星宿天庭窍',
      tier3: { level: 3, title: '星佑开场', summary: '开局全队直接获得 8 秒免伤 30% + 免控护佑。' },
      tier9: { level: 9, title: '星尊复刻', summary: '主角释放「斗转星移」或老祖神通时，星宿仙尊免费同步再放一次满威力星尘棋局！' },
    },
    engrave: {
      e30: { level: 30, title: '星柱锁敌', summary: '星尘棋局的落星必定精准追踪高血妖王。' },
      e60: { level: 60, title: '棋局双落', summary: '星尘棋局结束时再炸一次全屏终结星爆。' },
    },
    combat: { anchorDistance: 3.1, attackRange: 7.4, speedScale: 1.06, hpScale: 1.25, attackScale: 1.32, shieldScale: 1.3, basicInterval: 48, skillCooldown: 280, color: '#7dd3fc', accent: '#f5d78e' },
  },
  {
    id: 'hong_lian',
    name: '红莲魔尊',
    title: '宙道至尊 · 春秋逆流',
    faction: 'venerable',
    role: 'control',
    path: '宙道',
    rarity: 'venerable',
    portraitSrc: guardianPortraitUrl('hong_lian'),
    sigil: '莲',
    tagline: '掌控时间的顶级魔尊！把敌方全屏弹幕减速到几乎静止，主角暴毙还能靠《春秋蝉》时光倒流！',
    aiStyle: '在战场展开光阴减速领域冻结弹幕与怪物，拉出过去的队友虚影打双倍爆发。',
    ultimateName: '前有古人',
    ultimateDesc: '撕开光阴长河，把敌方弹幕与怪物减速至 15%，并召出过去虚影同步齐放强力剑气！',
    skill2Name: '光阴缓流',
    skill2Desc: '在妖王周边放出时间缓滞圈，拖慢敌人出手与子弹飞行速度。',
    passive3Name: '宙道先机',
    passive3Desc: '大幅加快主角闪避冷却，且自动补齐队伍阵营光环。',
    natalGu: {
      name: '春秋蝉',
      milestones: [
        { level: 10, title: '时停易爆', summary: '处于减速领域内的敌人承受暴击率 +30%。' },
        { level: 20, title: '光阴双影', summary: '每次放大招额外召出一具主角 5 秒前的残影同步放技能！' },
        { level: 30, title: '春秋逆转', summary: '主角阵亡瞬间，时光倒流回 3 秒前满状态复活（70%血盾+清零闪避CD，每场 1 次）！' },
      ],
    },
    aperture: {
      name: '红莲石莲岛',
      tier3: { level: 3, title: '抢占先时', summary: '进场立刻把全场敌人和子弹减速 4 秒，抢占绝对先手。' },
      tier9: { level: 9, title: '擦弹缩时', summary: '主角每次极限擦弹闪避成功，红莲直接为全队削减 2 秒技能冷却！' },
    },
    engrave: {
      e30: { level: 30, title: '时停延展', summary: '弹幕减速时间延长 50%，高压弹幕战变成慢动作散步。' },
      e60: { level: 60, title: '双重古影', summary: '《前有古人》同时召唤两位过去虚影，爆发翻倍。' },
    },
    combat: { anchorDistance: 2.9, attackRange: 6.8, speedScale: 1.12, hpScale: 1.18, attackScale: 1.28, shieldScale: 1.22, basicInterval: 50, skillCooldown: 290, color: '#f26a5b', accent: '#ffd2c8' },
  },
  {
    id: 'you_hun',
    name: '幽魂魔尊',
    title: '魂道杀道开创者 · 三头千臂',
    faction: 'venerable',
    role: 'dps',
    path: '魂道 / 杀道',
    rarity: 'venerable',
    portraitSrc: guardianPortraitUrl('you_hun'),
    sigil: '魂',
    tagline: '毁天灭地的黑洞清屏核弹！连怪带敌方弹幕一起吸进魂渊炸烂，越杀越恐怖。',
    aiStyle: '化身漆黑魔尊法相冲阵，撕开魂渊黑洞强吸怪群并吞噬敌方弹幕引爆。',
    ultimateName: '万魂归宗',
    ultimateDesc: '在敌阵中心撕开漆黑魂渊黑洞，强吸怪群并吞噬周边敌方弹幕，最后轰然炸裂！',
    skill2Name: '三头千臂斩',
    skill2Desc: '向四周狂斩漆黑魂爪，范围极大并附加蚀魂真伤。',
    passive3Name: '杀道沸腾',
    passive3Desc: '战场死掉的敌人越多，幽魂魔尊的伤害和吸血越高。',
    natalGu: {
      name: '噬魂杀道蛊',
      milestones: [
        { level: 10, title: '魂渊蚀甲', summary: '黑洞内的敌人持续叠加蚀甲与易伤，护甲形同虚设。' },
        { level: 20, title: '吞弹增爆', summary: '黑洞每吞掉 1 发敌方子弹，最终爆炸伤害额外 +15%！' },
        { level: 30, title: '连锁魂爆', summary: '在黑洞内被击杀的敌人瞬间引发连锁小魂爆，一炸炸一串，割草天花板！' },
      ],
    },
    aperture: {
      name: '生死门魂窍',
      tier3: { level: 3, title: '深渊扩口', summary: '魂渊黑洞持续延长 2 秒、吸力翻倍，全屏怪直接聚成一团。' },
      tier9: { level: 9, title: '百杀成魔', summary: '场上每死 10 只小怪，幽魂本场伤害永久 +8%（最多 10 层）并秒回 10% 血盾！' },
    },
    engrave: {
      e30: { level: 30, title: '魔躯横扫', summary: '三头千臂斩攻击范围扩大 45%。' },
      e60: { level: 60, title: '双渊并开', summary: '释放大招在主副敌群同时撕开两座魂渊黑洞。' },
    },
    combat: { anchorDistance: 2.3, attackRange: 5.4, speedScale: 1.1, hpScale: 1.32, attackScale: 1.56, shieldScale: 1.18, basicInterval: 46, skillCooldown: 300, color: '#a855f7', accent: '#f0abfc' },
  },
] as const;

export const STAR_GUARDIAN_MAP: Record<GuardianId, StarGuardianConfig> = Object.fromEntries(
  STAR_GUARDIANS.map((g) => [g.id, g]),
) as Record<GuardianId, StarGuardianConfig>;

export const ELITE_GUARDIAN_IDS = STAR_GUARDIANS.filter((g) => g.rarity === 'elite').map((g) => g.id);
export const VENERABLE_GUARDIAN_IDS = STAR_GUARDIANS.filter((g) => g.rarity === 'venerable').map((g) => g.id);

/** 请星三大卡池常量 */
export const STAR_CALL_POOLS: Record<GuardianPoolId, {
  id: GuardianPoolId;
  name: string;
  currencyName: string;
  pity: number;
  baseEliteRate: number;
  baseVenerableRate: number;
  unlockStarTier: number;
  unlockRealm: number;
  desc: string;
}> = {
  standard: {
    id: 'standard',
    name: '请星台',
    currencyName: '请星令',
    pity: 30,
    baseEliteRate: 0.052,
    baseVenerableRate: 0.003,
    unlockStarTier: 0,
    unlockRealm: 2,
    desc: '常驻主池。10 抽保底高额道痕或大能，30 抽必出核心大能，常规大能 100% 落入四阵营心愿单！',
  },
  faction: {
    id: 'faction',
    name: '阵营星池',
    currencyName: '阵营星帖',
    pity: 30,
    baseEliteRate: 0.06,
    baseVenerableRate: 0,
    unlockStarTier: 2,
    unlockRealm: 4,
    desc: '只出选定阵营的 3 位大能与对应道痕。30 抽硬保底，首选定轨 65% 命中、歪一次下次必中！',
  },
  venerable: {
    id: 'venerable',
    name: '尊者占星台',
    currencyName: '星陨玉',
    pity: 40,
    baseEliteRate: 0,
    baseVenerableRate: 0.025,
    unlockStarTier: 3,
    unlockRealm: 5,
    desc: '自由锁定任意 1 位尊者或大能，40 抽绝对必中！非本体稳定产仙蛊精粹、仙窍灵材与星砂，零废品。',
  },
};

export const SHARD_EXCHANGE_COST = { elite: 60, venerable: 90 } as const;
export const OVERFLOW_COPY_SHARDS = 30;
export const APERTURE_WISH_LIMIT = 3;
export const APERTURE_PITY_SELECT = 30;
export const APERTURE_CRAFT_COST = 10;
export const ENGRAVE_RESPEC_STONES = 500;
export const MERCHANT_GUEST_COST = 3600;
export const GUARDIAN_PRESET_LIMIT = 3;

/** 本命仙蛊 1~30 级消耗（1~10 凡阶精粹、11~20 仙阶精粹、21~30 尊阶精粹） */
export function natalGuStepCost(currentLevel: number): { tier: 'mortal' | 'immortal' | 'venerable'; amount: number } | null {
  if (currentLevel >= MAX_NATAL_GU_LEVEL) return null;
  const next = currentLevel + 1;
  if (next <= 10) return { tier: 'mortal', amount: 10 + (next - 1) * 2 };
  if (next <= 20) return { tier: 'immortal', amount: 12 + (next - 11) * 3 };
  return { tier: 'venerable', amount: 15 + (next - 21) * 4 };
}

/** 道痕铭刻 1~60 刻消耗（1~30 青砂、31~60 紫砂） */
export function engraveStepCost(currentLevel: number): { tier: 'cyan' | 'violet'; amount: number } | null {
  if (currentLevel >= MAX_ENGRAVE_LEVEL) return null;
  const next = currentLevel + 1;
  if (next <= 30) return { tier: 'cyan', amount: 15 + Math.floor((next - 1) / 3) * 5 };
  return { tier: 'violet', amount: 20 + Math.floor((next - 31) / 3) * 6 };
}

/** 六大「诸道映星」跨道共鸣（星道 4 重解锁 1 槽，6 重解锁 2 槽） */
export interface StarReflectionConfig {
  id: StarReflectionId;
  name: string;
  daoId: SingularityId;
  daoName: string;
  minDaoTier: number;
  tagline: string;
  effects: readonly string[];
}

export const STAR_REFLECTIONS: readonly StarReflectionConfig[] = [
  {
    id: 'sect',
    name: '万星朝宗',
    daoId: 'sect_court',
    daoName: '宗道',
    minDaoTier: 1,
    tagline: '护道位突破上限，群殴合击主帅流。',
    effects: [
      '护道人出战席位 +1（最高满编 4 位大能）',
      '按集火号令时，强制触发场上护道人齐射合击并加 18% 全队伤害',
      '放宽 1 项阵营光环人数要求，混搭更容易吃满光环',
    ],
  },
  {
    id: 'formation',
    name: '周天星阵',
    daoId: 'cave_world',
    daoName: '阵道',
    minDaoTier: 1,
    tagline: '护道人即移动阵眼，彼此连出雷火杀线绞杀怪群。',
    effects: [
      '场上护道人相距适中时自动拉出实体灵气连线，敌人触碰持续掉血减速',
      '3 位护道人形成合围阵区时，阵内全队伤害 +22% 且护盾回复加快',
      '洞府五行阵法倍率同步放大连线伤害',
    ],
  },
  {
    id: 'alchemy',
    name: '丹火炼星',
    daoId: 'alchemy_sage',
    daoName: '丹道',
    minDaoTier: 1,
    tagline: '嗑药养爹、毒爆军团流。',
    effects: [
      '主角战备丹药增益 100% 共享给全体护道人',
      '主角丹毒转化为前排护道人的毒爆煞甲，被贴脸自动炸范围毒雾',
      '丹房异火附魔护道人攻击，全队附加灼烧增伤 +16%',
    ],
  },
  {
    id: 'meridian',
    name: '星脉同源',
    daoId: 'meridian_innate',
    daoName: '脉道',
    minDaoTier: 1,
    tagline: '气血护盾共担，极高容错硬扛高压弹幕。',
    effects: [
      '主角与护道人护盾池互联，致命重击由全队护盾共同分摊',
      '主角每次极限擦弹闪避，全队立即回复 12% 护盾',
      '护道人倒地化作星灯后的复活速度翻倍',
    ],
  },
  {
    id: 'merchant',
    name: '财星照命',
    daoId: 'market_tycoon',
    daoName: '商道',
    minDaoTier: 1,
    tagline: '重金雇满配客卿试玩破关，杀怪爆灵石雨增伤。',
    effects: [
      '备战时可花灵石临时重金雇 1 位满配客卿大能（七转 20 级仙蛊）试玩参战',
      '护道人击杀精英和妖王额外产出灵石，并叠加全队临时攻速与攻击',
      '黑市限量请星令折上折',
    ],
  },
  {
    id: 'sword_sync',
    name: '剑星同鸣',
    daoId: 'gear_soul',
    daoName: '剑道·共鸣',
    minDaoTier: 1,
    tagline: '主角每次暴击驱动护道人齐发穿刺星剑。',
    effects: [
      '主角暴击时触发场上输出型护道人同步补射一道穿刺星剑',
      '全队破定效率 +20%，剑道合击与星道杀招无缝衔接',
    ],
  },
  {
    id: 'sword_lone',
    name: '孤星破军',
    daoId: 'gear_soul',
    daoName: '剑道·独行',
    minDaoTier: 1,
    tagline: '把空出的护道位全部化作主角单人无敌增幅！',
    effects: [
      '每主动空出 1 个可用护道席位：主角独立增伤 +32%、攻速 +20%、飞剑 +2',
      '闪避无敌帧额外延长 35%，照常享受已收集护道人的图鉴与尊者基础光环',
      '适合偏爱一人一剑独闯锁妖塔的纯剑修',
    ],
  },
] as const;

export const STAR_REFLECTION_MAP: Record<StarReflectionId, StarReflectionConfig> = Object.fromEntries(
  STAR_REFLECTIONS.map((r) => [r.id, r]),
) as Record<StarReflectionId, StarReflectionConfig>;

/** 星穹棋局试炼 6 关（星道 5 重实证） */
export const STAR_CHESS_STAGES = [
  { stage: 1, name: '残局·初落星子', enemyName: '白骨星卫', minPowerRatio: 0.75, rewardTokens: 2, rewardMortalGu: 15, desc: '检验坦克挡弹与基础站位配合。' },
  { stage: 2, name: '残局·风起南疆', enemyName: '青风妖潮', minPowerRatio: 0.85, rewardTokens: 2, rewardMortalGu: 20, desc: '检验大范围割草与控场聚怪效率。' },
  { stage: 3, name: '残局·寒冰弹幕', enemyName: '玄冰射阵', minPowerRatio: 0.95, rewardTokens: 3, rewardImmortalGu: 15, desc: '高压弹幕关，需靠石柱、蓝盾与挡弹破局。' },
  { stage: 4, name: '残局·毒雾围杀', enemyName: '万蛊妖将', minPowerRatio: 1.05, rewardTokens: 3, rewardImmortalGu: 20, desc: '持续掉血环境，检验奶妈与星灯救援节奏。' },
  { stage: 5, name: '残局·双王压阵', enemyName: '雷火双煞', minPowerRatio: 1.15, rewardTokens: 4, rewardVenerableGu: 15, desc: '双首领交替放红圈，需靠打断与闪避擦弹。' },
  { stage: 6, name: '终局·星宿问棋', enemyName: '古星棋灵', minPowerRatio: 1.25, rewardTokens: 5, rewardVenerableGu: 25, desc: '通关即完成星道五重大宗师棋局实证！' },
] as const;

/** 观星星潮（日常轮转天时增益） */
export const STAR_TIDES: readonly {
  faction: GuardianRegularFaction;
  name: string;
  bonusText: string;
}[] = [
  { faction: 'court', name: '天庭星潮', bonusText: '此刻请星额外赠 +20% 天庭道痕，十连必多送 5 凡阶精粹' },
  { faction: 'shadow', name: '影宗暗潮', bonusText: '此刻请星额外赠 +20% 魔道道痕，十连必多送 5 凡阶精粹' },
  { faction: 'domains', name: '五域风潮', bonusText: '此刻请星额外赠 +20% 五域道痕，十连必多送 5 仙窍灵材' },
  { faction: 'rogue', name: '散修流星潮', bonusText: '此刻请星额外赠 +20% 散修道痕，十连必多送 5 仙窍灵材' },
];
