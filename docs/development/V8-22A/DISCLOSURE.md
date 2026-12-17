# 何时指路，何时安静

**交给总控的是判断，不是又一层教程。** 从 `src/engine/journeyGuidance/index.ts` 调用；不加载组件、不使用随机数/时钟、不写档或浏览器存储、不改解锁。系统已经开放、此处存在入口、某件事现在可办、玩家想学什么、到底发生过什么，是五件不同的事。老档没有“亲手做过”的可靠证据，就返回未知，不能用持有物品或历史道阶补写。

## 调用与互斥

`assessTeaching(state, visit, query?)` 返回 15 个 `systems`、7 个 `daos`、至多一个教学 `focus`、当前教学宿主 `localOwner`、安静原因 `quiet`，以及 V8-21A 原有的 `opening`、`pendingTask`。把与任务入口相同的 `source/target/tracking/summary/before/mounted` 传入，别在玩家选了章节或正在看出关单时偷偷改成首页查询。每行给出真实开放 `unlocked`、常规入口 `normalEntrance`、旁路 `alternate`（只描述现有旁路，不开被锁场景）、可观察机会 `opportunity`、当下推荐 `recommendNow`、原因和下一条证据。可检查不意味着应买、应花资源或必须马上学。

**优先级：** 不是本次访问 → 专属演练/场景首次入场/序章 → 待确认、渡劫或战斗中 → 玩家明确的任务/章节/出关意图 → 玩家自请重温 → 已关闭或转去做别的事 → 首页未完成开局。前两层会使全局教学沉默，不会替玩家点掉任何弹层。拿到固定任务奖励即使暂不领，真实任务仍在 `pendingTask`；教学不得冒充主推荐。显式去追一件事发 `pursuit-selected` 切掉前一条求教，返回旧目标的终点不要再弹它。离开一处后，迟到的关闭回调不能关掉新开的练习。

| 系统 | 适合进入并观察的证据 | 暂缓的具体情形；已有教学 |
|---|---|---|
| 经脉 | 山上丹田常在；有够用的气或已实际吐纳时可进常规入口 | 气不足先积攒，不指着灰穴要求点通；已有内景试炼 |
| 锁妖塔 | 打开过关路，观察真实出战、结束或主动离开 | 在打/在结算不讲下一课；离场不补算胜负 |
| 法宝 | 有合法的另一件同槽实物，可真的试装 | 仅有木剑不弹比较；炼气塔内备战不等于整座藏剑阁开放；已有问剑演练 |
| 洞府 | 现成布置确有灵气净收入，才谈观察灵泉 | 缺的不只是灵气、尚未回山或须购买首座建筑，均不推荐；已有护山演练 |
| 仙坊 | 市列确有尚未售出的货位，才可请看这一件 | 坊市未开、全售空或玩家正开专属演练，不催交易；已有掌眼演练 |
| 图录 | 常规入口已展且确有已知条目，才可指到所知之物 | 首档初始三条本身不推出上山入口，不把“知道”当“拥有”；无额外教程 |
| 论道台 | 对手具备挑战资格时，可观察人榜对手 | 筑基二层附近的人榜资格与仙山入口解锁不是一回事；不造可点击地标 |
| 丹房 | 实际炉批的方子或所选已知方可以查看 | 未知方不教开炉，不凭看过丹房判定炼成；无额外全局练习 |
| 问道星盘 | `talentUnlockStatus` 真正可学的节点才作为机会 | 没有可学星位不导向灰点；已有观星教学 |
| 八大名门 | 有本门或存在实际接受入门的门派，可以查看 | 无门接纳不强求入门；无需再造扣关教学 |
| 分身 | 有实际分身席位且已有槽位，可查看差事 | 空间未开不导向空席，不用虚构完成差事当证据 |
| 轮回 | 真的可以兵解/回凡时只建议预看承继；待选命格是另一入口 | 有待定命格/天劫时不强推重开；已有渡口练习 |
| 宗门 | 有门人可察，或真正满足立宗门槛及石价才看立宗 | 零阶宗道不越权取名，石数不足不催立宗；已有夺脉演练 |
| 引雷台 | 当前有器、至少一种真实雷阶与支付方式能开台才预看 | 空器库、条件不足不让玩家去点灰雷印；不自动引雷 |
| 十二法则 | 当前确有可编织的法则才建议查看 | 只看过法则或无可编织者，不虚构可领或新教学 |

来源：`data/realms.ts` 与存档的 `unlockedSystems`、`HubMountain.tsx`、`MountainRoutes.tsx`、各领域现有判定、`onboardingProgress.ts`、`nextAction.ts`。静态全开表不能覆盖旧档实情。十五个系统都有原生的初入场景；七个可挂接的专属教学句柄是：内景试炼、问剑演练、护山、掌眼、观星、夺脉、渡口。句柄是绑定既有组件的标识，不代表七个全新教程，也不代表宿主已经接线。

七道（丹、商、器、阵、脉、星、宗）的 `tier/historyTier` 分开；`visible` 不等于 `systemOpen`，`mayAdvance` 不等于 `mayTakeExam`。一律读真实 `daoTierStatus`、卷轴可见性与 `nextAction`；显式追踪才会标记对应一道，且当前境界、系统还不准进入时不亮道内推荐。需补实证时只给首个还欠的具体动作，前世熟路已豁免、已满阶或境界未到则不给重复实证。终点是既有道阶碑/路由，不另挂全局教学。

