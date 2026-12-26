# 08 · 七大道战前附身、阵商七阶扩容与小游戏主导反哺总纲

> **状态**：主创已拍板（2026-12-26）  
> **定位**：`05a-seven-daos-and-minigame-convergence.md` 的正式工程落地总纲与**多 Codex 并行开发接口冻结契约**。所有涉及大道附身、七阶扩容、护山大阵、掌眼乘局与大白话文案改造的子任务均以本文档及 `08a` / `08b` / `08c` / `08d` 为唯一真源。

---

## 一、主创拍板的五项最高决策

1. **「爬塔前大道附身」与现有「极境印」合二为一**
   - 爬塔门前（`TowerThreshold`）与备战抽屉（`TowerPreparation`）新增常驻 **「大道附身」** 栏位，与五兵形并排，免费随时切换。
   - **1 重即可附身入塔**：任意大道修到 1 重（入门）就能附身参战并触发肉眼可见的一阶战内机制；3~5 重触发规则质变；4 重觉醒后，当前附身大道自动担任「主印（首席位）」享受平方陡升主印乘区；6~7 重解锁尊者法相级战内大招。
   - 其余已觉醒的大道继续留在「副印」槽位提供软上限被动加成（仍可在阶碑管理副印），彻底消除“主印 vs 附身”双头概念。

2. **阵道（`cave_world`）与商道（`market_tycoon`）正式升级为「7 重尊者阶梯」**
   - `DAO_LADDER.cave_world.maxTier = 7`，`DAO_LADDER.market_tycoon.maxTier = 7`，与剑道、星道、宗道拉齐为五条完整 7 重长线大道（丹道、脉道保持 4 重，预留后续同类扩容）。
   - `singularityEngine.ts` 已对所有 `maxTier === 7` 的大道原生应用 `TWO_DAO_SCALE`（4→7 阶依次为 `0.72 / 0.85 / 0.94 / 1.15`）并按首席归一，直接复用，不另造新公式。

3. **小游戏主导反哺大道进阶（同时守住宪法 01 防卡死底线）**
   - 阵道（护山大阵塔防）与商道（掌眼乘局灵牌）的 **2~7 重进阶主轴全面改为小游戏主导**：推新关、拿星数、破铁律/禁阵、过注码、破特试、破无尽直接点亮大道阶位。
   - **每赢一关都有即时线性反哺**：不必等凑够一整重才变强——阵道累计星数、商道累计印章/特试数直接转化为对应的**爬塔附身专精倍率**（受控封顶，不击穿 `balanceAudit.test.ts`）；首通章节/高难注码/特试直接产出**器魄、奇观图纸、稀缺奇珍**（**严禁新增通用货币**）。
   - **不破坏宪法 01 免全家桶底线**：凡间大境界破境仍走「三印择一（塔层剑印可绕过阵/商）」，不玩护山大阵或掌眼乘局的玩家依然可以靠推塔主线走到飞升，但想深耕阵道或商道成尊，则以小游戏征服为核心乐趣。

4. **阵道与商道大幅度扩充关卡与玩法纵深**
   - **阵道 · 护山大阵**（详见 [08b](08b-cave-dao-td-expansion-spec.md)）：5 关 → **25 关主线战役（5 大地脉章 × 5 关）× 3 种模式（守关 / 铁律 / 禁阵 = 75 节点）+ 5 张分域无尽图**；新增第 5 塔系「聚灵阵枢塔」、3 位可选阵主英雄、22 种怪 + 5 章末 Boss、60+ 星天赋树。
   - **商道 · 掌眼乘局**（详见 [08c](08c-market-dao-poker-expansion-spec.md)）：5 更 → **8 坊 × 3 市（散市 / 珍市 / 鬼王压轴）+ 跳市秘签 + 九幽无尽更**；新增 **8 套差异化灵牌匣 × 8 档险局注码（64 枚征服印章）+ 20 关奇局特试 + 72+ 秘器 + 24 暗规 + 12 组行会契券**。

5. **全七大道文本全面「去古文化」**（详见 [08d](08d-dao-plain-language-copy-spec.md)）
   - 沿用《蛊真人》式硬核、利落、直指爽点的现代修仙大白话：取消酸腐文言与猜谜式描述，所有阶位名称、晋阶条件、线索提示、附身效果必须**说人话、写清触发条件、标明具体数值和战内表现**。

---

## 二、冻结的跨模块 TypeScript 接口契约（Contract Freeze）

