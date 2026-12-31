# Wave 2 派发任务书 · Codex 1（合拢态全周期经济联调 + Wave 3 Store 胶水与 V22 真夹具）

> **执行模型**：Codex 6.3 Astra（**5 小时硬窗 & 跨机协作**：严格按 Milestone 1→4 推进，**每完一个 Milestone 立刻跑单测、`git commit` 并 `git push origin v15/w2-codex-economy`**；临近限额先推送并写 20 行 `docs/design/v15-w2-economy-checkpoint.md`）  
> **工作分支**：`v15/w2-codex-economy`（起点：已合拢经济+战斗+双 Dot 规格并通过全量验证的 `v15/integration`）  
> **Node 环境**：每条命令前执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（须为 `v24.x`）。

---

## 0. 开工必读（当前 `v15/integration` 已接入正式 `quoteCombatInvestment` 与方案 I）

1. `docs/design/v15-economy-handoff.md` 与 `docs/design/v15-combat-handoff.md`
2. `docs/design/v15-ux-arch/U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md`、`U3_INVITES_HOMECOMING_DEFEAT_SPEC.md`、`U4_V22_CLEANUP_AUDIT_LIST.md`、`v22-fixtures/*.json`
3. `docs/V15_DECISION_CHARTER.md`（严禁上抽卡 B、严禁上暂缓项 `D5-B` 与 `D7-B`、严禁破坏 `src/cloud/recovery.ts`）

---

## 1. Wave 2 文件写入白名单（与 Wave 2 Codex 2 零重叠）

- **Codex 1 独占可写**：
  - `src/store/worldStore.ts`（唯一写入者）、`src/engine/saveEngine.ts`、`src/types/game.ts`（仅 Store/托管/邀约状态字段）
  - `src/engine/progressionEconomy/**`、`src/engine/tutorialDirector.ts`、`src/engine/smartNextAction.ts`、`src/engine/attentionEngine.ts`、`src/engine/bottleneckDiagnosis.ts`、`src/engine/offlineEngine.ts`、`src/engine/worldBossMetaEngine.ts`、`src/engine/alchemyEngine.ts`、`src/engine/caveGrid.ts`
  - `src/data/progressionEconomy/**`、`src/data/grandTower.ts`（如需微调平滑参数）
  - `scripts/research/v15-economy/**`、`scripts/research/v13IdlePacingSim.ts`、清理 U4 确认的 S0/S1 死代码及对应 `*.test.ts`
- **绝对禁止修改（Wave 2 Codex 2 独占）**：
  - `src/data/v15Combat/**`、`src/engine/towerInk/**`、`src/engine/combat/**`、`src/engine/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/data/towerBestiary.ts`
  - 保护红线：`src/cloud/recovery.ts` 禁止改动；大型 UI 改版留给 Wave 3 Antigravity（本轮只做引擎与 Store 状态就绪，不动面板视觉布局）。

---

## 2. 5 小时分阶段施工清单（逐 Milestone Commit + Push）

### Milestone 1（P0 · ≤90 min）：合拢树全周期经济 × 真实方案 I 战斗联调回归
在 `v15/integration`（经济 V22 + 战斗方案 I + 正式 `quoteCombatInvestment`）上扩大样本跑全周期回归，输出至 `scripts/research/v15-economy/w2-integrated/`：
1. **扩大种子**：低频（5min）/ 常规（15min）/ 主动（45min）三档画像 × 至少 **5 粒独立种子**，覆及 **首轮 0–120 min / 首夜 8h 回访 / D1 / D7 / D30**。
2. **重点核验 4 个产品关键指标**：
   - 解释并核查 Wave 1 交接提出的「常规 13 首轮 120 分钟 F58 vs 历史 F164 差异」与「F65 攒 6 魄等待 90 分钟」在真实方案 I 战斗下的体感是否过慢或健康（如首日 F65 确实卡顿超预期，给出最小经济曲线调优并对照验证，严禁触发 F200+ 通胀）；
   - 核验 **99→100 器魄平滑曲线**（无跌落、F200+ 不通胀）、**抽卡方案 A**（D7 双核齐备率与 D30 抽数）与 **七大道方案乙**（T3 最迟 ≤24d、单道专精 T7 67–151d）在真实战斗反馈闭环下的节奏；
   - 核验正式接通后的 `readInvestment` / `quoteCombatInvestment` 在 4-15（60→70→78 级）等关键投资点的实际输出精度与热调用耗时；
   - 若联调发现真实经济或平衡缺口，直接在白名单内修补并附修前/修后对照表。

