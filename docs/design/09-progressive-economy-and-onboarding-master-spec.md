# 09 · 资源零泄露渐进经济、网游式连锁主线与全机制初见导演总纲（V8-40）

> **状态**：主创已拍板（2026-12-26）  
> **定位**：`V8-40` 三路并行开发（**Codex Worker A · 后端经济与曲线** + **Codex Worker B · 后端主线引导与剧情导演引擎** + **Antigravity · 前端界面、全部中文剧情文案与最终联调**）的唯一冻结契约与设计真相源。  
> **上游宪法**：无条件遵守 [01-core-constitution.md](01-core-constitution.md)（单脊梁推塔汇流、零剧透披露、安全演进、严禁破坏 `SCHEMA_VERSION = 21` 存档兼容）。

---

## 一、主创拍板的六项核心决策

1. **彻底根治「过第 2 层回主页没剧情没指引」**
   - 修复单次关闭聚光灯（`dismissGuide`）错误触发全局 `dismissed: true` 导致主线行动签整条消失的 Bug。
   - 构建**网游式一环扣一环的前期连锁主线状态机**（从首口吐纳 → 灵海穴 → 第 1 层 → 炼气圆满开藏剑阁 → 首强 Lv.3~5 质变 → 第 2 层沈律剧情 → 剑骨双剑 → 第 3 层选神兵 → 二次淬锋 → 小周天 → 第 5 层妖王 → 渡劫筑基 → 洞府相生与首种灵草 → 铸剑炉炼魄升 2★ → 第 10 层镇妖碑拓印），全程零真空期、不因乱序完成而卡死。
   - 破境就绪时底部主行动签不隐藏，直接高亮鎏金指向破境动作。

2. **重要机制解锁与剧情彻底解耦（实力解锁，剧情赋能）**
   - 一切机制、殿堂、资源的解锁 **100% 绑定客观实力/进度里程碑**（境界、塔层、穴位、强化等级），**绝不卡在“必须看完某段剧情”上**。
   - 不喜欢看剧情的玩家：任意短剧右上角可一键跳过；同时在持久化存档 `storyJournal.skipStoryBeats` 中支持开启「略过自动剧情演出」，关闭后所有机制依然正常按里程碑解锁，并保留极简 1 步首操提示。
   - 喜欢剧情的玩家：所有重要里程碑与首次进入新机制殿堂，均由**基于存档状态持久化判定的里程碑导演**精准触发（绝不依赖易丢失的内存 `excursionRef`），每幕只播一次、绝不漏播也不重播。

3. **资源零泄露铁律：先有消耗口（Sink），才有产出口（Source）**
   - 对应消耗系统未解锁前，该资源 **绝不掉落、绝不预塞进初始背包、绝不出现在离线宝箱或塔结算面板中**。
   - 被门禁拦截的前期掉落（如 1–24 层塔内草药、筑基/铸剑炉开启前的器魄、仙坊开启前的寻仙令）**按等值经济权重自动折算为额外 `spiritStones`（灵石）**，让前 15 分钟的武器淬锋升级更加密集爽快。

4. **筑基期「灵草即时可用」闭环（金丹再迎 ×3 质变）**
   - 新档开局（炼气期）背包不预塞灵草；锁妖塔在**金丹/第 25 层前不掉灵草**。
   - 筑基初期（`realmIndex >= 2`）开启「五方洞府」后，**灵草从灵田合乎逻辑地首次诞生**。
   - 筑基期采收的灵草无需干等到金丹才能用：立刻支持「**汲灵化气**（直接转为当前境界有感的即时灵气）」与「**售草换石**（换灵石强武器/扩洞府）」，并明确告知“留待金丹开丹房炼丹价值约 ×3”——既消灭前期囤废料感，又给金丹丹房制造清晰期待与质变。

5. **经典放置双轨数据曲线：前期密集爆发 → 节点显著质变 → 深化同提「战力 × 素材效率」**
   - 前 15 分钟密集升级节点（每次强化/冲穴立见变化），每隔数分钟出现一次肉眼质变节点（灵海穴 ×3.25 产灵 → 武器 Lv.5 伤害 ×2.0 → 剑骨穴第 2 柄飞剑 → 第 3 层机制神兵 → 武器 Lv.10 伤害 ×3.0 → 百会小周天全产 ×1.6 & 伤 ×1.35 → 筑基洞府相生 → 2★ 突破解封 Lv.40）。
   - 机制深化不止提供战力乘区，必须同时量化输出**素材与资源获取效率倍率**（洞府灵气/灵草成长/变异倍率、丹房上品转化倍率、仙坊购买力/掉率倍率、分身多线并行倍率、武器清怪提速对刷塔收益的放大）。

