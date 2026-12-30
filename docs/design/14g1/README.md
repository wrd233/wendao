> **[历史调研归档 · 只读]** `docs/design/14g*` 仅作 V15 历史证据归档，严禁继续编辑或作为覆盖 V15 宪章的依据。V15 施工真相源见根目录 `AGENTS.md` 与 `docs/V15_DECISION_CHARTER.md`。

# 《问鼎长生录》14G1 经济与长期成长交接

**交付状态为开发中，原重构目标已暂停。** 本次交接保留可运行的第一轮实现、五个能复现问题的失败用例、关键证据和接手计划。尚未合入 B 战斗线、共享主线或其他界面工作，未部署。没有做完整的真人盲玩。请把这份记录和代码一起交给下一位负责人。

> **第一步**　在独立检出核对提交，单跑 [settlement.test.ts](../../../src/engine/progressionEconomy/settlement.test.ts)。五项失败都能复现后，先沿 [NEXT.md](NEXT.md) 第一批修正到账与重复领奖。若有人已经修了其中一项，先读取其提交和证据。不要因当前分支测试失败就误判安装环境，或把断言删掉。
>
> **最重要的产品结论**　同一把 60 级剑，升到 70 是一笔买得起、不会推迟突破的投资，但对这次 4-15 攻坚几乎没有帮助。升到 78 还会让突破晚约 19 分钟。等 9 分钟并真正突破能改变胜负。A 已让玩家在购买前看出区别。让练剑、配队在合适的对局也能改变结果，仍是接下来要完成的核心目标。

|阅读目标|入口|
|---|---|
|接任总控，了解已交付、分支和限制|本页。先读交付坐标和当前验证，再读实现索引。|
|核对 16.44% 与 1.74%、首日退化和三十天对照|[实验记录与复跑手册](EXPERIMENTS.md)，包含命令、样本选择、界面证据和数据口径。|
|开始修复、拆并行任务、接入 B|[工作清单和联调条件](NEXT.md)，含每个缺陷的现象、路径、候选修法和完成条件。|
|直接检查原始数字|[关位表](evidence/frontier.csv) · [成长登记](evidence/atlas.json) · [V13 冻结档结果](evidence/frozen-V.json) · [A 冻结档结果](evidence/frozen-A.json) · [自然档快照](evidence/progression.csv) · [回访对照](evidence/returns.csv)|

## 一、交付坐标和操作范围

