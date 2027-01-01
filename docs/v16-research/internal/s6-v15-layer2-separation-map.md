# S6 ｜八条动作链、L1 占位与 V15 接口保真表

**基线** `93710ee938cedc473f05170d2dc3ae14164d4200`；`src` 树 `4c4daa85b1e73aa6f209ae2dad642b2f4d25975f`。八条“高频”是任务书指定范围，不是用户频率埋点。本文不重绘界面或重写文案。

**如何读数。** 一次 tap/等价键盘激活算 1 输入；等待、自动入账、默认选择、自动切换不算玩家点击。跳转数是外显新表面（域、子页、弹层、战斗、战报），不数同页按钮状态；一击关旧弹层又定位新场景，只算一个外显终点。长按、拖动和数字编辑不拆算成文字长度。以下为指定前提下的**代码条件路径**，不是实测人均、不是“从零材料最少几步”。同一操作在另一存档可能需要先解锁/等材料，也可能完全不可行。L1=已到相应场景后不另展开就显示；L2=用户明确打开的账本、预览、确认或复盘；必须留存的数据不代表必须全部常显。具体争议交给设计师裁决。

## 一、八条路径和阅读负担

|链|指定起点 → 操作序列|输入 / 跳转；分支和停止点|此时需要区分的信息、阻断条件|基线证据|
|---|---|---|---|---|
|① 归山→决策|本次归山卡已挂、非历史回看，有一项可兑（例：有穴可开）。**去看看**→定位目标。欲真的冲穴再按一次。先核账则 **翻看这次所得→返回归山记录→去看看**。|收益**0**输入，去目标**1 / 1**；先看账**3 / 3**。等待型无 go，关闭**1**。|时长、最多2种净得、一项动作/理由；另有未领开炉备料。账本再列来源、异动、田炉、塔；回执/epoch/世次/价格变化只重验不跳。关闭不发第二笔奖励。|`src/store/worldStore.ts:2805-2830`；`src/engine/progressionEconomy/homecoming.ts:14-38`；`src/components/modals/OfflineBriefingModal.tsx:46-88,119-155`；`src/App.tsx:989-990`。|
|② 打坐→冲穴→破境|已在修行的坐禅页；普通非另择道路/镜考，当前层默认焦点是可冲穴，扣穴费后仍满足破境。**吐纳→经脉脉道→冲开当前穴→立即突破**。|**4 / 1**，止于发起破境，未把后续挑战计为已赢。指定另一未选穴再选**+1**；坚持返回坐禅发起则 **+1 / +1**；从其他有底栏域来先点修行亦**+1 / +1**。|当前境、灵气、每次/每秒吐纳、下一境各门槛；前置穴、当前花费、余量；缺灵气时吐纳次数不定。未就绪是查看条件，不是已付钱升境。|`src/components/panels/CultivationHub.tsx:100-108,132-159,178-199,242-271`；`src/components/panels/MeridianPanel.tsx:265-274,492-513,625-646,689-702`；`src/App.tsx:654-667`；`src/store/worldStore.ts:1839-1852,2036-2077`。|
|③ 连闯→败→整备再战|600关塔前、非第一战、无阻塞，配置收起。**无缝连闯**，自动过关直到真败；**回塔前整备→配置→切换托管/亲控→无缝连闯**。|**5 / 4**（战斗、自动战报、回塔前、再入战；配置页内展开）。不改方案按“再闯锁妖塔”：全链 **2 / 3**。若建议指向 combat，用“回塔前查看”；指向别殿另算。|起手耗丹、敌境/道压、附身、配置、试演与正式挑战；战报4格（连破/所得/劫池/乱入秘匣）＋条件诊断。选宝和在途教学可打断；里程碑 modal 是缺回调时的支路，此处 App 传 onTutorialReport，不写为常态必弹。|`src/components/panels/tower/TowerThreshold.tsx:201-206,260-306,318-355`；`src/components/panels/CombatPanel.tsx:141-165,179-184,206-217,283-317,319-339,389-412`；`src/components/panels/tower/GrandTowerWidgets.tsx:345-400`；`src/App.tsx:839-846`。|
|④ 新兵→比较→强化/升星|已在器阵强化台，新入袋未穿的本体与旧主兵同槽且在列表；**点新兵→换上此兵→强化+1**（或到星门点升星）。账可写且材料够。|入袋后**3 / 0**，都是同页选物/换装/成长。另起于该台上已开二选一，无后续匣、不立即佩戴：**择定此兵→收鞘继续**，共**5 / 2**（领物回执→原页）。若从塔战来须先退出再进器阵。|两候选品级/兵形、进化、实得；同槽实物与预览差异、移渡等级/溢退、石/魄价。未佩不能直接强化；星限、槽未开、石或魄不足不应算成功。|`src/components/modals/CuratedPickModal.tsx:128-145,189-217,227-254,302-355`；`src/components/relic/Stage.tsx:208-239,256-278,296-318,362-383,419-500,585-594`；`src/components/panels/ArmoryDomainHub.tsx:235-256`。|
|⑤ 请星→布阵|在已开普通请星台、有令、单抽确实出本体、减动直达结果格，原队满而此人未上。**单抽→结果“布阵”→名册“上阵”**。|**3 / 2**（结果、名册）。已有空席而新本体自动补位则实际入阵 **1 / 1**，看名册才另 **+1**。非减动可跳或逐段点新人演出；道痕并无新本体可排。|池、单/十抽成本、实出类别/自动入阵标记、编队席数。手动满席入队会去掉队首，不是另有换位确认。首礼另一次；可选双初缘是两次选人＋确认，不能算作每抽必经。|`src/components/panels/star/StarCallAltar.tsx:91-100,315-325,376-402,528-541`；`src/components/panels/star/StarCallRevealModal.tsx:121-144,168-187,437-461,487-498`；`src/components/panels/TalentsPanel.tsx:388-409`；`src/components/panels/star/StarGuardianRoster.tsx:71-78,241-251`；`src/engine/starGuardians/engine.ts:405-414`。|
|⑥ 种草→炼丹|洞府休憩、已有空药圃与合格默认种，普通轮收关；该茬成熟后可补足丹房已选普通方，神识足、无在制。**点田→播种→等熟后收获→返回仙山→丹房→投药开炉→可压时点炉**。|**7 / 4**（地块明细、洞府、仙山、丹房）。开轮收手点**−1**；自选种的**选草种→种卡→选择种子→点田**代替前两击 **+2**。等草熟/火候不是操作，亦不承诺丹品。|空位和种价、留养地不可采、田龄；材料有/需、缺药、火候和压炉神识。缺药点炉只看详情，有在制时是接火/压炉；新建田、找方、罕见变异均另算。|`src/components/panels/CavePanel.tsx:577-605,606-636,833-848,967,1213,1241,1313-1318`；`src/components/layout/SceneUi.tsx:79-84,123-140`；`src/components/mountain/ImmortalMountainMap.tsx:383-391,476-480`；`src/components/panels/AlchemyPanel.tsx:299-307,330-350,368-386`；`src/store/worldStore.ts:2474-2505,2522-2550`。|
|⑦ 镇世碑讨伐/扫荡|碑厅已选开放王、有令。**讨伐**直入实战；或有历史碎管时**单扫**；批量需**批量扫荡→确认**。|讨伐**1 / 2**至自动结算战报；单扫**1 / 1**；批扫默认1令**2 / 1**至同弹层回执，改次数另一次编辑。换王**+1**；从有“前往镇世碑”的塔页再 **+1 / +1**。|解锁层、令/上限、旧绩、90%碎管和预计晶；日常到时存活≠真杀。批量入口先预览，不代扣；单扫署明一令是直接交易。|`src/components/worldBoss/WorldBossHall.tsx:189-213,297-306,413-463`；`src/components/worldBoss/WorldBossStage.tsx:534-575,600-641`；`src/components/shell/Delegation.tsx:27-40,92-117,142-156,164-187`；`src/components/panels/tower/TowerThreshold.tsx:296-306`；`src/store/worldStore.ts:1667-1684`。|
|⑧ 查看缺口→获取|五域 HUD 有未隐藏/仍匹配的配方缺草钉。**点缺口→到洞府看田**；有成熟、可手收的普通田才可再**收获**。|到来源**2 / 2**（明细→来源）；实际采到**3 / 2**。没有成熟田则等待或走⑥；从灵气明细读一般出处是**灵气→按原名查灵资→展开资源行**，**3 / 2**只查来源/用途，无自动寻路。|需、有、差、目标、途径；武器石/魄去塔前而非到即发货。破境的非基础门槛不一定产生钉；过时只提示变化。|`src/components/shell/wallet.tsx:72-101`；`src/components/shell/DomainTopHud.tsx:59-66,89-97,107-126,138-145`；`src/components/shell/ResourceBook.tsx:99-125`；`src/App.tsx:471-494,767-801`；`src/components/panels/CavePanel.tsx:842-848`。|