6. **中期「去清单化」心智牵引：单点资源瓶颈诊断**
   - 推塔受阻或中期迷茫时，不再甩给玩家一张 10 项清单，而是通过纯引擎 `diagnosePrimaryBottleneck()` 给出 **唯一最值钱的 1 条“瓶颈 → 缺口资源 → 对应机制产线与预期收益”因果诊断**，引导玩家按「我要收集什么资源 → 去研究哪条高效机制」自然思考。

---

## 二、全局资源入场门禁表（Sink-Before-Source 冻结口径）

| 资源 ID | 中文名 | 首次允许产出条件（客观实力） | 未解锁前如何处理原掉落 | 唯一清晰首用去处 |
| :--- | :--- | :--- | :--- | :--- |
| `qi` | 灵气 | 开局即开 | — | 经脉冲穴、突破境界 |
| `spiritStones` | 灵石 | 开局 / 第 1 层即掉 | — | 藏剑阁强化武器（炼气期唯一大花销） |
| `herbs.*` | 灵草 | **产出源① 洞府灵田**：`unlockedSystems.includes('cave') \|\| realmIndex >= 2`<br>**产出源② 锁妖塔掉落**：`unlockedSystems.includes('alchemy') \|\| realmIndex >= 4 \|\| floor >= 25` | 1–24 层塔内掉落与自动巡守零草药，折算为额外灵石；初始档 `herbs = {}`（筑基开洞府时发首批青灵草/种）；未开洞府的岁华宝箱不给变异草，折算为灵石 | 筑基：即时汲灵 / 换灵石<br>金丹：控火丹房炼上品丹（价值 ×3） |
| `relicEssence` | 器魄 | `equipmentDisclosure(state).showForgeHall \|\| state.realmIndex >= 2 \|\| floor >= 10` | 炼气期 1–9 层塔战、自动巡守、首通掉落、岁华宝箱不掉器魄，折算为额外灵石 | 铸剑炉拆闲置兵 → 藏剑阁升星破 20 级上限 |
| `immortalSeekTokens` | 寻仙令 | `unlockedSystems.includes('market') \|\| realmIndex >= 3` | 筑基圆满前岁华宝箱与首通不掉寻仙令，折算为灵石 | 万宝仙坊问剑寻宝 |
| `reforgeStones` | 洗练石 | `equipmentDisclosure(state).showInscribeHall \|\| realmIndex >= 3` | 未开铭纹殿前岁华宝箱不给洗练石，折算为灵石 | 铭纹殿定向洗练副词条 |
| `talentPoints` | 悟道点 | `unlockedSystems.includes('talents') \|\| realmIndex >= 5`（保留塔层里程碑累计或进元婴时一次性补发，不提前在炼气结算条刷屏） | 未开星盘前不在前端结算栏暴露（底层统计可保持兼容） | 问道星盘点亮星印 |
| `daoEssence` | 道韵 | `unlockedSystems.includes('laws') \|\| realmIndex >= 8 \|\| floor >= 50` | 未到炼虚/50层前为 0 | 天道星盘领悟法则 |
| `immortalSource` | 仙源 | `ascensionCount > 0` | 飞升前为 0 | 飞升上界仙源天赋 |

---

## 三、冻结的跨模块 TypeScript 接口契约（Contract Freeze）

> **铁律**：以下导出的文件名、类型名、字段名与函数签名一经冻结，**Worker A、Worker B 与 Antigravity 必须一字不差遵守**。严禁擅自更改签名或向 `SCHEMA_VERSION = 21` 引入不兼容的必填字段。

### 契约 A（由 Codex Worker A 实现并导出）

