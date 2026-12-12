# 《问鼎长生录》宗道 RTS V5 · Codex 后端、数值、AI 与大地图工程交接规范

> **设计母本**：请先完整通读 [SECT_RTS_V5_GRAND_OVERHAUL_SPEC.md](SECT_RTS_V5_GRAND_OVERHAUL_SPEC.md)。  
> **角色分工**：本轮由 **Codex** 负责所有**数据定义、纯 TypeScript 引擎、数值平衡、AI 行为树、37 张 2× 大地图 + 5 关兵法残局数据、大地图相机数学与坐标接口、存档无损兼容、Store 接线与全套自动化测试**；**Antigravity** 将在你的产出基础上接手 UI 精雕、390×844 手机端适配、Canvas 视觉/天象渲染与全套水墨文案抛光。  
> **本地验证环境**：macOS 请务必使用 Homebrew Node 24（`export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`），提交前跑通 `npm run typecheck`、`npm run test`、`npm run build`。

---

## 一、 模块边界与文件清单

### 1. Codex 主导新建 / 重构的文件
| 文件路径 | 职责 |
| :--- | :--- |
| `src/data/sect.ts` | 将 `SPIRIT_VEINS` 由 10 条扩充至 **16 条（4 阶 × 4 脉）**，100% 保留原有 10 个 `id`，新增 6 条灵脉（`misty_ford`, `vermilion_steppe`, `emerald_abyss`, `sword_grave_rift`, `nether_crossroads`, `taixuan_apex`）并合理校准 `prerequisite / defense / spiritMin / faithRate / stonesRate`（严守 Route B 侧路产出软顶）。 |
| `src/data/sectRivals.ts`（新建） | 定义 **7 大九州敌宗**（`chixiao`, `houtu`, `qinglan`, `guichao`, `yaowang`, `youming`, `taixuan`）的完整档案：名号、主帅、旗色、招牌流派、开战/宗印/败走台词、3 关叩山配置（外门/内阵/祖殿，含 `mapId`, `daoTier`, `ai`, `doctrine`, `deputyRoot`, `rewards`），以及每条常规灵脉对应的默认守关敌宗与 `enemyDaoTier`。 |
| `src/data/sectRtsMaps.ts`（新建，或拆分 `sectRtsMapsRegular.ts` + `sectRtsMapsRival.ts`） | 存放 **16 张 2× 常规灵脉大图**（`16~30` 节点）+ **21 张敌宗专属主场大图**（7 宗 × 3 张，`18~30` 节点），统一 `200 × 126` 逻辑世界坐标系，含 `nodes / waypoints / edges / portals / terrain / mutators`。 |
| `src/data/sectRtsDrills.ts`（新建） | 存放 **5 关「兵法残局 · 演武五试」**（`drill_flank`, `drill_forge`, `drill_recapture`, `drill_lament`, `drill_rush_punish`），含定制残局图、初始兵力/战意/香火、胜负目标（含特定机制达标条件）、短倒计时与首通奖励。 |
| `src/data/sectRts.ts` | 汇总导出常量、**5 套流派定式（`RTS_DOCTRINES`）**、**宗印 `R` 配置（`RTS_SECT_SEALS`）**、**四阶圣筑（`RTS_HOLY_BUILDINGS`）**、**赐宝器效（`RTS_RELIC_EFFECTS`）**、**战备奇效（`RTS_SUPPLY_EFFECTS`）**、**宗道 1~7 阶权柄表（`RTS_DAO_AUTHORITIES`）** 与地图统一查找器 `rtsMap(id)`。 |
| `src/engine/sectRtsEngine.ts` | 核心 RTS 模拟引擎全面升级：2× 坐标系、宗道 1~7 阶权柄、轻度道境压制、五派流派机制、宗气与 `R` 宗印、英灵副帅、四阶圣筑（上限 2 座）、多跳自动援兵线、5 种动态地图天象（潮汐断桥/灵泉喷涌/妖巢反噬/传送网/地脉天象区）、**5 套高侵略性流派 AI**、残局特殊胜负规则、以及战局遥测 `RtsBattleTelemetry`。 |
| `src/engine/sectRtsCamera.ts`（新建） | 纯 TypeScript 相机数学模块：`RtsCameraState`、`fitCamera`、`worldToScreen`、`screenToWorld`、`clampCamera`、`zoomCameraAt`、`edgePanDelta`、`offscreenAlerts`（将视野外高优事件投影为屏幕边缘方位角与贴边坐标），供前端无缝调用。 |
| `src/engine/sectRtsBridge.ts` | 全面打通山门养成与宗道七阶：构建 `SectRtsLaunchConfig`（支持 `mode: 'conquest' | 'defense' | 'rival' | 'drill'`）、读取 `daoTier(state, 'sect_court')`、解析授业绝学 `ArchetypeTag` → 5 派兵法、解析赐宝/战备/5 阶英灵副帅、计算 `daoGap` 轻度压制、结算常规灵脉/护宗/敌宗叩山三关/兵法五试与越阶破宗额外赏赐。 |
| `src/types/game.ts` / `src/engine/saveEngine.ts` / `src/store/useGameStore.ts` | 平滑扩展 `SectRtsProgress`（新增 `clearedRivalStages: string[]`、`clearedRivalSects: string[]`、`clearedDrills: string[]`、`maxUpsetGap: number`），在 `parseSave` 中对旧 V21/V20 存档做**默认值无损补齐与严格校验**（保持存储键 `wendao_changsheng_save_v1` 与 `SCHEMA_VERSION = 21` 兼容不炸旧档）；Store 暴露对应提交/结算动作。 |
| `src/engine/sectRtsEngine.test.ts` & `src/engine/sectRtsBridge.test.ts` & `src/engine/sectRtsMaps.test.ts`（新建） | 完备单元测试：全 37 张地图 + 5 关残局拓扑连通性/间距/防重叠校验、宗道 1~7 阶权柄与轻度压制单测、5 派流派与克制单测、AI 惩罚“裸木升营”自动化模拟对局测试、旧档无损迁移与 Route B 平衡回归测试。 |

