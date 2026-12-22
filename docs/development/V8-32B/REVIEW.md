# V8-32B · 双层披露与七道专精验收

交付分支 `codex/v8-32b-disclosure-and-dao-curve` 从 `874a4e0e5e7afe2f4375a1a663e0158b8817e783` 建立。拓扑中的 baseline 仍指向 02、03 原调研快照。逐节点对照本次 Git 基线，240 项全部旧字段与前置条件一致。两份定稿与 Downloads/Wendao-Control/design 中的同名原件逐字节一致，保留原稿 Markdown 行尾换行空格。

## 披露口径

按 03a 将每阶段排为 4 个认知模式。S1 单列镇妖碑首赏，S2 的二阶进化沿用 S0 形态，器传归入抽屉。S3 护山与乘局从洞府、仙坊进入。S5 淬雷延续铭纹，招徒分职与夺脉各自计入预算。S6 单列保阵封核选择，S7 照镜与仙劫共用一个主模式，五仙阶另计。03a 四组逐项只列出 43 个 ID，依 02 中化去同名器流向原件升星的关系，将 consume 纳入锋芒。四组依次为 12、12、6、14 项。

阶段表示目标教学排期。原图 wear、up 仍需 pass，pass 又需 S1 的 point，故 S0 强器与兵形可以介绍，沿旧前置完成操作仍要等首壁。这里保留目标排期和原始依赖，未授权提前扣费或穿戴。可达性按全图 all/any 验证，不推断同阶段已满足实战条件。退场配对表示同期减少手动关注，具体时机仍看 retiresOrAutomates，例如首收后续种、普通信合报、外门自动分职。未改实际托管行为。

R1 采用任务硬界限，S1–S7 达到 5 项或必经 3 项时额外提示超过 03a 目标。本图均在目标内。S0 权重和只计主模式，所有细项也排除高权重。R2 逐一计入 all 和 any 的直接前置。R3 按阶段累计主屏并扣除同期退场，峰值并列时列一处。R4 检查 S2–S6 逐阶段配对。R5 允许回流环，只有存在通向主线的路径才通过。

### node scripts/audit-disclosure-budget.mjs 完整输出

```text
全图 240/240 sky、abyss 可达
去四局 212/212 sky、abyss 可达
去全部可选 33/33 sky、abyss 可达
必经再去 second 29/32，mirror、sky、abyss 均不可达
前置边 309 无环、无悬空，藏剑 44 → 4，L1 32 L2 208
阶段 | 新L1 | 必经 | 权重和 | 最大扇出 | 主屏峰值 | 新模式
S0 | 4 | 3 | 5 | 1 breath | 2 gear:main | breath tower up effect
  新项 → 退场或托管 tower → breath
S1 | 4 | 2 | 5 | 1 breath | 2 tower:main | point storm auto stele
  新项 → 退场或托管 auto → resume
S2 | 4 | 2 | 6 | 1 storm | 2 tower:main | deck ledger build shop
  新项 → 退场或托管 build → point，shop → farm
S3 | 4 | 1 | 8 | 1 plan | 3 tower:main | demon skill roll brew
  新项 → 退场或托管 skill → plan，brew → warm，batch → brew
S4 | 4 | 0 | 8 | 2 demon | 2 tower:main | clone school star ferry
  新项 → 退场或托管 clone → auto，guard → press，star → imprint
S5 | 4 | 0 | 10 | 1 letter | 3 sect:main | sect disc vein rts
  新项 → 退场或托管 sect → letter，rts → disc，defense → vein
S6 | 4 | 2 | 11 | 1 cycle | 3 sect:main | seal gentle law sing
  新项 → 退场或托管 seal → build，law → cycle
S7 | 4 | 2 | 10 | 1 sky | 3 sect:main | mirror abyss immortal source
  新项 → 退场或托管 abyss → sweep，source → guard
R5 体验与混合 100/100 回流登塔或藏剑四主线，R1–R5 通过
```

在临时目录中对副本分别注入 S0 高权重、三路扇出、同屏五项、S6 零托管、孤立自环、前置环、悬空回流、藏剑错组和目录 ID 错配。九例均按预期非零退出。

## 道途乘区实测

以 createInitialState(1) 设置大乘、无旧权，四阶起觉醒并按表中顺序装配。单道匹配本道，双修默认剑道，通才单列。使用同一组 Vitest 样本在修改前后直接调用 singularityMultiplier，保留四位小数。此表仅衡量道途乘区。

| 样本 | 基线 | V8-32B |
|---|---:|---:|
| 无道 | 1.0000 | 1.0000 |
| 七道全二阶 | 1.0000 | 1.1000 |
| 剑三 | 1.0000 | 1.0300 |
| 剑四 | 1.4236 | 1.2554 |
| 剑五 | 1.4588 | 1.3441 |
| 剑六 | 1.4800 | 1.4142 |
| 剑七 | 1.5214 | 1.6050 |
| 宗七 | 1.5519 | 1.6050 |
| 丹四 | 1.4547 | 1.6050 |
| 阵四 | 1.5061 | 1.6050 |
| 商四 | 1.4629 | 1.6050 |
| 脉四 | 1.4785 | 1.6050 |
| 星四 | 1.5407 | 1.6050 |
| 剑四、宗四 | 1.5291 | 1.3171 |
| 剑四、宗四（通才） | 1.5204 | 1.2894 |
| 剑七、宗四 | 1.5878 | 1.6667 |

浅尝每道前两阶各加 0.015，合计至多 0.10。沿用原席位顺序、去重、觉醒校验、越境释能和旧权下界。首席取有效份额除以满阶份额（剑宗 1.15，其余 1），平方后乘 0.50，同道再乘 1.15。副席沿用原权重，通才双印起加 0.15 点共鸣，再以 2.5 为半饱和点，共享 0.08 的增量上限。三部分加到 1 上。modifierEngine.ts 已经把 singularityMultiplier 用作 sealMight，只需结算一次。

剑六升七从约 2.80% 提高至 13.49%。代价是剑四至六及剑宗双四低于旧版。满阶四阶道也已完成专精，不能把它等同于剑宗刚觉醒。表中比较控制道阶与席序，未模拟各道实际耗时。保留原飞升条件。

## 改动与验收

- docs/design/01-core-constitution.md 仅增两行索引
- docs/design/03a-two-layer-disclosure-and-gear-consolidation.md 和 docs/design/05a-seven-daos-and-minigame-convergence.md 原文入库
- docs/design/disclosure-topology.json 增加版本与六个治理字段
- scripts/audit-disclosure-budget.mjs 新增只读校验
- src/engine/singularityEngine.ts 调整乘区，导出 shallowDaoBonus
- src/engine/singularityEngine.test.ts 新增三组回归
- docs/development/V8-32B/REVIEW.md 本报告

saveEngine.ts、V21 Schema、UI 组件、战斗与小游戏逻辑、藏剑组件、modifierEngine.ts、阶表、原席位权重与所有原有测试均零改动。

| 验收命令 | 结果 |
|---|---|
| node scripts/audit-disclosure-budget.mjs | 通过，完整输出见上 |
| npm run typecheck | 通过 |
| npm run test | 283 个文件，2580 项通过 |
| node tiandao/validate.mjs src/data/tiandaoArcs/*.json | 3 卷通过 |
| node src/engine/meridianDao/audit.ts | 通过 |
| node docs/development/V8-13A/projection-audit.mjs | 280 局，5425 步通过 |
| npm run build | 通过 |
