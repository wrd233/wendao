# Round 1.5 · U1.5-5｜远端 M1 合拢预检与 V22 六份合成夹具施工单

**只读源码，不切换或执行他人分支，不写生产代码**。此报告仅覆盖下列 point-in-time 远端候选，不将后来结果提前判绿。

## 1 · 本次候选与白名单实审

2026-12-30 17:21（UTC+8），执行 `git fetch origin refs/heads/v15/codex-economy:refs/remotes/origin/v15/codex-economy refs/heads/v15/codex-combat:refs/remotes/origin/v15/codex-combat` 成功，得到：

| 对象 | 完整 SHA | 变更 |
|---|---|---|
| v15/base | `51d7993656ea3dc5174e6cc88e0febb79cbb471f` | 生产 src 树 `93fc5a7866a4a99546632b511add0e28b537b74e` |
| Wave1 Dot 2 | `2ea90040f582d678c20778ad3f74ac8bfaed866d` | 纯文档 |
| E · origin/v15/codex-economy | `b99d0f02ebe0c79c059f7b55f1f1cdd5fd08b981` | M1，13文件 +206/−44 |
| C · origin/v15/codex-combat | `3d9be4c6a19b9728c7ec8645d36047fc5a55df6d` | M1，9文件 +255/−212 |

这次云重连后 clone 为 shallow，`git rev-parse --is-shallow-repository` 为 true，三点 diff 报 no merge base（**不是证明远端历史冲突**）。以下严格使用两点树差 exact base vs exact tip；两份 `git diff --check base tip` 均退出0。不声称已经证明 ancestry；合拢前为两条指定分支补完整父链并执行 `git merge-base --is-ancestor <base> <tip>`、逐提交检查，不可用 shallow 的空父链假签。

| 受影响路径（实际清单逐项） | 归属及本轮裁决 |
|---|---|
| E: src/engine/alchemyEngine.ts、bazaarEngine.ts、caveDao/worldBridge.ts、offlineEngine.ts、prestigeEngine.ts、progressionEconomy/receipts.test.ts（新增）、progressionEngine.ts、saveEngine.ts、sectEngine.ts、starGuardians/engine.ts、worldBossMetaEngine.ts | 均在经济允许范围 |
| E: src/store/worldStore.ts、src/types/game.ts | 单点写入锁归 E，类型协同按所有权 |
| C: src/data/combatBudget/rules.ts、src/engine/combatBudget/pricing.test.ts、pricing.ts、quote.test.ts、quote.ts | 战斗预算/报价允许范围 |
| C: src/data/grandTowerContract.ts、src/engine/domainBudget.test.ts、domainBudget.ts、src/engine/towerInk/mortalBarrier.ts | 预算列/战斗独占允许范围 |

22 个路径无交集、无白名单越界；未改根/包锁/冻结设计、UI、云恢复。四共享表：仅 C 修改 `src/data/grandTowerContract.ts` 的旧预算定义/平滑函数（C:102–114），其他三张未动，E 未动任何共享表，因此**此候选没有共享列实际碰撞**。不能据此承诺未来提交无冲突。所有权 L1–175/176+ 的已知错切仍按 U5 处理：playerLoopContract.ts:167–170 票务，171–174 战斗时长/管数，切按符号。E 后续实现七道还须总控确认 `src/engine/daoMasteryEngine.ts:46-80` 归属，勿借此扩写其他线。

## 2 · 已可供接线的改变（证据为对应远端 SHA 的行号）

