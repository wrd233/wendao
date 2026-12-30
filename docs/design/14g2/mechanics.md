# 代码交接　买下的十级怎样进入命中

[回交接入口](README.md) · [候选取舍](selection.md) · [实测账本](evidence.md) · [给 A 的报价合同](quote.md)

本文对应代码提交 `7d777be6486bbd67fa6a680a6fcbe1723f24d3b7`。`14G2.1` 是这份实现的参数标识，尚待复核。以下说明代码现状，不能代替实测。逐来源、逐技能、全场景的消融审计仍待完成。

## 一、从调用点读起

1. 购买沿用 [训练曲线](../../../src/engine/natalCraft/growth/training.ts) 与 `applyGrowth`。研究工具里 [lab.paid](../../../scripts/research/14g2/lab.ts) 每次只升一级并应用正式 patch。`withLevel` 是改副本原件的预设，`attackTrial` 是直接修改冻结攻击的假设对照。三者含义不同。
2. [towerFusion.ts](../../../src/engine/towerFusion.ts) 的 `makeHordeSetup` 先经训练状态和派生属性，再生成原始准备、护道人队列、大道附身、兵形、生态、器物机制、可继承动量。`finishSetup` 对有 grandStage 的快照调用 `freezeDomainBudget`，然后计算屏障与指纹。老塔另走原分支。`makeInkSetup` 同样经过 finishSetup，但准备路径与带护道人的实战入口有差异。
3. `coreLoadout` 在同境界、小段、前沿、计入基础的等级与星级取木剑、基础功法与匹配兵形的底稿。`prepareCombatReference` 延迟建立初始模版，规避 saveEngine 经 towerPassage 回到 towerFusion 的模块循环。[报价模块](../../../src/engine/combatBudget/quote.ts) 加载时预备一次。初始状态构造会生成日志 ID，报价本身不重建新档。底稿浅拷贝，今后若在派生阶段写嵌套对象，要防串档与调用顺序依赖。
4. [domainBudget.ts](../../../src/engine/domainBudget.ts) 的 `mainCredit` 读有效穿戴原件，`spine` 给基础输出，`channelPrices` 计算真实与基础两套来源。`referenceResponse` 运行受控参考战。`freezeDomainBudget` 用同域上限收敛后反算攻击。`budget.allocation` 只在超额、试剑域内差或正场景增量存在时附加。没有这个对象不表示没有其他正增量。
5. `createArena → stepArena → inkResult` 才有死亡、破盾、控制与真实余血。`makeWorldBossSetup` 走 `makeHordeSetup(..., true)`，分别以日常和真身解锁关取样，关闭旧王威压与屏障，再单独构造条血和真身血。首领走 `createWorldBossArena → stepWorldBossArena → finalizeWorldBossOutcome`。同一套前置预算可能改变首领指纹。

## 二、主兵、试剑与跨域

令 E(n) 为训练表 `enhanceMultiplierFor(n)`，n 为真实有效主兵等级，c 为己方战斗域出口等级，f 为 `min(n,c)`，l 为 f 与迁移保底等级取大，u 为 n 与试剑有效等级取大。超过第 12 域时这里继续引用最后一个凡间域的出口。作战域取自己，敌方域决定参考对手。筑基打 165 时这两个数分别是 3 和 4。

| 字段 | 实现 | 避免的问题 |
|---|---|---|
| `mainLevel`、`fullCreditLevel`、`excessLevel` | n、f、n−f，穿戴取 `wornOriginals23` 后按主槽 ID 匹配 | 试剑、借星、迁移证明不能变成实物等级。外借或空槽按 0 级原件计 |
| `level` 与 `stars` | 迁移按已证明整域，最多到当前域。基础星级同时受 5、域、1+floor(l/20) 限制 | 保底只用于投影，不创建物品，不把后来新通关当成新迁移 |
| `paid` | max(0, E(n)/E(l) − 1) | `channelIncrements` 只在 edge 一列减去这笔，先做实际与参考之比，减一、减 paid 后取非负。保留副锋和品质的独立份额 |
| `excess`，下记 t | max(0, E(u)/E(c) − 1) | 按累计有效超额度定价。无论一次买、逐级买或分批买，读取的是最终状态。升域时 c 改变，原有段自动回到基础 |
| `trial` | max(0, ln(E(min(c,u))/E(l))) × K/(L/S−1) | 域内试剑差进入共享池。`extraEdge` 同时用于剥离桥接通道的重复贡献。真实追平后移除，个人淬炼触发仍需单查 |

原本 `domainBudget` 的四参数调用仍可用，新增的第五项超额默认为 0。实现见 [pricing.ts](../../../src/engine/combatBudget/pricing.ts)，可调值在 [rules.ts](../../../src/data/combatBudget/rules.ts)。L、S、K 读取 [grandTowerContract.ts](../../../src/data/grandTowerContract.ts)。出口等级、域号、小段读 [grandTower.ts](../../../src/data/grandTower.ts)。没有新建价格表、存档字段或改变原有共享常量。

## 三、为什么保留有限空间

旧版将主兵超额也放到共享池 X。已有投入越高，共享池的边际斜率越小。原队 60→70 的 16.436% 名义增长被折到 1.741%，陆、薄乙只剩约 0.879%。[基线分析](baseline.md)给出了只调 K 的最优界，[候选表](selection.md)比较了直线、硬截顶、平滑方案与无界压力。以下是已进生产路径的唯一方案。