#### A1. `src/engine/resourceDisclosure.ts`
```ts
import type { GameState, SystemId } from '../types/game';
import type { ItemResourceId } from './itemCatalog';

export type GatedLootKind = 'herb' | 'essence' | 'token' | 'reforge' | 'daoEssence' | 'timeDew';

/** 锁妖塔（手动战斗、结算、后台巡守）是否允许在当前状态与层数掉落灵草 */
export function towerHerbDropUnlocked(state: Pick<GameState, 'realmIndex' | 'unlockedSystems' | 'ascensionCount'>, floor: number): boolean;

/** 锁妖塔（首通、后台巡守）是否允许在当前状态与层数掉落器魄 */
export function towerEssenceDropUnlocked(state: GameState, floor: number): boolean;

/** 某类通用资源在当前状态下是否已开启对应消耗口（Sink-Before-Source） */
export function isResourceSinkUnlocked(state: GameState, resource: ItemResourceId | 'herb'): boolean;

/** 被门禁拦截的前期掉落（灵草/器魄/寻仙令等）折算为额外灵石的统一定价函数（保证前期升级更密集爽快） */
export function convertBlockedLootToStones(kind: GatedLootKind, amount: number, floorOrRealm: number): number;

export interface EfficiencyFactor {
  id: string;
  /** 纯结构键，由前端映射大白话文案，不写长段散文 */
  labelKey: string;
  /** 默认简洁中文短标（2~8 字），供测试与兜底显示 */
  shortLabel: string;
  multiplier: number;
  active: boolean;
  system: SystemId;
}

export interface ResourceEfficiencyReadout {
  resource: ItemResourceId | 'herb';
  unlocked: boolean;
  /** 当前综合产出/转化效率倍率（基准 1.0） */
  totalEfficiency: number;
  /** 每小时/每秒核心速率快照（无持续产速时为 0） */
  ratePerSec: number;
  /** 已经生效 + 下一个最值钱可追的效率放大因子（按影响排序，至多 4 条） */
  factors: EfficiencyFactor[];
  /** 最高优先级消耗去处 */
  primarySinkSystem: SystemId;
  primarySinkAnchor: string;
}

/** 读取某项资源的实时产出效率倍率与核心消耗口（供顶栏/行囊/洞府/丹房因果卡渲染） */
export function readResourceEfficiency(state: GameState, resource: ItemResourceId | 'herb'): ResourceEfficiencyReadout;
```

#### A2. `src/engine/herbImmediateUse.ts`
```ts
import type { GameState } from '../types/game';

export type HerbImmediateMode = 'qi' | 'stones';

export interface HerbConversionPreview {
  herbId: string;
  mode: HerbImmediateMode;
  count: number;
  owned: number;
  ok: boolean;
  reason?: 'cave-locked' | 'unknown-herb' | 'insufficient-herbs' | 'invalid-count';
  qiGain: number;
  stonesGain: number;
  /** 金丹开丹房后入炉炼丹的等效价值倍率提示（如 3 表示炼丹价值约为直用的 3 倍） */
  alchemyValueMultiplier: number;
  alchemyUnlocked: boolean;
}

export function previewHerbImmediateUse(
  state: GameState,
  herbId: string,
  mode: HerbImmediateMode,
  count?: number,
): HerbConversionPreview;

/** 纯 patch：扣减灵草并即时发放灵气或灵石（绝不修改入参） */
export function applyHerbImmediateUsePatch(
  state: GameState,
  herbId: string,
  mode: HerbImmediateMode,
  count?: number,
): Partial<GameState> | null;
```

#### A3. `src/engine/bottleneckDiagnosis.ts`
```ts
import type { GameState, SystemId } from '../types/game';
import type { ItemResourceId } from './itemCatalog';

export type BottleneckKind =
  | 'weapon_star_cap'      // 主兵刃达到当前星级上限，缺器魄升星破限
  | 'weapon_enhance_spike' // 灵石足够或接近下一淬锋阶跃（Lv.5/10/20）
  | 'meridian_node'        // 关键经脉穴位可冲（灵海/剑骨/小周天/正经）
  | 'cave_qi_engine'       // 灵气增速偏慢，洞府可补五行相生/扩建/大周天
  | 'alchemy_power_pill'   // 金丹已开但未装战备丹或有草可压上品丹
  | 'tower_farm_stones'    // 缺灵石，建议挂机/扫荡或推安全层赚石
  | 'breakthrough_ready'   // 破境条件已齐，直接跃迁拿质变
  | 'dao_specialization';  // 中后期可通过深耕单一大道破壁

export interface BottleneckDiagnosis {
  kind: BottleneckKind;
  /** 瓶颈核心牵引资源（资源即主线） */
  focusResource: ItemResourceId | 'herb';
  /** 缺口数量（0 表示已攒够可立刻操作） */
  shortfall: number;
  /** 预期战力或效率提升百分比提示（如 35 表示 +35%，null 表示规则质变） */
  expectedGainPct: number | null;
  /** 目标跳转系统与锚点 */
  system: SystemId | 'hub';
  anchor: string;
  /** 简短结构化摘要（≤ 18 字，供前端渲染或二次润色） */
  headline: string;
  /** 一句话因果提示（缺什么 → 去哪高效搞 → 带来什么质变） */
  causeAction: string;
  tone: 'gold' | 'jade';
}

export interface BottleneckContext {
  /** 可选：玩家刚战败或后台卡住的塔层 */
  blockedFloor?: number;
  /** 可选：战力达标比（0..1） */
  powerRatio?: number;
}

/** 单点瓶颈诊断：永远只返回当下最值钱的 1 个真实可执行建议，拒绝清单堆砌 */
export function diagnosePrimaryBottleneck(
  state: GameState,
  context?: BottleneckContext,
): BottleneckDiagnosis | null;
```

