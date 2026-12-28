# 10f1 · Codex A 大合拢开发 Goal：600 关大盘经济、破境重塑、外部心魔状态机、局外三大惊喜与 V21 迁移

> **一轮双机并行交付说明**：本 Goal 将原 Phase 1/2/3 中全部**宏观经济、大盘数据、破境、外部心魔状态机、局外惊喜与 V21 迁移**聚合为一次性完整交付，与 **电脑 2 的 Codex B**（[10f2-codex-b-big-goal.md](10f2-codex-b-big-goal.md)）严格零文件重叠并行，完成后由主分支一次合拢即得全量可玩版。  
> **共享契约已预提交冻结**：`src/types/game.ts`（新增 V21 可选字段）与 `src/data/grandTowerContract.ts`（纯类型与常数）已提交在主分支，**严禁修改这两个文件**！

以下正文可直接交给 **电脑 1 的 Codex（Codex A）** 执行。

---

请作为《问鼎长生录》**大盘经济、破境、心魔状态机与 V21 存档工程师（Codex A）**，严格按 [10e-unified-numerical-and-implementation-contract.md](10e-unified-numerical-and-implementation-contract.md) 完成全部核心后端引擎与数据层开发。

### 一、必读文档与冻结契约
先检查当前分支与工作区，保护已有改动，然后通读：
1. `docs/design/01-core-constitution.md`、`docs/design/09-progressive-economy-and-onboarding-master-spec.md`
2. **`docs/design/10e-unified-numerical-and-implementation-contract.md`（唯一冻结实施真相源！）**
3. 参考报告：`docs/design/10c-macro-sawtooth-and-breakthrough-report.md`、`docs/design/10d-anti-break-and-heart-demon-report.md`
4. 共享只读契约：`src/data/grandTowerContract.ts`、`src/types/game.ts`

### 二、严格文件所有权（严禁触碰 Codex B / 前端 / Store 文件）
* **你独占新建的模块（须附完整单元测试）**：
  1. `src/data/grandTower.ts` + `src/data/grandTower.test.ts`
  2. `src/engine/grandMigration.ts` + `src/engine/grandMigration.test.ts`
  3. `src/engine/heartDemonEngine.ts` + `src/engine/heartDemonEngine.test.ts`
  4. `src/engine/idleChestEngine.ts` + `src/engine/idleChestEngine.test.ts`
  5. `src/engine/horizonMilestones.ts` + `src/engine/horizonMilestones.test.ts`
* **你独占修改的现行文件**：
  * `src/data/realms.ts`、`src/data/heartDemon.ts`、`src/data/abyss.ts`、`src/data/towerMilestones.ts`
  * `src/engine/towerProgress.ts`、`src/engine/towerAutoEngine.ts`、`src/engine/offlineEngine.ts`、`src/engine/resourceDisclosure.ts`
  * `src/engine/progressionEngine.ts`、`src/engine/tribulationEngine.ts`、`src/engine/saveEngine.ts`
  * `src/engine/chainedOnboarding.ts`、`src/engine/bottleneckDiagnosis.ts`
  * `src/engine/natalCraft/growth/index.ts`、`src/engine/natalCraft/growth/target26.ts`
  * 以及上述文件对应的既有 `.test.ts` 单测文件
* **严禁触碰**（防止双机合并冲突）：
  * `src/types/game.ts`、`src/data/grandTowerContract.ts`、`src/components/**`、`src/store/**`
  * `src/engine/modifierEngine.ts`、`src/engine/attributeEngine.ts`、`src/engine/singularityEngine.ts`、`src/engine/sinkEngine.ts`、`src/engine/battleMedicine.ts`、`src/engine/gearSetEngine.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/towerFusion.ts`、`src/engine/towerInk/**`、`src/data/towerEcology.ts`、`src/engine/balanceAudit.test.ts`

### 三、为了保证你的分支独立 100% 通过全量既有测试（极重要！）
* **`grandTowerScale === 600` 双轨共存策略**：
  * 为避免在合拢前打断由 Codex B 独占的 `balanceAudit.test.ts` 及旧 100 层回归契约：**`createInitialState` 暂保留旧默认值（合拢时由集成步骤统一切换默认 600 并同步更新旧测试）**；同时提供显式入口 `createGrandInitialState(now)` 与全套 `state.grandTowerScale === 600` 路径（所有新增大盘规则、停掉后台偷推新关、实时 `I(s)`、新破境表、新深渊 `601+` 在 `grandTowerScale === 600` 时 100% 生效；未设 `600` 时完美保持原有逻辑，保证你分支上 `npm run typecheck && npm run test` **全绿无一报错**！）。
  * `parseSave` 必须已经完成对所有 `10e §六` 新 V21 可选字段的严格合法性校验与往返序列化；并导出 `migrateSaveToGrandTower600(state)` 供合拢阶段与单元测试直接验证。

