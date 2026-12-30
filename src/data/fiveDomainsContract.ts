/**
 * 12 / V12 五域架构 × 600 关唯一披露真相源 × 爽快型境界道压（跨路冻结契约）
 *
 * 本文件由主分支预提交冻结，供三路并行会话共享只读导入：
 * - 12g1 · Codex 美术线：只写 public/art/mountain/** 与切图脚本，严格对齐本文件美术路径与坐标
 * - 12g2 · Codex 工程线：只写 src/engine/disclosureEngine.ts、src/engine/realmSuppression.ts 及战斗/破限接入与测试
 * - 12g3 · Antigravity 前端线：只写 src/App.tsx、五域底栏、演武默认主页、修行合一、器阵合一与可缩放仙山画卷
 *
 * 13g2 沿用五域顺序、首访条件与越境破限，仅调整域内节奏。
 */

import type { SystemId } from '../types/game';

/* ============================================================================
 * 一、五域恒定底栏与方案 B 开局渐显规则
 * ========================================================================== */

export type PrimaryDomainId = 'mountain' | 'world' | 'tower' | 'cultivation' | 'armory';

export type GearSubTabId = 'enhance' | 'form' | 'forge' | 'inscribe' | 'annals';
export type ArmorySectionId = 'gear' | 'stars';
export type DisclosureState = 'shrouded' | 'teaser' | 'unlocked';
export type TeachingTier = 'T1' | 'T2' | 'T3' | 'T0';
export type UnlockKind = 'stage' | 'realm' | 'stage_or_realm' | 'stage_and_realm';

export interface PrimaryDomainSpec {
  id: PrimaryDomainId;
  order: 0 | 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  defaultLanding: boolean;
  /** 方案 B：何时首次在底栏显露（显露前隐藏，之后终生恒定占坑） */
  appearStage: number;
  appearRealmIndex: number;
  /** 何时可真正进入（介于 appear 与 unlock 之间时呈雾锁占坑态） */
  unlockStage: number;
  unlockRealmIndex: number;
  unlockHint: string;
  tabIconAsset: string;
  summary: string;
}

/** 终生恒定 5 域顺序：仙山 | 山河 | 演武(默认C位) | 修行 | 器阵 */
export const FIVE_DOMAIN_TABS: readonly PrimaryDomainSpec[] = [
  {
    id: 'mountain',
    order: 0,
    label: '仙山',
    shortLabel: '仙山',
    defaultLanding: false,
    appearStage: 50,
    appearRealmIndex: 2,
    unlockStage: 50,
    unlockRealmIndex: 2,
    unlockHint: '斩玄鳞妖蟒（1-50）并渡劫筑基后开启仙山画卷',
    tabIconAsset: '/art/mountain/tabs/mountain.webp',
    summary: '可拖动缩放的宗门全景画卷，经营洞府、丹房、仙坊、宗门与云巅大道',
  },
  {
    id: 'world',
    order: 1,
    label: '山河',
    shortLabel: '山河',
    defaultLanding: false,
    appearStage: 50,
    appearRealmIndex: 2,
    unlockStage: 60,
    unlockRealmIndex: 2,
    unlockHint: '通 2-10 开启问剑切磋，通 2-50 开启世界 BOSS 镇世碑',
    tabIconAsset: '/art/mountain/tabs/world.webp',
    summary: '山外九州历练：镇世碑世界 BOSS、天骄论道、天下名门、牌局与灵脉争霸',
  },
  {
    id: 'tower',
    order: 2,
    label: '演武',
    shortLabel: '演武',
    defaultLanding: true,
    appearStage: 0,
    appearRealmIndex: 0,
    unlockStage: 0,
    unlockRealmIndex: 0,
    unlockHint: '开局默认主屏',
    tabIconAsset: '/art/mountain/tabs/tower.webp',
    summary: '默认 C 位主屏：活态演武挂机、600 关锁妖塔推关、聚宝盆、心魔引煞与前路三站',
  },
  {
    id: 'cultivation',
    order: 3,
    label: '修行',
    shortLabel: '修行',
    defaultLanding: false,
    appearStage: 0,
    appearRealmIndex: 0,
    unlockStage: 0,
    unlockRealmIndex: 0,
    unlockHint: '开局开放',
    tabIconAsset: '/art/mountain/tabs/cultivation.webp',
    summary: '坐禅吐纳、经脉冲穴、奇经行气、道体乘区与破境渡劫合一总台',
  },
  {
    id: 'armory',
    order: 4,
    label: '器阵',
    shortLabel: '器阵',
    defaultLanding: false,
    appearStage: 10,
    appearRealmIndex: 1,
    unlockStage: 10,
    unlockRealmIndex: 1,
    unlockHint: '通 1-10 或炼气圆满开启藏剑阁与请星台',
    tabIconAsset: '/art/mountain/tabs/armory.webp',
    summary: '直接拉战力的核心总台：藏剑阁（五页签收束）与星宫护道（请星台/阵容/星盘）',
  },
] as const;

export const FIVE_DOMAIN_MAP: Readonly<Record<PrimaryDomainId, PrimaryDomainSpec>> = Object.fromEntries(
  FIVE_DOMAIN_TABS.map((tab) => [tab.id, tab]),
) as Readonly<Record<PrimaryDomainId, PrimaryDomainSpec>>;

/* ============================================================================
 * 二、可缩放拖拽「仙山大画卷」10 座核心建筑与美术路径契约
 * ========================================================================== */

