# V16 游玩体验与美学大重塑 · 调研总宪章（Master Charter）

> **当前阶段**：Phase 1 · 深度调研与证据收集（**严格禁改业务代码与界面样式**，先收齐外部标杆与内部病灶的全部一手资料，再汇聚立《V16 体验与美学宪法》，最后样板间定调施工）。  
> **共享基线分支**：`origin/v16/experience-research`（基于 V15 稳固数值底座切出）  
> **多机 Git 协作规则**：所有文档路径均为**仓库根目录相对路径**；每位 Agent 必须在各自专属分支上作业并推送到 `origin`，避免跨机并行冲突：
> - **Dot #1（内部体检）**：从 `origin/v16/experience-research` 切出 `v16/research-dot1-internal`，仅写入 `docs/v16-research/internal/`，完成后 `git push -u origin v16/research-dot1-internal`
> - **Dot #2（五强标杆）**：从 `origin/v16/experience-research` 切出 `v16/research-dot2-benchmarks`，仅写入 `docs/v16-research/benchmarks/`，完成后 `git push -u origin v16/research-dot2-benchmarks`
> - **6.3 Astra #1（交互与叙事宪法）**：待 Wave 1 合并进 `origin/v16/experience-research` 后切出 `v16/research-astra1-experience`，仅写入 `constitution/01-*.md` 与 `02-*.md`，完成后推送
> - **6.3 Astra #2（美术与设计系统宪法）**：待 Wave 1 合并进 `origin/v16/experience-research` 后切出 `v16/research-astra2-visual`，仅写入 `constitution/03-*.md`、`04-*.md`、`05-*.md`，完成后推送

---

## 一、已拍板的 4 条最高战略前提（全体 Agent 必须严守）

1. **五强标杆矩阵（各取其王牌维度，拒绝盲目抄皮）**：
   - **《剑与远征：启程》（AFK Journey）**：第一主标杆 — 空间呼吸感、满幅活景构图、极简通透 HUD、零阻力单手交互心智、动效质感与渐进式信息披露。
   - **《一念逍遥》**：竖屏修仙标杆 — 东方仙侠竖屏氛围、境界突破仪式感、洞府/炼丹/宗门放置节拍、国风字效与金石玉器 UI 材质。
   - **《寻道大千》**：轻爽循环标杆 — 极低门槛的多巴胺微循环、一指高频反馈、装备/词条对比的一眼可读性、极短操作路径。
   - **《鬼谷八荒》**：修仙世界观与战斗标杆 — 正统道韵深度（经脉/渡劫/本命/宗门/奇遇）、水墨战斗视觉张力与器物厚重感、克制不浮夸的修仙叙事格调。
   - **《最强蜗牛》**：内容趣味与收藏成瘾标杆 — 碎片化叙事魅力、彩蛋/来信/图鉴收藏的惊喜感、把“枯燥挂机数值”包装成鲜活故事与探索欲的手法。
2. **美术风格允许较大范围重绘核心资产**：
   - 不再为了迁就旧图做妥协式 CSS 滤镜补丁；允许对风格割裂或低质的核心背景、场景、器物、立绘、图标制定系统性的重绘与换血清单。
3. **V15 数值与机制 100% 保留，表现层彻底“游戏化 + 退居二线”**：
   - V15 已验证的 600 关大盘、经济模型、破境留款、淬锋试算、免费同敌试演、托付授权、零静默扣费等**引擎逻辑与不变量 100% 保留**；
   - 但**一线主屏（Layer-1）**必须回归纯净的手游呼吸感、直觉操作与情绪爽感；一切精细对账、法务式免责、参数表单全部转译为修仙语境并优雅退居**二线玉简/推演镜（Layer-2）**。
