# Wave 1 派发任务书 · Codex 2（战斗内核、方案 I 乘区与票据底座主程）

> **执行模型**：Codex 6.3 Astra（**注意 5 小时额度硬窗 & 跨机协作**：严格按 Milestone 顺序推进，**每完成一个 Milestone 立刻跑单测、`git commit` 并 `git push origin v15/codex-combat`**！若临近 5 小时限额，立即把已完成的 Milestone 推送远端并留 20 行 `docs/design/v15-combat-checkpoint.md` 写明下一 Milestone 接续点，方便冷却后无缝续跑，也让 Dot 1 在 Round 1.5 可拉取远端提前对齐你的真实类型签名！）
> **工作分支**：`v15/codex-combat`（起点 `v15/base`，已推送至 `origin`）
> **独立 Worktree**：本机 `/Users/wangrundong/work/wendao-v15/codex-combat`（若在另一台电脑执行，先 `git fetch origin` 并从 `origin/v15/codex-combat` 检出独立 worktree）
> **Node 环境**：每条命令务必确保 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（`node -v` 须为 `v24.x`）。

---

## 0. 开工前 3 分钟必读（只读这 4 份，不要通读全仓 `14g*`）

1. `AGENTS.md`
2. `docs/V15_DECISION_CHARTER.md`（重点铁律 1、2、3）
3. `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md`（重点 §1、§2、§3）
4. `docs/ARCHITECTURE_OWNERSHIP.md`（核对你的文件白名单与 `legacyMigrationFloorCap` 跨线清理协议）

按需查阅（定位具体历史证据时再看）：
- `docs/design/14g2/HANDOFF.md`（已在 `v15/base` 内）
- 14G3 方案 I 校验脚本：`git show origin/dot/14g3-macro-numerical-blueprint:scripts/research/14g3/models/multipliers.ts`
- 14G5 票据红队守卫：`git show origin/dot/14g5-combat-kits-archetypes-design:scripts/research/14g5/w3-a-guardrails.ts`

---

## 1. 文件写入边界（红线，严禁越界）

- **独占可写**：`src/engine/combatBudget/**`、`src/data/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/domainBudget.test.ts`、`src/engine/towerFusion.ts`、`src/engine/towerFusion.test.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/towerInk/**`、`scripts/research/14g2/**`、`scripts/research/v15-combat/**`、`src/data/grandTowerContract.ts`（战斗曲线与域预算列）、`src/data/fiveDomainsContract.ts`（敌境与道压列）、`src/data/playerLoopContract.ts`（仅 L176+ 世界首领战斗机制列，Wave 1 如无必要暂不动）、`src/engine/natalCraft/growth/training.ts`（仅战斗倍率函数，如有变动须说明）及战斗慢测试优化。
- **绝对禁止修改（Codex 1 独占）**：`src/store/worldStore.ts`、`src/engine/saveEngine.ts`、`src/types/game.ts`、`src/engine/progressionEconomy/**`、`src/engine/prestigeEngine.ts`、`scripts/research/v13IdlePacingSim.ts`、全部 UI 组件、`docs/design/14g*`。

---

## 2. 5 小时分阶段施工清单（按优先级逐项 Commit）

### Milestone 1（P0 · 目标 ≤75 min）：乘区内核一步到位硬切「纯血 14G3 方案 I」
1. **保留 14G2 工程外壳**：保留 `quoteCombatInvestment(before, after, plan, floor)` 签名、`wornOriginals23` 修复、无循环延迟初始化（`prepareCombatReference()`）。
2. **重写 `src/engine/combatBudget/pricing.ts` 与 `src/engine/domainBudget.ts` 为纯血 14G3 方案 I**：
   - 主轴 $H$：境界 + 域内满额主兵（`fullCreditLevel`）+ 必修经脉。
   - 余量按不可变来源 ID 拆分为五轴 + 负项：
     - 主修 $p$（20% 权重，$t = \operatorname{clamp}(p / 0.6,\, 0,\, 1)$）；
     - 主兵超额 $w$（独享 32% 权重）；
     - 常驻四族加算池 $U = \sum u_i$（48% 权重：装备 / 修行 / 世界 / 护道合并加算，同额拆多族不提价）；
     - 条件乘区 $c$（最多 12% 对数上界）；
     - 独立生存轴 $e$（**严禁乘回输出 DPS**）；
     - 负向 `penaltyLog <= 0`（严禁截去单项负数再求正和）。
   - 执行公式（$h(x,k)=x/(x+k)$，默认 $k=1$；域上限 $L$ 在 `[2,5]`、`[6,9]` 窗口用三次 smoothstep 连续过渡，锚点 `2.5 / 4.5 / 5.8`）：
     - `A = L ** 0.88 - 1`，`Z = L ** 0.12 - 1`
     - `spread = Math.exp(penaltyLog) * (1 + A * (0.20 * t + 0.32 * h(w, 0.8 * k) + 0.48 * h(U, 2.6 * k))) * (1 + Z * h(c, 1.1 * k))`
     - `targetDps = H * spread`
     - `survival = 1 + (Math.sqrt(L) - 1) * h(e, 1.5 * k)`
   - **同步执行 V22 清理协同**：彻底删除 `domainBudget.ts`、`combatBudget/quote.ts` 和 `domainBudget.test.ts` 中对 `legacyMigrationFloorCap` 与 `migration` 的所有读取、分支与 `MIGRATION` reason（配合 Codex 1 的 V22 硬切，不留老档保护锚）。
