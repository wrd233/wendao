# 12g2 · 工程线大 Goal（Codex 深度引擎）：600 关唯一披露真相源引擎 × 偏爽快型境界道压与越境破限

> **三路并行总览（零合并冲突）**：
> - **冻结只读契约**：[src/data/fiveDomainsContract.ts](../../src/data/fiveDomainsContract.ts) 与 `src/types/game.ts` 已冻结，**本轮严禁修改**！
> - **12g1 美术线**：独占 `public/art/mountain/**` 与切图脚本。
> - **12g2 工程线（本 Goal）**：独占披露真相源引擎、境界道压引擎、战斗道压接入、越境破限接入及全套 Vitest 回归测试。
> - **12g3 前端线（Antigravity）**：独占 `src/App.tsx`、`src/components/**`、样式与交互。

---

以下正文可直接复制发给 **Codex 深度工程线** 执行：

---

请作为《问鼎长生录》**核心系统与战斗数值引擎工程师（12g2）**，基于已冻结规范 [docs/design/12-five-domains-disclosure-and-suppression-spec.md](docs/design/12-five-domains-disclosure-and-suppression-spec.md) 与只读契约 [src/data/fiveDomainsContract.ts](src/data/fiveDomainsContract.ts)，一次性完成 **600 关唯一披露真相源引擎**、**偏爽快型境界道压引擎（含实战战斗接入）** 与 **越境破限机制** 的开发和全量 Vitest 验证。

### 一、严格文件所有权边界（零冲突红线）
* **你独占新建的模块（须配完整 Vitest 单测）**：
  1. `src/engine/disclosureEngine.ts` + `src/engine/disclosureEngine.test.ts`
  2. `src/engine/realmSuppression.ts` + `src/engine/realmSuppression.test.ts`
* **你独占修改的既有文件**：
  * `src/engine/realmCapEngine.ts`（及 `src/engine/realmCapEngine.test.ts`）—— 接入越境通关破限逻辑
  * `src/engine/towerInk/mortalBarrier.ts` 或 `src/engine/towerInk/index.ts` / `exchange.ts` / `lifetime.ts`（精确查明伤害结算点后最小侵入式接入道压）及对应 `towerInk/*.test.ts`
  * `src/engine/equipmentDisclosure.ts`（确保 `showForgeHall / showInscribeHall / showAnnalsHall` 在 600 关新模式下与 `disclosureEngine` 一致，同时不破坏旧 100 层老测试！）
  * `src/engine/progressionUnlocks.ts`（如有需要保持与新 600 关披露口径一致，不破坏旧测试）
* **绝对禁止修改（属于冻结契约 / 12g1 / 12g3）**：
  * `src/data/fiveDomainsContract.ts`、`src/types/game.ts`
  * `src/App.tsx`、`src/components/**`、`src/styles/**`、`src/store/**`
  * `public/art/**`

---

### 二、四大核心工程交付物

#### 交付 1 · `src/engine/disclosureEngine.ts`：600 关唯一披露真相源引擎
完整消费 `FIVE_DOMAIN_TABS`、`MOUNTAIN_BUILDINGS`、`DISCLOSURE_REGISTRY`，导出以下纯函数（零 React/Store 依赖，供前端线无缝接入）：

1. **`evaluateDomainTabs(state: GameState): DomainTabStatus[]`**
   - 实现「方案 B」开局渐显：
     - `1-1` 开局仅 `tower`（演武）与 `cultivation`（修行）的 `visible = true, unlocked = true`；
     - 满足 `appearStage` 或 `appearRealmIndex`（或老档已拥有该域进度 / 已轮回飞升）时 `visible = true`；
     - 满足 `unlockStage` 或 `unlockRealmIndex`（或历史解锁）时 `unlocked = true`，否则返回清晰的 `lockedHint` 供底栏雾锁占坑提示。
