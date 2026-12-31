# U3｜在合适的时候只问一件事

**权限照开，只在有事可做时邀请。** 从离线回来，先看“眼下能做什么”；打输了，先看“刚才哪一招没解开”。开门不是发奖，建议不是付账，试演不是再战。

源码树 `51d7993656ea3dc5174e6cc88e0febb79cbb471f`；14G6 取证树 `04c7a56beb6f0e8cfea7e48aea3068880c47e328`。权威约束：`docs/V15_DECISION_CHARTER.md` 铁律 1/3/5/7，`docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md` §3/5/6。本文面向 Wave 3 施工，不是功能上线报告；标「拟」的结构/锚点均非现存 API。只支持 V22，不从其他版本读取教学史、付费史或权益。

## 1｜开门、邀请、学会，三件不同的事

[43 行分发表](./u3-invitations-43-map.json) 逐项列原关/境运算、实际源行、子页/承载例外、触发、拒绝和节拍；与上述固定 14G6 的 `docs/design/14g6/w2-b/beats.json` 一一对齐。**6 主动、23 门内、10 自选、4 静默。** 登记在 `src/data/fiveDomainsContract.ts:435-1085`，权限求值 `src/engine/disclosureEngine.ts:95-150`；不能拿名义关位代替 OR、AND、纯境界、首世四印、或实名实物操作权限。承载另走 `src/engine/realmCapEngine.ts:20-31`。门内 23 只随当前对象呈现；自选 10 留原入口，不进必做/回归主卡；静默 4 只记真实变动，不催领。某一子功能缺前件不能连坐同页其他功能。

|邀约|放行/拒绝（仅限制主动问，不限制权限）|只带去哪里|
|---|---|---|
|F0 首次演武|实际新首世、能入塔且未亲历。已打过/略过不追。|“去试第一关？”只到塔前，`src/components/panels/tower/TowerThreshold.tsx:342`。|
|F10 请星|**原权限 F10 或 R1**；主动至少 F10、首礼仍可领、在途已付课程已闭环。R1 提前达成仍可手动开台。|“请星台留了十枚请星令，去看看？”实际十令键 `src/components/panels/star/StarCallAltar.tsx:310-325`，不是发角色或自动抽。|
|F15 比兵|**原权限 F13**；到 F15 且有真实未决选兵或两件本世合法不同实物；一件实物的两个投影不算；已亲试不邀。|“两把兵打同一关，哪把顺手？”真择宝见 `src/components/modals/CuratedPickModal.tsx:121-131`、`src/components/modals/CuratedPickModal.tsx:234-242`；已持者去器阵比兵，不另发选择权。|
|F100 镇世碑|第一首领已开公共讨伐且按当前时钟实有令；零令/已亲征不邀。**F100 同时释放第二护道席**，非真杀或点过教学才解。|“镇世碑能讨伐了，要去看一眼吗？”查 `src/engine/worldBossMetaEngine.ts:41-52`、`src/engine/worldBossMetaEngine.ts:62-68`，原跨境例外 `src/data/fiveDomainsContract.ts:647-659`；不让真杀挡在首讨之前。|
|F250 化身|**原权限只看 R5**；主动再验 F250/R5，实有空席、可派差且无实派历史。R5/F249 可自己派。单一旧入口访问不等于已完成一次派遣。|“有一位分身闲着，让他走哪条路？”进具体空席，不硬选第零席。依据 `src/data/fiveDomainsContract.ts:886-899`、`src/engine/cloneEngine.ts:27-33`、`src/engine/cloneEngine.ts:47-54`；派遣实据参照 `src/engine/disclosureEngine.ts:68`。|
|F600 照镜|本世 F600 **且** R10，实际能照镜；待决命格、已过镜/已在劫中或仅满足一关均不邀。|“仙门已开，去照心镜？”不承诺飞升。登记 `src/data/fiveDomainsContract.ts:1053-1066`，镜/劫分判 `src/components/panels/AscensionScene.tsx:33-48`、`src/engine/ascensionEngine.ts:50-56`。|