### 2. 前端文件（仅做最小可用接线，留给 Antigravity 精雕）
- `src/components/visuals/SpiritVeinMap.tsx`：补齐新增 6 条灵脉的坐标映射，确保渲染不崩溃、不越界；
- `src/components/panels/SectPanel.tsx`：接通「九州宗门录」「兵法五试」入口、副帅选择、敌宗道阶最小展示与 `SectRtsStage` 启动；
- `src/components/sect/SectRtsStage.tsx` & `src/components/sect/sectRtsCanvas.ts`：接入 `sectRtsCamera.ts`（保持 `200×126` 正确渲染与点击命中）、接入第 3 枚宗印 `R` 触发按钮与 `telemetry` 结算展示；**不要大改既有 CSS 视觉体系或重写精美动效，保持结构干净、留清晰语义 props/DOM 钩子即可，后续由 Antigravity 全权打磨 UI、390×844 手机布局、Canvas 水墨天象与文案**。
- **严禁改动**：`src/engine/sectTournamentEngine.ts`、`src/data/balance.ts`（除确需配合 16 脉总产不越顶外）、锁妖塔战斗引擎与剑道系统。

---

## 二、 核心类型与接口契约（冻结）

### 2.1 世界与地图数据契约

```ts
export const RTS_WORLD = { width: 200, height: 126 } as const;

export type RtsDoctrineId = 'blitz' | 'fortress' | 'flank' | 'arcane' | 'bloom';
// 严格一对一映射既有 ArchetypeTag（src/types/game.ts:47）：
// thunder   -> 'blitz'    （焚城快攻流）
// formation -> 'fortress' （铁壁炉阵流）
// sword     -> 'flank'    （万剑合围流）
// poison    -> 'arcane'   （玄冰神通流）
// universal -> 'bloom'    （生生不息流）

export type RtsRivalSectId =
  | 'chixiao'   // 赤霄剑宗（火 · blitz）
  | 'houtu'     // 厚土重山阁（土 · fortress）
  | 'qinglan'   // 青岚剑宗（金 · flank）
  | 'guichao'   // 归潮山庄（水 · arcane）
  | 'yaowang'   // 青木药王谷（木 · bloom）
  | 'youming'   // 幽冥鬼宗（诡道 · 传送/三方）
  | 'taixuan';  // 太玄祖庭（终局 · 尊者全能）

export type RtsHolyKind = 'imperial_camp' | 'slayer_tower' | 'void_forge';

export type RtsZoneKind = 'fire_vein' | 'frost_mist' | 'metal_vein' | 'fertile_soil' | 'thunder_ridge';

export interface RtsTerrainZone {
  id: string;
  kind: RtsZoneKind;
  x: number;
  y: number;
  rx: number; // 椭圆半宽（逻辑单位）
  ry: number; // 椭圆半高（逻辑单位）
}

export interface RtsMapMutators {
  tideBridges?: readonly {
    waypointId: string;
    openSec: number;   // 默认 22
    closedSec: number; // 默认 10
    phaseOffset?: number;
  }[];
  spiritSurges?: readonly {
    nodeIds: readonly string[];
    intervalSec: number; // 默认 36
    warnSec: number;     // 默认 6
    troops: number;      // 默认 18
    faith: number;       // 默认 25
  }[];
  demonNests?: readonly {
    id: string;
    x: number;
    y: number;
    targetNodeIds?: readonly string[];
    intervalSec: number; // 默认 42
    troops: number;      // 默认 12
  }[];
  zones?: readonly RtsTerrainZone[];
}
```

