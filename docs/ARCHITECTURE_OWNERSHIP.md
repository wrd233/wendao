# V15 架构所有权、分支拓扑与文件写入锁

> **目标**：让四路主力（Codex 1 / Codex 2 / Dot 1 / Dot 2）在 Wave 1 全速并行、**零合并冲突**，并由 Antigravity 在 Wave 2 串行合拢。

---

## 1. Git 分支与独立 Worktree 拓扑

主工作树 `/Users/wangrundong/work/游戏时间` 当前滞留 `agy/v11-r2-integration` 上的本地未提交 UI 修改，**严禁在其上直接切分支或覆盖**。全部 V15 独立 worktree 统一创建于 `/Users/wangrundong/work/wendao-v15/`：

| 角色 | 专属分支 | 独立 Worktree 路径 | 起点 | 波次权限 |
|---|---|---|---|---|
| **Antigravity（基座）** | `v15/base` | `/Users/wangrundong/work/wendao-v15/base` | `14891402` + 预合拢 `14G1` + `14G2` | Wave 0 建立并冻结 |
| **Codex 1（经济主程）** | `v15/codex-economy` | `/Users/wangrundong/work/wendao-v15/codex-economy` | `v15/base` | Wave 1 写经济/存档/Store |
| **Codex 2（战斗主程）** | `v15/codex-combat` | `/Users/wangrundong/work/wendao-v15/codex-combat` | `v15/base` | Wave 1 写战斗/预算/报价 |
| **Dot 1（战斗设计部）** | `v15/dot-combat-design` | `/Users/wangrundong/work/wendao-v15/dot-combat-design` | `v15/base` | Wave 1 只读 `src/` |
| **Dot 2（UX 与审计部）** | `v15/dot-ux-audit` | `/Users/wangrundong/work/wendao-v15/dot-ux-audit` | `v15/base` | Wave 1 只读 `src/` |
| **Antigravity（集成）** | `v15/integration` | `/Users/wangrundong/work/wendao-v15/integration` | `v15/base` | Wave 2/3 串行合拢与 UI 验收 |

**严禁操作**：禁止修改或强推 `origin/agy/v11-r2-integration`、`origin/codex/14g*`、`origin/dot/14g*` 及其他历史分支；禁止任何子 Agent 清理或操作其他人的 worktree。

---

## 2. Wave 1 文件写入白名单（硬锁）

| Agent | 允许写入路径（白名单） | 明确禁止写入（只读） |
|---|---|---|
| **Codex 1** | `src/engine/progressionEconomy/**`、`src/data/progressionEconomy/**`、`src/engine/saveEngine.ts`、`src/engine/historicalSave.ts`、`src/engine/grandMigration.ts`（删除或清理）、`src/store/worldStore.ts`、`src/types/game.ts`（见 §4 协同规则）、`src/engine/{prestigeEngine,ascensionEngine,daoLadderEngine,sectEngine,alchemyEngine,offlineEngine,progressionEngine,bazaarEngine,cloneEngine,frontierRushEngine,worldBossMetaEngine,idleChestEngine,swordDaoEngine,craftDisclosure,itemAvailability,tutorialDirector,tribulationEngine,modifierEngine}.ts`、`src/engine/marketDao/**`、`src/engine/caveDao/**`、`src/engine/swordDeck/**`、`src/engine/starGuardians/**`（抽卡方案 A 与误购拦截，不改战斗试演内核）、`src/data/{daoAttachment,grandTower}.ts`（仅经济/器魄/清理列）、`src/data/natalCraft/compactKeys.ts`（清理死键）、`vite.config.ts`（如拆 `world-data↔world-rules` 需要）、`scripts/research/v13IdlePacingSim.ts`、`scripts/research/v15-economy/**`、以及 §3 归属 Codex 1 的共享表列与对应 `*.test.ts`。 | `src/engine/combatBudget/**`、`src/data/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/towerInk/**`、`src/cloud/recovery.ts`（保原子性只读，除非总控审批）、`docs/design/14g*`（历史只读）。 |
| **Codex 2** | `src/engine/combatBudget/**`、`src/data/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/domainBudget.test.ts`、`src/engine/towerFusion.ts`、`src/engine/towerFusion.test.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/towerInk/**`（单源票据、Observation、试演场引擎入口）、`scripts/research/14g2/**`、`scripts/research/v15-combat/**`、以及 §3 归属 Codex 2 的共享表列与战斗慢测试优化。 | `src/store/worldStore.ts`、`src/engine/saveEngine.ts`、`src/types/game.ts`、`src/engine/progressionEconomy/**`、`src/engine/prestigeEngine.ts`、`scripts/research/v13IdlePacingSim.ts`、UI 组件、`docs/design/14g*`。 |
| **Dot 1** | 仅允许写入 `docs/design/v15-combat/**` 与 `scripts/research/v15-combat/**`（纯调研/校验脚本，禁止写 `src/`）。 | **全量 `src/`、根目录配置、`package.json`、`docs/design/14g*` 全部只读**。 |
| **Dot 2** | 仅允许写入 `docs/design/v15-ux-arch/**`（规格书、清理清单、活文档终稿修订提案、回归与盲测剧本）。 | **全量 `src/`、根目录配置、`package.json`、`docs/design/14g*` 全部只读**。 |
| **Antigravity** | 独占 `v15/base` 活文档、`v15/integration` 串行合拢与 Wave 3 UI/视听收口。 | 不与 Wave 1 并发写任何子分支源码。 |