**拟：展示调度。** 到达边沿只成候选；不因离线一夜把跨过的关列成补课单。手动主线、已付进行中课程、战斗/渡劫、输入和已有模态优先。一次只放一个；展示前重验对象、世次、资格；仅真正可见才记一次。已阅/略过与真实掌握、已付教学礼分别记录；点略过永久退订此项主动弹窗，可手动重看。多候选按上表顺序；不再相关即丢弃。23 项原门内轻提示可复用 `src/components/onboarding/StrongTutorialOverlay.tsx:430-437`，不得回流成公用弹窗。

**为什么单留六次还不够。** 14G6 固定样本（同 SHA 的 `docs/design/14g6/w1-a/README.md`）的休闲/巧搭两线，模拟首小时已开放 **22 / 24** 个节点；开放不等于本人看见弹窗。即使只剩六次，以 0/15/30/45 分为例，光靠间距一小时仍会出现四次，因此必须同时限滚动总量。不是对真人留存或看屏次数的估计。

**时钟及并发（拟）。** 独占同一玩家活动租约，以前台可交互、近期有操作的单调时间差累计活跃分钟，后台、锁屏、离线、纯挂机/放置、失焦不积；恢复/重载丢弃挂起段。相邻主动曝光 ≥900,000 活跃毫秒；最近滚动 60 分钟 ≤3 次（不是整点桶）；限额跨日与刷新保存，防第二页签/第二次唤醒重复展示。在同一主动分钟轴还须满足最近 60 活跃分钟不超过 3，避免睡一觉回来集中弹。已展示集合和唯一当前席一起原子占位；时钟倒拨/读不到账一律不主动弹，不封功能。夹具：活跃 0/15/30 可显示，45、59:59.999 拒，60:00 窗口左端移出后才可；14:59.999 拒、15:00 可；中间后台 8h，前台仅 14min 仍拒；双页签同时命中总计一席；打开前自行领首礼或换世，旧回调不得出屏。

**D1：别把教学补助和独立首礼写成同一笔。** 真实当前课由 `nextTutorial` 决定，已付未结课优先（`src/engine/tutorialDirector.ts:65-81`）。`starterGrant` 拒非当前课/已领/已结；呼吸/淬锋实际发料分别按首级价 **12 石**（`src/engine/tutorialDirector.ts:103-125`；`src/engine/natalCraft/growth/training.ts:93-99`）。现浮层在布局副作用自动领料（`src/components/onboarding/StrongTutorialOverlay.tsx:273-300`）；拟把写操作移到玩家亲自进入该课后，候选/露出/查看/略过不领料。手动 F10 夹具：当前若为藏剑课，提前索求请星**课程**必须为空，亲自开藏剑课可领对应 12 石；玩家也可不等藏剑课，自行去请星台领取独立十令，开预览不发、本人领取 +10、刷新/双点不重发。资格及独立补丁 `src/engine/starGuardians/engine.ts:116-119`、`src/engine/starGuardians/engine.ts:131-139`；令数 `src/data/playerLoopContract.ts:16-19`。六百关真实标记是 `first-ten-gift`，`starter-gift` 属旧百层，两者见 `src/components/panels/star/StarCallAltar.tsx:310-350`，后者不移植。不能伪写“已教会”清队列，不可重复赠令或替人抽；抽卡仅衔接已拍板的双人初缘。越级/重领负例 `src/engine/tutorialDirector.test.ts:187-199`，实际结课判据 `src/engine/tutorialDirector.ts:176-185`。

## 2｜离线归山：只给一个现在能兑现的选择