为使多路 Codex 并行开发零冲突、且合并时无缝对接，以下接口与字段命名**一经冻结不得擅自更名**。所有新增存档字段均为**可选字段**，确保 `SCHEMA_VERSION = 21` 老档 100% 向前/向后兼容。

### 1. 主存档 `GameState` 与 `DaoEvidence` 新增可选字段（由 Worker 1 落入 `src/types/game.ts` & `src/engine/saveEngine.ts`）

```ts
// 追加到 src/types/game.ts -> interface DaoEvidence
export interface DaoEvidence {
  // ...保留全部现有字段...

  /** 阵道 · 护山大阵同步快照（由 caveDao/worldBridge 回写，单调取高） */
  caveTdStars?: number;            // 25 关战役累计星数（0..75）
  caveTdChapters?: number;         // 已通主线章数（0..5，每章 5 关全破记 1）
  caveTdHeroicClears?: number;     // 铁律试炼通关数（0..25）
  caveTdIronClears?: number;       // 禁阵奇袭通关数（0..25）
  caveTdBestEndless?: number;      // 五张无尽图最高单局波次
  caveTdBossesCleared?: number;    // 5 位章末妖尊首杀计数（0..5）
  caveTdClaimedChapters?: number[]; // 已领取首通图纸/器魄大包的章节号（幂等去重）

  /** 商道 · 掌眼乘局同步快照（由 marketDao/worldBridge 回写，单调取高） */
  marketPokerWins?: number;          // 完整 8 坊通关总次数
  marketPokerMaxStake?: number;      // 最高通关注码档位（0..8）
  marketPokerDeckStamps?: number;    // 已刻「牌匣×注码」印章总数（0..64）
  marketPokerUniqueDecks?: number;   // 已用不同灵牌匣通关数量（0..8）
  marketPokerChallenges?: number;    // 20 关奇局特试已破关数（0..20）
  marketPokerBestEndless?: number;   // 九幽无尽最高抵达坊数（0 表示未入无尽，9+ 为无尽坊数）
  marketPokerClaimedMilestones?: string[]; // 已领首通奇珍/器魄里程碑 ID（幂等去重）
}
```

```ts
// 追加到 src/engine/towerInkState.ts -> interface TowerPlan & TowerInk
export interface TowerPlan {
  form: 'sword' | 'blade' | 'thunder' | 'gu' | 'star';
  stance: 'A' | 'B';
  auto: boolean;
  ecology?: boolean;
  /** 爬塔前选定的附身大道；null 或 undefined 表示自动回退到当前已装主印或未附身 */
  attachedDao?: import('../types/game').SingularityId | null;
}
```

> **存档校验契约（`saveEngine.ts`）**：
> - `TowerInk.attachedDao` 为可选字段：`undefined | null` 或满足 `DAO_IDS.includes(v)` 即合法；若读到该道在当前档尚未 1 重，运行时自动视为无效并回退，不判坏档。
> - `DAO_LADDER.cave_world.maxTier = 7`、`DAO_LADDER.market_tycoon.maxTier = 7` 后，`parseSave` 既有循环自动校验 `0..7`，无需修改版本号（保持 `SCHEMA_VERSION = 21`）。
> - `daoEvidence` 新增字段均为非负整数或去重数组，老档缺失时默认视作 `0` / `[]`。

### 2. 爬塔附身快照契约（`InkSetup.daoAttach`）

```ts
// 定义于 src/data/daoAttachment.ts 并被 src/engine/towerFusion.ts & src/engine/towerInk/types.ts 复用
export interface DaoAttachmentSnapshot {
  dao: import('../types/game').SingularityId;
  /** 1..7 有效阶位 */
  tier: number;
  /** 1 = 初附(1~2重), 2 = 质变(3~5重), 3 = 尊者法相(6~7重) */
  stage: 1 | 2 | 3;
  /** 越境释放系数 (0.35..1.0) */
  release: number;
  /** 是否已觉醒极境(>=4重)并担任主印 */
  awakened: boolean;
  /** 小游戏/深耕专精额外放大倍率（1.00 ~ 1.40 封顶，保证每关都有感知但不击穿平衡） */
  masteryScale: number;
  /** 各道战内专属参数（按当前 dao 填充，其余省略） */
  payload: {
    // 阵道：洞府阵法倍率 + 护山星数驱动
    formationPower?: number;
    // 商道：旧引擎金雨倍率 + 聚财上限
    goldRainScale?: number;
    goldDropBonus?: number;
    // 剑道：旧引擎斩杀线 + 闲置神兵齐射数
    swordExecute?: number;
    idlePhantomCount?: number;
    // 丹道：当前丹毒燃料 + 是否拥有异火
    toxinFuel?: number;
    hasSpiritFire?: boolean;
    // 脉道：回血折算真伤系数 + 反震削韧比例
    regenThorns?: number;
    // 星道：星宿落影强度 + 是否联动护道小队
    starImpactScale?: number;
    // 宗道：老祖/长老轮番助战参数（接通旧引擎 elders）
    elders?: readonly { name: string; force: number }[];
  };
}
```