## 二、L1 占位、L2 与底账：9 项决策分解为 26 个回归主题

`docs/V15_DECISION_CHARTER.md:12-70`、`docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md:8-88,90-221`。本节记录“当下直接展示什么、哪一数据/动作已经或应能经二线无损访问”。题设“错误地挤在一线”按**未经展开即展示细账/参数/说明**这个可验证特征标注，并非要求把战斗实时反馈、确认或游戏权利一律隐藏。引述的 Vitest 是实际定义及受保护行为，不等于本轮运行了全仓回归。

|编号/铁律|已有表层占位 ⇄ 应保真的二线/底账|不变量（含负例），生产与测试定位|
|---|---|---|
|K01/1 V22与云恢复|L1 设置入口；L2 主键、版本、epoch、替换前副本、恢复日志。|原键 V22 往返，旧版/未来/损坏拒绝；恢复中断按主卷落笔，不侵吞资产。`src/saveKey.ts:2`、`src/engine/saveEngine.ts:48,241-257,368-385`、`src/cloud/recovery.ts:3-30`；`src/engine/saveEngine.test.ts:15-55`、`src/cloud/client.test.ts:186-245`、`src/store/saveSession.test.ts:25-48`。|
|K02/2 方案I|L1 战力读数≠投资回报；L2 H 与 p/w/U/c/e、负 penalty、域限、唯一 eventID。|主修20%、主兵超额32%、常驻48%；条件12%对数上界，生存绝不乘回DPS。实出战原件而非持有数量。`src/components/shell/DomainTopHud.tsx:59-66`、`src/engine/combatBudget/pricing.ts:15-56`、`src/engine/domainBudget.ts:28-46`；`src/engine/combatBudget/pricing.test.ts:45-110`、`src/engine/domainBudget.test.ts:67-98`。|
|K03/2 淬锋试算|L1 神兵成长价/战后试算入口；L2 同物同阵同关、起止级/真实价、破境留款/等待差、DPS/EHP。|报价不花钱、不可估非0；比例只乘100一次；付费按钮重取实物/价/档/关；从败报给 floor 时不出购买。 `src/components/relic/InvestmentReading.tsx:23-52,61-108,126-135`、`src/engine/progressionEconomy/investment.ts:10-36,45-89`、`src/engine/combatBudget/quote.ts:30-59`；`src/engine/combatBudget/quote.test.ts:25-68`、`src/engine/progressionEconomy/integrated.test.ts:33-53`。|
|K04/2 前沿与回追|L1 敌境标签、蓄势余关和破境消压；L2 当前域、最高已通、同行和边际价格。|旧王威压不漏新关、蓄势仅适格新关，不用库存制造第二份输出。`src/components/panels/tower/TowerThreshold.tsx:260-293`、`src/engine/frontierRushEngine.ts:11-65,82-86`、`src/data/grandTower.ts:365-375`；`src/engine/frontierRushEngine.test.ts:36-64`、`src/engine/domainBudget.test.ts:117-155`。|
|K05/3 单根有限票据|非主屏通货；L2 根凭据、实际目标/视线/时相、hard lock、被拒原因。|同根跨族仅一次；原生/活体/未过期/实际命中才核销；换波不退当场根，派生不造根，与投资 eventID 分账。`src/engine/towerInk/ticketLedger.ts:59-92,112-180`、`src/engine/towerInk/combatArbiter.ts:16-35,52-102`；`src/engine/towerInk/ticketLedger.test.ts:20-94,109-135`。|
|K06/3 裸卡与兵形化学|L1 阵容/兵形及战中动作；L2 G0、有效养成/封印、5形×6作业格/反例。|15人裸卡自带核心，105成长非唯一钥匙；30格分配保持份额，不回灌/无永久乘区。`src/data/v15Combat/index.ts:18-43`、`src/engine/towerInk/primitives.ts:44-77,181-223`、`src/engine/towerInk/chemistry.ts:78-130`；`src/data/v15Combat/contracts.test.ts:9-34`、`src/engine/towerInk/primitives.test.ts:10-29,86-94`、`src/engine/towerInk/chemistry.test.ts:37-60`。|
|K07/3 600关与八题|L1 层、敌与前沿；L2 楼层→题→路线/王/首杀身份。|12域四槽=48；每题6次，三客座不加首杀，去掉一人一形仍保多条路线和无指定人的原生解。`src/data/v15Combat/index.ts:18-43`、`src/components/panels/tower/TowerThreshold.tsx:221-237,260-306`；`src/data/v15Combat/contracts.test.ts:35-74`、`src/engine/domainBudget.test.ts:180-196`。|
|K08/3 战斗窗/视听|L1 开场、提示、可按响应、真实后件；L2 完整 clock/phase/cast/root/part，静音与焦点可用。|半开72–144刻；按键≠命中；Q4点名受击身份、Q7关闭≠结算、Q8换核不回填；静音/减动不变判定。`src/engine/towerInk/examDirector.ts:143-165,195-218,410-435`、`src/engine/towerInk/assault.ts:17-37,51-82`、`src/components/towerInk/ExamRail.tsx:13-34`；`src/engine/towerInk/assault.test.ts:46-59,89-99`、`src/engine/towerInk/examDirector.test.ts:95-109,134-143`、`src/components/towerInk/examHands.test.tsx:11-23`、`src/components/towerInk/examScore.test.ts:14-42,52-60`。|
|K09/3 观测与败因|L1 真实败报一句话或有证据的下一步；L2 来源/尝试/输入带/对象/终态、无证回退。|旁路开关不改结果；客户端不能自声明导演能力，不用缺报文猜败因。`src/engine/towerInk/observation.ts:43-65,80-119`、`src/engine/towerInk/diagnoseCombatDefeat.ts:8-21,82-112`、`src/components/panels/tower/GrandTowerWidgets.tsx:350-361,388-400`；`src/engine/towerInk/observationReplay.test.ts:8-38`、`src/engine/towerInk/diagnoseCombatDefeat.test.ts:104-125`。|
|K10/3 同敌试演|L1 塔前或败报的“免费同敌试演”；L2 借用/封印、换一式、时间、记录/原局比对、归焦。|无可结算凭据，无丹耗/掉落/首通/XP/存档；错误覆写/再试不得收费。`src/components/panels/tower/TowerThreshold.tsx:318`、`src/components/panels/tower/PracticeRoom.tsx:18-34,85-139`、`src/store/worldStore.ts:240-245`、`src/engine/towerInk/practiceArena.ts:44-89`；`src/engine/towerInk/practiceDirector.test.ts:19-51`、`src/engine/progressionEconomy/returnPractice.test.ts:27-59`、`src/components/panels/tower/practice.test.tsx:33-44`。|
|K11/4 独立首奖|L1 山河自选游历；L2 独立玩法档与主档的首奖/首练收据。|商册/守阵重载与轮回不可重领，真实新成绩仍可得；同数量不同 boss 以 ID 为准。`src/engine/marketDao/worldRules.ts:142-153`、`src/engine/caveDao/worldBridge.ts:22-41`、`src/components/shell/WorldJourneys.tsx:29-64`；`src/engine/progressionEconomy/settlement.test.ts:90-114`、`src/engine/progressionEconomy/receipts.test.ts:76-99`。|
|K12/4 外门/离线切片|L1 归山摘要；L2 实际时长、岗位/堂、余量、分身与宗门分账。|0.1s/23s/整段与重载同账，换岗不改草或改价。`src/engine/sectEngine.ts:435-462`、`src/engine/offlineEngine.ts:134-153`、`src/components/modals/OfflineBriefingModal.tsx:93-103,152-179`；`src/engine/progressionEconomy/settlement.test.ts:45-61`、`src/engine/progressionEconomy/receipts.test.ts:113-140`。|
|K13/4 掌天瓶/丹|L1 出炉与废丹反馈；L2 成色/炉次/实际投入与库存回单。|五星青瓶的直算、在线及闭关结果口径一致；废丹不升级。`src/engine/alchemyEngine.ts:255-282`、`src/store/worldStore.ts:2522-2550`、`src/components/panels/AlchemyPanel.tsx:299-326`；`src/engine/progressionEconomy/settlement.test.ts:62-82`。|
|K14/4 无产出不误扣|L1 无料/满阶/未得状态；L2 唯一权属、真实可买与差1拒绝。|0收益淬体不扣气不刷学额、满阶本体及全员满级材料不再卖、已从别处取得唯一物不重扣。`src/components/panels/CultivationHub.tsx:200-210`、`src/engine/starGuardians/engine.ts:426-442`、`src/engine/worldBossMetaEngine.ts:189-228`；`src/engine/progressionEconomy/settlement.test.ts:83-89`、`src/engine/progressionEconomy/receipts.test.ts:23-75,100-110`。|
|K15/5 初缘A|L1 星殿池/首礼；L2 两人选择与已兑现席，明确确认。|只替代自然命中普通大能的身份，不多发/升稀有度/改保底；包括其它正规途径，取得一席后锁、双齐回愿单，非长期B。`src/components/panels/star/FirstBond.tsx:16-35`、`src/engine/starGuardians/engine.ts:304,616-638`、`src/store/worldStore.ts:1804-1815`；`src/engine/starGuardians/firstBond.test.ts:9-42`、`src/components/shell/delegation.test.tsx:102-119`。|
|K16/6 七道方案乙|L1 当下道阶/附身；L2 自然阶、共享学额、待分配/已付、被动钟、账号首证。|阈值至40000，主动480/日、3360库容、初始1440；后台首3200后20%；首证不挤学额，不靠空动作/多席刷练习。`src/data/playerLoopContract.ts:76-93`、`src/engine/progressionEconomy/daoStudy.ts:11-53,55-76`、`src/engine/daoMasteryEngine.ts:52-92`；`src/engine/progressionEconomy/daoStudy.test.ts:23-89`。|
|K17/7 钱包/缺口|L1 实装2/3项＋最多1钉，同时显示境界、战力、气量、留款、器魄旁等级。L2原名/原量/留石/星限/来源可查。|40项3/31/4/2各自归属，四派道痕、天机两币、按境匣不混；无真器不挂魄/不强制兑换，明细只读。`src/components/shell/DomainTopHud.tsx:53-97,107-145`、`src/components/shell/wallet.tsx:47-101`、`src/components/shell/ResourceBook.tsx:40-95,99-115`；`src/components/shell/wallet.test.tsx:24-67`。|
|K18/7 归山单项|L1 当前可兑现目标或等待理由、非再领；L2 净得、分类来源、补充备料、旧回看。|只导航不突破/淬锋/自动领礼；旧回执只读，目标变化重验。`src/engine/progressionEconomy/homecoming.ts:14-38`、`src/components/modals/OfflineBriefingModal.tsx:46-88,119-155`；`src/engine/progressionEconomy/returnPractice.test.ts:63-106`、`src/components/onboarding/homecoming.test.tsx:110-137`。|
|K19/7 邀约独立记账|L1 单活模态（去看/略过）；L2 43种原权限、6个主动时刻、真实前置/活跃秒/去重。|15活跃分钟间隔、滚动60分钟≤3、离席不赚时钟，跳过不追，未付课程不自动发材料。`src/data/progressionEconomy/invitations.ts:4-10`、`src/engine/progressionEconomy/invitationClock.ts:30-62`、`src/store/worldStore.ts:939-981`、`src/components/onboarding/ActiveInvitation.tsx:32-52,70-97`；`src/engine/progressionEconomy/invitations.test.ts:28-101,133-140`。|
|K20/7 五游乐两熟务|L1 山河卡/解锁，熟务在各自场景；L2 对应进度、首证、授权，不是七项待领。|非强制每日任务/不玩扣底薪；旧局保留；副活动可做不等于今日必办，复演不重发。`src/components/shell/WorldJourneys.tsx:13-37,43-65`、`src/engine/progressionEconomy/delegation.ts:16-53`；`src/components/shell/delegation.test.tsx:120-129`、`src/engine/progressionEconomy/returnPractice.test.ts:103-112`。|
|K21/7 文火托付|L1 接受/收回、剩炉；L2 手证、炉数、留草数、目标、是否离线、停因。|未授权不投；签约与真投炉不同；每炉重验，换方/火/撤权/失败不续扣，在制保留。`src/components/shell/Delegation.tsx:26-39,120-135,164-192`、`src/engine/progressionEconomy/delegation.ts:22-30,56-72`、`src/engine/alchemyEngine.ts:141-160`；`src/engine/progressionEconomy/delegation.test.ts:30-95,217-224`。|
|K22/7 洞府托付|L1 补建入口≠自动开轮收；L2 已存图、留石/保护田、空位/冲突、可选择的一次凭证。|只付报价内的空位；图变/凭证未点名/余额不足拒绝，不覆盖旧田。`src/engine/progressionEconomy/delegation.ts:31-49`、`src/components/shell/Delegation.tsx:136-155`、`src/components/panels/CavePanel.tsx:1456-1467`；`src/engine/progressionEconomy/delegation.test.ts:120-154,199-216`。|
|K23/7 付款原子守卫|L1 点击明确支付才生效；L2 价、epoch/世次/seed/serial/intent、回执，可取消/重报。|双击/跨页签/晚到不重扣；写盘失败不发布完成。仅指有此守卫的动作，不宣称任一 Store 方法都同一事务。`src/engine/progressionEconomy/delegation.ts:16-21,56-72`、`src/store/worldStore.ts:249-256,822-835,982-997`、`src/components/shell/Delegation.tsx:94-117,149-156`；`src/engine/progressionEconomy/delegation.test.ts:174-198`。|
|K24/8 旧王/扫荡|L1 一令、旧绩90%/晶、真杀与日常两操作；L2 王ID/模式/碎管/历史、次数、专用结算。|75s日常与120s真杀不同；战果非普通塔失败归因，扫荡不抬旧纪录；仅原价批量，D5-B未纳入。`src/data/playerLoopContract.ts:176-183,211-225`、`src/engine/worldBossMetaEngine.ts:35-66,108-175,233-251`、`src/engine/towerInk/worldBossArena.ts:474-479`；`src/engine/progressionEconomy/delegation.test.ts:155-198`、`src/engine/towerInk/worldBossArena.test.ts:27-60`。|
|K25/8 旧关释放|L1 旧关/前沿目标；L2 真实春秋镜/星级/旧域步进。|oldStageStride 无镜1、有镜5、满星10，不普惠跳旧关（D7-B暂缓）；不可越前沿或复制首奖。`src/engine/reincarnationArtifactEngine.ts:88-99`、`src/engine/towerInk/artifactCombat.ts:53-66`；`src/engine/reincarnationArtifactEngine.test.ts:85-110`。|
|K26/9 器魄平滑|L1 真实可养兵/魄；L2 关位产速、8h收入、余量、升星留款/实际取得。|F99到100不再骤降，不把峰值包络送给全后段；切片不足1魄保留。首领首档另计。`src/data/grandTower.ts:264-301`、`src/engine/progressionEconomy/reserve.ts:8-16`、`src/engine/progressionEconomy/raid.ts:6-11`；`docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md:187-188`、`src/engine/progressionEconomy/essence.test.ts:11-36`、`src/engine/progressionEconomy/pricing.test.ts:30-52`。|