**首屏线框**：顶行“归山 · 八小时”；次行只给本次已入账的 1–2 个净变化；下面是一张短纸「今日可亲手兑现的一件事」：行动标题 → 一句能改变决定的事实 → 单一主键（去看，不执行）。「翻看这次所得」和「收起」退为文本。桌面单列焦点，390 宽主键整行、文本可换行；先让人 15 秒看懂，不设 3 分钟倒计时。绝不说“漏了 X 件”；已入账不可再叫“收下奖励”。

现归山弹页面在 `src/components/modals/OfflineBriefingModal.tsx:37-55` 识别当次/回看并选建议；`src/components/modals/OfflineBriefingModal.tsx:85-105` 有净得字段，`src/components/modals/OfflineBriefingModal.tsx:134-165` 为换卡位置。先核对同档同世和同一回单；现有 `src/store/firstJourney/returned.ts:5-19` 以档代和回单身份防串档、拒已变记录。若无可靠前态，只标“本次记录”；已结算不二次结算。有可动余额和真实源物才叫能花，封存/预留/随机掉落不算。回看旧纸不把旧状态和当前行动拼成推荐。闭关印匣 `src/components/layout/RetreatActions.tsx:72-83`、`src/components/layout/RetreatActions.tsx:141-164` 是**离开前**显式择意向与条件导航，不能把它的标签复用为**回来后**兑现凭证。

**选择顺序（拟）**：与上次目标相符且真能做的破境/下一穴 → 同关同阵证据支持、不会偷用留款的下一步 → 查看刚结束的战报/安心等待。两个相斥支路各自从同一现态试算；不能把路线 A 的新余额再算给 B。达到条件≠必赢或已获奖。只推一个；不足时显示“还差 {实缺} 灵气，先回山中。”缺证据则“这次所得已入账；眼下还没有能确认可做的一步。”不要猜缺口为零、倒计时、更不要换币凑建议。

|真验/只读数据源|只有这些条件通过才显示|点击后的实际落点及安全焦点|
|---|---|---|
|破境 `src/engine/tribulationEngine.ts:69-74`、`src/engine/tribulationEngine.ts:171-175`；大乘再叠 `src/engine/ascensionEngine.ts:50-56`|报价、前置、待选、仪式冲突逐项验。“可应劫”，不写已过九雷。|经脉的 `data-guide="breakthrough"` 见 `src/components/panels/MeridianPanel.tsx:693`；大乘赴镜的 `ascend-start` 见 `src/components/panels/AscensionScene.tsx:39-48`；焦点只定位，**不发 click**。|
|可开穴 `src/engine/meridianEngine.ts:16-29`|每一穴从新的影子状态检层、境、先修、真实灵气；不能把各自买得起误写为整条路线买得起。|经脉图 `meridian-map` 或 `meridian-{节点ID}`，对应 `src/components/panels/MeridianPanel.tsx:412`、`src/components/panels/MeridianPanel.tsx:499`、`src/components/panels/MeridianPanel.tsx:556`。|
|出阵原物、下一关与真实逐级价 `src/engine/progressionEconomy/investment.ts:31-74`；战斗报价 `src/engine/combatBudget/quote.ts:22-39`|同关、同阵和实物，找不到报价报“暂不能估”；负收益保留负号。预算不是胜率，原始相对变化只在显示时乘 100 一次。|只开原物比较/淬锋报价。现 `gear-enhance` 是实际操作控件，`src/components/relic/Stage.tsx:482`；另有报价触发 `src/components/relic/InvestmentReading.tsx:120-124`，拟给**报价**触发加 `data-guide="read-weapon-quote"`，不能把焦点当付款。|
|越境借势 `src/engine/frontierRushEngine.ts:11-51`|已出战、确需越境、时段齐、未已有同段效果、无冲突、留款之后的钱气都够；买得起但无胜果依据不优先。|塔前现 `src/components/panels/tower/TowerThreshold.tsx:271-280`；拟将只读说明设 `data-guide="read-frontier-rush"`，拒绝直接起战/购买；无确定收益只看实价。|
|独立首礼 / 首讨 / 分身|见第一节各自引擎门槛；日/时段刷新或队伍变动后重新验。|请星：星页签 `src/components/panels/ArmoryDomainHub.tsx:111-118`，拟将 `data-guide="read-first-ten"` 加到首礼说明，非错误的旧键。首讨：`shell:world-boss` 在 `src/App.tsx:236`，选已开首领页签 `src/components/worldBoss/WorldBossHall.tsx:288`，拟 `data-guide="read-first-raid"` 放票价而非开战按钮。分身：选择真实空席 `clones:job:{i}`，现有 `clone-job-{i}` 见 `src/components/panels/ClonePanel.tsx:64-65`、`src/components/panels/ClonePanel.tsx:137-146`。|
|只准备试一关，不许诺战果|有对应敌人与可进塔权限；没有对照仅能建议**尝试**。|只去塔前 `tower-enter`（`src/components/panels/tower/TowerThreshold.tsx:342`），不要传裸关号；`src/App.tsx:996-1001` 与 `src/components/panels/CombatPanel.tsx:218-232` 有直接转挑战路径。|

