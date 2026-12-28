# 10f2 · Codex B 大合拢开发 Goal：乘区防崩坏治理、单画布无缝连闯、校准战意、5 关微观生态与心魔乱入 AI

> **一轮双机并行交付说明**：本 Goal 将原 Phase 1/2/3 中全部**多系统乘区止血、同域防崩坏预算、单画布不停顿无缝连闯战斗引擎、校准战意、12 域微观 5 关生态与三类心魔乱入怪 AI**聚合为一次性完整交付，与 **电脑 1 的 Codex A**（[10f1-codex-a-big-goal.md](10f1-codex-a-big-goal.md)）严格零文件重叠并行，完成后由主分支一次合拢即得全量可玩版。  
> **共享契约已预提交冻结**：`src/types/game.ts`（新增 V21 可选字段）与 `src/data/grandTowerContract.ts`（纯类型与常数）已提交在主分支，**严禁修改这两个文件**！

以下正文可直接交给 **电脑 2 的 Codex（Codex B）** 执行。

---

请作为《问鼎长生录》**战斗核心、多系统防崩坏与连闯引擎工程师（Codex B）**，严格按 [10e-unified-numerical-and-implementation-contract.md](10e-unified-numerical-and-implementation-contract.md) 完成全部战斗与防崩坏核心开发。

### 一、必读文档与冻结契约
先检查当前分支与工作区，保护已有改动，然后通读：
1. `docs/design/01-core-constitution.md`、`docs/design/08-dao-attachment-and-minigame-master-spec.md`
2. **`docs/design/10e-unified-numerical-and-implementation-contract.md`（唯一冻结实施真相源！）**
3. 参考审计报告：`docs/design/10d-anti-break-and-heart-demon-report.md`、`docs/design/10c-macro-sawtooth-and-breakthrough-report.md`
4. 共享只读契约：`src/data/grandTowerContract.ts`、`src/types/game.ts`

### 二、严格文件所有权（严禁触碰 Codex A / 前端 / Store 文件）
* **你独占新建的模块（须附完整单元测试）**：
  1. `src/engine/domainBudget.ts` + `src/engine/domainBudget.test.ts`
  2. `src/engine/towerInk/chainPush.ts` + `src/engine/towerInk/chainPush.test.ts`
  3. `src/engine/towerInk/demonIntrusion.ts` + `src/engine/towerInk/demonIntrusion.test.ts`
* **你独占修改的现行文件**：
  * `src/engine/natalCraft/growth/battle.ts`、`src/engine/gearSetEngine.ts`
  * `src/engine/battleMedicine.ts`、`src/engine/modifierEngine.ts`、`src/engine/attributeEngine.ts`、`src/engine/singularityEngine.ts`、`src/engine/sinkEngine.ts`
  * `src/engine/towerFusion.ts`
  * `src/engine/towerInk/*`（`index.ts`、`types.ts`、`motion.ts`、`exchange.ts`、`forms.ts`、`ecology.ts`、`skills.ts`、`daoAspect.ts` 等）
  * `src/data/towerEcology.ts`
  * `src/engine/balanceAudit.test.ts` 及上述文件对应的既有 `.test.ts` 单测文件
* **严禁触碰**（防止双机合并冲突）：
  * `src/types/game.ts`、`src/data/grandTowerContract.ts`、`src/components/**`、`src/store/**`
  * 一切 Codex A 独占文件（`src/data/{grandTower,realms,heartDemon,abyss,towerMilestones}.ts`、`src/engine/{grandMigration,heartDemonEngine,idleChestEngine,horizonMilestones,towerProgress,towerAutoEngine,offlineEngine,resourceDisclosure,progressionEngine,tribulationEngine,saveEngine,chainedOnboarding,bottleneckDiagnosis}.ts`、`src/engine/natalCraft/growth/{index,target26}.ts`）

### 三、五大核心交付物详细规格（全部对照 `10e`）

#### 1. 立即止血两处现行核弹级漏洞（`battle.ts` + `gearSetEngine.ts` + `battleMedicine.ts`）
- **修复第五槽双主兵 `7.618×` 漏洞**（`src/engine/natalCraft/growth/battle.ts::originalMaturity` & `gearSetEngine.ts`）：
  - 以 `relicLifetime.slots.weapon` 的真实原件 ID 唯一认定主兵槽；**仅主兵位吃完整淬锋与完整主星乘区**，放入本命第五槽的第二把武器按副槽权重计入（`0.32` 淬锋权重、`1 + 0.12*(starMult - 1)` 副星倍率），护甲继续走 `ward`。检查借练与同物种双原件，补齐单测。
