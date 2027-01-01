# AGENTS.md · 《问鼎长生录》V15 开发与协作总指南

> **真相源声明（V15 终版）**：本文档对齐已合拢验收的 **V15 重构架构**（凡间 1–600 关大塔 + 601 起深渊、120Hz 水墨战斗、五域界面壳、清爽 V22 存档）。旧版 V6/V7/V19 描述与 `docs/design/14g*` 调研产物均为**历史只读归档**，禁止作为施工依据。

## 1. 四份唯一真相源（必读）

动代码前必须先核对以下四份活文档：

1. **本文件 (`AGENTS.md`)**：工程环境、验证命令、模块边界与新增成长线登记规范。
2. **[V15 决策宪章](docs/V15_DECISION_CHARTER.md)**：制作人锁定的 9 项顶层铁律与明确暂缓项（严禁擅自回退或复辟）。
3. **[V15 数值与战斗契约](docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md)**：纯血 14G3 方案 I 乘区公式、`quoteCombatInvestment` 报价签名、单源有限票据与 `Observation` 旁路 Schema、48 关八题表、40 资源四分类与 6 次邀约表。
4. **[V15 架构所有权与文件锁](docs/ARCHITECTURE_OWNERSHIP.md)**：分支/Worktree 拓扑、模块归属与四张共享表按符号切分规则。

---

## 2. 本地环境与提交前必跑验证