2. **`evaluateDisclosureNode(state: GameState, id: DisclosureNodeId): DisclosureNodeStatus`** & **`evaluateAllDisclosures(state: GameState): Record<DisclosureNodeId, DisclosureNodeStatus>`**
   - 严格区分 `unlockKind`：
     - `'stage'`：`bestTowerWave >= unlockStage` 即解锁（**允许越境提前撬开！**）；
     - `'realm'`：`realmIndex >= unlockRealmIndex` 才解锁（本体神通：洞府、丹房、分身、宗门、封核、法则、深渊）；
     - `'stage_or_realm'`：二者满足其一即解锁；
     - `'stage_and_realm'`：二者同时满足才解锁（如轮回天门同时检查 `evaluateReincarnationGate(state).ready || state.reincarnationCount > 0`；引雷台/灵脉争霸/大乘飞升按真实条件）。
   - **三态雾锁判定 (`shrouded` / `teaser` / `unlocked`)**：
     - 已满足解锁条件（或老存档历史已持有对应进度，如 `reincarnationCount > 0`、`ascensionCount > 0`、已有对应系统数据）→ `state: 'unlocked'`（标 `reason: 'legacy'` 防止 V21 老档倒退锁死！）；
     - 未解锁，但 `bestTowerWave >= teaserStage || realmIndex >= teaserRealmIndex` → `state: 'teaser'`（仙山显示雾锁剪影 + 铭牌条件 + 望山预告卡）；
     - 其余极远期 → `state: 'shrouded'`（隐入云巅厚云，不制造早期认知噪音）。
   - 生成人类友好的 `progressHint`（例如 `"还差 6 关（当前 1-4 / 需 1-10）"`、`"需突破至金丹大道"`、`"还差 2 枚轮回信物"`）。
3. **`evaluateMountainBuildings(state: GameState): MountainBuildingSnapshot[]`**
   - 返回仙山 10 座建筑的实时状态快照（包含对应的 `DisclosureNodeStatus` 与 `highlight`：优先高亮当前刚解锁未访问或与下一个目标最紧密的建筑）。
4. **`readNextDisclosureMilestones(state: GameState, limit = 3): DisclosureNodeStatus[]`**
   - 按 `unlockStage` 升序返回玩家前方最近的 `limit` 个尚未解锁的 L1 节点，直接喂给演武首页顶部的「未来三站」极简预告条！
5. **`isGearSubTabUnlocked(state: GameState, tab: GearSubTabId): boolean`**
   - 统一返回藏剑阁 5 个收束子页签（`enhance / form / forge / inscribe / annals`）的解锁状态，保证从底栏【器阵】或从仙山【铸剑台 / 引雷台】进入看到同一真相。

#### 交付 2 · `src/engine/realmSuppression.ts`：偏爽快型「境界道压」纯计算引擎
消费 `MAJOR_REALM_TIER_BY_INDEX`、`MAJOR_REALM_NAMES`、`GRAND_DOMAIN_ENEMY_REALMS`、`REALM_SUPPRESSION_TUNING` 与 `toGrandStageRef`：

1. **`getEnemyRealmForStage(stage: number)`**：
   - `stage <= 600` 按所属大域（`1..12`）查 `GRAND_DOMAIN_ENEMY_REALMS`；
   - `stage >= 601` 返回真仙境（`enemyMajorTier: 8`, `enemyRealmLabel: '真仙境'`）。