### 3. 小游戏 → 主存档 统一回流桥接契约（隔离 Worker 2 / Worker 3 与 `worldStore`）

为保证 **Worker 2（阵道）** 和 **Worker 3（商道）** 可以在不修改 `src/types/game.ts` 和 `src/store/worldStore.ts` 的前提下**同时并行开发并通过独立 `typecheck` 与 `vitest`**，采用**桥接适配协议**：

- **Worker 1** 在 `src/store/worldStore.ts` 中暴露两个幂等提交动作：
  - `syncCaveDaoProgress(payload: CaveDaoSyncPayload): void`
  - `syncMarketDaoProgress(payload: MarketDaoSyncPayload): void`
- **Worker 2** 在独占文件 `src/engine/caveDao/worldBridge.ts` 中定义并导出完全同构的 `CaveDaoSyncPayload`、计算器 `buildCaveDaoSyncPayload(...)`、以及在 `campaignBook.ts` 内调用桥接分发器（通过运行时特征探测 `(world as { syncCaveDaoProgress?: (p: CaveDaoSyncPayload) => void }).syncCaveDaoProgress?.(payload)`，或将合并后的直连保留为 1 行无侵入调用），这样 Worker 2 在自己分支也能 100% 通过 `npm run typecheck && npm run test`！
- **Worker 3** 在独占文件 `src/engine/marketDao/worldBridge.ts` 中采用完全相同的模式导出 `MarketDaoSyncPayload` 与 `buildMarketDaoSyncPayload(...)`。

```ts
// 冻结签名：Worker 1（消费方）与 Worker 2（生产方）必须一字不差
export interface CaveDaoSyncPayload {
  stars: number;                 // 0..75
  chaptersCleared: number;       // 0..5
  heroicClears: number;          // 0..25
  ironClears: number;            // 0..25
  bestEndlessWave: number;       // >= 0
  bossesCleared: number;         // 0..5
  /** 本次新达成的里程碑（由 worldStore 幂等核销，重复传不重复发奖） */
  milestoneRewards?: readonly {
    id: string;                  // 例: 'cave_ch1', 'cave_ch2', 'cave_heroic_5', 'cave_endless_20'
    relicEssence?: number;       // 器魄（直通藏剑升星）
    spiritStones?: number;       // 灵石
    blueprintId?: string;        // 首通章节定向赠送洞府奇观图纸（若未持有）
  }[];
}

// 冻结签名：Worker 1（消费方）与 Worker 3（生产方）必须一字不差
export interface MarketDaoSyncPayload {
  totalWins: number;             // 完整 8 坊胜场
  maxStakeCleared: number;       // 0..8
  deckStamps: number;            // 0..64（牌匣×注码印章总数）
  uniqueDecksCleared: number;    // 0..8
  challengesCleared: number;     // 0..20
  bestEndlessAnte: number;       // 0 或 9+
  /** 本次新达成的里程碑（由 worldStore 幂等核销，重复传不重复发奖） */
  milestoneRewards?: readonly {
    id: string;                  // 例: 'poker_stake_2', 'poker_ch_5', 'poker_endless_10'
    relicEssence?: number;       // 器魄
    spiritStones?: number;       // 灵石
    curioId?: string;            // 奇珍 ID（未持有则入库+仙录，已持有转器魄）
  }[];
}
```

---

## 三、多 Codex 并行分工与文件所有权矩阵（零冲突切分）

