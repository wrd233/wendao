# 11g1 · 第一轮大 Goal（电脑 1 · Codex A）：统一境界上限 × 大道自然经验破限 × 早期护道人 × 世界 BOSS 经济与每日循环 × 轮回天门四印与太古神器引擎

> **三路跨电脑并行总览（2 轮收官 · 当前第 1 轮）**：
> - **电脑 1 · Codex A（本 Goal）**：分支 `codex/v11-r1-macro-caps-rebirth` —— 全部宏观养成、境界上限、大道自然经验破限、10 分钟护道人前移、世界 BOSS 局外经济与每日 15 分钟 Routine、轮回天门四印与 9 件太古神器引擎、V21 存档校验与多日仿真脚本。
> - **电脑 2 · Codex B**（[11g2-codex-b-round1-goal.md](11g2-codex-b-round1-goal.md)）：分支 `codex/v11-r1-worldboss-combat-artifacts` —— 5 尊世界 BOSS「割草 × 攻坚」实时战斗引擎、太古神器战内规则、柔性凡胎界壁与 `10e` 防崩坏预算融合。
> - **会话 3 · Antigravity**（[11g3-antigravity-round1-goal.md](11g3-antigravity-round1-goal.md)）：分支 `agy/v11-r1-player-loop-ui-craft` —— 世界 BOSS 大厅/HUD/Canvas 墨画渲染器、太古神器殿三选一、10 分钟首发护道人仪式、每日四拍与前路三站全套双端水墨 UI。
> - **共享只读契约已预提交冻结**：`src/types/game.ts` 与 `src/data/playerLoopContract.ts` 已在基线分支提交推送，**第 1 轮严禁修改这两个文件与 `src/store/**`**，确保第 2 轮三分支合并 **0 冲突**！

---

以下正文可直接完整发给 **电脑 1 的 Codex（Codex A）** 执行：

---

请作为《问鼎长生录》**宏观架构、经济循环、轮回神器与 V21 存档核心工程师（Codex A · 第 1 轮）**，深入全面地实现 [docs/design/11-player-loop-worldboss-and-dao-cap.md](docs/design/11-player-loop-worldboss-and-dao-cap.md) 的全部宏观引擎、数据层、存档校验与多日数值仿真。

### 一、跨电脑 Git 启动铁律（开工前必做）
```bash
git fetch origin
git checkout -B codex/v11-r1-macro-caps-rebirth origin/agy/v9-grand-tower-ui-and-integration
```
完成后全部改动必须提交至 `codex/v11-r1-macro-caps-rebirth` 并 **`git push -u origin codex/v11-r1-macro-caps-rebirth`**，以供跨电脑第 2 轮合拢！

### 二、必读规范与只读共享契约
1. `docs/design/01-core-constitution.md`（宪法与负面清单）
2. `docs/design/11-player-loop-worldboss-and-dao-cap.md`（本轮唯一总纲）
3. `docs/design/10e-unified-numerical-and-implementation-contract.md`（600 关大盘与防崩坏红线）
4. `docs/specs/STAR_DAO_GUARDIANS_AND_COMBAT_SPEC.md`（15 位护道人结构）
5. **共享只读契约（只读导入，严禁改动）**：`src/data/playerLoopContract.ts`、`src/types/game.ts`

### 三、严格文件所有权边界（零合并冲突红线）
* **你独占新建的模块（均须配高覆盖单元测试）**：
  1. `src/engine/realmCapEngine.ts` + `src/engine/realmCapEngine.test.ts`
  2. `src/engine/daoMasteryEngine.ts` + `src/engine/daoMasteryEngine.test.ts`
  3. `src/engine/reincarnationArtifactEngine.ts` + `src/engine/reincarnationArtifactEngine.test.ts`
  4. `src/engine/worldBossMetaEngine.ts` + `src/engine/worldBossMetaEngine.test.ts`
  5. `src/engine/futureHorizonEngine.ts` + `src/engine/futureHorizonEngine.test.ts`
  6. `scripts/research/v11PlayerLoopSim.ts`（5 天首世 + 20 天四世多画像模拟脚本）
* **你独占修改的既有文件**：
  * `src/data/daoLadder.ts`、`src/engine/daoLadderEngine.ts`
  * `src/engine/starGuardians/engine.ts`
  * `src/engine/prestigeEngine.ts`
  * `src/engine/saveEngine.ts`
  * `src/engine/natalCraft/growth/index.ts`、`src/engine/natalCraft/growth/training.ts`
  * `src/engine/caveGrid.ts`、`src/engine/alchemyEngine.ts`
  * 以及上述文件对应的既有 `.test.ts` 单测文件
