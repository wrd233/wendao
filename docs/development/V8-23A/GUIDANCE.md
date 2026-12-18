# 初入仙途：从一个可做的动作，到一次真正的完成

这是模块 1–3 的接口和证据。所有示例都用正式规则读取当前 Store；不代导航、付钱、给奖励、改追踪或记作完成。宿主是 22C，不在本线替换现有面板。双端哪一处真的按过、哪一处目前仍是旧界面，见 [BROWSER.md](BROWSER.md)。

## 接一次，而不是为每个地标算一次

```ts
import {createJourneyGuide, proveTowerRecovery} from '../../../src/engine/journeyGuidance';
import {witnessTowerDefeat} from '../../../src/engine/firstJourney/diagnosis';
import {readTowerSettlement} from '../../../src/engine/lootReceipt';

const guide = createJourneyGuide(useGameStore.getState); // 一个运行中世界创建一次；不要在组件每次渲染时创建
const page = guide.read({source:'home', availability, reducedMotion:true, host});
// availability 是同一时刻原 gameAttention 的结果；host 填真实场景、抽屉、已挂载/禁用按钮。
// 仙山签、任务、道阶、离线及红点都消费 page.primary / page.attention / page.badges。
// 可用入口清单在 page.teaching.systems，真正做过的条件在 page.evidence，不能用“可进入”代替。
// 仍处于强制选择时 page.localRequirement 给出原面板；出关摘要可读 nextAfterDismiss，不强切。
guide.track({kind:'goal',id:'imprint_ten'}); // 玩家点名才做；直接点其他目标或 track(null) 放弃
const mounted = guide.beginNavigation();   // 在异步面板加载之前捕获
mounted('combat','guide');                 // 只在实际到达后；更旧的加载返回 stale
const input = guide.bind();                // 在注册这批 UI 回调时捕获，不跨页/档复用
const ready = guide.read({source:'chapter',host});
guide.defer('chapter:awakening:choice');   // 只将该机会放到本次暂缓清单，不删权益
```

- 新手只在吐纳→开首穴→实际入塔→真正比较、选择并再战中取**一个**动作。通关记录只表示曾到过；不能证明人亲自操作、读过兵器或愿意换装。主动看其他场景、关追踪、跳过、原生教学或待确认时，不推第五课；老档已有入口和奖励保留。
- 第五个主动邀请只可能是**看已有洞府为什么产气**：四项都完成、确实回山、洞府可开、阵内已实产灵气、破境只差这一项、没有优先待确认项。缺石、无泉或可以突破时都不劝新建。不强推其余十个玩法；实际任务可指到其他系统，玩家也可主动点名。
- 实际在首世零层开始的访问即使连续冲境，也不虚构已经试过装备；重新打开高阶档不反复催上手。刷新后**没有证据就不声称看过/选择过**，V21 没有这些字段。V21 的重开/世次/飞升切断旧回调和票；用另一个 Store、但它的运行代次恰好相同的宿主，先调用 `clear()`。
- 跟踪保留玩家原目标及其时代次。每次 `read` 对显式票重新调用 `resumeTaskPursuit`；票的内容不被即时前置取代。固定主线、章节、支线、道途、门槛、是否已付、追踪和各阶段待领奖项都可查。延后某项不妨碍显式再点它。保存已领、旧档已归档、达到条件但前置未付、余额不足、面板尚在挂载、按钮缺失或禁用都是不同的状态。只在真实 Store 动作返回后重读。
- 本次自由探索、点击帮助、弹出/关闭剧情、专属演练请用 `bind()` 所得函数，事件分别为 `arrived / request-help / native-open / native-close / practice-finished`。剑道与宗道原演练优先；传原来 `native-open` 回来的 `seq` 作为 `openedAt`，提前关、跳过或旧窗口回调不记完成。减少动态效果仅返回 `effect:'static'`；不改变判定和奖励。
- 战局开始只在真正 `launchInk` 成功后发 `bout-start`，因离场发 `bout-left`，在真正 `settleInk` 成功后把 `readTowerSettlement(before,after,{floor,won}).leg` 传 `bout-end`。查看详情才发 `compare`；真实确认留用/换上/换回后发 `decision`。再战必须实际结算，胜负皆可，退战不算。查询和事件不写 V21。
- 仙山/任务/出关三处的无目标被动查询使用同一门槛，有指定目标则三处均保留它。完整 `gameAttention.systems` 是**可办清单**，不要作为全屏红点。把同一快照的 `availability` 传给 `read`，`badges` 仅展示当前唯一目标所属地点、待办、快捷和相符的道途焦点；必要弹窗及全部已得权益在原处保留。未接这一次切换的旧页面仍可能有旧红点，不声称已改前端。

