# Wave 1 派发任务书 · Codex 1（经济、总账与 V22 硬切主程）

> **执行模型**：Codex 6.3 Astra（**注意 5 小时额度硬窗 & 跨机协作**：严格按下方 Milestone 顺序推进，**每完成一个 Milestone 立刻跑对应单测、`git commit` 并 `git push origin v15/codex-economy`**！若临近 5 小时限额，立即把已完成进度推送远端并留 20 行 `docs/design/v15-economy-checkpoint.md` 写明下一 Milestone 接续点，方便冷却后无缝续跑，也便于 Dot 线并行预检！）
> **工作分支**：`v15/codex-economy`（起点 `v15/base`，已推送至 `origin`）
> **独立 Worktree**：本机 `/Users/wangrundong/work/wendao-v15/codex-economy`（若在另一台电脑执行，先 `git fetch origin` 并从 `origin/v15/codex-economy` 检出独立 worktree）
> **Node 环境**：每个命令前务必确保 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（`node -v` 须为 `v24.x`）。

---

## 0. 开工前 3 分钟必读（只读这 4 份，不要通读整个 `14g*`）

1. `AGENTS.md`
2. `docs/V15_DECISION_CHARTER.md`（9 项锁定铁律，严禁违背）
3. `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md`（重点 §5 经济契约）
4. `docs/ARCHITECTURE_OWNERSHIP.md`（核对你的文件写入白名单与跨线协议）

补充只读参考（按需 `git show` 查阅具体段落，不要复制进代码树）：
- 14G1 缺陷追踪：`docs/design/14g1/NEXT.md`（已在 `v15/base` 工作树内）
- 14G4 抽卡方案 A 与七道方案乙原始数据：`git show origin/dot/14g4-daos-gacha-ecosystem:docs/design/14g4/V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md`

---

## 1. 文件写入边界（红线，严禁越界）

