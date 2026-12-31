# 《问鼎长生录》V15 Wave 2 战斗交接

`v15/w2-codex-combat` 从 `a990fa184aecf06f038c31d3c3d769eea62de013` 分出。未接 UI、音画、存档、商店、奖励或经济结算。

## 120 Hz 同列换阵

`src/engine/towerInk/matrix.test.ts` 走真实开战配置和 120 Hz 固定步进，seed 73，托管，表中数字为胜利刻，超为到时未过，败为阵亡。
每列固定境界、装备、经脉、两席 G0 和种子，只换双核及签名兵形。八个独立快照不表示一条养成路线。
矩阵使用历世解锁的万星朝宗开放双席。使用木剑并开全经脉，按 Q1 到 Q8 的「小阶段 / 强化 / 星级」依次为
0/0/1、0/5/1、0/10/1、1/3/1、3/40/2、3/60/2、1/40/1、1/20/1。

| 双核与兵形 | Q1 F15 | Q2 F30 | Q3 F45 | Q4 F65 | Q5 F95 | Q6 F145 | Q7 F80 | Q8 F50 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| K1 武庸、凤九歌 · 周天甲 | 4937 | 4724 | 4740 | 4804 | 4013 | 超 5400 | 4907 | 败 3809 |
| K2 东方长凡、紫山真君 · 引雷甲 | 4824 | 4478 | 5198 | 3645 | 4339 | 超 5400 | 超 5400 | 超 7200 |
| K3 薄青、黑楼兰 · 斩岳乙 | 3736 | 4445 | 超 5400 | 4053 | 3850 | 5339 | 5260 | 败 4991 |
| K4 楚度、陈衣 · 斩岳甲 | 4770 | 4297 | 超 5400 | 4774 | 4003 | 超 5400 | 超 5400 | 6601 |
| K5 白凝冰、陆畏因 · 千蛊乙 | 4800 | 4559 | 超 5400 | 4577 | 3556 | 4592 | 4721 | 6206 |
| K6 气海老祖、龙公 · 御剑乙 | 5253 | 4439 | 超 5400 | 超 5400 | 4554 | 超 5400 | 超 5400 | 6248 |

F45 从 K5 换到 K1 能过，F145 从 K1 换到 K5 能过。每题有胜局，六队均有败场。结论只覆盖表内练度和种子。
局部过线、精通和全关胜负分开。没有新增通关门槛或第 16 个首杀。F195、395、595 是客座演武。

## Q4 锁线与 Q5 双禁

F65 的 `assault.test.ts` 用 100 血、无盾、无闪避的受击者隔离判定。第 168 刻封线，第 336 刻落判。

| 输入或站位 | 原目标 | 实际结算 |
|---|---|---|
| 不动 | 主角 | 位移 2.8，100 → 70 |
| 横撤 1.15 | 主角 | 100 → 100 |
| 提前护位、龙公先交线 | 陈衣 | 龙公 100 → 70，陈衣和主角均 100，付一券 |
| 离线 0.700001 | 主角 | 100 → 100。0.699999 仍为 100 → 70 |
| 落判前一刻才开始移动 | 主角 | 100 → 70 |
| 活护弧 / 前方实柱 | 主角 / 陈衣 | 均为 100 → 100 |

后排独自在线由陈衣扣到 70，普通 F293 旧路径也能真实扣到 76。F100 双印第 312、672 刻结算，第二圆横移 1.15 仍中，1.50 脱出。
按 `castUID` 连接 `assault.locked` 和互斥结果，红血和盾分行。原始威胁取同层标尺的 0.21，单包上限为受击者满血的 30%。

F95 双禁试演不带护道人，不需尊者、蛊、映星或重复破定，境界索引 2、小阶段 3、全经脉、两星木剑 +40，seed 73。
两组同时避开薄青＋千蛊和楚度＋御剑。斩岳甲于第 347、1414 刻首次打中两相，第 4614 刻胜。周天甲于 340、1307 刻打中，第 5074 刻胜。
`exam.phase.exposed` 按真实正伤和不同相位计数。共用的 anchor 券整场一次，`exam.phase.contact` 只在合法核销时发出。
另将频率固定为 100，斩岳在相对 144、1104 刻，周天在 132、1092 刻复现两相。4,560 次禁项筛查只证明路线合法。

## Wave 3 接线