现有跨页导航 `src/App.tsx:564-589`；定位器只在对应打开纸/场景内找可见非禁用元素并聚焦，`src/components/layout/useSpotlight.ts:43-60`。拟给缺锚情形加“没找到刚才那处，先看当前条件”；停在可返还的标题、让用户返回原卡，不给第一颗危险按钮自动抢焦点，防按下开卡的 Enter/Space 抬起误触。导航后/提交前二次核档、世、物、价、资格，变则仅更新提示。只在目的页本人另按确认才走扣款 `src/engine/tribulationEngine.ts:213-233`、`src/components/relic/InvestmentReading.tsx:17-44`。检查所有引导生命周期：开、hover、路由、Esc、回看、重载均无发奖、入劫、开战或扣款；若用户明确合上当次归山单，最多消去该张待阅回单，不可声称“整个状态字节不变”。

**可复算夹具，不是全体预测。** 14G6 `docs/design/14g6/w2-e/feedback.json`（锁定 SHA 见页首）里的 64 关/R1/有护道人/8h：实收 128,575 石、53,643 气；借势花 47,991 石、4,293 气，同敌同种子仍败，16.05 → 19.15 秒。另一条从**原档**起：七穴 2,730 气、入劫另 961 石、九次护身共 90 神识。首卡只说“这口气够走通小周天”，不是“再买一次一定赢”，亦不说筑基后必过 65。2h/9关未有旧绩，只能“去看眼前这关”；24h/150关积累齐只说“可以试破境”；无可核后态只读原单。V15 合拢后重跑，同数字不保证继续成立。

## 3｜败后：一句原因、一件可试的事

**两个宿主都要改。** 六百关连战在 `src/components/panels/CombatPanel.tsx:271-286`、`src/components/panels/CombatPanel.tsx:319-329` 生成败局；**实际这一支**在 `src/components/panels/tower/GrandTowerWidgets.tsx:322-349`、`src/components/panels/tower/GrandTowerWidgets.tsx:385-397` 出总战报。另一处结算盘 `src/components/panels/tower/TowerOverlay.tsx:198-213`、`src/components/panels/tower/TowerOverlay.tsx:268-304` 用剩余敌血作粗比率；那不是敌人忽然回血、闪避失败或输出不足的实证。不能只改后一处。现 `diagnosePrimaryBottleneck` 检冲突与资源，`src/engine/bottleneckDiagnosis.ts:62-76`、`src/engine/bottleneckDiagnosis.ts:125-149`、`src/engine/bottleneckDiagnosis.ts:160-169`；近付得起也会出建议，**它不是动作因果判据**。

