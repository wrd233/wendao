# 派工任务书 · GPT Dot #1（6 路 6.2 Astra Max 子代理）
## 任务代号：V16-W1-DOT1 ·《问鼎长生录》全站内部 X 光体检与资产考古

> **Git 协作起点**：先执行 `git fetch origin && git checkout -B v16/research-dot1-internal origin/v16/experience-research`  
> **交付与推送**：仅允许写入 `docs/v16-research/internal/`，完成后提交并 `git push -u origin v16/research-dot1-internal`  
> **先读文件**：`docs/v16-research/00-MASTER-CHARTER.md`、`docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md`

---

### 核心纪律（必须严格遵守）
1. **严禁改动任何业务代码或 CSS**，只允许在 `docs/v16-research/internal/` 下写入调研报告。
2. **你只负责“客观、穷尽、精确到文件行号的事实盘点与数据抽取”**。**严禁**提出主观审美方案、**严禁**替后续设计师重写文案或设计新 UI 配色。我们要的是 100% 真实、不遗漏任何角落的“全站病历与资产清单”。
3. 必须拉起 **6 个 6.2 Astra Max 子代理并行作业**，每路负责一个独立切面，最后由你做交叉去重并输出总览 `DOT1-SUMMARY.md`。

---

### 6 路子代理分工与交付物契约

#### 子代理 S1：全站场景拓扑、入口层级与头部叠层审计
- **产出文件**：`docs/v16-research/internal/s1-screen-flow-topology.md`
- **核查范围**：`src/App.tsx`、`src/components/shell/*`、`src/components/panels/*`、`src/components/mountain/*`、`src/components/world/*`、`src/data/fiveDomainsContract.ts`
- **必须输出的硬表**：
  1. 全站所有一级域、二级子页、三级独立殿堂（全部 20+ 场景）的完整清单、解锁节点（关卡/境界）与进入路径（从底栏/仙山/山河/弹窗几步可达）。
  2. 每个场景在 `390×844` 竖屏下顶部叠加了几层导航/标题/提示条（列出精确组件名与类名）。
  3. 找出所有**多头入口 / 死循环返回 / 解锁前不可见或重复展示**的导航问题（精确到文件行号）。

#### 子代理 S2：全站弹窗、浮层、表单与交互打断点盘点
- **产出文件**：`docs/v16-research/internal/s2-modals-forms-inventory.md`
- **核查范围**：`src/components/modals/*`、`src/components/onboarding/*`、`src/components/shell/*`、`src/components/panels/*`、`src/components/relic/*`、`src/components/worldBoss/*`
- **必须输出的硬表**：
  1. 列出全站所有 `InkDialog` / `InkSheet` / `JadeCard` / 全屏 Portal 弹窗（按触发场景分类：开局、战斗、归山、养成、托付、商店、剧情、设置）。
  2. 穷举所有存在 **原生 HTML 表单控件**（`<select>`、`<input>`、`<fieldset>`、`<details>`、`<summary>`、`<kbd>`）的文件与精确行号。
  3. 标注每一处**强制打断心流的自动弹窗**（如 `OpeningPrologue`、`ActiveInvitation`、`OfflineBriefingModal`、`GrandMilestoneBanner`、`CuratedPickModal`、`StrongTutorialOverlay`）及其触发条件与重叠冲突风险。

#### 子代理 S3：全站剧情、引导、提示与按钮文案声线体检
- **产出文件**：`docs/v16-research/internal/s3-copy-narrative-audit.md`
- **核查范围**：`src/data/tiandaoArcs/*`、`src/data/milestoneScripts.ts`、`src/data/v11StoryCopy.ts`、`src/data/strongTutorials.ts`、`src/data/mainQuest.ts`、`src/data/lore.ts`、`src/components/shell/*`、`src/components/modals/OfflineBriefingModal.tsx`、`src/components/onboarding/ActiveInvitation.tsx`、`src/components/panels/tower/Practice*.tsx`、`src/components/relic/InvestmentReading.tsx`
- **必须输出的硬表**：
  1. 统计所有叙事与剧情资产的总量、触发阶段（0–10关、10–50关、筑基–化神、后期）以及玩家实际能看到的频率。
  2. 逐条抓出所有 **“财务/法务/系统说明书/工程术语”味文案**（例如：“已入账”、“留款仍在手中”、“未获准前不会投料”、“条件已变请核对重报”、“零写档”、“当前快照无法复核”、“按原名查灵资”、“折合承伤能力”、“挂机产速”等），按【文件:行号 | 原文 | 出现频次(高频主屏/中频弹窗/低频) | 病症类型(财务/法务/技术/冗长)】整理成完整账本。
  3. 同步提取游戏内**已有且修仙味极佳的正面文案样本 15–20 条**（如 `tiandaoArcs`、境界敕封、古诗/剑意台词），标明位置供 6.3 Astra 延续声线。