export type MountainAltitudeTier = 'foothill' | 'midslope' | 'summit' | 'celestial';

export type MountainBuildingId =
  | 'market'
  | 'codex'
  | 'cave'
  | 'alchemy'
  | 'forge_terrace'
  | 'thunder_altar'
  | 'clone_cliff'
  | 'sect_hall'
  | 'law_observatory'
  | 'rebirth_gate';

export const MOUNTAIN_CANVAS_SIZE = { width: 1920, height: 1280 } as const;
export const MOUNTAIN_ZOOM_BOUNDS = { min: 0.7, default: 1.0, max: 1.6 } as const;

export const MOUNTAIN_ART_PATHS = {
  panorama: '/art/mountain/panorama.webp',
  mistCloud: '/art/mountain/buildings/mist_cloud.webp',
  cofferVessel: '/art/mountain/buildings/coffer_vessel.webp',
  worldLandmarks: {
    world_boss: '/art/mountain/world/world_boss.webp',
    arena: '/art/mountain/world/arena.webp',
    school: '/art/mountain/world/school.webp',
    karma: '/art/mountain/world/karma.webp',
  },
} as const;

export interface MountainBuildingSpec {
  id: MountainBuildingId;
  name: string;
  subtitle: string;
  altitude: MountainAltitudeTier;
  /** 逻辑画布坐标（基于 1920×1280，原点左上角） */
  x: number;
  y: number;
  /** 展示尺寸倍率（相对基准 1.0） */
  scale: number;
  /** 对应的唯一披露节点 ID（见 DISCLOSURE_REGISTRY） */
  disclosureId: DisclosureNodeId;
  /** 专属建筑立绘路径（由 12g1 Art Codex 切图落盘） */
  assetPath: string;
  /** 美术图尚未生成或加载失败时的既有资产兜底 key */
  fallbackUnifiedCategory: 'building' | 'dao' | 'curio' | 'refining' | 'star-core' | 'title' | 'resource';
  fallbackUnifiedId: string;
  /** 点击进入的真实系统 */
  targetSystem: SystemId;
  /** 若直通藏剑阁子页签（如铸剑台→forge、引雷台→inscribe），写入目标子页签 */
  targetGearTab?: GearSubTabId;
  /** 望山预告卡一句话爽点钩子 */
  teaserHook: string;
  /** 望山预告卡囤货/筹备建议 */
  hoardHint: string;
}