## 宿主事件：只认发生的那一步

1. 实际载入、导入、重开或切换测试上下文时重建 `startTeachingVisit(state.saveEpoch, state, generation)`。同一世、同一 `saveEpoch` 内重新挂载可使用新的单调 `generation`；不要把旧访问对象从缓存取回。若手上只是 `parseSave` 的纯数据，它没有 Store 的运行时代次，宿主必须自己传入真实边界并更换访问。上下文切换不读写 V21。
2. 每个回调捕获创建时的 `visit.key` 和顺序号 `seq`；原生层开启时记录其序号，关闭/完成带回原始 `openedAt`。同一访问内错误顺序也消费序号；重复或过期不会重放。场景导航完成才发 `arrived`；主动探索与引导进入分别标记 `chosen/guide`。原生确认用 `confirmation-open/close`；用户关掉本轮引导用 `dismiss`，主动求教用 `request-help`。没有挂载证据不发到达。
3. 专属课用 `native-open` 并标注本地宿主、系统、课名。仅真实终局回调发 `practice-finished`；点击关闭、跳过、看过场景首演都只发 `native-close`。产品的 `sceneIntrosSeen` 会因静默入场而登记，并不证明读完。确实结束专属练习只写本次的 `finishedPractice`，不证明人已掌握。没有可信的终局回调时宁可保留未知。
4. `launchInk` 成功才发 `bout-start`；`leaveInk` 与结算分别发 `bout-left`、`bout-end`。结束使用 `readTowerSettlement(before, after, {floor, won}).leg` 的真实回单。胜负、塔层、本局编号、世/飞升、可得时代次及图谱会对照当前状态。比较事件必须有真实同槽可试之物；装备和撤回复查操作后的实际槽位。看过不等于确认，确认沿用不等于穿上，物品曾有或图录有名不等于试过。再次出战要结算，败也算试过，离场不算。例：

```ts
import { startTeachingVisit, advanceTeachingVisit, assessTeaching, teachingObservations,
  type TeachingEvent } from '../../../src/engine/journeyGuidance';
import { nextAction } from '../../../src/engine/nextAction';

let visit = startTeachingVisit(state.saveEpoch, state, nextGeneration);
function onEvent(event: TeachingEvent, live: typeof state) {
  const update = advanceTeachingVisit(visit, event, live);
  visit = update.visit;
  return update.status;
}
// query 是本次实际意图；保持两处调用一致。启用新访问后抛弃旧回调。
const view = assessTeaching(state, visit, query);
const route = nextAction(state, { ...query, onboarding: teachingObservations(visit, state) });
```

## 可复核的记录

```sh
npm run test -- src/engine/journeyGuidance/teaching.test.ts
node docs/development/V8-22A/disclosure-audit.mjs > /tmp/v822a-teaching.json
# 各命令都应因命中指定字段非零退出
node docs/development/V8-22A/disclosure-audit.mjs --mutant=infer-practice
node docs/development/V8-22A/disclosure-audit.mjs --mutant=forget-explicit
node docs/development/V8-22A/disclosure-audit.mjs --mutant=reuse-visit
```

- 合成空存储、种子 31、固定起时 1790000000000，使用正式 Store 与塔模拟器。20 帧可对照 C 版：真正空档序章 → 起心 → 第一次吐纳 → 立即点穴不够 → 积气点通 → 托管过前四层 → 四层回单首得可比绢丝剑 → 只看 → 沿用木剑 → 真换绢丝剑 → 真换回木剑 → 五层手动不出招真实落败 → 返山。本选取的开局先托管拿到实物才首次落败；不为了文案顺序虚造提前败局。另一个真实对照中，点通首穴后第二层手动不出招依然能赢，不能把“手动”标记当失败。
- **受控反例不是首世自然进度**：带上真实装备处置证据，将境界置为筑基、塔绩 15、神识与石充足、放置一处已有灵泉。只差 12,769,471 灵气、有产出、回山时才出现洞府邀请。与同基点另外十个变体分开：未回、无产、多缺、无气缺、待确认、关追踪、主动做其他事、关闭、切档、旧世。没有劝人付费新建洞府。再用真实兵解与选命格验证代次 3 → 4、世数 0 → 1，旧教学和旧任务票同时失效；选完也不重演初世教程。
- 70 个定向输入（5 个境界 × 七道 × 空白起步/满阶收束）逐项比对任务主结果、教学同一目标与七道诊断。三处故意篡改分别定位 `intro.receipt-not-skill`、`explicit.pursuit-not-opening`、`save.epoch-cutoff`。另有 31 项 Vitest，其中包括真实退战不视作已结、旧弹窗关闭不顶掉新练习、换档同世、旧设备不假定已试用、本地专属优先与跨世过期事件。
- 证据区分：脚本检查实际引擎及宿主事件协议，不是对玩家学习效果的测量；真实 Chromium 生产页面与宿主接线现状请看 [双端验证](BROWSER.md)。本线没有修改产品组件，没有把待接信号写进现有 UI。
