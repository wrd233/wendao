# Wave 2 派发任务书 · Codex 2（战斗进阶实装：15 人 0 蛊、化学联动、48 关八题与交互红圈）

> **执行模型**：Codex 6.3 Astra（**5 小时硬窗 & 跨机协作**：严格按 Milestone 1→4 推进，**每完一个 Milestone 立刻跑单测、`git commit` 并 `git push origin v15/w2-codex-combat`**；临近限额先推送并写 20 行 `docs/design/v15-w2-combat-checkpoint.md`）  
> **工作分支**：`v15/w2-codex-combat`（起点：已通过全量回归的 `v15/integration`）  
> **Node 环境**：每条命令前执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（须为 `v24.x`）。

---

## 0. 开工必读（Dot 1 已把图纸与你的 M4 接口 100% 对齐好！）

全部设计定稿与机读表均已在当前分支 `docs/design/v15-combat/` 内，**直接读这些文件，不要从零重想**：
1. `docs/design/v15-combat/R15_CODEX2_SYNC_AUDIT.md`（已对照你的 `TicketLedger`/`Observation`/`practiceArena` 做好键名映射）
2. `docs/design/v15-combat/wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md` 与 `WAVE2_TEST_CASES.md`（可直接落盘的 TS 强类型蓝图 + 测试断言清单）
3. 机读 JSON 源：`c1-guardians-105-nodes.json`、`c2-weapon-kit-synergies.json`、`c3-interactive-windows.json`、`c4-48-exams-and-fixes.json`、`r15-defeat-diagnosis-rules.json`、`r15-worldboss-15kings.json`、`R16_BALANCE_SENSITIVITY.md`
4. `docs/V15_DECISION_CHARTER.md`（重点铁律 2、3）与 `docs/ARCHITECTURE_OWNERSHIP.md`

---

## 1. Wave 2 文件写入白名单（与 Wave 2 Codex 1 严格隔离）

- **Codex 2 独占可写**：
  - 新增 `src/data/v15Combat/**`（强类型 15 人 0 蛊/105 节点表、5×6 联动表、48 关八题表、红圈时窗表、战败诊断规则表）
  - `src/engine/towerInk/**`（战斗核心、护道人动作、主兵形化学联动、48 关考题导演、0.6–1.2s 可交互红圈、Q4 真背刺、票据业务仲裁器、`Observation[] → 战败诊断` 纯函数、试演场挂入完整家族规则）
  - `src/engine/combat/**`（仅与战斗规则/预警几何同步所需）、`src/engine/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/data/towerBestiary.ts`、`src/data/grandTowerContract.ts`（战斗列）、`src/data/playerLoopContract.ts`（L176+ 世界首领战斗机制列）
  - `scripts/research/v15-combat/**` 及对应战斗单元测试 `*.test.ts`
- **绝对禁止修改（Wave 2 Codex 1 独占）**：
  - `src/store/worldStore.ts`、`src/engine/saveEngine.ts`、`src/types/game.ts`（除纯战斗观测扩展类型放 `src/engine/towerInk/types.ts`）、`src/engine/progressionEconomy/**`、`src/cloud/recovery.ts`、全部 `src/components/**` UI 组件（UI 与音画渲染归 Wave 3 Antigravity）。

---

## 2. 5 小时分阶段施工清单（逐 Milestone Commit + Push）

### Milestone 1（P0 · ≤60 min）：强类型战斗数据合同落盘 + 票据业务仲裁器
1. 参考 `docs/design/v15-combat/wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md`，在 `src/data/v15Combat/` 落盘强类型数据模块（覆盖 C1 15 人 0 蛊 + 105 节点、C2 5×6 联动、C3 8 组 72–144 tick 交互红圈、C4 48 关八题 + 3 客座演武、R15 战败诊断规则），确保 `src/data/v15Combat/` **纯静态数据、零反向导入 `src/engine/`**（绝对不得重新引入 `world-data ↔ world-rules` 循环分块！）。
2. 在 `src/engine/towerInk/` 实现统一的票据业务仲裁层（连接 Wave 1 `TicketLedger`）：校验实体存活/相位/合法费用/节点与每波限额 → 按优先级仲裁唯一动作 → 原子调用 `consumeTicket` → 产出 `Observation` 后件；确认同根跨族只消费一次、派生回能恒为 0。
3. 编写完整性单元测试验证数据表与现存 `starGuardians.ts` / `towerBestiary.ts` ID 100% 匹配且无环依赖。