export const MOUNTAIN_BUILDINGS: readonly MountainBuildingSpec[] = [
  // ---- 山脚 · 凡尘烟火（y: 940..1080） ----
  {
    id: 'market',
    name: '万宝仙坊',
    subtitle: '常市 · 黑市 · 寻宝',
    altitude: 'foothill',
    x: 420,
    y: 1015,
    scale: 1.0,
    disclosureId: 'market_bazaar',
    assetPath: '/art/mountain/buildings/market.webp',
    fallbackUnifiedCategory: 'dao',
    fallbackUnifiedId: 'market_tycoon',
    targetSystem: 'market',
    teaserHook: '以灵石淘换稀缺丹材、奇观图纸与寻仙定轨珍宝',
    hoardHint: '建议预留灵石与寻仙令，黑市奇货可锁留跨闭关',
  },
  {
    id: 'codex',
    name: '博古仙录',
    subtitle: '图鉴 · 羁绊 · 奇珍',
    altitude: 'foothill',
    x: 1470,
    y: 1005,
    scale: 0.96,
    disclosureId: 'codex_archive',
    assetPath: '/art/mountain/buildings/codex.webp',
    fallbackUnifiedCategory: 'curio',
    fallbackUnifiedId: 'bronze_mirror',
    targetSystem: 'codex',
    teaserHook: '收录跨世永存图鉴与羁绊，商道成阶后开放博古架合炼',
    hoardHint: '闯塔与仙坊所得皆自动落录，达碑领永久道果',
  },

  // ---- 山腰 · 洞天福地（y: 660..810） ----
  {
    id: 'cave',
    name: '五方洞府',
    subtitle: '灵田 · 五行 · 封核',
    altitude: 'midslope',
    x: 560,
    y: 745,
    scale: 1.12,
    disclosureId: 'cave_formation',
    assetPath: '/art/mountain/buildings/cave.webp',
    fallbackUnifiedCategory: 'building',
    fallbackUnifiedId: 'spirit_spring',
    targetSystem: 'cave',
    teaserHook: '开辟 5×5 灵脉阵盘，五行相生翻倍吐纳并自产青灵草',
    hoardHint: '筑基前多攒灵石，落地先摆水泉邻灵田见相生',
  },
  {
    id: 'forge_terrace',
    name: '铸剑台',
    subtitle: '炼魄 · 铸兵 · 升星',
    altitude: 'midslope',
    x: 1030,
    y: 775,
    scale: 1.0,
    disclosureId: 'gear_forge_star',
    assetPath: '/art/mountain/buildings/forge_terrace.webp',
    fallbackUnifiedCategory: 'building',
    fallbackUnifiedId: 'sword_pool',
    targetSystem: 'gear',
    targetGearTab: 'forge',
    teaserHook: '直通藏剑铸剑炉：熔闲兵为器魄，助主兵升星突破等级上限',
    hoardHint: '闲置旧兵不必忧虑，通 2-15 即可化魄升 2★',
  },
  {
    id: 'alchemy',
    name: '控火丹房',
    subtitle: '炼丹 · 异火 · 战备',
    altitude: 'midslope',
    x: 1420,
    y: 725,
    scale: 1.04,
    disclosureId: 'alchemy_furnace',
    assetPath: '/art/mountain/buildings/alchemy.webp',
    fallbackUnifiedCategory: 'building',
    fallbackUnifiedId: 'pill_furnace_node',
    targetSystem: 'alchemy',
    teaserHook: '结丹引动丹火：青灵草入炉价值 ×3，压出上品战备神丹',
    hoardHint: '洞府灵田建议先囤 20 株青灵草，结丹开炉立刻连压上品',
  },

  // ---- 主峰 · 大宗气象（y: 410..540） ----
  {
    id: 'clone_cliff',
    name: '化身崖',
    subtitle: '分身 · 托管 · 游历',
    altitude: 'summit',
    x: 470,
    y: 485,
    scale: 1.0,
    disclosureId: 'nascent_clones',
    assetPath: '/art/mountain/buildings/clone_cliff.webp',
    fallbackUnifiedCategory: 'resource',
    fallbackUnifiedId: 'memoirs',
    targetSystem: 'clones',
    teaserHook: '元婴出窍身外化身：全自动托管扫塔、守炉压丹与出门游历',
    hoardHint: '进入元婴立刻减负，日常繁活尽数交给分身代管',
  },
  {
    id: 'sect_hall',
    name: '宗门大殿',
    subtitle: '收徒 · 香火 · 夺脉',
    altitude: 'summit',
    x: 960,
    y: 455,
    scale: 1.14,
    disclosureId: 'sect_founding',
    assetPath: '/art/mountain/buildings/sect_hall.webp',
    fallbackUnifiedCategory: 'dao',
    fallbackUnifiedId: 'sect_court',
    targetSystem: 'sect',
    teaserHook: '化神开山立宗：广招灵根弟子、执掌九州灵脉、引香火合击',
    hoardHint: '化神期提前备足开山灵石，弟子自动采掘与供奉香火',
  },
  {
    id: 'thunder_altar',
    name: '九霄引雷台',
    subtitle: '淬纹 · 洗练 · 九雷',
    altitude: 'summit',
    x: 1465,
    y: 475,
    scale: 1.02,
    disclosureId: 'gear_thunder_inscribe',
    assetPath: '/art/mountain/buildings/thunder_altar.webp',
    fallbackUnifiedCategory: 'refining',
    fallbackUnifiedId: 'violet',
    targetSystem: 'gear',
    targetGearTab: 'inscribe',
    teaserHook: '直通藏剑铭纹：引九道天雷淬刻强力铭文，铭痕可随器传世',
    hoardHint: '备好趁手高星兵刃与神识，护过九雷即成天劫铭文',
  },

  // ---- 云巅 · 太虚上界（y: 175..265） ----
  {
    id: 'law_observatory',
    name: '天道星盘',
    subtitle: '法则 · 改规 · 亲证',
    altitude: 'celestial',
    x: 680,
    y: 235,
    scale: 1.06,
    disclosureId: 'concord_laws',
    assetPath: '/art/mountain/buildings/law_observatory.webp',
    fallbackUnifiedCategory: 'star-core',
    fallbackUnifiedId: 'constellation_core',
    targetSystem: 'laws',
    teaserHook: '合体领悟十二天道法则，以五行倒悬、须弥岁轮直接改写规则',
    hoardHint: '高塔与洞天封核皆产道韵，合体初期即开两枚法则槽',
  },
  {
    id: 'rebirth_gate',
    name: '轮回天门',
    subtitle: '神器 · 转生 · 飞升',
    altitude: 'celestial',
    x: 1245,
    y: 215,
    scale: 1.15,
    disclosureId: 'rebirth_gate_first',
    assetPath: '/art/mountain/buildings/rebirth_gate.webp',
    fallbackUnifiedCategory: 'title',
    fallbackUnifiedId: 'tribulation',
    targetSystem: 'prestige',
    teaserHook: '集齐四印启太古神器殿，自选永不封印启世神器；大乘后可渡九霄飞升',
    hoardHint: '每日打满世界 BOSS 攒镇世魂晶，换取轮回信物推开天门',
  },
] as const;

export const MOUNTAIN_BUILDING_MAP: Readonly<Record<MountainBuildingId, MountainBuildingSpec>> = Object.fromEntries(
  MOUNTAIN_BUILDINGS.map((b) => [b.id, b]),
) as Readonly<Record<MountainBuildingId, MountainBuildingSpec>>;

/* ============================================================================
 * 三、600 关唯一披露真相源总表（拆掉元婴四连炸，关卡为主 + 境界神通为辅）
 * ========================================================================== */