| 任务包 | 目标分支建议 | 严格独占的可写文件范围 | 严禁修改的文件（防合并冲突） | 依赖关系 |
|---|---|---|---|---|
| **Worker 1 · 附身与七阶底座** (`08a`) | `codex/v8-38-dao-attach-core` | `src/types/game.ts`、`src/types/modifiers.ts`、`src/data/daoLadder.ts`、`src/data/singularities.ts`、`src/data/daoAttachment.ts`(新)、`src/engine/daoLadderEngine.ts`、`src/engine/singularityEngine.ts`、`src/engine/daoExamEngine.ts`、`src/engine/modifierEngine.ts`、`src/engine/saveEngine.ts`、`src/engine/towerInkState.ts`、`src/engine/towerFusion.ts`、`src/engine/towerInk/daoAspect.ts`(新)、`src/engine/towerInk/{types,index,exchange,skills}.ts`、`src/components/towerInk/daoAspectPaint.ts`(新) & 渲染挂载、`src/store/worldStore.ts`、`src/store/towerActions.ts`、`src/components/panels/tower/{TowerPreparation,TowerThreshold}.tsx`、`src/components/layout/{DaoLadderSheet,SingularityEntry}.tsx` | `src/data/caveDao/*`、`src/engine/caveDao/*`、`src/components/panels/cave/*`、`src/data/marketDao/*`、`src/engine/marketDao/*`、`src/components/panels/market/*`、`src/data/{lore,glossary,laws,swordDao,meridians,alchemyDepth}.ts` | **Wave 1 并行** |
| **Worker 2 · 阵道护山大阵扩容** (`08b`) | `codex/v8-38-cave-td-25` | `src/data/caveDao/*`、`src/engine/caveDao/*`（含新建 `worldBridge.ts`）、`src/components/panels/cave/*` | 一切非 `caveDao` / `panels/cave` 文件（不得改 `types/game.ts`、`worldStore.ts`、`daoLadder*`） | **Wave 1 并行** |
| **Worker 3 · 商道掌眼乘局扩容** (`08c`) | `codex/v8-38-market-poker-v3` | `src/data/marketDao/*`、`src/engine/marketDao/*`（含新建 `worldBridge.ts`）、`src/components/panels/market/{Appraisal*,Spirit*,MagicSeats*,inkReplay*,useDirectTouch*,appraisal*.css,spiritCards.css}` | `CommonMarket.tsx`、`NightMarket.tsx`、`Gathering.tsx`、`MarketPanel.tsx`（除非只改弹窗标题），以及一切非 `marketDao` 主存档/引擎文件 | **Wave 1 并行** |
| **Worker 4 · 全七道去古文化文案** (`08d`) | `codex/v8-38-dao-plain-copy` | `src/data/lore.ts`、`src/data/glossary.ts`、`src/data/laws.ts`、`src/data/swordDao.ts`、`src/data/alchemyDepth.ts`、`src/data/meridians.ts`、`src/engine/daoInheritanceEngine.ts`、`src/engine/practice.ts`、`src/components/modals/DaoClueRow.tsx`、`src/components/panels/star/StarReflectionHall.tsx`、`src/components/panels/LawsPanel.tsx`、`src/components/panels/PrestigePanel.tsx`（仅文案显示，不改逻辑） | `src/data/daoLadder.ts`、`src/data/singularities.ts`、`DaoLadderSheet.tsx`（这三个文件的白话改造由 Worker 1 同步完成），以及 `caveDao/*`、`marketDao/*` | **Wave 1 并行** |
| **Worker 5 · 联调收口与验收** | `codex/v8-38-integration` | 合并 1/2/3/4 后，将 `caveDao/worldBridge.ts` 与 `marketDao/worldBridge.ts` 的类型显式直连 `worldStore`，补全跨模块集成单测，跑全量验证 | 无（合拢分支） | **Wave 2（待 1~4 合并后执行）** |

---

## 四、全局硬红线与验收底线

1. **Node 环境**：所有命令统一前置 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。
2. **存档与旧书兼容**：`SCHEMA_VERSION` 保持 `21`；老档读取零报错；`wendao:cave-book:v1` 和 `wendao:market-book:v1` 既有旧书校验、断页回滚与防重领测试必须 100% 通过。
3. **平衡红线**：`src/engine/balanceAudit.test.ts` 与 `src/engine/singularityEngine.test.ts` 必须全绿；任何小游戏专精加成对爬塔附身的放大倍率上限锁死在 `≤ 1.40×`，且不得引入任何新通用货币。
4. **UI 规范**：严禁新增原生 `<select>` / `<details>` / 系统彩色 Emoji；触控按钮 `≥ 44×44px`；遵守 `prefers-reduced-motion`；所有文案遵守 [08d 去古文化规范](08d-dao-plain-language-copy-spec.md)。
5. **完成前必跑命令**：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck && npm run test && npm run build
   ```
