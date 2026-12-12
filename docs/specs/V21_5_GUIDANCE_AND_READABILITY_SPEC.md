# 《问鼎长生录》V21.5 · 精准引路、关键词高亮与白话速查规范

> **状态**：正式冻结定稿（2026-12-07）  
> **目标**：彻底消除玩家在移动端与桌面端「任务/线索靠猜、重要词看不清、点前往只扔进大厅不知点哪、点 `?` 只见古风散文」四大体验断层。  
> **工程红线**：**零数值改动、零存档结构改动（保持 `SCHEMA_VERSION = 21`）**，严格复用 Wave 1–3 水墨 UI 宪法。

---

## 1. 四大结构性根因（源码定位）

1. **跳转链路截断**：`App.tsx` 虽已有 `followGuide(route: QuestRoute)`，但 `SceneUiContext`（`src/components/layout/SceneUi.tsx`）仅暴露了 `navigateTo(system)`，未暴露 `followGuide` 与 `dismissGuide`。导致大道阶碑（`SingularityEntry.tsx`）、长生仙途录（`QuestScrollSheet.tsx`）、道途线索（`DaoClueRow.tsx`）和破境快捷待办（`GoalCompass.tsx`）全部只能盲跳场景大厅。
2. **聚光灯易熄灭、缺持续引导**：`useSpotlight.ts` 的聚焦框 7.6 秒自动消失，且不支持两步提示；一旦目标位于未展开抽屉或手机卷动出视口，玩家瞬间丢失下一步指引。
3. **文本全素色平铺、谜语无译注**：主线签、破境条件、大道实证、支线与 `DAO_CLUES` 线索均以纯文本渲染，按钮名、地点/道具名、目标数字无视觉区分；古风谜语（如残方暗语、蒙尘奇匣）缺少直白操作译注。
4. **`?` 介绍抽屉过时且偏文艺**：`src/data/lore.ts` + `SceneIntroSheet.tsx` 把「首次入景氛围开卷」与「平时点 `?` 查玩法说明书」混为一谈，且内容滞后于 V20/V21（未讲清丹房普通丹反哺/十丹合一 vs 手压上品、藏剑阁剑格/古剑冢、宗门 60 秒 RTS/授业赐宝/大比/留碑等真实机制）。

---

## 2. 核心设计方案（四大模块）

### 模块 A：统一轻量关键词高亮组件 `<CueText />`
- 新建精简纯展示组件 `src/components/visuals/CueText.tsx`（≤ 40 行），支持极简行内语义标记，**零复杂正则或 HTML 注入**：
  - `【...】` → `<strong className="cue-action">`（**鎏金** `#e5b95c`：要点击的按钮、动作或关键触发窗口，如 `【投药开炉】`、`【神识压炉】`）；
  - `「...」` → `<span className="cue-term">`（**青玉** `#76d2b5`：场景、道具、丹药、功能名，如 `「锁妖塔」`、`「十丹合一」`、`「古剑冢」`）；
  - `《...》` 或数字/比例高亮（`+1.5%`、`第 10 层` 等可通过显式 `{...}` 或复用 `.num-tabular` 强调为 **宣纸亮白** `#f6efdf`）。
- **覆盖范围**：
  1. 场景顶部的「引路条」与聚光灯提示；
  2. 大道阶碑的「破壁之证」与「破壁所获」（`SingularityEntry.tsx`）；
  3. 长生仙途录的主线、支线、道途线索与直白解签（`QuestScrollSheet.tsx`、`DaoClueRow.tsx`）；
  4. 全场景 `?` 玩法速查抽屉（`SceneIntroSheet.tsx`）；
  5. 仙山主线任务签提示语。

### 模块 B：精准直达路由 + 场景顶部常驻「引路条」

#### B.1 升级 `SceneUiContext` 与全域 `QuestRoute`
- 在 `SceneUiContext` 新增 `followGuide: (route: QuestRoute) => void` 与 `dismissGuide: () => void`。
- 扩展 `QuestRoute`（可选字段 `stepHint?: string`）：
  - `hint`：简短目标语（供聚光灯与单行提示）；
  - `stepHint`：带 `【】/「」` 标记的明确操作步骤（如 `先点底部【剑道修习】，再选【剑格绑定】`）。