- **统一末端暴伤与暴击期望封顶**（`battleMedicine.ts` + `towerFusion.ts`）：
  - 丹药、光环、星宿带来的暴率与暴伤在战前 `makeInkSetup / makeHordeSetup` 统一封顶与期望核算，彻底杜绝大乘 `critMultiplier` 在末端被二次叠乘到 `11.424×` 的漏洞。
- **支持本世「以魔炼道」成色**（`attributeEngine.ts` / `modifierEngine.ts`）：
  - 读取 `state.demonTribulationBonus`（`0 | 0.12 | 0.25`）：灵气产速按软上限 `+0.25 * hyperbolic(g, 0.25)`；伤害部分绝不独乘，仅送入下方同域旁路池 `X`。

#### 2. `src/engine/domainBudget.ts` · 同域防崩坏总预算引擎（消灭 `38,000×` 鸿沟）
- 严格落实 `10e §3.2` 与 `10d §③`：
  - 基于 `DOMAIN_BUDGET_SPECS`（域 1 `L=2.5, S=1.00, K=0.85`；域 2~3 `L=2.5, S=1.12, K=0.85`；域 4~7 `L=4.5, S=1.60, K=2.60`；域 8~12 `L=5.8, S=1.60, K=2.60`）；
  - 保留主脊梁独立成长（境界武道 × 小境 × 必修经脉 × 主兵基准淬锋与星级）；
  - 将**副印**与浅尝池、三大吞金槽（`leyline + swordVault + starDust` 改为加算增量入 `X`，剔除地脉投影重复计算）、星盘、洞府投影、四件套/道果/金丹/底蕴可选溢价、以魔炼道成色 `g`、护道/战备丹等旁路统一收口进 `P × B`（`P = 1 + min(S-1, primaryOnly)`, `B = 1 + (L/S - 1) * X / (X + K)`）；
  - 同步收口同域 EHP 预算 `1 + (√L - 1) * H(ΔEHP, 1.5)`；
  - 接入 `towerFusion.ts::makeInkSetup / makeHordeSetup` 战前冻结快照（同时标定主攻击、护道与独立定时伤害，不二次压缩派生回响；生产/种田/炼丹/温养收益不受任何影响！）；
  - 明确验收目标：在 `balanceAudit.test.ts` 中实测 8 个代表性境界，严格满足 **`A < B < C < D`**、**`D / A ≤ L`**（大乘 ≤ 5.8×）、**单道深耕 `C` 稳定压过浅尝杂修 `B`**、主印 6→7 阶仍有 10%~18% 真实台阶！

#### 3. `src/engine/towerInk/chainPush.ts` · 单画布不停顿无缝连闯 + 校准「战意连斩」
- **单画布常驻无缝连闯引擎**：
  - 扩展 `ArenaState` & `InkSetup`（保留旧单关 `createArena / stepArena / runInkDuel` 100% 向后兼容！），新增无缝连闯控制接口：
    - `advanceChainStage(arena: ArenaState, nextSetup: InkSetup, options?: { isBossClear?: boolean; intrusion?: DemonIntrusionSpec | null })`:
      1. **不销毁/不重建 `ArenaState`**，保留玩家坐标、朝向、护盾、充能、护道状态与连闯战意层数；
      2. 触发 **0.7 秒（`84 ticks`）无阻塞转场态**（`arena.chainTransition = { fromStage, toStage, remainingTicks: 84, stampLabel }`），期间自动磁吸地面残余掉落，玩家可自由走位调息；
      3. 有限调息：普通关过关回血 **`+12%` maxHp**，尾数 5/10 头目关回血 **`+25%` maxHp**（绝不回满）；
      4. 战意层数 `+1`（上限 `12`），转场结束瞬间围绕玩家安全外圈开启墨涡传送门刷出下一关敌人，战斗零停顿续接！
    - 导出 `ChainRunSummary` 结构与实时连闯状态快照，供前端直接渲染右上角「见好就收」、顶栏 0.7s 朱砂落印与「本趟连闯总战报」。
- **校准后的「战意连斩」严格实现（`10e §5.1`）**：
  - 满 12 层：**攻速节拍 `+9%`**（**只改 `config.frequency = Math.round(baseFrequency * (1 + atkSpdBonus))`**，在现有速度凝击完成后生效，**严禁修改 `attack`、`magicPower` 或 `player.speed`**！）；
  - **大招正回能 `+15%`**（仅放大 `charge12` 正向增量，绝不改 `cdr`）；
  - **移速 `+18%`** 仅在 `arena.mode === 'manual'` 生效，`auto` 托管严格保留原步幅，并顺手修好斩岳自动挥砍前锁定挥砍距离防空刀的问题；
  - 升层只从下一段动作按剩余相位重定时，不倒算绝对时刻。

