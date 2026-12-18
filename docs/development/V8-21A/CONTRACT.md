# V8-21A 接入契约｜规则已经实现，页面与玩家用语待总控接入

固定基点 `87c32321d17026593ebbfd51e6aaaccc77696480`。独立可用，不引用 21B，不改存档版本。以下短例仅为开发者接口调用，不是玩家文案。示例不应自动执行破境、领奖（除原有固定奖自动收账）、主动教学补结或章节选择。

## 1. 一个查询，三个入口

```ts
import { nextAction } from '../../../src/engine/nextAction';

const home = nextAction(state, { source: 'home', tracking: state.tracking });
const chapter = nextAction(state, { source: 'chapter',
  target: { kind: 'chapter', id: 'awakening' } });
const sameGoal = nextAction(state, { source: 'chapter',
  target: { kind: 'goal', id: 'golden_core' } });
const returned = nextAction(postSettlement, { source: 'offline',
  summary: actualReceipt, before: sameSettlementBefore });
```

入参 `NextQuery`：`source` 必须是 home/chapter/offline；`target` 是明确要查的现有目标（目标、章、支、道、系统、破境/试炼），未指定才轮到追踪及上下文。不可把第一个侧栏可见项作为显式点选。未传 summary 读取 state 的简报；确无简报显式用 null，旧返回的快照不能替代这次。仅当确实有同一次结算前的状态时传 before。

- `primary: NextDecision|null`，包含 `target, status, reason, progress, system, anchor, entityId, needsInspection, needsConfirmation`，另给既有浮层 `sheet` 或 null，有时额外给 `requirement, reward, choices, step, stepProgress, visibleInScroll`。`progress` 是原目标的 current/required/gap；`requirement` 描述不同的最近前置，不把前置进度塞进原目标计数。
- `status`：ready 表示当前状态满足，需由宿主显示并实际确认；locate 表示现有场景中的定位坐标；claim 表示可申请结算，不等于已入账；continue 表示推进前置；wait 表示明确阻塞且不执行；complete 是历史/已办，不能再次点动。判断时使用联合字段，不解析中文提示或 anchor 文本。
- `focus`：有锚点时，只有宿主传本场景本次采样 `mounted` 才可区分 mounted / not-mounted；其他时候是 unverified。存在一个字符串不代表 DOM 已挂载、当前 tab 已选或控件可按。`none` 表示没有可聚光控件。仍用现有锁、跳转和焦点恢复管线。
- `pending` 与 `history` 分开，给回顾和待领章赏留入口。显式点章时 `journal.{remaining,completed}` 给该章两组目标；`stepProgress` 是章内当前单步进度，主 `progress` 保持整章口径。。明确点选/追踪的目标不会被新支线抢走；自由修行为 primary=null，明确点名检查仍可查。`offline` 只在回归来源提供，本身不执行或领取。
- 破境共用 `cultivationGoal` 与生产路径门槛（其中 `pathGates` 和 `canStartAscension` 只有一个规则来源）；有剑/丹/阵任一实证便不再要求旧建筑路径，兼修、境内关和飞升按当下状态。独立试炼若并不构成生产破境限制，不能仅因存在试炼就宣布破境受阻。危险操作仍由玩家确认。
- 建议宿主只高亮一个眼前动作；信息层保留 pending/history。对 complete 不点旧按钮；对 wait/前置显示原因和差额；定位若未挂载则等原 mount 或出具合法替代，不执行手势。不存在命令字符串解释器。