3. **补全单元测试**（`pricing.test.ts`、`quote.test.ts`、`domainBudget.test.ts`）：
   - 验证方案 I 数值解析精度、有界性（`spread <= L`，`survival <= sqrt(L)`）、同输入单调性、域交接 `[2,5]/[6,9]` 连续性、四族合并防拆分通胀、生存 `e` 不影响 `targetDps`、旧关释放绝不泄漏到新前沿首推；
   - 验证 `quoteCombatInvestment` 纯函数无副作用（不改 `before`/`after`、不调用 `Math.random`/`Date.now`）、合法/非法路径原因码清晰。

> 验收并 Commit 1：`npm run test -- src/engine/combatBudget src/engine/domainBudget.test.ts src/engine/towerFusion.test.ts` 全绿。

---

### Milestone 2（P0 · 目标 ≤75 min）：单源有限票据底座 + `Observation` 战报旁路 + 免费试演场引擎入口
在 `src/engine/towerInk/` 内新增清晰、低耦合的基础设施模块（供 Wave 2 实装 15 护道人 0 蛊机制、化学联动与 48 关八题直接调用）：
1. **单源有限票据账本**（建议 `src/engine/towerInk/ticketLedger.ts`）：
   - 每场尝试独立实例，支持 `issueRootEvent(origin, sourceUID, tick, ...)` 与 `consumeTicket(req)`；
   - 强制校验：拒绝 `NaN`/负距离/负目标/过期闭开窗 `[open, close)`/空根/跨相位/尸体目标；
   - 强制约束：仅 `origin === 'native'` 可创 `rootEventID`；`origin === 'derived'`（派生/反击/复制/影子）**绝对禁止**创建新根或互喂能量；同一 `rootEventID` 同一原语族仅可消费一次；全队同原语族硬锁不受 CDR 影响；受控者恢复窗独立于施法者冷却；换波/换人/位置回溯不返还单场有限次票据。
2. **`Observation` 只读战报旁路**（建议 `src/engine/towerInk/observation.ts`）：
   - 严格实现 `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md` §3.2 的 `Observation` TypeScript 接口与轻量级 `ObservationSink`（默认关闭零分配，开启时记录 `rootEventID / parentID / origin / family / accepted / rejection / before / after / terminal`）。
   - 将轻量级钩子接入 `towerInk` 战斗步进循环，验证关闭态与开启态对同一 `seed` 逐 tick 结果 100% 一致（无观测者效应）。
3. **免费无奖同敌试演场引擎入口**（建议 `src/engine/towerInk/practiceArena.ts`）：
   - 提供纯函数入口 `runPracticeEncounter(state, overrides, floor, options)`（支持临时替换出战护道人/兵形/姿态进行同敌 120Hz 演练）；
   - 强制 `encounterMode: 'practice'`，返回战斗终局摘要 + `Observation[]`；
   - 绝对隔离保障：不修改传入 `state`，不扣战备丹/讨伐令/货币，不产出掉落/首通/XP/战绩；补单元测试断言 `deepEqual(beforeState, afterState)` 及零副作用。

> 验收并 Commit 2：新增票据防永动红队单测（覆盖 240+ 坏信封/递归派生拒绝）、`Observation` 零扰动单测、试演场绝对隔离单测全部绿灯。

---

### Milestone 3（P1 · 目标 ≤90 min）：收口 14G2 遗留项与慢测试提速
在新的纯血方案 I 基座上完成 14G2 交接遗留：
1. **定位“第 2 域精通未蓄势胜关 14→29”根因**：追出确切触发机制/状态变化与首分歧帧（区分方案 I 下的表现），记录清晰结论，如属引擎 Bug 当场修复。
2. **完跑 `pressure`、`bounds` 与新版 `quote` 耗时基准**：运行 `scripts/research/14g2/` 下对应脚本（输出存入 `scripts/research/v15-combat/`，不覆盖旧 `docs/design/14g2/measurements/` 历史证据），记录方案 I 下的冷/热 `quoteCombatInvestment` P50/P95 耗时与 608 点边界结果。
3. **复核 33 条“升级变慢”时序异常**：在方案 I 下重跑筛选，归类为“真实引擎/AI 缺陷（直接修）”与“合理过量伤害/波次错拍（登记备查）”。
4. **定位并优化 16 个 Vitest 5 秒超时慢用例**：运行全量 `npm run test`，找出超时或 >3s 的慢用例，排查根因（如重复初始化缓存、无界循环、过度迭代次数或缺少 `prepareCombatReference` 复用），在不削弱业务断言的前提下将其压至稳定快速通过。

> 验收并 Commit 3：基准脚本完跑落盘，全量 Vitest 耗时显著下降且战斗线相关零超时。

---

### Milestone 4（收口 · 目标 ≤30 min）：全量验收与极简交接
1. 依次执行：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build
   git diff --stat v15/base..HEAD
   ```
2. 核对改动文件 100% 落在白名单内；推送 `v15/codex-combat` 至 `origin`。
3. 写一份 ≤120 行的 `docs/design/v15-combat-handoff.md`，仅列出：① 最终完整 SHA 与各 Commit 说明；② 方案 I 关键验证结果、冷/热 `quote` 耗时、第 2 域 14→29 根因、16 慢用例优化前后对照；③ 供 Wave 2 接线用的精确签名：`quoteCombatInvestment` 确认清单、`runPracticeEncounter` 与 `worldStore.ts` 的 10 行接入建议、票据底座与 `Observation` 的导入路径（供你自己在 Wave 2 按 Dot 1 图纸实装 15 人与 48 关时直接复用）。