#### A4. `src/store/worldStore.ts` 新增动作（由 Worker A 仅添加这一个经济动作）
```ts
convertHerb: (herbId: string, mode: 'qi' | 'stones', count?: number) => boolean;
```

---

### 契约 B（由 Codex Worker B 实现并导出）

#### B1. `src/engine/storyJournalEngine.ts`（扩展持久化结构，100% 兼容 V21 老档）
```ts
export interface StoryJournalState {
  seenActs: string[];
  sageChoices: Partial<Record<SageEchoId, string>>;
  /** 已看过的里程碑/机制初见短剧 ID（按存档持久化，不再依赖内存 excursionRef） */
  seenBeats?: string[];
  /** 玩家主动开启“略过自动剧情演出”开关（绝不影响任何机制解锁与奖励） */
  skipStoryBeats?: boolean;
}

export function markMilestoneBeatSeenPatch(state: GameState, beatId: MilestoneBeatId): Partial<GameState> | null;
export function setSkipStoryBeatsPatch(state: GameState, skip: boolean): Partial<GameState> | null;
export function isStoryBeatsSkipped(state: Pick<GameState, 'storyJournal'>): boolean;
export function hasSeenMilestoneBeat(state: Pick<GameState, 'storyJournal'>, beatId: MilestoneBeatId): boolean;
```

#### B2. `src/engine/milestoneDirector.ts`（全流程里程碑与机制初见导演引擎）
```ts
import type { StoryChapterId } from '../data/mainQuest';
import type { StoryActKind } from '../data/storyScript';
import type { GameState, SystemId } from '../types/game';

export const MILESTONE_BEAT_IDS = [
  'prologue_snow_night',      // 0. 新档雪夜序幕
  'beat_first_meridian',      // 1. 冲开首穴灵海穴（产灵翻倍）
  'beat_first_tower_win',     // 2. 过第 1 层（初见灵石，可破炼气圆满）
  'beat_gear_hall_open',      // 3. 首进藏剑阁（主兵淬锋教学）
  'beat_tower_two_shenlv',    // 4. 过第 2 层归山（沈律塔前盘查，对应 awakening:climax）
  'beat_sword_bone_dual',     // 5. 冲开剑骨穴（凝聚第 2 柄飞剑）
  'beat_tower_three_weapon',  // 6. 过第 3 层（剑冢遗兵二选一）
  'beat_small_cycle_boss5',   // 7. 通百会小周天或抵第 5 层前（首关妖王前奏）
  'beat_foundation_cave',     // 8. 筑基首入五方洞府（地底残窍、五行相生与灵田初种）
  'beat_forge_hall_star',     // 9. 首开/首入铸剑炉（武器近满级，炼魄升星破 20 级上限）
  'beat_tower_ten_stele',     // 10. 过第 10 层（镇妖碑震响与拓印扫荡）
  'beat_market_opening',      // 11. 首入万宝仙坊（黑市锁货与图鉴）
  'beat_golden_core_alchemy', // 12. 金丹首入控火丹房（黄金窗口神识压炉与灵草价值×3）
  'beat_refining_hall',       // 13. 首入铭纹殿（副词条洗练与引雷淬纹）
  'beat_nascent_clones',      // 14. 元婴首入分身/星盘（多线挂机托管与护道）
  'beat_deity_sect',          // 15. 化神首入宗门（开宗收徒夺灵脉）
  'beat_void_pocket',         // 16. 炼虚首触洞天核（封装整座洞府）
  'beat_concord_laws',        // 17. 合体首入天道星盘（道韵织法则）
  'beat_mahayana_ascension',  // 18. 大乘首入轮回/飞升台（九霄仙劫）
] as const;

export type MilestoneBeatId = (typeof MILESTONE_BEAT_IDS)[number];

export interface MilestoneBeatTrigger {
  kind: 'prologue' | 'story-act' | 'milestone-beat';
  beatId: MilestoneBeatId;
  /** 若绑定现有主线章节剧场（如 awakening:intro / awakening:climax），同步给出章节引用 */
  chapterId?: StoryChapterId;
  act?: StoryActKind;
  /** 关联玩法系统与读完/跳过后的推荐首操锚点 */
  system: SystemId | 'hub';
  followAnchor?: string;
  /** 触发场所：hub = 归山/仙山触发；scene = 首次进入对应殿堂触发 */
  surface: 'hub' | 'scene';
}

export interface MilestoneDirectorContext {
  blocked: boolean;
  search?: string;
  automated?: boolean;
  original?: string | null;
}

/** 仙山主页轮询：纯看存档客观里程碑 + seenBeats，绝不依赖内存 excursionRef；若 skipStoryBeats 为真直接返回 null */
export function nextHubMilestoneBeat(
  state: GameState & { saveStatus?: string; saveEpoch?: number },
  context: MilestoneDirectorContext,
): MilestoneBeatTrigger | null;

/** 子场景首入触发：进入任意核心殿堂时检查是否有未看过的机制剧情前置；skipStoryBeats 为真时直接返回 null */
export function nextSceneMilestoneBeat(
  state: GameState & { saveStatus?: string; saveEpoch?: number },
  scene: SystemId,
  context: MilestoneDirectorContext,
): MilestoneBeatTrigger | null;
```