| 受控状态 | 期望（见两版 route-matrix、专项用例及浏览器） |
|---|---|
| 筑基圆满＋塔30剑证、真实可破境但旧阵台门欠缺 | 请求金丹不落洞府购买；落到现有破境入口查看或确认。 |
| 拓印5、最高5，目标拓印10 | 继续塔门，前置实际层差5；达到10但未印才定位塔印；已印10返回 complete，无有效锚点。 |
| 宗道0、灵石够、目标取名 | 先给真实宗道升阶/对应证明，不给命名框；有门槛或系统未开还需区分具体状态。 |
| 已筑基但没点过吐纳 | 原事实仍未手点，章节可能仍4/5，基础教学不再劫持新唯一主营。备选单次补结见下。 |
| 玩家点了自由修行或明确追踪别的目标 | 前者不推，后者不被无关章赏替换；章赏仍可在 pending 查。 |

## 2. 四项开局、新目标的条件

`onboardingProgress(state, events?: OnboardingEvents)` 与 `meditationEvidence(state)` 在 `src/engine/onboardingProgress.ts`。只建议吐纳、真实可支付经脉、入塔、第一次可比较装备。可从库存判断是否有候选和可佩，不可从库存、自动塔记录或面板推断玩家已读过比较。事件只由宿主在真实动作后记录，当次包含 `acquiredRelicId`、`towerAttempt: 'manual'|'auto'`、`gear: {id,comparison,retriedTower?}`、返回/主动探索/关闭和当前阻塞确认。保留旧剑、换上、反悔都可构成选择；第二次进塔可托管，不要求胜或强行换。

`next` 是当前建议，`skipped` 表示可略过教学，不是曾做；`meditation` 分掌握、记录、结账三件事。只有确实有装备闭环、返回仙山、洞府原本已开、唯一现在的缺口是气、洞府确有气收益且没有更优先的现成确定事项，才建议把洞府当第五项。老档可跳过、随时自行进入已开放系统，不改真实开门条件。UI 可自行保留这次观察，不把瞬时事实写进 V21。

## 3. 章赏和固定奖：先算完整实收，再由人在现有入口确认

```ts
import { previewChapterReward, previewFixedReward, previewMasteredMeditation } from '../../../src/engine/chapterRewards';
import { useWorldStore } from '../../../src/store/worldStore';

const snapshot = useWorldStore.getState();
const quote = previewChapterReward(snapshot, 'awakening', 'mercy');
// 下行仅放在玩家亲选这个奖励的点击处理器里；不保留旧余额/旧结果。
const result = await snapshot.settleQuestReward(
  { kind: 'chapter', id: 'awakening', choice: 'mercy' }, snapshot.saveEpoch,
);
if (result.ok) {
  // 重新读当前 chapter choice/challengeReady；绝不写自定义剧情胜利。
} else {
  // 将 result.reason/entries 交总控选择文案。保留全部选项、能返回/用凝露后重查。
}
```

- `RewardRequest` 为 fixed/id、chapter/id/choice、mastered-meditation 三个分支。纯预览不写 Store/时间/声音，`entries` 含实际资源与实体 id、`nominal, capacity, shortfall, receivable`；无容量上限是 null。拒绝时全事务资源 receivable=0，不只截断当前溢出的那一项。已拥有唯一收藏时仍按现有规则处理；不篡改系统开放规则。
- `RewardBlock`：unknown-target / already-claimed / archived / out-of-order / incomplete / manual-recorded / system-locked / capacity / invalid-choice / session-changed / save-failed。明确“不存在”“条件不齐”“已领”“当前容量”“存档换了”和“写入失败”不是同一提示。
- `117/119/120` 的守仁：117时120石+3露并锁定选择，119/120时不发任何资源、不写选择。可以改选本来就可领的守志，或者用够凝露回来。旧档曾被截断、现已经有选择，不能重开或按当前余额追补；跨世沿用原记录。未选择章赏不能算宿敌胜或开挑战。并发点击与换档：在计算/落档之间不执行异步工作，懒载完成后读最新状态并校验预览 epoch，多按一次不能二发。拒绝不响成功音。
- **唯一策略开关需总控决策：** 用户明确接受补结时调用 `{kind:'mastered-meditation'}`；只处理首次已掌握但无手点记录的固定吐纳项，沿用其 8 石，实写已有 `archived`，不写 complete/claimed，也不伪造手势或触发胜利。重载、已领、旧档、二世不会重复；章赏仍由玩家选。默认不从组件挂载、逃离教学或每日回归调用。否则只略过推荐，不自动改变奖励归属。
- **发布前置：** 现有组件仍调用同步布尔 `chooseStoryPath`；签名保留且同样拒绝吞奖，但 UI 不能表示拒绝原因。总控必须在 QuestScrollSheet 的该点击调用处接 await 结构化结果与原因（允许空一步只在待联调分支，不得直接发玩家）。固定任务的既有自动领取仍可调用同步入口；不用另外结算一遍。