* **绝对禁止修改（属于 Codex B / Antigravity / 冻结基线 / 第 2 轮连线）**：
  * `src/types/game.ts`、`src/data/playerLoopContract.ts`、`src/store/**`、`src/components/**`
  * `src/engine/modifierEngine.ts`、`src/engine/attributeEngine.ts`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/engine/towerInk/**`、`src/engine/combat/**`、`src/engine/balanceAudit.test.ts`

---

### 四、六大核心工程交付物（深度、全面、一次做实）

#### 交付 1 · `src/engine/realmCapEngine.ts`：统一境界承载上限 × 七大道破限权威真源
- 消费 `REALM_CAP_TABLE` 与 `DAO_CAP_OVERRIDE_TABLE`，导出：
  - `getUnifiedRealmCaps(state)`：返回当前境界基础上限；
  - `getEffectiveCapsWithDao(state): EffectiveCapsSnapshot`：叠加以下三项后返回全七维最终有效上限与可读拆解行 `lines`：
    1. **七大道有效阶位破限**（`effectiveDaoTier(state, dao)`）：
       - 剑道：武器等级上限 `+5/+10/+18/+28/+42/+58/+80`，跨阶/虚影衰减削弱 `12%..100%`；
       - 心/星道：护道人转数提前解封 `+0/+1/+1/+2/+3/+4/+5`（`t≥4` 提前 1 境开 L2 仙蛊，`t≥6` 提前 1 境开 L3 仙窍，`t=7` 筑基起直开九转满威 + L4 铭刻），战力承接 `+10%..+100%`；
       - 阵道：练功大阵效率上限 `+15%..+200%`，`t≥4` 提前解封 `6×6` 阵盘；
       - 丹道：可服丹药品阶 `+0/+0/+0/+1/+1/+2/+2/+3` 大境，丹毒与精丹承载 `1.15×..3.0×`；
       - 脉/宗/商道按表对应破限；
    2. **太古轮回神器破限叠加**（跨世永不封印）：
       - `star_myriad_seal`：护道人解封额外 `+2` 阶（5★ 为 `+3` 阶）；
       - `kunlun_forge_anvil`：武器强化上限无视境界额外 `+25..+50` 级；
       - `primordial_dao_stele`（5★）：副大道享受 50% 破限联动额度；
       - `eternal_chronicle`（5★）：凡间境界压制衰减统一减半；
    3. **玩家可读 UI 拆解行**（`lines.weapon / lines.guardian / lines.formation / lines.alchemy / ...`）：直接给出 `baseLabel`、`overrideLabel`（如 `剑道大宗师破限 +42`）、`effectiveLabel`（如 `金丹 Lv.100 + 破限 +42 = Lv.142`），供 Antigravity UI 直接渲染零重复计算。
- **接入既有引擎**：
  - 在 `src/engine/natalCraft/growth/index.ts` 与 `training.ts` 中，导出 `effectiveWeaponEnhanceCap(state, stars)`（保留原 `enhanceCapFor(stars)` 100% 向后兼容不破坏旧单测！），允许强化引擎在具备剑道破限或 `kunlun_forge_anvil` 时突破旧星阶/境界上限（沿用现有阶梯成本曲线，零白嫖）；
  - 在 `src/engine/caveGrid.ts` 中导出 `evaluatePracticeArrayBonus(state, summary)`：实现阵道「聚灵练功大阵」倍率（受 `effectiveCaps.formationPracticeCap` 与 `heaven_palm_bottle` 放大），让五行相生洞府直接转化为肉眼可见的修为与挂机加速度；
  - 在 `src/engine/alchemyEngine.ts` 中导出 `canConsumePillTier(state, pillId)` 与 `effectiveAlchemyCap(state)`：支持丹道破限跨境服高阶丹与丹毒承载放大。

#### 交付 2 · `src/engine/daoMasteryEngine.ts` + 丹脉 7 重扩齐（`daoLadder.ts` & `daoLadderEngine.ts`）
- **扩齐七道全 7 重**：在 `src/data/daoLadder.ts` 中把 `alchemy_sage`（丹道）和 `meridian_innate`（脉道）补齐至 `maxTier: 7`（5 重「大宗师」、6 重「无上大宗师」、7 重「丹道尊者 / 脉道尊者」），保持既有 1~4 重条件与奖励 100% 不破坏！
- **自然实践经验系统**（`daoMasteryEngine.ts`）：
  - `readDaoMastery(state): DaoMasteryState`、`daoExpToTier(exp): number`（基于 `DAO_MASTERY_EXP_THRESHOLDS`）、`daoMasteryProgress(state, dao)`（当前经验、下重阈值、进度 0..1）；
  - `grantDaoPracticeExpPatch(state, dao, rawExp, source?)`：自动叠加 `primordial_dao_stele`（×2.0~×3.2）和 `heaven_palm_bottle`（丹/阵道 +80%~+100%）加成，单调累加 `daoMastery.exp[dao]` 并刷新 `daoMastery.naturalTier[dao]`，同步维护 `everDaoTiers[dao]`；
  - 定义清晰、克制的日常实践经验表 `DAO_PRACTICE_XP_EVENTS`（推关/强兵/升星 → 剑道；请星/护道人升转/仙蛊/世界 BOSS 带队 → 星/心道；洞府建阵/练功阵结算/护山大阵 → 阵道；开炉/压炉/服丹 → 丹道；冲穴/淬体/渡劫 → 脉道；仙坊买卖/掌眼 → 商道；弟子/分身/夺脉 → 宗道）；
  - **双轨取高合流**：在 `src/engine/daoLadderEngine.ts` 中改造 `daoTier(state, id)` 为 `Math.max(state.daoTiers[id] ?? 0, state.daoMastery?.naturalTier?.[id] ?? 0)`（当 `state.daoMastery` 缺省时 100% 退化为原逻辑，老测试零波动！）。

#### 交付 3 · 开局前 15 分钟护道人前移（`src/engine/starGuardians/engine.ts`）
- 改造 `starPoolUnlocked(state, 'standard')`：支持在 **`state.realmIndex >= STARTER_GUARDIAN_UNLOCK_REALM || state.bestTowerWave >= STARTER_GUARDIAN_UNLOCK_STAGE`**（即炼气圆满或过 `1-10`）立即开启！
- 新增 `canClaimStarterGuardian(state)` 与 `claimStarterGuardianPatch(state, choice: StarterGuardianChoiceId)`：
  - 仅接受 `long_gong / wu_yong / bo_qing`；一次性幂等（写入 `starterGuardianPicked: true`），发放该五转护道人并自动编入 1 号出战席位 + 赠送 `STARTER_GUARDIAN_BONUS_TOKENS`（10 张请星令）+ 记入星道初启经验；
- 升级 `unlockedGuardianSlots(state)` 与 `effectiveGuardianProgression(state, owned)`：
  - 完全对接 `getEffectiveCapsWithDao(state)`（炼气圆满 1 席 → 筑基 2 席 → 金丹 3 席 → 元婴/星道6重 4 席；转数、L2 仙蛊、L3 仙窍、L4 铭刻解封全面受心/星道破限与 `star_myriad_seal` 提前解锁！）；
  - 保留原有单测所有边界行为，新增早期解锁、首礼防重领、心道尊者筑基提前解封九转的完整单测！

#### 交付 4 · `src/engine/worldBossMetaEngine.ts`：世界 BOSS 局外经济、3 日蓄积讨伐令、90% 扫荡、镇世魂晶商店与每日 15 分钟 Routine
- `readWorldBossState(state, now)` & `syncWorldBossTicketsPatch(state, now)`：
  - 过 `2-50`（100 关）自动初始化并配发初始 2 枚讨伐令；其后每 12 小时补 1 枚，默认上限 `WORLD_BOSS_TICKET_CAP = 6`（持有 `world_bell` 时上限 `+2` 且额外提速）；
- `getWorldBossAvailability(state, bossId)`：返回是否开启日常讨伐、是否开启真身斩杀、当前最高碎管数、是否可 90% 一键扫荡；
- `settleWorldBossBattlePatch(state, outcome: WorldBossBattleOutcome, now)`：
  - `daily_raid`：扣 1 枚讨伐令，按 `barsBroken` 与 `WORLD_BOSS_BAR_MILESTONES` 计算本场「镇世魂晶」+ 对应档仙蛊精粹/器魄 + 首次刷新高管阶梯一次性首破奖（幂等去重 `claimedBarMilestones`）；叠加 `star_myriad_seal`（+25%）与 `world_bell`（5★ +40%）；同步给剑道与心道发放自然经验；
  - `true_kill`（不扣讨伐令）：胜利写入 `everSlain = true`、`lifeSlain = true`，首杀发放 `firstKillCrystals` 一次性魂晶大包；
- `sweepWorldBossPatch(state, bossId, now)`：需 `bestBarsBroken >= 1` 且有讨伐令，按 `Math.max(1, Math.floor(bestBarsBroken * 0.9))` 一键即时结算；
- **镇世魂晶商店**（`WORLD_BOSS_SHOP_ITEMS` & `buyWorldBossShopItemPatch(state, itemId)`）：
  - ① 兑换「轮回信物」（`8` 魂晶 / 枚，无浪费上限校验，直接推进轮回天门天命印）；
  - ② 兑换「请星令包 / 尊者星陨玉 / 仙蛊精粹大包 / 仙窍灵材」（严格按 09 门禁，未解锁不卖）；
  - ③ 兑换「指定常规/尊者护道人魂印碎片」（长线 7~14 天明确追梦锚点）；
- **每日 15 分钟四拍 Routine 评估**（`readDailyRoutineSummary(state, now)` & `markDailyBeatPatch(state, beatId, now)`）：按本地自然日滚动，追踪「收菜开奖 / 世界 BOSS 讨伐 / 三核升级与推塔 / 请星与丹阵」四拍进度。

#### 交付 5 · `src/engine/reincarnationArtifactEngine.ts` + `prestigeEngine.ts` + `futureHorizonEngine.ts`
- **轮回天门四印评估器**（`evaluateReincarnationGate(state): ReincarnationGateStatus`）：
  - 按 `state.reincarnationCount` 匹配 `REINCARNATION_GATE_SPECS[min(count, 3)]`（第 1 世目标：金丹大道 + 锁妖塔 `4-50` 200 关 + 斩杀赤炉冥渊主真身 + 集齐 3 枚轮回信物）；
  - **兼容性铁律**：在 `grandTowerScale === 600` 模式下 `canReincarnate(state)` 校验四印齐备（旧 100 层老单测路径保持原 `realmIndex >= 5` 不炸现有测试！）；同时导出 `canReincarnateByGate(state)` 供 UI 与新测试显式调用；
- **9 件太古轮回神器系统**：
  - `rollArtifactChoices(state, random)`: 第 1 次轮回 **100% 锁定弹出启世三神器（`ten_thousand_swords_box / spring_autumn_mirror / star_myriad_seal`）3 选 1**；第 2 世起从未拥有且满足 `minRebirthIndex` 的池中抽 3 件不重复（全收集后改为给出可升星候选或魂晶礼）；
  - `pickReincarnationArtifactPatch(state, id)`：幂等收入 `owned[id] = 1` 并清空 `pendingChoices`；
  - `upgradeReincarnationArtifactPatch(state, id)`：消耗 `ARTIFACT_UPGRADE_CRYSTAL_COST[stars]` 枚镇世魂晶升星（`1★ → 5★`）；
  - `readArtifactAggregateBonuses(state)`：聚合 9 件神器全部生产/经济/破限/收集羁绊（集齐 3 / 6 / 9 件触发全局收藏羁绊）；
- **`prestigeEngine.ts` 跨世留存升级**：
  - 兵解/重入凡尘时：**100% 永久保留 `daoMastery`、`reincarnationArtifacts`、`starterGuardianPicked`、`worldBoss.crystals / tickets / everSlain / bestBarsBroken / claimedBarMilestones`**，仅将 `worldBoss.records[*].lifeSlain` 与 `worldBoss.lifeRebirthSeals` 重置为本世待证状态；并在轮回结算 patch 中写入 `reincarnationArtifacts.pendingChoices = rollArtifactChoices(...)`！
- **`futureHorizonEngine.ts`**：导出 `readFutureHorizonStations(state, maxCount = 3)`，动态过滤已解锁站点、计算玩家当前已囤资源与推荐囤货进度（如灵草库存、镇世魂晶距 3 枚轮回信物还差几天讨伐）。

#### 交付 6 · `saveEngine.ts` V21 校验 + `scripts/research/v11PlayerLoopSim.ts` 长线仿真
- `saveEngine.ts`：保持 **`SCHEMA_VERSION = 21`** 不变，严格校验 `worldBoss / reincarnationArtifacts / daoMastery / dailyRoutine / starterGuardianPicked` 五个可选字段（缺省老档 100% 正常读取，非法值安全报错），补齐 V21 往返单测！
- `scripts/research/v11PlayerLoopSim.ts`：用真实引擎跑通两组画像仿真（每日 15 分钟上线）：
  - **画像 A（极简三核党：只盯境界 + 护道人 + 武器 + 每日世界 BOSS，零小游戏）**：验证在第 **4~5 天**达成第一世轮回天门四印，并在选完任意启世神器后 **< 30 分钟**爽穿前世 `1~200` 关；
  - **画像 B（深耕单道党：加练阵道练功阵/丹道/剑道）**：验证大道自然经验在多世内稳步冲到宗师→尊者并实打实触发破限红利，第 **15~20 天**打通 4 世飞升！

### 五、验证与推送红线
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test -- --maxWorkers=4 --testTimeout=30000
npm run build
npx tsx scripts/research/v11PlayerLoopSim.ts
```
全部通过后提交并推送：
```bash
git add -A
git commit -m "feat(v11-r1-a): implement unified realm caps, dao mastery overrides, early guardians, world boss meta, rebirth gate & 9 artifacts"
git push -u origin codex/v11-r1-macro-caps-rebirth
```
汇报清单须包含：修改文件列表、所有新增单测数、V11 仿真脚本 5 天首世与 20 天四世关键指标数据表、以及留给第 2 轮 `worldStore` 连线的极简调用清单。