#### B3. `src/engine/chainedOnboarding.ts`（网游式前期连锁主线状态机）
```ts
import type { GameState, SystemId } from '../types/game';
import type { OnboardingEvents } from './onboardingProgress';

export const EARLY_CHAIN_STEP_IDS = [
  'meditate_first',          // 1. 首口吐纳
  'open_qi_1',               // 2. 冲开灵海穴（产灵 ×3.25）
  'clear_tower_1',           // 3. 破第 1 层（初获灵石）
  'breakthrough_qi_2',       // 4. 破境炼气圆满（开藏剑阁）
  'enhance_first_spike',     // 5. 藏剑阁首次淬锋（目标 Lv.3+，冲向 Lv.5 质变）
  'clear_tower_2',           // 6. 破第 2 层（触发沈律盘查）
  'open_sword_1',            // 7. 冲开剑骨穴（凝聚第 2 柄飞剑）
  'clear_tower_3_pick',      // 8. 破第 3 层并选定首件机制神兵
  'enhance_second_spike',    // 9. 淬锋主兵达 Lv.5 质变（伤害 ×2.0）
  'open_small_cycle',        // 10. 贯通三脉冲开百会·小周天（灵气×1.6 伤×1.35）
  'defeat_boss_5',           // 11. 斩破第 5 层首关妖王
  'breakthrough_foundation', // 12. 渡九雷突破筑基（开五方洞府）
  'cave_first_generation',   // 13. 洞府摆出首组五行相生（水生木）
  'cave_plant_first_herb',   // 14. 灵田种下首株青灵草
  'forge_first_star',        // 15. 武器近满级或获闲置兵时：进铸剑炉炼魄并升 2★
  'clear_tower_10_imprint',  // 16. 斩第 10 层妖王并拓印扫荡
] as const;

export type EarlyChainStepId = (typeof EARLY_CHAIN_STEP_IDS)[number];

export interface ChainedStepDecision {
  id: EarlyChainStepId;
  /** 1-based 当前环节序号与总环节数 */
  order: number;
  total: number;
  system: SystemId | 'hub';
  anchor: string;
  sheet?: 'combat:prepare' | 'shell:curated' | 'shell:gates';
  /** 当前步骤的核心即时收益标签（如 "灵气 ×3.25" / "飞剑 +1" / "伤害 ×2.0"） */
  payoffBadge: string;
  /** 默认直白行动标题（前端可二次润色） */
  title: string;
  /** 一句话操作提示 */
  tip: string;
  tone: 'gold' | 'jade';
  /** 是否属于可立即执行的破境或爆发质变节点 */
  isPowerSpike: boolean;
}

/**
 * 始终基于真实 GameState 计算当前未完成的最前置链式步骤：
 * - 玩家乱序提前完成了后续步骤会自动跳过，绝不卡死；
 * - 绝不因为单次关闭 spotlight 而返回 null（仅当 tracking === 'off' 或全 16 步均完成时返回 null）；
 * - 当达到破境条件时仍明确返回对应破境步骤（tone: 'gold'），不会出现主页指引空白。
 */
export function resolveEarlyChainStep(
  state: GameState,
  events?: OnboardingEvents,
): ChainedStepDecision | null;
```