4. **严格分工，先研究沉淀原则，后动手**：
   - **Dot 兵团（2 × GPT Dot / 12 路 6.2 Astra Max 子代理）**：只负责全量考古、客观数据/结构抽取、外部竞品广度拆解、后期按铁律批量迁移与自动化红线验收；**严禁替高品味模型做审美、文案风格和构图决策**。
   - **6.3 Astra 双核心（2 × GPT 6.3 Astra）**：分别主掌 **「交互心智 × 玩法手感 × 剧情声线」** 与 **「美术总方向 × 视觉呼吸感 × 设计系统原语」**，产出真正商业级的《V16 体验与美学宪法》。
   - **Antigravity（总导演 / 视觉真眼睛 / 汇总裁决）**：提供真机实拍视觉取证与现有美术资产目视诊断、汇总裁决各方产出、组织核心美术重绘与最终真机验收。

---

## 二、目录结构与交付物映射

```text
docs/v16-research/
├── 00-MASTER-CHARTER.md                # 本文：总宪章与目录契约
├── 01-VISUAL-BASELINE-EYEWITNESS.md    # Antigravity 真眼视觉基线与 5 大冲突画风诊断
├── dispatch/                           # 4 份可直接派工的任务书
│   ├── 01-DOT1-INTERNAL-FORENSICS.md   # Dot #1（6子代理）：本游全量 X 光体检
│   ├── 02-DOT2-BENCHMARK-HARVEST.md    # Dot #2（6子代理）：五强标杆广度资料收集
│   ├── 03-ASTRA1-EXPERIENCE-NARRATIVE.md # 6.3 Astra #1：操作心智、手感与剧情声线宪法
│   └── 04-ASTRA2-VISUAL-ART-SYSTEM.md  # 6.3 Astra #2：统一美术方向、资产重绘单与设计系统宪法
├── internal/                           # Dot #1 交付目录（S1 ~ S6 + 汇总）
│   ├── s1-screen-flow-topology.md
│   ├── s2-modals-forms-inventory.md
│   ├── s3-copy-narrative-audit.md
│   ├── s4-art-assets-matrix.md
│   ├── s5-css-cascade-debt.md
│   ├── s6-v15-layer2-separation-map.md
│   └── DOT1-SUMMARY.md
├── benchmarks/                         # Dot #2 交付目录（B1 ~ B6 + 汇总）
│   ├── b1-afk-journey.md
│   ├── b2-yinian-xiaoyao.md
│   ├── b3-xundao-daqian.md
│   ├── b4-guigu-bahuang.md
│   ├── b5-zuiqiang-woniu.md
│   ├── b6-cross-game-matrix.md
│   └── DOT2-SUMMARY.md
└── constitution/                       # 6.3 Astra #1 & #2 + Antigravity 汇聚定稿目录
    ├── 01-EXPERIENCE-AND-GAMEFEEL-CONSTITUTION.md
    ├── 02-NARRATIVE-AND-VOICE-BIBLE.md
    ├── 03-VISUAL-AND-ART-DIRECTION-BIBLE.md
    ├── 04-ASSET-REDRAW-MASTER-LIST.md
    ├── 05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md
    └── V16-EXECUTION-ROADMAP.md
```

---

## 三、波次推进节奏（Gate 控制）

- **Wave 1（双线并行收资料）**：
  - 同时启动 **Dot #1（内部体检 6 路）** + **Dot #2（外部五强 6 路）**，同时 **Antigravity** 持续补充全游戏真机多阶段实拍证据。
  - **Wave 1 完成门槛**：`internal/` 7 份 + `benchmarks/` 7 份全部落盘，每条结论都带精确文件路径或可核验的竞品机制实例，无空话套话。
- **Wave 2（高品味深度收敛与立宪）**：
  - 启动 **6.3 Astra #1** 与 **6.3 Astra #2**，通读 `01-VISUAL-BASELINE-EYEWITNESS.md` + `internal/*` + `benchmarks/*`，分别起草体验/叙事宪法与视觉/美术/组件宪法。
  - **Antigravity** 介入做跨文档冲突裁决与可落地性核验，与用户对齐拍板最终《V16 体验与美学宪法》。
- **Wave 3（样板间定调 → 资产重绘 → 军团化全站大改）**：
  - 先重绘核心定调视觉资产 + 搭建干净的新 Design System + 做透 4 个定调样板间（演武首页与战报、修行坐禅与破境、归山开箱与引导、藏剑阁与请星台），真机玩爽后再派 Dot 军团按契约横扫全站剩余殿堂。