#### 子代理 S4：全站美术资产与图片引用完整清册
- **产出文件**：`docs/v16-research/internal/s4-art-assets-matrix.md`
- **核查范围**：`public/art/**`、`src/assets/**`、`src/data/unifiedArtManifest.ts`、`src/data/fiveDomainsContract.ts`、`src/data/towerEcology.ts`、`src/data/worldBossArt.ts`、`src/components/layout/SceneUi.tsx`、`src/components/visuals/*`
- **必须输出的硬表**：
  1. 按目录统计所有图片/SVG/WebP 资产数量、尺寸分布（可用脚本读取宽高或文件大小）、实际代码引用处，并识别**完全未被引用的孤儿资产**。
  2. 对照 `01-VISUAL-BASELINE-EYEWITNESS.md` 中的 **宇宙 A/B/C/D/E**，把每个场景（演武、修行、藏剑阁、请星台、仙山、洞府、丹房、仙坊、宗门、论道台、镇世碑、战斗画布、剧情剧场）实际同时同屏调用了哪几个宇宙的资产列成交叉冲突表。
  3. 列出所有仍然依赖**纯 CSS/简陋 SVG 拼凑**而非精致器物资产的高频视觉位（如按钮、进度条、宝箱、丹炉、穴位、卡框、血条等）。

#### 子代理 S5：全站 CSS 级联债务、样式冲突与硬编码账本
- **产出文件**：`docs/v16-research/internal/s5-css-cascade-debt.md`
- **核查范围**：`src/styles/*.css`、`src/components/**/*.css`、`src/mount.tsx`
- **必须输出的硬表**：
  1. 列出全站所有 CSS 文件的加载顺序（同步 import vs 懒加载）、行数、以及 `!important` 出现次数 Top 15 文件。
  2. 统计所有硬编码颜色值簇（如暗青绿系、泥棕木纹系、冷黑蓝灰系、暖宣纸系）、字号/圆角离散值数量，说明视觉割裂的代码来源。
  3. 盘点旧版已废弃或被五域壳覆盖的死样式（例如旧 `HubMountain`、`LaterDock` 等是否仍在全局加载拖累级联）。

#### 子代理 S6：核心玩法操作步数、摩擦点与 V15 机制 Layer-1/Layer-2 拆分清单
- **产出文件**：`docs/v16-research/internal/s6-v15-layer2-separation-map.md`
- **核查范围**：`src/store/worldStore.ts`、`src/components/shell/*`、`src/components/panels/*`、`src/components/modals/OfflineBriefingModal.tsx`、`src/components/relic/InvestmentReading.tsx`、`src/components/panels/tower/Practice*.tsx`、`src/components/towerInk/ExamRail.tsx`
- **必须输出的硬表**：
  1. 追踪 **8 条最高频玩家动作链**（① 上线领挂机收益并做下一步决策 ② 打坐→冲穴→破境 ③ 闯塔连推→战败→整备再战 ④ 拿新兵→对比→强化/升星 ⑤ 请星抽卡→布阵 ⑥ 洞府种草→炼丹 ⑦ 镇世碑讨伐/扫荡 ⑧ 查看资源缺口并去获取），精确记录每条链路当前的**点击次数、跳转次数、阅读负担与核心卡点**。
  2. 完整列出 V15 新增的全部机制与引擎不变量（包括所有不能破坏的 `data-testid`、单测契约、零静默扣费规则），逐项标明：**哪些元素当前错误地挤在 Layer-1 主屏，哪些核心数据/操作接口必须保留在 Layer-2 以便未来无损迁移**。

---

### 最终汇总要求（Dot #1 主代理）
输出 `docs/v16-research/internal/DOT1-SUMMARY.md`，汇总 6 路最核心的量化指标（场景数、弹窗数、原生表单数、财务/说明书文案数、画风冲突高发屏 Top 10、CSS `!important` 总数、高频操作步数表、V15 不可破坏契约清单），控制在 300 行以内，供 6.3 Astra 双核心快速索引。
