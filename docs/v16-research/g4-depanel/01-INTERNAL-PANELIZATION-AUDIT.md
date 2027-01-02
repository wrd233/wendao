# V16-W4-DOT · 《问鼎长生录》全站 22 屏「面板化」热力体检与源码量化审计

> **取证基线**：`origin/v16/integration`（独立调研分支 `v16/research-g4-dot-panel-audit`）  
> **运行环境**：macOS / Node `v24.19.0` / `npm run build`（Vite `6.4.6` 生产构建，2,761 模块）+ `vite preview` + Playwright Chromium  
> **测试档与视口矩阵**：**F0 新档**（`f0-fresh.save.json`）、**F64 归山档**（`f64-wake.save.json`，8h 离线）、**F165 战败对照档**（`f165-investment.save.json`）、**F600 / R10 全解锁测试档**（`f600-ascension.save.json` + `pair` + `prepare('full')` + 全 17 系统/宗门/七道阶解锁）；双端视口 **`390×844`**（手机竖屏，`hasTouch: true`）与 **`1280×800`**（桌面宽屏，`hasTouch: false`），共完成 **80 组实时 DOM 采集、0 控制台/页面/HTTP 错误、0 px 根横向溢出**。  
> **可复跑体检脚本**：[`scripts/research/v16-g4/panelAudit.mjs`](../../../scripts/research/v16-g4/panelAudit.mjs)（本地截图与 JSON 仅落盘 `/tmp/v16-g4-panel-audit/`，未提交进 Git）。

---

## 零、严格边界声明

本报告仅陈述基于生产构建实时 DOM 几何测量、计算样式采集及仓库源码静态扫描得到的客观事实与可复核数据：
- **不作主观审美判断**，不评价美术风格优劣；
- **不提出改版设计或 A/B/C 屏型裁决**（全站去面板化分类与施工蓝图交由后续 `docs/v16-research/g4-depanel/03-22-SCREEN-DEPANEL-VERDICT.md` 依据本报告数据裁决）；
- **未修改任何 `src/` 或 `public/` 源码**。

### 测量口径说明（100% 可复核）
1. **可视不透明卡片/盒子数（`opaqueCardCount`）**：限定在当前活动舞台或弹层内，排除顶栏 HUD / 底栏 Dock / `SceneSeal` 壳层 chrome、排除全视口背景壳、排除 `aria-hidden="true"` / `pointer-events: none` 纯氛围装饰（如 `div.wd-tower-sun-halo`）及 `< 72×46px` 微小按钮/标签，统计同时满足“计算背景不透明度 `alpha ≥ 0.45` 或高不透明渐变填充”且“具可见边框/圆角/阴影或命中显式卡片类名”的可见盒元素。
2. **最大卡片嵌套深度（`maxCardNestingDepth`）**：在上述卡片集合内部，统计最长祖先包含链 `Card_1 ⊃ Card_2 ⊃ ... ⊃ Card_k` 的长度（`0`=无卡，`1`=单层平铺，`2`=卡套卡，`3`=三层套盒）。
3. **卡片覆盖舞台面积比（`cardCoverageStagePct`）**：采用 X 轴扫描线精确二维矩形并集面积算法，计算所有卡片裁切到有效舞台区（扣除顶栏与底栏）后的并集面积占比。针对桌面端被旧 `v5-shell` 锁宽至 `456px` 的页面，同时列出“占全屏 `1280×800` 比例”与“占 `456px` 壳内舞台比例（`inShell`）”。
4. **底图裸露度（`backdropUnobscuredPct`）**：在有效舞台区内以 4px 步长采样统计“命中可见背景图（`<img class="scene-art-bg|*-backdrop-art|im-panorama">` 或大面积 `background-image: url(/art/...)`）且未被任何不透明卡片遮挡”的像素占比。
5. **顶部硬横缝（`hasTopHardSeam`）**：沿祖先链追溯 `overflow: clip | hidden` 裁切盒，若场景底图在 `y = hudBottom` 处被容器硬截断，或存在不透明/带底边实心 `SceneFrame .scene-topbar` 阻断底图直通 `y = 0`，则判定为 `Y` 并记录精确裁切像素坐标。
6. **排序键（客观严重度指数 `S`）**：仅用于表格从高到低排序，公式为 `S = (旧 SceneFrame 壳 ? 40 : 0) + max(手机卡片覆盖%, 桌面壳内卡片覆盖%) + max(手机嵌套深度, 桌面嵌套深度) × 12`。

---

## 一、全站 22 屏「面板化热力总表」（含 4 个点名终局/弹层独立视图，共 26 屏，按严重度降序）

> 说明：派工书分组 1–3 共 17 屏（`S01–S17`），分组 4 共点名 9 处（万宝仙坊、历世图鉴、化身崖、开宗立派、天道法则、渡口兵解飞升、镇世碑、剑匣、存档设置，编号 `S18–S26`），以下主表**全量覆盖全部 26 个真实可达主屏**，并在 §1.1 附 F0 新档与关键子态对照表。

