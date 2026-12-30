# Wave 1 派发任务书 · Dot 2（系统减法、UI 规格与集成审计部 · 6 路并发 6.2 max）

> **执行模型**：Dot 6 路并发 6.2 max（**高额度、强并行，须严格逐文件核对源码、按模板输出施工级规格，绝不编造组件名或私改制作人拍板铁律**）  
> **工作分支**：`v15/dot-ux-audit`（起点 `v15/base`）  
> **独立 Worktree**：`/Users/wangrundong/work/wendao-v15/dot-ux-audit`  
> **绝对权限红线**：**`src/` 全量只读！** 仅允许写入 `docs/design/v15-ux-arch/**`。严禁修改 `src/`、根目录文件、`package.json` 或 `docs/design/14g*`。

---

## 0. 开工必读（制作人拍板红线）

1. `AGENTS.md`
2. `docs/V15_DECISION_CHARTER.md`（**特别注意铁律 1、5、7、8**：严禁提议保留 V20/V21 迁移、严禁引入抽卡方案 B、严禁引入暂缓项 `D5-B` 与 `D7-B`！）
3. `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md`（重点 §6 40 资源四分类、7 玩法去留、6 次邀约表、点击预算上限）
4. `docs/ARCHITECTURE_OWNERSHIP.md`
5. 只读 14G6 原始证据（按需 `git show origin/dot/14g6-pacing-simplification-retention:<path>`）：
   - `docs/design/14g6/V15_PACING_AND_SIMPLIFICATION_CONTRACT.md`
   - `docs/design/14g6/w2-a/decisions.json` & `w2-b/beats.json` & `w2-e/README.md`

**反幻觉铁律**：凡提到任何 React 组件、Store 字段、CSS 类名、测试文件路径，**必须先在当前 `v15/base` 工作树中用 grep/读文件核实存在并注明 `file:line`**，严禁凭记忆写旧版 V7/V11 组件名！

---

## 1. 六路并发分工矩阵（严格按 Track U1–U6 并行输出，文件互不重叠）

请把 6 路并发精确分配给以下 6 个独立工作包，每份规格必须达到“**Wave 3 Antigravity 照单即可直接改代码，零猜测**”的施工精度：

### Track U1 · 首页 3 钱包 + 1 缺口钉 & 40 资源按需收纳 UI 施工规格
- **输出文件**：
  - `docs/design/v15-ux-arch/U1_WALLET_AND_RESOURCES_UI_SPEC.md`
  - `docs/design/v15-ux-arch/u1-resource-placement.json`
- **硬性要求**：
  1. 扫描当前顶栏、仙山首页、五域壳层真实 TSX/CSS（如 `src/App.tsx`、`src/components/hub/`、`src/components/shell/`、`src/components/panels/tower/` 等），逐个列出**现状展示了哪些多余货币**以及**要挪走/折叠的精确 `file:line`**。
  2. 给出首页常驻 **3 钱包（灵石含破境留款独列 / 灵气为境界刻度 / 器魄仅在持有可养真器时占位）+ 1 动态缺口钉** 的桌面端（1280×800）与移动端（390×844）精确布局结构、文案模板、交互展开（点开看完整来源/明细，1:1 原物权零销毁）与空态规则。
  3. 逐项映射全部 **40 项资源** 到其唯一按需呈现场景组件（3 常驻 / 31 场景按需 / 4 熟务托管 / 2 局内），确保无孤儿资源、无强行币种互兑入口。

### Track U2 · 5 座常开游乐场 + 2 处熟务托管交互与状态机规格
- **输出文件**：
  - `docs/design/v15-ux-arch/U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md`
- **硬性要求**：
  1. 扫描 7 套副玩法现有入口组件与红点/待办提示源（重点检查 `attentionEngine.ts`、`smartNextAction.ts`、`fiveDomainsContract.ts`、`HubMountain.tsx` 等）。
  2. **5 座常开游乐场**（塔防 / 牌局 / 宗门大战 / 剑匣 / 星战）：明确列出须移除的“每日必做催促/红点”代码位点、常开入口收纳路径、局内暂离恢复提示，以及“不玩不扣底薪”的说明文案。
  3. **2 处熟务托管**（丹炉 / 洞府）+ **旧世界首领原价批量一键扫荡**（严禁提议 `D5-B` 抬价！）：画出显式授权状态机（`未证 → 已亲证可托 → 玩家显式确认开启 → 断料/满仓/换世自动暂停`），明确列出保护线（珍株留养、新方/黄金窗手压、无旧绩绝不代扫）与对应 UI 控件位置。

### Track U3 · 6 次主动邀约 + 离线“今日一件事”卡片 + 战败诊断 + 试演 UI + Lv78 对比度修法
- **输出文件**：
  - `docs/design/v15-ux-arch/U3_INVITES_HOMECOMING_DEFEAT_SPEC.md`
  - `docs/design/v15-ux-arch/u3-invitations-43-map.json`
