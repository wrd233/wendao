# V16 游玩体验与美学大重塑 · 总施工路线图与总导演裁决书

> **状态**：**正式定宪（Ratified）** · 基于 `1437f7af`（Dot #1 S1–S6 + Dot #2 B1–B6 + Astra #1 01–02 + Astra #2 03–05 全部汇聚）  
> **总导演**：Antigravity  
> **工程基线分支**：`origin/v16/foundation`（从 `origin/v16/experience-research` 切出，包含 G0 安全漏洞清零与首批 Batch 0 校样）

---

## 一、总导演三项最终裁决（用户已拍板，全员严守）

1. **视觉与布局裁决**：
   - **唯一美术母体**：确立 **宇宙 A「晨曦青绿绘本仙山」**（以 `pine-portrait.webp`、`panorama.webp`、`alchemy.webp` 为唯一正样，左上十点钟 4800K 暖晨光 + 石青石绿远雾 + 细工笔勾形两遍水粉，彻底淘汰 5 张宇宙 E 死黑粗稿背景与宇宙 D 二头身粗黑线小人）。
   - **双端形态**：手机 `390×844` 为第一优先单手竖屏基准（顶 `≤72` + 活景 `≥628` + 动作 `80` + 底 `64`，舞台内非世界元素遮挡初态 `≤18%`）；桌面 `1280×800` 升级为 **真三栏宽屏画卷**（顶 `64` / 底 `64` / 左 `256` 路径与目录 + 中 `704` 大画幅活景舞台 + 右 `320–400` 玉简与配装，共享同一套 `P01–P12` 原语）。
2. **重绘资产分批滚动节奏**：
   - 不等 260 张 P0 全画完才写代码。严格执行 **Batch 0（~28–30 张定调样板资产，优先干掉宇宙 E 全部黑稿 + 新藏剑阁 + 第一域塔岛 + 核心人物与归山宝盆校样）→ G1 新设计系统 + G2 四大样板间真机签收 → 再分批滚动重绘其余 P0（13 域塔岛、护道人、妖兽）与 P1**。
3. **三条不可退让的工程与体验硬红线**：
   - **G0 缺陷清零**：① 试演态（`[data-practice-active="true"]`）下切后台/恢复（`resumeFromBackground`）必须零写档、零结算；② `F0` 未解锁仙山时按 `Esc` 严禁穿入隐藏仙山壳；③ 器阵（样板间 4）手机端上方导航总高严卡 `≤ 112px`（彻底消灭 6 层 273px 叠头）。
   - **V15 机制 100% 保真**：全员严守 [01 交互宪法](01-EXPERIENCE-AND-GAMEFEEL-CONSTITUTION.md) 中的 **26 组不变量（K01–K26）** 与 **52 处 `data-testid` 站位**，只改呈现心智与二线分层，绝不削弱任何公平/防误扣逻辑。
   - **CSS 双代宿主隔离**：严格采用 [05 设计系统蓝图](05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md) 的 `@layer legacy, reset, tokens, base, scenes, primitives, a11y` 与 `data-ui="v15"` / `data-ui="v16"` 兄弟宿主机制，禁止用新的 `!important` 在旧 CSS 上打补丁。

---

## 二、Wave 3 五道施工闸门与跨机多 Agent 精确分工

| 阶段 | 负责兵团 | 独立 Git 分支（从 `origin/v16/foundation` 切出） | 核心交付与验收闸门 |
| :--- | :--- | :--- | :--- |
| **G0 + Batch 0 首样** | **Antigravity** | `v16/foundation`（直推 `origin`） | ① 修完试演后台恢复零写档守卫 + `F0 Esc` 守卫 + 单测；② 产出 Batch 0 首批核心场景/塔岛定调校样图（供用户真眼签样） |
| **G1 设计系统原语** | **GPT 6.3 Astra #2** | `v16/build-system-protos-a` | 搭建 `src/styles/system/{index,reset,tokens,base,primitives,a11y}.css` 与 `src/components/system/` 唯一 **P01–P12** 十二个标准原语组件（含隔离态验收测试） |
| **G2a 样板间 1 & 2** | **GPT 6.3 Astra #2**（承接 G1 推进） | `v16/build-system-protos-a` | 落地 **样板间 1（演武·锁妖塔/战报/心镜演武）** 与 **样板间 2（修行·坐禅破境/经脉脉道）** + 双端 `390×844` / `1280×800` 适配 |
| **G2b 样板间 3 & 4 + 核心声线** | **GPT 6.3 Astra #1**（待 G1 合入 `v16/foundation` 后启动） | `v16/build-protos-b-narrative` | 基于 `P01–P12` 落地 **样板间 3（出关聚宝归山仪 + 轻叙事来邀 + 0–30 分老陈/炭盆开局闭环）** 与 **样板间 4（藏剑阁锋芒推演 + 星宫请星台初缘，头部 ≤112px）**，落地 30 组核心声线改写 |
| **G3 自动化门禁 + 全站分域迁移** | **GPT Dot #1 & Dot #2**（待 G2 真机签收后启动） | `v16/migrate-dot1-gates`<br>`v16/migrate-dot2-halls` | Dot #1：写齐 15 条机器红线门禁（零裸表单、52 testid、K01–K26、零写试演、遮挡面积计算）并安全清理 X0 废弃图与死 CSS；<br>Dot #2：按 `P01–P12` 与新声线词典批量迁移仙山、山河、洞府、丹房、仙坊、宗门、分身、法则、器录、渡口、镇世碑、论道台至 `data-ui="v16"` |
| **G4 视觉终审 & 资产滚批换血** | **Antigravity** | `v16/integration` → 部署验证 | 滚动生成其余 P0/P1 重绘资产、核对 04 §5.2「十张必看同屏照」、双端真机盲测与全仓回归后发布 |

---

## 三、Wave 3 派工任务书索引

- [05-W3-ASTRA2-SYSTEM-AND-PROTOS-1-2.md](../dispatch/05-W3-ASTRA2-SYSTEM-AND-PROTOS-1-2.md)（立刻可发：G1 设计系统原语 + G2a 样板间 1 & 2）
- [06-W3-ASTRA1-PROTOS-3-4-AND-VOICE.md](../dispatch/06-W3-ASTRA1-PROTOS-3-4-AND-VOICE.md)（待 G1 `P01–P12` 合入后发：G2b 样板间 3 & 4 + 声线与 0–30 分叙事）
- [07-W3-DOT-MIGRATION-AND-GATES.md](../dispatch/07-W3-DOT-MIGRATION-AND-GATES.md)（待 G2 签收后发给 Dot #1 & Dot #2：自动化红线门禁 + 全站剩余殿堂批量迁移）
