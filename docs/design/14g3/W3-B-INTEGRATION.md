# W3-B｜A/B/C/D 合拢接口、分期与 V21 反稀释交接

**交给谁：** A 是经济与总集成所有者，B 是战斗与报价所有者，C 只交研究件，D 只交横向生态研究。14G3 不将任何候选合进生产。这里的“应改”均指**下轮经授权**的设计差分，不是本轮已修改、已收到其分支或已发布。

- 正式合同：`08931af07b60fa6d83053f03fa3de6587b73e279` 的 `docs/design/14g/14g1-codex-a.md`、`14g2-codex-b.md`、`14g4-dot-d.md`，分别核读 blob `4bd29b48`、`fa07ea59`、`56673661`。C 冻结书为同提交 `14g3-dot-c.md`。
- 游戏代码：`14891402409462bacffde61cc5507634e59dd128`；参照合约**不是游戏基线**。本轮不检出他线、未复制其文件。依据来自本仓基线，不据此断定远端 A/B/D 的交付状态。
- [接口与旧档证据](data/w3-b-interfaces.json)；[只读复查器](../../../scripts/research/14g3/w3-b-interfaces.ts)。实验固定 `1700000001403`，用生产建档函数、造兵/升星/强化、序列化与解析、600 制迁移与准备战快照；是**控制测试档，不是自然玩家路线**。无需新增依赖。

## 1．不争所有权：冻结与交界账

|14G 线|真正归属|C 接收什么，禁止什么|
|---|---|---|
|A｜14G1 主线经济、进度与总控|真实价格和支付、挂机/离线产出、瓶颈、掉落、轮回资源和必要 UI。优先 `src/engine/progressionEconomy/**`、`src/data/progressionEconomy/**`，及 `grandTower.ts` **经济段**、`balance.ts`、`offlineEngine.ts`、`idleChestEngine.ts`、`cofferEvolutionEngine.ts`、`frontierRushEngine.ts`、`bottleneckDiagnosis.ts`、`worldBossMetaEngine.ts`|C 给可复算的跨域压力/额外器魄供给和负收益，不二次定价；A 按真实交易构造 before/after，再比较目标时间、持续收益与资源代价。预计时间戳与价格分钟独立。|
|B｜14G2 战斗、预算与报价|`src/engine/domainBudget.ts`、`towerFusion.ts`、`realmSuppression.ts`、`natalCraft/growth/battle.ts`；B 的新接口 `src/engine/combatBudget/quote.ts`，战斗机制在许可的 towerInk 子集|C 只交预算方案/取舍、每源唯一标识和场景局限，不在生产复制一份 quote。旧关/世界首领/首次攻坚/仙阶不能拿同一目标 DPS 冒充相同命中效果。|
|C｜14G3 纵向骨架|仅 `docs/design/14g3/**`、`scripts/research/14g3/**`|曲线、主兵、道压、全局压缩与多世的基线和候选；研究用血量、时间或收益都是“给定输入”条件读数，不是消费凭据。|
|D｜14G4 横向生态|仅 `docs/design/14g4/**`、`scripts/research/14g4/**`|D 对抽卡/七道经验/小游戏/货币的分布与回流负责；C 只消费源 ID、有效阶段、次数、单位与已扣成本；同一笔道阶或套装数值不可既作为 C 的 optional 又作为 D 出口的通用攻击乘数。切勿把预计抽卡 P50 变成某个真实存档已拥有的护道人。|

首轮四张冻结表（blob 可在 JSON 精确核对）：`src/data/grandTowerContract.ts`（关卡形状、预算 L/S/K、深渊）、`src/data/fiveDomainsContract.ts`（披露与道压）、`src/data/playerLoopContract.ts`（承载、破限、轮回神器与账）、`src/engine/natalCraft/growth/training.ts`（等级倍率、价格与上限）。**A 可处理其实际经济路径，不意味解冻四表；B 可改相应引擎，也不可私自拷贝表。** 生产 `makeInkSetup/makeHordeSetup/makeWorldBossSetup/grandEnemy` 和现有预算字段均需保持兼容。四表若在收到的非集成单线提交里有差异，暂停归因并由 A 对账，不“择其一覆盖”。