### 四、五大核心交付物详细规格（全部对照 `10e`）

#### 1. `src/data/grandTower.ts` · 12 域 600 关 + 601+ 深渊数值与破境真源
- 完整导出 12 个凡间天域元数据（名称、水墨主题色、对应 `realmIndex`、域段 `domainSegment`、主兵规划 `Lv/★`、镇域妖王 ID、域内关键机制解锁节点表）。
- 精确实现 `10e §2.2` 收敛后的实时挂机灵石曲线 **`grandIdleStonesPerMin(stage)`**（`1-1 = 18.0/分`、`1-5 = 36.0/分`、`1-50 ≈ 194.9/分`、`12-50 ≈ 337,435.5/分`，总跨度 `~18,746×`，**100% 沿用 `training.ts` 原价**；`601+` 深渊渐近封顶 `3.75 × I(600)`）。
- 导出 `grandIdleEssencePerMin(state, stage)`：严格遵守文档 09，`stage < 65` 或铸剑炉未开返回 `0`，其后分段 `6/32 → 9/100 → 12/170 → 15/280`。
- 导出 **12 域大破境与四档小境（`minorSubStage: 0|1|2|3`）真源表** `grandRealmSpec(domainIndex)`：
  - `cultivationMultiplier` 开局 `1.0`，开阁后 `1.6 × 3.2^d`；
  - 四档灵气消耗 `ceil(0.18Q) / ceil(0.24Q) / ceil(0.32Q) / Q`，每期 `cap = ceil(1.25 × target)`，并导出 `grandCultivationBarView(state)` 供前端进度条始终显示当前期可操作小目标（保证破境新初肉眼进条快 `2.15×~5.00×`）；
  - `grandRealmForce(domainIndex) = 2.55^d`、小境战力 `G(k) = [1.00, 1.38, 1.90, 2.62]`；
  - 导出 **`isEligibleForOldDomainBossAwe(state, stage)`**：仅当 `stage` 是第 50 关镇域妖王、且该关已通关、且玩家已完成该域对应破境时返回 `true`（供 Codex B 施加专属 `×2.60` 威压）。

#### 2. 挂机实时印钞 + 5 分钟封存单元「金光奇遇」（`idleChestEngine.ts` + `towerAutoEngine.ts` + `offlineEngine.ts` + `resourceDisclosure.ts`）
- 当 `state.grandTowerScale === 600`：
  - `towerAutoEngine.ts` 彻底禁止在后台自动推进未通关主线新关（不再偷推 `bestTowerWave`）；
  - `offlineEngine.ts` 与在线滴答合并原 `25% + 75%` 为统一实时产速 `grandIdleStonesPerMin(bestTowerWave)`，从 `1-1` 起零延迟全额生效（无需先拓印第 10 层），叠加「道心通明」在线期 `+30%`（不倒算离线、不加成金光与劫池）；
  - **`src/engine/idleChestEngine.ts`** 严格落实 `10e §4.2` 抗闹钟拆箱合约：按累计有效在线+离线秒数每满 **300 秒（5 分钟）** 封存 1 个 `IdleChestUnit`（基于确定性序号抽样，`12%` 触发金光，其中 `6%` 本单元灵石双倍、`6%` 附赠一只按 09 门禁过滤的 `idle_fortune_box`），导出 `accrueIdleChestPatch(state, dtSec, stonesPerSec, essencePerSec)`、`claimIdleChestPatch(state)`、`previewIdleChest(state)`，并单测证明**变速产速下 1 次整领 / 12 次拆分领 / 每分钟领的总奖金、秘匣件数与残余基数 100% 严格一致**！

