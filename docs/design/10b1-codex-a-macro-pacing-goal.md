# 10b1 · Codex A 调研 Goal：600 关锯齿波卡点、多轴资源错位、破境重塑与老档迁移

> **并行切分说明**：本任务与 **Codex B**（[10b2-codex-b-antibreak-demon-goal.md](10b2-codex-b-antibreak-demon-goal.md)）在两台电脑上**完全独立并行**，零共享写文件、零等待依赖。  
> **独占输出路径**：`scripts/research/grandTowerPacingSim.ts` + `docs/design/10c-macro-sawtooth-and-breakthrough-report.md`。**严禁修改任何现有生产源码、测试或 Codex B 独占路径。**

以下正文可直接交给 **电脑 1 的 Codex（Codex A）** 执行。

---

请作为《问鼎长生录》的**主线数值与放置经济研究员（Codex A）**，针对即将落地的「大盘 600 关扩容 × 挂机实时印钞 × 破境真爆发」方案进行深度定量建模与仿真验证。本轮**只做调研、独立模拟脚本与定量报告，严禁改动任何现行游戏生产代码或破坏既有测试与 V21 存档**。

### 一、必读上下文与仓库源码
先检查当前分支与工作区，保护已有改动。请先通读：
1. 设计文档：
   - `docs/design/01-core-constitution.md`（最高宪法与负面清单）
   - `docs/design/09-progressive-economy-and-onboarding-master-spec.md`（资源零泄露与渐进经济口径）
   - `docs/design/10-grand-tower-chain-and-heart-demon-spec.md`（大盘 600 关、无缝连闯与破境爆发定稿总纲）
   - `docs/design/10a-idle-math-and-anti-break-materials.md`（经典放置数学理论与现行曲线盘点）
   - `docs/specs/AFK_ARENA_RESEARCH.md`
2. 仓库现行经济/关卡/破境源码（所有公式推导必须对照真实代码，不得凭空假设）：
   - `src/data/realms.ts`、`src/data/heartDemon.ts`、`src/data/balance.ts`、`src/data/abyss.ts`、`src/data/towerMilestones.ts`
   - `src/engine/towerProgress.ts`、`src/engine/towerAutoEngine.ts`、`src/engine/offlineEngine.ts`、`src/engine/resourceDisclosure.ts`
   - `src/engine/natalCraft/growth/training.ts`、`src/engine/natalCraft/growth/battle.ts`
   - `src/engine/progressionEngine.ts`、`src/engine/balanceAudit.test.ts`

### 二、Codex A 必须攻克的四大核心命题

#### 1. 600 关大盘「锯齿波卡点模型（Sawtooth Wall Curve）」精确标定
- 拒绝平滑匀速推进，吸收 Kongregate《The Math of Idle Games》与《剑与远征》经典模型，设计凡间 **12 域 × 50 关 = 600 关**（及上界深渊 `601+`）的完整数学模型：
  - **敌方有效血量/门槛曲线 $H(s)$**：精确给出普通关增长底数 $r_H$、每 5 关小头目阶跃倍率 $W_5$、每 10/25 关中节点阶跃、每 50 关镇域大妖王硬墙倍率 $W_{50}$；
  - **实时挂机印钞曲线 $I(s)$**：彻底合并现行 `farmShare 25% + sweepShare 75%`（消灭“前 10 层未拓印亏 75%”延迟黑洞），从 `1-1` 即全额按分钟生效；标定每过 1 关的基础涨速、每 5 关小阶跃、每 50 关跨域大阶跃，量化玩家每次无缝连穿 8~15 关后可见的挂机产速涨幅（如 `+80% ~ +200%`）；
  - **升级成本与产出的跷跷板咬合**：对照 `training.ts` 武器淬锋（Lv.1~200）与升星（1★~5★）曲线，用仿真验证每个大域的真实锯齿形态——标出每一域的**短卡点停留时长（如前域 1~10 分钟）**、**大墙/过夜卡点时长（如中后域 2~12 小时）**以及**每次突破后的预期连穿关数（目标 6~18 关）**。
  - **敏感度校验（为与 Codex B 对齐留接口）**：在仿真中以旁路系统总乘区 $M_{\text{side}} \in \{1.0, 2.0, 3.5, 6.0\}$ 做四档敏感度扫描，输出不同乘区跨度下对应的超前关数与时间压缩比，方便与 Codex B 的乘区审计结果直接拼接。