## 2．B 的唯一首轮 API 与 A 的真实支付、等待

**已冻结签名（B 书 §5）；不是本次实现：**

```ts
quoteCombatInvestment(before: GameState, after: GameState, plan: TowerPlan, floor: number): CombatInvestmentQuote
// false: {available:false, reason:string}
// true: {available:true, before:CombatQuotePoint, after:CombatQuotePoint,
//        targetDpsGain:number, targetEhpGain:number, reasons:readonly string[]}
// CombatQuotePoint: domain, mainLevel, fullCreditLevel, excessLevel,
//                   baseDps, targetDps, targetEhp, spread, spreadLimit
```

- floor 是**全局关号**（165，不是 4-15 的 15）；domain 是实际报价使用的**角色战斗域**，不从关号强行反推。r3/165 控制组读数是 domain=3，敌关位于 D4。mainLevel 指实际原件付费等级；“满额部分 + 超额部分 = 主兵实际等级”。不可把迁移战斗保底当成可出售物品等级。
- B 只读且确定性：相同两档、同 plan、同 floor 两次返回相同结果；不推进 RNG/消耗物品/提交奖励/写盘。可报价时须与 `makeHordeSetup(...).budget` 同口径；旧关释放、威压、道压何时生效须在说明/原因码区分。现行 `freezeDomainBudget` 的 spread=P×B；实际 targetDps 还可吃合资格旧关 release/oldDamage，旧王威压是另一战斗标记；不可将 `baseDps×spread` 当作所有场景的最终实伤。特殊模式若无法可靠报价，`available:false`，不要用零或默认战斗代替。
- 百分比：`targetDpsGain=after.targetDps/before.targetDps−1`，可为负。e.g. `0.0174` 展示为 `+1.74%`；`bottleneckDiagnosis.ts:expectedGainPct` 旧接口用数值 **35** 表示 **+35%**。在适配处只转一次。受击/斩杀时点、胜败另从实战回放。
- A 书**没有冻结经济预测的导出函数名或固定文件**。不要假造 `forecastEconomy()` 已可用。可交接的数据形状建议：`stateRef, actionId, originalUID, actionReceipt|refusal, walletBefore/After, targetId, etaBeforeSec/etaAfterSec|null, rateBefore/After（单位/秒）, stage, availability, assumptions`。交易先在隔离副本调用生产 action；UI 确认时要重新报价与验证 UID、资金、上限；批购不可从旧 quote 对活档做补丁。若拒付、同种未指定原件或欠资，则无 after、无战斗投资结论。
- 等待只在独立固定产率条件下可用 `max_i((need_i−have_i)_+/rate_i)`；相互争用、概率、保底、离线领取、跨日世界首领票等必须用 A 的两条同策略轨迹，缺证据写 null。持续收益只计两条线路重新汇合前的**净**收入差；不得把一次性的首破奖励和后续永久产能相乘。界面只在选中详情或状态变更时算，不在每帧、列表全部项目或离线结算中跑参考战。
- **冻结实测**：该游戏基线无 B 的文件，`B.executed=false`；没有用 mock 报“接入成功”。同种竹剑 UID 明确，受控 r3/F165 一次真实 0→1 扣 12 石，目标伤害 910.792706→1,020.087831（相对约 0.12），敌人生命 8,540,058.074252 两边相同。按前一关的基础印钞折 **0.003155 分钟**，但实际下次突破延误仍是 **null**。零钱包返回 `materials`、旧档序列不变。**这个样本不是 A0 的正常 60 级修行档，也未证明能过 165。**
- **合同参照（非本脚本重新实战）**：A0 正式 CSV 共 120 个配对观察，固定 13 抽取流；19 个筑基等级与 11 条破境路线 × 4 种组合，并不是 120 个独立玩家。A0 哈希核对 `670d5271d7eee7d869ea809074e183f04ce0407b24f93826e642340981134d6c`。该档 60→70 真付 89,471，名义 +16.436%，原队甲式目标约 +1.74%；75 仍与 60 等待 521 秒、76 改为 839 秒。不能用 75 当产品硬编码购买线。B 须返回真实 setup 值，A 须再现实际等待，不以 12 石微样本替代。