> Commit + Push：`npm run typecheck && npm run test -- src/data/v15Combat src/engine/towerInk/ticketLedger.test.ts` 全绿。

---

### Milestone 2（P0 · ≤90 min）：15 护道人 0 蛊裸卡机制 + 5 主兵形 × K1–K6 化学联动
1. 按 C1 实装全部 **15 位护道人 0 蛊裸卡（G0）核心战术原语** 及 `G10/20/30`、`A3/9`、`E30/60` 容错/范围/分叉增量：
   - 严格保证 **0 蛊裸卡即可打出核心动作**（如武庸聚怪、龙公挡弹、薄青裂隙、紫山断条、气海返核、楚度留阵、陈衣拉灯等），高阶不锁死唯一解题钥匙，尊者不做主线门票。
2. 按 C2 实装 **5 主兵形（御剑/斩岳/引雷/千蛊/周天）× K1–K6 化学联动**（重点实装核心正协同格如 K1 聚风+千蛊毒爆传染/引雷感电链、K3 破壳+斩岳裂甲斩、K6 返核+御剑穿线，同时保留负协同/反例格约束）：
   - 全部消费真实 `rootEventID` 与同族硬锁，严禁派生造根、严禁递归回能、严禁叠加永久乘区。
3. 按 `WAVE2_TEST_CASES.md` 补齐单元测试，验证 15 人 G0 可观测触发、联动触发与拒触、防永动红队断言。

> Commit + Push：护道人与化学联动定向测试全绿。

---

### Milestone 3（P0 · ≤100 min）：48 关八题导演 + 0.6–1.2s 可交互红圈 + Q4 真背刺 + Q5 双禁实证
1. 按 C4 实装 **48 关八题导演**（12 域 × 槽 15/30/45/50，含 F195/395/595 三位客座演武，严禁新增第 16 种首杀或新塔层），并在战斗状态中暴露当前考题 `questionId`、开场 1 秒阵纹状态及红圈实时几何状态（供 Wave 3 `InkRenderer` / `inkSynth` 直接消费，不依赖 UI 反向裁决）。
2. 按 C3 实装 **0.6–1.2 秒（72–144 tick）可交互破法/拆柱/断法红圈**：
   - 闭开窗 `[openTick, closeTick)` 精确校验；
   - **托管（Auto）** 走稳妥及格路线（严禁刻意削弱托管逼手操）；
   - **手操（Manual）** 踩中窗口触发明确抢秒/越阶收益（暴露纯输入接口供点击/快捷键调用）。
3. **修复 Q4 影刺假背刺**：补齐真实位移与扣血判定，实跑 4 组必过对照（原地不动真扣血 / 及时侧移躲过 / 合法代承减损 / 判定刚好错过）。
4. **验证 Q5 双禁盲区与反通吃队矩阵**：
   - 在真实 120Hz 引擎跑通 6 作业 × 8 题矩阵（验证“换阵真能翻盘，且无任何单一通吃队”）；
   - 实证两组双禁（**禁薄青+千蛊**、**禁楚度+御剑**）在 **0 尊者、0 蛊裸卡** 低配下具备真实过线解。

> Commit + Push：48 关、红圈、Q4 四对照、Q5 双禁与 120Hz 矩阵测试全绿。

---

### Milestone 4（收口 · ≤50 min）：战败诊断引擎 + 试演全规则接入 + 全量门禁与交接
1. 按 `r15-defeat-diagnosis-rules.json` 实现纯函数 `diagnoseCombatDefeat(observations, floor, quote?)`（导出明确诊断 key、可读参数与推荐试演阵容，供 Wave 3 前端零猜测直连）。
2. 将新实装的完整家族规则、15 人机制与 48 关考题挂入 `runPracticeEncounter`（试演场），复验绝对零结算/零扣药/零写档隔离。
3. 跑齐仓库全量验证：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build   # 必须保持 0 循环分块警告！
   git diff --stat v15/integration..HEAD
   ```
4. 推送 `origin/v15/w2-codex-combat`，撰写 ≤120 行的 `docs/design/v15-w2-combat-handoff.md`，重点写清：① 120Hz 矩阵“换阵翻盘 & 无通吃队”实测表；② Q4 四对照与 Q5 双禁实测数据；③ 供 Wave 3 Antigravity 直接渲染的战斗红圈/阵纹 HUD 状态字段、输入触发函数及 `diagnoseCombatDefeat` 精确导入路径。