## 15 个系统：何时给它注意力

下表“首次机会”是实际可查的理由，不是每到一境必中弹窗。在 `teaching.systems` 可分别读 `unlocked / normalEntrance / alternate / opportunity / recommendNow / introRegistered / finishedPractice`。场景仅登记首访与真正完成练习不同。没有专门按钮时返回可查依据，不臆造 data-guide。

| 系统 | 可查的首次机会／常规入口边界 |
| --- | --- |
| 经脉 | 首口气→足够灵气和有效相邻穴才冲；无资源回真实丹田。已有经验证据不重复教。 |
| 锁妖塔 | 首穴后粗知用途、原塔门已开。战斗中只听本地战局；自动挑战和人手动作分开记。 |
| 装备 | 已拥有、不在身且真实能试的另一件。藏剑阁未开时，在真实塔备战 `[data-tower=prepare]` 开 `combat:prepare`，再按 `[data-kit-relic=物件ID]`。 |
| 洞府 | 有已有灵泉净产、真实仅缺气且四项亲历完成，才主动推荐；没回山不抢。 |
| 仙坊 | 主动进入/任务需要并且有未售货位才指可查之物；不要求购买；已有掌眼专属课优先。 |
| 图录 | 常规入口已显且有条目，只说明“已知”，不等同持有。 |
| 擂台 | 能约且常规入口确已显才给公开入口；人榜资格可早于仙山入口，不指一颗还没出现的按钮。 |
| 丹房 | 现役炉批或所选已知方；不把开过面板算成炼丹。 |
| 星盘 | 有可点节点才提供查看机会；灰点不叫“可突破”，观星演练优先。 |
| 分身 | 按真实已开槽数显示。单游历/单扫塔/守炉不能交两岗；得有游历 + 扫塔或守炉。 |
| 名门 | 已有门派或有真实可投的门派；不强迫离开原门。 |
| 轮回 | 可兵解或回凡时可预览承继，绝不自动执行；待选命格是原强制入口。 |
| 宗门 | 已有宗门可看，或已满足实证和石价可立；原夺脉演练独占反馈。 |
| 引雷 | 至少一件真器有一项合法雷阶/付法方可预看。不花石猜结果。 |
| 法则 | 真实有可织之法才可推荐查看，已织不重复要求。 |

**控件边界**：藏剑阁的 `gear-inspect` 为已有**通用**检视口，不保证默认选中指定物品。塔备战可稳定定位某一件；选中后只有既有 `[data-kit=change]`，必须核对背后被选实物（把 `forRelic` 和它一起交 `host.observed.controls`）。沿用/合上应由宿主记录明确意图，不假造“保留”按钮或从不操作猜同意。固定奖旧界面由现有 `QuestReceipts` 按实际功绩自动收，不编造领取按钮。未挂的抽屉、宗门长表、道碑/支线的动态项应让原宿主接管；不存在的锚点返回 `missing-control`，不得绕过禁用。完整 15 系统并不等于 15 个常驻按键；没有师傅课的系统可以只被动查。

## 从第一败回到同一敌人

`proveTowerRecovery(state,{saveEpoch,witness,setup,result},{canStartBattle})` 在**点击诊断时**调用；`witness=witnessTowerDefeat(after,saveEpoch,setup,result,accepted)`。捕获真正接受的战报之后才保存该局的临时证据。先重新播放封存输入、核对结果，单改为托管检验同一封存敌人，再用当前存档验证该敌和建议是否仍可执行。最多三件**已拥有且可合法试穿**的兵器；优先考察相合已学习的兵形，不是无限枚举或自动买药。如果建议将消耗所选药剂，直接停下，不能冒称免费。真正换装/开战仍要本人确认。二十层样例实际换上/实战后和预演同胜负、耗时、余敌血，抽走持有证据则不再推荐。