| M1 已有（静态事实） | 下一动作／风险 |
|---|---|
| E `src/engine/offlineEngine.ts:133-147` 新增共享 dispatch 封顶按来源分配、独立 cloneStoneCarry / dispatchStoneCarry 与溢出余数；`src/engine/saveEngine.ts:75` 初值、`src/types/game.ts:680-685` 字段。 | 用真实0.1s/23s/整段，加重读、换岗与封顶±边界。不要把不同来源的余量归并或加总草/石。 |
| E `src/store/worldStore.ts:1182-1192` 按已付首领 ID 集合、章数核销，1295–1299 按商胜差仅增量；`src/engine/prestigeEngine.ts:100-109` 留独立玩法账。 `src/engine/caveDao/worldBridge.ts:25,45` 给出 bossIds。 | 保护晚到重复、首领2→1→2、章重复、真实跨世；旧的按 `bossesCleared` 生前缀 ID fallback（1183）不应在标准22路径吞掉不连续或错误身份。无 bossIds 的请求用新规范拒绝/显式不足，禁止按总数猜实物。现只是风险审计，未执行。 |
| E `src/engine/progressionEconomy/receipts.test.ts:21,46,57,81,94,111` 六组（94双参数）新加兑换/巡天道印/账本/淬体/封顶/换岗。 | 运行该七个测试以及 U4 的五个既有失败；真实首转/第一次新奖和五星青瓶不能只凭新增 tests 宣告修绿。重点测成绩和支付游标一致、重复首领ID拒绝；E:saveEngine.ts:341–342 目前仅验 ID 1..5，未验去重或与付过章/首领奖事实一致。 |
| C `src/data/combatBudget/rules.ts:2-9` 已写 V15.I，`src/data/grandTowerContract.ts:102-114` 实平滑 [2,5]/[6,9]，`src/engine/combatBudget/pricing.ts:5-55` 独立四族池及 signed penalty、survival。 | 合拢后实测 608 点边界、极端及负项；新签名 domainBudget(domain,claims,k=1)，BudgetClaim=`Readonly<{eventID:string; axis:'p'|'w'|PermanentFamily|'c'|'e'; value:number; active?:boolean}>`。compileClaims 拒重名，未激活 c 不计；静态读价不能替代真实出战因果。 |
| C `src/engine/domainBudget.ts:29-37` 主兵不再迁移保底，:245–259 一组轴声明；:276 威压旧王须同时≤best 与≤peak。 | 中间来源字串为分类标签（equipped-path/worn-edge/…），不是已证每笔消费不可变事件账。必须用单笔购买导致多路效应、等效拆名、正负同源的反事实检查归因，特别是 `compileClaims` 的重复源与非活动条件和真实族券不混谈；极大有限 u 聚合也检查是否 NaN。 |
| C `src/engine/combatBudget/quote.ts:30-58` 对四参保持签名，明确 INVALID_FLOOR→UNSUPPORTED_MODE（坏方案）→AUTO_ONLY→GRAND_ONLY，新删 MIGRATION 成功理由。 | U5 记录的是基座三拒因，不是当前 C 四拒因。Wave2 U3 UI 未知处理需认第四码；不能把旧 UI 未知返回0。E `src/engine/progressionEconomy/investment.ts:20-32,71` 仍临时 `towerChange`，合拢后只消费四参正式报价，经济不复制公式。 |
| C `src/engine/towerInk/mortalBarrier.ts:20-23` 威压再验 peak；C 生产 towerInk 还未检得 rootEventID/Observation/practiceArena。 | 仍需完整新尝试隔离、15裸卡/48题与单源票具，不能把现有同敌练习或战斗尾回调称作新无价试演。 |

**真实接口断点**：C 从共享表删除旧 primaryCapS / halfSatK / DomainBudgetSpec，这三个旧字段在 C 的生产 `src/` 未查到外部旧读者，但 `scripts/research/14g2/candidates.ts:13` 仍读 S/K。该历史工具不能用来宣称 V15 新核表现。新检查置在经授权的新研究路径，归档样本不可刷新预期。严守所有权，不运行未合拢别人的分支或擅修脚本。

**战斗边界谨慎**：C 的负作用分桶对合法轴允许负值进入 penalty，但 `src/engine/combatBudget/pricing.ts:20-35` 的无效 axis 若附负值可能越过最终分支。对外数据入口须先验轴全集（无效负数、无效正数、NaN、空 ID），有限合计不得溢出；不是建议第二套公式。当前静态检查不作已发生运行时漏洞断言。

## 3 · V22 全硬切与云原子保护（M1 尚未完成，不可进入 Wave 2 绿灯）

