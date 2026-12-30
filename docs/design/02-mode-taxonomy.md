# 02 · 从塔里带回来什么，又为什么要回去

[宪法](01-core-constitution.md) · [出场顺序](03-disclosure-topology-and-onboarding.md) · [机器图](disclosure-topology.json) · [验收](04-tower-pacing-weapons-and-governance.md) · [反例与决策](05-next-step-optimization-research.md)

基线 `b199ac637d4c5f19385d112fa47acbbd77385e2e`。按玩家一次独立选择、长期消耗或独立结算拆行，同规则下的卡、药、穴、弟子、单层与台词只列一次。跨场景按动作归属，点路径看执行面。**第三栏是静态源码观察**，判定文件表示动作落点，不推断必有独立按钮。裸指父场景可见即给入口，双指重复或跨页同意图，其他行未标裸或双表示在所列分支未发现额外直出或重复，未做全屏实机认证。收益栏从现有能力写到培养方向，后四栏是设计裁决，汇流可经中间站，辅助功能不另发钱。退场写触发条件或默认策略，永不代替不可逆选择。心智低看一个结果，中要比较资源，高涉及局内新规则、跨世或失去原物。

## 先认清五条界线

- [系统注册](../../src/data/realms.ts)按前缀开场景。[修行披露](../../src/engine/cultivationDisclosure.ts)读本世、历世与旧权，[手艺披露](../../src/engine/craftDisclosure.ts)还读引导和抽屉。[操作权限](../../src/engine/progressionUnlocks.ts)另算。下表「阵二」等指对应道阶，仍需境界、库存与当次可操作。初期有经脉和塔，炼气圆满开阁，筑基开府，筑圆开坊与仙录，金丹开炉与擂，元婴开星、门、分身、渡口，化神开宗与雷台，合体开法则。
- [藏剑阁](../../src/components/panels/GearPanel.tsx)有主兵且未开库时经 [WeaponHall](../../src/components/panels/WeaponHall.tsx) 进原物舞台。「换装与功法」回品种库。原物强化、旧道兵祭炼、重复寻宝升星、器灵随身经验、虚影复用各有账。对比不能把同种原件当自动耗材。寻宝还要看[实际入账](../../src/engine/equipmentCollection.ts)与[保管](../../src/engine/natalCraft/vault28.ts)。
- 塔内登塔、镇妖、探幽、幻境见 [CombatPanel](../../src/components/panels/CombatPanel.tsx)。问剑牌局可由[剑艺](../../src/components/panels/SwordArtsSheet.tsx)或[考场](../../src/components/panels/CultivationDuel.tsx)挂载，后者要看试炼种类。不能把牌局当普通层必经。探幽池中可验线索，其他选择留见闻，弱回流只指缺少稳定武器出口。
- [门派数据](../../src/data/schools.ts)与目录列青云剑宗、百草丹谷、玄天阵阁、万宝天机楼、九幽魔殿、不动金刚寺、太虚雷宫、星穹古阁。[旧标签](../../src/data/systems.ts)仍写五大。每世择一，自立宗门另算。因果镜五境为剑冢、万毒渊、五行归墟、雷池、星穹古殿，分别核[入镜条件](../../src/data/karmaRealms.ts)，不与飞升照镜合账。
- [七道阶表](../../src/data/daoLadder.ts)共 34 阶。剑、宗各七，丹、商、阵、脉、星各四。浅尝见表内动作，深耕由[实证](../../src/engine/daoLadderEngine.ts)、[极境](../../src/engine/singularityEngine.ts)和[考验](../../src/engine/daoExamEngine.ts)共同判。阶表描述与执行冲突时以执行为准，例如剑二走主修替代锁魂还要主修实战经验。[凡间三印](../../src/engine/questProgressFacts.ts)允许塔印绕开宗门，九霄仍查洞天与双法。单道独立通关尚是目标。上界按[仙阶序列](../../src/data/heartDemon.ts)与[深渊域宽](../../src/data/abyss.ts)依次看115地仙、130天仙、145金仙、160太乙真仙、175大罗金仙，达层还要胜守关仙尊。

## 修行

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`breath` 吐纳|主养成模式|[src/components/hub/HubMountain.tsx](../../src/components/hub/HubMountain.tsx) · 双·山与经脉|灵气→增产|正式登塔|核心保留 · 首笔可见|首息后交时钟|低 · 灵气|
|`point` 基础冲穴|主养成模式|[src/components/panels/MeridianPanel.tsx](../../src/components/panels/MeridianPanel.tsx) · 初始|三脉分流→百会小周天|境内进阶与破境|核心保留 · 筑基硬证|三脉后只报可冲|低 · 穴位|
|`regular` 十二正经|主养成模式|[src/components/panels/MeridianPanel.tsx](../../src/components/panels/MeridianPanel.tsx) · 脉一|初开正经→三处留纹|奇经行气|延后高阶 · 先懂分流|同路记选|中 · 正经|
|`route` 奇经行气|体验 + 养成混合模式|[src/components/panels/MeridianPanel.tsx](../../src/components/panels/MeridianPanel.tsx) · 脉二|任督换路→实效印证|脉道证道|延后高阶 · 路线多|生效后记路|高 · 奇经、路线|
|`charge` 灵纹注能|主养成模式|[src/components/panels/MeridianPanel.tsx](../../src/components/panels/MeridianPanel.tsx) · 穴位详情|单穴超频→叠纹增益|正式登塔|合并瘦身 · 共用穴图|按预算续|中 · 灵纹|
|`temper` 溢出淬体|主养成模式|[src/components/panels/MeridianPanel.tsx](../../src/components/panels/MeridianPanel.tsx) · 双·山与经脉|余气养身→体魄积累|正式登塔|合并瘦身 · 与破境争气|留足门槛才转|中 · 淬体经验|
|`deduce` 万象推演|主养成模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 消耗动作|换推演点→转星点|问道点星|延后高阶 · 抢主资|留足后批量|中 · 推演点|
|`trialM` 内景六试|主体验模式|[src/components/panels/meridian/MeridianTrial.tsx](../../src/components/panels/meridian/MeridianTrial.tsx) · 独立试境|走一路→比较多路|脉道证道|延后高阶 · 局内规则多|过关收谱|高 · 行气、试境|
|`pass` 境内进阶与破境|主养成模式|[src/store/worldStore.ts](../../src/store/worldStore.ts) · 分大关小阶|提阶→开新境|正式登塔|核心保留 · 贯穿全程|只提醒不代扣|低 · 神识、阶|
|`storm` 渡劫承雷|体验 + 养成混合模式|[src/components/modals/TribulationModal.tsx](../../src/components/modals/TribulationModal.tsx) · 入劫后|护一击→积根基|九霄仙劫|核心保留 · 保命决策|熟练记护法不代选|中 · 雷劫、护法|
|`demon` 守境心魔|主体验模式|[src/components/panels/CultivationDuel.tsx](../../src/components/panels/CultivationDuel.tsx) · 大关校验|识招→斩心魔|境内进阶与破境|核心保留 · 大关凭证|复挑战跳演出|中 · 心魔|
|`daoM` 脉道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 分阶|三脉汇流→先天道体|正式登塔|延后高阶 · 深专非普修|证明后收起|高 · 真纹、道体|
|`clue` 道途线索与印证|元系统 / 辅助面板|[src/components/modals/DaoClueRow.tsx](../../src/components/modals/DaoClueRow.tsx) · 线索出现|按提示实践→换阶证|道体极境装配|合并瘦身 · 七道共用|验后归档|中 · 道签|
|`exam` 闭关问道考验|主体验模式|[src/engine/daoExamEngine.ts](../../src/engine/daoExamEngine.ts) · 资格判断|试道→越境凭据|道体极境装配|延后高阶 · 跨境特例|过后收卷|高 · 道考|
|`core` 金丹关口|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|过关→开丹房|境内进阶与破境|核心保留 · 首次三印|通过收起|中 · 聚灵|
|`nascent` 元婴关口|主养成模式|[src/data/realms.ts](../../src/data/realms.ts) · 资源校验|过关→分身与重修|分身差事|核心保留 · 解锁集中|过关收起|中 · 元婴|
|`deity` 化神关口|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|过关→立宗|立宗|核心保留 · 塔印可免集录|达标收册|中 · 三印|
|`full` 化神圆满关|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|进阶→备炼虚|炼虚关口|核心保留 · 塔印可免夺脉|通过收账|中 · 三印|
|`void` 炼虚关口|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|晋境→封核|掌中封核|核心保留 · 免局主路|达标收证|高 · 三印|
|`union` 合体关口|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|过关→真法|领悟法则|核心保留 · 可先登塔|达标收证|中 · 三印|
|`great` 大乘关口|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 三印或通才|晋境→冲极境|飞升照镜|核心保留 · 与飞升分验|达标收证|高 · 三印|
|`journal` 脉修手记与心法|元系统 / 辅助面板|[src/components/panels/meridian/MeridianJournal.tsx](../../src/components/panels/meridian/MeridianJournal.tsx) · 六试记录|读亲证→选择守神炼体生息|⚠️ 现状脱节 → 内景六试|合并瘦身 · ⚠️ 现状脱节·拟对照塔内生存|自动记证|中 · 脉修手记|
|`swordSeal` 当世塔层剑印|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 当世战绩|塔层满足→免异业门槛|境内进阶与破境|核心保留 · 免局主证|达标自动识别|低 · 剑印|
|`herbSeal` 育药与炉火心得|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 筑圆起|留株120秒→丹印替代|境内进阶与破境|合并瘦身 · 确定性旁路|已证收起|中 · 丹印|
|`arraySeal` 阵宗印|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 逐境门槛|聚灵达标→周天替代|境内进阶与破境|合并瘦身 · 复用营造|满足收起|中 · 阵印|
|`general` 通才兼修|主养成模式|[src/engine/questProgressFacts.ts](../../src/engine/questProgressFacts.ts) · 旧项全满足|补齐缺口→旧路过境|境内进阶与破境|合并瘦身 · 老档保留|已足不催|高 · 通才|
|`foundation` 筑基圆满关|主养成模式|[src/data/realms.ts](../../src/data/realms.ts) · 前三境原门槛|过15层→开启三印|境内进阶与破境|核心保留 · 此前无三印|通过收起|低 · 筑基圆满|