export type DisclosureNodeId =
  // 1 域 · 炼气入道 (1-1 ~ 1-50)
  | 'core_tower_cultivation'
  | 'tower_auto_push'
  | 'coffer_jade'
  | 'coffer_golden'
  | 'coffer_creation'
  | 'gear_enhance_main'
  | 'star_call_altar'
  | 'gear_form_compare'
  | 'heart_demon_ignite'
  | 'meridian_small_cycle'
  | 'cave_formation'
  // 2~3 域 · 筑基立基 (2-1 ~ 3-50)
  | 'gear_form_tier2'
  | 'sword_deck_practice'
  | 'gear_forge_star'
  | 'meridian_regular_and_advisor'
  | 'world_boss_1'
  | 'market_bazaar'
  | 'codex_archive'
  | 'market_black_and_target'
  | 'market_night_poker'
  | 'cave_td_and_wonders'
  | 'alchemy_furnace'
  // 4~5 域 · 金丹分化 (4-1 ~ 5-50)
  | 'arena_ladder'
  | 'school_sects'
  | 'gear_affix_reforge'
  | 'alchemy_fire_and_pills'
  | 'combat_counter_spell_and_gu'
  | 'rebirth_gate_first'
  | 'gear_annals_bond'
  | 'gear_form_tier3'
  | 'nascent_clones'
  // 6~9 域 · 元婴宗师 → 化神立宗 (6-1 ~ 9-50)
  | 'star_constellation_deep'
  | 'world_boss_2'
  | 'karma_realms'
  | 'sect_founding'
  | 'gear_thunder_inscribe'
  | 'sect_vein_rts'
  | 'sword_counter_and_mastery'
  // 10~12 域 & 601+ · 炼虚合体 → 飞升深渊
  | 'pocket_cosmos_seal'
  | 'concord_laws'
  | 'dual_laws_and_wheel'
  | 'mahayana_ascension'
  | 'abyss_endless';

export interface DisclosureNodeSpec {
  id: DisclosureNodeId;
  name: string;
  tier: 'L1' | 'L2';
  domain: PrimaryDomainId;
  system: SystemId | 'world_boss';
  /** 唯一解锁判定方式：stage(可越境提前拿) / realm(本体神通) / stage_or_realm / stage_and_realm */
  unlockKind: UnlockKind;
  unlockStage: number;
  unlockRealmIndex: number;
  /** 距离解锁多近时，从 shrouded(远云) 转为 teaser(雾锁剪影预告) */
  teaserStage: number;
  teaserRealmIndex: number;
  /** 若该节点对应仙山建筑，记录建筑 ID */
  mountainBuildingId?: MountainBuildingId;
  /** 若直达藏剑子页签，记录页签 ID */
  gearSubTab?: GearSubTabId;
  /** 若越境通关该关卡，是否放宽对应的境界承载上限（防被 REALM_CAP_TABLE 反杀） */
  crossRealmCapBypass?: 'weapon_star_2' | 'weapon_star_3' | 'weapon_star_4' | 'guardian_slot_2' | 'guardian_slot_3';
  teachingTier: TeachingTier;
  unlockConditionLabel: string;
  retiresOrAutomates?: string;
}