| 序 | 屏号与名称 | 源码入口文件 | 外壳代次 | 手机 `390×844`（卡数 / 最大深度 / 覆盖% / 底图裸露%） | 桌面 `1280×800`（布局形态 / 壳宽 / 覆盖% [壳内%] / 侧栏实底%） | 顶部硬横缝与叠头高（手机 / 桌面） | 宇宙 A 实加载 URL 与遮挡/错配事实 |
|---:|---|---|---|---|---|---|---|
| 1 | `S18` 万宝仙坊（常市） | `src/components/panels/MarketPanel.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | `8` 卡 / 深度 **`2`** / **`85.02%`** / 裸露 **`13.51%`** | 旧全屏（锁宽 `456px`）/ `30.47%`（**壳内 `85.52%`**）/ 侧栏 `0%` | **有硬缝**（`scene-topbar` 60px + `hall-crossing`）：`123px` / `123px` | 加载 `/art/scene-market-p.webp` 与 `/art/scene-market.webp`；**双重底图+双层遮罩**（`.scene-art-scrim` + `.wd-market-backdrop-veil`），`div.hall-body`（alpha=0.96）遮挡 85% |
| 2 | `S20` 化身崖 | `src/components/panels/ClonePanel.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | `6` 卡 / 深度 **`2`** / **`80.36%`** / 裸露 **`18.16%`** | 旧全屏（锁宽 `456px`）/ `28.64%`（**壳内 `80.39%`**）/ 侧栏 `0%` | **有硬缝 + 双叠头**（`scene-topbar` 60px + `SceneSeal` 52px）：`116px` / `116px` | 加载 `/art/scene-sanctuary-p.webp` 与 `/art/scene-sanctuary.webp`；被 `.scene-art-scrim` 覆盖且 `section.wd-clones-section` 遮挡 80% |
| 3 | `S24` 镇世碑·世界首领 | `src/components/worldBoss/WorldBossStage.tsx` | **旧 `SceneFrame` 暗幕壳（嵌 `v16` + 内嵌 `dialog.wb-hall`）** | `8` 卡 / 深度 **`2`** / **`71.78%`** / 裸露 **`0%`**（被 `dialog.wb-hall` 全遮） | 弹窗/全屏浮层（`1280px`）/ **`52.82%`** / 侧栏 `0%` | 外层 `SceneFrame` 顶栏 + 内层 `wb-hall-bar`：`178.75px` / `145.7px` | 外层 `SceneFrame(variant="combat")` 仍挂 `/art/hub-mountain.webp` + `.scene-art-scrim`，内层 `dialog.wb-hall` 无场景底图；首领立绘 `star_devourer.webp` 框在 `.wb-altar-portrait-box` 内 |
| 4 | `S19` 历世图鉴（博古仙录） | `src/components/panels/CodexPanel.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | **`17`** 卡 / 深度 **`2`** / **`60.73%`** / 裸露 `39.17%` | 旧全屏（锁宽 `456px`）/ `23.06%`（**壳内 `64.72%`**）/ 侧栏 `0%` | **有硬缝**（`scene-topbar` 54px + `codex-topbar`）：`125.81px` / `125.81px` | 加载 `/art/scene-astral-p.webp` 与 `/art/scene-astral.webp`；带 `.scene-art-scrim` 暗幕，网格卡 `.tile-grid.scene-library` + `.wd-codex-search-bar` 遮挡 61% |
| 5 | `S11` 问道星盘 | `src/components/panels/TalentsPanel.tsx` | **V16 内嵌卡片** | `5` 卡 / 深度 **`3`** / **`83.45%`** / 裸露 **`14.91%`** | 单列卡片（`1280px`）/ **`69.39%`** / 侧栏 `0%` | **有硬缝**（`.wd-shell-main overflow:clip` 裁切于 `y=54/48px`）：`102px` / `94px` | **底图错配**：硬编码加载 `/art/scene-alchemy-p.webp` 与 `/art/scene-alchemy.webp`（`TalentsPanel.tsx:284-285`），**未使用**仓库已有 `/art/spirit/sky(-p).webp`；且 `.wd-subhall-chart-frame`（alpha=0.94）遮挡 83.45% |
| 6 | `S17` 控火丹房 | `src/components/panels/AlchemyPanel.tsx` | **V16 内嵌卡片** | `6` 卡 / 深度 **`3`** / **`82.66%`** / 裸露 **`16.45%`** | 三栏（`256/704/320`）/ **`56.02%`** / 侧栏 `12.33%` | 无 SkyHud 硬缝（`data-chrome="scene"`，底图通 `y=0`）；叠头 `52px` / `130px` | 加载 `/art/scene-alchemy-p.webp` 与 `/art/scene-alchemy.webp` + `.wd-life-backdrop-veil`；**铜鼎 `/art/spirit/ding.webp` 被关在 `div.wd-life-card.wd-kiln-stage > div.wd-kiln-art-box` 内** |
| 7 | `S09` 铭纹殿 | `src/components/panels/RefiningPanel.tsx` | **V16 内嵌卡片** | `4` 卡 / 深度 **`3`** / **`81.93%`** / 裸露 **`16.44%`** | 三栏（`256/704/320`）/ **`58.71%`** / 侧栏 `10.64%` | **有硬缝**（裁切于 `y=54/48px`）：`102px` / `172px` | 加载 `/art/scene-alchemy-p.webp` 与 `/art/scene-alchemy.webp` + `.wd-subhall-backdrop-veil`；器物图 `silver.webp`/`relic_wooden_sword.webp` 框在三层套盒内，底图仅露 16.44% |
| 8 | `S15` 天下名门 | `src/components/panels/SchoolPanel.tsx` | **V16 内嵌卡片** | `7` 卡 / 深度 **`2`** / **`83.96%`** / 裸露 **`15.13%`** | 三栏（`256/704/320`）/ **`54.88%`** / 侧栏 `8.24%` | 无 SkyHud 硬缝（底图通 `y=0`）；叠头 `52px` / `130px` | 加载 `/art/scene-sanctuary.webp`（**缺 `<picture>` 竖屏 `-p.webp` 分支**，`SchoolPanel.tsx:255`）+ `.wd-world-backdrop-veil`；`.wd-scene-card` 遮挡 83.96% |
| 9 | `S14` 天骄论道台 | `src/components/panels/ArenaPanel.tsx` | **V16 内嵌卡片** | `2` 卡 / 深度 `1` / **`83.96%`** / 裸露 **`14.69%`** | 三栏（`256/704/320`）/ **`44.69%`** / 侧栏 **`19.20%`** | 无 SkyHud 硬缝（底图通 `y=0`）；叠头 `58px` / `130px` | 加载 `/art/scene-sanctuary.webp`（**缺 `<picture>` 竖屏 `-p.webp` 分支**，`ArenaPanel.tsx:537`）+ `.wd-world-backdrop-veil`；2 张全宽 `.wd-scene-card` 遮挡 83.96% |
| 10 | `S13` 山河主域 | `src/components/shell/WorldJourneys.tsx` | **V16 内嵌卡片** | `6` 卡 / 深度 **`2`** / **`80.13%`** / 裸露 **`18.22%`** | 三栏（`256/704/320`）/ **`55.32%`** / 侧栏 `14.28%` | **有硬缝**（裁切于 `y=72/67px`）：`124px` / `197px` | 加载 `/art/scene-sanctuary.webp`（**缺竖屏 `-p.webp`**，`WorldJourneys.tsx:82`）+ `.wd-world-backdrop-veil`；主舞台为 `.wd-world-grid` 卡片列表（手机 4 卡/桌面 5 卡） |
| 11 | `S02` 演武·战败结算（`S02_defeat`） | `src/components/panels/CombatPanel.tsx` | **V16 内嵌卡片（战后全屏结算）** | `3` 卡 / 深度 **`3`** / **`59.21%`** / 裸露 `0%`（无场景底图） | 单列卡片（`1280px`）/ `23.49%` / 侧栏 `0%` | 无顶栏硬缝：`0px` / `0px` | 结算区 `.wd-battle-scroll > section.wd-rite-stamp > div.wd-exam-diagnosis` 三层嵌套；`summit/combat.webp` 框在 `.wd-battle-scroll` 内 |
| 12 | `S16` 五方洞府 | `src/components/panels/CavePanel.tsx` | **V16 内嵌卡片** | `3` 卡 / 深度 **`2`** / **`67.00%`** / 裸露 `31.84%` | 三栏（`256/704/320`）/ **`53.39%`** / 侧栏 `11.88%` | 无 SkyHud 硬缝（底图通 `y=0`）；叠头 `52px` / `130px` | 加载 `/art/scene-cave-p.webp` 与 `/art/scene-cave.webp` + `.wd-life-backdrop-veil`；**5×5 棋盘 `.cave-board` 被框在 `div.wd-life-card.wd-cave-board-wrap` 内** |
| 13 | `S22` 天道法则 | `src/components/panels/LawsPanel.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | `2` 卡 / 深度 `1` / `36.55%` / 裸露 `62.49%`（覆暗幕） | 旧全屏（锁宽 `456px`）/ `13.75%`（**壳内 `38.61%`**）/ 侧栏 `0%` | **有硬缝**（`scene-topbar` 实底）：`60px` / `60px` | 加载 `/art/scene-astral-p.webp` 与 `/art/scene-astral.webp`；整屏覆 `.scene-art-scrim` 暗幕，下半区 `.wd-law-reading` 占 36.55% |
| 14 | `S10` 历世器录 | `src/components/panels/AnnalsHallPanel.tsx` | **V16 内嵌卡片** | `3` 卡 / 深度 `1`（桌面 **`2`**） / **`60.94%`** / 裸露 `37.46%` | 三栏（`256/704/320`）/ **`50.48%`** / 侧栏 `12.54%` | **有硬缝**（裁切于 `y=54/48px`）：`102px` / `172px` | **底图错配**：硬编码加载 `/art/scene-alchemy-p.webp` 与 `/art/scene-alchemy.webp`（`AnnalsHallPanel.tsx:109-110`），未用 `SCENE_ART.annals`（`scene-sanctuary`）；3 张 `.wd-subhall-card` 遮挡 60.94% |
| 15 | `S23` 渡口兵解·飞升仙门 | `src/components/panels/PrestigePanel.tsx` / `AscensionScene.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | `2` 卡 / 深度 `1` / `29.66%` / 裸露 `69.98%`（覆暗幕） | 旧全屏（锁宽 `456px`）/ `11.07%`（**壳内 `31.06%`**）/ 侧栏 `0%` | **有硬缝**（`scene-topbar` 实底）：`54px` / `54px` | 加载 `/art/scene-astral-p.webp` 与 `/art/scene-astral.webp`；整屏覆 `.scene-art-scrim` 暗幕（`S23_alt` 弹层内嵌 `.wd-prestige-card`） |
| 16 | `S07_roster` 星宫·护道名册（附属于 S07） | `src/components/panels/star/StarGuardianRoster.tsx` | **V16 内嵌卡片** | `5` 卡 / 深度 `1` / **`63.55%`** / 裸露 **`0%`**（无场景底图） | 单列卡片（`1280px`）/ **`60.28%`**（`16` 卡）/ 侧栏 `0%` | **有硬缝**（无直通底图）：`102px` / `94px` | 无场景底图；护道立绘（`guardians/*.webp`）置于 `.wd-roster-squad-card` 与 15 张 `.wd-roster-card` 网格卡内 |
| 17 | `S04` 修行·经脉脉道 | `src/components/panels/MeridianPanel.tsx` | **V16 内嵌卡片** | `1` 卡（`.wd-meridian-canvas`）/ 深度 `1` / **`49.27%`** / 裸露 **`0%`**（无场景底图） | 三栏（`256/704/320`）/ **`53.65%`** / 侧栏 **`28.53%`** | **有硬缝**（无直通底图）：`124px` / `197px` | 无加载 `/art/` 背景图（使用 CSS 渐变 + `.wd-meridian-canvas` 框体）；桌面左右实底侧栏合计占视口 **28.53%**（全站最高） |
| 18 | `S21` 开宗立派·宗门大殿 | `src/components/panels/SectPanel.tsx` | **旧 `SceneFrame` 暗幕壳（`data-ui="v15"`）** | `1` 卡（`.scene-tools`）/ 深度 `1` / `8.76%` / 裸露 `91.26%`（覆暗幕） | 旧全屏（锁宽 `456px`）/ `3.29%`（壳内 `9.23%`）/ 侧栏 `0%` | **有硬缝**（`scene-topbar` 换行后达 `113px`）：`113px` / `113px` | 加载 `/art/scene-sanctuary-p.webp` 与 `/art/scene-sanctuary.webp`；整屏覆 `.scene-art-scrim` 暗幕，桌面端仍被锁死在 456px 窄条 |
| 19 | `S26` 存档与设置 | `src/components/modals/SaveModal.tsx` | **V16 弹层（内嵌卡片）** | `5` 卡 / 深度 `1` / **`48.90%`** / 裸露 `0%` | 弹窗（`dialog.wd-scroll`）/ `20.95%` / 侧栏 `0%` | 弹窗无顶栏缝：`0px` / `0px` | 纯宣纸弹层 + 2 张 `.wd-settings-card`（alpha=1），未加载 `/art/` 场景图 |
| 20 | `S01` 演武·锁妖塔首页（F600） | `src/components/panels/CombatPanel.tsx` | **V16 全幅壳** | `2` 卡 / 深度 `1` / `11.04%` / 裸露 **`88.45%`** | 三栏（`256/704/320`）/ `35.74%`（深度 `2`）/ 侧栏 **`26.63%`** | **有硬缝**（裁切于 `y=72/67px`）：`124px` / `197px` | 已用宇宙 A `/art/summit/combat-12.webp` + `/art/summit/heaven.webp`；手机端高裸露（88.45%），但顶部 `72px` 硬缝截断天空，桌面双侧栏实底占 **26.63%** |
| 21 | `S08` 铸剑台 | `src/components/panels/ForgeHallPanel.tsx` | **V16 内嵌卡片** | `2` 卡 / 深度 `1`（桌面 **`2`**） / `35.40%` / 裸露 `63.60%` | 三栏（`256/704/320`）/ `32.80%` / 侧栏 `11.55%` | **有硬缝**（裁切于 `y=54/48px`）：`102px` / `172px` | 加载 `/art/scene-alchemy-p.webp` 与 `/art/scene-alchemy.webp` + `.wd-subhall-backdrop-veil`；八卦炉图 `bagua_furnace.webp` 框在 `.wd-subhall-hero-box` 内 |
| 22 | `S25` 问剑牌局·剑匣 | `src/components/swordDeck/SwordDeck.tsx` | **V16 弹层（内嵌卡片）** | `5` 卡 / 深度 `1` / `37.21%` / 裸露 `0%` | 弹窗（`dialog.sd-desk`）/ `19.56%` / 侧栏 `0%` | 弹窗无顶栏缝：`0px` / `0px` | 纯 V16 `dialog.sd-desk` 弹层，无场景底图，由 `.sd-intent` 及牌局选项盒构成 |
| 23 | `S06` 器阵·藏剑阁（常态） | `src/components/panels/ArmoryDomainHub.tsx` + `WeaponHall.tsx` | **V16 全幅壳**（注：旧功法库分支回落 `SceneFrame`） | **`0`** 卡 / 深度 **`0`** / **`0%`** / 裸露 **`100%`** | 三栏（`256/704/320`）/ `27.75%` / 侧栏 **`23.86%`** | **有硬缝**（裁切于 `y=54/48px`）：`102px` / `172px` | 已用 `/art/scene-gear-p.webp` 与 `/art/scene-gear.webp` + `.wd-armory-backdrop-veil`；手机端主兵悬浮零实底卡，桌面端双侧栏实底占 **23.86%** |
| 24 | `S03` 修行·坐禅破境（F600） | `src/components/panels/CultivationHub.tsx` | **V16 全幅壳** | `1` 卡（境界牌）/ 深度 `1` / `4.60%` / 裸露 **`95.02%`** | 三栏（`256/704/320`）/ `26.52%` / 侧栏 **`20.94%`** | **有硬缝**（裁切于 `y=72/67px`）：`124px` / `197px` | 已用宇宙 A `/art/summit/storm.webp`（F0 用 `pine(-portrait).webp`）+ `.wd-zen-mist`；手机端零堆卡，顶部 `72px` 硬缝截断底图，桌面侧栏实底占 **20.94%** |
| 25 | `S02` 演武·心镜演武（同敌试演） | `src/components/panels/tower/PracticeRoom.tsx` | **V16 弹层（内嵌卡片）** | `3` 卡 / 深度 `1` / `21.72%` / 裸露 `0%` | 弹窗（`.wd-practice-room`）/ `14.56%` / 侧栏 `0%` | 内部 `.wd-practice-head`：`69px` / `94px` | 独立 Portal 试演室（`.wd-practice-room`），无场景底图，含双席位/试演卡 3 块 |
| 26 | `S12` 仙山全景 | `src/components/mountain/ImmortalMountainMap.tsx` | **V16 全幅壳** | **`0`** 卡 / 深度 **`0`** / **`0%`** / 裸露 **`100%`** | 全幅画卷（`1280px`）/ **`0%`** / 侧栏 `0%` | **有硬缝**（裁切于 `y=72/67px`）：`124px` / `119px` | 已用宇宙 A `/art/mountain/panorama.webp` + 10 建筑独立立绘；全幅裸露 100%，唯一面板化特征为顶部 `SkyHud` 72px/67px 裁断画卷 |
| — | `S07` 器阵·星宫请星台（常态） | `src/components/panels/star/StarCallAltar.tsx` | **V16 全幅壳** | **`0`** 卡 / 深度 **`0`** / **`0%`** / 裸露 **`100%`** | 三栏（`256/704/320`）/ **`0%`** / 侧栏 `0%` | **有硬缝**（裁切于 `y=54/48px`）：`102px` / `94px` | 加载 `/art/exploration/star-p.webp` 与 `/art/exploration/star.webp`；双端零不透明卡片盒，但底图在 `y=54px/48px` 被 `SkyHud` 截断 |
| — | `S05` 归山·出关聚宝仪（主屏） | `src/components/modals/OfflineBriefingModal.tsx` | **V16 全幅弹层** | **`0`** 卡 / 深度 **`0`** / **`0%`** / 裸露 **`100%`** | 弹窗（`dialog.wd-homecoming-dialog`）/ **`0%`** / 侧栏 `0%` | 无硬缝（全屏直通 `y=0`）：`0px` / `0px` | 已用宇宙 A `/art/summit/pine-portrait.webp` 与 `/art/summit/pine.webp` + `coffer_vessel.webp`；全站唯一同时做到“0 卡 + 100% 底图裸露 + 0px 顶缝”的页面 |

### 1.1 F0 新档与关键子态对照补充表

| 对照编号 | 画面与测试档 | 外壳代次 | 手机 `390×844`（卡数 / 深度 / 覆盖% / 底图裸露%） | 桌面 `1280×800`（布局 / 覆盖% / 侧栏%） | 关键差异事实 |
|---|---|---|---|---|---|
| `S01_f0` | 演武·锁妖塔首页（F0 新档） | V16 全幅壳 | `1` / `1` / `4.37%` / `95.47%` | 三栏 / `11.83%` / 侧栏 `8.72%` | 相比 F600（手机 11.04%、桌面侧栏 26.63%），F0 仅展示塔铭牌与简化右栏，桌面卡片增幅达 **+23.91pp** |
| `S03_f0` | 修行·坐禅破境（F0 新档） | V16 全幅壳 | `1` / `1` / `2.93%` / `96.85%` | 三栏 / `18.51%` / 侧栏 `14.69%` | F0 底图为 `/art/summit/pine(-portrait).webp`；到 F600 右侧破境玉简加长使侧栏实底由 14.69% 升至 20.94% |
| `S04_f0` | 修行·经脉脉道（F0 新档） | V16 内嵌卡片 | `1` / `1` / `49.27%` / `0%` | 三栏 / `48.39%` / 侧栏 `24.14%` | 双档均无 `/art/` 场景图，中央均为 `.wd-meridian-canvas` 框体 |
| `S05_ledger` | 归山·出关账簿展开（F64） | V16 弹层（内嵌卡片） | `3` / **`2`** / `53.73%` / `0%` | 弹窗 / `27.03%` / 侧栏 `0%` | 展开账簿后由 0 卡全幅切换为 `div.wd-ledger-card > div.wd-homecoming-ledger-row`（手机深度 2） |
| `S06_compare` | 器阵·藏剑阁（同槽对比） | V16 全幅壳 | `1` / `1` / `8.81%` / `90.91%` | 三栏 / `27.69%`（深度 `2`）/ 侧栏 `23.81%` | 手机仅增 1 块 `.wd-compare-first`（304×82）；桌面右栏出现 `div.wd-ledger-card > div.wd-sword-diff-box`（深度 2） |
| `S07_bond` | 器阵·星宫（双人初缘弹层） | V16 弹层（内嵌卡片） | `4` / `1` / `70.08%` / `0%` | 弹窗 / `35.98%` / 侧栏 `0%` | 居中宣纸弹层，内含 `.wd-first-bond` 与上下实底槽位块 |
| `S13_scroll` | 九州山河图（`WorldMapStage`） | V16 全幅壳 | `2` / `1` / `27.49%` / `0%`（Canvas/SVG 图卷） | 全幅画卷 / `17.25%` / 侧栏 `0%` | 全屏地图画卷，仅 `header.wm-heading` 与 `footer.wm-footer` 两块实底条 |
| `S18_night` | 万宝仙坊·夜渡鬼市 | 旧 `SceneFrame` 暗幕壳（v15） | `3` / **`2`** / `85.02%` / `13.51%` | 旧全屏 `456px` / `30.47%`（壳内 `85.52%`） | `div.hall-body > section.nm-scene` 整块深底面板铺满 85% 舞台 |
| `S18_gathering` | 万宝仙坊·雅集换宝 | 旧 `SceneFrame` 暗幕壳（v15） | `3` / **`2`** / `85.02%` / `13.51%` | 旧全屏 `456px` / `30.47%`（壳内 `85.52%`） | `div.hall-body > section.nm-scene.nm-tea` 同为双层实底面板 |
| `S23_alt` | 渡口/飞升确认弹层 | V16 弹层（内嵌卡片） | `4` / `1` / `32.70%` / `0%` | 弹窗 / `12.75%`（壳内 `35.79%`） | `dialog.wd-scroll` 内嵌 `.wd-prestige-card`（alpha=1） |

---

## 二、四大子域专项量化复测纪要

### 2.1 子域 1 · 样板间 4 域深度复测（屏 01–07）
1. **顶部硬横缝根因（实锤阻断底图直通 `y=0`）**：
   - 源码证据：`src/styles/system/base.css:15-48` 将 `.wd-shell` 设为三行网格 `grid-template-rows: auto minmax(0, 1fr) auto`，第 1 行为 `.wd-sky-hud`（移动端高 `72px`，器阵紧凑态 `54px`；桌面端 `67px`，器阵 `48px`），第 2 行为 `main.wd-shell-main` 且带有 **`overflow: clip`**（`base.css:47`）。
   - 实测结果：即便 `.wd-scroll-backdrop` 在 `base.css:62-68` 声明了 `inset: calc(-1 * var(--wd-hud-h)) 0 calc(-1 * var(--wd-dock-h))`（如 `S06` 测得 `backdropRawTopY = -18px`、`S12` 测得 `backdropRawTopY = -201.3px`），所有场景底图仍被 `main.wd-shell-main` 的 `overflow: clip` **硬裁切于 `backdropClippedTopY = 72px`（演武/修行/仙山/山河）或 `54px`（器阵）**；桌面端则硬裁切于 **`67px` / `48px`**。
   - 反例对照：隐藏 `DomainTopHud` 的二级 V16 殿堂（`S14`/`S15`/`S16`/`S17`，`data-chrome="scene"`）与全屏弹层 `S05` 实测 `backdropClippedTopY = 0px`，不存在该硬横缝。
2. **顶部叠头像素总高（`SkyHud` + `SceneSeal`）**：
   - 演武/修行/山河：`390×844` 合计 **`124px`**（`72px` HUD + `52px` SceneSeal）；`1280×800` 加上侧栏顶部留白区后头部带底边达 `119px–197px`。
   - 器阵（执行 R01 紧凑节奏）：`390×844` 合计 **`102px`**（`54px` + `48px`）；`1280×800` 为 **`94px–172px`**。
3. **桌面 `1280×800` 左右侧栏实底盒面积占比（占整个 `1280×800` 视口）**：
   - `S04` 经脉脉道：**`28.53%`**（左 `11.64%` + 右 `16.89%`，全站最高）；
   - `S01` 锁妖塔首页（F600）：**`26.63%`**（左 `10.10%` + 右 `16.53%`；F0 为 `8.72%`）；
   - `S06` 藏剑阁（常态）：**`23.86%`**（左 `11.77%` + 右 `12.09%`）；
   - `S03` 坐禅破境（F600）：**`20.94%`**（左 `8.51%` + 右 `12.43%`；F0 为 `14.69%`）；
   - `S07` 星宫请星台（常态）：**`0%`**（三栏列宽存在但左右栏无不透明卡片盒）。

### 2.2 子域 2 · 器阵延伸四子殿专项体检（屏 08–11）
- **卡片盒与嵌套深度**：
  - `S08` 铸剑台：手机 `.wd-subhall-card` × 2（深度 `1`，覆盖 `35.40%`）；桌面 `.wd-subhall-card` × 3 + `.wd-subhall-hero-box` × 1（深度 **`2`**，覆盖 `32.80%`）。
  - `S09` 铭纹殿：手机 `.wd-subhall-card` × 2 + `.wd-subhall-hero-box` × 1 + `.wd-subhall-altar-btn` 形成 **3 层嵌套**（覆盖 **`81.93%`**，底图仅露 **`16.44%`**）；桌面同为 **3 层嵌套**（覆盖 `58.71%`）。
  - `S10` 历世器录：手机 `.wd-subhall-card` × 3（覆盖 **`60.94%`**，底图露 `37.46%`）；桌面 `.wd-subhall-card` × 4 + `.wd-subhall-hero-box` × 1（深度 **`2`**，覆盖 `50.48%`）。
  - `S11` 问道星盘：双端均未启用三栏，退化为单列大框 `.wd-subhall-chart-frame.talent-chart-stage > div.armillary-dial > button.sky-observe`（**深度 `3`**），手机覆盖 **`83.45%`**（底图仅露 **`14.91%`**），桌面覆盖 **`69.39%`**（底图露 `30.05%`）。
- **底图资产错配实锤**：
  - 仓库 `public/art/spirit/sky.webp`、`public/art/spirit/sky-p.webp` 与 `public/art/scene-sanctuary(-p).webp` 均已入库且在 `src/components/layout/SceneUi.tsx:53-54, 77, 82` 的 `SCENE_ART` 中正确映射给 `annals` 与 `talents`；
  - 但实际渲染的 `TalentsPanel.tsx:284-285` 与 `AnnalsHallPanel.tsx:109-110` 均硬编码渲染 `/art/scene-alchemy-p.webp` / `/art/scene-alchemy.webp`，导致四子殿全部共用丹房底图，`spirit/sky(-p).webp` 在生产页面中 **0 处实际展示**。

### 2.3 子域 3 · 仙山、山河与经营殿堂体检（屏 12–17）
- `S12` 仙山全景：双端 **`0` 卡 / 深度 `0` / `0%` 覆盖 / `100%` 底图裸露**（`/art/mountain/panorama.webp`），唯一阻断为顶部 `SkyHud`（72px/67px）裁切硬横缝。
- `S13` 山河主域：`WorldJourneys.tsx:106` 使用 `.wd-world-grid` 排列不透明 `.wd-world-card`（alpha=0.96，内部再包 `.wd-world-card-art-wrap`，**深度 2**），手机端覆盖 **`80.13%`**、底图裸露仅 **`18.22%`**；桌面三栏覆盖 **`55.32%`**。另 `WorldJourneys.tsx:82`、`ArenaPanel.tsx:537`、`SchoolPanel.tsx:255` 均直接写 `<img src="/art/scene-sanctuary.webp">`，缺少 `<picture>` 竖屏 `/art/scene-sanctuary-p.webp` 分支。
- `S14` 论道台 & `S15` 名门：手机端 `.wd-scene-card` 覆盖率均达 **`83.96%`**，底图仅露 `14.69%` / `15.13%`；`S15` 名门内部 `section.wd-scene-card > button.wd-school-plaque.is-open` 呈深度 2 嵌套。
- `S16` 五方洞府：5×5 灵田棋盘（`div.cave-board`，alpha=0.88）被整块套在 `div.wd-life-card.wd-cave-board-wrap`（alpha=0.96）内，形成**深度 2**，手机覆盖 **`67.00%`**（底图露 `31.84%`），桌面三栏覆盖 `53.39%`。
- `S17` 控火丹房：铜鼎实景图 `/art/spirit/ding.webp`（`BronzeFurnace.tsx:28`）被包裹在 `div.wd-life-card.wd-kiln-stage`（alpha=0.96）→ `div.wd-kiln-art-box` → `button.wd-kiln-hearth-btn` 的**深度 3 盒体**内，手机全屏 3 张 `.wd-life-card` 叠加后覆盖达 **`82.66%`**，`/art/scene-alchemy-p.webp` 仅裸露 **`16.45%`**。

### 2.4 子域 4 · G3-B 剩余殿堂与旧壳残留体检（屏 18–26）
- **桌面端窄条锁宽现象（实锤硬证据）**：所有未并入 `isV16Domain` 的 6 个殿堂（`S18` 万宝仙坊、`S19` 历世图鉴、`S20` 化身崖、`S21` 宗门大殿、`S22` 天道法则、`S23` 轮回渡口/飞升仙门）进入时，`App.tsx:818-819` 回落渲染 `<div class="app-shell v5-shell is-five-domain" data-ui="v15">`，在 `1280×800` 桌面端整个外壳被旧样式锁宽为 **`456px`**（仅占桌面宽度 **`35.63%`**，左右 64.37% 为黑边留白）。
- **已入库宇宙 A 底图在旧壳中的真实露出率**：
  - `/art/scene-market(-p).webp`（`S18`）：手机仅露 **`13.51%`**（且叠了 `.scene-art-scrim` + `.wd-market-backdrop-veil` 两层遮罩），桌面占全屏仅露 **`4.96%`**；
  - `/art/scene-sanctuary(-p).webp`（`S20` 化身崖 / `S21` 宗门大殿）：`S20` 手机露 **`18.16%`**、桌面占全屏仅 **`6.87%`**；`S21` 手机露 `91.26%`、桌面占全屏 `32.31%`（全被 `.scene-art-scrim` 压暗）；
  - `/art/scene-astral(-p).webp`（`S19` 图鉴 / `S22` 法则 / `S23` 渡口）：手机露 `39.17%` / `62.49%` / `69.98%`，桌面占全屏仅 `12.72%` / `21.60%` / `24.58%`（均覆 `.scene-art-scrim`）。

---

## 三、旧 `SceneFrame` 黑壳残留清单（精确到行号与并入前置阻碍）

`src/App.tsx:789-801` 定义了 `isV16Domain` 白名单：
```ts
// src/App.tsx:791-800
const isV16Domain =
  activeView === 'hub' || activeView === 'world' || activeView === 'arena' ||
  activeView === 'school' || activeView === 'cave' || activeView === 'alchemy' ||
  activeView === 'combat' || activeView === 'meridian' || isArmoryView;
```
凡不在此白名单内的 `activeView`，`App.tsx:818-819` 即切换为旧壳 `.app-shell.v5-shell.is-five-domain[data-ui="v15"]`。全仓库共检出 **10 处 `<SceneFrame>` 残留挂载点**（9 份组件文件）：

| # | 面板 / 视图 | `App.tsx` 路由行号 | 面板 `<SceneFrame>` 精确行号 | 进场 `data-ui` | 未并入 `isV16Domain` 原因与前置技术阻碍 |
|---:|---|---|---|---|---|
| 1 | `MarketPanel`（万宝仙坊） | `App.tsx:897`（非 `isV16Domain`） | `src/components/panels/MarketPanel.tsx:115-163` | `v15`（内嵌 `v16` 根） | 1) 依赖 `SceneFrame.status` 挂载 `<Purse>` 及 `SingularityEntry`；2) 依赖 `scene-market.css`（由 `prefetch.ts:138` 挂载）与 `marketHall.css` 在 `.v5-shell .game-scene` 下的布局规则；3) 已自绘 `.wd-market-backdrop`，与 `SceneFrame` 自带 `SceneBackdrop` 形成双重底图/遮罩。 |
| 2 | `CodexPanel`（博古仙录） | `App.tsx:900`（非 `isV16Domain`） | `src/components/panels/CodexPanel.tsx:318-824` | `v15`（内嵌 8 处 `v16` 节点） | 1) 依赖 `SceneFrame.tools` 底工具条、自动 `SceneResources`（`SceneUi.tsx:148`）与 `SingularityEntry`；2) 依赖 `scene-codex.css` 与 `requirements.css` 中的 `.tile-grid` / `.scene-library` 规则。 |
| 3 | `ClonePanel`（化身崖） | `App.tsx:901`（非 `isV16Domain`） | `src/components/panels/ClonePanel.tsx:71-456` | `v15`（内嵌 `v16` + `SceneSeal`） | 1) 内部**已渲染 `<SceneSeal>`**（`ClonePanel.tsx:100`），但外层仍包 `SceneFrame` 导致双顶栏（`60px + 52px = 116px`）；2) 仍依赖 `SceneFrame.tools` 挂载「来信」「合成」按钮及 `SceneUi.tsx:148` 的 `SceneResources`。 |
| 4 | `SectPanel`（开宗立派/守山） | `App.tsx:902`（非 `isV16Domain`） | `src/components/panels/SectPanel.tsx:215-234`（守山）、`244-613`（大殿） | `v15`（内嵌 `v16`） | 1) 依赖 `SceneFrame.status`（战力/香火/演练按钮）与 `SceneFrame.tools`（`<SectDock>`）；2) `scene-sect.css` 与 `sectPanel.css`、`scene-duel.css` 强依赖 `.v5-shell .game-scene` 布局盒；3) 守山对决复用旧 `DuelStage` 包裹于 `SceneFrame`。 |
| 5 | `LawsPanel`（天道法则） | `App.tsx:904`（非 `isV16Domain`） | `src/components/panels/LawsPanel.tsx:155-261` | `v15`（内嵌 `v16`） | 1) 依赖 `SceneFrame.status`（已装槽位 + 道韵数 + `SceneResources`）与 `SceneFrame.tools`（「回问道星盘」「获取道韵」）；2) `LawSky` 与 `scene-laws.css` 的星穹布局依赖 `.game-scene[data-scene="laws"]` 容器高度。 |
| 6 | `PrestigePanel`（轮回渡口） | `App.tsx:903`（非 `isV16Domain`） | `src/components/panels/PrestigePanel.tsx:195-538` | `v15`（内嵌 `v16`） | 1) 依赖 `SceneFrame.status` / `tools` 与 `SceneResources`；2) `FerryStage` 与 `scene-prestige.css` 强耦合 `.game-scene[data-scene="prestige"]` 视口盒。 |
| 7 | `AscensionScene`（飞升仙门） | `App.tsx:903` → `PrestigePanel.tsx:189-190` | `src/components/panels/AscensionScene.tsx:103-287` | `v15`（内嵌 `v16`） | 独立 `SceneFrame(variant="ascension")`，共享 `scene-prestige.css` 与渡口返回流，需随 `PrestigePanel` 同步迁出。 |
| 8 | `WorldBossStage`（镇世碑） | `App.tsx:850`（`worldBossOpen`，位于 `isV16Domain` 全屏覆盖内） | `src/components/worldBoss/WorldBossStage.tsx:598-656` | `v16` 外壳内嵌 `SceneFrame` + `dialog.wb-hall` | 虽在 `isV16Domain` 下触发，但组件内部仍以 `SceneFrame(variant="combat")` 包裹（加载 `/art/hub-mountain.webp` + `.scene-art-scrim`），且大厅本身又开 `dialog.wb-hall` 盖住底图；迁出前需改写顶部返回/票晶栏与真战全屏切换。 |
| 9 | `GearPanel` 旧功法/装备库回落 | `App.tsx:880` → `ArmoryDomainHub.tsx:286` | `src/components/panels/GearPanel.tsx:974-1124` | `v16` 内嵌套 `div[data-ui="v15"] > SceneFrame` | 常态走 `<WeaponHall>`（`GearPanel.tsx:964`），仅当 `!hall`（通过导引 `gear-techniques` 或 `libraryOpen` 进入旧库）时触发此兜底分支；迁出前需确认功法秘籍/旧装备库迁移方案。 |
| 10 | `CultivationDuel`（心魔/老祖/上界/剧情精英/闭关道考） | `App.tsx:848-851`（`closedDaoId` / `storyDuelId` / `duelKind`） | `src/components/panels/CultivationDuel.tsx:40-71, 107-137, 169-211, 245-264` | 视触发源处于 `v16`/`v15` | 4 处独立对战壳均以 `SceneFrame(variant="arena")` 承载 `DuelStage` 与 `scene-duel.css`，属临时战局而非主殿堂，需随 `DuelStage` 壳体统一剥离。 |

---

## 四、「卡片套卡片（嵌套深度 ≥ 2）」与「旧 `!important` 精确销账底座表」

### 4.1 全站卡片嵌套深度 ≥ 2 实测清单（共 18 组实测命中，含 4 处深度 3）

| 深度 | 屏号与名称 | 手机 `390×844` 最深 DOM 嵌套链 | 桌面 `1280×800` 最深 DOM 嵌套链 | 关键样式来源 |
|:---:|---|---|---|---|
| **3** | `S11` 问道星盘 | `div.wd-subhall-chart-frame.talent-chart-stage > div.armillary-dial > button.sky-observe` | 同左（深度 3） | `src/styles/scenes/armory.css` + `scene-talents.css` |
| **3** | `S17` 控火丹房 | `div.wd-life-card.wd-kiln-stage > div.wd-kiln-art-box > button.wd-kiln-hearth-btn` | 同左（深度 3） | `src/styles/scenes/life.css` |
| **3** | `S09` 铭纹殿 | `div.wd-subhall-card > div.wd-subhall-hero-box > button.wd-subhall-altar-btn` | 同左（深度 3） | `src/styles/scenes/armory.css` |
| **3** | `S02_defeat` 战败结算 | `div.wd-battle-scroll > section.wd-rite-stamp > div.wd-exam-diagnosis` | 同左（深度 3） | `src/styles/scenes/tower.css` + `primitives.css` |
| **2** | `S18` 万宝仙坊（常市/夜市/雅集） | `div.hall-body > header.market-keeper-banner`（夜市/雅集：`> section.nm-scene`） | 同左（深度 2） | `src/styles/scenes/market.css` + `marketHall.css` |
| **2** | `S20` 化身崖 | `section.wd-clones-section > button.wd-clone-card` | 同左（深度 2） | `src/styles/scenes/clones.css` |
| **2** | `S24` 镇世碑·世界首领 | `article.wb-altar-stage > div.wb-altar-portrait-box` | 同左（深度 2） | `src/styles/scenes/worldBoss.css` |
| **2** | `S19` 历世图鉴 | `div.tile-grid.scene-library > button.item-tile` | 同左（深度 2） | `src/styles/scenes/codex.css` + `scene-codex.css` |
| **2** | `S15` 天下名门 | `section.wd-scene-card > button.wd-school-plaque.is-open` | 同左（深度 2） | `src/styles/scenes/world.css` |
| **2** | `S13` 山河主域 | `button.wd-world-card > div.wd-world-card-art-wrap` | 同左（深度 2） | `src/styles/scenes/world.css` |
| **2** | `S16` 五方洞府 | `div.wd-life-card.wd-cave-board-wrap > div.cave-board` | `div.wd-life-card > div.pl-cap-badge.is-ink.is-capped` | `src/styles/scenes/life.css` |
| **2** | `S05_ledger` 归山账簿展开 | `div.wd-ledger-card > div.wd-homecoming-ledger-row.wd-num` | 深度 1（`header.wd-scroll-head`） | `src/styles/scenes/homecoming.css` + `primitives.css` |
| **2** | `S14` 天骄论道台 | 深度 1（`article.wd-scene-card`） | `div.wd-scene-card > button.wd-arena-roster-row` | `src/styles/scenes/world.css` |
| **2** | `S10` 历世器录 | 深度 1（`div.wd-subhall-card`） | `div.wd-subhall-card > div.wd-subhall-hero-box` | `src/styles/scenes/armory.css` |
| **2** | `S08` 铸剑台 | 深度 1（`div.wd-subhall-card`） | `div.wd-subhall-card > div.wd-subhall-hero-box` | `src/styles/scenes/armory.css` |
| **2** | `S01` 锁妖塔首页（F600） | 深度 1（`button.wd-tower-gate-plaque`） | `div.wd-ledger-card > section`（右栏玉简） | `src/styles/scenes/tower.css` + `primitives.css` |
| **2** | `S06_compare` 藏剑阁对比 | 深度 1（`div.wd-compare-first`） | `div.wd-ledger-card > div.wd-sword-diff-box` | `src/styles/scenes/armory.css` + `primitives.css` |

---

### 4.2 `src/styles/scenes/*.css`（18 份 V16 场景样式表）盒子/背景/圆角静态统计

> 全部 18 份 V16 场景样式表合计 `5,769` 行、**`0` 条 `!important`**，但集中定义了大量米白高不透明卡片盒（`background: rgba(255, 249, 231, 0.96)` / `var(--wd-paper-veil)`）与圆角：

| 样式表文件 | 行数 | 盒/卡片类定义数 | 高不透明背景声明数 | `border-radius` 声明数 | `!important` | 遮罩/雾层定义 |
|---|---:|---:|---:|---:|---:|---|
| `src/styles/scenes/armory.css` | 1,084 | **27** | **34** | **28** | 0 | `.wd-subhall-backdrop-veil`、`.wd-armory-backdrop-veil` |
| `src/styles/scenes/tower.css` | 768 | **22** | **23** | **24** | 0 | `.wd-tower-mist-top`、`.wd-tower-mist-bottom` |
| `src/styles/scenes/life.css` | 562 | **20** | **21** | **20** | 0 | `.wd-life-backdrop-veil` |
| `src/styles/scenes/worldBoss.css` | 518 | **20** | **19** | **18** | 0 | 无 |
| `src/styles/scenes/cultivation.css` | 493 | 10 | 16 | 12 | 0 | `.wd-zen-mist` |
| `src/styles/scenes/world.css` | 487 | 12 | **20** | 12 | 0 | `.wd-world-backdrop-veil` |
| `src/styles/scenes/mountain.css` | 346 | 9 | 11 | 8 | 0 | `.im-mist-overlay`（仅锁态建筑雾） |
| `src/styles/scenes/moonPool.css` | 325 | 2 | 12 | 3 | 0 | 无 |
| `src/styles/scenes/homecoming.css` | 243 | 1 | 2 | 1 | 0 | 无 |
| `src/styles/scenes/clones.css` | 203 | 7 | 8 | 7 | 0 | 无（外层叠 `SceneFrame .scene-art-scrim`） |
| `src/styles/scenes/codex.css` | 196 | 9 | 11 | 9 | 0 | 无（外层叠 `SceneFrame .scene-art-scrim`） |
| `src/styles/scenes/settings.css` | 176 | 5 | 5 | 5 | 0 | 无 |
| `src/styles/scenes/laws.css` | 126 | 2 | 2 | 2 | 0 | 无（外层叠 `SceneFrame .scene-art-scrim`） |
| `src/styles/scenes/market.css` | 119 | 3 | 7 | 3 | 0 | `.wd-market-backdrop-veil`（叠在 `.scene-art-scrim` 上） |
| `src/styles/scenes/swordDeck.css` | 106 | 2 | 3 | 2 | 0 | 无 |
| `src/styles/scenes/prestige.css` | 84 | 3 | 3 | 3 | 0 | 无（外层叠 `SceneFrame .scene-art-scrim`） |
| `src/styles/scenes/artifacts.css` | 70 | 1 | 4 | 1 | 0 | 无 |
| `src/styles/scenes/sect.css` | 63 | 2 | 2 | 2 | 0 | 无（外层叠 `SceneFrame .scene-art-scrim`） |
| **合计（18 份）** | **5,769** | **157** | **203** | **160** | **0** | — |

---

### 4.3 存量旧 `!important` 精确销账底座表（全仓实测 `422` 条 / `34` 份生产 CSS）

> **口径核对**：当前 `origin/v16/integration` 生产 CSS（`src/**/*.css` 全部作者样式，不含 `.test.*` 源码断言）实测共 **`422` 条 `!important` 声明**（分布在 `409` 个物理行、`34` 份 CSS 文件；与派工书提及的历史计数 `426` 差 4 条，系 G3 清理后的现行实时精确值；另 `src/components/**/*.test.tsx` 中有 17 处字面量断言不计入生产 CSS）。其中 **Top 3 文件共占 `324` 条（`76.78%`）**，且全部与 `SceneFrame` / `.v5-shell` 强耦合，在 §3 所列旧黑壳清空前无法整体退场。

| 序 | CSS 文件路径 | `!important` 声明数（行数） | 归属域 / 殿堂 | `SceneFrame`/旧壳引用数 | 细分构成（旧壳 / V15五域 / 弹层 / 静默动效 / 单场景） | 是否被 `SceneFrame` 强耦合阻断退场 |
|---:|---|---:|---|---:|---|---|
| 1 | `src/styles/afk-storybook.css` | **130** (130) | 全局旧绘本壳 + 通用弹层 | **666** | 旧壳 64 / 弹层 62 / 其他 4 | **是（强耦合核心，须清完 §3 旧壳与旧 InkSheet 才可退场）** |
| 2 | `src/styles/mobile-craft.css` | **106** (106) | 移动端旧 `v5-shell` + 17 场景覆写 | **149** | 旧壳 99 / 弹层 2 / 动效 2 / 其他 3 | **是（强耦合核心，99 条直绑 `.app-shell.v5-shell .game-scene`）** |
| 3 | `src/components/shell/fiveDomains.css` | **88** (88) | 旧 V15 五域壳 + 内嵌 `SceneFrame` 覆写 | **155** | 旧壳 66 / V15 五域 22 | **是（强耦合核心，须 `App.tsx` 移除 `v5-shell` 回落才可退场）** |
| 4 | `src/components/playerLoop/playerLoop.css` | **15** (15) | 前路三站 / 破限徽章 / 弹层 | 0 | 弹层 11 / 动效 2 / 其他 2 | 否（独立挂靠 `CapOverrideBadge` 与 `FutureHorizonSheet`） |
| 5 | `src/styles/wave1-polish.css` | **10** (10) | 旧 V15 顶栏/底栏润色 | 3 | V15 五域 8 / 动效 2 | 否（随 `v5-shell` 退场） |
| 6 | `src/styles/ink-theme.css` | **8** (5) | 全局水墨底座与 `reduced-motion` | 0 | 动效 7 / 其他 1 | 否（7 条为无障碍减动效守卫） |
| 7 | `src/components/worldBoss/worldBoss.css` | **7** (7) | 镇世碑（`S24`）旧表 | 0 | 弹层 2 / 动效 2 / 场景 3 | 否（随 `WorldBossStage` 去旧 CSS 清理） |
| 8 | `src/components/onboarding/strongTutorial.css` | **6** (5) | 强引导聚光灯 / 解锁横幅 | 7 | 弹层 2 / 动效 3 / 其他 1 | 否（挂载于 `data-ui="v15"` 浮层根） |
| 9 | `src/components/gameUi/game-ui.css` | **5** (5) | 旧通用按钮/印章原语 | 0 | 单场景/组件 5 | 否（待旧面板替换完 `ActionForgeButton` 等原语后退场） |
| 10 | `src/styles/scene-ledgers.css` | **5** (5) | 道体/道阶/主线/归山旧账簿 | 0 | 动效 5 | 否（全部为 `reduced-motion`） |
| 11 | `src/styles/frame.css` | **3** (3) | `SceneFrame` 骨架与 `.scene-art-scrim` | **40** | 动效 3 | **是（`SceneFrame` 本体样式文件，须 §3 全迁出才可退场）** |
| 12 | `src/styles/landscapes.css` | **3** (2) | 旧场景山水过渡 | 0 | 动效 3 | 否 |
| 13 | `src/styles/scene-workshops.css` | **3** (3) | 铸剑/铭纹/器录旧工坊表 | 0 | 场景 3 | 否（`S08/S09/S10` 仍经 `prefetch.ts` 加载） |
| 14 | `src/components/chronicle/StoryStage.css` | **2** (1) | 剧情剧场 / 编年 | 0 | 场景 2 | 否 |
| 15 | `src/components/panels/tower/towerJourneys.css` | **2** (2) | 演武·镇妖驻守 | 0 | 动效 2 | 否 |
| 16 | `src/components/towerInk/duel.css` | **2** (1) | 120Hz 水墨战局 HUD | 0 | 动效 2 | 否 |
| 17 | `src/styles/feedback.css` | **2** (2) | 通用反馈动效 | 10 | 动效 2 | 否 |
| 18 | `src/styles/gear-redesign.css` | **2** (1) | 藏剑阁旧功法/装备库（`GearPanel`） | 0 | 动效 2 | 随 `GearPanel.tsx:974` 旧库分支清理 |
| 19 | `src/styles/scene-alchemy.css` | **2** (1) | 丹房旧表（`prefetch.ts` 仍挂） | 14 | 动效 2 | 否（`S17` 已迁 V16，旧表可核对退场） |
| 20 | `src/styles/scene-gear.css` | **2** (1) | 藏剑旧表（`prefetch.ts` 仍挂） | 6 | 动效 2 | 随 `GearPanel.tsx:974` 旧库清理 |
| 21 | `src/styles/scene-meridian.css` | **2** (1) | 经脉旧表（`prefetch.ts` 仍挂） | 24 | 动效 2 | 否（`S04` 已迁 V16，旧表可核对退场） |
| 22 | `src/styles/scene-school.css` | **2** (2) | 名门旧表（`prefetch.ts` 仍挂） | 4 | 动效 2 | 否（`S15` 已迁 V16，旧表可核对退场） |
| 23 | `src/styles/scene-talents.css` | **2** (1) | 星盘旧表（`S11` 仍用 `.talent-chart-stage`） | **37** | 动效 2 | **局部耦合（`TalentsPanel` 仍复用星盘结构类）** |
| 24 | `src/styles/spirit.css` | **2** (1) | 灵气/元神旧动效 | 2 | 动效 2 | 否 |
| 25 | `src/styles/wave3-endgame.css` | **2** (2) | 终局旧动效 | 0 | 动效 2 | 否 |
| 26–34 | 9 份各 1 条文件：`lesson.css`(1, 旧壳)、`materials.css`(1, 旧壳, 32 引用)、`gearFlow.css`(1)、`starGuardians.css`(1)、`towerStage.css`(1)、`relic/stage.css`(1)、`bag-redesign.css`(1)、`scene-stamps.css`(1)、`wave2-scenes.css`(1) | **9** (9) | 各子场景/教学/材质旧表 | `materials.css`: 32；`gearFlow.css`: 10；`lesson.css`: 3 | 旧壳 2 / 动效 4 / 场景 3 | `lesson.css` 与 `materials.css` 随 `SceneFrame` 退场 |
| **合计** | **34 份生产 CSS 文件** | **422** (409 行) | — | — | 旧壳 231 / 弹层 79 / 动效 53 / V15 五域 30 / 场景 29 | **4 份核心旧壳表（`afk-storybook`、`mobile-craft`、`fiveDomains`、`frame`）+ `materials`/`lesson` 合计锁定 329 条（77.96%）** |

---

### 4.4 存量原生 `<details>` / `<summary>` 精确分布表（共 `14` 处 / `13` 份非测试源码文件）

> 实时 DOM 体检显示：26 个主屏初始首屏可见 `<details>` 均为 **`0`**；以下 14 处均位于折叠书卷、剧情回看、兵器借招/锻造子组件或探索手记等次级路径中：

| # | 源文件与精确行号 | 所属殿堂 / 功能 | `<summary>` 文本或用途 |
|---:|---|---|---|
| 1 | `src/components/BridgeView.tsx:84` | 通用资源来路桥接组件 | `{titles[q.view]}` |
| 2 | `src/components/BridgeView.tsx:86` | 通用资源来路桥接组件（嵌套第 2 层） | `其他来路（{rows.length-1}）` |
| 3 | `src/components/chronicle/StoryFarewell.tsx:130` | 轮回/剧情告别书卷 | `来世道途、试炼与劫数` |
| 4 | `src/components/chronicle/StoryHub.tsx:183` | 来信与主线剧场（`shell:letters`） | `重温旧事 · {seen.length}` |
| 5 | `src/components/chronicle/TiandaoShelf.tsx:29` | 天道书架（`ChronicleBook`） | `重温此卷` / `回看前事` |
| 6 | `src/components/gameUi/JadePopover.tsx:38` | 旧通用弹出说明原语 | `{trigger ?? title}` |
| 7 | `src/components/modals/DaoClueRow.tsx:30` | 道体/破境线索弹层 | 展开线索细则（`.practice-note`） |
| 8 | `src/components/modals/SceneIntroSheet.tsx:229` | 场景玩法速查弹层（`(!)` 按钮） | `再多看一点` |
| 9 | `src/components/panels/tower/Trial.tsx:58` | 演武·心镜/兵形试剑细账 | `仍用{ARTS[...].name} · 第 {floor} 层得失` |
| 10 | `src/components/panels/tower/exploration/Journal.tsx:80` | 演武·探幽五卷手记 | `{note.title}` |
| 11 | `src/components/relic/Duel.tsx:268` | 藏剑阁·逐击战录回放 | `第 {floor} 层 · 逐击战录` |
| 12 | `src/components/relic/Routes.tsx:42` | 藏剑阁·化去原件保管路线 | `已锁定/未锁定 · 化去原件` |
| 13 | `src/components/relic/Smith.tsx:39` | 铸剑台·选材另铸折叠区 | `选材另铸 · {name}` |
| 14 | `src/components/relic/ThreeWays.tsx:29` | 藏剑阁·同敌再试借招对照 | `同敌再试 · 让{nameOf(keeper)}借招` |

---

## 五、复现命令

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run build
# 默认输出 JPEG 截图与 audit-report.json 至 /tmp/v16-g4-panel-audit/
node scripts/research/v16-g4/panelAudit.mjs
# 若磁盘紧张仅产出量化 JSON 指标（跳过截图）：
NO_SHOTS=1 node scripts/research/v16-g4/panelAudit.mjs
```