拟读 Codex 2 同次只读观测（合同 `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md:99-131`），先验参战身份、游戏世、同关同敌、败/超时实终局及目标/部位有效。以已接受且血/盾/部位状态有变化的根事件排序：与致命击/超时直接相连 > 已实测改变结果 > 只解释资源缺口。派生连锁不能把同一根命中算多次。开场关题只给候选，**不是事实**；没确认扣血不能讲“被刺死”，没变化不能说已截断。候选不够格时写：“这场只记下了结局。先看最后一击。”有实证才显示下表一句；展开再给时刻与前后值。花括号全部现场插值，绝不是示例常数或凭空捏造的字段。

|编号／命中的关键证据|玩家实际读到的一句话|可实施的免费尝试（不要求指定护道人）|
|---|---|---|
|01 Q1 密群：大量不同近敌存活、近距同时封住退路，最后受创来自该团|“这波有 {n} 只近妖贴身，先绕到同一侧，再一剑穿过去。”|原生聚线、横斩/穿透；可试先聚后清，不要求凑双核。|
|02 Q2 远程：两侧来线确曾分别命中，同伴未截尽|“两侧弩线先后打中你，先贴近 {方位} 的弩手，别站在两线之间。”|走位切角/先断一侧；备选拦截来弹。|
|03 Q3 重盾：盾未破且伤害段实际打到盾；破定窗与主攻错开|“主招的 {n} 击都吃在盾上，留到 {盾裂标记} 后再出手。”|原生重击破定或绕盾；可试更换斩岳，但不锁定人选。|
|04 Q4 突袭：同一刺客实际移位、背向命中且血从 A 到 B；只有预警不成立|“影刺在 {t} 秒绕到身后打掉 {h} 血，下次等影落再侧闪。”|原生侧闪/提前转身迎击；零扣血的旧反例不得归类。|
|05 Q5 孤王：同王持续消耗，确有脱离后恢复/补位的机会|“你在 {时段} 连吃 {n} 下长招，把下一次闪避留给尾击。”|错峰留闪/退到安全位续航；不把某角色或某兵形当唯一解。|
|06 Q6 读条：同部位确实读完，打断在窗外或作用错对象|“你停了本体，{部件名} 的读条却走完了；这次对准它再断。”|选中可拆部位/站入原生断法窗；成功与否按真实断条。|
|07 Q7 召回：恢复已实际抬高目标血量或新增存活子体，来源能定位|“{灯/巢名} 刚替首领回了 {h} 血，先拆它，再转回来。”|有回量证据用此句；若仅有召唤改成“{巢名} 又添了 {n} 只小妖，先断巢再回身。”拆源/打断，不能把召唤等同回血。|
|08 Q8 弹幕反射：同一来线由敌发，至少一发实际命中且有可化时窗|“{方向} 的首弹中了你，留化解接白尖，其余横着穿过去。”|可化才说化解，否则只给走位；另一低门槛解为贴侧避线。|
|09 石不足：同一原物下一档真实逐级报价失败，且缺石为实际原因|“下一次淬锋还差 {n} 灵石，先看这关，不动破境留款。”|只开实价；没有可信净流不报“再等 X 分钟”。|
|10 器魄不足：有真正可升星的实物、合法星上限，单缺器魄|“这把兵升星还差 {n} 器魄，先看已通层能产多少。”|查实源而非兑别的币；若实际缺境界/缺石，不显示此句。|
|11 道压不足：本次确有跨域压制且尚不可蓄势，能查清所缺条件|“{关名} 高你一境，眼下还不能借势；先把 {已可开的穴} 走通。”|备选原生同敌试演；无可开穴改“先看本境还缺什么”；不承诺一定能越阶。|
|12 借势无翻盘：同敌同阵同输入的实付影子对照两端均败|“这一身借势后多撑了 {秒} 秒，仍没过关；先别花这笔，换个起手试。”|若实测反而缩短/没有变化，按实改成“仍败且更早/同刻退场”；缺匹配证据不讲因果。|