- 从 `src/engine/towerInk/index.ts` 导入 `createArena, stepArena, currentExamResponse, queueInput, configureCombat` 和类型 `ExamHud, RedCircle, ExamResponse`。
- 开战即有 `arena.exam?.questionId`、`cueId`。当 `arena.tick < formationUntil` 显示首秒阵纹。首个逻辑刻把一份敌方总血分给整队，按 `arena.enemies` 画真身。
- `exam.redCircle` 给出 `sourceUID, targetUID, partUID, castUID, windowId, tellTick, openTick, closeTick, geometry, from, to, normal, radius, state`。坐标用战场世界单位。Q4 的 1.35 是反断距离，受击区看实际锁线或落点圆。
- 读取 `tell / open / answered / missed`，展示 `phase, opportunities, passed, mastery, lastAnswerTick, responseReadyAt`。未封口时不推测整局结论。
- 点击或快捷键取 `const input = currentExamResponse(arena)`，有值则 `queueInput(arena, input)`。下一刻处理，窗口为 `[openTick,closeTick)`，最晚在 closeTick−2 排队。战斗层复查活体、相位、距离、命中和费用。提前出手消耗原有拍，配对测试抢到 36 刻。
- `configureCombat(arena, {kit, profiles, negative, intent})` 可在首刻前选一个有效节点。缺省按有效 G20/G10/G0，G30、窍与铭可显式选择。负协同须主动选择，不能重置限额。
- `src/engine/towerInk/practiceArena.ts` 的 `runPracticeEncounter(state, overrides, floor, options)` 支持 `overrides.tactics`，返回只读观测行、试演摘要和题目结果。回放带红圈指令时沿用相同的显式 attemptID、seed 和输入带，独立对照用不同 ID。
- 从 `src/engine/towerInk/diagnoseCombatDefeat.ts` 导入 `diagnoseCombatDefeat, EXAM_PRODUCER`。传入 `(observations, floor, quote?, options?)`，返回 `id, diagnosisKey, params, text, action, quoteReason, evidence`。
- 试演直接传 `trial.observations`。塔战首刻前从 `observation.ts` 调用 `attachAttempt(arena, new TicketLedger(context.attemptID, arenaPhase(arena), combatRules, observationWriter(context, sink)))`。账本从 `ticketLedger.ts`、规则从 `combatArbiter.ts` 导入。
- context 用 `EXAM_PRODUCER` 加开场封存的 `attemptID, encounterMode, seed, saveEpoch, setupFingerprint, inputTapeHash`。观测生产者为 `67d18fd0d7d9a688f4bb3e7fdd815cdae3614861`，src tree 为 `628975077055244a67250ea3559e7583d41a5c09`。旧 M4 只接受通用证据。缺失、混局、胜局及世界王均不编造败因。
- 报价信封含 `floor, attemptID, setupFingerprint, sourceSHA, value`。选项含 `context, examId, form, legalRouteIds, practiceReady`。仅可用时给出 `action.routeId` 与 `action.roster`，不自动重开。没有可用性资料时只回顾。R16 无足够额外回执时保留 R15 原句。

## 复核

- Node 24 下执行 `node scripts/research/v15-combat/generate-v15.mjs`。静态表没有反向引擎依赖。Dot 1 的 C6 原报告固定在旧源码，原校验器直接比对会报 `report.stale`。生成器用 `--json` 重跑，除 sourceSHAs 外逐项深比，原报告保持不动。
- 战斗定价仍只申报一次。校准按当关阵容取样，旧王道压仅作用于本体。调整 `balanceAudit.test.ts` 的战斗取样以统计整批原生血量，原有胜负、强度及时间断言不变。
- `npm run typecheck`、`npm run test` 和 `npm run build` 通过。4,455 项通过、1 项跳过，循环分块警告 0，仍有部分分块超过 500 kB 的提示。
- `npm run test -- src/engine/towerInk/{matrix,assault,examDirector,diagnoseCombatDefeat,practiceDirector}.test.ts --reporter=verbose` 可复跑矩阵、命中和诊断。74 组决策向量另做倒序与重复输入，48 关试演逐局核对，战备丹和存档字节不变。该组试演有 3 场胜局、45 场败局，其中 5 场局部过线，另有 4 场仅能证实终局。
- 交付到战斗状态与输入接口。未接客户端渲染、音频和结算入口，未做 UI 验收。