**边界说明。** 试演前台 tick/15秒自动存档/隐藏时保存都有 marker 守卫，但 resume 的通路不以 marker 为前置（`src/App.tsx:708-751`、`src/store/worldStore.ts:2805-2827`）；前台出入成功不能单独证明真实页签隐藏后切回也零写，本轮不当作新复现的写盘事故。5/15/45分钟预算是3/4/6入口、10/18/34次输入（`docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md:219-221`，`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:208-247`）；不能把八条源路径之和当成实际时长/理解率。U6 真人方案 `docs/design/v15-ux-arch/U6_AB_REGRESSION_AND_BLIND_TEST.md:51-69` 与本表不同。

## 三、自动化定位锚与副作用验收

全 `src` 生产 TSX **12 文件、52 个显式发射站位**（51 个 JSX 属性＋1 个返回属性对象的 helper）。动态取值、列表复用或条件不渲染均依状态；与“52个静态唯一 ID”不同。这里包括旧剑道训练锚，不能把它算作新增 V15 经济接口。排除测试、CSS和仅消费选择器的语句（例：`src/components/swordDeck/TutorialDraft.tsx:53-58`）。

|发射位置|精确值或源码表达式|关联状态|
|---|---|---|
| `src/App.tsx:780` | `v15-motion-mode` | 五域主表面与动效状态 |
| `src/App.tsx:801` | `showDomainChrome ? 'v15-home' : undefined` | 五域主表面与动效状态 |
| `src/components/modals/OfflineBriefingModal.tsx:110` | `replay ? 'return-replay' : 'return-card'` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:132` | `return-wait-reason` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:135` | `return-go` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:145` | `return-ledger-open` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:147` | `safe-exit` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:149` | `return-ledger` | 当次/回看/等待/翻账与安全离开 |
| `src/components/modals/OfflineBriefingModal.tsx:150` | `return-ledger-close` | 当次/回看/等待/翻账与安全离开 |
| `src/components/onboarding/ActiveInvitation.tsx:92` | `active-invite` | 真实节点、接受/略过 |
| `src/components/onboarding/ActiveInvitation.tsx:96` | `invite-dismiss` | 真实节点、接受/略过 |
| `src/components/onboarding/ActiveInvitation.tsx:97` | `invite-accept` | 真实节点、接受/略过 |
| `src/components/panels/star/FirstBond.tsx:16` | `first-bond` | 两名未持普通本体与确认 |
| `src/components/panels/star/FirstBond.tsx:32` | `first-bond-confirm` | 两名未持普通本体与确认 |
| `src/components/panels/tower/PracticeEntry.tsx:21` | `defeat-diagnosis` | 原局/同敌入口 |
| `src/components/panels/tower/PracticeEntry.tsx:26` | `practice-entry` | 原局/同敌入口 |
| `src/components/panels/tower/PracticeRoom.tsx:90` | `practice-exit` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:92` | `practice-ready` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:118` | `exam-manual` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:119` | `exam-auto` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:120` | `exam-local-mute` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:122` | `practice-change-one` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:124` | `practice-diff` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:126` | `practice-start` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:130` | `exam-trace` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:131` | `practice-result` | 试配/控法/结果/原局复盘 |
| `src/components/panels/tower/PracticeRoom.tsx:136` | `practice-result-review` | 试配/控法/结果/原局复盘 |
| `src/components/relic/InvestmentReading.tsx:75` | `'investment-level-' + q.to` | 真实报价目标而非永远有78 |
| `src/components/relic/InvestmentReading.tsx:130` | `investment-open` | 真实报价目标而非永远有78 |
| `src/components/shell/Delegation.tsx:120` | `prefix + '-preview'` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/Delegation.tsx:122` | `prefix + '-result'` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/Delegation.tsx:149` | `prefix + '-cost'` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/Delegation.tsx:153` | `prefix + '-cancel'` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/Delegation.tsx:155` | `prefix + '-confirm'` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/Delegation.tsx:175` | `secondary ? undefined : 'duty-' + (duty.kind === 'warm' ? 'alchemy' : duty.kind)` | 三种事务的预报、价格、确认、取消、结算 |
| `src/components/shell/DomainTopHud.tsx:26` | `wallet-core-item（同一 helper 展开 qi、spiritStones、条件 relicEssence）` | 实际常驻资源与缺口/明细 |
| `src/components/shell/DomainTopHud.tsx:95` | `wallet-gap` | 实际常驻资源与缺口/明细 |
| `src/components/shell/DomainTopHud.tsx:108` | `wallet-detail` | 实际常驻资源与缺口/明细 |
| `src/components/swordDeck/TutorialDraft.tsx:69` | `sword-tutorial-draft` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:78` | `'draft-card-' + id` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:88` | `draft-skip` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:107` | `draft-map` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:109` | `draft-relic` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:125` | `'draft-route-' + kind` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/swordDeck/TutorialDraft.tsx:137` | `draft-finish` | 剑道支线选牌佩宝选路，非 V15 新增主钱包 |
| `src/components/towerInk/ExamRail.tsx:17` | `opening ? 'exam-opening' : undefined` | 当前题、时窗/响应/真实后件 |
| `src/components/towerInk/ExamRail.tsx:20` | `result && 'exam-result'` | 当前题、时窗/响应/真实后件 |
| `src/components/towerInk/ExamRail.tsx:29` | `exam-response` | 当前题、时窗/响应/真实后件 |
| `src/components/towerInk/InkDuel.tsx:393` | `props.practiceID && 'practice-stage'` | 试演实例、速度、暂停/继续 |
| `src/components/towerInk/InkDuel.tsx:408` | `props.practiceID && 'practice-pause'` | 试演实例、速度、暂停/继续 |
| `src/components/towerInk/InkDuel.tsx:469` | `props.practiceID && 'exam-paused'` | 试演实例、速度、暂停/继续 |
| `src/components/towerInk/InkDuel.tsx:475` | `props.practiceID && 'practice-resume'` | 试演实例、速度、暂停/继续 |

**动态展开。** duty 前缀为 `duty-alchemy/cave/boss` 三种（即 `duty-alchemy`、`duty-cave`、`duty-boss`）；5 个后缀 preview/result/cost/cancel/confirm，加三入口，secondary 可刻意不出同一 ID：`src/components/shell/Delegation.tsx:26-32,95-99,164-184`。`investment-level-<to>` 仅按当期报价目标出；return-card/return-replay 同位二选一。剑筹按实际牌 ID 和 battle/elite/camp 展开（`src/components/swordDeck/TutorialDraft.tsx:75-83,121-126`）。

|验收面|比对什么而非只看 DOM 名字|依据|
|---|---|---|
|钱包|可见钱包 qi/stone/可选 essence 与 data-v15-persistent-resource 完全相符，缺口0/1；打开明细 Esc 归焦。|`src/components/shell/DomainTopHud.tsx:25-38,53-97,107-115`；`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:178-206`。|
|归山/邀约/初缘|去向和等待理由恰一、翻账零写；确认两席/邀请节点检查、略过重载不复现。|`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:354-362,402-420`；`src/components/onboarding/homecoming.test.tsx:93-137`；`src/components/panels/star/FirstBond.tsx:22-35`。|
|熟务|data-eligible/no 时 confirm 禁用；预览取消零写、准确成本/库存；回执前后保存、重载后金额与唯一确认。|`src/components/shell/Delegation.tsx:29-32,104-156`；`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:272-322`。|
|试演/考题|原败局与 ready 同 encounter-id；mode=practice/speed=1；窗口/当前根匹配、受理≠终局；result 的 reward=none、退出归焦；trace 是 JSON 通道非可点按钮。|`src/components/panels/tower/PracticeRoom.tsx:85-139`、`src/components/towerInk/InkDuel.tsx:392-401`、`src/components/towerInk/ExamRail.tsx:13-36`；`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:324-352,650-699`。|
|投资|Lv78 只在真实目标内才出现，点目标只改预览/aria-pressed；真实支出要独立按钮/重新核价，不得吞掉拒因或把未知报0%。|`src/components/relic/InvestmentReading.tsx:23-51,72-107`；`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:364-400`。|
|预算方案和生产选择器的差距|runner 还列出 basis-open/basis-close/today-confirm/tower-link/enemy-detail/enemy-detail-close、first-step{,-detail,-close,-confirm}、ready-{open,enemy,weapon,form,diff,close-detail,confirm}、second-{target,detail,route,start,pause,resume,result-review,basis} 及 today-result/second-result/v15-safe-stop。对照上方52处，不能把该方案字符串当作当前 src 已发射或严格 UI 全矩阵已通过。|`docs/design/v15-ux-arch/wave3-playwright-qa.mjs:208-247`；本节逐文件发射表。|

### 复核与证据边界

- 源码入口：`git grep -n 'data-testid' 93710ee938cedc473f05170d2dc3ae14164d4200 -- src`；生产发射、仅查询用法、CSS 与测试断言分别统计。八链逐一回指“显示条件→处理器→事务”，每行都标明终点与候选未成立时的差异。
- **单项运行记录（不是八链真人测试）**：冻结树独立生产构建、Dot 云 Chromium 158.0.8127.0、390×844、DPR2、reduced-motion，独立空浏览器上下文；以 `scripts/research/v15-economy/generated-v22-fixtures/cases/duty-boss-yes.save.json` 的合成 V22 设当前 lastSavedAt，非个人档，不修改业务源码。在真实 DOM 从塔前 tap 山河→镇世碑→明确选赤炉→批量扫荡→确认，5 次可信按钮点击，后两步是表⑦的 **2** 击；默认 1 令，旧 8 管按 7 管，预告 2 魂晶、3 器魄、6 凡阶仙蛊精粹，出现“已扫荡”回执。此案例没有计费后重载复跑，不代替全存档向量验收。另两条尝试在宿主时间预算内未等到目标就绪/可点，不把它们计为浏览器通过。本表其余的点击数是条件路径推导，并非捏造的手势实录。
- 约束范围：两个测试集若使用了不同保存时间、楼层/境阶、是否出本体/满席、是否已在塔战，不能仅按“同一按钮”对比步数；未观测到的转化率、自由操作耗时、需求频率及风格优劣均不作结论。