## 锁妖塔

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`tower` 正式登塔|主体验模式|[src/components/panels/CombatPanel.tsx](../../src/components/panels/CombatPanel.tsx) · 初始|首战资源→提高当世层|境内进阶与破境|核心保留 · 唯一主线|已破层交巡守|低 · 塔层|
|`plan` 兵形架势与御剑|体验 + 养成混合模式|[src/components/panels/tower/TowerPreparation.tsx](../../src/components/panels/tower/TowerPreparation.tsx) · 备战|选兵形→匹配战法|正式登塔|核心保留 · 改变战法|胜后记方案|中 · 兵形、架势|
|`resume` 塔图段首续战|元系统 / 辅助面板|[src/components/panels/tower/TowerPreparation.tsx](../../src/components/panels/tower/TowerPreparation.tsx) · 塔图内|选层→缩短回程|正式登塔|合并瘦身 · 与再战同意图|记上次段首|低 · 段首|
|`auto` 后台巡守|主养成模式|[src/engine/towerAutoEngine.ts](../../src/engine/towerAutoEngine.ts) · 分估算实算|普通层推进→关口委托|正式登塔|核心保留 · 挂机主体|首胜后委托|低 · 巡守、受阻|
|`ward` 驻守镇妖|主养成模式|[src/components/panels/tower/TowerJourneys.tsx](../../src/components/panels/tower/TowerJourneys.tsx) · 今生五层|选域采收→定向补草|常规投药炼丹|合并瘦身 · 与巡守易混|指定后续收|中 · 镇妖、草药|
|`stele` 镇妖碑首赏|主养成模式|[src/components/modals/TowerMilestoneSheet.tsx](../../src/components/modals/TowerMilestoneSheet.tsx) · 妖王记录|首赏→累积威压|正式登塔|核心保留 · 一次性凭证|结算并账|低 · 威压、秘宝|
|`imprint` 拓印扫荡|主养成模式|[src/components/panels/tower/TowerThreshold.tsx](../../src/components/panels/tower/TowerThreshold.tsx) · 战绩动作|录层→提高扫荡基准|正式登塔|合并瘦身 · 战绩已有|提高时建议|低 · 拓印|
|`insight` 妖王研习与破势|主养成模式|[src/components/layout/RetreatActions.tsx](../../src/components/layout/RetreatActions.tsx) · 受阻辅助|识破抗性→攻关|正式登塔|合并瘦身 · 只在卡关有用|换敌收起|中 · 破势、洞察|
|`ink` 水墨探幽|主体验模式|[src/components/panels/tower/exploration/InkScrolls.tsx](../../src/components/panels/tower/exploration/InkScrolls.tsx) · 独立卷|探池得线索→留卷中见闻|⚠️ 现状脱节 → 正式登塔|延后高阶 · ⚠️ 现状脱节·拟指向缺件|读过不再催|中 · 画卷、奇遇|
|`dream` 旧幻境肉鸽|主体验模式|[src/components/towerDream/TowerDream.tsx](../../src/components/towerDream/TowerDream.tsx) · 另引擎|选签→局内构筑|⚠️ 现状脱节 → 正式登塔|建议砍掉或封存 · ⚠️ 现状脱节·拟留试招|退出收回旧录|高 · 祝福、签|
|`event` 幻境奇遇与换签|主体验模式|[src/components/towerDream/dreamRun.ts](../../src/components/towerDream/dreamRun.ts) · 旧局内|取舍资源→补构筑|旧幻境肉鸽|合并瘦身 · 只属旧局|结局收起|中 · 奇遇、签|
|`arena` 论道台|主体验模式|[src/components/panels/ArenaPanel.tsx](../../src/components/panels/ArenaPanel.tsx) · 金丹|挑榜→宿敌实证|剑道证道|延后高阶 · 与塔争首屏|首胜后记对手|中 · 榜位|
|`gauntlet` 五连与无尽|主体验模式|[src/engine/arenaEngine.ts](../../src/engine/arenaEngine.ts) · 论道分支|连胜→磨招|论道台|合并瘦身 · 同场连战|败后收战报|高 · 连擂|
|`deck` 问剑牌局|主体验模式|[src/components/swordDeck/SwordDeck.tsx](../../src/components/swordDeck/SwordDeck.tsx) · 剑艺与考场分流|出牌破招→剑试凭据|剑道证道|延后高阶 · 另学牌序|通教学记套牌|高 · 剑牌、剑意|
|`draft` 草拟与配牌|体验 + 养成混合模式|[src/components/swordDeck/Loadout.tsx](../../src/components/swordDeck/Loadout.tsx) · 牌局内|配一手→成套路|问剑牌局|合并瘦身 · 局内同目标|复用上局|中 · 牌组|
|`tomb` 剑冢闯关与选赐|体验 + 养成混合模式|[src/engine/swordDeck/tomb.ts](../../src/engine/swordDeck/tomb.ts) · 剑道后段|取赐→浅潭六关|剑格剑灵与剑意卷|延后高阶 · 依赖专修|过关记卷|高 · 剑冢、赐福|
|`scroll` 剑格剑灵与剑意卷|主养成模式|[src/components/panels/SwordArtsSheet.tsx](../../src/components/panels/SwordArtsSheet.tsx) · 历史披露|缚灵→多卷配招|正式登塔|延后高阶 · 组合量高|记装配|高 · 剑格、剑意|
|`boss` 堵关重试与破势|体验 + 养成混合模式|[src/engine/towerAutoEngine.ts](../../src/engine/towerAutoEngine.ts) · 关口失败|积势→再攻|正式登塔|合并瘦身 · 与研习同敌|同意后重试|中 · 破势|
|`swordExam` 剑道雷考与破招|体验 + 养成混合模式|[src/engine/swordDaoEngine.ts](../../src/engine/swordDaoEngine.ts) · 专修资格|试雷→剑道深证|剑道证道|延后高阶 · 仅专精用|达成归谱|高 · 雷考、破招|
|`sealBattle` 六类战印|体验 + 养成混合模式|[src/components/panels/tower/BuildRibbon.tsx](../../src/components/panels/tower/BuildRibbon.tsx) · 摘要|装备得印→套装合击叠印|正式登塔|合并瘦身 · 被动联动|仅报净变|中 · 战印|
|`momentum` 连杀余势与充能|体验 + 养成混合模式|[src/engine/towerFusion.ts](../../src/engine/towerFusion.ts) · 非段首接续|拾取蓄势→带入下层|正式登塔|合并瘦身 · 同战内反馈|段首收回|中 · 余势、充能|
|`deep` 深冢十五关|主体验模式|[src/components/swordDeck/SwordGate.tsx](../../src/components/swordDeck/SwordGate.tsx) · 深冢分支|过关→长线构筑|剑道证道|延后高阶 · 更长局程|记进度|高 · 深冢|
|`cardExam` 寒山试剑台|主体验模式|[src/components/swordDeck/SwordGate.tsx](../../src/components/swordDeck/SwordGate.tsx) · 考官入口|亲自出牌→剑道考证|剑道证道|延后高阶 · 需有效命中|已过收卷|高 · 道证|
|`pact` 论道血契|体验 + 养成混合模式|[src/components/panels/ArenaPanel.tsx](../../src/components/panels/ArenaPanel.tsx) · 重战或问鼎|立约→挑战金印|论道台|延后高阶 · 高难自选|仅记最高|高 · 金印、血契|
|`switch` 牌局换形与器魂|主体验模式|[src/components/swordDeck/disclosure.ts](../../src/components/swordDeck/disclosure.ts) · 随局程披露|换形→借器魂构筑|问剑牌局|延后高阶 · 深层战术|旧局按原进度续|高 · 兵形、器魂|
|`glory` 问剑战记|元系统 / 辅助面板|[src/engine/swordDeck/records.ts](../../src/engine/swordDeck/records.ts) · 本地荣誉|初胜留痕→复盘|问剑牌局|合并瘦身 · 不发重复奖|自动记卷|低 · 战记|
|`skill` 神通瞄准与释放|主体验模式|[src/engine/towerInk/skills.ts](../../src/engine/towerInk/skills.ts) · 战内|瞄准→打断节拍|正式登塔|合并瘦身 · 只需一个快捷动作|熟后沿托管|中 · 神通、充能|