#### 4. `src/data/towerEcology.ts` & `src/engine/towerInk/ecology.ts` · 12 域微观 5 关反大杂烩编排 + 硬墙与旧王威压
- 当 `setup.grandStage` 启用（或 `state.grandTowerScale === 600`）时，用 `toGrandStageRef(stage)`、`grandDomShape(slot)`、`grandStageHpBudget(slot)`、`grandStageThreatMult(slot)`、`grandStageTimeLimitSec(slot)` 驱动：
  - **微观 5 关鲜明反差（绝不再 3 波拼盘！）**：
    - `slot % 5 === 1`（`blitz`）：单波高密度割草潮（纯虫潮/纯疾狼，低定力，碾压 3~5 秒清屏）；
    - `slot % 5 === 2`（`formation`）：清晰单兵种阵型对抗（如玄甲盾墙+后排三连弩 / 爆蛛链雷）；
    - `slot % 5 === 3`（`elite`）：1~2 只高辨识度精英对决（双鬼影刺客 / 狂暴撞柱巨兽 / 母巢拆点）；
    - `slot % 5 === 4`（`anomaly`）：快波 + 变数舞台（35% 概率附带一只逃窜灵宝小妖，同时天然承接高心魔乱入）；
    - `slot % 5 === 0`（`miniboss`）：独立名号小头目 + 1 招招牌预警技；
    - `slot ∈ {15, 30, 45}`（`hardwall`）：硬核守门精英/重甲领主，`×1.28` 敌方威胁 + 明显定力盾，提供真实压抑卡点；
    - `slot === 50`（`domain_boss`）：12 域各自专属镇域大妖王（半血暴走 + 域特征机制 + 60 秒宽容限时）。
- **旧域妖王专属 `×2.60` 境界威压**（`towerFusion.ts`）：
  - `InkSetup` 新增可选 `oldBossAwe?: boolean`（与 `OLD_DOMAIN_BOSS_AWE_MULT = 2.6`），仅对已通关且已破境的旧域第 50 关妖王生效（首通、新域、心魔乱入一律不吃），保证返场 3~4 秒爽快融化旧王！

#### 5. `src/engine/towerInk/demonIntrusion.ts` · 三类高危高价值「心魔乱入怪」AI 与斩魔泄洪
- 在 `ArenaState` 接入心魔档位劫化增幅（`HEART_DEMON_TIERS`：二档血 `+15%`/频 `+10%`，三档血 `+32%`/频 `+18%` + 随机 1 条入魔词缀：`frenzy 狂暴 / ward 灵盾 / thorns 反震 / haste 疾行`）；
- 实现三类专属乱入目标（由 `InkSetup.demonIntrusion` 注入，入场锁定种子防重抽）：
  1. **`crimson_goblin`（猩红贪宝妖）**：背负流金宝囊外圈高速游走 `12 秒` 后遁走，不主动秒杀玩家；限时内击杀触发 `intrusionOutcome: 'goblin_slain'`；遁走不判战败；
  2. **`corrupted_general`（劫化妖将）**：1.35× 体型 + 高额护盾与入魔词缀，高威胁硬仗；击杀触发 `intrusionOutcome: 'general_slain'`；
  3. **`demon_avatar`（心魔化身）**：血煞剑影镜像 Boss，高机动强攻势带破招预警；**击杀瞬间触发「斩魔泄洪」全屏震墨清场事件（清掉场上残余非王小怪并写入 `demonBurstTick` 供前端播清屏炸墨特效）**，返回 `intrusionOutcome: 'avatar_slain'`！

#### 6. `src/engine/balanceAudit.test.ts` · 防崩坏与战意回归防线
- 完整并入 `10d §⑦` 的基础养成边界断言 + 第五槽唯一主兵断言 + 8 境界同域预算断言（`A < B < C < D`、`D/A ≤ L`）+ 校准后战意短窗 `< 70%` 断言；同时确保仓库原有全部 314 个测试文件零破坏！

### 四、提交与验证红线
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test -- --maxWorkers=4 --testTimeout=30000
npm run build
```
* 全部新建模块（`domainBudget`、`chainPush`、`demonIntrusion`）必须配有高覆盖单元测试。
* 完成后提交到独立分支 `codex/v9-combat-chain-antibreak` 并推送远端，汇报修改文件列表、实测 `D/A` 对照表与战意短窗验收数据。