## 3．P0 / P1 / P2：施工顺序与明确不做什么

|层级|未来拥有者与精确文件|拟采用/待冻结差分|拒绝条件与回滚|
|---|---|---|---|
|P0，合拢后可优先|A：`src/engine/bottleneckDiagnosis.ts`、`src/engine/attentionEngine.ts`、`src/engine/disclosureEngine.ts`、`src/engine/tribulationEngine.ts`；B：`src/engine/combatBudget/quote.ts`|统一完整动作资格（资金 + 可访问 + 镜试 + 未在其他仪式内）；50–59 无可执行山河项标示预告，已有历史不回锁；向 A 提供拒绝原因，不把 `goal.ready` 等于能直接飞升；只修报价显示单位、真实 UID/借星/迁移口径，未购先比较，操作重校验。|不改冻结的 L/S/K、道压、价格或 12 行基础等级，不把报价发成物品。若修 UI 需等 A 的 UI 合拢；百分比、同关同装备、双子件、r10/600 无镜试、特殊模式都做负对照。先回滚 UI 适配，不动存档。|
|P0，兼容门条件|A 合拢：`src/data/heartDemon.ts:rankGateWave`、`src/store/worldStore.ts:cultivationOpponent` 与 `HubMountain.tsx/CultivationHub.tsx/AscensionScene.tsx` 的每个对应入口；塔端 `towerAutoEngine.ts:grandTowerWorldLimit` 对照|传 state 选塔制，旧 V21 百层继续 115/130/145/160/175，600 制应对齐 650/700/750/800/850。只认已证仙阶，旧战报不重放。|W1-C 证明当前是**提前允许挑战**，不是免费送五阶；修复会收走部分尚未获胜玩家的提前挑战机会，应作为行为变更随版本说明并保留原档对照，而非悄改读档。|
|P1，须解冻共享合同|总集成+各所有者：`src/data/grandTowerContract.ts`、`src/data/grandTower.ts`、`src/data/playerLoopContract.ts`、`src/data/fiveDomainsContract.ts`、`src/engine/natalCraft/growth/training.ts`、`src/engine/natalCraft/growth/battle.ts`、`src/engine/realmCapEngine.ts`、`src/engine/modifierEngine.ts`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`|把关卡阈值、战斗域位置、永久承载和压制路由分别归一处；主兵独立源扣除 spine 已记部分；交易价维持真实付费步骤，不能从 nominal multiplier 复原历史支付。D 的永久来源只入一个槽，临时激活由战斗事件判定。|须四配置重放 + 实战截图/回执。顶配损失、跨界回退、相同来源重复、无法解析老档或老档保底突破 L 一律如实登记；禁止用放宽旧测试掩盖。允许**旧权利保护**并非允许全场常驻越过上限。|
|P2，终局扩展|A/B 共同：`src/engine/prestigeEngine.ts`、`src/engine/reincarnationArtifactEngine.ts`、`src/data/playerLoopContract.ts`、`src/engine/ascensionEngine.ts`、`src/engine/pocketCosmosEngine.ts`、`src/engine/lawEngine.ts`、`src/engine/karmaEngine.ts`、`src/engine/singularityEngine.ts`、`src/engine/towerAutoEngine.ts`、`src/data/abyss.ts`|旧关追平、当世首破、真身四印、飞升九雷和仙阶守关五种事件分开；镜跳关只能来自已通普通段；每次真实奖励只写一次台账，预测出来的天数绝不能开启神器或发额外魂晶。|不同 profile、在线/离线、最后一张票、败局、两世同关、旧关新高、601/650/651 重验；W2-D 时长是策略模型而非玩家样本，先保留负例再上线。|

**主动减范围：** 99→100 器魄断崖若仅修说明/报价归 P0；若真提高产量，它是 A 的经济行为且会改变长期流入，不能当“文案修复”悄悄上线。200/300 不能通过把 200 全局替换为 300 解决：物理主兵、历史存档合法上限、无 species 旧报价、战斗域满额段是四个概念。试验消费或重排披露也不能自称承诺 15 分钟/日必可达，须等 A 的实际在线节拍和 D 的供给表。

## 4．V21 机制：物权账、旧战绩、战斗保底三本账绝不混

**实测环境：** 同一 12 域出口的受控百层旧制 V21，旧关号 100。两组都通过 `applyGrowth({kind:'smith',…})` 新造第二把普通竹剑，原件 `old:relic_wooden_sword` 和 `r1` 同种不同 ID。强组另用真实费用逐步升至五星、200 级；初始资金等条件人为给足，绝不是零氪自然养成日数。**每组先真实 parseSave 确认可读，再 migrateSaveToGrandTower600→serializeSave→parseSave。**

|已持有主兵|实付（含第二把白坯）|迁移真相|F600 targetDps，保留→人为移除保底标志|损益|
|---|---:|---|---:|---:|
|1★ / 0 级|12 石，0 魄|旧100映新600；实物仍 1★/0，战斗投影为 5★/200|约 11,745,083,293,650 → 63,284,023,002|**−99.461187%**|
|5★ / 200 级|86,117,407 石，42 魄|原件仍实付 5★/200，保底不再提高该档位|约 11,745,083,308,670 → 11,745,083,308,670|0%|

两档个体 ID、原件来源/持有者、训练、星级、当时钱包均精确保留。第二把的级数始终 0；已领最高关从旧100对齐600、再认同一关不发奖；二次迁移返回原对象、同刻重读字节相同；负数保底标志被解析器拒收。此对照没有推测武器中途出售价，也不是 V15 已实装后的实伤预测。投影损失占比由 `removedFloorControl.targetDps/projected.targetDps−1`，不可直接套在所有玩家或所有 600 关上。

### V15 防稀释的可执行对账顺序（候选，非当前存档字段）

1. **识别，而非重置。** 现有版本号 `SCHEMA_VERSION=21`，只看 schema 不够；先看 `grandTowerScale` 区分百层/600 制，保存不可变原始备份，记录 `bestTowerWave/towerPeakWave/towerRewardWave/imprintedSweepWave/abyssBestWave/immortalRank` 各自含义。已经 600 制切勿再做旧关映射。
2. **保留事实**：`relicLifetime.items[id],slots,contract`、同种不同 UID、划归弟子/传授/虚影的状态、真实星数与 `enhance` 直接继承。收据留在原件，不因 `capNew<levelPaid` 而删、截断或替换；下一次购买只用**当前**可用额度；历史可读界线走 `training.ts:historicalEnhanceCap`。高档遗物不可复制给第二把。既得道阶、神器星数、旧印章、领取台账保留；未获得与仅预计获得不铸币。
3. **重建投影**：`seenFloor=legacyMigrationFloorCap` 是一生/迁移快照的边界，不能随新关滚增。以 `floor(seenFloor/50)` 找旧域出口目标、限制在当前战斗域，得到只读战斗 level/star 下限；真实武器等级、价格、回收魄、星级、升阶资格都读真实原件。候选若只保留 UID 不保留战斗投影，已经有 −99% 反例。
4. **旧强档的有限额度**：对**已取得且可核验的旧资格**，同一旧档版本、当世/纪元、相同原件槽/易位/实际装扮和永久来源、旧战场/模式/当时已通边界才可走 `max(candidate, entitled)`。entitled 是冻结旧规则对这个局部输入重算的有效因子，不是把全服最高乘数或目标总伤害常驻。比较履约单位须一致（spread 比 spread，不拿 targetDps 比 L）；保底不参与一次性奖励、跨境新高、世界 BOSS 和收益预算；换阵、换原件、先借后还、跨命、从旧关转新关都重新核验。V13 没有通用持久化凭证字段，不能把 UI 布尔值当凭证；同配置标识与重放证据若无法稳定复原，**阻止迁移放量**，不回填假数。新模型可能使未获胜挑战/换装后的老档变弱，必须列出，不许许诺全盘无损。
5. **读档/回滚**：`saveEngine.ts:serializeSave/parseSave`、`grandMigration.ts`、`historicalSave.ts`、`natalCraft/lifetime/validate.ts` 与 B 的指纹/回执执行器由总控在一个新版本批次审查。保留旧战报协议/签名与奖励资格，不把旧种子当新机制凯旋。不能把字段加进 GameState 就认为持久化完成：SAVE_FIELDS 显式枚举；新字段必须有读写白名单、无字段兼容、非法负数/超界/重复权利拒绝及降级策略。先用选择器开关输出 V13、后台并算候选；回退到旧计算不吞真钱包、不作第二次离线支付。上线前备份和测试不可逆转换；不改用户存档。

## 5．收到真实合拢 SHA 后怎样重验

**归因矩阵**：V13 (E0,B0)、A-only (E1,B0)、B-only (E0,B1)、A+B (E1,B1)，每格记完整 SHA、src tree、四个冻结文件 blob/差异、Node/依赖和种子。A/B 先验祖先/路径/冲突，各用**独立**只读副本；对照 C 的研究脚本随差分复用其白名单目录，绝不向他线提交。凡没有收到完整 SHA / 安装失败 / 实体 quote 模块缺失者写“未验”，不要拿 V13 数据补格。

1. 冻结**同一 V21 序列**、UID、关位和前后动作；每格跑原准备、按真实扣资试买、B quote（若存在）、实战、首次奖励与原地重载，多组同 seed 配对。用同样的开放权限与时钟；换域必须证明参考目标与免压边界没双计。另从真正种子 13 新出生按 5/15/30/60/120 分和 D1/3/7/14/30 走经济路线，将“同档前后”与“路径变化”分栏。候选日历受限条件不应吞掉未达者。
2. 针对 4-15 做原队/换队×只强化/不买四格，记录目标秒伤、实伤/命中波次、余血、胜负、秒数；金丹破境前后同列。A 单测等待门槛两侧与净收入，B 单测 35 个预设、留出关/兵形及两处真实翻盘点。D 若交付概率/票/小时汇率，参数化替换输入，缺数据不要声称验证了抽卡方差。四路表现不线性，可列交互项 `Y_AB−Y_A−Y_B+Y_0`，同一单位、相同策略、未达与 null 不得充当 0。
3. A+B 的实际战斗路径验证后再做 C 候选 shadow 计算、同装同预算/同原件/同命运的**冻结输入对照**。现有测试包括 `domainBudget.test.ts, towerFusion.test.ts, balanceAudit.test.ts, grandMigration.test.ts, frontierRushEngine.test.ts`；保持旧断言，新增两组弱/强迁移、430 历史武器、重复 ID/真假借星、满法则/满奇点、跨两境、世界首领、旧关回追专用验证。最后防每帧报价，测冷/热调用次数、增量时延、两端真实交付；本轮没有承诺这些未知 SHA 的实测结果。
4. 复现本项（基线）：仓库根目录 `npm ci` 后
   ```sh
   ./node_modules/.bin/esbuild scripts/research/14g3/w3-b-interfaces.ts --bundle --platform=node --format=esm --outfile=/tmp/14g3-w3-b.mjs
   node /tmp/14g3-w3-b.mjs > /tmp/14g3-w3-b.json
   cmp /tmp/14g3-w3-b.json docs/design/14g3/data/w3-b-interfaces.json
   ```
   合拢后以新 SHA 复跑头两行并差分（不要要求跨 SHA 字节相同）。若探测到实际 `quote.ts`，探针用仓库 esbuild 在临时目录编译其真实导出，核对相同输入的两次结果、输入序列不变、可付费正常关两面准备值、百分比和超额分拆；若返回拒绝、缺符号或数值不合则报错。这个冒烟不替代完整 B 实战或 A 经济时轴；不能反过来将 A+B 可构建性当作所有四条研究脚本的复算成绩。

## 6．Wave 2 导出与生产差分接口（仅草案）

|用途|研究纯函数与输入|未来消费端与转换限制|
|---|---|---|
|前沿单次计价|[multipliers.ts](../../../scripts/research/14g3/models/multipliers.ts) 的 `compileClaims(receipts,ehp)`、`quoteMultiplier('I'或'II',domainPos,input,tune)`。每条 `sourceId=owner:eventId`，跨 owner 再用同一 eventId 亦拒绝；主印取最大而非多席相乘，四个 optional 槽顺序为 equipment/cultivation/world/guardian，负项用有符号 log。|B 的 `freezeDomainBudget` 组装一次实际玩家/无额外投入参照准备战；A、D 只供有单位的源。I 的装备/修行/世界/护道共用 optional 包络，II 的四源独立，不能把“分桶”简化成每新增来源一个新乘区。同一引用战内全局来源不得再按怪物数/技能数重复记入。|
|实体主兵及投影|[weapon.ts](../../../scripts/research/14g3/models/weapon.ts) 的 `weaponConstitution(state,真实o,combatDomain,0.65)`、`weaponMultiplier(level,.65)`、`weaponEssencePolicy(s,stage)`。以训练真倍率 `M` 的对数在整十端点间插值，再按 0.65 混合；只在 11–199 非整十等级调整。|`training.ts` 保留真实购买与历史可读验证；`battle.ts` 提供原件水平与穿戴情况；B 使用返回的 `mainSpine` 和 `excessRaw=max(0,itemMult/mainSpine−1)` 的单一归属，不再把同一超额全额算第二次。用 W3-B 真迁移双原件，弱/强两档 `spineLevel` 均 200，而 `stored`、购权分别 0/200、20/200，`excessRaw` 均 0。stage 前缀最大器魄产率只是**有成本的候选**，A/D 先结平每阶段额外产出，不倒补库存。|
|12 域及 601+|[curve.ts](../../../scripts/research/14g3/models/curve.ts) 的 `buildCurveModel({domainSlope,hardWall},rows)` 导出 baselineHp / candidateHp、roleBudgetSeconds、limitSeconds、relativeHpAtEqualRank。深渊 `candidateAbyssBand(b)` 按 `[I(601+50b)/I(601)]^1.35 × (1+0.5b/(3+b))`；`candidateRankUnitScale(已得仙阶)` 只做角色换算，别传目标怪物的阶。|未来由 `grandTowerContract.ts` 提供无状态关卡函数，`domainBudget.ts:grandEnemy` 只按 stage/固定入域基准，绝不随玩家加装上调 HP。不能改动整域奖励、免费给缺资格玩家匹配阶或直除成“包过”。先在已保留的独立归一档和反事实拆档里验证。|
|旧域追平、神器、终局|[lifecycle.ts](../../../scripts/research/14g3/models/lifecycle.ts) 的 `smoothSkip(s,stage,clearSec,mode,w)` 和 `runLifecycle(profile,mode,seed,smoothScale,knobs)`。模型的 5/15/45 分钟窗口与第 5 世选择登仙均是策略输入，不是产品承诺。|P2 仅可把已打赢旧关的合资格中间关压缩，不能跳域王/未打新高；保留超出 3 秒的慢胜对照，先不默认放开最宽窗。seed17、w=1 时常规档九件全五星 **65.002→66.002 天**；需 A/D 一起看票、信物、魂晶机会成本。专精档 48.002→48.002 天。绝不把第 5 世受控镜试或模型胜利结算当作真人/自然战斗。|

### 满配老档、旧层叠乘、下次购权是三套验证，不用同一保底

[W2-A 的有限输入实验](data/w2-a-multipliers.json) 的 rich-front：V13 spread **5.488029**，在当前 L=5.8 的同一满配快照，I 裸因子 **3.058692**（−44.2661%），II **2.152166**（−60.7844%）。这是假定相同条件的前沿候选，不能直接成为强制 cutover；保护的是已证明的锚点，不保证新搭配仍有同样伤害。rich-old 的 V13 因子 **410.039649** 是受范围约束的旧关特例，**绝不能**充作固定前沿下限。**裁决：I 仅进 A+B 合拢后的影子报价，II 保留为分散对照，不将任一裸方案上线。** II 同量均摊四族较集中一族高 22.1357%，对单道专精有真实代价。富集 F600 相同敌王，V13/裸 I/裸 II 的受控回放分别 600/990/1,248 tick；有可兑现的既得资格时复测可恢复 600 tick，旧关均 13 tick。它们不构成所有老档的“无损”。见 [W2-A 正式取舍](W2-A-MULTIPLIER-CONSTITUTION.md)。

`grandfatherFrontier(now=x,atReceipt=a,oldFront=b,cap=L,eligible)`：资格不符即 x；若 b>a，在 `x<=a` 侧按 `b×x/a` 缩放，在上行侧按 `b+(L-b)×(x-a)/(L-a)` 转移剩余可用空间；任何需兑现但 b>L 的场景不可把旧层因子硬塞进 L。当 b=L 时已无余量，不能再承诺下一点投入正增益。归属不明、凭证可重放、真实可用上限不满足或同源进了两路的，停止候选切换。旧层同权益仅用有界范围的 `legacyFactor` 向上取同单位的旧因子，重返新关即失效。前沿函数不能取代物理投影/现金/实际战果。

用 W3-B 动作夹具实际 L=2.5 构造独立**合成**迁移控制：a=1.75、b=2.25，匹配旧锚时输出 2.25，后续升至输入顶端输出 2.5，降为半锚降至 1.125；不同 UID/前沿不匹配只给 1.75。旧层特例取 5，换新关回 1.75，把 5 当 frontier 资格会抛错。以上是函数行为，不冒充真实 V15 游戏里已经签发的权利。合拢若拿不到可重算旧锚点或归因字段，**保留旧算法、暂缓切换**，不能填 0 或新藏品全额索赔。

### 进入二次验证的参数与否决票

- **关卡**：W2-B 选中性 `domainSlope=1, hardWall=1`，只进入二次验证。800 层同仙阶归一 HP：234 变难、271 变易、其余落在 ±0.001% 带；88 对快照无败转胜且两场胜局变慢。未来 P1 不可只按“平滑度”签收，P2 深渊必须另证未取仙阶时不会无成本匹配单位。见 [W2-B](W2-B-CURVE.md)。
- **武器**：`smoothShare=.65` 不改整十锚、不改实际持有、付费和已领取旧权益；域 7 一整段原件增幅 32.128%→28.699% 的局部投资损失纳入验收。器魄若改成不降前缀要消化净新增供应，不能伪称预算中性。见 [W2-C](W2-C-WEAPON.md)。
- **多世**：保持 V13 可用快档；`w=1` 仅作研究上界，未选为全服默认。常规条件路线的全满星时间倒退 1 天已经构成否决全量的证据。见 [W2-D](W2-D-lifecycle-model.md)。
- **复跑稳定性**：V13 创建档案的 `makeLog` 初生欢迎日志自行调用墙钟与随机数。受控旧档只固定该日志的 ID / 时间，不改文字、事件、钱包或 RNG 路线。否则两次结果只有归档摘要不同。修正后两个独立 Node 进程产物逐字节相同；研究结果不通过删除损益、放宽断言获得。