## 藏剑

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`wear` 穿戴对比|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 未佩主键与库分流|试穿→切兵形|正式登塔|核心保留 · 直接改变手感|记上次槽|低 · 原件、槽|
|`up` 原件强化|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 跨页·快捷与温养|加一阶→实战增幅|正式登塔|核心保留 · 首笔回流|批量报价不代扣|低 · 强化、灵石|
|`warm` 温养与熟练|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 佩戴时归鞘已去重|养一物→长期成长|正式登塔|合并瘦身 · 共用强化台|实战积累|中 · 熟练、温养|
|`dupe` 同种升星与精炼|主养成模式|[src/engine/gachaEngine.ts](../../src/engine/gachaEngine.ts) · 寻宝分流|同种进度→星级倍率|正式登塔|合并瘦身 · 防误吞原件|普通重复按池规则入账|中 · 星、精炼|
|`soul` 器灵|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 详情·同名多件洗练暂停|随身得经验→器灵升阶|正式登塔|合并瘦身 · 被动计时|升阶才报|中 · 器灵经验|
|`effect` 机制武器与流派|体验 + 养成混合模式|[src/components/panels/tower/BuildRibbon.tsx](../../src/components/panels/tower/BuildRibbon.tsx) · 装配摘要|观察招式→按敌换器|正式登塔|核心保留 · 战法质变|触发后收注释|中 · 机制、流派|
|`trial` 同敌试战|主体验模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 试穿内|试手→同敌对照|穿戴对比|合并瘦身 · 避免盲换|对照后收笔|中 · 试演|
|`focus` 单兵套装绝学|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 有路径选择|定方向→剑道证据|剑道证道|延后高阶 · 太早会误导|随主修记忆|中 · 专精|
|`set` 套装与四件羁绊|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 履历或追踪|两件联动→四件共鸣|正式登塔|延后高阶 · 缺件期无操作|集齐才报|中 · 套装、共鸣|
|`art` 功法参悟与主修|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 功法页|学诀→主修实战|正式登塔|核心保留 · 影响出招|记运转|中 · 功法、灵石|
|`branch` 秘诀分支与熟练推演|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 主修详情|练重→选秘诀|功法合击|延后高阶 · 需先识招|满重才报|中 · 熟练、秘诀|
|`combo` 功法合击|体验 + 养成混合模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 剑一且看披露|双诀→连招凭据|剑道证道|延后高阶 · 需配对|记有效搭配|高 · 合击|
|`roll` 词条洗练|体验 + 养成混合模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 金丹或本命例外|试洗→保留天品|正式登塔|延后高阶 · 随机花费|只记比较不自动取舍|高 · 词条、洗练石|
|`lock` 锁魂锁条|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 剑一|保护一条→定向洗练|词条洗练|合并瘦身 · 同次决策|保留锁位|中 · 锁魂|
|`natal` 本命道兵进阶|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 旧品种口径|认主→灵宝古宝|剑道证道|延后高阶 · 与原件易混|记目标|中 · 本命、器魄|
|`bond` 原件立契|体验 + 养成混合模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 持有即列|立契→随身留传|穿戴对比|延后高阶 · 有归属代价|只提示一次|高 · 原物、契|
|`forge` 自由炼器塑形|体验 + 养成混合模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 持有且支持即列|试形→落锤改变轨迹|正式登塔|延后高阶 · 需懂承载|记草案不代锻|高 · 承载、青灵草、蚀骨毒藤|
|`vault` 保管保护与放手|元系统 / 辅助面板|[src/components/BridgeView.tsx](../../src/components/BridgeView.tsx) · 通道可用才显|护物→防误弃|穿戴对比|合并瘦身 · 同物多入口|保护常驻不代弃|中 · 保护、放手|
|`salvage` 闲置分解|主养成模式|[src/components/panels/GearPanel.tsx](../../src/components/panels/GearPanel.tsx) · 闲置过滤|小件回收→补器魄|本命道兵进阶|合并瘦身 · 易混原件|仅批选不代拆|中 · 器魄|
|`ledger` 器传与前尘|元系统 / 辅助面板|[src/components/relic/Annals.tsx](../../src/components/relic/Annals.tsx) · 器传页|看来路→辨传承|原件立契|合并瘦身 · 只读归档|变更才报|低 · 器传|
|`phantom` 历史器谱与神器虚影|主养成模式|[src/engine/phantomEngine.ts](../../src/engine/phantomEngine.ts) · 历史资格|留影→阶段复用|正式登塔|延后高阶 · 跨世才有意义|合资格再提示|高 · 虚影|
|`thunder` 引雷淬铭|体验 + 养成混合模式|[src/components/panels/RefiningPanel.tsx](../../src/components/panels/RefiningPanel.tsx) · 化神|亲护雷→有效铭文|境内进阶与破境|核心保留 · 通才路线验铭|记护法不代承|高 · 铭文、雷劫|
|`nine` 本命九雷与雷痕|体验 + 养成混合模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 持有显雷痕|查雷痕→九雷证剑|剑道证道|延后高阶 · 与引雷易混|归并进度|高 · 雷痕、雷证|
|`vaultLv` 剑匣投入|主养成模式|[src/engine/sinkEngine.ts](../../src/engine/sinkEngine.ts) · 等级消耗|小额投入→剑库增益|正式登塔|合并瘦身 · 重复加点|里程批买|中 · 剑匣、器魄|
|`daoG` 剑道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 七阶|择兵→万兵归宗|正式登塔|延后高阶 · 专修才需全谱|达阶归档|高 · 剑魂印、剑尊|
|`relay` 原物转交与代持|体验 + 养成混合模式|[src/engine/natalCraft/lifetime/transfer28.ts](../../src/engine/natalCraft/lifetime/transfer28.ts) · 权属规则|交付→保留来历|原件立契|延后高阶 · 牵涉所有权|永不代转|高 · 持有人|
|`treasure` 机制宝物取舍|体验 + 养成混合模式|[src/store/natalCraft/treasureChoices27.ts](../../src/store/natalCraft/treasureChoices27.ts) · 待选物件|预览→实物去向|穿戴对比|合并瘦身 · 与战利同源|确认后撤|中 · 战利原物|
|`trialGear` 备战试穿与还原|元系统 / 辅助面板|[src/components/panels/tower/Trial.tsx](../../src/components/panels/tower/Trial.tsx) · 临时装配|看差值→选方案|穿戴对比|合并瘦身 · 与阁内重合|离开还原|中 · 试穿|
|`itemStar` 原件升星|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 未满五星|付料升星→可精炼|正式登塔|合并瘦身 · 同名抵扣有风险|仅预览|中 · 星、器魄|
|`itemRefine` 原件精炼|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 五星后|首炼→叠炼度|正式登塔|延后高阶 · 低星无用|记报价|中 · 炼度、器魄|
|`consume` 化去同名器|体验 + 养成混合模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 多件详情|抵器魄→加速星炼|原件升星|延后高阶 · 永久失物|禁自动|高 · 同名原件|
|`grade` 升品|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 有升品路线|提品→扩成长|正式登塔|延后高阶 · 有多种达标法|仅报最近一条|中 · 品阶、器魄|
|`consecrate` 契兵祭炼|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 立契后|祭炼→养本命|原件立契|合并瘦身 · 只对契兵|记上次报价|中 · 祭炼|
|`allocate` 旧星与旧炼度分配|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 旧账有余|指定原物→承接旧练度|正式登塔|合并瘦身 · 防重复兑|用尽撤键|高 · 旧星、旧炼度|
|`smith` 另铸与定向打造|主养成模式|[src/components/relic/Smith.tsx](../../src/components/relic/Smith.tsx) · 锻造分支|铸一件→定向补件|穿戴对比|延后高阶 · 缺件才用|保留方案不代铸|中 · 灵石、材料|
|`etch` 原件开炉铭刻|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 温养内|刻印→增强原物|正式登塔|延后高阶 · 易混雷铭|只记所选|中 · 铭文|
|`borrow` 旧器借招|体验 + 养成混合模式|[src/components/relic/ThreeWays.tsx](../../src/components/relic/ThreeWays.tsx) · 三案对照|试借→保旧换招|正式登塔|合并瘦身 · 不消耗原件|记招不代付|高 · 招式、器魄|
|`reshape` 改变形体|体验 + 养成混合模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 传承与师徒|卸装清招→另塑|自由炼器塑形|延后高阶 · 有损选择|永不代改|高 · 形体|
|`reclaim` 原件化去|体验 + 养成混合模式|[src/components/relic/Routes.tsx](../../src/components/relic/Routes.tsx) · 余物去向|核价→永久回收|原件强化|延后高阶 · 不可逆|永不代拆|高 · 原物、回收价|
|`name` 题名与锁定|元系统 / 辅助面板|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 器传内|辨物→保护常用兵|保管保护与放手|合并瘦身 · 同物管理|记锁|低 · 题名|
|`pledge` 来世与纪元预留|主养成模式|[src/components/relic/Stage.tsx](../../src/components/relic/Stage.tsx) · 传承与师徒|预留→跨世保器|跨世行囊|合并瘦身 · 与渡口同一承诺|渡前复核|高 · 携带、纪元|
|`aspect` 先天与异相|主养成模式|[src/components/relic/Smith.tsx](../../src/components/relic/Smith.tsx) · 可铸品种|辨体→调整打法|机制武器与流派|合并瘦身 · 同名差异|只报新异相|中 · 先天、异相|
|`filter` 保留新坯策略|体验 + 养成混合模式|[src/components/relic/Smith.tsx](../../src/components/relic/Smith.tsx) · 打造详情|全收→筛坯回器魄|另铸与定向打造|合并瘦身 · 可能失物|不默认化去|高 · 新坯、器魄|
|`dossier` 寻材与短缺报价|元系统 / 辅助面板|[src/engine/firstJourney/materialPursuit.ts](../../src/engine/firstJourney/materialPursuit.ts) · 只读报价|读库存→定位可付方案|原件强化|合并瘦身 · 避免引向空摊|达标撤追踪|中 · 材料缺口|

