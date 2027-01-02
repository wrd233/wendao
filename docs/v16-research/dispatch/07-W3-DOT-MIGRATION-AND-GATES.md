# Wave 3 派工任务书 · GPT Dot #1 & Dot #2（12×6.2 Astra Max 重活军团）
## 任务代号：V16-W3-DOT · G3 自动化红线门禁 + 安全清理 + 剩余殿堂批量标准化迁移

> **远程仓库**：`https://github.com/wrd233/wendao.git`（`origin`）  
> **启动前提（极其重要）**：**必须等待总导演完成 G2（四大样板间真机签收）并合入 `origin/v16/foundation` 后再开跑！** 严禁在四大样板间未定版前提前大面积改代码。  
> **严格禁区**：Dot 兵团只做 **确定性工程、自动化门禁脚本、AST 静态扫描、逐项契约回归测试与照样板机械套壳迁移**。**绝对禁止** Dot 自行设计新视觉样式、新增 `--wd-*` 以外的颜色/字号/圆角、新增 `!important`、或自行改写任何剧情/修仙文案！

---

## 一、GPT Dot #1（6×6.2 Astra Max）任务：自动化红线门禁 + 26 组契约锁死 + X0/死 CSS 安全清理

> **Git 协作起点**：
> ```bash
> git fetch origin
> git checkout -B v16/migrate-dot1-gates origin/v16/foundation
> ```
> **交付分支**：`git push -u origin v16/migrate-dot1-gates`

请将 6 个子代理拆为以下 6 条纯工程流水线，最终全部落地为可执行测试/脚本并跑绿：

1. **子代理 1 · CSS 债务与 `!important` 棘轮门禁（按 `05` §1.4 & §8.1-1）**：
   - 新增脚本/测试 `scripts/v16-gates/css-audit.test.ts`（或挂入 `npm run test`）：使用 PostCSS 解析 Git 跟踪的全部 `src/**/*.css`。
   - 断言：① `src/styles/system/**` 与所有 `v16` 场景表含 **0 条 `!important`**、**0 条未登记视觉字面量**；② `05` §9 附录 M0–M6 旧表 `!important` 只能减不能增（新签名 1 条即失败）；③ 产出最新 `M0–M6` 销账进度表。
2. **子代理 2 · AST 零裸控件与 `52` 处 `data-testid` 完整度门禁（`R05` & `R15`）**：
   - 新增 `scripts/v16-gates/ui-ast-audit.test.ts`：用 TypeScript Compiler API 扫描所有已迁入 `data-ui="v16"` 的业务组件 TSX，断言业务层裸 `<select>` / `<input>` / `<textarea>` / `<form>` / `<fieldset>` / `<details>` / `<summary>` 为 **0**（白名单仅限 `src/components/system/` 内部封装与启动故障恢复页）。
   - 同时扫描 `01` §6.3 的 **12 文件 52 处 `data-testid` 发射站位**，断言全站 0 丢失、0 重复空壳。
3. **子代理 3 · 黑榜禁词静态与词典扫描门禁（`R06`）**：
   - 新增 `scripts/v16-gates/voice-blacklist.test.ts`：对照 `02-NARRATIVE-AND-VOICE-BIBLE.md` §2.2 黑榜词典，扫描全部已迁移组件与核心文案表（`src/data/`、`src/components/`）的面向玩家字符串字面量，输出精确行号报告；对已迁样板间与已清洗模块执行 **0 命中硬阻断**。
4. **子代理 4 · `K01–K26` 契约全覆盖校验矩阵（`R14`）**：
   - 逐条核对 `01` §6.2 的 `K01–K26` 反向样本，将尚未有 Vitest 回归覆盖的缺口（特别是 `K10` 试演跨后台零写、`K15` 双初缘不代抽、`K17` 40 项钱包独立不合并、`K21–K22` 托付预览与实投分离、`K23` 报价变化重读拒绝旧价）补齐成硬性自动化测试。
5. **子代理 5 · X0 废弃资产与 M0 死 CSS 安全核查清理（按 `04` §6.3 & `05` §1.4）**：
   - 逐件核查 `04` 中的 29 件 X0 候删资产与 `05` 中的 M0（3 份死 CSS）在全仓静态 import、`import.meta.glob`、字符串造址、manifest、`public/` 引用与测试夹具中的所有消费者。
   - **仅删除 100% 零消费者且不在 `guardiansPaint.ts` 等保留链上的文件**（保留 `props/spirit_spring.webp` 等明确须留资产）；有消费者的一律挂起并登记清单，绝不暴力删目录。