- **独占可写**：`src/engine/progressionEconomy/**`、`src/data/progressionEconomy/**`、`src/engine/saveEngine.ts`、`src/engine/historicalSave.ts`、`src/engine/grandMigration.ts`、`src/store/worldStore.ts`、`src/types/game.ts`（见下方跨线约定）、经济/宗门/炼丹/离线/抽卡/轮回/七道/商册/守阵/剑匣引擎与测试、`src/data/playerLoopContract.ts`（L1–L175 经济与七道段）、`src/data/grandTowerContract.ts`（经济/长生匣列）、`src/data/grandTower.ts`（器魄产出列）、`src/engine/natalCraft/growth/training.ts`（价格列）、`vite.config.ts`（仅拆循环分块需要）、`scripts/research/v13IdlePacingSim.ts`、`scripts/research/v15-economy/**`。
- **绝对禁止修改（Codex 2 独占）**：`src/engine/combatBudget/**`、`src/data/combatBudget/**`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/towerInk/**`。
- **绝对保护**：保留 **`src/cloud/recovery.ts`** 云存档恢复原子性；不修改 `docs/design/14g*`；不碰 `investment.ts` 的 `towerChange` 适配边界（Wave 2 合拢后统一切换正式 `quoteCombatInvestment`）。
- **跨线防报错约定**：`src/types/game.ts` 中的 `legacyMigrationFloorCap?: number` 在 Wave 1 暂留这一行加 `/** @deprecated Wave2移除 */` 注释（因 `domainBudget.ts` 由 Codex 2 同步删读取），但你必须在经济/存档侧彻底清除其所有读写、序列化与迁移逻辑。

---

## 2. 5 小时分阶段施工清单（按优先级逐项 Commit）

### Milestone 1（P0 · 目标 ≤60 min）：修绿 `settlement.test.ts` 4 类 5 个真红灯 + 误购拦截
先跑 `npm run test -- src/engine/progressionEconomy/settlement.test.ts` 复现 5 个失败，逐类真修（严禁改松断言或提高产率掩盖）：
1. **跨世重复领独立玩法首奖与练习**（`marketDao/worldBridge.ts`、`caveDao/worldBridge.ts`、`prestigeEngine.resetMortalLife`、`worldStore.ts`）：明确区分“本世证明 / 历世最佳 / 账号级已兑现水位 / 账号级已领唯一奖”；累计型仅计新增差值，离散型仅认新 ID，晚到旧快照不得回退水位；新增战绩（如新一印）仍正常给付。
2. **外门产量随时间切片消失**（`sectEngine.ts` 的 `advanceSect`、`offlineEngine.ts` 的 `settleSideIncome`）：以显式小数/分数余量按品种/来源落账，确保 0.1s、23s、300s、28,800s 整段与跨刷新在同封顶下严格守恒；换岗/权重变化不反算旧余量。
3. **五星掌天瓶路径不一致**（`alchemyEngine.ts`、`offlineEngine.ts`）：统一 `creditAlchemyResult`、在线炉次与闭关入库口径，确认废丹不升级、不双倍套用。
4. **手动淬体零收益仍扣气发经验**（`progressionEngine.ts` 的 `temperBody`、`worldStore.ts`）：先算真实增量，增量为 `0` 时原子拒绝，不扣灵气、不发脉道练习经验。
5. **满阶/唯一物误购拦截**：拦截满阶护道人兑换本体（防净亏碎玉）、15 人蛊/窍全满时继续购买蛊精粹/窍材、已持有唯一古宝重复扣料/扣石；补单元测试覆盖精确余额通过与非法态原子拒绝。

> 验收并 Commit 1：`npm run test -- src/engine/progressionEconomy/settlement.test.ts` 全绿。

---

### Milestone 2（P0 · 目标 ≤60 min）：硬切清爽 V22 存档 + 死代码清理
依据铁律 1（游戏未上线，不背老档迁移包袱）：
1. 将 `src/engine/saveEngine.ts` 的 `SCHEMA_VERSION` 升级为 `22`；读档时凡 `schemaVersion !== 22` 一律返回 `null`。
2. 彻底删除 `migrateV20ToV21`、`legacyV20Privileges`、`grandMigration.ts` 中的旧百层迁移与 `legacyMigrationFloorCap` 读写逻辑、相关 `compactKeys.ts` 死键及全经济模块中的 `legacyV20Privileges` 分支（`daoAttachment.ts`、`ascensionEngine.ts`、`modifierEngine.ts`、`swordDeck/equipment.ts`、`returnLedger/strike.ts`、`itemAvailability.ts`、`historicalSave.ts`、`craftDisclosure.ts`、`swordDaoEngine.ts`、`daoLadderEngine.ts`、`tutorialDirector.ts`、`tribulationEngine.ts`、`grandTower.ts`）。
3. 清理未挂载的旧 `claimIdleChest` UI 死入口（核实 `GatheringCoffer.tsx` 与 `worldStore.ts` 中无活跃挂载的遗留路径；保留仍在 `towerAutoEngine.ts` / `idleChestEngine.ts` 实际运行的合法结算函数）。
4. 保持 `src/cloud/recovery.ts` 完整可用；同步清理或改写因删除 V20/V21 迁移与 `legacyV20Privileges` 而失效的旧单测（如 `grandMigration.test.ts`、`v21DaoPhase1.test.ts`、`v21SectPhase2.test.ts`、`returnLedger/live.test.ts`、`cultivationDisclosure.test.ts`、`loadoutPreview.test.ts` 等），补充 **V22 往返序列化与非 V22 拒绝测试**。

> 验收并 Commit 2：`npm run typecheck` 通过，V22 存档测试与云恢复测试全绿。

---

### Milestone 3（P1 · 目标 ≤90 min）：抽卡方案 A + 七大道方案乙
1. **新手自选双人初缘（方案 A，严禁上方案 B）**（`src/engine/starGuardians/**`、`worldStore.ts`、`saveEngine.ts`）：
   - 普通池新增 2 席未持有普通大能自选状态（持久化到 V22 存档，跨世保留、不重置）。
   - 首次兑现前允许换选；自然抽卡命中普通大能时若未中任一尚缺目标，则改发其中 1 位仍缺席者（不增发卡、不抬稀有度、不动尊者/保底原账）；其他正规渠道获得同角色亦自动填席；两人齐备后终身关闭并退回原愿单。
   - 补 10,000 抽确定性蒙特卡洛测试（种子 `0x14d400a1`），核验双核齐备 `P50≈22`、`P99≤60` 抽，总出货数与原池严格一致。
2. **七大道方案乙**（`src/data/playerLoopContract.ts` L1–L175、`src/engine/daoLadderEngine.ts`、`worldStore.ts`、`saveEngine.ts`）：
   - 阈值改为 `[120, 400, 1200, 3000, 7500, 18000, 40000]`。
   - 落地三通道解耦：① 全账号共享主动授业学额（`480 XP/日`、7 日上限 `3,360`、初始 `1,440`、按标准实练 `36 XP/分`、日限 `1,260 XP` 与真实成果权重发放，禁止空操作与跨世薅学额）；② 后台自然递减（阵 `15 XP/h`，宗 `3 XP/趟` 且 24h 单钟上限 `120` 趟，三席不三倍叠学习时钟；首 `3,200` 足额，其后 `20%`）；③ 账号级一次性有限首证（不可跨世重刷，不占日历学额，按契约 §5.2 权重配置）。
   - 补单测验证：四画像单调、单道专精 T7 落入 `67–151` 天、全道 T3 ≤24 天、空操作（锁货/拆摆/空压炉/0 收益淬体）返 `0 XP`、轮回不重发首证。

> 验收并 Commit 3：抽卡方案 A 与七大道方案乙单测全绿。

---

### Milestone 4（P1 · 目标 ≤60 min）：99→100 关器魄平滑曲线 + `returns.csv` 分叉修复 + 拆循环分块
1. **99→100 关器魄平滑过渡**（`src/data/grandTower.ts` 及关联产出函数）：
   - 定位 F99 `0.1875/min` → F100 `0.09/min`（-52%）断崖根因。
   - 设计连续平滑无跌落曲线，**硬约束**：① F95→F120 及更高层无单步骤降；② F200+ 长驻档 8h 基础器魄总量必须受升星账本约束（**严禁 14G3 M 方案式的 3.5× 通胀**，建议控制在原 F200 曲线 `1.0×–1.45×` 的平滑锚定区间，并给出清晰数学说明与 D1/8h/D30 仿真对比表）。
2. **排查并修复 `returns.csv` 消费分叉**：定位“过夜 8h 多 1 器魄反而少升 20 级”与 D30 主动档分叉的首笔触发交易（排查 `scripts/research/14g1/` 或 `v13IdlePacingSim.ts` / 经济策略判定），修复根本原因并给出修前/修后对照数据。
3. **消除 `world-data ↔ world-rules` 循环分块警告**：运行 `npm run build` 定位 Rollup 循环依赖链路（重点排查 `src/data/` 反向引用有状态 `src/engine/` 模块），解耦后确认 `npm run build` 零循环分块警告。

> 验收并 Commit 4：`npm run build` 零循环警告，D1/8h/D30 仿真输出至 `scripts/research/v15-economy/`。

---

### Milestone 5（收口 · 目标 ≤30 min）：全量验收与极简交接
1. 依次执行：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build
   git diff --stat v15/base..HEAD
   ```
2. 核对改动文件 100% 落在白名单内；推送 `v15/codex-economy` 至 `origin`。
3. 写一份 ≤120 行的 `docs/design/v15-economy-handoff.md`，仅列出：① 最终完整 SHA 与各 Commit 说明；② 4 类真账/V22/方案 A/七道乙/99→100 曲线的关键数字结果；③ `typecheck / test / build` 实测结果（若有非本线慢超时用例单列说明）；④ 留给 Wave 2 `v15/integration` 的明确接线事项（如 `types/game.ts` 中 `@deprecated legacyMigrationFloorCap` 待删、`investment.ts` 待切 `quoteCombatInvestment`）。