- **硬性要求**：
  1. 将现有 `DISCLOSURE_REGISTRY` 的全部 **43 项节点** 逐一映射到 `主动邀约(6) / 门内按需(23) / 自选游历(10) / 静默记下(4)`，标注精准 `nodeId`、触发前提、拒绝条件与全局节流规则（间隔 ≥15 活跃分钟、滚动 60 分钟 ≤3 次、一次只开一个、不回锁 43 项原权限）。
  2. **离线回归第一屏「今日可亲手兑现的一件事」**：对照现有 `src/components/modals/OfflineBriefingModal.tsx` 与 `src/components/layout/RetreatActions.tsx`，给出精确卡片结构、只读真验数据源（调用引擎真实门槛，**绝不代扣款、绝不显示“漏了 X 件”**）、无立即可兑现目标时的诚实等待文案，以及一键直达（`data-guide` + 焦点管理）路由表。
  3. **战败一句话诊断模板 + 免费同敌试演 UI 入口**：对照 `bottleneckDiagnosis.ts`、`CombatPanel.tsx`、`TowerOverlay.tsx`，按 `Q1–Q8` + 资源不足/道压不足分类给出 12 条具体可操作的一句话诊断文案模板（禁止泛泛写“战力不足”），以及“免费试演一场（零消耗/零结算）”按钮的视觉隔离徽标与退场回执。
  4. **精确修复 `src/components/relic/InvestmentReading.tsx`（及 `investment.css`）Lv78 选中态对比度**：读取当前真实 CSS 色值，计算 WCAG AA（≥4.5:1）达标的水墨宣纸配色替换值，给出精确行号级补丁方案。

### Track U4 · V22 硬切全仓可安全删减清单（死代码 / 冗余弹窗 / 旧测试 / 循环分块审计）
- **输出文件**：
  - `docs/design/v15-ux-arch/U4_V22_CLEANUP_AUDIT_LIST.md`
  - `docs/design/v15-ux-arch/u4-cleanup-manifest.json`
- **硬性要求**：
  1. 全仓扫描并分类列出可安全删除/清理项，每项必须附 **`file:line`、静态引用计数、所属归属线（Codex 1 经济/存档 / Codex 2 战斗 / Wave 3 UI）与风险等级（S0 零风险 / S1 需改对应单测 / S2 需保留保护）**：
     - V19/V20→V21 迁移代码、`legacyV20Privileges`、`legacyMigrationFloorCap`、旧百层塔分支残留；
     - 未挂载的组件、死 Store Action（含旧 `claimIdleChest`）、重复弹窗/过时教学覆盖层；
     - 同步须删改的旧单测文件及具体 `describe`/`it` 名称；
     - `world-data ↔ world-rules` 循环分块的完整 import 链路排查清单（方便 Codex 1 精准解耦）。
  2. **明确列出保护白名单（严禁误删）**：`src/cloud/recovery.ts`、仍在被 `towerAutoEngine.ts` 调用的结算工具、历史可查物权字段。

### Track U5 · 活文档终稿核校补遗（校对 `AGENTS.md` 与 `V15_NUMERICAL_COMBAT_CONTRACT.md`）
- **输出文件**：
  - `docs/design/v15-ux-arch/U5_LIVING_DOCS_DIFF_PROPOSAL.md`
- **硬性要求**：
  1. 逐节对照当前 `v15/base` 源码核验 `AGENTS.md` 与 `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md` 中的每一处路径、函数签名、常量数值、npm 脚本和模块说明；
  2. 输出一份结构化增补/修订提案（标出 Wave 0 初稿中的任何细微误差，并预留 Wave 2 合拢后的实测数据填空位），同时列出仓库根目录及 `docs/` 下须加注“历史只读归档”横幅的旧文档清单（如旧 `README.md`、`docs/GDD.md`、`docs/V6_*`、`docs/V7_*`、`docs/design/14g*`）。

### Track U6 · 四组 AB 回归对照剧本 + 30 分钟真人盲测脚本与点击预算核验表
- **输出文件**：
  - `docs/design/v15-ux-arch/U6_AB_REGRESSION_AND_BLIND_TEST.md`
- **硬性要求**：
  1. **四组对照验收剧本**：按 `V13 基线 (14891402)` / `V15-Economy-Only` / `V15-Combat-Only` / `V15-Integrated (Wave 2+3)` 四臂，给出同种子、同档的固定检查点脚本（首日 0–15 min、首夜 8h 回访、4-15 60→70 级投资决策、99→100 器魄过渡、D30 长期推进、双端 Playwright 390×844 & 1280×800 截屏清单、键盘与 `prefers-reduced-motion` 检查清单）。
  2. **每日点击预算核验表**：锚定 5 / 15 / 45 分钟必做上限（**3/4/6 入口、10/18/34 次输入**），逐动作写清预期点击数与超标即退回的红线。
  3. **30 分钟真人盲测问卷与观察员记录表**（不讲规则盲玩）：设计 4 组测试档（新档 / 未开系统旧档 / 首次轮回档 / 战败卡关档），聚焦验证 4 个核心真问题：① “刚才变强在哪里？”② “这次为什么输，下一步试什么？”③ “是否觉得被逼做七套日常？”④ “离开 15 分钟后下次上线最想先做什么？”，含明确可证伪的淘汰指标。

---

## 2. 交付与提交守则

1. 交叉检查 U1–U6 之间所有文件引用、节点 ID（43 项）、资源名（40 项）与 6 次邀约完全一致，无自相矛盾。
2. 确认 `git status` 中 `src/` 零改动；提交并推送至 `origin/v15/dot-ux-audit`。
3. 在 `docs/design/v15-ux-arch/README.md` 写一份 ≤80 行的总索引，按“Wave 1 Codex 1 可立即参考 / Wave 3 Antigravity 直接施工清单”分栏列出各文档路径。
4. **无缝自动续跑（防空转）**：完成 Wave 1 并 `git push origin v15/dot-ux-audit` 后，若总控尚未切入 Wave 2（例如 Codex 仍在编码或处于 5 小时额度冷却），**无需等待，立刻读取 `docs/v15-dispatch/05_dot_wave1_5_overflow.md` 第二节，原地启动 Round 1.5（6 路并发）并推送**；Round 1.5 完成后同理衔接 Round 1.6。