#### 3. 外部「心魔劫煞」完整状态机与反套利引擎（`src/engine/heartDemonEngine.ts` + `tribulationEngine.ts`）
- 严格落实 `10e §4.1` 全部六条反套利护栏，导出纯函数 patch 接口（供前端与 `towerActions` 接入）：
  - `createDefaultHeartDemonPool()`、`readHeartDemonSnapshot(state)`（返回当前刻度、档位、可用操作、锁/未锁劫池与冷却倒计时）；
  - `igniteHeartDemonPatch(state, targetTier: 30 | 70)`（「引煞燃魔」，绝不降低已更高的刻度，绝不直达 100）；
  - `calmHeartDemonPatch(state)`（「静心涤魔」归 `0`，不动旧 `heartDemon` 业障）；
  - `recordExternalDemonSourcePatch(state, source: 'demonic_fire' | 'waste_pill' | 'auction_seize')`（`+10 / +5 / +15`，严格封顶 `85` 且不削减已更高的自然刻度）；
  - `rollStageDemonEncounter(state, stage, predictedPressureZ, seed)`：按历世高水位 `heartDemonFrontier` 判定资格（`stage === F + 1` 才合格；刷旧关返回 `qualified: false`、`q = 0`）、计算真实压力 `q = qualified ? clamp((z * tierHpSpeed - 0.60) / 0.40, 0, 1) : 0`、锁定本关乱入事件（`light_pouch / crimson_goblin / corrupted_general / demon_avatar`；满 100 且合格必出 `demon_avatar`）；
  - `settleDemonStageClearPatch(state, payload)`（逐关原子结算：推进 `F`、自然涨魔 `+4/+6/+8` 或无压力旧关 `-8`、按 `q` 滚劫池、处理贪宝 360m / 化身 720m 滚动现金冷却 + 60m 滚动 6 分劫池上限 + 非现金轨跨阶胚/特材包 + 斩魔清零与 10 分钟道心通明）；
  - `cashOutDemonPoolPatch(state, reason: 'voluntary' | 'domain_clear' | 'defeat')`（主动撤离/域尾 100% 结，战败未锁池折半且心魔留 `floor(0.6g)`，已通主线关与基础收益永不回滚）；
  - `openGrandLootBoxPatch(state, boxId)`（按 09 消耗口门禁发奖、去重防重领）；
  - **`tribulationEngine.ts` 接入「以魔炼道」**：支持可选参数 `useDemonRite?: boolean`，二档/三档雷压 `×1.20 / ×1.40`，渡大境成功清空外魔并将 `demonTribulationBonus` 按 `max(旧, 0.12 | 0.25)` 本世取高（绝不复乘），首次带魔渡该大境发一只按 09 门禁过滤的 `tribulation_box`。

#### 4. 藏剑淬锋「剑鸣大成」（`src/engine/natalCraft/growth/index.ts` & `target26.ts`）
- 仅在付费淬锋成功时触发确定性抽样（`90%` 正常 `+1`、`8.5%` 免费多 `+1`、`1.5%` 红金顿悟多 `+2`），在 `GrowthReceipt` 中附带可选 `critJump?: 0 | 1 | 2` 供 UI 播特效；
- 严格截断于 `min(enhanceCapFor, 用户目标)`，溢出不存入下颗星、不折现、绝不跳过 2★~5★ 器魄升星墙；`trainTo26` 逐次重读实际新等级、达标立停、绝不多扣灵石。

#### 5. V21 无损迁移引擎 + 前方目标预告带（`grandMigration.ts` + `horizonMilestones.ts` + `saveEngine.ts` + `chainedOnboarding.ts` + `bottleneckDiagnosis.ts`）
- `src/engine/grandMigration.ts`：实现 `10e §六` 精确 15 点映射表 `migrateLegacyFloorToGrandStage(oldWave)`（`0/1/5/10/15/25/32/40/47/55/70/80/90/95/100 → 0/1/50/70/100/150/200/250/300/350/400/450/500/550/600`，`>100` 用 `600 + round((w-100)*50/15)`）、幂等 `migrateSaveToGrandTower600(state)`（只执行一次、旧钱包保原值不放大、保留旧里程碑 ID 已领身份、设置 `legacyMigrationFloorCap` 供战斗槽临时保底）。
- `src/engine/horizonMilestones.ts`：导出 `readHorizonMilestones(state, count = 2): HorizonMilestone[]`，返回前方最近 2 个具象诱饵节点（如 `1-5 挂机灵石翻倍`、`1-10 炼气圆满开藏剑阁`、`1-15 机制神兵二选一`、`1-25 心魔初启`、`1-50 镇域妖王渡劫筑基`、`2-15 铸剑炉升星` 等全 12 域关键锚点）。
- `chainedOnboarding.ts` & `bottleneckDiagnosis.ts`：在 `grandTowerScale === 600` 分支下同步对齐 `1-1 ~ 2-50` 锚点，保持旧 100 层分支零回归。

### 五、提交与验证红线
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test -- --maxWorkers=4 --testTimeout=30000
npm run build
```
* 全部新建模块必须有完整单测（覆盖 `10e` 全套边界、防闹钟不变性、刷旧关 `0.00`、外部养魔封顶 `85`、淬锋星限截断、以魔炼道本世取高、15 点迁移幂等性与 V21 往返序列化）。
* 完成后提交到独立分支 `codex/v9-grand-economy-demon-core` 并推送远端，汇报修改文件列表与实测结果。