export const DISCLOSURE_REGISTRY: readonly DisclosureNodeSpec[] = [
  // ---- 第 1 域 · 青林外域 (1-1 ~ 1-50，敌境：炼气) ----
  {
    id: 'core_tower_cultivation',
    name: '演武登塔与坐禅冲穴',
    tier: 'L1',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 0,
    unlockRealmIndex: 0,
    teaserStage: 0,
    teaserRealmIndex: 0,
    teachingTier: 'T1',
    unlockConditionLabel: '开局开放',
    retiresOrAutomates: '首息吐纳后转后台自动时钟',
  },
  {
    id: 'tower_auto_push',
    name: '聚宝盆与自动连推',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 5,
    unlockRealmIndex: 0,
    teaserStage: 1,
    teaserRealmIndex: 0,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 1-5',
    retiresOrAutomates: '已通普通层交自动连推',
  },
  {
    id: 'gear_enhance_main',
    name: '藏剑阁 · 锋芒强化',
    tier: 'L1',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage_or_realm',
    unlockStage: 10,
    unlockRealmIndex: 1,
    teaserStage: 3,
    teaserRealmIndex: 0,
    gearSubTab: 'enhance',
    teachingTier: 'T1',
    unlockConditionLabel: '通关 1-10 或 炼气圆满',
  },
  {
    id: 'star_call_altar',
    name: '请星台 · 首位护道人',
    tier: 'L1',
    domain: 'armory',
    system: 'talents',
    unlockKind: 'stage_or_realm',
    unlockStage: 10,
    unlockRealmIndex: 1,
    teaserStage: 3,
    teaserRealmIndex: 0,
    teachingTier: 'T1',
    unlockConditionLabel: '通关 1-10 或 炼气圆满',
  },
  {
    id: 'gear_form_compare',
    name: '藏剑阁 · 机制兵形对比与共鸣试剑',
    tier: 'L1',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 13,
    unlockRealmIndex: 1,
    teaserStage: 10,
    teaserRealmIndex: 0,
    gearSubTab: 'form',
    teachingTier: 'T1',
    unlockConditionLabel: '通关 1-13',
  },
  {
    id: 'heart_demon_ignite',
    name: '外部心魔 · 引煞燃魔',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 25,
    unlockRealmIndex: 1,
    teaserStage: 15,
    teaserRealmIndex: 1,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 1-25',
  },
  {
    id: 'coffer_jade',
    name: '聚宝盆 · 灵玉鼎',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 28,
    unlockRealmIndex: 1,
    teaserStage: 23,
    teaserRealmIndex: 1,
    teachingTier: 'T0',
    unlockConditionLabel: '通关 1-28',
  },
  {
    id: 'meridian_small_cycle',
    name: '经脉小周天与导流',
    tier: 'L2',
    domain: 'cultivation',
    system: 'meridian',
    unlockKind: 'stage_or_realm',
    unlockStage: 28,
    unlockRealmIndex: 1,
    teaserStage: 15,
    teaserRealmIndex: 1,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 1-28 或 炼气圆满',
    retiresOrAutomates: '三脉贯通后日常静默',
  },
  {
    id: 'cave_formation',
    name: '五方洞府',
    tier: 'L1',
    domain: 'mountain',
    system: 'cave',
    unlockKind: 'realm',
    unlockStage: 50,
    unlockRealmIndex: 2,
    teaserStage: 25,
    teaserRealmIndex: 1,
    mountainBuildingId: 'cave',
    teachingTier: 'T1',
    unlockConditionLabel: '突破至筑基初期',
    retiresOrAutomates: '灵田首收后自动轮收',
  },

  // ---- 第 2~3 域 · 筑基立基 (2-1 ~ 3-50，敌境：筑基初→圆满) ----
  {
    id: 'gear_form_tier2',
    name: '武器二阶兵形进化',
    tier: 'L2',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 63,
    unlockRealmIndex: 2,
    teaserStage: 45,
    teaserRealmIndex: 1,
    gearSubTab: 'form',
    teachingTier: 'T2',
    unlockConditionLabel: '通关 2-13',
  },
  {
    id: 'sword_deck_practice',
    name: '问剑牌局（剑道演练）',
    tier: 'L2',
    domain: 'world',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 60,
    unlockRealmIndex: 2,
    teaserStage: 50,
    teaserRealmIndex: 2,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 2-10',
  },
  {
    id: 'gear_forge_star',
    name: '铸剑台 · 炼魄升星',
    tier: 'L1',
    domain: 'mountain',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 65,
    unlockRealmIndex: 2,
    teaserStage: 50,
    teaserRealmIndex: 1,
    mountainBuildingId: 'forge_terrace',
    gearSubTab: 'forge',
    crossRealmCapBypass: 'weapon_star_2',
    teachingTier: 'T1',
    unlockConditionLabel: '通关 2-15',
  },
  {
    id: 'coffer_golden',
    name: '聚宝盆 · 紫金聚宝盆',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 78,
    unlockRealmIndex: 2,
    teaserStage: 73,
    teaserRealmIndex: 2,
    teachingTier: 'T0',
    unlockConditionLabel: '通关 2-28',
  },
  {
    id: 'meridian_regular_and_advisor',
    name: '洞府阵谱与十二正经',
    tier: 'L2',
    domain: 'cultivation',
    system: 'meridian',
    unlockKind: 'stage',
    unlockStage: 78,
    unlockRealmIndex: 2,
    teaserStage: 65,
    teaserRealmIndex: 2,
    teachingTier: 'T3',
    unlockConditionLabel: '通关 2-28',
  },
  {
    id: 'world_boss_1',
    name: '镇世碑 · 世界 BOSS 与每日四拍',
    tier: 'L1',
    domain: 'world',
    system: 'world_boss',
    unlockKind: 'stage',
    unlockStage: 100,
    unlockRealmIndex: 3,
    teaserStage: 65,
    teaserRealmIndex: 2,
    crossRealmCapBypass: 'guardian_slot_2',
    teachingTier: 'T1',
    unlockConditionLabel: '通关 2-50（斩赤煞虎王）',
  },
  {
    id: 'market_bazaar',
    name: '万宝仙坊 · 常市',
    tier: 'L1',
    domain: 'mountain',
    system: 'market',
    unlockKind: 'stage',
    unlockStage: 100,
    unlockRealmIndex: 3,
    teaserStage: 55,
    teaserRealmIndex: 2,
    mountainBuildingId: 'market',
    crossRealmCapBypass: 'weapon_star_3',
    teachingTier: 'T2',
    unlockConditionLabel: '通关 2-50',
  },
  {
    id: 'codex_archive',
    name: '万象仙录 · 博古图鉴',
    tier: 'L1',
    domain: 'mountain',
    system: 'codex',
    unlockKind: 'stage',
    unlockStage: 100,
    unlockRealmIndex: 3,
    teaserStage: 60,
    teaserRealmIndex: 2,
    mountainBuildingId: 'codex',
    teachingTier: 'T0',
    unlockConditionLabel: '通关 2-50',
  },
  {
    id: 'market_black_and_target',
    name: '黑市锁货与寻仙定轨',
    tier: 'L2',
    domain: 'mountain',
    system: 'market',
    unlockKind: 'stage',
    unlockStage: 113,
    unlockRealmIndex: 3,
    teaserStage: 100,
    teaserRealmIndex: 3,
    teachingTier: 'T3',
    unlockConditionLabel: '通关 3-13',
  },
  {
    id: 'market_night_poker',
    name: '夜渡鬼市 · 掌眼乘局',
    tier: 'L2',
    domain: 'mountain',
    system: 'market',
    unlockKind: 'stage',
    unlockStage: 115,
    unlockRealmIndex: 3,
    teaserStage: 105,
    teaserRealmIndex: 3,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 3-15',
  },
  {
    id: 'cave_td_and_wonders',
    name: '护山大阵与洞府奇观',
    tier: 'L2',
    domain: 'mountain',
    system: 'cave',
    unlockKind: 'stage',
    unlockStage: 128,
    unlockRealmIndex: 3,
    teaserStage: 115,
    teaserRealmIndex: 3,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 3-28',
  },
  {
    id: 'alchemy_furnace',
    name: '控火丹房',
    tier: 'L1',
    domain: 'mountain',
    system: 'alchemy',
    unlockKind: 'realm',
    unlockStage: 150,
    unlockRealmIndex: 4,
    teaserStage: 100,
    teaserRealmIndex: 2,
    mountainBuildingId: 'alchemy',
    teachingTier: 'T1',
    unlockConditionLabel: '突破至金丹大道',
    retiresOrAutomates: '熟方后可交丹炉自动续炼',
  },

  // ---- 第 4~5 域 · 金丹分化 (4-1 ~ 5-50，敌境：金丹初→后期) ----
  {
    id: 'arena_ladder',
    name: '天骄论道台',
    tier: 'L1',
    domain: 'world',
    system: 'arena',
    unlockKind: 'stage',
    unlockStage: 150,
    unlockRealmIndex: 4,
    teaserStage: 120,
    teaserRealmIndex: 3,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 3-50（斩伏灯山魈）',
  },
  {
    id: 'coffer_creation',
    name: '聚宝盆 · 太初造化鼎',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 163,
    unlockRealmIndex: 4,
    teaserStage: 158,
    teaserRealmIndex: 4,
    teachingTier: 'T0',
    unlockConditionLabel: '通关 4-13',
  },
  {
    id: 'school_sects',
    name: '天下名门',
    tier: 'L1',
    domain: 'world',
    system: 'school',
    unlockKind: 'stage',
    unlockStage: 165,
    unlockRealmIndex: 4,
    teaserStage: 140,
    teaserRealmIndex: 3,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 4-15',
  },
  {
    id: 'gear_affix_reforge',
    name: '藏剑阁 · 铭纹洗练',
    tier: 'L2',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 165,
    unlockRealmIndex: 4,
    teaserStage: 150,
    teaserRealmIndex: 4,
    gearSubTab: 'inscribe',
    crossRealmCapBypass: 'weapon_star_4',
    teachingTier: 'T3',
    unlockConditionLabel: '通关 4-15',
  },
  {
    id: 'alchemy_fire_and_pills',
    name: '丹房异火与双战备丹位',
    tier: 'L2',
    domain: 'mountain',
    system: 'alchemy',
    unlockKind: 'stage_and_realm',
    unlockStage: 163,
    unlockRealmIndex: 4,
    teaserStage: 150,
    teaserRealmIndex: 4,
    teachingTier: 'T3',
    unlockConditionLabel: '金丹且通关 4-13',
  },
  {
    id: 'combat_counter_spell_and_gu',
    name: '战前克制法术槽与七转仙蛊',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 180,
    unlockRealmIndex: 4,
    teaserStage: 165,
    teaserRealmIndex: 4,
    crossRealmCapBypass: 'guardian_slot_3',
    teachingTier: 'T2',
    unlockConditionLabel: '通关 4-30',
  },
  {
    id: 'rebirth_gate_first',
    name: '轮回天门 · 太古神器殿',
    tier: 'L1',
    domain: 'mountain',
    system: 'prestige',
    unlockKind: 'stage_and_realm',
    unlockStage: 200,
    unlockRealmIndex: 4,
    teaserStage: 98,
    teaserRealmIndex: 3,
    mountainBuildingId: 'rebirth_gate',
    teachingTier: 'T1',
    unlockConditionLabel: '通关 4-50 + 金丹 + 斩赤炉主 + 3 轮回信物',
    retiresOrAutomates: '转生后开启前世道忆与阵图一键复原',
  },
  {
    id: 'gear_annals_bond',
    name: '藏剑阁 · 本命立契与器传',
    tier: 'L2',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 215,
    unlockRealmIndex: 4,
    teaserStage: 180,
    teaserRealmIndex: 4,
    gearSubTab: 'annals',
    teachingTier: 'T3',
    unlockConditionLabel: '通关 5-15',
  },
  {
    id: 'gear_form_tier3',
    name: '武器三阶法域觉醒',
    tier: 'L2',
    domain: 'armory',
    system: 'gear',
    unlockKind: 'stage',
    unlockStage: 228,
    unlockRealmIndex: 4,
    teaserStage: 200,
    teaserRealmIndex: 4,
    gearSubTab: 'form',
    teachingTier: 'T2',
    unlockConditionLabel: '通关 5-28',
  },
  {
    id: 'nascent_clones',
    name: '化身崖 · 元婴分身',
    tier: 'L1',
    domain: 'mountain',
    system: 'clones',
    unlockKind: 'realm',
    unlockStage: 250,
    unlockRealmIndex: 5,
    teaserStage: 180,
    teaserRealmIndex: 4,
    mountainBuildingId: 'clone_cliff',
    teachingTier: 'T1',
    unlockConditionLabel: '突破至元婴出窍',
    retiresOrAutomates: '扫塔、守炉压丹与游历全面托管',
  },

  // ---- 第 6~9 域 · 元婴宗师 → 化神立宗 (6-1 ~ 9-50) ----
  {
    id: 'star_constellation_deep',
    name: '问道星盘深度星宫与八转仙窍',
    tier: 'L1',
    domain: 'armory',
    system: 'talents',
    unlockKind: 'stage',
    unlockStage: 265,
    unlockRealmIndex: 5,
    teaserStage: 230,
    teaserRealmIndex: 4,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 6-15',
  },
  {
    id: 'world_boss_2',
    name: '二号世界 BOSS · 九幽万骨皇',
    tier: 'L2',
    domain: 'world',
    system: 'world_boss',
    unlockKind: 'stage',
    unlockStage: 285,
    unlockRealmIndex: 5,
    teaserStage: 250,
    teaserRealmIndex: 5,
    teachingTier: 'T2',
    unlockConditionLabel: '通关 6-35',
  },
  {
    id: 'karma_realms',
    name: '五处因果秘境',
    tier: 'L2',
    domain: 'world',
    system: 'prestige',
    unlockKind: 'stage',
    unlockStage: 335,
    unlockRealmIndex: 5,
    teaserStage: 285,
    teaserRealmIndex: 5,
    teachingTier: 'T3',
    unlockConditionLabel: '通关 7-35',
  },
  {
    id: 'sect_founding',
    name: '宗门大殿 · 开宗立派',
    tier: 'L1',
    domain: 'mountain',
    system: 'sect',
    unlockKind: 'realm',
    unlockStage: 350,
    unlockRealmIndex: 6,
    teaserStage: 265,
    teaserRealmIndex: 5,
    mountainBuildingId: 'sect_hall',
    teachingTier: 'T1',
    unlockConditionLabel: '突破至化神尊者',
    retiresOrAutomates: '外门弟子自动采掘与供奉香火',
  },
  {
    id: 'gear_thunder_inscribe',
    name: '九霄引雷台 · 天劫淬纹',
    tier: 'L1',
    domain: 'mountain',
    system: 'gear',
    unlockKind: 'stage_and_realm',
    unlockStage: 365,
    unlockRealmIndex: 6,
    teaserStage: 300,
    teaserRealmIndex: 5,
    mountainBuildingId: 'thunder_altar',
    gearSubTab: 'inscribe',
    teachingTier: 'T1',
    unlockConditionLabel: '化神尊者且通关 8-15',
  },
  {
    id: 'sect_vein_rts',
    name: '守山夺脉 · 灵脉争霸',
    tier: 'L2',
    domain: 'world',
    system: 'sect',
    unlockKind: 'stage_and_realm',
    unlockStage: 380,
    unlockRealmIndex: 6,
    teaserStage: 350,
    teaserRealmIndex: 6,
    teachingTier: 'T2',
    unlockConditionLabel: '化神立宗且通关 8-30',
    retiresOrAutomates: '已占灵脉转驻守自动产香火',
  },
  {
    id: 'sword_counter_and_mastery',
    name: '剑阵反拔与七道主印高阶共鸣',
    tier: 'L2',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'stage',
    unlockStage: 420,
    unlockRealmIndex: 7,
    teaserStage: 380,
    teaserRealmIndex: 6,
    teachingTier: 'T3',
    unlockConditionLabel: '通关 9-20',
  },

  // ---- 第 10~12 域 & 601+ · 炼虚合体 → 大乘飞升 ----
  {
    id: 'pocket_cosmos_seal',
    name: '掌中洞天封核',
    tier: 'L1',
    domain: 'mountain',
    system: 'cave',
    unlockKind: 'realm',
    unlockStage: 450,
    unlockRealmIndex: 8,
    teaserStage: 400,
    teaserRealmIndex: 7,
    teachingTier: 'T1',
    unlockConditionLabel: '突破至炼虚初期',
    retiresOrAutomates: '常规 5×5 / 6×6 洞府营造封核毕业',
  },
  {
    id: 'concord_laws',
    name: '天道星盘 · 法则领悟',
    tier: 'L1',
    domain: 'mountain',
    system: 'laws',
    unlockKind: 'realm',
    unlockStage: 500,
    unlockRealmIndex: 9,
    teaserStage: 450,
    teaserRealmIndex: 8,
    mountainBuildingId: 'law_observatory',
    teachingTier: 'T1',
    unlockConditionLabel: '突破至合体初期',
  },
  {
    id: 'dual_laws_and_wheel',
    name: '双真法联动与四象天轮',
    tier: 'L2',
    domain: 'mountain',
    system: 'laws',
    unlockKind: 'stage_and_realm',
    unlockStage: 520,
    unlockRealmIndex: 9,
    teaserStage: 500,
    teaserRealmIndex: 9,
    teachingTier: 'T3',
    unlockConditionLabel: '合体且通关 11-20',
  },
  {
    id: 'mahayana_ascension',
    name: '飞升照镜与九霄仙劫',
    tier: 'L1',
    domain: 'mountain',
    system: 'prestige',
    unlockKind: 'stage_and_realm',
    unlockStage: 600,
    unlockRealmIndex: 10,
    teaserStage: 550,
    teaserRealmIndex: 9,
    mountainBuildingId: 'rebirth_gate',
    teachingTier: 'T1',
    unlockConditionLabel: '大乘圆满且通关 12-50',
    retiresOrAutomates: '凡间养成收束为纪元仙源传承',
  },
  {
    id: 'abyss_endless',
    name: '无尽混沌深渊与五仙阶',
    tier: 'L1',
    domain: 'tower',
    system: 'combat',
    unlockKind: 'realm',
    unlockStage: 601,
    unlockRealmIndex: 11,
    teaserStage: 600,
    teaserRealmIndex: 10,
    teachingTier: 'T2',
    unlockConditionLabel: '飞升太初真仙',
  },
] as const;

