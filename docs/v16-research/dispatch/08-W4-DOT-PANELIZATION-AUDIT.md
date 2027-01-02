# Wave 4 派工任务书 · Codex Dot（6×6.2 Astra Max 客观取证军团）
## 任务代号：V16-W4-DOT · 全站 22 屏「面板化」热力体检与源码量化审计

> **远程仓库**：`https://github.com/wrd233/wendao.git`（`origin`）  
> **Git 协作起点**：
> ```bash
> git fetch origin
> git checkout -B v16/research-g4-dot-panel-audit origin/v16/integration
> npm ci
> ```
> **交付与推送**：仅写入 `docs/v16-research/g4-depanel/01-INTERNAL-PANELIZATION-AUDIT.md` 及可复用自动化体检脚本 `scripts/research/v16-g4/panelAudit.mjs`（**严禁修改任何 `src/`、`public/` 源码或做审美/改版主观裁决**），完成后提交并 `git push -u origin v16/research-g4-dot-panel-audit`。  
> **macOS 环境**：涉及 `npm` / `node` 时请确保使用 Node 24（`export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`）。

---

## 一、你的核心使命

当前 `origin/v16/integration` 已完成 G0–G3 全部功能迁移与首批 49 件宇宙 A 美术换血，但出品人体验线上版本后直指核心痛点：**“很多页面依然有很强的面板化（网页卡片感）。”**

我们需要你在**不凭感觉、不做审美投票**的前提下，把全站 **22 个真实可达页面** 的“面板化现状”彻底拍清楚、量清楚，为后续 6.3 Astra 做“A 活景 / B 对照 / C 典籍”三类裁决提供 **100% 可复核的铁证数据**。

---

## 二、6 个子代理精确分工（并行取证，最后由主代理汇总）

建议参考仓库中已有的 `scripts/research/v16-g2/preview.mjs` 与 `measure.mjs`，在 `npm run build && npm run preview` 下，分别使用 **F0 新档** 与 **F600 / R10 全解锁测试档**，在 **`390×844`（手机竖屏）** 和 **`1280×800`（桌面宽屏）** 下逐屏实测并结合源码静态扫描：

1. **子代理 1 · 样板间 4 域深度复测（屏 01–07）**：
   - 演武·锁妖塔首页（F0 & F600）、演武·战败结算与心镜演武、修行·坐禅破境、修行·经脉脉道、归山·出关聚宝仪与账簿、器阵·藏剑阁（常态/对比/推演）、器阵·星宫请星台（常态/初缘/名册）。
   - 重点量测：**顶部 `SkyHud` + `SceneSeal` 是否存在硬横缝阻断背景图直通 `y=0`**、中央主物周边的卡片块数量与不透明面积、桌面 `1280×800` 左右侧栏实底盒面积占比。
2. **子代理 2 · 器阵延伸四子殿专项体检（屏 08–11）**：
   - 铸剑台（`ForgeHallPanel`）、铭纹殿（`RefiningPanel`）、历世器录（`AnnalsHallPanel`）、问道星盘（`TalentsPanel`）。
   - 重点量测：每屏 `.wd-subhall-card` / `.wd-subhall-grid-2` 数量、**最大卡片嵌套深度**（是否出现卡套卡）、刚入库的新底图 `scene-alchemy(-p).webp` / `spirit/sky(-p).webp` 实际可见裸露面积百分比。
3. **子代理 3 · 仙山、山河与中前期经营殿堂体检（屏 12–17）**：
   - 仙山全景（`ImmortalMountainMap`）、山河主域（`WorldDomainHub` + `WorldScroll`）、论道台（`ArenaPanel`）、名门（`SchoolPanel`）、五方洞府（`CavePanel`）、控火丹房（`AlchemyPanel`）。
   - 重点量测：`.wd-life-card` / `.wd-world-grid` 数量与遮挡比、丹房铜鼎（`spirit/ding.webp`）与洞府棋盘是否被卡片盒框死、山河是否退化为网页网格卡片列表。
4. **子代理 4 · G3-B 剩余殿堂与旧壳残留体检（屏 18–22）**：
   - 万宝仙坊（`MarketPanel` 常市/夜市/雅集/问剑）、历世图鉴（`CodexPanel`）、化身崖（`ClonePanel`）、开宗立派（`SectPanel` + 宗战）、天道法则（`LawsPanel`）、渡口兵解飞升（`PrestigePanel` / `AscensionScene`）、镇世碑（`WorldBossStage`）、剑匣（`SwordDeck`）、存档设置（`SaveModal`）。
   - 重点量测：**哪些页面仍包裹在旧 `SceneFrame` + `scene-art-scrim` 暗幕壳内**、哪些页面进入时 `App.tsx` 回落到 `data-ui="v15"`、新入库的 `scene-market-p.webp` / `scene-sanctuary-p.webp` / `scene-astral-p.webp` 实际露出了多少。
5. **子代理 5 · 全站 CSS 盒子/圆角/旧债静态统计**：
   - 统计 `src/styles/scenes/*.css` 中每份样式表的卡片/盒子类定义数、实底/高不透明背景覆盖块数；
   - 统计当前存量 **426 条旧 `!important`** 与剩余 **`<details>`/`<summary>`** 精确分布（按文件与所属殿堂归类，标出哪几份旧 CSS 仍被 `SceneFrame` 强耦合无法退场）。
6. **子代理 6 · 可复跑自动化体检脚本 `scripts/research/v16-g4/panelAudit.mjs`**：
   - 写出可复跑的 Playwright 测量脚本（截图输出到本地 `/tmp/v16-g4-panel-audit/`，**严禁把截图 PNG 提交进 Git 仓库**），对上述 22 屏自动采集统一的 JSON 指标供 `01-INTERNAL-PANELIZATION-AUDIT.md` 引用。

---

## 三、交付物 `docs/v16-research/g4-depanel/01-INTERNAL-PANELIZATION-AUDIT.md` 必填结构

1. **全站 22 屏「面板化热力总表」**（按面板化严重度从高到低排序），每行必须包含可复核硬指标：
   - 屏编号与名称 / 源码入口文件
   - 外壳代次（`V16 全幅壳` vs `V16 内嵌卡片` vs `旧 SceneFrame 暗幕壳`）
   - 手机 `390×844`：可视不透明卡片/盒子数、最大嵌套深度、卡片覆盖舞台面积比（%）、底图/实体物件裸露度
   - 桌面 `1280×800`：布局形态（三栏 / 单列卡片 / 旧全屏）、卡片覆盖面积比（%）
   - 顶部硬横缝 / 叠头像素高度
   - 是否已用上最新宇宙 A 场景/器物图（注明实际加载的 URL 与是否被遮挡）
2. **「旧 `SceneFrame` 黑壳残留清单」**（精确到 `src/App.tsx` 与面板行号，说明为什么未并入 `isV16Domain` 以及并入的前置阻碍）。
3. **「卡片套卡片（嵌套深度 ≥ 2）」与「426 条旧 `!important`」精确销账底座表**。
4. **严格边界声明**：仅陈述代码与测量事实，不提出主观视觉改版意见（交由 6.3 Astra 在 `03-22-SCREEN-DEPANEL-VERDICT.md` 裁决）。