## 洞府

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`build` 基础营造与升阶|主养成模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 筑基|置田泉→聚灵|境内进阶与破境|核心保留 · 阵印与后期封核|布好自动产|低 · 建筑、灵石|
|`farm` 播种与四态采收|主养成模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 田格|下种→轮收药草|常规投药炼丹|核心保留 · 炉料来源|首收后续种|低 · 灵种、灵草|
|`keep` 单株留养|主养成模式|[src/engine/farmEngine.ts](../../src/engine/farmEngine.ts) · 田内选择|留株→年轮增收|常规投药炼丹|合并瘦身 · 占用轮收位|到龄提醒|中 · 年轮|
|`mutate` 灌灵异变|体验 + 养成混合模式|[src/engine/farmEngine.ts](../../src/engine/farmEngine.ts) · 田格动作|灌气→异生药材|两味试药|合并瘦身 · 占修为|保预算再灌|中 · 异变、灵气|
|`cycle` 五行相生|主养成模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 邻接生效|相生提产→大周天|掌中封核|核心保留 · 封核前置|首成后仅描边|中 · 五行、周天|
|`advisor` 阵谱参谋与模板|元系统 / 辅助面板|[src/engine/caveAdvisor.ts](../../src/engine/caveAdvisor.ts) · 府内建议|预览差值→按阵摆放|五行相生|合并瘦身 · 解释同一棋盘|成阵收提示|中 · 阵谱|
|`wonder` 奇观与多格图纸|主养成模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 阵一|图纸施工→交汇成阵|阵道证道|延后高阶 · 多格约束|落地收图|中 · 图纸、龙脉|
|`blueprint` 阵图铭心与复阵|元系统 / 辅助面板|[src/engine/caveBlueprint.ts](../../src/engine/caveBlueprint.ts) · 阵图页|存布局→按财力复建|五行相生|合并瘦身 · 减少重摆|存后按需复用|中 · 阵图|
|`expand` 6×6扩建|主养成模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 阵二|加格→容纳奇观|五行相生|延后高阶 · 满盘前无益|扩后撤键|中 · 扩建|
|`ley` 地脉温养|主养成模式|[src/components/layout/RetreatActions.tsx](../../src/components/layout/RetreatActions.tsx) · 等级投入|提产→增核收益|掌中封核|合并瘦身 · 同为增产|分段投入|中 · 地脉、灵石|
|`td` 护山大阵|主体验模式|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 裸·府内直达|战役点数→受限灵气|⚠️ 现状脱节 → 境内进阶与破境|延后高阶 · ⚠️ 现状脱节·拟换温养料|复胜只收战报|高 · 脉、战役点|
|`endless` 无尽御潮|主体验模式|[src/components/panels/cave/LivingFormation.tsx](../../src/components/panels/cave/LivingFormation.tsx) · 战役分支|守线→挑战纪录|⚠️ 现状脱节 → 护山大阵|合并瘦身 · ⚠️ 现状脱节·拟共用首胜池|失败存纪录|高 · 无尽|
|`seal` 掌中封核|主养成模式|[src/components/panels/PocketCosmosSheet.tsx](../../src/components/panels/PocketCosmosSheet.tsx) · 炼虚|封一代→存阵产|嵌核与收核|核心保留 · 备飞升核|记阵不代封|高 · 洞天核|
|`inlay` 嵌核与收核|主养成模式|[src/components/panels/PocketCosmosSheet.tsx](../../src/components/panels/PocketCosmosSheet.tsx) · 库存限制|落核→持续供养|洞天升代|核心保留 · 只算在阵核|落地后被动|中 · 核位|
|`second` 洞天升代|主养成模式|[src/components/panels/PocketCosmosSheet.tsx](../../src/components/panels/PocketCosmosSheet.tsx) · 阵三|再封→嵌二代|九霄仙劫|核心保留 · 飞升在阵硬需|记上阵不代吞|高 · 代际|
|`daoC` 阵道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 四阶|明理→洞天化界|掌中封核|延后高阶 · 深专分支|成阵留证|高 · 阵道|
|`sealProof` 阵道升代资格|体验 + 养成混合模式|[src/engine/daoLadderEngine.ts](../../src/engine/daoLadderEngine.ts) · 阵三|一代回嵌成环→再封|洞天升代|核心保留 · 真实前置|登阶归档|高 · 阵三|
|`gentle` 温和升华|主养成模式|[src/engine/pocketCosmosEngine.ts](../../src/engine/pocketCosmosEngine.ts) · 护阵报价|保阵封核→留核证阵|掌中封核|合并瘦身 · 首次护阵免价|记报价不代封|高 · 护阵、灵石|
|`pattern` 交汇奇观图纸|主养成模式|[src/engine/firstJourney/ascensionRecovery.ts](../../src/engine/firstJourney/ascensionRecovery.ts) · 只读指路|墨玄机首胜或购图→成阵证据|奇观与多格图纸|核心保留 · 首胜已耗须替代|有图收推荐|中 · 交汇位、图纸|
|`mountain` 洞府移位拆建|元系统 / 辅助面板|[src/components/panels/CavePanel.tsx](../../src/components/panels/CavePanel.tsx) · 阵面操作|交换→腾出多格|奇观与多格图纸|合并瘦身 · 保护留养与核|仅撤选择|中 · 建筑占地|
|`charms` 阵主法印|主体验模式|[src/components/panels/cave/ValleySeals.tsx](../../src/components/panels/cave/ValleySeals.tsx) · 战役内|召分身→本尊与陨火救线|护山大阵|合并瘦身 · 冷却并读|仅危急提醒|中 · 阵主、陨火|
|`early` 提前召波|主体验模式|[src/components/panels/cave/ValleySeals.tsx](../../src/components/panels/cave/ValleySeals.tsx) · 波间|读来敌→抢局内灵气|护山大阵|合并瘦身 · 风险换时|默认按时来敌|中 · 波次、灵气|
|`starsTD` 五关摘星|体验 + 养成混合模式|[src/engine/caveDao/campaignBook.ts](../../src/engine/caveDao/campaignBook.ts) · 战果|首过→刷新星绩|护山大阵|合并瘦身 · 重复无新点|最佳值归档|中 · 星绩、阵印|
|`caseCore` 温和护阵与常规封装比较|元系统 / 辅助面板|[src/engine/firstJourney/ascensionRecovery.ts](../../src/engine/firstJourney/ascensionRecovery.ts) · 恢复建议|查占格→保留老株|温和升华|合并瘦身 · 避免损失|核验后收起|中 · 护阵费|

