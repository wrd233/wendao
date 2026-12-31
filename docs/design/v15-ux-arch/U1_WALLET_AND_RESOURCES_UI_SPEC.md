# U1｜首页只回答：手里有多少，下一步差什么

**给 Wave 3 施工。** 基线 `51d7993656ea3dc5174e6cc88e0febb79cbb471f` 的静态源码审计，以下布局、缺口钉、可点击详情与验收样例都是**待实现规格**，不是实机通过报告。首页不设“集齐 40 格”的背包：先看下一道境槛，再看手里可动用的灵石和真器，只有确实在追一件事时才问“还差什么”。

**验收的账本：** [逐项资源落点（JSON）](./u1-resource-placement.json)。40 个 ID 对齐 14G6 `04c7a56beb6f0e8cfea7e48aea3068880c47e328:docs/design/14g6/w2-a/decisions.json` 资源行（不含 7 条玩法行）；分类以 [V15 唯一契约 §6](../../contracts/V15_NUMERICAL_COMBAT_CONTRACT.md#6-体验减法契约40-资源四分类7-玩法去留与-6-次主动邀约) 为准。**3 常驻资格 / 31 随场景 / 4 熟务 / 2 局内**。钉是同一资源的引用，不是第 41 币。只有 V22 原物，非 V22 读空；此基线在 `src/engine/saveEngine.ts:47`、`src/engine/saveEngine.ts:267` **尚不等于**上述门禁。视图不参与读档升级，不介入云恢复。

## 一、钉对位置：现状、移除、保留

| 真实入口与当前证据 | 施工动作（不用猜“首页”是哪一个） |
|---|---|
| 实际顶栏由 `src/App.tsx:772`、`src/App.tsx:792` 在主域且非全屏覆盖时挂载；`src/App.tsx:1109` 订阅状态，`src/App.tsx:1113`、`src/App.tsx:1114` 分别取长生匣合计、待择宝数，`src/App.tsx:1124` 把耗凝露动作直传顶栏。 | 保留域/全屏边界与设置、声音入口，不向战斗画布或剧场压叠新栏。所有四个位置由同一帧快照生成；移除顶栏消费回调。 |
| `src/components/shell/DomainTopHud.tsx:64`、`src/components/shell/DomainTopHud.tsx:77` 是道体/战力；`src/components/shell/DomainTopHud.tsx:81`、`src/components/shell/DomainTopHud.tsx:84` 把灵气做金额+每秒；`src/components/shell/DomainTopHud.tsx:53`、`src/components/shell/DomainTopHud.tsx:91`、`src/components/shell/DomainTopHud.tsx:95` 零石时可能藏项，点石去通用行囊。 | **灵石**即使真实为 0 也可查来源；点石直接展开石的明细，不重定向至一袋杂物。**灵气**并入境界刻度，每秒率下沉详情。战力归道体副文，不再是一块类货币胶囊。 |
| 真机入口代码里不是 40 币铺满首屏：同一顶栏额外的可数资源是**岁月凝露**；`src/components/shell/DomainTopHud.tsx:98`、`src/components/shell/DomainTopHud.tsx:103`、`src/components/shell/DomainTopHud.tsx:110` 同位还会从滴数换成剩余秒数。器魄在此栏缺席。 | 去掉此处可扣费的滴数/计时。丹田当前目标内新设“用凝露加速”，先出明细，按真实上限确认，既有动作见 `src/store/worldStore.ts:2768`。滴是数量、秒是时长，分开标。器魄按下文真器门槛进入顶栏，不用历史上“领过器魄”的条件。 |
| `src/components/shell/DomainTopHud.tsx:119`、`src/components/shell/DomainTopHud.tsx:130` 是互斥的**待选珍宝 / 岁华秘匣**抢右角标；`src/components/shell/DomainTopHud.tsx:151` 是信件/主线提示，不是货币。 | 待选是真抉择，不得悄悄代选；保留原择宝入口/流程，移出常驻计数区。长生匣改由行囊→开匣看原境界桶（`src/App.tsx:930`、`src/components/modals/LongevityChestSheet.tsx:45`）。不把待选项、任务、未读数伪作动态缺口。 |
| 仙山正片：`src/App.tsx:826`、`src/App.tsx:1148` → `src/components/mountain/ImmortalMountainMap.tsx:56`。建筑的红点与“几处待办”在 `src/components/mountain/ImmortalMountainMap.tsx:100`、`src/components/mountain/ImmortalMountainMap.tsx:408`、`src/components/mountain/ImmortalMountainMap.tsx:439`；五域底栏 `src/components/shell/FiveDomainDock.tsx:94`、`src/components/shell/FiveDomainDock.tsx:131`、`src/components/shell/FiveDomainDock.tsx:133` 是域名、关号和提示，**无币额**。 | 不在地图或五域按钮再加钱包，亦不以红点数量决定缺口；建筑催促按 U2，邀约按 U3。旧 `src/components/hub/HubMountain.tsx:108`、`src/components/hub/HubMountain.tsx:496`、`src/components/hub/HubMountain.tsx:514` 有同名式灵气/石/凝露展示，当前 App 无此组件挂载，勿修错入口。 |
| 手动的全账/现场：通用行囊 `src/components/modals/DaoBodySheet.tsx:209`、`src/components/modals/DaoBodySheet.tsx:405`、`src/components/modals/DaoBodySheet.tsx:465`、`src/components/modals/DaoBodySheet.tsx:498` 有全部灵资、碎材/箱；星道手动材料库 `src/components/panels/star/StarCallAltar.tsx:416`–`src/components/panels/star/StarCallAltar.tsx:428` 列令、帖、玉、四派痕、三种精粹、窍材及双色砂。 | 已开行囊的“按原名查找”保留：兼容玩家主动查一件，不在首页重复、不把材料库改成第二张必看表。请星只露本池所需；养成只露所选人的下一档，完整原量在详情。 |
| 塔内 `src/components/panels/tower/TowerThreshold.tsx:323` 灵石/分钟指**产速**；`src/components/panels/tower/CofferAndRushSheets.tsx:76`、`src/components/panels/tower/CofferAndRushSheets.tsx:78` 是未开材料的掉落说明；`src/components/panels/tower/GrandTowerWidgets.tsx:256`、`src/components/panels/tower/GrandTowerWidgets.tsx:264` 是已开匣结果，`src/components/panels/tower/CofferAndRushSheets.tsx:118`、`src/components/panels/tower/CofferAndRushSheets.tsx:130` 又区分心魔与岁华匣。 | 产速留在塔、真实战利品留在本次结果，可折一行“本场所得”。产速、期望掉落、待启与已入袋四者不相加；入袋后的既有物料不调用掉落替代函数做“简化”。 |

## 二、定稿构图与点开之后

**同一套位置语法：** ① 境界上的灵气刻度　② 灵石下分留款　③ 当前可养真器　④ 一处缺口。只有 ②、③ 取钱包余额。缺口写“要做的事 + 还差的原物”；零没有紧迫颜色。无有效真器/缺口时移除本项及其 Tab 停点，不补“敬请期待”或把别的材料提上来。

| 测量视口 | 具体布局（CSS 像素，新规格） | 可操作边界 |
|---|---|---|
| 桌面 1280×800 | 主视口左右各 20；顶带 72 高，列宽 248（身份/刻度）+184（石）+172（真器，可撤）+自适应（钉，最多 260）+右侧工具，列缝 12。刻度下 4px 线；石下“破境留款 …”常显，不靠悬停。缺项空间归留白，工具靠右。 | 四项各自 ≥44×44；声音/设置/信都 ≥44×44；不要整栏全可点或嵌套按钮。点开 420px 宽以内侧笺，遮罩不穿透场景，标题及关钮常见。 |
| 手机 390×844 | 左右各 12，可用 366；首行 48 高：境界/灵气刻度 204 + 6 间距 + 3×48 工具及 2×6 缝。次行灵石和可养真器各 178，中缝 10，高 50；没真器只留石。缺口存在时单行 44，不存在时不占高。顶部另尊重安全区，纸面正常局部滚动。 | 不用隐藏滚动的钱包带；长额主行可简写，按钮的可访问名及详情报完整原值。200% 字号折行而非缩小；三个工具收为“更多”时声音/存档仍可达，移动键盘不挤走关闭键。 |
| 两端共用 | 复用 `src/styles/ink-theme.css:12`–`src/styles/ink-theme.css:23` 的沉墨、米纸、青玉与金；正文用纸白、次要用暖灰、选中用字形+描边，不只以颜色示意。现有 `src/components/shell/fiveDomains.css:100` 横滚隐藏、`src/components/shell/fiveDomains.css:152` 工具 34px、`src/components/shell/fiveDomains.css:974` 窄屏仍缩紧，三处必须一同替换。 | 横向滚宽不大于视口；活跃/默认正文 WCAG ≥4.5:1。支持减动：数值与焦点即换，背景不闪。非全屏时保留壳；战斗/引导处在前景时钱包不能抢输入。 |

**详情次序**（不超过一个主要动作）：准确全名及数量/单位 → 此次需要与持有、留给别处的量 → 本次能做什么/为何不能做 → 可验证的来源与去处。陶灯样例：「灵石 1,000｜破境留款 800」「本次淬锋要 300。付后余 700，离破境还差 100。」若没有完整的逐笔事实，只写“可从……取得”，不得编造“这几枚来自……”。已有 `src/engine/itemProvenance/routes.ts:149` 是**可能来源图**；`src/engine/lootReceipt.ts:120` 是有前后快照的一次实得；`src/engine/itemAvailability.ts:190` 的可用度与实际动作再次校验。余额不等于到账记录；预览、查明细、取消、Esc、切域全部零支付。保留原动作的真实确认，不往钱包添加兑换捷径。

**返回**：展开用当前通用纸面 `src/components/modals/InkSheet.tsx:18`；`src/components/modals/InkDialog.tsx:33` 已有归还焦点，`src/components/modals/InkDialog.tsx:45`、`src/components/modals/InkDialog.tsx:55` 已有取消/遮罩处理。返回清楚的上层与原选中对象，不打开杂物总表；原对象消失则回标题/域入口并说明“这件已不在手中”。读屏一次宣布用户选中的改变，不让每秒数字循环播报。

## 三、读数契约：为什么显示，为什么不显示

1. **破境留款是用途，不是二次余额。** 600 关模式取当前精确大境石价，见 `src/data/realms.ts:90`、`src/engine/tribulationEngine.ts:222`；不要从历史通用境界表抄数。若下一步是小境，`src/engine/tribulationEngine.ts:217` 只耗灵气：详情要写“此小境不耗石；下次大境需 …”，不可写“本次扣石 …”。设实持 B、下次可证实之大境价 P，则本袋已留 min(B,P)，留足后余 max(0,B−P)，尚差 max(0,P−B)。真零划零；无下一道大境或目标未知分开显示“此后无大境石款”/“尚不能估算”，不假装已留足。石不足也可查。**普通消费**不替用户冻结；若引擎本来硬保留（蓄势，`src/engine/frontierRushEngine.ts:17`、`src/engine/frontierRushEngine.ts:32`），保留其真实拒绝。若有破境等待报价，采用 `src/engine/progressionEconomy/investment.ts:58`、`src/engine/progressionEconomy/investment.ts:69` 的真实差；无报价不说“不会耽误”。
2. **灵气不是第二份钱。** 600 关的修行条直接取 `src/data/grandTower.ts:343`–`src/data/grandTower.ts:353` 的 current/target/progress，而非拿存储上限当下一小境；`src/components/panels/CultivationHub.tsx:188` 已用这条刻度。例：目标 360、实有 400 时条满，明细“400 / 360”，不抹去 40；也不能断言已打通。资格看真实关口 `src/engine/tribulationEngine.ts:171`，不把“气足”写成“定能突破”；其他门槛仍缺时明确是哪一条。
3. **器魄不是“见过就挂”。** 不用 `src/engine/equipmentDisclosure.ts:155` 的宽条件。核实体：`src/components/relic/Stage.tsx:144`–`src/components/relic/Stage.tsx:157` 区分装备/真品；`src/components/relic/Stage.tsx:170`–`src/components/relic/Stage.tsx:179` 区分强化与升星门槛。只在可合法成长的自有真兵（非图鉴影身、封印或当世已封顶）时显示：先取玩家仍有效的明确选择，其次当前佩带真兵，再选库内有同样可养证明的真兵（可用来源里的稳定实物 ID 打破平手）。缺石/缺魄本身不是把真器藏掉的理由；若仍需先淬锋，写“先淬锋至 …”，不冒充“现在可升星”。若升星资格满足而魄少，写“〈兵名〉升星还差 … 魄”；若只知器名、不知其归属/上限，空位撤下，不拿器种默认值填充。详情与确认只指这件实物；物权/版本变更需重读。现有升星流程先验后提交的位置 `src/components/relic/Stage.tsx:367`–`src/components/relic/Stage.tsx:373`，首页不调用它来“试算”。
4. **一个缺口，而非四个自动推荐。** 只收当前 epoch、已开放、真实目标与确定同量纲成本，余额也已就绪的候选；先排**玩家本次亲选**的阻塞（按选择序），再是玩家已追踪的实目标，再是当前主线关槛。没有这三种的正缺口就不渲染，跨世清空原目标。一个目标多个缺口，先取阻止当前动作的硬前置；若均为资源，按原动作明列成本顺序，仍平手用该表的稳定 ID。不按金额大小跨币排行，不看红点/抽卡接近保底、不按稀有度造焦虑；按需类且非当前目标绝不浮出。文案“炉中缺 2 株赤血参”，点击先给“需 5，仓中 3”，再给一个真实可达的去处；**不是消费按钮**。当前样本不可用/有非资源堵点（境界未到、尚无实物）时在所选目标内部说明，不把另一个外快塞到顶栏。手动“暂不看”只收起此目标至下一次主动选择；不回锁本来已开的入口。
5. **读前、写后、跨世。** 初次未就绪显示“在读行囊”，不出现零、红点或假进度；恢复/读取失败写“行囊尚未读出”，不得用缓存做扣款准入。只有正式语义明确的“已初始化为空”才能解释为 0；含可选容器者先走正式读层（世界首领 `src/engine/worldBossMetaEngine.ts:41`；护道人 `src/engine/starGuardians/engine.ts:100`）。同一快照整组替换，不把旧石款与新兵形混排。确认前复核版本、对象、准入、数量、上限，连点只付一次；提交失败保留原状态。归来/轮回后的可见性按新快照重算；不得写余额复原上轮的 HUD。

## 四、唯一落点与实查出的例外

每个 ID 只有 JSON 的一个主场景；配方、货架、战斗结果可以引用**同一份**数量，不设第二余额。场景未开放但合法 V22 已有物，可由“道体与行囊 → 查全部 → 搜原名/别名”查看原数与未开条件；不因此开放玩法。在不想练/玩的情况下保留已持数，不因隐藏清仓。JSON 中的 `sourceEvidence` 是物权/读取证据，`surfaceEvidence` 是当前宿主或对照物，`placementStatus` 明示尚待接线；引用的都是本分支现场，不拿研究稿的路径冒充现状。

- **三类“碎”不可互兑。** 旧宝池天机碎片：`src/types/market.ts:77`；护道人天机碎玉：`src/engine/starGuardians/types.ts:53`；星核碎片：`src/types/game.ts:643`。前者的旧兑换组件 `src/components/panels/market/ShardExchange.tsx:12` 只查到定义、无 JSX 挂载；当前实挂 `src/components/panels/MarketPanel.tsx:141` → `src/components/panels/market/SeekingMarket.tsx:11`–`src/components/panels/market/SeekingMarket.tsx:25` 是去请星台的路牌。**去掉已失效的“可兑”催促，不另开旧抽池。** V22 内合法持有碎片，明确在这里给只读原物详情；能否开放原币原价的既有兑换须经济验收真配方与拦截后再决定（基线可见调用 `src/store/worldStore.ts:1485` 不等于界面已可用）。星核碎片的真实合炼配方 `src/data/curios.ts:70`，不要只指到“安放已有星核”的页签。新手请星仅按已批准双人初缘，不加额外出货/定轨逻辑。
- **四派、三档、两色分开。** `src/engine/starGuardians/types.ts:40`–`src/engine/starGuardians/types.ts:53`；升转看该人的派 `src/components/panels/star/StarGuardianRoster.tsx:375`、精粹分档 `src/components/panels/star/StarGuardianRoster.tsx:413`、铭砂分色 `src/components/panels/star/StarGuardianRoster.tsx:484`。阵营痕虽在研究原名标“合计展示”，**四派不是通用余额**。三阶精粹本来就是 3 个 ID，不能合成一行“精华 ×N”去消费。长生匣同理按境界桶，不以总数虚开指定桶。天赋点/悟道点、星尘/星辉、古宝碎片/器胚残片是同字段不同文案，搜索允许别名，不做双记。
- **局内不总是“什么都不落账”。** 夜渡/雅集这一统计行没有独立余额；用夜渡实际石价（`src/components/panels/market/NightMarket.tsx:270`），雅集用本单原物与青眼分别列（`src/components/panels/market/Gathering.tsx:72`、`src/components/panels/market/Gathering.tsx:104`）。牌局的两则确是本局钱（`src/engine/marketDao/pokerV3Types.ts:17` 继承 `src/engine/marketDao/pokerTypes.ts:67`，显示 `src/components/panels/market/AppraisalTable.tsx:156`）。不造市坊统一币，更不在回首页时清掉合法交易、筹码或关系。
- **熟务四项不是四种每日领奖。** 讨伐令只为已胜旧敌的原价、显式本次授权批扫；青灵草只托已证熟方，留养株始终保护；宗门香火是现有收支而非定时清袋；炼体经验只看真实累计，无待领按钮。不得给无镜者代越旧关或改扫荡产率。市坊原本手选单笔/原生掉落定价属于原规则，**绝不因 UI 收纳批量调用任何兑换**：行囊现有单次动作见 `src/components/modals/DaoBodySheet.tsx:228`–`src/components/modals/DaoBodySheet.tsx:235`；未解素材掉落的处理见 `src/engine/resourceDisclosure.ts:91`、`src/engine/resourceDisclosure.ts:96`，不能拿来转持有物。

## 五、Wave 3 交付验收（拟跑；失败则不签收）

| 合成 V22 前置 → 操作 | 必须可反证的结果 |
|---|---|
| 新档已读，灵石 0、无真兵、无追踪 → 两端进五域；再制造读取失败 | 首次 2 核心项、无空魄槽、无缺口；故障是未知而非清零。查图鉴/玩法不引起付款。 |
| B=1000、P=800，预览一次费 300；再造 B=540、P=800 | 前者总 1000/已留 800/余 200，若付后差 100；后者实留 540、尚差 260、余 0。关闭、连开 10 次再刷新，前后每项逐字段相等；原本硬保留的蓄势不因 UI 绕过。 |
| 实有气 400、目标 360；另造进度 <1 及仅缺非气门槛 | 条可满但不代扣、不言“已破”；详情显示原 400；实时门槛与丹田一致。 |
| 图鉴一把/已赠一把/满阶一把/现世可升真兵一把轮流作为选中，真兵的器魄置 0 | 前三者不凭图鉴、赠物或封顶身份占槽；只有实持可养者出现。若另有合法备选则标明备选真名，不把原选中物偷偷换名。缺一魄不是不能看，实无资格才隐藏。 |
| 单一目标要 5 参，仓中 3；两笔分别缺石与草；取消追踪；在详情中换世 | 只见一个钉，文案为正差 2；平手顺序可复现，取消后不强推别项，换世不订正旧目标。未知报价不出“0%”。 |
| 四派痕 2/0/9/1，目标需第二派 1；两种天机各 7/13；匣桶 A=2、B=0；分别查看夜渡/雅集与牌局 | 总痕 12 仍不可付，碎片与碎玉不合 20，不开 B 桶；局内两数不会进入灵石。造所有 40 ID 的不同数，逐个可按需追原档，关详情后全量数与部属原样。 |
| 任一资源详情展开、返回/遮罩/Esc，操键盘、触屏、减动，移动字体放大 | 两端每个可见主控件中心可命中、焦点回原项、无横向溢出、0 非预期结算；后台切回只重读，不“补扣”。脱离真实用户存档。 |

交给集成方的最小截图：两端各一张早期“无器无钉”、中期“真器+明确缺口”、石款详情；另保留一张四派不可混付及一张跨世目标失效。截图必须和序列化前后原值成对，不能把规格算例当成实测。