### 2.2 宗道权柄与道境压制契约

```ts
export interface RtsSideBuild {
  root: RtsRoot;
  daoTier: number;            // 0..7（敌宗一般 1..7）
  doctrine: RtsDoctrineId;
  doctrineFull: boolean;      // true = 3 阶且已授业（100% 兵法效）；false = 本系弱化版 50%
  trait: RtsTrait | null;
  deputy: {                   // 5 阶解锁：英灵副帅
    name: string;
    root: RtsRoot;
    trait: RtsTrait | null;
    resonant: boolean;        // deputy.root === root 时为 true
  } | null;
  relicEffect: { archetype: ArchetypeTag; rarity: 'rare' | 'epic' | 'mythic' } | null;
  supplyEffect: SectSupply | null;
  sectId?: RtsRivalSectId;    // 敌方宗门身份（我方为 undefined）
  commanderName?: string;     // 如「谢焚天」/ 玩家弟子名
  sectName?: string;          // 如「赤霄剑宗」/ 玩家山门名
}
```

**宗道阶位权威判定函数（单一来源，敌我共用）**：
```ts
export function daoAuthorities(tier: number) {
  return {
    allowReforge: tier >= 2,        // 2 阶：营垒重铸（营/塔/炉）
    allowIntel: tier >= 2,          // 2 阶：战前敌情详录
    allowRally: tier >= 3,          // 3 阶：自动多跳援兵线
    allowDoctrine: tier >= 3,       // 3 阶：授业兵法全效 + 赐宝器效
    allowSectSeal: tier >= 4,       // 4 阶：第 3 主动印「宗印 R」+ 战备奇效
    allowDeputy: tier >= 5,         // 5 阶：祖庭英灵副帅
    allowHolyBuild: tier >= 6,      // 6 阶：四阶圣筑（上限 2 座）
    allowSovereign: tier >= 7,      // 7 阶：尊者天域（传送瞬发 + 开局祖庭 10s 护盾 + 万宗号令）
  };
}
```

> **向后兼容注意**：一阶新手图 `jade_spring` 即使玩家 `daoTier = 1`，在自由演武沙盘（`formal === undefined`）中仍开放全部可调项（含可手动选 `playerDaoTier` / `enemyDaoTier` 方便测试）。正式对局严格走 `daoAuthorities(side.daoTier)`。

### 2.3 轻度境界压制公式（严禁越界）