- **全面接入 `followGuide`（消灭盲跳大厅）**：
  1. **大道阶碑（`SingularityEntry.tsx` & `daoLadderEngine.ts`）**：`proof()` 可附带可选 `jumpAnchor` / `jumpHint`（或由统一路由辅助函数 `daoProofRoute(state, dao, proof)` 映射），点「前往」直接打开对应子抽屉并聚光到精确控件（例如：
     - 丹道试药/古方 → `alchemy` + `alchemy:experiment` + `alchemy-experiment`；
     - 丹道异火/战备丹 → `alchemy` + `alchemy:fires`；
     - 剑道剑格/残卷/古剑冢 → `gear` + `gear:sword-spirits` / `gear:sword-scrolls` / `gear:sword-tomb`；
     - 剑道锁魂/本命/合击 → `gear` + 对应法宝/功法抽屉；
     - 商道奇货/博古架/奇珍合炼 → `market` + `market:slot:oddity` / `codex:curios`；
     - 阵道扩府/封核/摆阵 → `cave` + `cave:pocket` / `cave-grid`；
     - 脉道冲穴/淬体/大周天 → `meridian` + `meridian:map` / `meridian-temper`；
     - 星道择宫/星核/星宿 → `talents` + `talents:cores` / `talents:constellations`；
     - 宗道立宗/招徒/授业/大比/英灵谱/夺脉 → `sect` + `sect:disciples` / `sect:tournament` / `sect:legacy` / `sect-node-*`）。
  2. **长生仙途录（`QuestScrollSheet.tsx`）**：主线未完成条目、12 条支线（`SIDE_QUESTS`）的「前往」全部升级走 `followGuide`，精准打开对应子抽屉（如异火支线直达 `alchemy:fires`、古方支线直达 `alchemy:experiment`、奇珍支线直达 `codex:curios`、弟子支线直达 `sect:disciples`、论道支线直达 `arena` 列表）。
  3. **道途线索（`DaoClueRow.tsx`）**：点击「前往印证 / 回坊成交 / 前往择宫」统一走 `followGuide`，不仅打开目标抽屉，还附带清晰的 `stepHint` 引路条。
  4. **破境总览快捷待办（`GoalCompass.tsx`）**：快捷待办携带精确 `QuestRoute` 时走 `followGuide`。
- **同步补齐 `sceneRouting.ts` 与 `data-guide` 锚点**：新增抽屉路由映射并在 `sceneRouting.test.ts` 补一条校验。

#### B.2 场景顶部「引路条（GuideBanner）」与聚光灯修复
- 在 `SceneFrame`（`src/components/layout/SceneUi.tsx`）中，紧贴 `.scene-topbar` 下方、`.scene-stage` 上方，当 `guide && guide.system === systemKey` 时渲染一条极薄（`min-height: 34px`，单行/最多两行折行，不挤爆 `100dvh`）的半透明暗墨鎏金细边「引路条」：
  - 左侧：指引图标 + `<CueText text={guide.stepHint ?? guide.hint} />`；
  - 右侧：若目标在某个未打开的抽屉里且当前抽屉已关，提供一枚紧凑 `定位` 钮（一键重新打开目标抽屉并聚焦）；以及 `×` 关闭按钮（热区 `≥ 36×36px`）。
- **修复聚光灯过快熄灭与误清**：
  - `useSpotlight` 的视觉聚焦圈自动熄灭延长至 **12 秒**，且**仅移除 `.guide-spotlight` 高亮圈，不清除顶部「引路条」**；
  - 「引路条」持续停留，直到：① 玩家点击了目标 `data-guide` 控件；② 玩家主动点 `×`；③ 玩家返回仙山或切换去别的场景。
  - 用户手动打开目标所属子抽屉时，`openSheet` 不清空与该抽屉匹配的 `guide`，确保两步操作（先点工具坞按钮 → 抽屉弹出后聚光灯自动点亮内部目标）完整衔接！

### 模块 C：古风线索附「白话解签」
- 在 `src/data/daoLadder.ts` 的 `DAO_CLUES` 中，为每条古风谜语（保留原有修仙风味）补充一条简明直白的 **`plain`（直白解签）** 字段，并在 `DaoClueRow.tsx` 与 `AlchemyPanel.tsx`（残卷线索抽屉）正下方用青玉小号样式呈现：
  - 例：`蒙尘奇匣（combat）` → 保留古风「匣上塔纹仍会呼吸，斩锁妖塔第十层或更深处的妖王便知虚实。」+ 新增解签：`解签：前往「锁妖塔」亲手击杀第 10 层及以上妖王，再回「万宝仙坊」【半价购入奇匣】`。
  - 例：5 张隐藏古丹方（`src/data/pills.ts`）的 `hidden.hint` 保留谜语韵味，同时在丹房「残卷线索」与 `DaoClueRow` 里对已获得的线索直接用 `<CueText />` 标亮所需两味灵草与操作（如 `在「控火丹房」点【两味试药】投入对应两味灵草`；未得线索前保留探索感，已获线索后绝不让玩家盲猜）。