**试演交易隔离（拟，不是再战按钮改名字）。** 主键「免费试演一场」，空心墨边 + 明文「试演 · 不耗药，不得战利」；实战另列「正式再战」且不默认聚焦。进入冻结敌人/关口/规则/种子/实际阵容和动作带，创建只在内存活着的副本，只换本人明示的一项。原生模拟 `src/engine/towerInk/index.ts:35-40`、`src/engine/towerInk/index.ts:226-238`、`src/engine/towerInk/index.ts:256-263`；无写权限的执行器不得拿生产 store、付款/过关/领奖回调、档引用/自动保存、正式战报监听。不能用正式提交后回滚来假装免费，尤其不能调用连战的开战、逐层推进或终局写口（`src/components/panels/CombatPanel.tsx:140-145`、`src/components/panels/CombatPanel.tsx:283-294`、`src/components/panels/CombatPanel.tsx:319-329`）。实时/快进共享同一逻辑，不把对照接回掉落、首通、学额、经验、成就、图鉴、活动计数、礼物、真实药槽或种子。

退出：“试演结束。{同关结局和前后差}；药和进度未动。”不能确定同条件则只给本次结果，不写“比原局强”。Esc/重开/失败/双击/连试/刷新中断都不得写存档或结算。回同一战报和焦点；若本人按「正式再战」，重新读取当前进入资格和实装/实药，在正式入口另起一局，绝不提交试演副本。证据：冻结测试钟和背景进度，对同一败档做“进试演/不进试演”隔离 A/B，记录写接口调用总数=0、获奖/药耗/首通/经验=0、游戏状态及存储值字节相同；同输入带比较逐击顺序、最终血/盾、输赢/终刻，另测不同输入绝不宣称相同。不限免费复试次数，幸存但没过关要明说。

## 4｜78 级明明选中了，为什么像空白？

**不是正常选中色不够深，而是悬停把纸底露出来。** 投资面板按可达候选选初值、用 `aria-pressed` 表达选中（`src/components/relic/InvestmentReading.tsx:46-71`）；弹页经 portal 挂到 body，真实容器与结构见 `src/components/gameUi/JadePopover.tsx:6-24`、`src/components/modals/InkDialog.tsx:39-45`、`src/components/modals/InkDialog.tsx:64-71`。原文 `src/components/relic/investment.css:9-16`：选中是 `#fff2cf / #155448` **7.877:1**，已达 AA。问题在 `src/components/gameUi/game-ui.css:344-366`：通用玉简键 `.ui-jade button:not(.ui-action):hover`（0,3,1）压过选中规则（0,2,1），令文字变 `#f7e2b3`，背景变 `rgba(229,185,92,.10)`。纸的真实基底是纹理叠 `#fff9eb→#f2e3c3`，`src/styles/afk-storybook.css:3729-3740`，不能算在不透明绿底上。取两端纯纸近似，混色后对比 **1.153:1 / 1.031:1**；真实纹理局部会更差。存证 `docs/design/14g1/EXPERIMENTS.md:168`、[390 宽原截图](../14g1/evidence/deep-390.png)：按原图像素（0,0 左上），文字区域 x300–339、y305–327 内 70 个像素是前景 RGB(247,226,179)；背景常见 RGB(241,226,195) 及 RGB(241,227,196)，对应 **1.0047 / 1.0025:1**。原材料仅为历史操作截图，不是本轮修完的产品截图。

**定点补丁（提案，仅在本文件展示）。** 在 `src/components/relic/investment.css:10-16` 收拢现有真/假两条与焦环，不改全局玉简按钮、不写 78 特例。样式以文义属性 + 当前纸面局部限定，(0,4,2) 高于通用 hover，实底同时指定前景背景。加强两种状态的非色彩区别：选中 2px 实线 + 粗字且读屏宣布按下；未选 1px，框尺寸用 border-box 保持，悬停不反转颜色。首尾候选都保留 44px 命中区，窄屏超出则换行。