```text
M       = L / S
P       = 1 + clamp(primaryOnly, 0, S − 1)
raw     = 1 + (M − 1) × X / (X + K)
R       = mainReserve = 0.16
knee    = M × (1 − R)
width   = M / (1 + R) − knee
shared  = raw                                        当 raw ≤ knee
shared  = knee + width × (raw − knee)/(raw − knee + width)  其余情况
w       = R × t / (t + R)
B       = shared × (1 + w)
spread  = P × B
survival = 1 + (√L − 1) × max(0, ΔEHP)/(max(0, ΔEHP) + 1.5)
```

在分界点两侧一阶斜率相同。shared 渐近 M/(1+R)，w 渐近 R，P ≤ S，所以首次预算 spread ≤ L，生存倍率 ≤ √L。预留成本在没有超额投入的高 X 旧档也会发生。低池保留旧函数并不意味着每一份旧档原值不变，因为 X 的组成也发生了变化。实际 200 级极端样本损失见[账本](evidence.md)。是否接受这一代价尚未封板。

## 四、场景响应和攻击反算

- 真实配置与底稿都先测敌方域的域王参考战。主角参考攻击固定 10,000，护道人按比例缩放。参考怪 1 攻、1e10 HP，关掉旧王威压、携带、心魔等干扰。旧域剑雨和剑匣范围也剥离。一般取 30 秒，游击、精英和异象按关型时长。只统计初始常规目标的合格命中，排除爆蛊反噬。以整份 dummy 的序列化结果作键，缓存最多 96 项。
- 对非域王，用 `sampleSlot` 为硬墙、头目、阵型、精英、游击、异象选原有代表场景。令 unit 为本配置在代表场景每单位攻击的响应，king 为域王响应，pacing 为底稿场景响应除以底稿域王响应。相对值 g = unit / king / pacing。
- 旧反算 `attack = targetDps × pacing / unit` 会抵消部分适配优势。保留反算，在 g > 1 时向 **共享池 X** 加 `encounterPoolCap × (1 − 1/g)`，否则为零。域王只取 `kingPacing`，没有第二项场景加成。`encounterPoolCap = 0.16` 是 X 的单位，与主兵 R 同值但含义不同。没有为特定英雄、关卡或种子加胜负条件。
- 共享池还包括各通道相对差的非负部分、试剑差、印记基础和次级、渡劫等级。主印 P 取一条主路径并限 S。生存按实际与底稿参考 EHP 的相对差独立收敛。`targetDps = baseDps × release × oldDamage`，`targetEhp = baseEhp × survival`。主角定攻后，以新旧攻击之比同缩放护道人，按防御系数缩放角色血、盾和碑盾。道压、威压、斩杀、走位及实战命中仍在后续发生。
- 历世已通才可能解除部分压缩，释放还需满足神器或道阶等条件。剑匣自行计入 oldDamage。旧王威压还要看当世已通和己方域领先。不能把 `spread ≤ L` 扩展为「任何回追目标和任意一次暴击都受 L 限制」。[五星砧](../../../src/engine/towerInk/artifactCombat.ts)现在只从有效穿戴主兵读取每 20 级的破甲。旧实现只按物品 ID 找，即便外借仍可能读出等级。

## 五、来源审计从这里继续

| 来源 | 当前读取与归属 | 继续复核的风险 |
|---|---|---|
| 境界、小段、必修经脉 | `combatDomain / spine / coreMeridians`，基础与底稿同步 | 4、5 境内分段，末域和仙阶过渡，迁移保底不要被再次当加成 |
| 主兵普通等级、超额等级 | 域内进基础，超额按 t 分配，副锋和品质保留在 edge | 整十触发、换主副、外借、换域后 paid 是否消失，试剑过期是否退回正确数 |
| 星级、借星 | 主兵星级受上限进入基础，额外相对层在 star、constellation 等 | 借星与试剑分开撤销，验证开局回响、升星前后、迁移无原件 |
| 套装、本命、装备、洞府 | `originalMaturity`、sinks、swordDao、cave、optionalMore、otherBridges、additive | 一次来源可同时改变准备和触发，需逐个关掉再查来源与最终命中 |
| 暴击、攻速、剑数、兵形 | `battleCritical`、tempo、form、triggers 和场景取样 | 期望暴击不等于某一局，剑路重叠、群攻空打、提前清波、过量伤害均会影响结果 |
| 护道人、七道附身 | `buildStarBattleSquad`、`buildDaoAttachment`、主印和参考出手 | 队员同步缩放、万灵印去重、怒气与首大、控制和生存。只看主角攻击会漏掉协同 |
| 丹药 | 首场保留已备丹，`autoHordeSetup` 后台明确清槽 | 报价不能消费丹药。对照首战、离线、连战、重载，确认仅按正式流程扣一次 |
| 神器、旧关与首领 | `artifactCombatModifiers`、release、oldDamage、oldBossAwe、首领专用上下文 | 同一历世峰值前后、轮回后、真身与日常指纹变化和重刷收益隔离 |
| 心魔、蓄势、连闯携带 | 参考战清空若干临时状态，实战读取正式入口和序列 | 核对 Store 扣费、动作生效关数、失败与重载，不用报价外推下一场 |

这张表是后续逐项核账的索引。逐个来源的上下限、基准有无、重置时机、持有者与队友、进入参考战的次数、命中事件和去重凭据应补到同一行。尤其要验证真实双原件、试剑到期、附身与回追混合。现在只具备部分端点证明。
