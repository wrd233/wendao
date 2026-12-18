# 任务走到哪里才算完成

**落点不是完成证据。** “拓印十层”可能先要打到第十层；已经过十层的人才应看到拓印，而点开备战没有发奖。这个模块只读 V21 和宿主本次观察。不加存档字段，不替玩家确认、消费、记功或切页。

## 调用与追踪

`src/engine/journeyGuidance/index.ts` 导出下列接口。数据来自现行 `nextAction`、任务视图、道阶与奖励预览；不再发明一套任务优先级。

```ts
import { beginTaskPursuit, readJourneyTasks, resumeTaskPursuit, listTaskOffers }
  from '../../../src/engine/journeyGuidance';
import { sheetForGuide } from '../../../src/components/layout/sheetRouting';

// 用户主动点名时才建票；不得把当前系统建议注册成新的追踪。
const state = useGameStore.getState();
const request = { kind: 'goal', id: 'imprint_ten' } as const;
const ticket = beginTaskPursuit(state.saveEpoch, request);
const host = {
  sheetFor: (scene: {system: SystemId; anchor: string}) => sheetForGuide({...scene, hint:''}),
  observed: { system: state.activeTab, sheet: actualSheet, anchors: mountedIds, disabled: disabledIds }
};
const view = readJourneyTasks(state, {source: 'chapter', target: request}, host);
const offers = listTaskOffers(view, postponementsInThisVisit);
const { available, deferred } = offers;  // 已暂缓的也仍可查，并未领取。
// 打完/真实发奖/保存回读之后，重新取真正的状态和界面观察，仍问“拓印十层”。
const latest = useGameStore.getState();
const again = resumeTaskPursuit(latest, latest.saveEpoch, ticket);
```

- `primary` 给原目标、当前动作身份、原因和缺口；`pending/history/journal/focus` 完整保留。安静时不要捏造动作：关闭跟踪、没指定道途或教学邀请尚不合时，见 `quiet`（是观察到的阻挡，不是卡死证明）。显式点名不受主动提示开关影响。`isTaskTarget(unknown)` 仅接受现有目标标识。
- `fixed` 是七卷 34 项：顺序未到但已达标、正在进行、能领、盛不下、已领、补结归档分别读。`archived` 表示该笔已结，不能据此说亲手吐纳过。`chapters` 分开条件、择赏、宿敌待战与实胜；`sides` 给已领阶和当前实数；`dao` 分本世阶与历史最高。未达境界的后续章不冒充已获得。`gates` 返回现行各维度；`proof.anyOne` 被满足便停止，不将不同时间、器材、灵石折成一个价格。
- `route.step` 只指示下一次宿主动作。未观察、须换场景、须开所属浮层、找不到、已挂但禁用、可检查是不同情况。全局浮层不要求先切别的场景；局部浮层需要。按钮可检查也不能认作已执行。无唯一控件时，不编造锚点。仙途录/宿敌等原面板仍拥有确认动作，调用真实 Store 后再读。
- 暂缓列表只存在调用方内存：`fixed:meditate`、`chapter:awakening:choice`、`side:journey_letters:1` 等区分项目与阶段。暂缓一笔不删除事实、不代领、不盖住下一阶段。主动追踪票仅用于同一 Store 实例、本次会话；世次/重新载档改变 `saveEpoch` 时废弃。真实轮回后，即便同时误传旧 epoch 与旧票，新 Store 仍拒绝两者。单独 V21 字节不含此代次，离线宿主应自己隔离会话，不得跨页签或借新世套旧票。

## 修前失败、修后回放

对固定输入运行新增断言，原有 10 项全过，以下三项全红；补上宗门支线变体时先单独见红，再修复。原始 21A 539 格为 49 个目标 × 11 档；新旧只有 12 格变更（4 个宗道已开的样本 × 招徒/首脉/首座，改先取宗道证明），两条宗门支线也改正。144 个破境门槛逐项完全相同。摘要及候选完整指纹在 `fixtures/routes-expected.json`，普通复跑不更新预期。

| 局面 | 错误/有效对照 | 修复或已证结果 |
| --- | --- | --- |
| 宗道零阶，开境但未获立宗资格 | 已够两份实证仍给旧的分身/取名方向；其他宗门目标会跳向尚不能用的入口 | 不够证明时回真实缺项；已够时去道阶碑，不再建议打第二份。真的 `advanceDaoTier` 后才能立宗；然后回原追踪。奖励已可领的宗道支线不受牵连。 |
| 筑基已启劫或有跨境庆贺 | 点回“筑基”还给发动突破的锚点 | 同项返回 `continue/pending-ritual`，不再二次启动。真实样例始于炼气圆满并实际启劫；早期样例未达门槛仍从塔门推进，小境样例只实际涨一小阶。 |
| 凝露已满、固定奖励还挂着 | 被动主页只给不能领取的固定奖，即使突破已就绪 | 继续保留整笔并明确拒绝点名领取，同时不压住真正可做的破境/回访/支线。未满时的固定奖优先级不动。 |
| 剑道已能证、百会/小周天已到、拓印 5 与塔 10 | 对照输入，不因“改进”再指定另一种证明 | 已有剑证去突破，不再购建；已到小周天不再冲低位穴；最高 5 的拓印不增，先入塔，最高 10 后才能盖至 10，读档后原目标已达。 |
| 跨境但无手点记录；119 滴选章赏 | 跨境不能证明手点；一滴余量不能塞下三滴 | 待补结不自动给八石，实际手点才出普通过关回执。双端实按章赏失败无变化，先花后领才结算，且未战宿敌。 |

