# Wave 1 派发任务书 · Dot 1（战斗深度设计部 · 6 路并发 6.2 max）

> **执行模型**：Dot 6 路并发 6.2 max（**高额度、强并行，须严守结构化模板与机读脚本校验，绝不靠口头拍脑袋**）  
> **工作分支**：`v15/dot-combat-design`（起点 `v15/base`）  
> **独立 Worktree**：`/Users/wangrundong/work/wendao-v15/dot-combat-design`  
> **绝对权限红线**：**`src/` 全量只读！** 仅允许写入 `docs/design/v15-combat/**` 与 `scripts/research/v15-combat/**`（纯配置校验/红队脚本）。严禁修改 `src/`、根目录文件、`package.json` 或 `docs/design/14g*`。

---

## 0. 开工必读（不可违背的硬前提）

先读以下 4 份文档，并严格遵守其中每一条数值与架构约束：
1. `docs/V15_DECISION_CHARTER.md`（重点铁律 2、3）
2. `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md`（重点 §3 单源有限票据 & `Observation`、§4 15 人/K1–K6/48 关排班表）
3. `docs/ARCHITECTURE_OWNERSHIP.md`
4. 只读 14G5 原始基础表（按需用 `git show origin/dot/14g5-combat-kits-archetypes-design:<path>` 读取，**禁止照抄旧错误，必须按 V15 铁律升级**）：
   - `docs/design/14g5/W2-A-GUARDIAN-KITS.md` & `data/w2-a-guardian-kits.json`
   - `docs/design/14g5/w2-b-kits.json` & `w2-c-exam-constitution.md` & `data/w2-c-exams.json`
   - `docs/design/14g5/w3-a-redteam.md`

同时，所有涉及的现有代码 ID（护道人 ID、兵形 ID、怪物/王 ID、`inkSynth` 音效函数名）**必须直接 grep `src/` 核实真实符号**（如 `src/data/starGuardians.ts`、`src/data/towerBestiary.ts`、`src/audio/inkSynth.ts`、`src/engine/towerInk/`），严禁编造不存在的 ID！

---

## 1. 六路并发分工矩阵（严格按 Track 1–6 并行输出，文件互不重叠）

请把 6 路并发精确分配给以下 6 个独立工作包，每路交付 **1 份机读 JSON（供 Wave 2 Codex 2 直接编码导入）+ 1 份精炼 Markdown 规格书**：

### Track C1 · 全部 15 位护道人 105 节点（含剩余 90 节点）与 0 蛊裸卡合同
- **输出文件**：
  - `docs/design/v15-combat/c1-guardians-105-nodes.json`
  - `docs/design/v15-combat/C1_GUARDIANS_0GU_SPEC.md`
- **硬性要求**：
  1. 覆盖全部 15 位真实护道人 × 7 个成长节点（`G0裸卡 / G10 / G20 / G30 / A3 / A9 / E30 / E60`——明确区分已有核心与补齐的剩余 90 节点）。
  2. **0 蛊裸卡铁律**：每位护道人的 `G0` 节点必须自带完整可观测的核心战术原语（可直接用于对应考题）；`G10/20/30`、`A3/9`、`E30/60` **仅允许**放大容错、范围、冷却缩减（不得破同族硬锁）、提供落点/分叉路线或次要手感增益，**禁止把任何考题唯一钥匙锁在 G20/A3/A9/E60 或三尊者**。
  3. 每个节点 JSON 必须包含固定字段：
     `{ guardianId, rarity, nodeKey, unlockRealmIdx, primitiveId, family, rootTrigger, cooldownTicks, maxChargesPerBattle, maxTargets, windowTicks, costOrTradeoff, observationType, rejectionCodes[], zeroGuUsableProof, permanentMultiplierAdded: 0 }`
  4. 所有时间单位必须为 **120Hz `ticks`**（1 秒 = 120 ticks），所有距离必须对齐 `src/engine/towerInk/` 竞技场坐标系（800×480）。

### Track C2 · 5 主兵形 × K1–K6 化学联动规则表（爽感加码层 A）
- **输出文件**：
  - `docs/design/v15-combat/c2-weapon-kit-synergies.json`
  - `docs/design/v15-combat/C2_WEAPON_KIT_SYNERGY_SPEC.md`