仓库 [wrd233/wendao](https://github.com/wrd233/wendao)，唯一交接分支 [codex/14g1-progression-economy](https://github.com/wrd233/wendao/tree/codex/14g1-progression-economy)。立项基线来自 `agy/v11-r2-integration`，版本称 V13。分支名里的 v11 并不代表当前玩法版本。用完整 SHA 固定证据，分支会继续移动。最后的文档提交在测试提交之后，完整交接 SHA 以交付回执为准。

|阶段|不可变提交|包含内容|
|---|---|---|
|共同基线|`14891402409462bacffde61cc5507634e59dd128`|已有 13G1、13G2 及五域界面。A、B 和设计研究共同参照。|
|研究入口|`b4d876b39bc492eea5712113b08e544ce0a50a06`|开放 V13 驱动复用入口，增加自然多世、模拟回访、收支快照和存档检查。|
|单独的价格和首奖调整|`71b7afcf3e1dcd76362316a772854376b3aba90d`|蓄势从领先收益差额估价，赤炉首档器魄托底。保持战斗参数不变，便于只比较经济变化。|
|投入试算与七道|`1a9aa6743ccc0af243ae3e012de12befd94fa428`|投入、时间、储备、首领票与信物，商道和宗道能力接线，覆盖成长边界和支付的测试。|
|最近完整通过的功能快照|`fb426be373e5bcb00f2ff700382c989a39a754ca`|接入玩家界面、失败建议、回归和轮回，补冻结对照与浏览器路径。相对共同基线共 33 个文件，新增 1,445 行、删除 88 行。当时 3,697 项测试全过，未含下面五项。|
|本次接手的代码和测试快照|`0e7f015a3329e1a09eb95e99455722fd96fc81d9`|新增一个测试文件，五个用例均失败。已整理格式，并按 Store 的单参数接口修正测试收尾调用。功能代码与上一行相同。|

**如何在另一台机器接收**　以下命令在已有仓库里执行，只创建新的独立工作树。若原树有正在做的 UI 或其他改动，留在原处。若交付回执与远端分支尖端不同，确认新增提交属于谁，再以回执指定版本复核。不要在他人的工作树切分支、重置或自动清理。

```bash
git fetch origin refs/heads/codex/14g1-progression-economy
HANDOFF="$(git rev-parse FETCH_HEAD)"
echo "$HANDOFF"
git merge-base --is-ancestor 0e7f015a3329e1a09eb95e99455722fd96fc81d9 "$HANDOFF"
git diff --stat 14891402409462bacffde61cc5507634e59dd128 "$HANDOFF"
git worktree add --detach ../wendao-14g1-review "$HANDOFF"
cd ../wendao-14g1-review
git status --short --branch
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test -- src/engine/progressionEconomy
VITE_UI_PW=playwright npm run test
npm run build
```

上面测试命令目前会返回非零，请逐项运行。正式续做时从核对后的交接 SHA 建立任务约定的独立开发分支。需要复查全绿历史时另检出 `fb426be3`，不要覆盖当前工作。需要隔离定价效果时分别检出基线和 `71b7afcf`，复制同一研究驱动，保留原价结果。后续提交依赖定价模块，不能假设只撤回一笔提交就能构建。

### 当前验证

|项目|本次结果与边界|
|---|---|
|类型检查和构建|Node 24.19.0，`npm run typecheck` 和 `npm run build` 均通过。构建仍有 world-data → world-rules → world-data 循环分块和超过 500 kB 的分块警告。测试打包另见 IIFE 下 import.meta 警告。|
|全量测试|独立重跑 351 个文件，350 个文件通过，3,697 项通过，5 项失败，合计 3,702。全部失败集中于新增的 settlement.test.ts。一次重叠验证中既有 balanceAudit 第 582 关另报 5 秒超时，单独重跑全套未再出现。未延长超时。|
|结算待修|宗门外门按小段结算丢产出两项、掌天瓶自动炼丹结算不一致一项、无产出淬体仍产生成功补丁一项、轮回后重放商册与守阵进度重复给付一项。已确认失败，尚未在本次交接中改动对应实现。|
|数据复核|交接时使用此前生成的 V13 常规 13 的 30 和 120 分钟档重新跑 A 的 audit.ts，关位表、成长登记和 A 冻结结果与附件逐字节一致。自然长程与 UI 证据取自先前实验，本次未把完整 D30 和八次 UI 全部重跑。|
|交互证据|此前 Chromium 本地生产预览，390×844 与 1280×800，减少动态效果。淬锋付款、连闯战败、八小时回归、轮回门四条路径各两种尺寸。未见页面异常或控制台错误。截图见下。|
|还不能签收的范围|未完成跨系统毛收支审计、B 报价、四组归因、全期可达性、存档迁移全面回归、真人盲玩与长期感受验证。不要据此宣布已达到竞品留存或正式发布标准。|

## 二、为什么这样重构

原问题是“武器强化提升 16.4%，为什么实际只提升 1.74%”。最关键的区分是**物品倍率、塔内目标输出、真实战果**。1.74% 是该档当前关位的目标 DPS 相对变化，真实对局仍可能因道压、技能时机、护盾、收尾等发生跳变。这个版本把三个问题放在同一次决策里。

- **我现在能多打多少**　先以实际可支付动作生成购买后状态，再取同关同队的读数。看涨幅，也看能否跨过有意义的战斗事件。
- **会拖慢下一次突破多久**　价格折合挂机分钟数和真正延误分列。并行积累时，不在瓶颈上的资源有可花余量。遇到主动选择、未满足的关卡或无法预测的丹炉，保留未知。
- **我靠提前过关多赚什么**　只计领先期间的净增益。需要比较不花、改打法、练剑、等神识、突破和蓄势。两条路线追平后停止计算额外收益。

目标是玩家托管时看得见积累，卡住时知道可以尝试什么，主动配队和认真培养能在部分越境对局取得优势，大境突破依旧值得期待。回访时有一件自己想做成的事。首领、轮回和七大道保留本作特点。未决定统一折算率、强制登录次数、固定连胜数或保底卡关时长。

|淬锋 70 级|淬锋 78 级|八小时出关|轮回资源取舍|
|---|---|---|---|
|![70 级不推迟突破](evidence/quote-390.png)|![78 级延误约 19 分钟](evidence/deep-390.png)|![回归后前往冲关](evidence/home-390.png)|![信物缺口与轮回前后](evidence/gate-390.png)|

## 三、已完成的实现索引

下列路径相对仓库根目录。改动总览可用 `git diff --name-status 14891402409462bacffde61cc5507634e59dd128 HEAD`。数据层、动作层和展示层需要一起看。

### 3.1 从真实动作到账单

- [forecast.ts](../../../src/engine/progressionEconomy/forecast.ts) 的 `minutesToBreakthrough` 先验证 600 关路线、当前目标、待选命格、在炼批次和门槛。只差灵气、灵石、神识等被动可回复项时，用固定随机源的真实闭关结算，按整分钟倍增查找再二分，最多到满效离线上限。已就绪为 0，无法估算为 null。依赖同一档就绪条件随等待单调成立，后续引入自动交易或跨日消耗需重新验证。`stoneMinutes` 从材料产率折算价格，`incomeLead` 只计算给定领先时长。
- [investment.ts](../../../src/engine/progressionEconomy/investment.ts) 只试算 600 关模式的下一道凡界新关和出阵主兵。候选为升一级、至多五级、下一里程碑、至多二十级，按上限裁切去重。单级与批量分别走原有动作，多级使用 `train-to` 保留额度。读取实际回执中的到达等级和价格，失败保留原因和价格上界。`towerChange` 暂取同一 `makeHordeSetup` 的前后预算。这个函数是未来换入 B 报价的位置。
- [InvestmentReading.tsx](../../../src/components/relic/InvestmentReading.tsx) 打开时计算快照，主动支付前重读主兵、关位、起始等级、到达等级、价格和延误。条件改变先更新报价。确认走 `previewOriginalAction23` 与 `commitOriginalAction23`，核对回执和重复标记。战败入口只读。高成本报价不能放到每帧或挂机循环。样式在 [investment.css](../../../src/components/relic/investment.css)。
- [Stage.tsx](../../../src/components/relic/Stage.tsx) 将五级批量操作改为目标等级动作，避免幸运跳级后仍固定付五次。文案分开飞剑面板、星威、实际到达和当前可升上限，检查 2-15 披露及有效道阶。下一轮要补批量、赠送、继承额度、高值老档与切装的组合回归。

### 3.2 前沿、器魄和七道

- [rush.ts](../../../src/data/progressionEconomy/rush.ts) 与 [frontierRushEngine.ts](../../../src/engine/frontierRushEngine.ts) 集中估算蓄势价格，保留原机会周期、实际覆盖和资格。[CofferAndRushSheets.tsx](../../../src/components/panels/tower/CofferAndRushSheets.tsx) 显示额外灵气及储备要求，区分突破和蓄势的消耗。
- [raid.ts](../../../src/engine/progressionEconomy/raid.ts) 从现有升星价取得赤炉首档最低给付。仅 600 关模式、器魄已开放、首领首次首档满足时生效。其它首领奖励、已达高档与重复扫荡分别计算。[reserve.ts](../../../src/engine/progressionEconomy/reserve.ts) 算主兵至五星所需器魄。[RetreatActions.tsx](../../../src/components/layout/RetreatActions.tsx) 在剑匣蕴灵、地脉动用器魄或突破灵石储备前要求再点一次，玩家仍可决定花掉。
- [bazaarEngine.ts](../../../src/engine/bazaarEngine.ts) 让已开放奇观的商道专精能提前获得相应图纸购买资格，保留既有蓝图去重。[cloneEngine.ts](../../../src/engine/cloneEngine.ts) 让宗道专精在元婴提前获得第三委派位，原有第三位来源不再多叠一个位置。
- [paths.test.ts](../../../src/engine/progressionEconomy/paths.test.ts) 检查七道共 49 阶的自然经验边界及剑道可买等级、脉道开局盾、阵道相生、丹道战备选择、星道切队、商道图纸、宗道岗位。部分是定向构造，阵道当前只要求等待不增加。不能据此断言七道都能在自然档及时取得或效果同等突出。

### 3.3 失败、回归、世界首领与轮回

- [bottleneckDiagnosis.ts](../../../src/engine/bottleneckDiagnosis.ts) 在只差神识时优先提醒冲关，区分当前恢复估计与丹炉的不确定性。与 [smartNextAction.ts](../../../src/engine/smartNextAction.ts) 和 [HubMountain.tsx](../../../src/components/hub/HubMountain.tsx) 接线。短提示按恢复率估，详情按离线结算推，边界档仍需核两者差距。
- 真实 600 关连闯入口是 [CombatPanel.tsx](../../../src/components/panels/CombatPanel.tsx) 和 [GrandTowerWidgets.tsx](../../../src/components/panels/tower/GrandTowerWidgets.tsx)。传入失败关号和超时信息，战报可看试算或转到建议动作，重试重新准备战斗。保留 [TowerOverlay.tsx](../../../src/components/panels/tower/TowerOverlay.tsx) 旧入口与 [grandTowerUi.css](../../../src/components/panels/tower/grandTowerUi.css) 样式。只改旧战败层会漏掉主路径。
- [OfflineBriefingModal.tsx](../../../src/components/modals/OfflineBriefingModal.tsx) 区分已就绪、单项缺口和可蓄势。符合条件可直接前往破境或飞升准备，不替玩家扣费突破。历史回看不触发这条新路径。
- [worldBossMetaEngine.ts](../../../src/engine/worldBossMetaEngine.ts) 统一扫荡档数、魂晶、补票周期，把商品开放与实际余额判断拆开。[WorldBossStage](../../../src/components/worldBoss/WorldBossStage.tsx) 和 [WorldBossHall](../../../src/components/worldBoss/WorldBossHall.tsx) 读取真实预览。[seals.ts](../../../src/engine/progressionEconomy/seals.ts) 按未齐信物、已有魂晶、可重复扫荡最高收益、余票及下一次恢复算机会成本。首破与真身收益不能当作常驻收入。[PrestigePanel](../../../src/components/panels/PrestigePanel.tsx) 提醒轮回前后保留与重置。补令等待为零仍可能需要手动扫荡，时间未含操作和战斗时长。
- [pricing.test.ts](../../../src/engine/progressionEconomy/pricing.test.ts) 与 [decisions.test.ts](../../../src/engine/progressionEconomy/decisions.test.ts) 覆盖价格边界、首档防重、只差神识、票与魂晶权衡等。例如定向夹具中保留 24 晶、每扫 3 晶，挪用 10 晶后要扫四次，额外等 2,160 分钟。这是特定余票下的测试结果。

## 四、研究和并行工作的归属

共同执行说明位于独立提交，当前 A 树未把其他分支的文档合入。用下面的固定链接阅读，若浏览器无仓库权限，可以在有权限的副本 fetch 对应分支再用 `git show 完整SHA:文件路径`。

- [14G 总说明](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/README.md) · [A 原始执行书](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/14g1-codex-a.md) · [B 原始执行书与接口](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/14g2-codex-b.md) · [战斗预算专题](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/wendao-combat-budget.html) · [原 165 关复跑](https://github.com/wrd233/wendao/blob/16ffa8c01428220c970376b94f568203072560a8/docs/design/14g/A0-replay.md)。
- B 由另一位 Codex 负责，用户此前已发出任务。交接时 origin 没有返回 `codex/14g2-combat-budget-builds`。状态记作已派、未取得可验收 SHA。不要因为分支暂时不可见就另起重复战斗实现。联调与未来可能的六路任务拆分见 [NEXT.md](NEXT.md)。

|已有研究，按固定提交查阅|接手时怎样使用|
|---|---|
|[14G3 宏观数值与多世生命周期](https://github.com/wrd233/wendao/blob/01baad0bd137049e746b111cd912eb5243067d86/docs/design/14g3/README.md)|核对已付、可买、基础线与迁移保底四种边界，用 105、165、旧关和深渊复核。先做同档对照，保留任何旧档胜转败。|
|[14G4 七道、抽取与横向生态](https://github.com/wrd233/wendao/blob/d2314518422fb958b5a606eda9936bc9508a5b9f/docs/design/14g4/README.md)|查练习经验、跨世记录、道阶时间差和双目标抽取尾部。将其模型条件与本分支真实发令速度、解锁、替补和消耗对照。|
|[14G5 战斗机制与流派](https://github.com/wrd233/wendao/blob/52a33daaef041134ff3ff5bc217b0f213c8bc243/docs/design/14g5/README.md)|重点读 36 道普通硬墙的共性和招式实际触发时机。先问护道人来不来得及出手，再讨论价格。战斗归 B。|
|[14G6 节奏、减负和回归](https://github.com/wrd233/wendao/blob/04c7a56beb6f0e8cfea7e48aea3068880c47e328/docs/design/14g6/README.md)|用其三世 45 分钟 56 次输入路径复核重复操作，区分省步骤和放弃玩法。优先修到账，随后再做入口减负。|

这些分支的建议仍是研究输入。远端存在、设计被采纳、产品已实现、实测达标是四件不同的事。A 此次没有将这些研究分支合并或把其中所有候选数值作为定案。

### 外部机制怎样落到本作

以下是前期调研阅读入口和本项目的设计取舍。玩家攻略与厂商公告分开看，时效性参数在正式采用前复核。所有实验数字来自本仓库，外部资料不提供本作的倍率和等待目标。

|资料|本项目要验证的问题|
|---|---|
|经典《剑与远征》社区资料 [升级与共鸣](https://www.afk.global/afk-arena/guides/leveling)、[异界迷宫](https://afk.guide/arcane-labyrinth/)|换试阵容能否沿用已有投入，升级瓶颈是否让人知道再等什么，局内选择是否带来不同解法。对应主兵继承、星道换队、器魄和神识缺口、战备与关位。|
|《剑与远征：启程》[官方设计沟通](https://afkjourney.farlightgames.com/news/a0ae0b8ad8c35da97805079b672b7287)|单独研究回归和分期开放。轮回前明确哪些资产会留下，避免把另一款游戏的赛季规则套到本作。|
|《妮姬》[前哨基地收益资料](https://www.prydwen.gg/nikke/guides/outpost-output)|用过关后新增产率解释卡点价值，比较两条路线领先的真实时长。|
|《Tap Titans 2》[官方转生帮助](https://gamehive.helpshift.com/hc/en/3-tap-titans-2/faq/75-should-i-prestige-when/)|让玩家能估计此刻轮回带走什么、多久回到旧高、继续这一世的边际收益。|
|[放置游戏数学](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i) 与 [Playing to Wait](https://research.monash.edu/en/publications/playing-to-wait-a-taxonomy-of-idle-games/)|把购买回收期、主动干预和离线积累分开测。以真实行为窗口、失败后能做的决定和回访体验评估，不靠单一战力增长率。|

## 五、接手前最后核对

- 该基线的 [saveEngine.ts](../../../src/engine/saveEngine.ts) 写入 V21，包含 V20 → V21 迁移。项目早期说明里的 V19 与这里不同。当前分支未改存档格式。复测用独立合成档，保护个人进度、历史已付物权、保底、首奖与跨世权益。
- 当前分支没有 B 正式报价。四组对照要保留原版、只上 A、只上 B、A+B，以及同一策略下的冻结和自然样本。不要用“采纳所有推荐”的模拟替代原策略。
- 接手人优先沿 [NEXT.md](NEXT.md) 处理五项已复现问题，随后拆解过夜消费反例，再做战斗与经济联调。交付报告保留完整提交号、实测、候选、未验证和需要产品决策的部分。此次仅推送 A 交接分支，不包含后续合并、部署或替 B 推送。