## 丹房

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`brew` 常规投药炼丹|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 金丹|成丹→供战备|战备神丹|核心保留 · 稳定消耗|首炉后记方|低 · 炉温、丹方|
|`press` 黄金压炉|体验 + 养成混合模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 炉心|上品→丹道实证|丹道证道|核心保留 · 关键时机|熟后分身接手|中 · 神识、金窗|
|`kiln` 火候托管与留料|主养成模式|[src/engine/alchemyEngine.ts](../../src/engine/alchemyEngine.ts) · 托管设置|留药→按方连炼|常规投药炼丹|合并瘦身 · 免重复|首次成功可委托|中 · 火候、保留量|
|`experiment` 两味试药|体验 + 养成混合模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 丹一|残方→古方|常规投药炼丹|延后高阶 · 避免盲耗|成方归册|中 · 残方|
|`fire` 异火|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 丹二|换火→高品证据|丹道证道|延后高阶 · 需有火|记炉火|中 · 异火|
|`pillTrial` 异变丹劫|体验 + 养成混合模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 丹三|镇焰→证圣|丹道证道|延后高阶 · 需区别常炉|仅异变提醒|高 · 丹劫|
|`med` 战备神丹|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 战备槽|备药→首战增效|正式登塔|合并瘦身 · 防重复扣|首帧核销|中 · 战备丹|
|`toxin` 服丹与丹毒转化|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 药性详情|服丹提速→毒伤流|正式登塔|合并瘦身 · 风险同屏|自动衰减|中 · 丹毒|
|`pillSink` 余丹合炼|主养成模式|[src/engine/sinkEngine.ts](../../src/engine/sinkEngine.ts) · 余量校验|低丹回收→战备供给|战备神丹|合并瘦身 · 减少积压|过余量批办|中 · 余丹|
|`tribute` 丹药供徒|主养成模式|[src/engine/sinkEngine.ts](../../src/engine/sinkEngine.ts) · 弟子消耗|赠丹→弟子成长|招徒与分职|合并瘦身 · 依赖有徒|记受赠人|中 · 供丹|
|`daoA` 丹道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 四阶|上品→万药成圣|正式登塔|延后高阶 · 高阶专精|达阶归档|高 · 丹圣|
|`signature` 丹方留名|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 熟方留笺|记方→增加丹印心得|境内进阶与破境|合并瘦身 · 熟方复用|记方交炉|中 · 丹方簿|
|`batch` 交炉自动炼制|主养成模式|[src/components/panels/AlchemyPanel.tsx](../../src/components/panels/AlchemyPanel.tsx) · 有方才开|自动开炉→按留料停|常规投药炼丹|合并瘦身 · 减少重复|缺料即停|中 · 批次、库存|

## 仙坊

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`shop` 常市|主养成模式|[src/components/panels/market/CommonMarket.tsx](../../src/components/panels/market/CommonMarket.tsx) · 筑圆|按需购买→补装备|穿戴对比|核心保留 · 缺件出口|买后收推荐|低 · 灵石|
|`black` 黑市锁货与刷新|体验 + 养成混合模式|[src/components/panels/market/CommonMarket.tsx](../../src/components/panels/market/CommonMarket.tsx) · 同摊|锁货→购奇货证商|商道证道|合并瘦身 · 同一货架|记锁跨刷新|中 · 锁货|
|`box` 传闻验真|体验 + 养成混合模式|[src/engine/bazaarEngine.ts](../../src/engine/bazaarEngine.ts) · 线索条件|辨匣→半价购藏|奇珍上架与共鸣|延后高阶 · 依赖线索|验后只报一次|中 · 奇匣|
|`night` 夜渡鬼市|体验 + 养成混合模式|[src/components/panels/market/NightMarket.tsx](../../src/components/panels/market/NightMarket.tsx) · 商二或金丹等|灯下鉴物→交易补藏|奇珍上架与共鸣|延后高阶 · 独立规则|离市记进度|高 · 鬼市、鉴宝|
|`poker` 掌眼乘局|主体验模式|[src/components/panels/MarketPanel.tsx](../../src/components/panels/MarketPanel.tsx) · 裸·常市旁直达|计分获石→收珍补录|⚠️ 现状脱节 → 奇珍上架与共鸣|延后高阶 · ⚠️ 现状脱节·拟兑缺件|复局免教|高 · 倍数、宝物|
|`trade` 乘局选宝换术|主体验模式|[src/components/panels/market/AppraisalTrade.tsx](../../src/components/panels/market/AppraisalTrade.tsx) · 局内|取宝→组合放大|掌眼乘局|合并瘦身 · 局内选择|结局清台|中 · 宝物、术|
|`gather` 雅集换宝|体验 + 养成混合模式|[src/components/panels/market/Gathering.tsx](../../src/components/panels/market/Gathering.tsx) · 商三或旧会等|互换→积好感补物|穿戴对比|延后高阶 · 需有余货|有需求才报|中 · 好感|
|`seek` 问剑寻宝|主养成模式|[src/components/panels/market/SeekingMarket.tsx](../../src/components/panels/market/SeekingMarket.tsx) · 令或历史等|抽取→保底补兵|穿戴对比|延后高阶 · 先懂物值|记池不代抽|中 · 寻仙令|
|`wish` 许愿与流派|元系统 / 辅助面板|[src/components/panels/market/WishSeal.tsx](../../src/components/panels/market/WishSeal.tsx) · 多页共享|选偏好→减少错配|问剑寻宝|合并瘦身 · 选择重叠|记愿|低 · 许愿|
|`target` 双向定轨|主养成模式|[src/components/panels/market/TargetPicker.tsx](../../src/components/panels/market/TargetPicker.tsx) · 池内|选目标→定向补缺|穿戴对比|合并瘦身 · 与抽池同屏|目标到手再问|中 · 定轨|
|`shard` 碎片兑换|主养成模式|[src/components/panels/market/ShardExchange.tsx](../../src/components/panels/market/ShardExchange.tsx) · 兑换页|攒碎片→直兑|穿戴对比|合并瘦身 · 是寻宝出口|足额才报|中 · 天机碎片|
|`pick` 自选宝物|主养成模式|[src/components/modals/CuratedPickModal.tsx](../../src/components/modals/CuratedPickModal.tsx) · 待选触发|择一→补构筑|穿戴对比|合并瘦身 · 无需常驻|选毕消失|中 · 自选|
|`curio` 奇珍上架与共鸣|主养成模式|[src/components/panels/CodexPanel.tsx](../../src/components/panels/CodexPanel.tsx) · 商一|陈列→共鸣增益|正式登塔|延后高阶 · 需先有藏品|记架位|中 · 博古架|
|`synth` 奇珍合炼|主养成模式|[src/components/panels/CodexPanel.tsx](../../src/components/panels/CodexPanel.tsx) · 商二|配方→补共鸣|奇珍上架与共鸣|合并瘦身 · 共用藏品|满方再报|中 · 奇珍配方|
|`daoB` 商道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 四阶|识货→万宝化道|正式登塔|延后高阶 · 补藏长线|达阶归档|高 · 商道|
|`bid` 鬼市压价竞价|体验 + 养成混合模式|[src/engine/ghostMarketEngine.ts](../../src/engine/ghostMarketEngine.ts) · 摊位动作|还价→竞得珍货|奇珍上架与共鸣|合并瘦身 · 交易同源|成交收据|中 · 竞价、灵石|
|`magic` 灵牌工艺与涨价签|体验 + 养成混合模式|[src/components/panels/market/AppraisalTrade.tsx](../../src/components/panels/market/AppraisalTrade.tsx) · 局间工坊|改牌→优化倍率|掌眼乘局|合并瘦身 · 牌局内消化|结局收回|高 · 灵牌、涨价签|
|`pokerScore` 牌型与计分|主体验模式|[src/engine/marketDao/pokerRank.ts](../../src/engine/marketDao/pokerRank.ts) · 牌桌内|看对子→组合高分|掌眼乘局|合并瘦身 · 新规则熟悉后收|只提示当前牌型|中 · 点数、花色|
|`pokerRank` 商印与掌眼称号|主养成模式|[src/engine/marketDao/worldRules.ts](../../src/engine/marketDao/worldRules.ts) · 局册七级|获印→解称号|掌眼乘局|合并瘦身 · 与商道阶分账|达级才报|中 · 商印|