```ts
const daoGap = Math.max(0, enemyBuild.daoTier - playerBuild.daoTier);
const pressureSteps = Math.min(3, daoGap);
// 仅在 pressureSteps > 0 时施加于 enemy / rival：
const enemyStartFaithBonus = 12 * pressureSteps;   // 最多 +36
const enemyStartMoraleBonus = 35 * pressureSteps;  // 最多 +105（约 1 档战意）
const enemyPowerPressure = 1 + 0.04 * pressureSteps; // 最多 1.12×
```

### 2.4 战局遥测契约（供战后一语复盘）

```ts
export interface RtsBattleTelemetry {
  clearSec: number;
  daoGap: number;                    // enemyDaoTier - playerDaoTier
  flankCount: number;                // 我方触发合围破防次数
  recaptureCount: number;            // 我方触发一息护脉次数
  defenseMoraleCount: number;        // 我方触发固守蓄意次数
  maxForges: number;                 // 我方同场最高炼剑炉数
  enemyMaxForges: number;            // 敌方同场最高炼剑炉数
  skillsCast: number;                // 我方 Q/E 施放次数
  sectSealCast: number;              // 我方 R 宗印施放次数
  holyBuiltCount: number;            // 我方建成的四阶圣筑数
  lamentFaithGained: number;         // 我方低战意（<=1档）悲愿获得的香火总量
  earlyCampUpgradesPunished: number; // 开局 60s 内我方升阶后 12s 内失守该点的次数
  enemyDoctrine: RtsDoctrineId;
  playerDoctrine: RtsDoctrineId;
}
```

### 2.5 相机数学接口契约（`src/engine/sectRtsCamera.ts`）

```ts
export interface RtsCameraState {
  cx: number;    // 视口中心的世界 X（0..200）
  cy: number;    // 视口中心的世界 Y（0..126）
  zoom: number;  // 1.0 = 全图完整适配；最大 1.85
}

export interface RtsOffscreenAlert {
  id: string;
  kind: 'danger' | 'surge' | 'tide' | 'portal';
  worldX: number;
  worldY: number;
  edgeX: number; // 贴在视口安全框内的屏幕 X
  edgeY: number; // 贴在视口安全框内的屏幕 Y
  angle: number; // 指向屏幕外目标的弧度
}
```
要求全部纯函数、零 DOM 依赖，并写单测验证 `screenToWorld(worldToScreen(p)) ≈ p` 以及 `clampCamera` 永不露出大片空白外边界。

---

## 三、 AI 重构硬性要求（彻底根治“木系裸升营”）

旧版 AI（`runAi`）过于保守，导致玩家木灵根开局憋升阶稳赢。Codex 重构 AI 时必须落实以下 5 条机制：

1. **快攻惩罚探测器（Punish Greedy Upgrade）**：
   - `blitz`（火）与 `flank`（金）AI 在前 `75s` 会主动扫描玩家近期刚刚升阶或重铸（`node.lastUpgradeAt >= now - 8` 或 `node.reforge !== null`）且驻军暂时低于 `14` 的据点，优先级大幅 `+22`，立刻集结出兵扑杀！
2. **全流派主动基建与圣筑**：
   - 不再只有 `turtle / attrition` 会升阶重铸：
     - `fortress` AI（2 阶+）主动在前线关键节点转剑塔、6 阶起升级「诛仙剑阁」；
     - `flank / blitz` AI（2 阶+）在安全后排优先抢/转炼剑炉（目标 2~3 座）以质量碾压木系人海；
     - `arcane` AI 优先死守神坛并主动利用低战意悲愿等双技连招；
     - `bloom` AI（3 阶+）会为满编后排营真正挂上自动援兵线推进前线。
3. **动态天象感知**：
   - 灵泉喷涌前 `6s` 预警期，AI 会提前调兵抢占目标点；
   - 潮汐断桥封断前 `5s`，AI 会避开即将关闭的桥或提前强渡；
   - 妖巢反噬触发时，AI 不会傻傻把主力撤空，而是精准分兵守薄弱点。