## 4. 出关只读实收，不把塔层和温养伪装成玩家操作

`offlineReturnFacts(post, receipt?, sameSettlementBefore?)` 在 `src/engine/offlineReturnEngine.ts`。读 duration（elapsed/effective/overflow）、署名事件的实际 id/方向、塔进度 current/lifetime/manual-life、分类净得/来源与炉子原因。无简报或字段未报返回 unknown/null，不补历史数字；零净得不占收获列表，灭火/缺料的事实保留。后台记录的起止与现有本人亲战纪录分别标，温养的每条变化带单件 id；净增、收获总量、买入/消耗必须分层。没有同一快照的 before 就不给库存净差。回归视图调用单一 `nextAction` 给行动，不能把到账按钮变成再次结算。离线结算和时长公式未改。

## 5. 现有消费点与联调顺序（本线不改这些组件）

| 基线消费点 | 旧推断 / 要替换的部分 | 总控接入及复验 |
|---|---|---|
| `App.tsx` 的 Hub/Mountain/Breakthrough bindings、`HubMountain.tsx` trackedGoal 与追踪卡、顶栏章赏发现 | 破境/主任务/章赏各自竞争，还把定位叫可执行 | 统一读 home。确认进聚光的已挂载锚点，把 pending 给仙途录红点层；危险动作仍走现有 open/confirm。用 sword、未吐纳和 tracking-off 夹具。 |
| `QuestScrollSheet.tsx` 的 chapter choices 及 goal 前往，`sceneRouting.ts` 与 `sheetRouting.ts` | 章节旧 gate 或静态判断看到“前往”就认为当前可做 | 点名的 chapter/goal；`target` 不等于底下实际按钮。用 `storyProgressRoute`、`sideProgressRoute`、`daoProgressRoute`、`daoClueProgressRoute` 取纯兼容路由时，仍看 Decision 状态与挂载。已印10应无动作。 |
| `QuestScrollSheet.tsx` 的 `chooseStoryPath` 调用、`App.tsx` `QuestReceipts` | 布尔拒绝不告知，固定收账与章奖曾有不同容量语义 | 先 preview，看 nominal/receivable；玩家选择才传 epoch 看 settle。阻塞可回用凝露，成功后按新状态开启宿敌；刷新同档不补发。用117/119/120均可复验。 |
| `OfflineBriefingModal.tsx` 原 diagnosis 各行与主按钮、`App.tsx` 的实际简报入口 | 零田炉也有入口、旧记录与真实收益混写 | 用真实 receipt 的 facts，nextAction 离线会话，关闭后回到原决定并从已有载体回看；只读，不重复结算。 |
| `useSpotlight.ts`、经脉、塔门、宗门 | 静态目标不代表可点、状态变化可能导致锚点移除 | 进入场景或浮层后用当前快照重新查询、采样挂载集合，未挂载给前置或清焦点。保持现有键盘返回、触摸和单焦点。 |

回归可使用同目录可执行矩阵与 `qa/` 生产浏览器回放；机器对照不是 DOM 点击。总控接好后重跑原夹具和已知负例，验收容量拒绝文字、焦点、不需强跳和刷新读回。没有产品 UI 修改。