## 分身与宗门

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`clone` 分身差事|主养成模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 元婴|派工→自动产出|境内进阶与破境|核心保留 · 释放重复操作|记岗位|低 · 分身|
|`sweep` 扫塔差事|主养成模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 岗位|按拓印得石→古宝碎片|古宝合成|合并瘦身 · 复用战绩|按周期结算|低 · 碎片|
|`guard` 守炉差事|主养成模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 岗位|代压→稳定高品|常规投药炼丹|合并瘦身 · 省操作|神识足续任|低 · 本体神识|
|`letter` 游历信札|体验 + 养成混合模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 岗位|回一信→积见闻|立宗|合并瘦身 · 立宗证据|普通信合报|中 · 游记、见闻|
|`auction` 拍卖信札|体验 + 养成混合模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 游历事件|竞买→补材料|原件强化|延后高阶 · 非固定商店|无信收起|中 · 拍卖、灵石|
|`memoir` 见闻兑换|主养成模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 信札内|兑物→补资|原件强化|合并瘦身 · 随信消耗|足额提示|中 · 见闻|
|`ancient` 古宝合成|主养成模式|[src/components/panels/ClonePanel.tsx](../../src/components/panels/ClonePanel.tsx) · 碎片条件|拼宝→真器|穿戴对比|合并瘦身 · 稀发动作|足量再报|中 · 古宝碎片|
|`sect` 立宗|主养成模式|[src/components/panels/SectPanel.tsx](../../src/components/panels/SectPanel.tsx) · 化神宗一|开山→供香火|九州山河与夺脉|核心保留 · 现版后境依赖|立后撤键|中 · 香火|
|`disc` 招徒与分职|主养成模式|[src/components/panels/SectDiscipleSheets.tsx](../../src/components/panels/SectDiscipleSheets.tsx) · 宗门内|招一徒→三职覆盖|九州山河与夺脉|核心保留 · 供岗生产|外门自动分职|中 · 弟子、岗位|
|`chief` 亲传与词条洗炼|主养成模式|[src/components/panels/SectDiscipleSheets.tsx](../../src/components/panels/SectDiscipleSheets.tsx) · 弟子详情|任亲传→塑专长|九州大比与卫冕|合并瘦身 · 绑定个人|记首席|中 · 亲传、词条|
|`teach` 授业赐宝|主养成模式|[src/engine/sectTeachingEngine.ts](../../src/engine/sectTeachingEngine.ts) · 宗道进程|授一课→战阵成长|守山夺脉RTS|延后高阶 · 高阶调配|记课表|高 · 授业、赐宝|
|`infuse` 灌顶升阶|主养成模式|[src/components/panels/SectDiscipleSheets.tsx](../../src/components/panels/SectDiscipleSheets.tsx) · 宗三或旧权|提阶→强弟子|九州大比与卫冕|延后高阶 · 供深练|达标停|中 · 灌顶|
|`vein` 九州山河与夺脉|体验 + 养成混合模式|[src/components/panels/SectPanel.tsx](../../src/components/panels/SectPanel.tsx) · 首胜校验|首脉香火→双脉助通才|化神圆满关|核心保留 · 宗二认首胜|占后驻守|高 · 灵脉、香火|
|`dispatch` 弟子出征与撤回|主养成模式|[src/engine/sectEngine.ts](../../src/engine/sectEngine.ts) · 自动占领需旧胜|派驻→复占|九州山河与夺脉|合并瘦身 · 不能代首次|复占后收报|中 · 出征|
|`rts` 守山夺脉RTS|主体验模式|[src/components/sect/SectRtsStage.tsx](../../src/components/sect/SectRtsStage.tsx) · 亲临分支|调兵→首胜香火|九州山河与夺脉|延后高阶 · 与免局路须等价|熟后可选委托|高 · 兵力、据点|
|`camp` 营垒改建|体验 + 养成混合模式|[src/components/sect/SectLotus.tsx](../../src/components/sect/SectLotus.tsx) · 战局内|建营→阵地优势|守山夺脉RTS|合并瘦身 · 战内选项|复用偏好|高 · 营垒|
|`defense` 护宗与宿敌|主体验模式|[src/engine/sectRtsBridge.ts](../../src/engine/sectRtsBridge.ts) · 入侵或挑战|守脉→高阶战绩|宗道证道|延后高阶 · 战况触发|平时静默|高 · 入侵、宿敌|
|`rescue` 禁地救援|体验 + 养成混合模式|[src/engine/rescueEngine.ts](../../src/engine/rescueEngine.ts) · 求援触发|解危→授业证据|宗道证道|延后高阶 · 事件限时|过期收信|中 · 求援|
|`parley` 灵脉约战|主体验模式|[src/components/panels/SectPanel.tsx](../../src/components/panels/SectPanel.tsx) · 宗二且指定脉|单挑→收复|九州山河与夺脉|合并瘦身 · 限两处|胜后收键|中 · 约战|
|`meet` 九州大比与卫冕|主体验模式|[src/components/panels/SectTournamentSheet.tsx](../../src/components/panels/SectTournamentSheet.tsx) · 宗三等|选阵→夺冠证宗|宗道证道|延后高阶 · 有押注风险|记阵不代押|高 · 彩头、战术|
|`legacy` 飞升留碑与长老|主养成模式|[src/components/panels/SectLegacySheet.tsx](../../src/components/panels/SectLegacySheet.tsx) · 宗道深处|留碑→祖庭物资|立宗|延后高阶 · 跨世复利|新世汇总|高 · 英灵碑、遗泽|
|`daoS` 宗道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 七阶|分身寻脉→无上仙庭|正式登塔|延后高阶 · 专精长链|达阶归档|高 · 轮回鼎|
|`avatar` 法相降临|体验 + 养成混合模式|[src/components/panels/SectPanel.tsx](../../src/components/panels/SectPanel.tsx) · 出征情境|援战→占地但不记首胜|九州山河与夺脉|合并瘦身 · 战时指令|战毕撤键|中 · 法相|
|`school` 八大名门|体验 + 养成混合模式|[src/components/panels/SchoolPanel.tsx](../../src/components/panels/SchoolPanel.tsx) · 元婴目录|拜一门→流派特长|正式登塔|延后高阶 · 每世限择|认门后收目录|中 · 门派、六维|
|`rankS` 门派六阶考校|体验 + 养成混合模式|[src/components/panels/SchoolPanel.tsx](../../src/components/panels/SchoolPanel.tsx) · 拜门后|完成课业→挑战守关|八大名门|合并瘦身 · 同门成长|仅报下一阶|高 · 门阶、考校|
|`seals` 八印收集|主养成模式|[src/components/panels/SchoolPanel.tsx](../../src/components/panels/SchoolPanel.tsx) · 门印页|得一印→跨世累积|正式登塔|延后高阶 · 多世追求|归档亮印|中 · 门印|
|`drill` 宗门演练|主体验模式|[src/components/sect/SectRtsTutorial.tsx](../../src/components/sect/SectRtsTutorial.tsx) · 教学战|试调兵→理解夺脉|守山夺脉RTS|合并瘦身 · 练习无首胜|完成免教|中 · 演练|
|`supply` 祖庭遗泽与世袭灵脉|主养成模式|[src/engine/sectLegacyEngine.ts](../../src/engine/sectLegacyEngine.ts) · 重入条件|领物资→恢复祖业|立宗|延后高阶 · 受跨世约束|领后归档|高 · 祖脉、遗泽|
|`muster` 主将副帅与军需|体验 + 养成混合模式|[src/components/panels/SectRtsBriefing.tsx](../../src/components/panels/SectRtsBriefing.tsx) · 战前整备|主将定阵→副帅共振|守山夺脉RTS|合并瘦身 · 依赖权柄|复用编队|高 · 军需、副帅|
|`rally` 集结与停援|主体验模式|[src/components/sect/sectLotusOrders.ts](../../src/components/sect/sectLotusOrders.ts) · 多峰后|集结→持续援前线|守山夺脉RTS|合并瘦身 · 同军令|令下持续|中 · 集结令|
|`rival` 叩山讨伐|主体验模式|[src/components/panels/SectRtsBriefing.tsx](../../src/components/panels/SectRtsBriefing.tsx) · 宗阶与前关|外山门→祖师殿|宗道证道|延后高阶 · 连续三关|胜后记次序|高 · 讨伐、宿敌|
|`drills` 演武五试|主体验模式|[src/components/panels/SectRtsBriefing.tsx](../../src/components/panels/SectRtsBriefing.tsx) · 预设残局|学调兵→首通赏|立宗|合并瘦身 · 有奖异于教学|过试记胜|中 · 演武|
|`third` 三方混战|主体验模式|[src/components/panels/SectRtsBriefing.tsx](../../src/components/panels/SectRtsBriefing.tsx) · 地图或防御条件|防夹击→高阶战绩|宗道证道|延后高阶 · 多方负担|记对手|高 · 第三方|