export const DISCLOSURE_NODE_MAP: Readonly<Record<DisclosureNodeId, DisclosureNodeSpec>> = Object.fromEntries(
  DISCLOSURE_REGISTRY.map((n) => [n.id, n]),
) as Readonly<Record<DisclosureNodeId, DisclosureNodeSpec>>;

/* ============================================================================
 * 四、大境界分级 & 600 关 12 大域敌方预设境界 & 偏爽快型「境界道压」常数
 * ========================================================================== */

/**
 * 将细分的 12 个 realmIndex 映射到 9 个修仙大境界（同大境内的初期/圆满不触发道压！）
 * 0:炼气, 1:筑基, 2:金丹, 3:元婴, 4:化神, 5:炼虚, 6:合体, 7:大乘, 8:真仙
 */
export const MAJOR_REALM_TIER_BY_INDEX = [0, 0, 1, 1, 2, 3, 4, 4, 5, 6, 7, 8] as const;

export const MAJOR_REALM_NAMES = [
  '炼气',
  '筑基',
  '金丹',
  '元婴',
  '化神',
  '炼虚',
  '合体',
  '大乘',
  '真仙',
] as const;

export function majorRealmTierOf(realmIndex: number): number {
  const clamped = Math.max(0, Math.min(MAJOR_REALM_TIER_BY_INDEX.length - 1, Math.floor(realmIndex)));
  return MAJOR_REALM_TIER_BY_INDEX[clamped];
}