- **硬性要求**：
  1. 核对 `src/` 中真实 5 主兵形（御剑 / 斩岳 / 引雷 / 千蛊 / 周天）及甲/乙两式，与 `K1–K6` 构成 **5×6 = 30 格联动矩阵**（明确标注核心正协同格、中性格与明确负协同/反例格，禁止 30 格全写成无脑增伤！）。
  2. 重点精雕高爽感化学反应（例如：`K1` 聚风拢怪触发千蛊毒爆传染倍增或引雷感电链、`K3` 破壳触发斩岳裂甲斩窗口、`K6` 返核触发御剑回剑穿线等），每条联动必须明确给出：
     `{ synergyId, weaponFormId, kitId, triggerRootFamily, consumeTicketFamily, windowTicks, maxProcsPerWave, maxTargets, hardLockTicks, damageOrEffectFormula, tradeoffOrFailCase, observationType }`
  3. **防永动铁律**：每条化学联动必须消费现有 `rootEventID`，**不得产生新 `rootEventID`、不得回灌能量触发二次大招、不得叠加永久面板乘区**。

### Track C3 · 0.6–1.2 秒可交互破法/拆柱/断法红圈精确 120Hz 参数（爽感加码层 B）
- **输出文件**：
  - `docs/design/v15-combat/c3-interactive-windows.json`
  - `docs/design/v15-combat/C3_INTERACTIVE_RED_CIRCLES_SPEC.md`
- **硬性要求**：
  1. 为 `Q1–Q8`（重点 `Q3 破盾空门 / Q4 突袭反制 / Q6 断法拆柱 / Q7 断招清灯 / Q8 弹幕返核`）设计可交互红圈/破法窗：窗口时长严格落在 **`72–144 ticks`（0.6–1.2 秒）**，且之前必有 **`48–96 ticks`（0.4–0.8 秒）** 可读前摇预告。
  2. **双层手操/托管合同**：
     - **托管（Auto）**：在合理配置下能稳定走安全及格路线（不锁死、不故意演笨）；
     - **手操（Manual）**：踩中 `72–144 ticks` 红圈窗口时可触发明确抢秒/越阶收益（例如缩短破盾/提前斩断读条/省下一次大招周转），精确标出托管 vs 手操的预期 tick 收益边界。
  3. 明确移动端（390×844 触控热区 ≥44×44px）与桌面端（键盘快捷键 + 点击）的唯一操作方式，且在 `prefers-reduced-motion` 下清晰可读。

### Track C4 · 48 关八题完整配置表 + Q4 影刺真背刺修复 + Q5 双禁盲区补解
- **输出文件**：
  - `docs/design/v15-combat/c4-48-exams-and-fixes.json`
  - `docs/design/v15-combat/C4_48_EXAMS_Q4_Q5_SPEC.md`
- **硬性要求**：
  1. 严格沿用契约 §4.2 的 **48 个关口排班表**（12 域 × 槽 15/30/45/50，含 F195/395/595 三位客座演武，不加第 16 个首杀/不加新塔层），逐关输出完整 120Hz 配置（怪物编组引用真实 `towerBestiary.ts` ID、主考题 `Q1–Q8`、辅助考题、交互红圈引用、托管及格判据、精通观测判据、战败一句话诊断 key）。
  2. **Q4 影刺假背刺修复规格**：对照 `src/engine/towerInk/` 真实代码定位“55 次预警 0 扣血”的几何/判定根因，给出精确修复参数（锁向后延迟 tick、突袭判定半径、单次伤害占主角 EHP 比例区间、可躲避/可代承窗口、防必杀锁死下限）。
  3. **Q5 双禁盲区补解**：针对 14G5 红队检出的两组盲区——① **禁薄青 + 禁千蛊**、② **禁楚度 + 禁御剑**——以及去除“薄青可反复破定”前提时的单禁楚度场景，给出至少 2 套**零尊者、0 蛊裸卡可达**的平民低配过线解法（含具体主兵形 + 普通护道人/无护道人原生走位解与逐拍时间轴）。