## 星盘法则

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`star` 问道点星|主养成模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 元婴|星印加成→星宫基石|正式登塔|延后高阶 · 首选一宫够用|记宫|中 · 悟道点、星印|
|`socket` 星核镶嵌|主养成模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 星一|嵌核→补构筑|正式登塔|合并瘦身 · 槽位有限|记核|中 · 星核、星孔|
|`constellation` 上古星宿|体验 + 养成混合模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 星一|点宿→实战触发|星道证道|延后高阶 · 需实战验证|触发记证|中 · 星宿|
|`fusion` 跨宫融合星|主养成模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 星二|双宫联动→融合实证|星道证道|延后高阶 · 依赖多宫|达成再报|高 · 融合星|
|`preset` 星图方案与洗点|元系统 / 辅助面板|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 战外|保存→按敌切图|正式登塔|合并瘦身 · 免重配|记三图|中 · 道心、星图|
|`dust` 星微悟|主养成模式|[src/components/layout/RetreatActions.tsx](../../src/components/layout/RetreatActions.tsx) · 分级投入|小增幅→累积星效|问道点星|合并瘦身 · 同类消耗|分段购买|中 · 星微悟、星辉|
|`omen` 观星推演|体验 + 养成混合模式|[src/components/panels/star/StarObservatory.tsx](../../src/components/panels/star/StarObservatory.tsx) · 独立案台|选兆→推断关联|⚠️ 现状脱节 → 领悟法则|延后高阶 · ⚠️ 现状脱节·拟提示适配真法|收录已读|高 · 星兆|
|`daoT` 星道证道|体验 + 养成混合模式|[src/components/layout/DaoLadderSheet.tsx](../../src/components/layout/DaoLadderSheet.tsx) · 四阶|立宫→帝星临世|正式登塔|延后高阶 · 跨宫负担|达阶归档|高 · 帝星|
|`law` 领悟法则|主养成模式|[src/components/panels/LawsPanel.tsx](../../src/components/panels/LawsPanel.tsx) · 合体|道韵习法→塔内改招|真法编织与亲证|核心保留 · 真法前置|够学才报|中 · 道韵、真法|
|`verify` 真法编织与亲证|体验 + 养成混合模式|[src/components/panels/LawsPanel.tsx](../../src/components/panels/LawsPanel.tsx) · 装配校验|换法→两法有效|九霄仙劫|核心保留 · 光学不计|记槽与证据|高 · 法槽、亲证|
|`high` 星宫终极基石|主养成模式|[src/components/panels/TalentsPanel.tsx](../../src/components/panels/TalentsPanel.tsx) · 炼虚星三|本宫极点→证帝星|星道证道|延后高阶 · 专修后段|点亮撤提示|高 · 基石|
|`resonate` 真法共振|主养成模式|[src/engine/lawEngine.ts](../../src/engine/lawEngine.ts) · 星三且亲证|增强一法→特化塔战|正式登塔|合并瘦身 · 自动生效|只报差值|高 · 共振|
|`omenResult` 候星与验断|体验 + 养成混合模式|[src/components/panels/star/StarOmenReading.tsx](../../src/components/panels/star/StarOmenReading.tsx) · 观星后|读应期→验证星断|⚠️ 现状脱节 → 观星推演|合并瘦身 · ⚠️ 现状脱节·拟推荐真法|待应合报|中 · 应期、星断|

## 轮回上界

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`ferry` 兵解与因果镜|体验 + 养成混合模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 元婴|道果估算→重修积累|正式登塔|延后高阶 · 破坏当世|只预览不代行|高 · 道果、灾劫|
|`bag` 跨世行囊|主养成模式|[src/components/panels/prestige/FerryRitualBag.tsx](../../src/components/panels/prestige/FerryRitualBag.tsx) · 渡前|限额传物→保留核心|穿戴对比|合并瘦身 · 与兵解同决策|预填不代确认|高 · 遗物、星核、异火、奇珍|
|`destiny` 命格重推与钦定|体验 + 养成混合模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 待选态|三选一→定向开局|正式登塔|核心保留 · 新世要选|选后收起|中 · 命格、道果|
|`memory` 前世道忆|主养成模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 道果购入|买自动化→缩短重修|基础冲穴|合并瘦身 · 减少重走|自动执行已购项|中 · 道忆、道果|
|`trials` 天道试炼|体验 + 养成混合模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 渡前可选|绝丹等约束→永久奖励|正式登塔|延后高阶 · 改写规则|完成刻碑|高 · 绝丹、逆行、孤剑|
|`proof` 大道凭证|主养成模式|[src/engine/daoInheritanceEngine.ts](../../src/engine/daoInheritanceEngine.ts) · 跨世资格|携证→兑现专属便利|境内进阶与破境|合并瘦身 · 核对一次性|消耗后收起|中 · 道证|
|`doctrine` 当世道途|主养成模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 定命前|择道→同境减负|大道凭证|合并瘦身 · 随命格同选|本世记忆|中 · 道途|
|`karma` 五处因果秘境|主体验模式|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 条件开镜|挑守敌→首破积累|正式登塔|延后高阶 · 特定构筑才开|首通归卷|高 · 因果、秘境|
|`sing` 道体极境装配|主养成模式|[src/components/modals/DaoBodySheet.tsx](../../src/components/modals/DaoBodySheet.tsx) · 席位受限|激活一印→多印共振|正式登塔|延后高阶 · 乘区敏感|记席位|高 · 道印、席位|
|`epoch` 纪元传承|主养成模式|[src/components/panels/AscensionScene.tsx](../../src/components/panels/AscensionScene.tsx) · 飞升前|选遗产→上界保留|无尽混沌深渊|合并瘦身 · 稀有决策|仅预览|高 · 纪元、传承|
|`mirror` 飞升照镜|主体验模式|[src/engine/ascensionEngine.ts](../../src/engine/ascensionEngine.ts) · 镜证前置|破镜→准入九霄|九霄仙劫|核心保留 · 独立胜证|已胜不再教|高 · 镜证|
|`sky` 九霄仙劫|体验 + 养成混合模式|[src/components/modals/AscensionModal.tsx](../../src/components/modals/AscensionModal.tsx) · 照镜后|护法承雷→太初真仙|无尽混沌深渊|核心保留 · 下界终点|保留进度不代承|高 · 仙劫、法则护持|
|`abyss` 无尽混沌深渊|主体验模式|[src/components/panels/CombatPanel.tsx](../../src/components/panels/CombatPanel.tsx) · 飞升后|首闯101→域赏仙源|五仙阶守关|核心保留 · 推塔延续|已过层委托|中 · 深渊、域词缀|
|`immortal` 五仙阶守关|主体验模式|[src/components/panels/AscensionScene.tsx](../../src/components/panels/AscensionScene.tsx) · 115至175每15层|胜仙尊→升阶增益|正式登塔|核心保留 · 上界质变|败后只记目标|高 · 仙尊、仙阶|
|`source` 仙源天赋|主养成模式|[src/components/panels/AscensionScene.tsx](../../src/components/panels/AscensionScene.tsx) · 上界|购一阶→跨纪元增益|无尽混沌深渊|合并瘦身 · 同源消费|足额才报|中 · 仙源|
|`return` 重入凡尘|体验 + 养成混合模式|[src/components/panels/AscensionScene.tsx](../../src/components/panels/AscensionScene.tsx) · 飞升后|新纪元→复用天赋|正式登塔|延后高阶 · 重置代价|仅手动确认|高 · 纪元|