#### 2. 零新增货币的「多轴资源错位卡点」（单机友好版“粉尘墙”）
- 严守宪法 01（零新增通用货币）与文档 09（Sink-Before-Source 资源零泄露），仅用现有核心资源——**灵石、器魄、灵气、神识**——编排 12 个大域内**交替接力的卡点轴**：
  - 量化灵石（日常淬锋）、器魄（每 20 级升星破限）、灵气与神识（小境/大境破境）在域 1~12 的供需缺口与切换时点；
  - 检验若某一随机事件一次性注入 `2~4 小时` 挂机灵石（文档 10 中的心魔大奖），其余两条资源轴是否能稳稳兜住宏观节奏、防止玩家一口气穿透整个大境界。

#### 3. 破境曲线彻底重塑（替换 `realms.ts` `+0% / +8%` 顽疾）
- 给出一套完整替代现行 `src/data/realms.ts` 与 `src/data/heartDemon.ts` 的 12 境界精确参数提案（`qiCap`、`breakthroughReq.qi / spiritMin / spiritStones / minTowerWave`、`cultivationMultiplier`、`REALM_FORCE`、`realmMartialTraining` 及小境界 `subStageGains` 爆发系数）：
  - 定量证明每次大破境后，**新境界初期灵气进条速率（占比/分钟）显著快于旧境界冲顶期**，彻底消灭“破境只加 `+8%` 却换一张 600 倍长账单”的负反馈；
  - 定量证明大破境落地瞬间，玩家回打旧域第 50 关镇域妖王可在 **≤ 8 秒内碾压击杀**，并随即在新域无缝连穿 **10~18 关**后自然撞上下一面中墙；
  - 验证小境界（初期→中期→后期→圆满）在 50 关单域内切出 2~3 次清晰的“小爆点连穿（4~8 关）”。

#### 4. V21 老档（`1..100` 层）映射到 600 关的落点平滑性校验
- 逐档模拟典型 V21 老档（炼气第 5 层、筑基第 10/25 层、金丹第 40 层、元婴第 55 层、化神第 70/80 层、炼虚第 90 层、大乘第 100 层、深渊第 130 层）按文档 10 `migrateLegacyFloorToGrandStage` 折算后的**真实战力 vs 新目标关敌血比值**与**迁移前后单位小时挂机收益比值**；
- 如果文档 10 的初版线性分段映射表会导致某些境界老档“一迁移就卡死”或“一迁移白嫖几十关”，直接给出修正后的精确映射表。

### 三、交付物与验证红线（严格零冲突）
1. **独立可复现仿真脚本**：写入 **`scripts/research/grandTowerPacingSim.ts`**（Node 24 / `tsx` / `vitest` 可直接运行，不修改任何现有生产源码），输出全 12 域逐关锯齿数据、四档 $M_{\text{side}}$ 敏感度表、多轴资源瓶颈表、破境前后体感对比表、老档迁移落点校核表。
2. **深度调研报告**：落盘至 **`docs/design/10c-macro-sawtooth-and-breakthrough-report.md`**，结构清晰：
   - ① 核心结论与需修正的文档 10 参数预警（若仿真反证文档 10 初值不合理，直接用数据推翻并给修正值）；
   - ② 600 关 + 深渊完整数学公式与 12 域总览参数表；
   - ③ 锯齿波停留时长/连穿长度仿真结果与 $M_{\text{side}}$ 敏感度矩阵；
   - ④ 灵石 × 器魄 × 灵气/神识三轴错位卡点设计表；
   - ⑤ `realms.ts` & `heartDemon.ts` 新旧参数完整对照表与破境返场验证；
   - ⑥ V21 老档映射修正表与 Phase A 自动化数值验收断言清单。
3. **完成前必跑**：
   - 运行 `scripts/research/grandTowerPacingSim.ts` 确认输出与报告数据 100% 一致；
   - 运行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && npm run typecheck && npm run test` 确认零破坏既有代码。