export interface DomainEnemyRealmSpec {
  /** 1-based 大域编号（1..12；13+ 为上界真仙深渊） */
  domain: number;
  enemyRealmIndex: number;
  enemyMajorTier: number;
  enemyRealmLabel: string;
}

/** 600 关 12 大域预设敌方境界（严格对齐 grandTower.ts 的 GRAND_DOMAINS） */
export const GRAND_DOMAIN_ENEMY_REALMS: readonly DomainEnemyRealmSpec[] = [
  { domain: 1, enemyRealmIndex: 1, enemyMajorTier: 0, enemyRealmLabel: '炼气境' },
  { domain: 2, enemyRealmIndex: 2, enemyMajorTier: 1, enemyRealmLabel: '筑基境' },
  { domain: 3, enemyRealmIndex: 3, enemyMajorTier: 1, enemyRealmLabel: '筑基圆满' },
  { domain: 4, enemyRealmIndex: 4, enemyMajorTier: 2, enemyRealmLabel: '金丹境' },
  { domain: 5, enemyRealmIndex: 4, enemyMajorTier: 2, enemyRealmLabel: '金丹后期' },
  { domain: 6, enemyRealmIndex: 5, enemyMajorTier: 3, enemyRealmLabel: '元婴境' },
  { domain: 7, enemyRealmIndex: 5, enemyMajorTier: 3, enemyRealmLabel: '元婴后期' },
  { domain: 8, enemyRealmIndex: 6, enemyMajorTier: 4, enemyRealmLabel: '化神境' },
  { domain: 9, enemyRealmIndex: 7, enemyMajorTier: 4, enemyRealmLabel: '化神圆满' },
  { domain: 10, enemyRealmIndex: 8, enemyMajorTier: 5, enemyRealmLabel: '炼虚境' },
  { domain: 11, enemyRealmIndex: 9, enemyMajorTier: 6, enemyRealmLabel: '合体境' },
  { domain: 12, enemyRealmIndex: 10, enemyMajorTier: 7, enemyRealmLabel: '大乘境' },
] as const;