| 诊断 | 真实证据及退路 |
| --- | --- |
| 操作方式有可证改进 | 零操作的青竹第五层，784 tick 负、敌剩 308.0126，封存只切托管和当前同敌再战均胜，真战 1014 tick。不据此说人“不会操作”。 |
| 已有兵器适配 | **受控继承器库**，青竹同敌二十层托管亦败，既有太初锋合法替换后实际取胜；删实物后回未知。不是说首世第20层自然掉太初锋。 |
| 资源缺 | `diagnoseJourneyBlock` 返回实际需求、当前值和缺口；可查看，不把每场失败归罪于数值不足。 |
| 前置未到 | 塔5只可实打到10再拓印；无门槛的换装不应要求先解锁全部系统。未有对应境界/印记，不编造可点控件。 |
| 需要等待 | 已开炉或已开劫且实处守雷窗之前，才有时间含义；到可行动窗口，改为原机制，不能把一切失败变“再等”。 |
| 确实未知 | 未交战、退出、造假、旧代次、已开始下场、原敌或原回放不能复现，均不归因。建议不成立返回空；自由探索/追踪照常。 |

## 复跑、原始样本与解释

```sh
npm run test -- src/engine/journeyGuidance src/engine/nextAction.test.ts src/engine/onboardingProgress.test.ts src/engine/attentionEngine.test.ts src/engine/questEngine.test.ts
node docs/development/V8-23A/guidance-audit.mjs
node docs/development/V8-23A/guidance-audit.mjs --negative  # 必须非零，命中 guidance.real-action-landing
node docs/development/V8-23A/clone-audit.mjs
```

- 审计打印新建仓外目录，包含 **routes.json、claims.json、dao.json、summary.json**。期望独立保存在 `guidance-expect.json`，正常运行不重写。原 539 问 = 49 个目标 × 11 档，含三入口显式意图一致性；46 个已完成均无操作锚，493 个可推进样例均有落点，**投影失效 0**。八个跨境手动吐纳请求由原 `wait/null` 修到真正的 `dantian`，回代后完整矩阵与基点 SHA-256 相同。144 个门槛向量逐字节一致。
- 34 项固定目标（15 个真实 Store 触发、19 个声明的受控状态）均走现行领取与回读，重复支付 **0/34**；两种择赏各走十二章并真打宿敌 **24/24**；支线 **36** 阶、章节成员 **53** 个（47 个能独立到边界，6 个依赖已成立条件）；9 条前置/回到目标样例，旧票误接 **0/9**。旧审计的 `--clone-fix` 这里**只选择“两岗”断言输入**，当前脚本不安装其临时 Store 补丁；claims.json 中 `productionFix:"temporary-bundle-only"` 是继承的旧样例文本，不是本轮执行方式。除缺手动吐纳的一个例子外，实动作报告与固定基点上曾用两岗临时实验的报告逐项相同。
- 成功推进的行动样例中，没有无状态变化仍要求重复已完动作的循环。筑基旧档第一章 4/5：看过/加载/点击追踪均仍 4/5；真正 `manualMeditate` → 5/5，领取 8 石一次，重新导入仍已领。原本达到/已领不要求再点；有容量冲突的奖保留。没有给每个 539 条路由都伪造一个按钮：**539 条全量物理 DOM 循环数未测**，实机双端与七道面板抽样见 BROWSER.md。
- 七道直达 + 绕行各一条首阶与一条高阶，共 **14+14**，34 个升级门槛逐项保留。例：丹道亲身压火/试隐方至4，商道第五件真藏品陈列至4，器道亲打六关剑冢至5，阵道把既有核心安入实阵至3，脉道用实际储备点过载至4，星道逆行水火600秒至3，宗道零押注三轮演武至4。样例声明受控前史，各自经实际动作、合法升阶、序列化回读；不能把它们连缀为一个自然首世的速度。最终大乘仍验真实法则与二代核，不把一道阶数冒充破境实证。通才的旧成就仍可并行达标，未要求七道修满。
- 这组正例不是“整份任务已验收”的替代物。全仓、双端实拍、长程与经济报告分别在 [handoff.md](handoff.md) 所列入口。旧界面尚未全面消费同一主焦点、不能证明**玩家**已学会、不能把态势预测当胜率，本线均如实保留。