本机 macOS **强制统一使用 Homebrew Node 24**（系统默认 Node 可能缺少原生依赖），依赖锁定以 `npm ci` 为准。

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node -v                  # 必须为 v24.x
npm ci
npm run typecheck        # tsc -b --noEmit
npm run test             # vitest run（单文件可加 -- <path>）
npm run build            # tsc -b && vite build（检查循环分块与打包警告）
npm run dev              # 本地开发预览（端口 5173）
npm run preview          # 生产构建预览（UI 验收必用）
```

**提交铁律**：
- 每次提交前必须跑通 `npm run typecheck`、相关 Vitest（合拢前须全量 `npm run test`）与 `npm run build`。
- UI 与交互改动必须在生产构建预览下，按 **390×844（移动端）** 与 **1280×800（桌面端）** 双端实拍验收，并检查键盘导航、`Esc` 焦点归还、`prefers-reduced-motion` 及控制台零报错。
- 严禁修改、强推旧 `14g*` 分支或 `agy/v11-r2-integration`；所有 V15 工作均在基于 `v15/base` 的独立 worktree 中进行。

---

## 3. 核心架构与模块职责

### 3.1 壳层、五域与一屏视觉规范

- **启动与壳层**：`src/mount.tsx`（先载入基础样式再挂载 `App`）、`src/App.tsx`（`100dvh` 暗黑水墨宣纸壳、五域主导航：`mountain / world / tower / cultivation / armory`）。
- **首页信息减法（V15）**：
  - 常驻钱包仅留 **3 项（灵石、灵气、当前器魄）+ 1 个动态缺口钉**；其余 31 项随场景按需呈现，严禁强行币种互兑。
  - 7 套副玩法分为 **5 座常开游乐场**（塔防、牌局、宗门大战、剑匣、星战——脱离每日打卡、随时续玩、不玩不扣底薪）+ **2 处熟务托管**（丹炉、洞府——仅在显式授权后托管已证熟方与旧阵）。
  - 43 项原权限照开，公用主动教学邀约严控为 **6 次**（间隔 ≥15 活跃分钟、滚动 60 分钟 ≤3 次）。
  - 离线回归第一屏固定为“**今日可亲手兑现的一件事**”（只读真验，严禁代玩家自动扣款）。
- **视觉与可访问性**：`src/styles/ink-theme.css`、`src/styles/game-shell.css`、`src/components/shell/fiveDomains.css` 维护水墨宣纸、鎏金、青玉、朱砂、幽紫配色；局部滚动容器必须标记 `data-local-scroll`；弹窗遵循 `InkSheet` / 结算模态规范，支持遮罩、`Esc` 与焦点归还。

### 3.2 纯引擎层（`src/engine/` 数值核心保持无 UI 依赖；`src/engine/combat/InkRenderer.ts` 为唯一 Canvas 渲染特例）

- **战斗内核与预算**：
  - `src/engine/combatBudget/pricing.ts` & `quote.ts`：纯血 14G3 方案 I 乘区宪法（`compileClaims` / `domainBudget`）与唯一只读报价入口 `quoteCombatInvestment(before, after, plan, floor)`。
  - `src/engine/domainBudget.ts`、`towerFusion.ts`、`realmSuppression.ts`、`natalCraft/growth/battle.ts`：域预算装配、出战快照与两境道压（已彻底移除旧迁移保底）。
  - `src/data/v15Combat/**` & `src/engine/towerInk/**`：120Hz 独立水墨战斗仿真引擎、15 护道人 0 蛊裸卡原语（`primitives.ts`）、5 主兵形 × K1–K6 化学联动（`chemistry.ts`）、48 关八题导演与 0.6–1.2s 可交互红圈（`examDirector.ts` / `assault.ts`）、单源有限票据底座（`ticketLedger.ts` / `combatArbiter.ts`）、`Observation` 战报旁路（`observation.ts`）、战败诊断（`diagnoseCombatDefeat.ts`）与免费无奖同敌试演场（`practiceArena.ts`）。
- **经济、结算与成长总账**：
  - `src/engine/progressionEconomy/**`：投资试算（`investment.ts` 已正式切换 `quoteCombatInvestment`）、蓄势边际定价、首领首档托底、七道共享学额引擎（`daoStudy.ts`）、6 次邀约时钟（`invitationClock.ts`）、离线回归“今日一件事”验真（`buildHomecomingSingleAction`）与结算一致性测试（`settlement.test.ts`）。
  - `src/engine/bazaarEngine.ts`、`cloneEngine.ts`、`sectEngine.ts`、`alchemyEngine.ts`、`offlineEngine.ts`、`progressionEngine.ts`、`worldBossMetaEngine.ts`、`frontierRushEngine.ts`：真实产消与在线/离线守恒结算。
  - `src/engine/starGuardians/**`：护道人抽取（含新手自选双人初缘方案 A `firstBond`，不含长期定轨 B）、升阶、蛊窍铭与满阶误购拦截。
  - `src/engine/prestigeEngine.ts`、`ascensionEngine.ts`、`daoLadderEngine.ts`、`daoMasteryEngine.ts`：兵解轮回（`resetMortalLife`）、四印与九霄飞升、七大道方案乙（40,000 顶、共享主动学额、后台递减、账号一次性首证）。
- **状态、存档与云恢复**：
  - `src/store/worldStore.ts`（`useGameStore.ts` 为其同源别名）：唯一 Zustand 状态与 UI 动作入口，含 `previewPractice`、`observeInvitation / presentInvitation / answerInvitation`、`previewDelegation / confirmDelegation / revokeWarmOrder / tendCave`、`setFirstBond`。
  - `src/engine/saveEngine.ts`：唯一标准 **`SCHEMA_VERSION = 22`**，保存键 `wendao_changsheng_save_v1`（`src/saveKey.ts`）。已硬切清理 V19/V20→V21 迁移代码、`legacyV20Privileges` 与 `legacyMigrationFloorCap`；非 V22 存档读取返回 `null`。
  - `src/cloud/recovery.ts`：**完整保留云存档恢复原子性**（全重构零改动）。
- **宿主试演零写隔离**：`src/App.tsx` 检测 `[data-practice-active="true"]` 并在试演期间暂停挂机读秒与 15 秒自动保存，保障免费试演整页字节级零写档。

### 3.3 数据与契约层（3 份 `src/data/` + 1 份 `src/engine/` 共享合同）

四张核心共享契约表受 [ARCHITECTURE_OWNERSHIP.md](docs/ARCHITECTURE_OWNERSHIP.md) 按导出符号切分保护：
- `src/data/grandTowerContract.ts`（凡间 600 关结构、601+ 深渊采样带、域预算、心魔、长生匣、连胜动量）
- `src/data/fiveDomainsContract.ts`（五域导航、仙山建筑、43 项披露节点、境界/道压表）
- `src/data/playerLoopContract.ts`（新手首礼、统一境界上限、七大道 40,000 阈值与破限、五尊世界首领）
- `src/engine/natalCraft/growth/training.ts`（主兵有效上限、强化曲线、锻造与养成价格）

---

## 5. V15 实测验收基线（`v15/integration`）

- **类型检查**：`npm run typecheck` 0 错误。
- **生产构建**：`npm run build` 通过，**0 条 Rollup `Circular chunk` 循环分块警告**（2,723 模块）。
- **全量单测**：`npm run test` **380/380 文件、4,520 passed、0 failed、0 timeouts**（56.05s，Node v24.19.0）。
- **双端生产预览实拍**：390×844（移动端 + `prefers-reduced-motion` 静态态）与 1280×800（桌面端）均 **0 px 横向溢出、0 控制台错误**；Lv78 选中态实测 **8.83:1** 对比度；免费同敌试演验证整页零写档与 `Esc` 退出焦点归还。

---

## 4. 新增成长线 / 资源 / 机制的强制登记清单

凡新增或修改任何成长点、价格、产出、技能节点或奖励，必须同步补齐以下 12 项并通过对应测试，禁止只写运行时特判或复制第二份价格/公式表：

1. **唯一数据源**：先写入 `src/data/` 对应合同表，禁止在 UI 或研究脚本另造运行时常量。
2. **明确量纲与归属**：标明单位、作用域（当世/历世/账号唯一/局内）及四分类归属（3 常驻 / 31 按需 / 4 托管 / 2 游乐场）。
3. **单一结算与三本账隔离**：物权（已付余额）、出战快照（本世承载）、战斗凭据（局内动作）严格分离；绝不把同一投入既计永久乘区又发局内票。
4. **准入与拒付**：校验资格、余额、上限、满阶/唯一物拦截；余额差 1 单位或前提不满足必须原子拒绝且不改存档。
5. **破境储备与真实预告**：消费预览必须给出真实扣费、破境等待差与同敌报价（未知返回 `null`/`available:false`，禁止伪造 0）。
6. **乘区单一槽位**：明确进入方案 I 的哪一轴（`H / p / w / U / c / e / penaltyLog`），严禁将生存轴 `e` 乘回输出。
7. **防永动与防重领**：局内动作挂接唯一 `rootEventID` 与族券；一次性首奖/首证绑定账号级已领标识，轮回/重载/晚到旧快照均不可重发。
8. **时间切片守恒**：持续产出（宗门/离线/炉灶/田亩）在 0.1s、23s、整段与跨刷新切片下必须对账守恒，余量明确落账。
9. **跨世与飞升语义**：逐字段声明在 `resetMortalLife`、飞升与读档时“保留 / 重置 / 封存”的行为。
10. **可观测性**：可进入 `Observation` 或投资回执，能被战败一句话诊断与回归脚本消费。
11. **失败与回退路径**：明确展示“未拥有 / 当世封印 / 试演可用”状态；试演场退场零结算、零扣药、零产出。
12. **必配自动化测试**：覆盖精确余额通过、差 1 拒绝、重复/跨世防重领、切片守恒、V22 存档往返与回归脚本。

---

## 5. 打包与性能红线

- **Chunk 边界**：`vite.config.ts` 区分 `world-data` 与 `world-rules`，禁止引入两者间的循环依赖警告；`src/data/` 不得反向导入有状态的 `src/engine/` 模块。
- **战斗报价性能**：`quoteCombatInvestment` 仅在玩家选中详情或真实状态变更时调用，严禁放入渲染循环或 120Hz 战斗帧循环。
- **单测时限**：新建 Vitest 用例须保证确定性种子与合理步数，避免 5 秒默认超时。