```css
dialog.ink-dialog[data-surface="paper"] .growth-choices {
  flex-wrap: wrap;
}
dialog.ink-dialog[data-surface="paper"] .growth-choices button {
  min-inline-size: 44px; min-block-size: 44px; box-sizing: border-box;
}
dialog.ink-dialog[data-surface="paper"] .growth-choices button[aria-pressed="true"] {
  color: #fff4d8; background: #214c40; border: 2px solid #214c40; font-weight: 700;
}
dialog.ink-dialog[data-surface="paper"] .growth-choices button[aria-pressed="false"] {
  color: #4c311b; background: #efdfbf; border: 1px solid #ab926b;
}
dialog.ink-dialog[data-surface="paper"] .growth-choices button:focus-visible {
  outline: 3px solid #613814; outline-offset: 2px;
}
```

实底 WCAG：**选中 8.830:1，未选 9.066:1，焦环对两端纸色 9.598 / 7.942:1**。2026-12-30 本轮采用仓内原 CSS（上列通用、纸面及投资三份）与实际 DOM 层级组成**隔离 Chromium 样式夹具**；1280×800 / 390×844（后者带触屏上下文）中，未修时均实得普通选中 `rgb(255,242,207)/rgb(21,84,72)`，hover 与 focus+hover 实得 `rgb(247,226,179)/rgba(229,185,92,.1)`。仅在夹具内插入上述高优先的实底色，两端三种状态均读回 `rgb(255,244,216)/rgb(33,76,64)`。这**不是**全应用、物理手机或 V15 合拢实测。施工后用真实装备能生成的 78 候选重做双端 hover、鼠标移出、点按（含触屏粘连 hover）、Tab/Space、焦点往返和减动；在实际弹层读取计算样式并对照截图。不能只截未悬停。

复算（Node 无依赖；用前景实心像素，不把抗锯齿边缘误为前景）：

```js
const rgb = h => h.match(/../g).map(v=>parseInt(v,16));
const L = c => c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
                .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const ratio = (a,b) => (Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
const onPaper = b => rgb('e5b95c').map((v,i)=>Math.round(.10*v+.90*rgb(b)[i]));
for (const b of ['fff9eb','f2e3c3']) console.log(ratio(rgb('f7e2b3'),onPaper(b)).toFixed(3));
for (const [f,b] of [['fff2cf','155448'],['f7e2b3','f1e2c3'],['fff4d8','214c40'],
                      ['4c311b','efdfbf'],['613814','fff9eb'],['613814','f2e3c3']])
  console.log(f,b,ratio(rgb(f),rgb(b)).toFixed(4));
```

## 对接和验收次序

1. 先把 43 表中的 ID、权限型与 14G6 逐个交叉，门内/自选/静默均须**全局主动弹窗零次**；按六个主动节点逐项做足门槛/差一线/已见/同帧/刷新/在途付款反例。验 F13 可手动比兵、F100 第二席、R5 未到 F250 可自己派，而非仅数总数。
2. Codex 1 拥有实际资金/资产与 V22 持久事实；Codex 2 给同敌只读战报和试演边界。Wave 3 只消费事实，读不到时降成“查看条件/战报”。固定同一存档派生的独立夹具运行归山四个时段/条件（一件可做、都不可做、缺证据、过时回单）；比较每次开关前后的付款、库存、学习与掉落实账，不把 UI 提示当证据。
3. 两端从真实下一敌人进入 Q1–Q8 各取一正一负、4 类非战诊断各一组；免费试演来回至少两次并中断一次。验屏内只有一句、一个去处，查看等于零交易；正式再战照原价。确认 3/4/6 入口、10/18/34 输入上限分别对 5/15/45 分钟档成立（全链路归 U6），不因加教学或重试增加必做。
4. 此轮实证范围：43 项逐条登记/分类、现存可达锚和副作用源行、14G6 固定离线样本、历史截图像素与本地双尺寸色值夹具。拟议战报、代码修正后同敌重放、真档零写与最终双端全流程都是后续落地门禁，不能提前标已验。