**界面未改、不能算已上线：** 双端现行产品确认，零阶宗道的旧前往仍去宗门阶门，不是已可立宗；应改用可执行证明的分身席或道阶碑。119 滴时按守仁目前无失败提示；C 可直接读已有 `capacity` 理由。剑证入破境、拓印不足去塔门两条现行界面已正确。操作、落档、截图和实际浏览器边界见 [双端复核](BROWSER.md)。

## 遗漏的一项真实授记及隔离反证

固定基点的 `assignCloneJob(0, 'travel')` 只安排一种工作就写 `mainQuest.dispatch_clone=complete`。实作“两类事务”的 `nascentCloneProgress` 仍是 1，原历史标记却使 `storyGoalProgress` 返回 1/1。此时若恰逢领取顺序有机会提前结算，并非分身多跑了一轮。生产写者 `worldStore.ts` 不在白名单。

`--clone-fix` 只在临时编译副本中，把写入条件替换成用更新后的分身数据复算 `nascentCloneProgress(...)===2`；同种子第一份工无记功、1/2；再真实安排第二席去塔才记功，写档重读仍在。退出即撤销，不改过往存档，不撤销已付权益，也未把历史误记伪称能够还原。建议总控在资产/旧存档策略确认后另案接线。

## 如何复算与解释证据

在仓库根、Node 24、原锁依赖下执行。默认输出紧凑 JSON；`--output` 只新建文件，绝不改预期。不读取用户真档。

```sh
npm run test -- src/engine/nextAction.test.ts src/engine/onboardingProgress.test.ts src/engine/journeyGuidance/taskRoutes.test.ts
D=$(mktemp -d)
node docs/development/V8-22A/routes-audit.mjs --output "$D/routes.json"
node docs/development/V8-22A/routes-audit.mjs --clone-fix --output "$D/clone-fixed.json"
# 各自应非零；改的是临时实现，不是改预期。
node docs/development/V8-22A/routes-audit.mjs --negative=repay
node docs/development/V8-22A/routes-audit.mjs --negative=forge-victory
node docs/development/V8-22A/routes-audit.mjs --negative=drop-intent
```

| 回放 | 可证明的事 | 不该推断的事 |
| --- | --- | --- |
| 34 个固定交界 | 15 项用真实完成动作、19 项只构造临界事实。34 项都验证前一刻拒绝、刚达标按实付差额、刷新与二世均不能再领。 | 不是 34 次天然走完一生。 |
| 12 章 × 两种选择 | 独立构造已满足前置；24 次真实选择，读取仍是宿敌待战，24 场真实 120 Hz 助战回合获胜（210–621 步），二世保留。 | 构造前置不是自然养成；固定种子不是人类胜率。 |
| 53 个章节成员位置 | 枚举原章节定义，一项一项拿走；47 个可以作为最后一项，实领、读档、二世核对；其余 6 个被章最低境界蕴含。如原始章已要求大乘，不能制造“未合道但可开章”的伪反例。 | 非独立的 6 项不计拒领复现。 |
| 12 组支线 × 3 阶 | 36 个受控临界事实，实际 `claimSideQuestStage`、重领拒绝、读档、转世。固定奖、二选一、宿敌、支线四者同时存在时各自可查，主动只领支线后其它三者仍在。 | 把支线最佳数提到阈值不是亲手刷完支线；没有弹窗不代表已领。 |
| 9 个贴图反推链及 3 个错误实现 | 记录来源目标、立即路由、浮层与焦点、真实动作后、读档结果；另注入“已领还推领奖”“择赏冒充战胜”“关闭跟踪吞掉显式意图”，分别命中 `duplicate.fixed: meditate`、`receipt.is-not-victory: awakening`、`held.intent`。 | 合成焦点观察不是实际按钮。两端真观测另外归档。 |

详细证据由复算命令在仓外产生；本次交付附件的 `routes/` 内含源状态摘要、固定、章节、支线与 9 条贴图反推的完整记录（组别彼此有重叠，不用合计冒充不同玩家样本）、基线比较和三种反例的去路径化记录。若需逐行原有 539 张查询，在仓库根运行 `bash docs/development/V8-21A/route-matrix.sh .`。