> Commit + Push：联调报告与 CSV 落盘，所有经济与投资单测全绿。

---

### Milestone 2（P0 · ≤90 min）：为 Wave 3 UI 瘦身打通全部 Store / 引擎状态胶水
让 Wave 3 Antigravity 只需专注 UI 渲染与实拍，不需再大改 Store 与 Save 引擎：
1. **免费试演 Store 入口**：按 Codex 2 交接单，在 `worldStore.ts` 挂载 `previewPractice(floor, overrides, options)`（严格只读，零存档/库存/丹药/XP 副作用，补隔离单测）。
2. **6 次公用主动邀约状态机**（按 `docs/design/v15-ux-arch/u3-invitations-43-map.json`）：
   - 在 `tutorialDirector.ts` / `worldStore.ts` / V22 存档状态落地 43 节点权限不变 + 6 次主动邀约节流（一次只开一个、相邻间隔 ≥15 活跃分钟、滚动 60 分钟 ≤3 次、跳过不重追、慢档不补课）。
3. **2 处熟务托管 + 旧世界首领原价批扫显式授权态**（按 `U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md`）：
   - 丹炉熟方托管（仅已证熟方文火补料，断料/满仓/换世自动暂停，新方/黄金窗仍手操）；
   - 洞府旧阵复原显式确认态（保护珍株留养）；
   - 旧世界首领原价 90% 批量一键扫荡显式授权（**严禁上 `D5-B` 抬价、严禁上 `D7-B` 无镜跳关**）；
   - 5 座常开游乐场（塔防/牌局/宗战/剑匣/星战）剥离每日必做催促红点（`attentionEngine.ts` / `smartNextAction.ts`）。
4. **离线回归“今日可亲手兑现的一件事”只读验真引擎**：
   - 提供纯函数 `buildHomecomingSingleAction(state, offlineReport)`，只读真实引擎门槛，输出 1 条立即能兑现的动作（或诚实说明等待原因），绝不自动扣款、绝不输出“漏了 X 件”。

> Commit + Push：新增 Store 胶水、6 次邀约节流、托管暂停与回归只读验真单元测试全绿。

---

### Milestone 3（P1 · ≤60 min）：按 Dot 2 U4 清单收尾清理死代码 + 生成 6 份真实 V22 QA 存档夹具
1. 核对 `docs/design/v15-ux-arch/U4_V22_CLEANUP_AUDIT_LIST.md`（仅处理归属经济/Store 侧且经静态确认 0 引用的 S0/S1 死代码，保留所有在用结算与 `src/cloud/recovery.ts`）。
2. 按 `docs/design/v15-ux-arch/v22-fixtures/*.json` 的 6 个验收场景（`f0-fresh`、`f64-wake`、`f99-to-100`、`f165-investment`、`first-rebirth`、`f600-ascension`），编写生成器脚本 `scripts/research/v15-economy/generate-v22-fixtures.ts`，通过真实 `serializeSave` 产出 6 份合法可导入的 V22 物理存档文件（落盘至 `scripts/research/v15-economy/generated-v22-fixtures/` 并附 `manifest.json`），经 `parseSave` 往返断言全部通过，供 Wave 3 `wave3-playwright-qa.mjs --mode strict` 直接消费！

> Commit + Push：死代码清理与 V22 夹具往返测试全绿。

---

### Milestone 4（收口 · ≤30 min）：全量门禁与交接
1. 依次执行：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build   # 必须保持 0 循环分块警告！
   git diff --stat v15/integration..HEAD
   ```
2. 推送 `origin/v15/w2-codex-economy`，写 ≤120 行的 `docs/design/v15-w2-economy-handoff.md`，列清：① 5 粒种子 D1/8h/D30 联调结论；② Wave 3 可直接调用的新增 Store Action 与只读 Selector 清单；③ 6 份真实 V22 测试档 manifest 路径。