### 模块 D：重构全 15 个场景的 `?` 玩法速查卡（初见诗意 × 重开白话）
- 升级 `src/data/lore.ts`（同时纳入 `codex` 万象仙录，覆盖全部 15 个场景），为每个场景维护结构化白话速查数据：
  ```ts
  interface SceneGuide {
    name: string;
    verse: string;              // 仅初见开卷显示的一句定调诗
    role: string;               // 1 句话直白定位：这里产什么 / 决定哪条战力乘区
    steps: readonly [LoreStep, LoreStep, LoreStep]; // 大白话三步（带【按钮】/「词条」高亮，与真实 UI 一字不差）
    tips: readonly string[];    // 1–2 条真玩家避坑与进阶核心（直击 V20/V21 真实机制）
  }
  ```
- **`SceneIntroSheet.tsx` 双模式渲染**：
  1. **初见模式（`firstVisit = true`，自动弹出一次）**：保留水墨横图 + 一句意境诗，下方直接展示白话高亮三步 + `【踏入此境】`；
  2. **速查模式（`firstVisit = false`，玩家平时主动点右上 `?` 打开）**：**隐藏大横图与吟诗**，标题副标改为「玩法速查」，直接呈现高信息密度白话卡片：
     - **核心作用**（`role`，1 行直白说明）
     - **怎么玩（三步上手）**（3 条带 `<CueText />` 高亮，按钮名与界面完全一致）
     - **进阶与避坑**（`tips`，把真实机制讲透，绝不说废话，例如：
       - **丹房**：① 文火自动炼出的普通「聚气丹」灵气偏低，超 20 枚后去【丹药玉瓶】点【十丹合一】或【丹气反哺】最赚；② 冲境靠黄金窗口亲手点【神识压炉】出「上品/仙品丹」（直接吃本境 1.5%/2.2% 灵气）；③ 丹道二阶解锁「异火」与「双战备丹槽」。
       - **藏剑阁**：① 优先配齐「兵形」与「套装」，本命道兵可升三阶并【剑炉锁魂】洗天品词条；② 剑道三阶起在底部【剑道修习】绑定「剑格」、五阶入「古剑冢」拓印跨世「剑意残卷」；③ 套装想打高定力妖王可在剑格中手动开启【折锋姿态】。
       - **宗门**：① 占脉可手打【60 秒夺脉战】或派护宗弟子出征，外部修为受对数隔离、靠拖线合围与弟子主帅技取胜；② 宗道二阶起在【弟子堂】给弟子【授业】与【赐宝】，三阶开启【九州宗门大比】；③ 满阶弟子【飞升留碑】跨世永存。
       - **洞府**：① 建筑按「木→火→土→金→水→木」相邻摆放触发相生发光，凑齐五行环聚灵翻倍；② 灵田记得点【播种】，长周期「星辰莲」适合过夜；③ 炼虚后可封装「洞天核」压缩进新阵。
       - **锁妖塔 / 仙坊 / 经脉 / 分身 / 引雷 / 星盘 / 法则 / 论道 / 名门 / 仙录 / 轮回**：全部按 V20/V21 真实机制重写为同等白话高密度标准！）

---

## 3. UI 与代码极简约束
- **严格复用现有水墨样式体系**：`<CueText />` 与 `GuideBanner` 仅使用 `ink-theme.css` 既有色板（鎏金 `#e5b95c`、青玉 `#76d2b5`、朱砂 `#e5534b`、宣纸 `#eae3d2`），禁止新建花哨浮窗或双层黑框；
- **CSS 净增预算**：`≤ 55 行`（写入 `src/styles/wave1-polish.css` 末尾，含 `prefers-reduced-motion` 兼容与 `390×844` 零溢出保证）；
- **零存档变更**：不修改 `SCHEMA_VERSION`，不增删存档字段；
- **精简测试**：只更新既有 `src/components/layout/sceneRouting.test.ts`（扩展覆盖新抽屉路由、大道阶碑路由与 `<CueText />` 渲染），不新增冗余测试文件。