6. **子代理 6 · 多序 CSS 加载与双端零溢出 Playwright 验收包（`R01`、`R07`、`R09`）**：
   - 编写自动化 headless 浏览器巡检脚本（支持 `390×844` 与 `1280×800` 及 `320×568`），验证：① 顶部横带高度手机 ≤ 112px / 桌面 ≤ 96px；② 水平溢出 `0px`；③ Console 报错 `0`、404 资源 `0`；④ `gear → refining → annals → talents → gear`、`cave → alchemy → cave`、`world → boss → Esc`、`F0 → Esc` 路由闭环无异常；⑤ 舞台非世界元素面积占比报告。

---

## 二、GPT Dot #2（6×6.2 Astra Max）任务：剩余殿堂按 `P01–P12` 样板批量标准化迁移

> **Git 协作起点**：
> ```bash
> git fetch origin
> git checkout -B v16/migrate-dot2-halls origin/v16/foundation
> ```
> **交付分支**：`git push -u origin v16/migrate-dot2-halls`

**严格作业准则**：
- 只能从 `src/components/system/index.ts` 导入 `P01–P12`，只能使用 `src/styles/system/tokens.css` 的 `--wd-*` 变量；
- 样式文件必须带 `@layer scenes` 且严格限定 `:where([data-ui="v16"][data-scene="..."])`，**0 条 `!important`**；
- 文案必须严格遵守 `02` §2.2 黑榜替换表，需要改词只用表内标准译法，绝不自由发挥文学创作；
- 每次迁移必须完整保留对应模块的 `data-testid`、`Delegation.tsx` 6 站位、`TutorialDraft.tsx` 7 站位与所有 `K11–K24` 引擎契约。

将 6 个子代理严格按不重叠目录/殿堂拆分并行：

1. **子代理 1 · 仙山（`ImmortalMountainMap`）与山河（`WorldDomainHub` / `WorldMap` / `ArenaPanel` / `SchoolPanel`）**：
   - 迁入 `data-ui="v16"` 壳，统一 `P01`/`P02`/`P03`/`P06`，保留三态雾隐披露与山河 4 入口返回闭环（含 `world → boss → Esc`）。
2. **子代理 2 · 洞府（`CavePanel` / `cave/*`）与丹房（`AlchemyPanel` / `alchemyCraft`）**：
   - 迁入 `data-ui="v16"`，替换全部原生表单为 `P09`，对接 `Delegation`（`duty-alchemy` / `duty-cave` 5 态）与 `K13`/`K21`/`K22`，保证洞府 5×5 & 6×6 奇观锚点与多格校验零退化。
3. **子代理 3 · 万宝仙坊（`MarketPanel` / `market/*`）与历世图鉴/奇珍（`CodexPanel` / `artifacts/*`）**：
   - 迁入 `data-ui="v16"`，保留 `AntiqueArt` 5×4 图集非均匀 gutter 映射、黑市奇货锁定跨刷新、图鉴原名/别名搜索与复炼语义（`K14`）。
4. **子代理 4 · 化身崖（`ClonePanel`）与开宗立派（`SectPanel` / `sect/*`）**：
   - 迁入 `data-ui="v16"`，消灭 `sectPanel.css` 4 条 `!important` 与双入口宗门表单宽度分裂（统一用单一 `P06` + `P09`，按 `05` §1.4 反例表），保留 `SectMuster` 图集索引与 `K12` 离线分账。
5. **子代理 5 · 器阵延伸殿堂（铸剑 `ForgeHallPanel`、铭纹 `RefiningPanel`、历世器录 `AnnalsPanel`、问道星盘/法则 `LawsPanel`）**：
   - 接入样板间 4 已建好的单头 `ArmoryDomainHub`（头部 ≤112px），消除旧黑底与重复表头，保留天劫/洗练对比/法则有效装配数与 `refining:affixes` 正常打开。
6. **子代理 6 · 渡口兵解飞升（`PrestigePanel` / `prestige/*`）、镇世碑（`WorldBossStage`）与剑道/杂项壳（`SaveModal`、`SoundMixer`、`Delegation`、`TutorialDraft`）**：
   - 迁入 `data-ui="v16"`，完整保留 `TutorialDraft` 7 处 `data-testid`、`Delegation` `duty-boss` 5 态、`K01` 存档导入导出与备份恢复（`SaveModal` 保留全部导入/导出/离线模拟测试入口）、`K24` 75s/120s 王战规则。

---

## 三、交付验收门槛（双 Dot 共用）

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
```
- 两个分支均须实现 **0 typecheck errors / 全仓 Vitest 绿 / 0 build errors / 新增代码 0 `!important` / 新增业务代码 0 裸表单控件**；
- 推送后各自在 `docs/v16-research/internal/` 附简短验收日志（`W3-DOT1-GATES-REPORT.md` / `W3-DOT2-MIGRATION-REPORT.md`），由总导演 Antigravity 合流并执行 G4 双端真机终审。