export type RealmSuppressionKind = 'dominance' | 'even' | 'cross_one' | 'cross_two_plus';

/** 偏爽快型境界道压系数：越 1 大境痛但可凭借强化/流派/手操硬打穿，越 2+ 大境重压留给轮回神器与顶级构筑 */
export const REALM_SUPPRESSION_TUNING = {
  dominance: {
    damageDealtMult: 1.15,
    damageTakenMult: 0.88,
    label: '境界威压',
    tone: 'jade' as const,
  },
  even: {
    damageDealtMult: 1.0,
    damageTakenMult: 1.0,
    label: '同境争锋',
    tone: 'neutral' as const,
  },
  cross_one: {
    damageDealtMult: 0.74, // -26% 输出：偏爽快型，强构筑完全可以跨一大境斩杀
    damageTakenMult: 1.18, // +18% 承伤：有明显压迫感但不秒杀
    label: '越境道压',
    tone: 'amber' as const,
  },
  cross_two_plus: {
    damageDealtMult: 0.36, // -64% 输出：越两境天堑，专供神器与极品构筑炫技
    damageTakenMult: 1.85, // +85% 承伤
    label: '重重道压',
    tone: 'crimson' as const,
  },
} as const;

/* ============================================================================
 * 五、跨路共享只读输出类型（12g2 Engine 实现，12g3 UI 消费）
 * ========================================================================== */

export interface RealmSuppressionReadout {
  stage: number;
  domain: number;
  playerMajorTier: number;
  enemyMajorTier: number;
  /** enemyMajorTier - playerMajorTier；正数表示越境挑战，负数表示境界压制 */
  majorGap: number;
  kind: RealmSuppressionKind;
  damageDealtMult: number;
  damageTakenMult: number;
  playerRealmName: string;
  enemyRealmLabel: string;
  badgeText: string;
  detailText: string;
  tone: 'jade' | 'neutral' | 'amber' | 'crimson';
}

export interface DisclosureNodeStatus {
  spec: DisclosureNodeSpec;
  state: DisclosureState;
  unlocked: boolean;
  /** 若因老存档历史状态或跨世传承提前满足，标明来源 */
  reason: 'stage' | 'realm' | 'both' | 'legacy' | 'locked';
  /** 距离解锁的直观进度提示，如 "还差 4 关" / "需突破金丹" */
  progressHint: string;
}

export interface DomainTabStatus {
  spec: PrimaryDomainSpec;
  visible: boolean;
  unlocked: boolean;
  lockedHint: string | null;
}

export interface MountainBuildingSnapshot {
  spec: MountainBuildingSpec;
  disclosure: DisclosureNodeStatus;
  /** 是否在当前海拔视口中作为主推亮点 */
  highlight: boolean;
}