## 仙山与辅助

|nodeId · 模式|本质|现版入口或判定 · 状态|浅尝 → 深耕|汇流目标|处置与理由|退场时机或策略|心智 · 术语与资源|
|---|---|---|---|---|---|---|---|
|`book` 万象仙录|主养成模式|[src/components/panels/CodexPanel.tsx](../../src/components/panels/CodexPanel.tsx) · 筑圆|自动发现→数量破境|境内进阶与破境|核心保留 · 通才查24与32条|自动记入|低 · 仙录|
|`links` 仙录羁绊与里程碑|主养成模式|[src/components/panels/CodexPanel.tsx](../../src/components/panels/CodexPanel.tsx) · 收集页|成组→领赏证商|商道证道|合并瘦身 · 只在补齐有用|达成合报|中 · 羁绊|
|`map` 山河舆图与行旅|元系统 / 辅助面板|[src/components/world/WorldMapStage.tsx](../../src/components/world/WorldMapStage.tsx) · 地图导航|找地点→寻目标|正式登塔|合并瘦身 · 只作路由|记目的地|中 · 地标|
|`quest` 卷章任务与领赏|元系统 / 辅助面板|[src/components/modals/QuestScrollSheet.tsx](../../src/components/modals/QuestScrollSheet.tsx) · 任务卷|领资源→指向下一层|正式登塔|合并瘦身 · 不抢战中|一次合报|低 · 卷章|
|`side` 支线与章节挑战|体验 + 养成混合模式|[src/engine/questEngine.ts](../../src/engine/questEngine.ts) · 分段目标|得珍核→补构筑|星核镶嵌|延后高阶 · 仅缺物时提示|归并待领|中 · 支线、章节|
|`chest` 长生宝匣|主养成模式|[src/components/modals/LongevityChestSheet.tsx](../../src/components/modals/LongevityChestSheet.tsx) · 宝匣内|开匣→补给|原件强化|合并瘦身 · 无需常驻|有匣才报|低 · 宝匣|
|`hunt` 寻宝追踪与战后请教|元系统 / 辅助面板|[src/components/BridgeView.tsx](../../src/components/BridgeView.tsx) · A通道|定缺件→追出处|穿戴对比|合并瘦身 · 同源多页|达成撤追踪|中 · 寻宝、出处|
|`open` 开篇立志|元系统 / 辅助面板|[src/components/chronicle/OpeningPrologue.tsx](../../src/components/chronicle/OpeningPrologue.tsx) · 序幕|留志→记生平|正式登塔|合并瘦身 · 叙事免奖|略过归卷|低 · 志向|
|`life` 来客与故人|体验 + 养成混合模式|[src/components/chronicle/StoryHub.tsx](../../src/components/chronicle/StoryHub.tsx) · 相遇触发|回信→传习|收徒与赠物|延后高阶 · 叙事并线|已读归卷|中 · 来客、故人|
|`gift` 收徒与赠物|体验 + 养成混合模式|[src/components/chronicle/StoryGifts.tsx](../../src/components/chronicle/StoryGifts.tsx) · 人物页|留物→延续因缘|跨世行囊|延后高阶 · 涉及真物|只预览不代送|高 · 信物、弟子|
|`farewell` 临别托付|体验 + 养成混合模式|[src/components/chronicle/StoryFarewell.tsx](../../src/components/chronicle/StoryFarewell.tsx) · 归去前|拟托付→跨世接续|跨世行囊|合并瘦身 · 与继承抢物|渡前统一确认|高 · 托付|
|`story` 天道剧场|元系统 / 辅助面板|[src/components/chronicle/TiandaoTheatre.tsx](../../src/components/chronicle/TiandaoTheatre.tsx) · 剧情触发|看一幕→追线索|正式登塔|合并瘦身 · 叙事免奖|不自动连播|低 · 剧目|
|`history` 历世长卷与谥号|元系统 / 辅助面板|[src/components/panels/PrestigePanel.tsx](../../src/components/panels/PrestigePanel.tsx) · 有旧世|看世评→回顾打法|正式登塔|合并瘦身 · 只读免奖|自动归档|低 · 谥号|
|`ledgerM` 战力乘区玉简|元系统 / 辅助面板|[src/components/layout/CombatLedger.tsx](../../src/components/layout/CombatLedger.tsx) · 详情|对比→定位瓶颈|原件强化|合并瘦身 · 辅助免奖|有变化标差|中 · 乘区|
|`compass` 下一步与聚光教学|元系统 / 辅助面板|[src/components/layout/GoalCompass.tsx](../../src/components/layout/GoalCompass.tsx) · 引导|推荐→直达一事|正式登塔|合并瘦身 · 只导不奖|实证后退场|低 · 聚光|
|`gloss` 术语与重读|元系统 / 辅助面板|[src/components/glossary/GlossaryPopover.tsx](../../src/components/glossary/GlossaryPopover.tsx) · 词内|查词→读门槛|境内进阶与破境|合并瘦身 · 按需免奖|失焦收起|低 · 词条|
|`offline` 闭关与出关简报|元系统 / 辅助面板|[src/components/modals/OfflineBriefingModal.tsx](../../src/components/modals/OfflineBriefingModal.tsx) · 离线回访|看收益→续推|正式登塔|核心保留 · 核账入口|合并报表|低 · 闭关|
|`intent` 闭关意向|主养成模式|[src/components/layout/RetreatActions.tsx](../../src/components/layout/RetreatActions.tsx) · 闭关页|选目标→定向积累|境内进阶与破境|合并瘦身 · 与回报同看|记意向|中 · 闭关意向|
|`dew` 时露加速|主养成模式|[src/engine/progressionEngine.ts](../../src/engine/progressionEngine.ts) · 有库存|加速→补进度|境内进阶与破境|合并瘦身 · 消耗需确认|只算可用量|低 · 时露|
|`save` 存档导入导出|元系统 / 辅助面板|[src/components/modals/SaveModal.tsx](../../src/components/modals/SaveModal.tsx) · 设置|保全→恢复战绩|正式登塔|核心保留 · 安全常备|自动存档|低 · 存档|
|`cloud` 云印|元系统 / 辅助面板|[src/components/modals/CloudSealSection.tsx](../../src/components/modals/CloudSealSection.tsx) · 设置|同步→异端续玩|正式登塔|合并瘦身 · 不发资源|冲突停同步|中 · 云印|
|`pwa` 节能安装与声画|元系统 / 辅助面板|[src/components/modals/PowerPwaSection.tsx](../../src/components/modals/PowerPwaSection.tsx) · 设置|调性能→持续挂机|正式登塔|合并瘦身 · 设置免奖|记偏好|低 · 节能|
|`tale` 人物故纸与生平|元系统 / 辅助面板|[src/components/chronicle/ChronicleBook.tsx](../../src/components/chronicle/ChronicleBook.tsx) · 旧事归档|读记→追前缘|来客与故人|合并瘦身 · 叙事免奖|自动记卷|低 · 年谱|
|`rerun` 同敌复战诊断|元系统 / 辅助面板|[src/engine/firstJourney/diagnosis.ts](../../src/engine/firstJourney/diagnosis.ts) · 有效败绩|识别败因→定向修复|正式登塔|合并瘦身 · 只显示一个缺口|胜后收起|中 · 败绩|