4. **敌宗高阶权柄真实使用**：
   - `enemyDaoTier >= 4` 时，AI 同样积攒「宗气」并在合适时机施放对应流派的 `R` 宗印（同时抛出一条 `inscription` 事件供前端播报敌宗喝令）；
   - `enemyDaoTier >= 6` 时，AI 会在安全满级点升炼最多 2 座四阶圣筑；
   - `enemyDaoTier >= 7` 时，太玄祖庭 AI 正常享有传送瞬发与「万宗号令」。
5. **16 条常规脉 + 21 张主场图 AI 强度阶梯**：
   - 按 `enemyDaoTier = 1..7` 平滑递进决策间隔（`1.30s → 1.15s → 1.00s → 0.90s → 0.82s → 0.75s → 0.68s`），保持高阶反应敏锐但始终可被人类玩家通过地形、合围与流派克制击败。

---

## 四、 37 张 2× 大地图 + 5 关兵法残局硬性质量红线

所有地图数据必须通过专门的自动化测试套件 `src/engine/sectRtsMaps.test.ts`：

1. **数量硬验收**：
   - `REGULAR_RTS_MAPS` = **16 张**（覆盖全部 16 条 `SPIRIT_VEINS`，且无任何两张图共用相同节点拓扑）；
   - `RIVAL_RTS_MAPS` = **21 张**（7 宗 × 3 关：`*_1`, `*_2`, `*_3`）；
   - `DRILL_RTS_MAPS` = **5 关**（兵法五试）。
2. **2× 规模与几何防重叠红线**：
   - 所有节点坐标落在 `x ∈ [10, 190]`、`y ∈ [10, 116]`；
   - 任意两节点欧氏距离 `>= 18`（逻辑单位，确保在 `200×126` 画幅下节点与名称绝不互相遮挡重叠）；
   - 节点数量严格达标：1 阶常规脉 `16~18`、2 阶常规脉 `19~22`、3 阶常规脉 `22~26`、4 阶与祖殿 `24~30`；敌宗主场图外门 `>= 18`、内阵 `>= 22`、祖殿 `>= 25`。
3. **图论连通与路线完整性**：
   - 从每个 `owner` 的 HQ 出发，经由 `edges`（不含未占领单向传送阵）必须能连通全图所有节点（禁止孤岛死节点）；
   - 所有 `edges`、`portals`、`terrain.bridges`、`mutators.tideBridges`、`mutators.spiritSurges` 引用的节点/路点 ID 必须 100% 存在且无悬空引用。
4. **AI 自动化对局回归测试（必须写进 Vitest）**：
   - **破木系垄断测试**：模拟“玩家木系纯囤兵升营不抢炉不合围”对战 2 阶+ 赤霄快攻（如 `vermilion_steppe` / `chixiao_1`），验证其胜率显著受挫（不能无脑碾压）；
   - **流派主场优势测试**：验证至少 5 大敌宗在各自祖殿/内阵主场图上能真实触发其招牌流派机制（快攻破升阶、炉阵建塔固守、合围双路同步、神通冰封蚀脉、药王援兵爆兵）；
   - **5 关残局可解性测试**：用脚本化最优操作跑通全部 5 关兵法残局，证明每一关 100% 可在限时内获胜且未用目标机制时很难通过；
   - **Route B 与存档回归**：`balanceAudit.test.ts`、`v21DaoPhase1.test.ts`、`v21SectPhase2.test.ts`、`saveEngine.test.ts` 全部绿色通过。

---

## 五、 存档与数值红线检查清单

1. **16 条灵脉经济守恒**：新增 6 条灵脉后，单条灵脉 `faithRate` 与 `stonesRate` 须平缓插值于既有曲线内，确保全占 16 脉的香火/灵石总流速不超过既有 Route B 闭关与香火上限（`FAITH_CAP = 36000`）预期。
2. **旧档 100% 无损兼容**：
   - 原有 10 个 `veinId` 名称与 ID 全部保留；
   - `parseSave` 加载既有 V21（及 V20 迁移）存档时，若缺少 `sectRts.clearedRivalStages / clearedRivalSects / clearedDrills / maxUpsetGap`，自动补空数组 / `0`，严禁判为无效存档返回 `null`！
3. **不破环既有 UI 验收**：运行 `npm run typecheck && npm run test && npm run build` 零报错。