2. **`evaluateRealmSuppression(state: Pick<GameState, 'realmIndex' | 'grandTowerScale'>, stage: number): RealmSuppressionReadout`**
   - **仅在 `grandTowerScale === 600` 时生效**（旧 100 层老存档/老回归测试返回 `kind: 'even', damageDealtMult: 1, damageTakenMult: 1`，100% 不破坏既有数值回归！）；
   - 按 `majorGap = enemyMajorTier - playerMajorTier` 映射：
     - `majorGap <= -1` → `'dominance'`（`1.15 / 0.88`）
     - `majorGap === 0` → `'even'`（`1.0 / 1.0`）
     - `majorGap === 1` → `'cross_one'`（`0.74 / 1.18`，偏爽快型！）
     - `majorGap >= 2` → `'cross_two_plus'`（`0.36 / 1.85`）
   - 若玩家持有降低凡间压制的太古神器（例如 `eternal_chronicle` 5★ 或 `readArtifactAggregateBonuses(state).mortalSealRelief`），支持按 `mortalSealRelief` 合理折减 `cross_one / cross_two_plus` 的压制幅度（给轮回期提供“神器破道压”爽感！）；
   - 输出清晰可读的 `badgeText`（如 `"越境道压 · 输出 -26%"`、`"同境争锋"`、`"境界威压 · 输出 +15%"`）和 `detailText`。

#### 交付 3 · 实战战斗接入道压（`src/engine/towerInk/**`）
- 仔细阅读 `src/engine/towerInk/` 中 `mortalBarrier` 的全部调用点，以**完全一致、干净、无副作用的方式**把 `evaluateRealmSuppression(state, stage)` 接入 600 关锁妖塔实战伤害与承伤计算：
  - 我方对敌人造成伤害乘以 `suppression.damageDealtMult`；
  - 敌人对我方造成伤害乘以 `suppression.damageTakenMult`；
  - 同步暴露到战斗状态快照/结算上下文中，方便前端演武 HUD 与战败诊断直接展示道压提示；
  - **注意**：绝不破坏现有 100 层流派回归、世界 BOSS、以及已有 `towerInk` 单测！

#### 交付 4 · 越境通关防反杀破限（`src/engine/realmCapEngine.ts`）
- 检查 `DISCLOSURE_REGISTRY` 中带 `crossRealmCapBypass` 的节点：
  - 当玩家在 `grandTowerScale === 600` 下凭实力**越境打通对应关卡**（如炼气期越境过 `2-15` 65 关解锁 2★ 铸剑、筑基期越境过 `2-50` 100 关开 2 号护道席与 3★、过 `4-15` 165 关开 4★、过 `4-30` 180 关开 3 号护道席），在 `getEffectiveCapsWithDao(state)` 中自动放宽对应的 `weaponLevelCap / weaponStarCap / guardianSlots`（取 `Math.max(原上限, 越境解锁下限)`），并在 `lines` 中清晰标明 `"越境破限"`！
  - 确保既有 `realmCapEngine.test.ts` 与所有 V11 回归全绿，同时补充专门测试证明：**炼气期越境打穿 `2-15` 后可真正强化升 2★，不被境界上限反杀**。

---

### 三、硬性验证与验收标准
完成全部开发后，在本机 Node 24 环境下运行并确认全部通过：
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
```
并在 `disclosureEngine.test.ts` 与 `realmSuppression.test.ts` 中显式断言以下业务红线：
1. **开局方案 B**：新档 `1-1` 底栏仅 2 域可见；通 `1-10` 变 3 域；破筑基变 5 域。
2. **彻底消灭元婴四连炸**：验证 `realmIndex = 5`（元婴）节点本身只新增 `nascent_clones` 1 个 L1 核心系统（星盘/请星、名门、轮回天门均已分散到对应关位）。
3. **三态雾锁准确性**：筑基初期时，洞府为 `unlocked`，丹房/仙坊为 `teaser`，合体天道星盘与大乘飞升为 `shrouded`。
4. **偏爽快型道压与越境实测**：
   - 同大境（如筑基初期打筑基圆满 `3-10`）`majorGap === 0`，零道压；
   - 越 1 大境（炼气圆满打 `2-15` 筑基怪）精确触发 `0.74 / 1.18`；
   - 越 2 大境精确触发 `0.36 / 1.85`；
   - 炼气高配构筑在 `towerInk` 实跑中，顶着 `cross_one` 道压仍可真实击败 `2-1`~`2-15` 敌人并解锁 2★ 越境破限；
   - V21 老存档与 100 层老模式回归零破坏。