| 检查 | 远端 E 本次实读 | 谁补／放行条件 |
|---|---|---|
| 版本、同键、非22拒绝 | `src/engine/saveEngine.ts:47` 仍 SCHEMA_VERSION=21；267 仍接受20；223 仍 migrateV20ToV21；319 仍调用；SAVE_FIELDS 364仍有 legacyMigrationFloorCap，413 校验仍读。 | Codex 1后续清零。保唯一键 `src/saveKey.ts:2`；所有非22直接 null，合法22入档；不能给夹具直接写 schemaVersion 以骗过。 |
| 真器、历史导入、商册 | E `src/engine/saveEngine.ts:316`、`src/engine/marketDao/archive.ts:102` 硬编码21依旧；`src/engine/historicalSave.ts:74` 仍有旧备份入口；`src/types/game.ts:600,810` 旧字段仍存在。 | 删迁移、更新合法22解析与商册归属，不将20/21换头重导；类型占位只允许所有权所定 Wave1 临时过桥，最终删除。 |
| 战斗迁移保底 | C 对 domainBudget、quote及其测试的 legacyMigrationFloorCap/migration 搜索无剩余。 | E后续保存字段清完、Wave2 删除临时类型；全树再查定义、字符串别名、压缩键、测试夹具，不动真正历史可查物权。 |
| 云入档 | E `src/cloud/envelope.ts:84-88` acceptMain 直接拒非21；`src/cloud/recovery.ts:6-27` 锁/侧车回退保持未变。 | 仅更新合法 V22 校验须由总控串行授权（不可私越云锁），不删 restoreSlots、txKey、beforeReplace/previous、绑定印/备份印。实际测试合法22备份上传/恢复；旧档拒绝；写事务前后每级注入中断、重开页面、陈旧/重复写拒绝、侧车不和主卷错配。保留云恢复原子性不代表保留旧迁移。 |
| 新余量、付过首证 | E `src/engine/saveEngine.ts:334-347` 已验部分新账；M1 没升22。 | 所有新字段真 V22 canonical 构造/解析：缺关键字段、负数、非整数、重复 ID、满阶、非有限值拒绝或明确规范；0值合法，范围不可静默截断。 |

**不批准绕行**：没有长期定轨、旧首领增价或新免道具跳旧关；E 的本次 M1 未上初缘 A、七道乙、器魄平滑，不要将旧值视作已验。后续真实 D30 测之前保持待验。

## 4 · 六份标准 V22 构造配方与 Playwright/引擎接口

目录 `v22-fixtures/` 的 6 个 JSON 统一 `schema=v15.fixture.recipe.v1`，字段 fixtureId、baseSourceSHA、targetSaveSchema、seed、clockMs/timezone、notSerializedSave、checkpoint、setup/actions/reject/variants。它们是**可机读构造说明**，不是当前可读的原始玩家档案。只有实际集成生产引擎发出22，才可生成 materialized save。动作 kind=fixture 只在隔离的测试夹具构造层，不能当真人实玩或已挣奖励。kind=pending-interface 是明确未落地的接入门槛，不假设存在函数。递归解析 `$state/$clockMs/$equippedId` 等为同场受控符号；表达式只在测试 harness 显式白名单中计算，**不要 eval JSON**。缺任一真实函数、返回值或门槛即 fail-closed。

| 配方 | 目标及独立反证 |
|---|---|
| [f0-fresh.json](v22-fixtures/f0-fresh.json) | 工厂全新、F0权限、初邀/跳过、20/21拒绝。 |
| [f64-wake.json](v22-fixtures/f64-wake.json) | 筑基R2 F64、8h 回醒真实已得而非“可得”；未亲证/未授权不托管。 |
| [f99-to-100.json](v22-fixtures/f99-to-100.json) | 同R2资格、F99/100及95–120/200边界；8h底薪、匣内未兑/实兑分账。 |
| [f165-investment.json](v22-fixtures/f165-investment.json) | 真报价历史夹具 4-15；已过164，R3 筑基圆满、剑道3、三星60级到70，真实价格、反向报价/预览/差1拒绝。 |
| [first-rebirth.json](v22-fixtures/first-rebirth.json) | 真实首转：R4 F200，赤炉骨君真身，3信物；以生产接口同步商册/守阵、跨世相同旧证不得重领，合法新证一次。 |
| [f600-ascension.json](v22-fixtures/f600-ascension.json) | R10 F600，真正赢镜才准九雷；逐拍守护、重载、错误时间/重复守护与失败不发仙阶。 |

**任务“元婴 4-15”纠误**：F165=(4−1)×50+15；base `src/data/grandTower.ts:97-112` 第4域=R4，:114–146 第5域R4末段、R5自F251起；:318–323 主线破境需要本域50关全过；`src/data/realms.ts:90-103` 生成真实门槛，`src/engine/tribulationEngine.ts:50,69-72` 检查已过层与所有门槛。首世R5@F164不能由正常主线达到；硬设置彼此不合的字段只能检测解析器鲁棒性，不能视为真人元婴档。本配方对应 `src/engine/combatBudget/quote.test.ts:13-21,25-46` 实际 R3 样本，有独立R5 F250后变体，报价题如果改变境界应另报相同新关的对照，严禁混入 canonical 60→70 历史数值。