---

## 3. 四张解冻共享表的按列所有权切分

原冻结的四张核心合同表在 V15 正式解冻，但严禁两路同改同一导出结构：

| 共享文件 | Codex 1 独占列（经济 / 产出 / 抽卡 / 七道） | Codex 2 独占列（战斗曲线 / 域预算 / 考题） | 交叉改动处理 |
|---|---|---|---|
| `src/data/grandTowerContract.ts` | `GrandLootBox*`、`IdleChest*`、`HorizonMilestone` 与经济/器魄挂钩常量 | `grandDomShape`、`grandStageHpBudget`、`grandStageThreatMult`、`grandStageTimeLimitSec`、`DOMAIN_BUDGET_SPECS` / `domainBudgetFor`、`GrandStageRole`、心魔战斗限额 | 须先提接口变更单，由 Antigravity 在 `v15/integration` 串行合入 |
| `src/data/fiveDomainsContract.ts` | `DISCLOSURE_REGISTRY` 经济/邀约元数据（Wave 3 合入，Wave 1 尽量不动） | `GRAND_DOMAIN_ENEMY_REALMS`、`REALM_SUPPRESSION_TUNING`、`majorRealmTierOf` | 同上 |
| `src/data/playerLoopContract.ts` | `DAO_MASTERY_EXP_THRESHOLDS`（40,000 方案乙）、`DAO_CAP_OVERRIDE_TABLE`、`WORLD_BOSS_DAILY_TICKETS/TICKET_CAP/TICKET_REGEN_MS/SWEEP_RATIO`、抽卡首礼常量（按符号归属，不按行号切分） | `WORLD_BOSS_RAID_DURATION_SEC`、`WORLD_BOSS_KILL_DURATION_SEC`、`WORLD_BOSS_MAX_BARS/BAR_MILESTONES`、`WORLD_BOSS_SPECS` 战斗机制字段 | 严格按导出符号归属修改，跨组改动经 `v15/integration` 串行合入 |
| `src/engine/natalCraft/growth/training.ts` | `smithPrice24`、`trainingPrice24`、`enhanceCumulativeCost`、价格/消费校验 | `enhanceMultiplierFor`、`enhanceStepDelta`、`enhanceBonusFor`（战斗倍率段） | 若需同步改函数签名，提变更单走 Wave 2 串行 |

---

## 4. 已完成的跨线合拢里程碑（V15 收官归档）

1. **`legacyMigrationFloorCap` 两段式硬切**：已于 Wave 2 在 `v15/integration` 彻底清除全部读写与类型占位，当前全仓 `src/` 0 残留。
2. **`investment.ts` 切接正式 `quoteCombatInvestment`**：已于 Wave 2 合拢落盘，展示层 `InvestmentReading.tsx` 仅乘 100 一次，Lv78 选中态实测 8.83:1 对比度。
3. **宿主试演零写隔离**：已于 Wave 3 合拢时在 `src/App.tsx` 接入 `[data-practice-active="true"]` 暂停挂机读秒与 15 秒自动写档，实测试演期间整页主档字节级零写入。
4. **云恢复原子性保护**：全三波重构期间 `src/cloud/recovery.ts` 对象哈希始终保持 `e702c838db8feeb9ff79a3e4d43e6fc6ce8740cb` 零改动。