### Track C5 · Q1–Q8 水墨视听提示词典（给前端与 `inkSynth` 直接接入）
- **输出文件**：
  - `docs/design/v15-combat/c5-audiovisual-lexicon.json`
  - `docs/design/v15-combat/C5_AUDIOVISUAL_LEXICON.md`
- **硬性要求**：
  1. 先读取 `src/audio/inkSynth.ts` 与 `src/engine/combat/InkRenderer.ts`、`src/engine/combat/bossHazards.ts`，完全对齐现有绘图预算（112 剑体 / 40 特效 / 32 跳字 / 96 墨粒，逻辑坐标 800×480）与暗黑宣纸配色（鎏金 / 青玉 / 朱砂 / 幽紫）。
  2. 为 `Q1–Q8` 每题输出：
     - **开场 1 秒（120 ticks）水墨阵纹**规格（Canvas 图元几何、墨色 Hex、印章篆文 2–4 字、动画曲线与 `prefers-reduced-motion` 静态降级形态）；
     - **交互红圈三态视觉**（预告态 / 0.6–1.2s 可破窗口态 / 命中反馈或错过态，含形状+图标+倒计时弧，禁止仅靠颜色区分）；
     - **`inkSynth` 金石音效参数表**（复用或需新增的振荡器频率/包络/时长，控制响度不刺耳且同帧去重节流）。

### Track C6 · 自动化机读校验器 + 红队自证伪审计（最后关闸）
- **输出文件**：
  - `scripts/research/v15-combat/validate-v15-combat-specs.ts`（必须能在 Node 24 下实跑退出码为 `0`）
  - `docs/design/v15-combat/C6_REDTEAM_AUDIT.md`
  - `docs/design/v15-combat/c6-redteam-report.json`
- **硬性要求**：
  编写并实跑校验脚本，对 C1–C5 全部 JSON 做 **自动化机器断言**（绝不口头宣称“通过”）：
  1. **完整性**：15 人 × 全节点齐备、15 人 `G0` 裸卡全部有核心动作、30 格兵形×作业表齐备、48 关零缺失且跨域无相邻同题；所有引用的护道人/兵形/敌人 ID 在 `src/` 真实存在。
  2. **防永动与防递归回能**：图论检查所有 `triggerRootFamily → consumeTicketFamily → output` 边，证明**无有向环**、**零派生造根**、**零无限回能**、**无任何技能新增永久乘区**。
  3. **防人权卡与双禁全覆盖**：机器枚举单禁任意 1 人、单禁任意 1 兵形、以及 75 组「禁 1 人 + 禁 1 兵形」（含 `薄青+千蛊`、`楚度+御剑`）——证明 `Q1–Q8` 每题在 **0 尊者、0 蛊裸卡** 条件下均有 ≥2 条可行路径（且至少 1 条不依赖特定护道人）。
  4. **红队自证伪**：主动构造至少 10 个极端组合（如最强化学联动叠加、0.6s 红圈连点、高攻速叠票、跨波留窗），给出逐项击穿尝试与护栏参数修正记录，凡未封死漏洞必须标红保留。

---

## 2. 交付与提交守则

1. 所有 `scripts/research/v15-combat/validate-v15-combat-specs.ts` 校验脚本必须在 Node 24 下实跑通过并把原始输出记录进 `C6_REDTEAM_AUDIT.md`。
2. 确认 `git status` 中 `src/` 零改动；提交并推送至 `origin/v15/dot-combat-design`。
3. 在 `docs/design/v15-combat/README.md` 写一份 ≤80 行的总索引（含各 JSON 文件路径与给 Wave 2 Codex 2 / Wave 3 Antigravity 的直接接入要点）。
4. **无缝自动续跑（防空转）**：完成 Wave 1 并 `git push origin v15/dot-combat-design` 后，若总控尚未切入 Wave 2（例如 Codex 仍在编码或处于 5 小时额度冷却），**无需等待，立刻读取 `docs/v15-dispatch/05_dot_wave1_5_overflow.md` 第一节，原地启动 Round 1.5（6 路并发）并推送**；Round 1.5 完成后同理衔接 Round 1.6。