### 生成、回读与跨端交接

1. 在集成候选的 Node24 隔离 worktree 使用一份当前代码装配器，锁 `sourceSHA`、`srcTree`、lock、种子13、UTC时钟 `2026-01-05T00:00:00Z` (1767571200000ms)。`createGrandInitialState(clockMs)` 新建；若输出不是22，退出 NOT_READY。不得进行21→22转换。fixture专用点位仅 patch 在合成内存，保持工厂其余字段；通过 `readLifetime/projectLifetime` 建真器实物而不是写面板影子。覆盖后校验真实 gate/readInvestment/canStartAscension。若隔离构造仍被新验证器拒绝，保留失败日志/输入，更新构造协议，不恶修验证器。
2. `serializeSave(state,clockMs)`，立即同 clock `parseSave(raw,clockMs)`；要求非空、schema=22 与实际关键字段相同；按第一次合法序列化的 canonical JSON 比较（允许生产列明的规范化，不默许删除新财产）。在每份可读档基础上制作独立负例，绝不把假版本保存为正例。所有策略状态、首次奖与独立 sidecar 必要时按生产 API 生成并在 manifest 明示；不能将历史的用户 sidecar 复制进去。
3. **给 U1.5-2 的 strict QA**：生成物落在仓库外 temp dir；manifest 的每条至少 fixtureId、savePath（真实已 roundtrip 的主卷路径）、generatedSHA（实际 SHA-256 字节摘要）、sourceSHA（40位）、srcTree、clockMs、seed、saveVersion:22、roundtrip:"pass"，独立 sidecar 条目须带键/字节摘要并同所有权。六份 recipe 不可直接注入 localStorage。拒绝缺 manifest、摘要不符、旧 schema、缺浏览器支持；不能静默补造保存内容。仅在全新 Chromium context 写入已生成的合成主卷，再实际开页面点控件；外部媒体/网络禁用，所有保存/result traces 独立目录；剧本应区分 setup 注入与玩家动作。
4. f64 可验证**未授权**托管（未开则记录 NA，不给假许可）。亲证/熟方/旧阵及试演从 f165 的派生档经真实门槛另建，若需R5则用明确R5变体；复制前后状态供同敌同输入反证。首次轮回用 `evaluateReincarnationGate` 的真实判据，应用层 `performReincarnation` 执行而非 +1 改字段；恢复商/阵合法权限后重跑相同来源记录，保持 seed、账号、真实已付凭证；晚到不同会话必须拒绝。
5. 发布门禁：确认每份生成物的 actual checkpoint、accept/reject count（失败≥1的负例）、前后字段、SHA；不要把六 JSON 静态合法称作六档已跑。当前基线及 E/C M1 尚未实装 V22，**六份待集成 materialize**，本轮只校验 JSON 与引用，尚无 Playwright 真正合法 V22 读档结果。

## 5 · 给 Antigravity 的 Wave2 串行接收单

- [ ] 两条 named refs 重新 fetch；若 tip 改了，从冻结 base 重扫全部变更，不以本页盖章代新审。
- [ ] 解除 shallow 实际验证祖先；确认 4 张表符号 ownership，无共享列冲撞；白名单验证、diff check、两源独立 typecheck（真实完整结果另附）。
- [ ] 先收经济 V22 hard-cut、P0账、误购与增长；后收战斗方案 I、四原因报价、票据与试演。共享 schemaVersion/云入档更新由总控串行协调。
- [ ] 清除 temporary legacyMigrationFloorCap 类型与所有生产读写，用新合法22测试全仓，不迁旧档；守住云端原子性及首证。
- [ ] 经济接正式 quoteCombatInvestment；同档真实扣款后用 165 对比、同源净差、反向比例与初次/热调用延迟核实。拒因带语义，不用未知0。
- [ ] 六份 recipe materialize，U2/U3/U6 与 R1.5 Playwright 统一 id/sourceSHA/manifest；独立 source SHA、产物摘要、运行日志和拟改 UI 路由。最后全量 typecheck/test/build；基座红灯/timeout/循环告警仍各列，不能把已加测试误作已绿。
