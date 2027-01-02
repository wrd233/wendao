# 《问鼎长生录》全站 22 屏「去面板化」终审分类裁决与施工蓝图

> **文档编号**：`V16-W4-ASTRA · 交付物 2`
> **裁决基线**：`origin/v16/integration`（远端尚未见 `origin/v16/research-g4-dot-panel-audit`，本裁决书按任务书要求直接对照仓库当前 `src/` 与 `public/art/` 实时源码完成静态核验与逐屏裁决，零 `src/` 代码修改）
> **文法前置**：本裁决严格执行交付物 1 [02-BENCHMARK-GAMIFIED-UI-GRAMMAR.md](02-BENCHMARK-GAMIFIED-UI-GRAMMAR.md) 的 **A 活景器物 / B 器物抉择 / C 游戏典籍** 边界法则与 8 条去卡片戒律，并 100% 守住 [体验宪法 01](../constitution/01-EXPERIENCE-AND-GAMEFEEL-CONSTITUTION.md) 的 `K01–K26`、`R01–R15` 与 `52` 个 `data-testid` 站位。

---

## 〇、现状源码静态快核（执行前必读）

在展开 22 屏逐屏裁决前，确认本基线 4 项关键代码事实：

1. **顶部硬横缝根因（三层 `overflow: clip` 链）**：[base.css](../../../src/styles/system/base.css#L15-L66) 中 `.wd-shell-main`（`L47`）、`.wd-scroll-layout`（`L58`）以及各场景根（`tower.css:12`、`cultivation.css:12`、`armory.css:31,55,75`、`life.css:14`、`world.css:14`）连续三层均设 `overflow: clip`，截断了子场景 `.wd-*-backdrop { inset: calc(-1 * var(--wd-hud-h)) 0 calc(-1 * var(--wd-dock-h)); }`，导致顶部 `SkyHud` 在所有 V16 域均与下方风景形成硬横缝。
2. **旧 `SceneFrame` 暗幕壳残留清单**：[App.tsx:789–799](../../../src/App.tsx#L789-L799) 的 `isV16Domain` 遗漏了 **`market`、`codex`、`clones`、`sect`、`prestige`、`laws`** 6 个常驻路由，外加 `WorldBossStage`（`shell:world-boss`）、`AscensionScene`、`CultivationDuel` 以及 **`GearPanel.tsx:233,973` 功法秘籍/图录切换分支**——进入即回落 `data-ui="v15"` 并套旧 `<SceneFrame>` 暗幕（`ClonePanel` 更叠加双头，`MarketPanel` 更叠出双份底图）。同时 `prefetch.ts:9–27` 仍在路由切换时向 `<head>` 注入全部 19 份旧 `scene-*.css`。
3. **新宇宙 A 美术错配、缺竖图与被掩埋**：仓库 `public/art/` 已入库 6 套竖/横场景图、5 张 `spirit/` 图、14 张域塔浮岛、12 座仙山建筑、4 张山河地标与 15 护道立绘；但 `ForgeHallPanel`、`RefiningPanel`、`AnnalsHallPanel`、`TalentsPanel`、`StarReflectionHall` **五殿全部错配复制了 `/art/scene-alchemy(-p).webp`**；`WorldJourneys:82`、`ArenaPanel:537`、`SchoolPanel:255` 均漏接竖屏 `/art/scene-sanctuary-p.webp`；`ForgeHallPanel` 的暗金炉与 `AnnalsHallPanel` 的兵刃主图被放进桌面专属 `.wd-scroll-left`（`<1024px` 为 `display: none`，手机端完全不可见）；且 `life.css` / `world.css` / `armory.css` 把底图压到 `opacity: 0.34–0.36` 并盖满 96% 不透明白卡片。
4. **旧 `!important` 与剩余原生表单精确底座**：全仓 `src/**/*.css` 当前共 **422 条 `!important` 声明（34 个文件 / 409 行）**，其中 `src/styles/system/*` 与 `src/styles/scenes/*` 均为 **0 条**；**M1 6 份冲突表占 337 条（79.9%）**（`afk-storybook.css` 130、`mobile-craft.css` 106、`fiveDomains.css` 88、`wave1-polish.css` 10、`wave3-endgame.css` 2、`wave2-scenes.css` 1），M2 静态核心 30 条、M3 惰性 `scene-*.css` 19 条、M4–M6 组件表 36 条；另剩 **14 `<details>` / 14 `<summary>` / 3 `<select>` / 10 `<input>`** 集中在 `relic/{Duel,Routes,Smith,ThreeWays}.tsx`、`TowerPreparation.tsx`、`TowerJourneys.tsx`、`Trial.tsx`、`MeridianJournal.tsx` 等尚未收口的旧子模块中。

---

## 一、全站 22 屏逐屏 A / B / C 终审分类裁决总表

> **裁决代号**：
> - **A（活景破框）**：主物/景物占中轴 ≥60%，零实底信息卡，常态遮挡 ≤18%，背景透天通底至 `y=0`。
> - **B（器物减重）**：半屏无框实物展台 + 半屏单层并列得失/货架，零卡套卡，局部对比遮挡 ≤32%。
> - **C（典籍重构，禁强行去框）**：保留结构化筛选/名册/表单，改用 `data-surface="book"` 游戏书卷/木匣排版，撤除多层阴影白卡。

| 屏号 | 屏名与源码入口 | 现状外壳与核心症结 | 终审归类 | 拆卡片 / 拔 `SceneFrame` 裁决 | 仓库现成可用新美术（`public/art/`） | 优先级 |
|---|---|---|---|---|---|---|
| **01** | **演武 · 锁妖塔首页**<br>[TowerThreshold.tsx](../../../src/components/panels/tower/TowerThreshold.tsx) / [tower.css](../../../src/styles/scenes/tower.css) | V16 全幅壳；顶部 `SkyHud` 有硬横缝；`.wd-tower-gate-plaque` 关号牌与 `.wd-flank-seal` 盆/镜挂圆角白方块；桌面左右留白底 `.wd-rail-card` / `.wd-ledger-card` | **A · 活景破框** | 透天去顶缝；拆 `.wd-tower-gate-plaque` 与 `.wd-flank-seal` 实底白盒改柔雾/器物剪影；桌面默认 `data-desk="empty"` | `summit/combat.webp` + `combat-02..14.webp`（14 域浮岛）、`summit/pine(-portrait).webp`、`mountain/buildings/coffer_vessel.webp` | **P0** |
| **02** | **演武 · 战败结算与心镜演武**<br>[GrandTowerWidgets.tsx](../../../src/components/panels/tower/GrandTowerWidgets.tsx) / [PracticeRoom.tsx](../../../src/components/panels/tower/PracticeRoom.tsx) / [InkDuel.tsx](../../../src/components/towerInk/InkDuel.tsx) | V16 实战与弹窗；战败与试演备战仍用常规圆角白卡堆叠诊断/差异项；实战画布本身健康 | **B · 器物减重** | 保留 `InkDuel` 画布与零写隔离；战败页改末帧停景+`P12`落印单层结构；试演备战去外层套卡，保留原局/试局单层对照 | 战局实时末帧 + `guardians/*.webp` + `weapons/*.webp` | **P1** |
| **03** | **修行 · 坐禅破境**<br>[CultivationHub.tsx](../../../src/components/panels/CultivationHub.tsx) / [cultivation.css](../../../src/styles/scenes/cultivation.css) | V16 全幅壳；顶部硬横缝；`.wd-zen-realm-plate` 境界名套圆角白盒；桌面左右塞满 `.wd-rail-card` + `.wd-ledger-card` 白墙 | **A · 活景破框** | 透天去顶缝；拆 `.wd-zen-realm-plate` 边框改无框柔雾+底金线；桌面无事时右案还景，左导去实底白卡 | `summit/{pine,pine-portrait,spring,tide,void,storm,heaven}.webp` + `summit/{linen,crane,crown,snow}.webp` | **P0** |
| **04** | **修行 · 经脉脉道**<br>[MeridianPanel.tsx](../../../src/components/panels/MeridianPanel.tsx) / [cultivation.css](../../../src/styles/scenes/cultivation.css) | V16 脉图；`.wd-meridian-canvas` 仅 380px 限高且叠米白半透遮罩压暗背景；桌面左右仍有 `.wd-rail-card` 白卡 | **A · 活景破框** | 放开脉图纵向画幅至 62%+；撤 `.wd-rail-card` 改透明卷边穴位索引；点穴才在底部/右案展开单层冲穴条 | `summit/meridian.webp` + `summit/pine.webp` | **P1** |
| **05** | **归山 · 出关聚宝仪与账簿**<br>[OfflineBriefingModal.tsx](../../../src/components/modals/OfflineBriefingModal.tsx) / [homecoming.css](../../../src/styles/scenes/homecoming.css) | **V16 标杆样本**：主归山仪已全幅无白盒（`data-panoramic="true"`）；仅翻面后的归山账簿行 `.wd-homecoming-ledger-row` 仍为圆角独立卡片 | **A（归山仪）+ C（账簿翻面）** | 归山仪**零改动保持标杆**；仅把翻面账簿升级为 `data-surface="book"` 细墨线清单（去逐行卡片框） | `summit/pine(-portrait).webp` + `mountain/buildings/coffer_vessel.webp` | **P2** |
| **06** | **器阵 · 藏剑阁**<br>[GearPanel.tsx](../../../src/components/panels/GearPanel.tsx) / [Stage.tsx](../../../src/components/relic/Stage.tsx) / [InvestmentReading.tsx](../../../src/components/relic/InvestmentReading.tsx) | V16 主阁悬剑台已较清爽（底图 `opacity: 0.92`），但顶部有硬横缝、桌面左右 `.wd-armory-rail-card` 占 45% 宽；且切「功法秘籍」或 `libraryOpen` 会实时回落 [GearPanel.tsx:973](../../../src/components/panels/GearPanel.tsx#L973) 旧 `data-ui="v15"` + `SceneFrame`（`relic/*` 尚留 4 `<details>` / 2 `<select>`） | **A（常态展台）+ B（对比/推演）+ C（功法秘籍）** | 透天去顶缝；桌面无对比时右案还景，左槽改无外阴影嵌玉架；将功法秘籍与图录迁入 V16 `data-surface="book"` 并彻底拔除 `GearPanel.tsx:974` `<SceneFrame>` | `scene-gear(-p).webp` + `summit/gear.webp` + `weapons/*.webp` + `unified/relic/*.webp` | **P0** |
| **07** | **器阵 · 星宫请星台与护道名册**<br>[StarCallAltar.tsx](../../../src/components/panels/star/StarCallAltar.tsx) / [StarGuardianRoster.tsx](../../../src/components/panels/star/StarGuardianRoster.tsx) / [StarReflectionHall.tsx](../../../src/components/panels/star/StarReflectionHall.tsx) | **请星台**（`moonPool.css`）已是 A 类夜空标杆；但**护道名册**用卡片格、**映星台**堆叠 12 处 `.wd-subhall-card`/`.wd-subhall-row` 且错用 `scene-alchemy-p.webp` | **A（请星台）+ C（护道名册/映星台）** | 请星台仅补透天去顶缝；护道名册与映星台换正 `spirit/sky(-p).webp` 并切为 `data-surface="book"` 单卷典籍，拆除 12 处嵌套白卡 | `exploration/star(-p).webp`、`star/pool_{standard,factions,venerable}.webp`、`spirit/sky(-p).webp`、`guardians/*.webp`（15 人） | **P1** |
| **08** | **器阵 · 铸剑台**<br>[ForgeHallPanel.tsx](../../../src/components/panels/ForgeHallPanel.tsx) / [armory.css](../../../src/styles/scenes/armory.css) | V16 内嵌卡片重灾区：5+ 张 `.wd-subhall-card` 套 `.wd-subhall-hero-box` / `.wd-subhall-row`；底图错用 `scene-alchemy-p.webp` 且压至 0.36；**暗金炉主图藏在 `.wd-scroll-left`（手机 `<1024px` 完全隐藏！）** | **B · 器物减重** | 彻底拆除 `.wd-subhall-card` 嵌套；将暗金炉主图迁入中轴无框展台（手机/桌面双端可见）+ 下半屏单层炼魄/平锻对照区；恢复底图至 0.90 透度 | `scene-gear(-p).webp` + `exploration/kiln(-p).webp` + `unified/building/bagua_furnace.webp` + `mountain/buildings/forge_terrace.webp` | **P0** |
| **09** | **器阵 · 铭纹殿**<br>[RefiningPanel.tsx](../../../src/components/panels/RefiningPanel.tsx) / [armory.css](../../../src/styles/scenes/armory.css) | V16 内嵌卡片重灾区：**真正 3 层卡套卡**（`L222 .wd-subhall-card` → `L263` 待择 `.wd-subhall-card` → `.wd-subhall-grid-2` → `.wd-subhall-row`），承雷坛被关在 `.wd-subhall-hero-box` 白盒内，底图压至 0.36 | **B · 器物减重** | 拆掉 3 层嵌套白卡，承雷法宝+雷环直接悬浮于月雷夜台（上 45%）；引雷/洗练/器灵改檐下卷签，洗练词条单层左右直比 | `exploration/kiln(-p).webp` + `mountain/buildings/thunder_altar.webp` + `unified/refining/{silver,violet,karmic}.webp` | **P0** |
| **10** | **器阵 · 历世器录**<br>[AnnalsHallPanel.tsx](../../../src/components/panels/AnnalsHallPanel.tsx) / [armory.css](../../../src/styles/scenes/armory.css) | V16 内嵌卡片重灾区：**13 处** `.wd-subhall-card`/`.wd-subhall-row` 堆叠，且**兵刃主图与切换器藏在 `.wd-scroll-left`（手机端消失）**；底图错配 `scene-alchemy-p.webp` | **C · 典籍重构（禁强行去框）** | 拆除 13 处卡套卡，改用 `data-surface="book"` 单卷器传谱（手机顶置兵刃卷首，桌面左兵像右线装履历与契约节）；换正 `scene-gear(-p).webp` 淡景衬底 | `scene-gear(-p).webp` + `unified/relic/*.webp` | **P1** |
| **11** | **器阵 · 问道星盘**<br>[TalentsPanel.tsx](../../../src/components/panels/TalentsPanel.tsx) / [armory.css](../../../src/styles/scenes/armory.css) | V16 内嵌卡片：精致浑天仪与星轨被硬塞进 `.wd-subhall-chart-frame` 矩形暗盒，上方另压 1 张满按钮 `.wd-subhall-card`；底图错配 `scene-alchemy-p.webp` | **A · 活景破框** | 撤除顶部按钮白卡与星盘暗矩形盒；换正 `spirit/sky(-p).webp` 全幅铺屏，浑天仪/星轨直接悬空占屏 70%+，点星才出底部解签抽屉 | `spirit/sky(-p).webp` + `scene-astral(-p).webp` | **P0** |
| **12** | **仙山 · 仙山全景**<br>[ImmortalMountainMap.tsx](../../../src/components/mountain/ImmortalMountainMap.tsx) / [mountain.css](../../../src/styles/scenes/mountain.css) | V16 活景健康度高；仅顶部受 `SkyHud` 硬横缝切割，且 `.im-chip-btn` / `.im-plaque` 为标准圆角白方块 | **A · 活景破框（轻修）** | 随全站透天壳去顶缝；`.im-plaque` 改窄卷木匾（切角+细金底线），缩放/高度键改轻半透玉印 | `mountain/panorama.webp` + `mountain/buildings/*.webp`（12 建筑+云雾） | **P1** |
| **13** | **山河 · 山河主域与九州山河图**<br>[WorldJourneys.tsx](../../../src/components/shell/WorldJourneys.tsx) / [WorldScroll.tsx](../../../src/components/world/WorldScroll.tsx) / [world.css](../../../src/styles/scenes/world.css) | **网页博客卡片墙重灾区**：`WorldJourneys` 用 `.wd-world-grid` 排 5 张 16:9 封面图白卡片 + 桌面左右双白墙，底图 `scene-sanctuary.webp` 压至 0.34 不可见；`WorldScroll` 舆图本身已是活景 | **A · 活景破框** | **彻底拆除 `.wd-world-grid` 网页卡片墙与双侧白墙**；改实景山水铺屏（0.95 透度）+ 5 处具象地标浮标直入；`WorldScroll` 去旧 `wm-heading` 灰顶条 | `scene-sanctuary(-p).webp` + `mountain/world/{world_boss,arena,school,karma}.webp` + `weapons/sword.webp` | **P0** |
| **14** | **山河 · 天骄论道台**<br>[ArenaPanel.tsx](../../../src/components/panels/ArenaPanel.tsx) / [world.css](../../../src/styles/scenes/world.css) | V16 内嵌卡片：4 张 `.wd-scene-card` 纵向堆叠，内套 `.wd-arena-roster-row` 与 `.wd-arena-step-card`；底图压至 0.34 | **B · 器物减重** | 拆掉外层卡片，上半幅做擂台对峙展台（对手境界/威胁/连胜契约一目了然），三榜名册改单层卷边列表/抽屉 | `mountain/world/arena.webp` + `scene-sanctuary(-p).webp` | **P1** |
| **15** | **山河 · 天下名门**<br>[SchoolPanel.tsx](../../../src/components/panels/SchoolPanel.tsx) / [world.css](../../../src/styles/scenes/world.css) | V16 内嵌卡片：12 处 `.wd-scene-card`/`.wd-school-plaque`/`.wd-school-trial-card` 叠层；门派选择与历练清单均在白卡内 | **B（门派山门）+ C（历练/阶梯）** | 拆外层 `.wd-scene-card`，未拜师态以实景宗门匾额廊展示；已拜师态改单卷师门玉牒（`data-surface="book"`）列职阶与试炼 | `mountain/world/school.webp` + `scene-sanctuary(-p).webp` | **P2** |
| **16** | **仙山 · 五方洞府**<br>[CavePanel.tsx](../../../src/components/panels/CavePanel.tsx) / [life.css](../../../src/styles/scenes/life.css) | V16 内嵌卡片重灾区：5 张 `.wd-life-card` 夹死核心五行阵盘；黑底厚边 `.cave-board` 与周围白卡片割裂；新图 `scene-cave-p.webp` 被压至 0.34 | **A · 活景破框（沙盘型）** | 拆掉棋盘上下所有 `.wd-life-card`；恢复 `scene-cave(-p).webp` 天井实景（0.92 透度）；阵盘居中占 62%+ 改青石玉台边缘；建造栏退到点空地浮出底部浮带 | `scene-cave(-p).webp` + `summit/cave.webp` + `unified/building/*.webp`（20 建筑）+ `unified/herb/*.webp`（19 灵草） | **P0** |
| **17** | **仙山 · 控火丹房**<br>[AlchemyPanel.tsx](../../../src/components/panels/AlchemyPanel.tsx) / [life.css](../../../src/styles/scenes/life.css) | V16 内嵌卡片重灾区：4 张 `.wd-life-card` + 右侧 `JadeLedger` 实底卡片，把 `BronzeFurnace` 困在中间白框里的 236px 黑圆框内；新图 `scene-alchemy-p.webp` 被压至 0.34 | **A · 活景破框** | 拆掉全部 4 张 `.wd-life-card`；`scene-alchemy(-p).webp` 满幅透出 + 铜鼎居中占中轴 60%+；火候/金窗/用料紧贴鼎座，丹方/试药/吃丹/托付退为鼎侧玉签 | `scene-alchemy(-p).webp` + `spirit/ding.webp` + `unified/pill/*.webp` + `unified/herb/*.webp` | **P0** |
| **18** | **仙山 · 万宝仙坊**<br>[MarketPanel.tsx](../../../src/components/panels/MarketPanel.tsx) / [market.css](../../../src/styles/scenes/market.css) | **旧 `SceneFrame` 暗壳残留 + 双份底图叠加**（`App.tsx` 排除 `market` 回落 `v15`；`SceneFrame` 与内层 `.wd-market-backdrop` 重复渲染 `scene-market-p.webp`，再被 96% 不透明 `.hall-body` 圆角白盒盖死） | **B · 器物减重（货架柜台型）** | **拔除 `<SceneFrame>` 并入 `isV16Domain`（消除双底图）**；释放上 35% 临水灯市新画（0.95 透度）；拆 `.hall-body` 大白盒，常市/鬼市/雅集改檐下木匾 + 下方单层博古多宝格货架 | `scene-market(-p).webp` + `portraits/yunxiu.webp` / `lantern-keeper.webp` + `unified/curio/*.webp` | **P0** |
| **19** | **仙山 · 历世图鉴**<br>[CodexPanel.tsx](../../../src/components/panels/CodexPanel.tsx) / [codex.css](../../../src/styles/scenes/codex.css) | **旧 `SceneFrame` 暗壳残留**；内层叠 `.codex-topbar` + `.wd-codex-search-bar` + `.scene-library` 再套 `.wd-codex-list > li`（典型 3 层 SaaS 列表） | **C · 典籍重构（禁强行去框）** | **拔除 `<SceneFrame>` 并入 `isV16Domain`**；合并三层顶条，整屏重做为 `data-surface="book"` 线装万象仙录（卷签分卷 + 嵌木博古格 + 细墨线条目 + 翻面朱批冷知识） | `scene-sanctuary(-p).webp`（轻衬底）+ `unified/{curio,herb,relic,pill}/*.webp` | **P0** |
| **20A** | **仙山 · 化身崖（分身派遣）**<br>[ClonePanel.tsx](../../../src/components/panels/ClonePanel.tsx) / [clones.css](../../../src/styles/scenes/clones.css) | **旧 `SceneFrame` 暗壳残留 + 双重标题栏**（`SceneFrame`「元婴分身」+ 内层 `SceneSeal`「化身崖」）；`.wd-clones-section` 大白盒套 `.wd-clone-card` | **B · 器物减重** | **拔除 `<SceneFrame>` 并入 `isV16Domain`**（消除双头）；撤 `.wd-clones-section` 外框，3 席分身蒲团直接坐落云崖底景上，山外来信以悬空信签触发 | `mountain/buildings/clone_cliff.webp` + `scene-sanctuary(-p).webp` | **P1** |
| **20B** | **仙山 · 开宗立派（含宗战）**<br>[SectPanel.tsx](../../../src/components/panels/SectPanel.tsx) / [sect.css](../../../src/styles/scenes/sect.css) | **旧 `SceneFrame` 暗壳残留**（2 处 `SceneFrame`）；加载旧 `sectPanel.css`；`SpiritVeinMap` 灵脉图被暗壳裁切，建宗态为孤立圆角白表单 | **A（灵脉山门图）+ C（弟子/建宗卷）** | **拔除 `<SceneFrame>` 并入 `isV16Domain`**；让 `SpiritVeinMap` 透天满幅，建宗表单与弟子堂收为 `data-surface="book"` 卷轴抽屉；彻底退场 `sectPanel.css` | `mountain/buildings/sect_hall.webp` + `scene-sanctuary(-p).webp` | **P1** |
| **21A** | **仙山 · 天道法则**<br>[LawsPanel.tsx](../../../src/components/panels/LawsPanel.tsx) / [laws.css](../../../src/styles/scenes/laws.css) | **旧 `SceneFrame` 暗壳残留**；`LawSky` 星图被暗壳压缩，下方 `.wd-law-reading` 为独立大圆角白卡片 | **A · 活景破框（星穹画布型）** | **拔除 `<SceneFrame>` 并入 `isV16Domain`**；铺满 `scene-astral(-p).webp` 月下星穹，`LawSky` 占上 68%，下方改无外框透明柔雾解签条 | `scene-astral(-p).webp` + `mountain/buildings/law_observatory.webp` | **P0** |
| **21B** | **渡口 · 兵解轮回与九霄飞升**<br>[PrestigePanel.tsx](../../../src/components/panels/PrestigePanel.tsx) / [AscensionScene.tsx](../../../src/components/panels/AscensionScene.tsx) / [prestige.css](../../../src/styles/scenes/prestige.css) | **旧 `SceneFrame` 暗壳残留**（各 1 处）；本身已有 `FerryStage` 渡口画卷与 `SkyGate` 天门画卷，但被旧黑漆顶栏破坏沉浸，且内页叠 `.wd-prestige-card` | **A（渡口/天门仪式）+ C（道果/传承卷）** | **拔除 `<SceneFrame>` 并入 `isV16Domain`**；渡口与天门全幅透天，轮回明细/传承选择/仙阶采用 `data-surface="book"` 卷轴呈现，保留不可逆确认护栏 | `exploration/ferry(-p).webp` + `mountain/buildings/rebirth_gate.webp` + `summit/heaven.webp` | **P1** |
| **22A** | **山河 · 镇世碑（世界首领）**<br>[WorldBossStage.tsx](../../../src/components/worldBoss/WorldBossStage.tsx) / [worldBoss.css](../../../src/styles/scenes/worldBoss.css) | **旧 `SceneFrame` 暗壳残留**（行 598）且引入旧 `worldBoss.css`（7 条 `!important`）；五尊首领排成 `.wb-boss-rail` 卡片 + `.wb-altar-stage` 大圆角白盒套 3 格统计卡 + 里程碑白卡 | **B · 器物减重（碑前祭坛型）** | **拔除 `<SceneFrame>` 迁入全屏 V16 宿主**；去 `.wb-altar-stage` 与 `.wb-stat-chip` 多层白盒，首领立绘+石碑居中压阵，5 王切换改为顶部紧凑石碑印签，扫荡/珍宝阁进 `P06` | `enemies/bosses/*(-enraged).webp`（15 妖王）+ `mountain/world/world_boss.webp` + `summit/storm.webp` | **P1** |
| **22B** | **山河 · 问剑牌局**<br>[SwordDeck.tsx](../../../src/components/swordDeck/SwordDeck.tsx) / [swordDeck.css](../../../src/styles/scenes/swordDeck.css) | 已有独立寒潭深境与牌桌，相对最不显网页味；仅抽屉内 `.sd-pages > button` 与 `.sd-forms` 仍为标准白盒按钮 | **A · 活景牌桌（微修）** | 保持寒潭牌桌本体不动；行装/复盘抽屉切换为 `data-surface="book"` 细墨线排版，保留全部 `draft-*` 7 锚点 | `exploration/tomb(-p).webp` + `exploration/pool(-p).webp` + `weapons/sword.webp` | **P2** |
| **22C** | **全局 · 存档与声画设置**<br>[SaveModal.tsx](../../../src/components/modals/SaveModal.tsx) / [settings.css](../../../src/styles/scenes/settings.css) | V16 `SilkScroll` 弹窗内叠了 **21 处** `.wd-settings-card` + `.wd-settings-tabs` 灰色分段胶囊槽 + `.wd-cloud-record` 嵌套白卡（典型后台设置页） | **C · 典籍重构（禁强行去框）** | **绝不去结构化**；撤除 21 处嵌套白盒，改用 `data-surface="book"` 单卷三签（云存档/声画/本地）线装分节簿，保留全部原生输入/文件/滑杆无障碍语义与云恢复原子性 | 无背景大画（纯暖宣玉匣书卷排版） | **P0** |

> **分类汇总统计（25 个真实可达面覆盖 22 屏）**：
> - **纯 A 类（活景破框）**：7 处（01 塔前、03 坐禅、04 经脉、11 问道星盘、12 仙山、13 山河主域、16 洞府、17 丹房、21A 法则、22B 剑匣 — 合计 **10 处**，其中 05/06/07/20B/21B 为主景 A + 副卷 B/C 复合）
> - **纯 B 类（器物减重）**：6 处（02 败报与心镜、08 铸剑台、09 铭纹殿、14 论道台、18 万宝仙坊、20A 化身崖、22A 镇世碑 — 合计 **7 处**）
> - **纯 C 类（典籍书卷重构，严禁强行去框）**：4 处核心（10 历世器录、19 历世图鉴、22C 存档设置、07 护道名册/映星台）+ 全部 `P07` 账本/归山翻面/师门历练/宗门弟子卷
> - **旧 `SceneFrame` 拔除清单（共 8 处生产入口 + 1 处死分支）**：`MarketPanel`、`CodexPanel`、`ClonePanel`、`SectPanel`、`PrestigePanel`、`AscensionScene`、`LawsPanel`、`WorldBossStage`（外加 `CultivationDuel` 4 处战台套壳收口为 V16 实战壳，及清理 `GearPanel.tsx:974` 废弃旧分支）。

---

## 二、首批 P0 最高杠杆破框样板蓝图（锁定 8 组核心改造）

以下 8 组 P0 改造精准覆盖**玩家 85% 停留时长**与**面板化体感最强的全部源头**，每组均锁定：前后双端线框、保留回调/`K`契约/`data-testid` 站位、以及可机器验收的硬指标。

---

### P0-1 · 全局透天壳层（`SkyHud` 通顶）& 4 大样板间最后 10% 破框
- **覆盖文件**：`src/styles/system/{tokens,base,primitives}.css`、`src/styles/scenes/{tower,cultivation,armory}.css`、`src/App.tsx`（壳层背景槽）、`TowerThreshold.tsx`、`CultivationHub.tsx`、`Stage.tsx`
- **前后结构对比**：
```text
【改造前 · 390×844】                       【改造后 · 390×844】
  0 +===[ 实色雾青顶栏 SkyHud ]===+ 72       0 +--- 远山/松梢/月云直通 y=0 ---+
    |===== 硬横缝（overflow:clip）=====|       |  [境·气] [石·留] [缺]  [信][设] |  ← 仅天雾渐隐，玉片去厚影
 72 | [P03 白框]                [图] |      72 | 演武·登塔 v              [塔图] |  ← 去厚框，微雾+底金线
    |          浮岛塔门              |         |                                |
    |    +------------------+        |         |           浮岛塔门             |
    |    |  [白框关号牌]    |        |         |          青峰域 · 1-1          |  ← 无框柔雾托字 + 细底线
    |    +------------------+        |         |      [盆剪影]      [心镜剪影]   |  ← 撤白方块，留实物+短铭
700 | [配置]  [连闯·实耗]   [整备]   |     700 | [配置]    [连闯·实耗]    [整备] |
780 +===[ 实底渐白底栏 Dock ]===+ 844     780 +--- 底雾渐隐接五域玉签 ---+ 844

【改造前 · 1280×800】                      【改造后 · 1280×800】
+---------+----------------+---------+     +---------+---------------------+----+
| [白卡墙] |  中间被夹窄景  | [白卡墙] |  →  | 轻悬导  |   完整横幅山水画卷  | 需 |
| 256px   |    704px       | 320px   |     | (无白盒)|  (平时 data-desk=   | 查 |
| 实底卡  |                | 实底卡  |     |         |   empty 全幅还景)   | 滑 |
+---------+----------------+---------+     +---------+---------------------+ 出 |
```
- **一线保留 / 二线退居**：`P01` 仍保留 3 常驻（境气、灵石与留款、条件器魄）+ ≤1 动态缺口 + 信/设；桌面右案默认空置还景，仅点开“明细/推演/配置”时滑出 `P07`。
- **必守契约与锚点**：`K01–K10`、`K17`、`K26`；保留 `v15-motion-mode`、`v15-home`、`wallet-core-item`、`wallet-gap`、`wallet-detail`、`defeat-diagnosis`、`practice-entry`、`investment-open`、`investment-level-*`、`first-bond`、`first-bond-confirm`。
- **可验收硬指标**：
  - `SkyHud` 下方 **0 px 硬色差横缝**（背景图 `boundingClientRect().top === 0`）；
  - 塔前/坐禅/请星台首屏不透明信息卡片数 **= 0**，舞台遮挡率 **≤16%**（390×844）；
  - 1280×800 塔前与坐禅默认态无右侧白底栏，横幅景物裸露宽 **≥78%**。

---

### P0-2 · 控火丹房（`AlchemyPanel` → A 类活景器物屏）
- **覆盖文件**：`src/components/panels/AlchemyPanel.tsx`、`src/styles/scenes/life.css`
- **前后结构对比**：
```text
【改造前 · 390×844（4 张 .wd-life-card）】    【改造后 · 390×844（A 类炉台活景）】
  0 +--- SkyHud 硬横缝 ---+ 72                0 +--- scene-alchemy-p.webp 直通顶 ---+
 72 | P03 控火丹房  [神识][丹毒] |           72 | < 仙山  控火丹房     神识·丹毒(轻签) |
132 | +----------------------+ |            124 |       [当前丹方 v]  药效一行短读     | ← 无外盒，底细金线
    | | 卡片1: 丹方名+药效    | |            168 |                                     |
    | +----------------------+ |                |       [异火]  铜鼎 spirit/ding [战备]|
    | +----------------------+ |                |            ┌─────────────┐           | ← 鼎占中轴 60%+，
    | | 卡片2: 236px黑框铜鼎  | |                |            │ (炉心压炉)  │           |   无白盒无黑方底
    | |  火候胶囊 + 温轨 +    | |                |            └─────────────┘           |
    | |  材料按钮             | |            508 |   ═══金窗炉温细轨═══  文｜武｜魔     | ← 紧贴鼎座单行
    | +----------------------+ |            568 |   青灵草 12/2 · 朱果 4/1  [查看出处] | ← 单行无框药材读数
    | +----------------------+ |            628 | [丹方] [试药] [吃丹] [托炉玉符] [炉务]| ← 紧凑玉签一排
    | | 卡片3: 5个等权工具钮  | |            700 |          [ 投药开炉 / 压炉 ]         | ← 唯一 P05 主键
    | +----------------------+ |            780 +----------- P02 五域底栏 -----------+
```
- **桌面 `1280×800`**：中景满幅 `scene-alchemy.webp`（`opacity: 0.94`）+ 居中铜鼎；左列仅放透明无框炉旁器用入口（丹方/试药/吃丹/托炉/查料）；右侧平时收起还景，仅在点开丹方/药效明细时展开 `P07`。
- **必守契约与回调**：保留 `craftPillNow`、`suppressFurnaceWithSpirit`、`setFireMode`、`setSpiritFire`、`WarmOrder`（`duty-alchemy` 及其 `preview/cost/confirm/cancel/result` 锚点）、`data-guide="furnace" / "furnace-start" / "furnace-suppress"`、`data-tutorial="light-kiln" / "press-kiln"`、`K13`（废丹与掌天瓶守恒）、`K21`（续炉授权与投药分时）。
- **可验收硬指标**：
  - 首屏 `.wd-life-card` 数量 **0**；
  - `scene-alchemy(-p).webp` 实测渲染 `opacity ≥ 0.88`，铜鼎与炉房景物可见裸露面积 **≥60%**；
  - 压炉热区 ≥72×72，金窗在 `prefers-reduced-motion` 下保持清晰静态段标与数值。

---

### P0-3 · 五方洞府（`CavePanel` → A 类活景沙盘屏）
- **覆盖文件**：`src/components/panels/CavePanel.tsx`、`src/styles/scenes/life.css`
- **前后结构对比**：
```text
【改造前 · 390×844（5 张 .wd-life-card）】    【改造后 · 390×844（A 类沙盘活景）】
 72 | P03 五方洞府  [产出标签] |              72 | < 仙山  五方洞府   [灵气/草速微读]  |
132 | +----------------------+ |             120 |                                     |
    | | 卡片1: 游园/建造/研阵 | |                |    ┌───┬───┬───┬───┬───┐  (青石玉台) |
    | | 按钮组 + 照图补阵     | |                |    │水 │田 │丹 │剑 │蒲 │  scene-cave | ← 阵盘居中占 62%+，
    | +----------------------+ |                |    ├───┼───┼───┼───┼───┤  天井实景透 |   去外层白卡与黑厚框
    | +----------------------+ |                |    │   │ 生克连线 SVG  │  在四周     |
    | | 卡片2: 黑底厚框阵盘   | |                |    └───┴───┴───┴───┴───┘            |
    | +----------------------+ |             588 |   [游园·收田]  [布阵·点格建造] [阵图] | ← 轻量底签，不压盘
    | +----------------------+ |             648 |   P04 当前成阵 / 熟田提示 / 盘角[补阵符]|
    | | 卡片3: 建筑/灵草长表  | |             700 |   (点空地才浮出 P06 底部半抽屉选建筑) |
    | +----------------------+ |             780 +----------- P02 五域底栏 -----------+
```
- **桌面 `1280×800`**：阵盘置中放大至 `min(540px, 66dvh)`，左侧无白卡悬放“游园/布阵/研阵”3 枚玉签与当前成阵列表，右侧仅在选中某格（看灵田进度/升级/拆除/摆建筑）时滑出该格 `P07` 操作案台。
- **必守契约与回调**：完整保留拖拽 `pointer` 链、地眼 `leylineMap`、五行生克连线 SVG、洞天核 `placePocketCore`、灵田播种/收获/留养/灌灵、`LivingFormation` 塔防入口、`DutyButton`（`duty-cave` 5 态锚点，`K22` 照图补阵不吞保护田与差一石拒绝）。
- **可验收硬指标**：
  - 首屏 `.wd-life-card` 数量 **0**；
  - 阵盘+周边天井景物面积占比 **≥64%**；
  - 点空地到落建 ≤2 击，点熟田收草 1 击，拖拽与点选零误触。

---

### P0-4 · 铸剑台与铭纹殿（`ForgeHallPanel` + `RefiningPanel` → B 类器物抉择屏）
- **覆盖文件**：`src/components/panels/ForgeHallPanel.tsx`、`src/components/panels/RefiningPanel.tsx`、`src/styles/scenes/armory.css`
- **前后结构对比（以铭纹殿 390×844 为例，铸剑台同构）**：
```text
【改造前 · 390×844（3 层嵌套白卡）】          【改造后 · 390×844（B 类器物展台）】
 72 | P03 藏剑阁·铭纹  [请星台] |             72 | P03 藏剑阁·铭纹            [请星台] |
128 | +------------------------+ |           116 |   引雷淬纹 ｜ 词条洗练 ｜ 器灵共鸣   | ← 细底线卷签，无白盒
    | | 卡1: 标签+2钮+3选胶囊  | |           160 |         (scene-gear / kiln 实景)    |
    | +------------------------+ |               |           ╭───雷纹光环───╮          | ← 上半屏 42% 无框
    | +------------------------+ |               |           │   承雷法宝   │ [换兵]   |   实物展台，去白盒
    | | 卡2:                   | |               |           ╰──────────────╯          |
    | |  +------------------+  | |               |        流霜剑 · 银霄雷 ×1.4        |
    | |  | 卡内盒: 承雷坛   |  | |           456 | ───────── 细墨分界线 ─────────      |
    | |  +------------------+  | |               | 旧词条: 剑伤+12% [锁] ｜ 新: 暴击+9% | ← 下半屏单层得失
    | |  大段富文本说明         | |               |   (明标失去项，零嵌套行卡)           |   对照，无白卡套白卡
    | |  [换件] [引雷淬宝]     | |           644 | P04 耗 240 灵石 或 12 业障 (余 800) |
    | +------------------------+ |           700 | [雷劫档]   [ 引雷淬宝 / 确认洗练 ]  | ← 唯一 P05 主键
```
- **桌面 `1280×800`**：左半幅 52% 全幅器物展台（暗金炉/承雷坛直立景中），右半幅 44% 单层无外阴影半透案台承载炉务操作、词条对比与 `previewOriginalAction23 → commitOriginalAction23` 回执。
- **必守契约与回调**：`ForgeHallPanel` 保留 `dissolveIdleMinorRelics`、`previewOriginalAction23`/`commitOriginalAction23`（`reclaim` / `smith`）、`K03`/`K14`/`K23`；`RefiningPanel` 保留 `beginRefinement`、雷劫档 `refining:tiers`、十二铭文 `refining:affixes`（护住 05 §2.4 路由回归）、双词条锁定 `canLockAffix` 与待择 `pendingRelicRoll`（明列得/失，守 B3-03 红线）、器灵共鸣。
- **可验收硬指标**：
  - 卡片嵌套深度 **≤1**（原为 3），`.wd-subhall-card` / `.wd-subhall-hero-box` 清零；
  - 换正专属美术：`ForgeHallPanel` 用 `scene-gear(-p).webp` + `bagua_furnace.webp`，`RefiningPanel` 用 `exploration/kiln(-p).webp` + `refining/{silver,violet,karmic}.webp`，底图 `opacity ≥ 0.85`。

---

### P0-5 · 山河主域（`WorldJourneys` → A 类活景地标屏）
- **覆盖文件**：`src/components/shell/WorldJourneys.tsx`、`src/styles/scenes/world.css`
- **前后结构对比**：
```text
【改造前 · 390×844（2×2 博客卡片墙）】        【改造后 · 390×844（A 类实景地标）】
 72 | P03 山河      [山河图][图录] |           72 | P03 山河             [山河图][图录] |
132 | +--------------------------+ |          120 |      (scene-sanctuary-p 全幅实景)   |
    | | [16:9 封面图]            | |              |               ★ 镇世碑              |
    | | 镇世碑 · 世界首领  [前往] | |              |          [world_boss.webp]          |
    | | 用讨伐令挑战首领…        | |              |   ★ 问剑牌局            ★ 天下名门   |
    | +--------------------------+ |              |  [古剑立景]             [school.webp] | ← 5 处实景浮标按
    | +--------------------------+ |              |               ★ 天骄论道台           |   地形落位，去全部
    | | [16:9 封面图]            | |              |             [arena.webp]            |   16:9 博客大白卡
    | | 问剑牌局           [前往] | |              |         ◌ 五处因果秘境 (雾锁条件)    |
    | +--------------------------+ |          644 | P04 {选中未开地标条件 / 当前去处简述} |
    | (继续往下滚 3 张同款博客卡)  |          700 |          [ 展九州山河图 ] (次级)     |
```
- **桌面 `1280×800`**：彻底废除左右两块 `.wd-scene-card` + `JadeLedger` 白墙，全幅 `1280×800` 铺满 `scene-sanctuary.webp` 横幅山河画卷，5 座具象地标沿山脉/水路横卷自然排布，悬停/聚焦于底部轻浮 1 行简介，1 击直入。
- **必守契约与回调**：保留 `data-world-card="world_boss" / "sword_deck" / "arena" / "school" / "karma"`（`App.tsx:371` 镇世碑退出归焦依赖 `[data-world-card="world_boss"]`！）、`data-disclosure-state`、未开地标不产生误入、所有地标按钮命中区 ≥48×48、支持键盘 Tab 与 Enter 直达、`K20`（常开游乐不扣底薪）。
- **可验收硬指标**：
  - `.wd-world-grid` 与 `.wd-world-card` 数量 **= 0**；
  - 实景山水底图可见裸露面积 **≥65%**（390×844 与 1280×800 双端）；
  - 首屏 0 滚动即可同时看见全部已披露地标（至多 5 处）。

---

### P0-6 · 万宝仙坊（`MarketPanel` → B 类货架柜台屏 + 拔除旧 `SceneFrame`）
- **覆盖文件**：`src/App.tsx`（`market` 纳入 `isV16Domain`）、`src/components/panels/MarketPanel.tsx`、`src/components/panels/market/{CommonMarket,NightMarket,Gathering}.tsx`、`src/styles/scenes/market.css`
- **前后结构对比**：
```text
【改造前 · 390×844（SceneFrame 套巨框）】     【改造后 · 390×844（水街檐廊+博古架）】
  0 +===[旧黑漆 SceneFrame 顶栏]===+ 56       0 +--- scene-market-p.webp 直通 y=0 ---+
 56 | +--------------------------+ |         72 | < 仙山 万宝仙坊  [掌眼乘局] [择宝]  |
    | | 卡片1: [常市][鬼市][雅集] | |        120 |      (临水灯市檐廊 · 实景净露 32%)  |
    | +--------------------------+ |            |         [掌柜立绘侧影 / 檐灯]       |
    | +--------------------------+ |        310 | ═══ 常市 ｜ 夜渡鬼市 ｜ 雅集换宝 ═══ | ← 檐下木匾切换
    | | 卡片2 (.hall-body 96%白) | |        356 | ┌───────┬───────┬───────┐           |
    | |  +--------------------+  | |            | │物格P08│物格P08│物格P08│ (嵌木博古格)| ← 去 .hall-body
    | |  | 嵌套商品卡片列表    |  | |            | │ 80石  │ 120石 │[已罄] │           |   外框，直接单层
    | |  +--------------------+  | |            | ├───────┼───────┼───────┤           |   多宝格货架
    | |  (底图几乎全被盖死)      | |        680 |   [ 免费刷新 / 耗石刷新·明价 ]       |
    | +--------------------------+ |        780 +----------- P02 五域底栏 -----------+
```
- **桌面 `1280×800`**：左侧 38% 呈现临水灯市实景 + 掌柜语录 + 掌眼乘局入口，右侧 62% 呈现宽幅单层木格货架（鬼市态切墨玉暗木材质 `--wd-plinth-veil` 衬托幽灯氛围）。
- **必守契约与回调**：保留 `market-stop-{common,night,gathering}` 键盘方向键切换、`data-market-tab`、`data-guide="market-night" / "market-gathering" / "market-appraisal"`、`shell:curated` 择宝入口、`K14`（满阶/唯一物拦截不扣石）、免费刷新与付费刷新严格分键（守 B1-03）。
- **可验收硬指标**：
  - `MarketPanel` 下 `<SceneFrame>` **= 0**，`data-ui="v16"` 直挂主壳；
  - 临水灯市 `scene-market(-p).webp` 上沿净露区 **≥30%** 且 `opacity ≥ 0.90`；
  - 商品货架嵌套深度 **≤1**（废除 `.hall-body` 包裹卡片）。

---

### P0-7 · 问道星盘与天道法则（`TalentsPanel` + `LawsPanel` → A 类星穹画布屏）
- **覆盖文件**：`src/App.tsx`（`laws` 纳入 `isV16Domain`）、`src/components/panels/TalentsPanel.tsx`、`src/components/panels/LawsPanel.tsx`、`src/styles/scenes/armory.css`、`src/styles/scenes/laws.css`
- **前后结构对比**：
```text
【改造前 · 390×844（卡片压星盘）】           【改造后 · 390×844（A 类全幅星穹）】
 72 | P03 星宫·星盘 / 旧SceneFrame |         72 | P03 星宫·星盘  悟道3 · 神识420 [洗点]| ← 无外盒轻读数
128 | +--------------------------+ |        116 |      (spirit/sky-p / scene-astral-p |
    | | 顶卡: 6枚胶囊+按钮堆叠    | |            |       深蓝月云全幅直通顶底)          |
    | +--------------------------+ |            |              ╭─星轨─╮               |
    | +--------------------------+ |            |             ╱  浑天仪  ╲             | ← 星盘/LawSky 裸露
    | | 暗矩形框 .chart-frame    | |            |            │   / 星图  │              |   占画布 68%+，
    | |   (浑天仪/LawSky 挤在内) | |            |             ╲  点选星宿 ╱             |   无外围矩形暗盒
    | +--------------------------+ |            |              ╰────────╯               |
    | +--------------------------+ |        604 |   ── 选中法则/星宿一行柔雾解签 ──     | ← 细金顶线+透底
    | | 法则解签独立大白卡        | |        700 |  [星图道心]  [ 燃念悟道 / 织入法则 ]  | ← 唯一 P05 主键
```
- **桌面 `1280×800`**：星穹全幅满屏，左侧/中央呈完整浑天仪 + 展开星轨（或 `LawSky` 星穹），右侧仅在选中具体星宿或法则时浮出轻烟书卷解签栏（`P07`），不破坏深空沉浸。
- **必守契约与回调**：`TalentsPanel` 保留 `handleEnlighten`、`data-guide="talent-enlighten"`、`talents:dust`、`talents:presets`、`talents:respec`、`StarObservatory`、`ChartCompass`/`StarChart` 全部指针与键盘交互；`LawsPanel` 保留 `comprehendLaw`、`changeLaw`（满席替换明确先列被卸法则损失，守 K02/R08）、`data-law-open`、`data-replace-law`、`data-guide="law-essence" / "law-weave-*"`、证成真法提示与 `DaoGate`。
- **可验收硬指标**：
  - `LawsPanel` 拔除 `<SceneFrame>` 纳入 `isV16Domain`；
  - `TalentsPanel` 换正 `/art/spirit/sky(-p).webp`，`LawsPanel` 启用 `/art/scene-astral(-p).webp`；
  - 星盘/星图画布占比 **≥65%**，外围 `.wd-subhall-card` 数量 **= 0**。

---

### P0-8 · C 类游戏典籍书卷原语规范（`data-surface="book"`：图鉴、设置、器传、账本）
- **覆盖文件**：`src/styles/system/primitives.css`、`src/styles/scenes/{codex,settings}.css`、`src/components/panels/CodexPanel.tsx`、`src/components/modals/{SaveModal,CloudSealSection,PowerPwaSection}.tsx`、`src/components/panels/AnnalsHallPanel.tsx`
- **前后结构对比（以历世图鉴 390×844 与存档设置弹窗为例）**：
```text
【改造前 · SaaS 后台白卡套白卡】             【改造后 · 游戏线装书卷 data-surface="book"】
  0 +===[旧黑漆 SceneFrame]===+               0 +--- 宣纸底卷直通顶 (淡景衬边) ---+
 56 | +--------------------+  |              72 | ▣ 万象仙录    [共鸣印]   < 仙山   | ← 朱砂小印+双墨眉线
    | | 卡1: 3个白胶囊按钮  |  |             112 | ══ 仙录 ══╤ 博古架 ╤ 奇珍合炼 ════ | ← 书签式连贯卷签
    | +--------------------+  |             156 | [ 搜原名/别名… ] 百草·法宝·功法·奇遇 | ← 单行无外框检索
    | +--------------------+  |             200 | ────────── 渐隐细墨线 ──────────  |
    | | 卡2: 搜索白框       |  |                 | ┌───┬───┬───┬───┐ (微凹木匣嵌格)  |
    | +--------------------+  |                 | │草 │剑 │丹 │灰 │  未得灰像可读    | ← 0 层卡套卡！
    | +--------------------+  |                 | └───┴───┴───┴───┘                 |   单卷连续纸面
    | | 卡3: 巨大圆角白盒   |  |                 | ────────── 渐隐细墨线 ──────────  |
    | |  +--------------+  |  |                 | ▎青灵草 · 凡品      已录 · 去洞府  | ← 条目仅以细墨线
    | |  | 卡4: 列表项  |  |  |                 | ───────────────────────────────  |   与朱批竖线分隔
    | |  +--------------+  |  |                 | ▎星紫灵芝 · 灵品    传闻 · 未得    |
    | +--------------------+  |              780 +----------- P02 五域底栏 -----------+
```
- **必守契约与回调**：
  - `CodexPanel`：拔除 `<SceneFrame>` 纳入 `isV16Domain`；完整保留 `data-testid="codex-search-input"`、原名/别名搜索、已得/未得灰像可读（守 B2-S8/P24）、冷知识翻面、博古架槽位与奇珍合炼；
  - `SaveModal`：完整保留 [src/cloud/recovery.ts](../../../src/cloud/recovery.ts) 零改动承诺、云存档双档对比、导出/导入文本框与文件控件（`P09` 原生语义）、声印置顶第一行与 `prefers-reduced-motion` / 震屏开关；
  - `AnnalsHallPanel`：完整保留 `previewOriginalAction23`/`commitOriginalAction23`（`bind/switch/release/renew/lock/unlock/carry/uncarry/rename/consecrate`）。
- **可验收硬指标**：
  - `CodexPanel` / `SaveModal` / `AnnalsHallPanel` 内部**嵌套卡片深度 = 0（单层纸卷）**，阴影独立小卡片数 **= 0**；
  - 保留 100% 文本搜索、无障碍表单标签、对比度 ≥4.5:1 与强制色回退实边。

---

## 三、2 路 Antigravity 零冲突并行施工拆分建议（G4 施工包）

为让总导演拍板后**两条 Antigravity `/goal` 管线同时开工且合并零冲突**，以下按**文件集完全互斥（交集 = Ø）**切分为 `G4-A` 与 `G4-B`。

### 先行锁定的 4 项轻量只读 CSS Contract（两路开工前对齐，无需互相等待）

| 契约名 | 定义方 | 消费方 | Fallback 保障 |
|---|---|---|---|
| `data-surface="book"`（书卷排版属性） | G4-A（`primitives.css`） | G4-B（`AnnalsHallPanel`、`StarGuardianRoster`、`StarReflectionHall`、`SchoolPanel`） | 合并前 G4-B 视图仍由现有 `P06/P07` 正常渲染，合并后自动继承书卷眉线与细墨线 |
| `--wd-text-halo-light` / `--wd-text-halo-night` | G4-A（`tokens.css`） | G4-B（塔前/坐禅/丹房/洞府/山河/星盘无框文字托底） | G4-B 写法统一用 `var(--wd-text-halo-light, radial-gradient(...))` 自带兜底 |
| `--wd-hairline` / `--wd-edge-mist-top` / `--wd-edge-mist-bottom` | G4-A（`tokens.css`） | G4-B（全量场景去洗白幕与细墨分隔） | 同上，自带 CSS `var(..., fallback)` 兜底 |
| `data-inset="cabinet"`（`ObjectSlot` 嵌木格态） | G4-A（`primitives.css`） | G4-B（`GearPanel`、`RefiningPanel`、`CavePanel` 藏品格） | 无副作用可选属性，合并后自动激活嵌木微凹效果 |

---

### 施工包 G4-A · 透天壳层、C 类书卷原语、旧 `SceneFrame` 拔除 & M1 退场线
- **推荐分支**：`v16/g4a-shell-book-and-legacy-exit`
- **独占文件所有权（G4-B 严禁触碰）**：
  1. **系统层**：`src/App.tsx`、`src/mount.tsx`、`src/styles/system/{tokens,base,primitives,a11y}.css`、`src/components/system/**`
  2. **6 个旧 `SceneFrame` 面板 + 镇世碑 + 设置 + 剑匣**：
     - `src/components/panels/MarketPanel.tsx` + `src/components/panels/market/**` + `src/styles/scenes/market.css`
     - `src/components/panels/CodexPanel.tsx` + `src/styles/scenes/codex.css`
     - `src/components/panels/ClonePanel.tsx` + `src/styles/scenes/clones.css`
     - `src/components/panels/SectPanel.tsx` + `src/styles/scenes/sect.css`
     - `src/components/panels/PrestigePanel.tsx` + `src/components/panels/AscensionScene.tsx` + `src/styles/scenes/prestige.css`
     - `src/components/panels/LawsPanel.tsx` + `src/styles/scenes/laws.css`
     - `src/components/worldBoss/**` + `src/styles/scenes/worldBoss.css`
     - `src/components/modals/{SaveModal,CloudSealSection,PowerPwaSection,OfflineBriefingModal}.tsx` + `src/styles/scenes/{settings,homecoming}.css`
     - `src/components/swordDeck/**` + `src/styles/scenes/swordDeck.css`
     - `src/components/panels/CultivationDuel.tsx`
  3. **旧 CSS 退场对象（合拢末步）**：`src/components/shell/fiveDomains.css`、`src/styles/{afk-storybook,mobile-craft,wave1-polish,wave2-scenes,wave3-endgame}.css`、`src/components/panels/sectPanel.css`、`src/components/worldBoss/worldBoss.css`
- **核心里程碑**：
  - M1：修复 `base.css` 透天通底（去掉 `.wd-shell-main` 对背景的硬裁切，升级 `SkyHud` 为无界天雾），在 `tokens.css` / `primitives.css` 落入戒律 1–8 与 `data-surface="book"`；
  - M2：在 `App.tsx` 将 `market / codex / clones / sect / prestige / laws` 全部纳入 `isV16Domain`，逐一拔除 8 处 `<SceneFrame>` 暗壳（含 `WorldBossStage` 与 `AscensionScene`），按 P0-6、P0-7（法则）、P0-8（图鉴/设置）与 P1（化身崖/宗门/渡口/镇世碑）完成破框与书卷化；
  - M3（旧 M1 与惰性 `scene-*.css` 安全退场，详见下文四步门禁）：当全部主路由退出 `data-ui="v15"` 后，停止 `prefetch.ts` 对已迁域注入旧 `scene-*.css`（销账 M3 19 条），并卸载 `M1` 冲突表与旧 `SceneFrame` 强耦合样式，将全仓 `!important` 从 **422 条** 清减至仅剩零星未退场的独立浮层（目标 **≤20 条**，最终清零）。

---

### 施工包 G4-B · 已入 V16 活景域破框精修线（4 大样板间 + 丹房/洞府 + 器阵四子殿 + 山河/仙山）
- **推荐分支**：`v16/g4b-living-scenes-depanel`
- **独占文件所有权（G4-A 严禁触碰）**：
  1. **演武与修行**：
     - `src/components/panels/tower/{TowerThreshold,GrandTowerWidgets,PracticeRoom}.tsx` + `src/styles/scenes/tower.css`
     - `src/components/panels/{CultivationHub,MeridianPanel}.tsx` + `src/styles/scenes/cultivation.css`
  2. **器阵主殿与延伸四子殿**：
     - `src/components/panels/{GearPanel,ForgeHallPanel,RefiningPanel,AnnalsHallPanel,TalentsPanel}.tsx`
     - `src/components/relic/Stage.tsx`
     - `src/components/panels/star/{StarCallAltar,StarGuardianRoster,StarReflectionHall}.tsx`
     - `src/styles/scenes/{armory,moonPool}.css`
  3. **仙山、洞府、丹房与山河三殿**：
     - `src/components/mountain/ImmortalMountainMap.tsx` + `src/styles/scenes/mountain.css`
     - `src/components/panels/{AlchemyPanel,CavePanel}.tsx` + `src/styles/scenes/life.css`
     - `src/components/shell/WorldJourneys.tsx` + `src/components/world/WorldScroll.tsx` + `src/components/panels/{ArenaPanel,SchoolPanel}.tsx` + `src/styles/scenes/world.css`
- **核心里程碑**：
  - M1（P0-1/2/3/5 最强体感破框）：完成 4 大样板间去白方块与桌面右案退景、控火丹房拆 4 卡还铜鼎、五方洞府拆 5 卡还沙盘、山河主域废 2×2 博客墙改 5 处实景地标；
  - M2（P0-4/7 器阵四子殿换正美术与去三层嵌套）：铸剑台/铭纹殿转 B 类无框展台+单层对照、问道星盘换正 `spirit/sky(-p).webp` 拆外卡、历世器录与映星台/护道名册切 `data-surface="book"`；
  - M3（P1/P2 收尾）：经脉放开画幅、仙山牌匾轻量化、论道台与天下名门补齐 `<picture>` 竖屏 `scene-sanctuary-p.webp` 并减重/书卷化；将 `GearPanel.tsx:973` 功法秘籍分支迁入 V16 书卷并拔除 `<SceneFrame>`（同步收口 `relic/{Duel,Routes,Smith,ThreeWays}.tsx` 遗留 `<details>`/`<select>`）。

---

### 旧 M1 冲突 CSS（337 条 `!important`）安全退场四步门禁（严禁一步强删）

1. **前置核查**：确认 `G4-A` 与 `G4-B` 合拢后，生产运行态 22 个主路由中 `grep -rn "<SceneFrame" src/components/` 仅剩 0 处（或仅限尚未迁移的内部独立调试沙盒），且 `App.tsx` 主舞台 `isV16Domain` 恒为 `true`。
2. **定位残留 `v15` 兄弟层**：审查 [App.tsx:941](../../../src/App.tsx#L941) 的 `<div data-ui="v15" style={{ display: 'contents' }}>` 内仍依赖旧表的弹窗（`TribulationModal`、`RefiningModal`、`AscensionModal`、`CuratedPickModal`、`StoryTheatreModal`、`StrongTutorialOverlay`、`InkSheet` 壳内旧类），提取其实际命中的最小样式子集到独立隔离表，绝不带着未知依赖删表。
3. **逐文件摘除并双端比对**：按 `wave3-endgame.css` (2) → `wave2-scenes.css` (1) → `wave1-polish.css` (10) → `fiveDomains.css` (88) → `mobile-craft.css` (106) → `afk-storybook.css` (130) 顺序逐份移除导入；每摘一份必跑：
   - `npm run typecheck && npm run test && npm run build`（保证 0 Rollup `Circular chunk` 警告、全部 Vitest 通过）；
   - `390×844` 与 `1280×800` 双端生产预览复拍（含 F0 新档与 F600/R10 全解锁档、静帧与 `prefers-reduced-motion`），确认 **0 px 横向溢出、0 控制台报错、52 个 `data-testid` 站位 100% 在岗、K01–K26 零回退**。
4. **最终账本销号**：用 PostCSS / grep 复核全仓 `!important` 计数（`src/styles/system/` 与 `src/styles/scenes/` 必须严格保持 **0 条**），并复跑 [05 §1.4](../constitution/05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md) 登记的 6 组级联反例与 3 条路由回归（F0 Esc 不泄仙山、`refining:affixes` 可达、镇世碑逐层原路归焦）。
