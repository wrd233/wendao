# Round 1.5｜Wave 2 接战斗线的四个真实接口

**可以直接用真实账本、战报、试演和定价 API；不能宣布八题已实装。** 先前的 M1 切片已经过期。本次重新 fetch M4，实际执行 15 组定价断言和 26 组账本、观测、试演断言。C1–C5 各表末尾的 `runtimeBinding` 给编码方精确键名。任务书明定的作者字段保留，如 `observationType` 是 `Observation.type` 的配置，不代表战报有另一个同名字段。

|锁定坐标|完整提交 / src tree|
|---|---|
|共同基线与 Dot 1 冻结生产树|`51d7993656ea3dc5174e6cc88e0febb79cbb471f` / `93fc5a7866a4a99546632b511add0e28b537b74e`|
|Dot 1 Wave 1|`75d20056dd02ad269729336f8475342de2c3379c` / 同上|
|这次 fetch 的 `origin/v15/codex-combat`|`4a612569ba40081e0611ea85f02bc8b771068287` / `d6e74c1f896b2f646e0f45dc638e7f111b0d106f`|
|相对共同基线|M1 定价、M2 票据/观测/试演、M3 修订与复测、M4 交接；4 个提交，53 个变化路径。未 checkout 或合入生产文件。|

## Wave 2 接线对照

|路径和真实运行时导出|边界|
|---|---|
|`src/engine/combatBudget/pricing.ts`：`compileClaims(claims: readonly BudgetClaim[])`、`domainBudget(domain:number,claims:readonly BudgetClaim[],k=1)`|`BudgetClaim={eventID,axis,value,active?}`；axis 为 p/w/e/c 或四类 PermanentFamily。输出 domain,L,p,w,u,c,e,penaltyLog,U,t,spread,survival。价格 eventID **不是**战斗 rootEventID。|
|`src/engine/towerInk/ticketLedger.ts`：`new TicketLedger(attemptID,phaseID,rules,observe?)`，`enterPhase(phaseID,tick)`、`finish()`、`issueRootEvent(origin,sourceUID,tick,e:NativeEvent):string\|null`、`consumeTicket(req:TicketRequest)`|`rules:Readonly<Record<string,FamilyRule>>`；真实成功 {accepted:true,origin:'derived',rootEventID,parentID,targetUIDs,actionAt,energy:0}，拒绝 {accepted:false,rejection}。|
|`src/engine/towerInk/observation.ts`：`observationWriter(context,sink)`、`arenaPhase(s)`、`attachAttempt(s,ledger)`、`observeImpact(s,type,enemyID,sourceHp,before,after,incoming,derived)`、`closeImpact(s)`、`finishAttempt(s)`|导出类型 EncounterMode、Observation、ObservationContext、ObservationSink、ObservationWriter。9 个上下文和 18 个事件字段与契约 §3.2 键名相同；完整机读顺序见 C5.runtimeBinding。传给 sink 的对象冻结；writer 隔离 sink 异常。|
|`src/engine/towerInk/practiceArena.ts`：`runPracticeEncounter(state:GameState,overrides:PracticeOverrides,floor:number,options:PracticeOptions={})`|`overrides` 可含 form/stance/auto/attachedDao/guardians；`options` 为 seed/tape/attemptID/sourceSHA/srcTree/saveEpoch，均可选。返回 encounterMode,attemptID,floor,seed,hz,form,stance,guardians,summary,observations，无结算句柄。|
|`src/engine/combatBudget/quote.ts`：`quoteCombatInvestment(before,after,plan,floor)`|不可用 available:false + reason，成功 available:true + before/after/targetDpsGain/targetEhpGain/reasons。未知不能写成 0%。本轮未另测全套报价性能。|

## 签发、仲裁、消费、后件