---

## 四、严格零冲突文件所有权矩阵（V8-40）

| 角色 | 建议工作分支 | 严格独占的可写文件清单 | 严禁触碰的文件 |
| :--- | :--- | :--- | :--- |
| **Codex Worker A**<br>（经济零泄露、曲线、效率、瓶颈诊断） | `codex/v8-40a-progressive-economy-and-curves` | `src/engine/resourceDisclosure.ts`(新) + `.test.ts`<br>`src/engine/herbImmediateUse.ts`(新) + `.test.ts`<br>`src/engine/bottleneckDiagnosis.ts`(新) + `.test.ts`<br>`src/engine/towerAutoEngine.ts` + `.test.ts`<br>`src/engine/battleRewards/tower.ts` + `.test.ts`<br>`src/store/towerActions.ts` + `.test.ts`<br>`src/engine/combat/CombatEngine.ts`<br>`src/data/longevity.ts`<br>`src/engine/offlineEngine.ts` + `.test.ts`<br>`src/engine/farmEngine.ts` + `.test.ts`<br>`src/engine/equipmentDisclosure.ts` + `.test.tsx`<br>`src/engine/natalCraft/growth/training.ts` + `training24.test.ts`<br>`src/engine/natalCraft/growth/battle.ts`<br>`src/engine/saveEngine.ts` + `saveEngine.test.ts`<br>`src/store/worldStore.ts`（仅经济掉落门禁 + `convertHerb`）<br>`src/engine/balanceAudit.test.ts` | 所有 `src/components/**`、`src/App.tsx`、`src/data/{lore,storyScript,mainQuest,milestoneScripts}.ts`、以及 Worker B 的所有引导/剧情引擎文件 |
| **Codex Worker B**<br>（连锁主线状态机、里程碑导演、存档剧情偏好） | `codex/v8-40b-chained-onboarding-and-story-director` | `src/engine/milestoneDirector.ts`(新) + `.test.ts`<br>`src/engine/chainedOnboarding.ts`(新) + `.test.ts`<br>`src/engine/storyJournalEngine.ts` + `.test.ts`<br>`src/engine/openingStoryDirector.ts` + `.test.ts`<br>`src/engine/onboardingProgress.ts` + `.test.ts`<br>`src/engine/nextAction.ts` + `.test.ts`<br>`src/engine/smartNextAction.ts` + `.test.ts`<br>`src/engine/questEngine.ts` + `.test.ts`<br>`src/engine/chapterRewards.ts` + `.test.ts`<br>`src/engine/chronicle/livesClock.ts`<br>`src/engine/v64StoryWorld.test.ts` | 所有 `src/components/**`、`src/App.tsx`、`src/store/**`、`src/engine/saveEngine.ts`、`src/data/{lore,storyScript,mainQuest,longevity}.ts`、以及 Worker A 的所有经济/掉落/曲线文件 |
| **Antigravity**<br>（前端全量 UI、全部中文剧情剧本与大白话文案、最终合拢验收） | `agy/v8-40c-frontend-story-and-integration` | `docs/design/09-progressive-economy-and-onboarding-master-spec.md`<br>`src/data/milestoneScripts.ts`(新)<br>`src/data/lore.ts`、`src/data/storyScript.ts`、`src/data/mainQuest.ts`<br>`src/components/**`（全部组件与 CSS）<br>`src/App.tsx`<br>（Wave 2 合拢阶段：合并 A+B 分支，在 `worldStore.ts` 补接 `markMilestoneBeatSeen` / `setSkipStoryBeats` 两个 3 行壳方法，并完成端到端验收） | Wave 1 阶段不修改 Worker A / B 独占的引擎文件 |

---

## 五、全局验收红线

1. **命令标准**（所有 Worker 提交前必须 100% 通过）：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build
   ```
2. **存档零破坏**：`SCHEMA_VERSION = 21` 保持不变，老档可正常 `parseSave` / `decodeSave` 读取，所有新增字段均为可选字段并有严格合法性校验。
3. **数值守恒**：`src/engine/balanceAudit.test.ts` 全部通过；前期 1–5 层灵石流转流畅（第 1 层后即可首强、第 2–3 层达成 Lv.5 伤害 ×2.0 爽点），且零灵草/零器魄/零寻仙令泄露。
4. **测试覆盖**：每个新建引擎模块必须配有完整单元测试覆盖核心路径、边界情况、老档兼容与乱序完成容错。