1. **原生入口。** C1 的 nativeAttack/nativeHitTaken/nativeCast/nativeProjectile 依次投给 NativeEvent.kind 的 attack/hit/cast/projectile。NativeEvent 必填 eventUID,kind,phaseID,sourceHp,targetUIDs,open,close，可选 parentID,actorUID。C3 的 openTick/closeTick 加权威威胁 t0 后传绝对刻；不得从点击、外观或战报签发。
2. **选择消费者。** 先核节点/实体世代、实际命中、可用费用、次数及优先级；按 C1 先必答题、原生保命、裸卡再可选 C2，确认合法唯一动作，再调 consumeTicket。账本保证先来只收一次，**不替代业务仲裁**。K6 返核与拦截不能靠数组顺序决胜。C2 只读前一刻已成立、属于另一真实根的战斗状态，不把 Observation 当输入。
3. **原子核销。** TicketRequest 必填 rootEventID,origin,tick,family,actor,targets，可选 parentID。actor={uid,hp,phaseID}；每个 target 再含 distance,lineOfSight,hit。FamilyRule={limit,hardLockTicks,actionTicks,maxTargets,range,protection?,recoveryTicks?}。limit 是全族本场上限，不是每人私券；range 是世界单位，actionTicks 是动作占用而非个人 CD。成功 targetUIDs 按距离、UID 稳序返回。C1.runtimeBinding 给 16 个实物拒绝码；保留 rejection 原值，区分业务准入失败与账本拒绝。
4. **付票不是答题。** 账本回执行 `type='ticket',unit='uses'`，partUID/castUID 为 null。要等真实动作、部件/相位、实际前后值均成立，才写 C1–C4 特定后件类型；C5 不再签根。失败、无观测、未采样，不等于已失误。
5. **独立试演。** 新尝试显式给新 attemptID 及真实版本戳。同配置缺省 ID 由 setup/tape 推导，不能假定每次不同字符串。只临时借缺卡、不超席位；不把返回值送连闯、扣药或结算。practice 为塔层接口，不能从该签名推导已有世界王试演。

## 对实物的判定

- **跨族重复核销已证拒绝。** 另做 1,200 组 M4 实物账本交叉输入（种子 0x61a529d3、每组 6 个拒/受理决策，共 7,200；逐组摘要 d21698dd55bb9d804111d112983093a132f1267e1d521e31efa297e823bd56c9），含同刻冲突、不同根、锁前/开锁与极端刻。不要与默认门禁的 1,200 组配置/参考模型样本混为实战。 两族按两序抢同根，两次均先受理、再 SPENT；同刻不同根且两个有效行动者/族均正常受理。另测半开边界、派生根、错相/死人/越距/无视线、硬锁释放刻、跨相不补总券、终局、writer 抛错不退票。
- **C2 不可只凭签名接上。** M4 的 observeImpact 对已结算的 HP 变化发当刻 [t,t+1) 的 attack/hit 根，并不是 C3 的 72–144 刻威胁窗，也不保证整次多目标动作共一根。群攻须按真实原生 occurrence 聚合，cast/projectile/部件须在权威模拟生成，禁止从多条战报拼一张新票。
- **恢复与细配额须留在权威侧。** 实物 protection 仅 control/ward，自付票计算 recoveryTicks；设计若从控制结束/部件释放起算，还需记录真实释放刻与世代。没有每波、每格或私有次数参数，先验专属预算，再一次原子收单；不要在扣票后发现超支。
- **玩法没有全接。** M4 的 runPracticeEncounter 挂入空 family rules，生产路径并无 C1–C5 新表消费者。能观察旧引擎 HP/终态，不能用其宣称八题、作业、世界王新考题已上线。合拢后仍要实跑 Q4 真伤/躲避/代承、Q5 双禁胜负、八题反馈、试演隔离及双端体验。

- **世界王终态不能混用塔场观察。** 首领轨在同一 M4 将观察旁路挂入四组专用边界：日常到时、真杀到时、同刻双亡、王先亡，世界王 finalizer 分别给 win/timeout/lose/win；其自身 progress 完成时均没有向通用旁路补 terminal 行。故以专用结算为准，不能以通用观察缺失推断未失败或未击杀。详见首领规格的专用核验。

## 可复跑证据

```sh
git fetch origin refs/heads/v15/codex-combat:refs/remotes/origin/v15/codex-combat
node --disable-warning=ExperimentalWarning scripts/research/v15-combat/validate-v15-combat-specs.ts --codex2
node --disable-warning=ExperimentalWarning scripts/research/v15-combat/validate-v15-combat-specs.ts --practice-sample > /tmp/v15-m4-real-practice-f150.json
node scripts/research/v15-combat/validate-v15-combat-specs.ts
node scripts/research/v15-combat/validate-v15-combat-specs.ts --json | cmp - docs/design/v15-combat/c6-redteam-report.json
```

`--codex2` 只读该 SHA 的本地 Git 对象，定价闭包 5 个 blob，另由 Node 24 从固定树加载 205 个生产模块；不安装依赖。定价切片 L=4.5、spread=2.3649465496991304、survival=1.5606601717798212。F150 seed 4151932302 正式同敌对照及试演均 **7200 刻超时**，HP 36.7823、enemyHp 6426111.139；试演 400 条观察、仅 1 条终态。同档重放一致，另测 F15 临时借武庸/凤九歌、非法名册/种子；输入对象和序列化存档字节不动。这是指定样本的真实负例与接口验证，不是全仓回归或 48 关胜率。
