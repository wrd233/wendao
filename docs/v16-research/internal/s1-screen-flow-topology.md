# S1 · 五域、殿堂与返回路径：冻结源码盘点

**对象：** `93710ee938cedc473f05170d2dc3ae14164d4200`，`src` tree `4c4daa85b1e73aa6f209ae2dad642b2f4d25975f`。F = 已通最高塔层；R = realmIndex，不把关卡与境界强行换算。表中行号都是冻结版本的仓库根相对路径；不提新 UI 或改词。

## 一、三个不可相加的口径

- **5 个一级域**：仙山、山河、演武、修行、器阵；新档默认演武，若有待选命格则从轮回起。域显示顺序不等于每个域都能点（`src/data/fiveDomainsContract.ts:43-115`；`src/App.tsx:145-156`）。
- **19 个字符串位置**＝`hub/world`＋17 个 `SystemId`；另有携带来源/对手/门派/弹层的 `WorldRoute`，用其 system 渲染，不是新域。17 个系统均有落点：combat/meridian；gear/forge/refining/annals/talents 共用器阵壳；arena/school/market/cave/alchemy/codex/clones/sect/prestige/laws 分派至独立组件（`src/types/game.ts:26-45`；`src/App.tsx:96-108`、`src/App.tsx:148-156`、`src/App.tsx:760-771`、`src/App.tsx:816-888`）。
- §三列 **31 个不重的主要落点或全屏模式**：地图与殿堂分开，但同名建筑/大厅不再各算一份；同屏显示多张卡、每一个物品详情或首领奖励不另计场景。另列局部子页、局内状态及外层剧情/仪式。仙山契约 **10 建筑**（8 个普通殿堂、2 个直去器阵子页），山河 **5 种活动牌＋1 个条件地图按钮**；**43 个披露节点**是权限记录，不是 43 屏。（`src/data/fiveDomainsContract.ts:181-351`、`src/data/fiveDomainsContract.ts:435-1084`；`src/components/shell/WorldJourneys.tsx:10-23`、`src/components/shell/WorldJourneys.tsx:29-65`。）
- 点击计数从**已显示底栏/指定按钮、条件已达、没有阻挡弹层**开始，含目标域入口的一击。已经在域内减一；如果上次器阵留在另一分殿需再切一次。列表选目标、额外确认、拖图/滚动/等待分别标注，不能把导航最短路径当玩家平均完成次数。
- 顶部“层”计**前景独立组件带**而非 SVG 子节点、文字折行或 z-index；壳层与正文首个标题分别记录。390×844 静态判断与实测分列；未实际走通的场景不声称像素实测。H = `DomainTopHud/header.fd-top-hud`（`src/components/shell/DomainTopHud.tsx:53-99`，ready 时内部有 `.fd-hud-row-top/.fd-hud-row-res` 两行），F = `SceneFrame/header.scene-topbar`（`src/components/layout/SceneUi.tsx:113-161`）；A = `ArmoryDomainHub/.fd-subnav`，G = 其 `.fd-gear-subbar`（`src/components/panels/ArmoryDomainHub.tsx:95-145`）。H 与底栏只在五域主屏且无全屏覆盖时挂载（`src/App.tsx:760-771`、`src/App.tsx:796-803`、`src/App.tsx:892-897`）。内嵌 F 不画返山按钮但顶仍是 flex、min-height 30px；H 两行是纵向 flex，390 命中 max-width:480 覆写（`src/components/shell/fiveDomains.css:26-51`、`src/components/shell/fiveDomains.css:162-201`、`src/components/shell/fiveDomains.css:1937-1952`）。
- 下表除注明外按常态算：有可返回来源且无单，F 后 **+1** `.origin-link`；guide 可能 **+1** `.scene-guide-banner`，也有聚光教练/不出现的分支（`src/components/layout/SceneUi.tsx:163-169`、`src/components/layout/SceneLesson.tsx:24-44`）。G 分殿可能 **+1** `.fd-resonance-bar`；星宫锁态提示是另有条件的 status 行（`src/components/panels/ArmoryDomainHub.tsx:195-238`）。

## 二、一级域：先显露，再能进入

|域|标准显示 → 可进入|落点|声明|
|---|---|---|---|
|仙山|F50 或 R2 → 同条件|`hub`，点击未开殿门不会进入|`src/data/fiveDomainsContract.ts:45-58`|
|山河|F50 或 R2 → F60 或 R2|卡页 `world`；F50–59 且 R<2，仅雾锁位|`src/data/fiveDomainsContract.ts:59-72`|
|演武（默认）|F0/R0 开|combat 登塔，进页面≠出战|`src/data/fiveDomainsContract.ts:73-86`|
|修行|F0/R0 开|meridian 位置，外壳默认 zen，不是自动开穴图|`src/data/fiveDomainsContract.ts:87-100`；`src/components/panels/CultivationHub.tsx:44-53`|
|器阵|F10 或 R1 → 同条件|上次 gear/stars，初始 gear/enhance|`src/data/fiveDomainsContract.ts:101-115`；`src/App.tsx:150-152`、`src/App.tsx:528-535`|

真正底栏比较是 **OR**，轮回/飞升及对应进度历史可绕过标准门槛；不可见的按钮 filter 掉，可见未开按钮只出现 2800ms 提示。换主域清旧来源、弹层、挑战和大地图；读档代次变化另复位器阵子签（`src/engine/disclosureEngine.ts:14-92`；`src/components/shell/FiveDomainDock.tsx:20-29`、`src/components/shell/FiveDomainDock.tsx:76-103`；`src/App.tsx:400-421`、`src/App.tsx:514-535`）。

## 三、主落点和头部硬表

每行“步”是从域外当前可用底栏开始；如为页内入口另注明。物品、怪物、42/43 等披露顺序不当作界面。

|#|主要表面|路径、步数与门槛|390×844 组件带/条件|源证据|
|---:|---|---|---|---|
|01|仙山全景|仙山 1；F50 或 R2；10 处锚点：可进/预告/云遮，可能须平移|2：H＋ImmortalMountainMap/.im-controls-top；缩放和画外工坊在底部|`src/components/mountain/ImmortalMountainMap.tsx:309-316`；`src/components/mountain/ImmortalMountainMap.tsx:326-390`；`src/components/mountain/ImmortalMountainMap.tsx:440-482`|
|02|山河游历|山河 1；F60 或 R2；五牌按自身门槛隐/锁/开|2：H＋WorldJourneys/.fd-world-header；点锁牌加 .im-teaser-box|`src/components/shell/WorldJourneys.tsx:29-65`|
|03|九州山河图|山河→大地图 2；夺脉披露、sect/clones 已开、救援/入侵任一；选地标→入殿再 1–2|1：WorldScroll/header.wm-heading，含返回、过滤、风闻；无 H；底部详情不是另一顶|`src/App.tsx:767-771`；`src/App.tsx:820-828`；`src/components/world/WorldMapStage.tsx:10-16`；`src/components/world/WorldScroll.tsx:153-173`；`src/components/world/WorldScroll.tsx:204-235`；`src/components/world/WorldScroll.tsx:257-286`|
|04|镇世碑大厅|山河→镇世碑 2，或前路/演武屏障/邀约快捷；卡 F100；五王讨伐 F100/250/400/550/601，真杀 F200/350/500/600/650，讨伐与扫荡还要票/记录|3：F＋WorldBossHall/.wb-hall-bar＋.wb-boss-rail；真战改 .wb-overlay-top；勿叠加未挂载大厅|`src/data/playerLoopContract.ts:212-301`；`src/components/worldBoss/WorldBossHall.tsx:207-213`；`src/components/worldBoss/WorldBossHall.tsx:229-328`；`src/components/worldBoss/WorldBossStage.tsx:339-361`；`src/components/worldBoss/WorldBossStage.tsx:590-629`|
|05|问剑牌局/古剑冢|山河→问剑牌局 2；F60；另经剑道修习入。进入 tomb 局并非获得道证|前景 0–1：SwordDeck/dialog.sd-desk 内 .sd-nav，教程/战斗不画；底层山河不计|`src/components/shell/WorldJourneys.tsx:14-22`；`src/components/shell/WorldJourneys.tsx:47-65`；`src/components/swordDeck/SwordDeck.tsx:307-365`；`src/components/panels/SwordArtsSheet.tsx:119-134`|
|06|天骄论道台|山河→论道 2（卡 F150），大地图选对手→前往亦可，另验 unlockedSystems/ARENA_UNLOCK_REALM；含榜与连斩|普通 2：F＋ArenaPanel/.arena-mode-tabs；.arena-focus-head、.arena-roster-head 是正文；大比/胜负另换画面|`src/components/panels/ArenaPanel.tsx:301-315`；`src/components/panels/ArenaPanel.tsx:415-420`；`src/components/panels/ArenaPanel.tsx:458-488`；`src/components/panels/ArenaPanel.tsx:661-683`；`src/components/world/worldProjection.ts:208-222`|
|07|天下名门|山河→名门 2（F165）；另经宗门访友、大地图；本派直入，别派先开 detail；未拜、已拜、大比不同|1：F；目录 .journey-heading 或已拜 .school-hall-heading 是正文头|`src/components/panels/SchoolPanel.tsx:197-204`；`src/components/panels/SchoolPanel.tsx:229-238`；`src/components/panels/SchoolPanel.tsx:267-298`；`src/components/world/worldVisit.ts:5-10`|
|08|锁妖塔前/登塔|演武 1／开局 0；F0。新手首门检查 0 场/关/境及未轮回飞升；深渊仍是 climb 而非另一域|首门 2：H＋F；非首门通常 3，加 TowerWays/nav.vt-ways。舞台 .gt-scape-top-pills 另列；.gt-threshold-dock/试演/开战在下方，不是顶栏|`src/components/panels/CombatPanel.tsx:235-272`；`src/components/panels/tower/TowerThreshold.tsx:218-265`；`src/components/panels/tower/TowerThreshold.tsx:296-319`|
|09|镇妖驻守|演武→镇妖 2；四路栏露出，破 F5 后才有合格驻守目标；域可点≠可派驻|3：H＋F＋.vt-ways；TowerSuppress/.tj-ward 内部显示目标或空门|`src/components/panels/tower/TowerThreshold.tsx:36-53`；`src/components/panels/tower/TowerJourneys.tsx:13-17`；`src/components/panels/tower/TowerJourneys.tsx:63-94`|
|10|探幽五卷|演武→探幽 2；另有 F5 战报近路；五卷按 F5/15/25/35/50 各自 gate|4：H＋F＋.vt-ways＋InkScrolls/nav.xe-tabs；卷名 .xe-caption 是正文|`src/components/panels/tower/exploration/InkScrolls.tsx:189-217`；`src/components/panels/tower/TowerThreshold.tsx:116-126`；`src/data/exploration/score.test.ts:23-25`|
|11|幻境试炼|演武→幻境 2；四路须可见；脱离后回登塔；进入幻境≠真塔通关|外壳挂载 1 F（无 H/四路）；幻境开局 .dream-intro、行进有 .dream-head|`src/components/panels/CombatPanel.tsx:237-250`；`src/components/panels/CombatPanel.tsx:269-272`；`src/components/panels/CombatPanel.tsx:445-451`；`src/components/towerDream/TowerDream.tsx:183-214`|
|12|锁妖塔真战|演武→入塔 2；start 入场资格未过仅提示；楼层/托管/已选起点状态独立|壳 F 挂载；无 H/四路。战内独立 .ti-health，连推加 .gt-chain-hud，护道 .ti-squad-bar 为状态层；z 序不计拓扑层|`src/components/panels/CombatPanel.tsx:141-175`；`src/components/panels/CombatPanel.tsx:240-274`；`src/components/towerInk/InkDuel.tsx:392-463`|
|13|免费同敌试演|塔前→试演 1（含演武 2）；或败局报告→试演 1。600 模式且目标 ≤min(best+1,limit)|前景 1：PracticeRoom/.practice-room>header；配阵另有正文 h2；body portal 将根 inert，关闭还焦点|`src/components/panels/tower/TowerThreshold.tsx:317-319`；`src/components/panels/tower/PracticeEntry.tsx:17-35`；`src/components/panels/tower/PracticeRoom.tsx:54-62`；`src/components/panels/tower/PracticeRoom.tsx:85-99`|
|14|修行坐禅/破境|修行 1；开局可到；丹田/突破 guide 切回 zen；进入不等于满足破境|2：H＋CultivationHub/.fd-subnav；.fd-zen-title-plate 和门槛卡为正文|`src/components/panels/CultivationHub.tsx:44-53`；`src/components/panels/CultivationHub.tsx:85-89`；`src/components/panels/CultivationHub.tsx:133-186`；`src/components/panels/CultivationHub.tsx:225-243`|
|15|修行经脉气海|修行→经脉 2；开局可点，冲具体穴要对应前置、境界与资源|3：H＋.fd-subnav＋F；.inner-realm-head 为内容头；六试/手记/全图/超频是子层|`src/components/panels/CultivationHub.tsx:135-162`；`src/components/panels/CultivationHub.tsx:303-306`；`src/components/panels/MeridianPanel.tsx:264-284`；`src/components/panels/MeridianPanel.tsx:526-545`；`src/components/panels/MeridianPanel.tsx:568-581`；`src/components/panels/MeridianPanel.tsx:644-680`|
|16|藏剑阁·锋芒/兵形|器阵 1（默认）；从星宫回藏剑＋1；F10 或 R1；form 被归到 enhance，F13 对比不是新主签|5：H＋A＋G＋F＋GearPanel/nav.gb-tabs；另有可选共鸣带和上限提示。兵刃/法宝、功法和库视图分开|`src/components/panels/ArmoryDomainHub.tsx:33-42`；`src/components/panels/ArmoryDomainHub.tsx:92-99`；`src/components/panels/ArmoryDomainHub.tsx:195-238`；`src/components/panels/GearPanel.tsx:402-435`|
|17|铸剑台·铸剑升星|器阵→铸剑 2 或仙山→铸剑台 2；F65；炼魄/铸兵两签|5：H＋A＋G＋F＋ForgeHallPanel/.workshop-header-bar 内 .ui-tabs|`src/data/fiveDomainsContract.ts:233-249`；`src/data/fiveDomainsContract.ts:601-616`；`src/components/panels/ForgeHallPanel.tsx:127-159`|
|18|铭纹殿/引雷台|器阵→铭纹 2（F165 洗练可先开），仙山→引雷台 2（F365 且 R6）；页签可进≠可护雷|5：H＋A＋G＋F＋RefiningPanel/.workshop-header-bar>.ui-tabs；引雷/洗练/器灵三签|`src/data/fiveDomainsContract.ts:794-808`；`src/data/fiveDomainsContract.ts:961-976`；`src/engine/disclosureEngine.ts:175-178`；`src/components/panels/RefiningPanel.tsx:85-90`；`src/components/panels/RefiningPanel.tsx:126-161`|
|19|器传阁/本命|器阵→器传 2；F215；生平/立契/传世三签，单器是否可签另查使用和境界|5：H＋A＋G＋F＋AnnalsHallPanel/.workshop-header-bar>.ui-tabs|`src/data/fiveDomainsContract.ts:855-869`；`src/components/panels/AnnalsHallPanel.tsx:98-141`；`src/components/panels/AnnalsHallPanel.tsx:239-251`|
|20|问道星盘|器阵→星宫→星盘 2–3；F10 或 R1；未有护道人或有十抽且普通池开，默认请星而非星盘|4：H＋A＋F＋TalentsPanel/nav.star-top-tabs；.talent-chart-stage 罗盘在正文|`src/components/panels/TalentsPanel.tsx:100-113`；`src/components/panels/TalentsPanel.tsx:139-154`；`src/components/panels/TalentsPanel.tsx:377-415`|
|21|请星台|器阵→星宫→请星 2–3；同星宫；具体池有星道阶位前提|5：H＋A＋F＋.star-top-tabs＋StarCallAltar/header.sg-gacha-topbar（内含池轨）|`src/components/panels/TalentsPanel.tsx:383-406`；`src/components/panels/star/StarCallAltar.tsx:107-137`|
|22|护道阵容|器阵→星宫→阵容 3，已在请星可点通往名册；卡所有权和可派席位另判|4：H＋A＋F＋.star-top-tabs；阵位/名册 .sg-card-head 是正文；点人另开 .sg-detail-tabs|`src/components/panels/TalentsPanel.tsx:387-408`；`src/components/panels/star/StarGuardianRoster.tsx:100-107`；`src/components/panels/star/StarGuardianRoster.tsx:208-222`；`src/components/panels/star/StarGuardianRoster.tsx:309-350`|
|23|诸道映星/星穹棋局|器阵→星宫→映星 3；七阶段/映星、预设战术、棋局同长页，机关各有准入|4：H＋A＋F＋.star-top-tabs；StarReflectionHall/.sg-card-head、.sg-pool-tabs 属正文|`src/components/panels/TalentsPanel.tsx:390-409`；`src/components/panels/star/StarReflectionHall.tsx:23-36`；`src/components/panels/star/StarReflectionHall.tsx:94-155`|
|24|万宝仙坊|仙山→仙坊 2；建筑 F100；常市、夜渡、雅集与掌眼入口看当前状态|2：F＋MarketHall/.hall-crossing>.hall-stops；渡口按钮同一条；寻宝深链见 §六|`src/data/fiveDomainsContract.ts:183-198`；`src/components/panels/MarketPanel.tsx:77-99`；`src/components/panels/MarketPanel.tsx:112-142`|
|25|博古仙录|仙山→仙录 2；F100；图鉴/架/合炼三签，后两者各有条件；法则/上界卷另过滤|2：F＋CodexPanel/.codex-topbar>.codex-mode-bar；未够资格仍有图鉴签|`src/data/fiveDomainsContract.ts:199-214`；`src/components/panels/CodexPanel.tsx:219-231`；`src/components/panels/CodexPanel.tsx:264-325`；`src/engine/progressionUnlocks.ts:36-37`|
|26|五方洞府|仙山→洞府 2；建筑 R2，丹房缺草、仙录条目也可到；建造/研究/园、守阵/洞天核另开|1：F；CavePanel/nav.cave-tools 由 SceneFrame.tools 挂底部，不能算第二顶。地块说明是正文|`src/data/fiveDomainsContract.ts:217-232`；`src/components/panels/CavePanel.tsx:732-773`；`src/components/layout/SceneUi.tsx:168-170`|
|27|控火丹房|仙山→丹房 2；R4；仙录配方→前往亦可，开炉/异火/战备另判|2：F＋AlchemyPanel/.kiln-head（正文首部状态带）；.votive-slots 在炉旁|`src/data/fiveDomainsContract.ts:250-265`；`src/components/panels/AlchemyPanel.tsx:353-392`；`src/components/panels/CodexPanel.tsx:246-251`；`src/components/panels/CodexPanel.tsx:449-454`|
|28|化身崖|仙山→化身 2；R5；山河图分身地标可定向到具体席位或来信|1：F；ClonePanel/.journey-heading 位于任务卡内，不另计壳头|`src/data/fiveDomainsContract.ts:268-283`；`src/components/panels/ClonePanel.tsx:70-83`；`src/components/panels/ClonePanel.tsx:112-120`；`src/components/world/worldProjection.ts:228-241`；`src/components/world/worldProjection.ts:264-269`|
|29|宗门大殿|仙山→宗门 2；R6。未创宗先见开山，并非可直接征战。山河图宗庭和各脉亦可进|创宗前 1 F；已创宗 2：F＋SectPanel/.sect-atlas-head。守山/亲征另切场|`src/data/fiveDomainsContract.ts:284-299`；`src/components/panels/SectPanel.tsx:186-217`；`src/components/panels/SectPanel.tsx:243-296`；`src/components/panels/SectPanel.tsx:306-325`|
|30|天道法则|仙山→天道星盘 2；R9。问道星盘内亦可转到 laws；与 talents 的星图不是一屏|1：F；LawsPanel/.law-reading 属正文，单/双法则有另验|`src/data/fiveDomainsContract.ts:319-334`；`src/components/panels/LawsPanel.tsx:150-166`；`src/components/panels/TalentsPanel.tsx:194-201`|
|31|轮回天门/渡口|仙山→天门 2；F200 且 R4 且四印。山河→五处因果秘境 2（F335）也先到 prestige，不自动开秘境札|1：F，河岸 .ferry-year/.ferry-jetty 为正文；ferryCourse 可替换择命/渡口/仙门，具体有无资格不凭标题判断|`src/data/fiveDomainsContract.ts:335-350`；`src/data/fiveDomainsContract.ts:839-853`；`src/data/fiveDomainsContract.ts:931-944`；`src/components/panels/PrestigePanel.tsx:53-82`；`src/components/panels/PrestigePanel.tsx:170-189`；`src/components/panels/PrestigePanel.tsx:229-255`；`src/components/panels/prestige/FerryStage.tsx:58-94`|

## 四、局部子殿、独立演武与全屏替换（不重复计入 31）

|宿主/附加路径|落点、门槛和前景分支|冻结源码|
|---|---|---|
|演武塔前→塔图/备战|塔图区位牌、楼层牌和页脚可开同一 `combat:atlas`；战前挂印一击或更多→备战两击开 `combat:prepare`，条件含首门/报单/目标楼层。聚宝盆演化、破竹、里程碑各自开单。地图、编成、领取、出战不是同义动作。|`src/components/panels/tower/TowerThreshold.tsx:140-166`、`src/components/panels/tower/TowerThreshold.tsx:218-241`、`src/components/panels/tower/TowerThreshold.tsx:313-369`；`src/components/panels/CombatPanel.tsx:445-468`|
|经脉→全图/试/志|全图、小周天/正经/奇经三层、导流路线受穴位与资格限制；六试、脉修手记、超频各有入口，六试前景另有 `.mtr-head`，不是踏入经脉即开始试题。|`src/components/panels/MeridianPanel.tsx:75-79`、`src/components/panels/MeridianPanel.tsx:264-284`、`src/components/panels/MeridianPanel.tsx:644-680`；`src/components/panels/meridian/MeridianTrial.tsx:165-185`|
|器阵→各工具二/三级子签|兵刃/功法、装备库、过滤、图鉴；铸剑分炼魄/锻造(2)，铭纹分引雷/洗练/器灵(3)，器传分生平/本命/跨世(3)，各从所属殿再点一次。剑道修习内有古剑冢、道证、剑格和残卷；后续试题另有领域条件。|`src/components/panels/GearPanel.tsx:402-438`、`src/components/panels/GearPanel.tsx:476-505`；`src/components/panels/ForgeHallPanel.tsx:127-154`、`src/components/panels/RefiningPanel.tsx:127-163`、`src/components/panels/AnnalsHallPanel.tsx:108-142`；`src/components/panels/SwordArtsSheet.tsx:119-134`|
|星宫内细分|星图支路/混元/星宿/外圈有独立雾门；点护道人→里层档案→详情签；请星的不同池使用同一池轨，映星、战术、星棋属同一长页。星图天道法则与仙山“天道星盘”是不同系统。|`src/components/panels/TalentsPanel.tsx:139-156`、`src/components/panels/TalentsPanel.tsx:377-415`、`src/components/panels/star/StarGuardianRoster.tsx:309-349`、`src/components/panels/star/StarCallAltar.tsx:107-137`、`src/components/panels/star/StarReflectionHall.tsx:94-155`|
|仙坊内三站与掌眼|常市默认，夜渡、雅集各点一次。夜渡看商道≥2/金丹/鬼市状态/指路等；雅集看商道≥3/雅集状态/指路等；掌眼还看旧账/牌局证据等。掌眼按钮 +1 打开 `dialog.ad-stage`，厅内 header＋nav，三个签为自由开局、奇局特试、秘器与契券图鉴。F115 披露节点不能取代按钮自己的门卫。|`src/components/panels/MarketPanel.tsx:59-99`、`src/components/panels/MarketPanel.tsx:112-142`；`src/engine/craftDisclosure.ts:19-44`；`src/components/panels/market/AppraisalStage.tsx:136-151`、`src/components/panels/market/AppraisalHall.tsx:96-100`、`src/components/panels/market/AppraisalHall.tsx:115-135`|
|洞府→守阵/建造/阵谱|底部洞府工具点“护山大阵”可开战役/续守；战役顶章导航 `nav.wd-chapters`，战时顶换 `.vyl-head`。建筑变更/相生、方案、府藏、封核是局部工具/书页。F128 是披露节点，按钮实际还看 plans、阵/旧绩、guide 等。|`src/components/panels/CavePanel.tsx:739-773`、`src/components/panels/CavePanel.tsx:1094-1113`；`src/engine/craftDisclosure.ts:50-70`；`src/components/panels/cave/Campaign.tsx:220-244`、`src/components/panels/cave/ValleySeals.tsx:93-104`|
|山河图→具体地点/府堂|选地标→“前往”（已经选中只需前往）；宗庭的弟子堂/香火殿，各脉的守山/出征、来访名门、对手、分身工位/来信根据 live 投影组 route。风闻与两侧箭头改选择，不直接抵达。|`src/components/world/WorldScroll.tsx:153-173`、`src/components/world/WorldScroll.tsx:205-235`、`src/components/world/WorldScroll.tsx:257-286`；`src/components/world/worldProjection.ts:69-83`、`src/components/world/worldProjection.ts:110-127`、`src/components/world/worldProjection.ts:166-188`、`src/components/world/worldProjection.ts:208-222`、`src/components/world/worldProjection.ts:228-269`|
|宗门→守山/夺脉/演练|地图进宗门或选具体据点，兵员/灵脉/攻守状态决定动作是否可用。亲征为独立 RTS，前景 `.rts-header`；山河图可演练；宗门兵事另有打开新标签的 `?sandbox=sect-rts`，该网址跳过五域壳。|`src/components/panels/SectPanel.tsx:145-163`、`src/components/panels/SectPanel.tsx:185-218`、`src/components/panels/SectPanel.tsx:303-325`；`src/components/sect/SectRtsStage.tsx:1661-1673`；`src/App.tsx:100-108`|
|渡口/因果/飞升|渡口→秘境列表→具体守关→尝试；退出 KarmaDuel 重开秘境列表。渡舟准备/简行、道果树、命格、仙门的飞升照镜与九雷、飞升后叩仙阶都依当前 course/条件。待择命格优先，其次按 tier、曾飞升、选岸、sheet、guide 决定 river/sky；大乘末、仙人或飞升仪式等为 tier3，历世为 tier2。|`src/components/panels/PrestigePanel.tsx:53-82`、`src/components/panels/PrestigePanel.tsx:170-189`、`src/components/panels/PrestigePanel.tsx:245-295`；`src/components/panels/AscensionScene.tsx:85-107`、`src/components/panels/AscensionScene.tsx:116-138`；`src/engine/prestige/ferry.ts:50-54`、`src/engine/prestige/course.ts:10-26`|
|壳层对决与剧场|上界叩阶、心魔照镜、分身救援→CultivationDuel；主线精英→StoryDuel；tomb 或各道考→ClosedDaoDuel。全屏时替换 main，不额外创建 location ID；F 或剑桌/专用试题 InkSheet。主线/来信、编年、剧情剧场、开场、破境/引雷/飞升仪式是壳外弹层，计进 S2 而非第六主域。|`src/App.tsx:208-235`、`src/App.tsx:816-820`、`src/App.tsx:916-939`、`src/App.tsx:1056-1088`；`src/components/panels/CultivationDuel.tsx:37-51`、`src/components/panels/CultivationDuel.tsx:164-179`、`src/components/panels/CultivationDuel.tsx:216-249`|
|壳层辅助导航|HUD 来信按钮依次判断择宝/有新信/主线（不是 3 个常驻入口）；钱包→道体/明细，设置，前路三站→世界王或指定系统；回归单有合法下一步才带 anchor 跳转。打开单与跨场景不是同一种输入。|`src/components/shell/DomainTopHud.tsx:65-78`、`src/components/shell/DomainTopHud.tsx:118-145`；`src/App.tsx:550-586`、`src/App.tsx:911-956`、`src/App.tsx:979-990`|

## 五、43 项披露节点总账（含预告阈值）

下表是节点**标准**新档门槛。关型悄然越过其建议境界仍按关；境型忽略名义楼层；实际旧绩与四印/开宗特判见 `src/engine/disclosureEngine.ts:107-145`。表的登记域不是反过来判定所有真实入口来源的依据。

|节点/名称|域/系统|解锁|预告下界|冻源|
|---|---|---|---|---|
|演武登塔与坐禅冲穴（`core_tower_cultivation`）|tower/combat|F0|F0 或 R0|`src/data/fiveDomainsContract.ts:437-451`|
|聚宝盆与自动连推（`tower_auto_push`）|tower/combat|F5|F1 或 R0|`src/data/fiveDomainsContract.ts:452-466`|
|藏剑阁 · 锋芒强化（`gear_enhance_main`）|armory/gear|F10 或 R1|F3 或 R0|`src/data/fiveDomainsContract.ts:467-481`|
|请星台 · 首位护道人（`star_call_altar`）|armory/talents|F10 或 R1|F3 或 R0|`src/data/fiveDomainsContract.ts:482-495`|
|藏剑阁 · 机制兵形对比与共鸣试剑（`gear_form_compare`）|armory/gear|F13|F10 或 R0|`src/data/fiveDomainsContract.ts:496-510`|
|外部心魔 · 引煞燃魔（`heart_demon_ignite`）|tower/combat|F25|F15 或 R1|`src/data/fiveDomainsContract.ts:511-524`|
|聚宝盆 · 灵玉鼎（`coffer_jade`）|tower/combat|F28|F23 或 R1|`src/data/fiveDomainsContract.ts:525-538`|
|经脉小周天与导流（`meridian_small_cycle`）|cultivation/meridian|F28 或 R1|F15 或 R1|`src/data/fiveDomainsContract.ts:539-553`|
|五方洞府（`cave_formation`）|mountain/cave|R2|F25 或 R1|`src/data/fiveDomainsContract.ts:554-569`|
|武器二阶兵形进化（`gear_form_tier2`）|armory/gear|F63|F45 或 R1|`src/data/fiveDomainsContract.ts:572-586`|
|问剑牌局（剑道演练）（`sword_deck_practice`）|world/combat|F60|F50 或 R2|`src/data/fiveDomainsContract.ts:587-600`|
|铸剑台 · 炼魄升星（`gear_forge_star`）|mountain/gear|F65|F50 或 R1|`src/data/fiveDomainsContract.ts:601-617`|
|聚宝盆 · 紫金聚宝盆（`coffer_golden`）|tower/combat|F78|F73 或 R2|`src/data/fiveDomainsContract.ts:618-631`|
|洞府阵谱与十二正经（`meridian_regular_and_advisor`）|cultivation/meridian|F78|F65 或 R2|`src/data/fiveDomainsContract.ts:632-645`|
|镇世碑 · 世界 BOSS 与每日四拍（`world_boss_1`）|world/world_boss|F100|F65 或 R2|`src/data/fiveDomainsContract.ts:646-660`|
|万宝仙坊 · 常市（`market_bazaar`）|mountain/market|F100|F55 或 R2|`src/data/fiveDomainsContract.ts:661-676`|
|万象仙录 · 博古图鉴（`codex_archive`）|mountain/codex|F100|F60 或 R2|`src/data/fiveDomainsContract.ts:677-691`|
|黑市锁货与寻仙定轨（`market_black_and_target`）|mountain/market|F113|F100 或 R3|`src/data/fiveDomainsContract.ts:692-705`|
|夜渡鬼市 · 掌眼乘局（`market_night_poker`）|mountain/market|F115|F105 或 R3|`src/data/fiveDomainsContract.ts:706-719`|
|护山大阵与洞府奇观（`cave_td_and_wonders`）|mountain/cave|F128|F115 或 R3|`src/data/fiveDomainsContract.ts:720-733`|
|控火丹房（`alchemy_furnace`）|mountain/alchemy|R4|F100 或 R2|`src/data/fiveDomainsContract.ts:734-749`|
|天骄论道台（`arena_ladder`）|world/arena|F150|F120 或 R3|`src/data/fiveDomainsContract.ts:752-765`|
|聚宝盆 · 太初造化鼎（`coffer_creation`）|tower/combat|F163|F158 或 R4|`src/data/fiveDomainsContract.ts:766-779`|
|天下名门（`school_sects`）|world/school|F165|F140 或 R3|`src/data/fiveDomainsContract.ts:780-793`|
|藏剑阁 · 铭纹洗练（`gear_affix_reforge`）|armory/gear|F165|F150 或 R4|`src/data/fiveDomainsContract.ts:794-809`|
|丹房异火与双战备丹位（`alchemy_fire_and_pills`）|mountain/alchemy|F163 且 R4|F150 或 R4|`src/data/fiveDomainsContract.ts:810-823`|
|战前克制法术槽与七转仙蛊（`combat_counter_spell_and_gu`）|tower/combat|F180|F165 或 R4|`src/data/fiveDomainsContract.ts:824-838`|
|轮回天门 · 太古神器殿（`rebirth_gate_first`）|mountain/prestige|F200 且 R4 且四印齐|F98 或 R3|`src/data/fiveDomainsContract.ts:839-854`|
|藏剑阁 · 本命立契与器传（`gear_annals_bond`）|armory/gear|F215|F180 或 R4|`src/data/fiveDomainsContract.ts:855-869`|
|武器三阶法域觉醒（`gear_form_tier3`）|armory/gear|F228|F200 或 R4|`src/data/fiveDomainsContract.ts:870-884`|
|化身崖 · 元婴分身（`nascent_clones`）|mountain/clones|R5|F180 或 R4|`src/data/fiveDomainsContract.ts:885-900`|
|问道星盘深度星宫与八转仙窍（`star_constellation_deep`）|armory/talents|F265|F230 或 R4|`src/data/fiveDomainsContract.ts:903-916`|
|二号世界 BOSS · 九幽万骨皇（`world_boss_2`）|world/world_boss|F285|F250 或 R5|`src/data/fiveDomainsContract.ts:917-930`|
|五处因果秘境（`karma_realms`）|world/prestige|F335|F285 或 R5|`src/data/fiveDomainsContract.ts:931-944`|
|宗门大殿 · 开宗立派（`sect_founding`）|mountain/sect|R6|F265 或 R5|`src/data/fiveDomainsContract.ts:945-960`|
|九霄引雷台 · 天劫淬纹（`gear_thunder_inscribe`）|mountain/gear|F365 且 R6|F300 或 R5|`src/data/fiveDomainsContract.ts:961-976`|
|守山夺脉 · 灵脉争霸（`sect_vein_rts`）|world/sect|F380 且 R6 且已立宗|F350 或 R6|`src/data/fiveDomainsContract.ts:977-991`|
|剑阵反拔与七道主印高阶共鸣（`sword_counter_and_mastery`）|tower/combat|F420|F380 或 R6|`src/data/fiveDomainsContract.ts:992-1005`|
|掌中洞天封核（`pocket_cosmos_seal`）|mountain/cave|R8|F400 或 R7|`src/data/fiveDomainsContract.ts:1008-1022`|
|天道星盘 · 法则领悟（`concord_laws`）|mountain/laws|R9|F450 或 R8|`src/data/fiveDomainsContract.ts:1023-1037`|
|双真法联动与四象天轮（`dual_laws_and_wheel`）|mountain/laws|F520 且 R9|F500 或 R9|`src/data/fiveDomainsContract.ts:1038-1051`|
|飞升照镜与九霄仙劫（`mahayana_ascension`）|mountain/prestige|F600 且 R10|F550 或 R9|`src/data/fiveDomainsContract.ts:1052-1067`|
|无尽混沌深渊与五仙阶（`abyss_endless`）|tower/combat|R11|F600 或 R10|`src/data/fiveDomainsContract.ts:1068-1081`|
## 六、导航问题与否证边界

|实例|可以核验的具体路径/反例|证据|
|---|---|---|
|显露≠能进，能进域≠能打|仙山按钮提示称斩王并筑基，但可达条件实为 F50 **或** R2。山河 F50/R2 显露、F60/R2 能进，活动卡又各看 F60/100/150/165/335，新进域不保证有首领/对手资格。|`src/data/fiveDomainsContract.ts:45-71`；`src/engine/disclosureEngine.ts:83-92`、`src/engine/disclosureEngine.ts:107-145`；`src/components/shell/FiveDomainDock.tsx:83-103`、`src/components/shell/WorldJourneys.tsx:44-59`|
|云遮/预告/离屏近路三态|云雾按钮不给建筑图/名字，tabIndex -1，点击直接止；teaser 才开预告，解锁方可换景。洞府/丹房在镜头外另出快捷门，原按钮撤去入口识别属性和 Tab 顺序，不能据此多算两座。海拔/待办只移动镜头。|`src/components/mountain/ImmortalMountainMap.tsx:309-324`、`src/components/mountain/ImmortalMountainMap.tsx:358-396`、`src/components/mountain/ImmortalMountainMap.tsx:416-435`、`src/components/mountain/ImmortalMountainMap.tsx:476-530`|
|两路同殿与不同行为|仙山铸剑/引雷、器阵铸剑/铭纹都进同一个 ForgeHallPanel/RefiningPanel。前者带 fromMountain 专用返按钮。洗练页 F165 可开与引雷建筑 F365+R6 不是冲突法则。|`src/App.tsx:497-512`、`src/App.tsx:855-875`；`src/components/panels/ArmoryDomainHub.tsx:134-163`、`src/components/panels/ArmoryDomainHub.tsx:243-255`|
|**实际已见：普通器阵路径进入铭纹，“十二铭文图谱”无单**|起始 activeView=gear；切铭纹只改 gearTab。场景确是 refining，按钮发 refining:affixes，外壳只收本 activeView 前缀；少数教程例外仅放行 refining:payment。从显式 navigate('refining') 去时前缀才匹配（源证明；未将此第二路径冒充实点）。同一页的玩法速查也按 variant 生前缀。| `src/App.tsx:231-237`、`src/App.tsx:471-494`、`src/App.tsx:527-534`、`src/App.tsx:855-870`；`src/components/layout/sheetRouting.ts:75-77`、`src/components/layout/SceneUi.tsx:124-128`、`src/components/layout/SceneUi.tsx:149-156`；`src/components/panels/RefiningPanel.tsx:112-120`、`src/components/panels/RefiningPanel.tsx:461-463`。下表有实际 before/after；这不是“所有培养失败”。|
|山河的因果牌不是秘境直达|牌显示“五处因果秘境”，实际传普通字符串 prestige，navigate 清单；目的地按 course 落渡口/仙门/择命，不是必开 prestige:karma。需要在殿内再选。|`src/components/shell/WorldJourneys.tsx:20-23`、`src/components/shell/WorldJourneys.tsx:47-55`；`src/App.tsx:471-479`；`src/components/panels/PrestigePanel.tsx:65-80`、`src/components/panels/PrestigePanel.tsx:176-188`、`src/components/panels/PrestigePanel.tsx:245-255`|
|世界王多头与出口|山河卡、未来三站、演武凡间屏障、邀约、渡口目标可请求同一 shell:world-boss。App 传 closeDuel，Stage 解构 _onBack 却没传进 F；通用“返回”调用 returnToHub（例如从 world 来源会落 hub）。大厅内部 **Esc** 则走 scene.closeSheet，实测从山河来能回卡页。不可将两个返回称为同一个动作。| `src/components/shell/WorldJourneys.tsx:47-55`、`src/App.tsx:943-955`、`src/components/panels/tower/TowerThreshold.tsx:296-307`、`src/components/onboarding/ActiveInvitation.tsx:81-89`、`src/components/panels/PrestigePanel.tsx:205-216`；`src/App.tsx:816-819`、`src/App.tsx:446-459`；`src/components/worldBoss/WorldBossStage.tsx:441-446`、`src/components/worldBoss/WorldBossStage.tsx:590-599`；`src/components/worldBoss/WorldBossHall.tsx:229-241`、`src/components/worldBoss/WorldBossHall.tsx:282-287`|
|大地图返回不是栈|地图头部按钮仅关 worldScrollOpen：回山河卡页。地图出访的来源小链名“山河图”，openWorld 同样清展开标识，目的地仍是卡页。Esc 在非输入、未被局部拦截、无 sheet/dialog 时：对象访问走 openWorld，其余 returnToHub（特殊 arena/school 去 world，普通 world 去 hub）。卷首动画的 Esc 可先被本地拦截。|`src/App.tsx:446-469`、`src/App.tsx:589-592`、`src/App.tsx:610-622`、`src/App.tsx:820-828`；`src/components/world/WorldScroll.tsx:93-106`、`src/components/world/WorldScroll.tsx:163-173`、`src/components/world/WorldScroll.tsx:205-215`|
|不同“返回”、来源单与焦点|仅列明的 sheet 与 combat→另页、alchemy→cave 等记单个来源；成功 restore 即清，主域跳转也清。独立 F 上常规“返回”和“↩ 返回…”可并见。arena/school 的常规返回到山河，而通用按钮 aria-label 写“返回仙山全景画卷”。未据此宣称有必然永远跳不出的循环。|`src/components/layout/useReturnPath.ts:19-49`、`src/components/layout/SceneUi.tsx:79-85`、`src/components/layout/SceneUi.tsx:137-165`；`src/App.tsx:446-459`、`src/App.tsx:514-523`|
|**实际已见：未显露底栏的域可到其外壳**|F0/R0 新档，底栏仅演武/修行。未打开 sheet 或 dialog、无输入焦点时，在演武按 Esc 可到 `hub`。不等于低境界能穿过洞府/轮回条件，更不能从页面可见推断扣费/发奖。其他场景直达 navigate/followGuide 本身也不重新按底栏门槛筛；例如仙录另查目标系统的 unlockedSystems。|`src/App.tsx:446-459`、`src/App.tsx:471-495`、`src/App.tsx:562-587`、`src/App.tsx:610-622`；`src/components/panels/CodexPanel.tsx:246-250`、`src/components/panels/CodexPanel.tsx:449-454`|
|旧寻宝第四签≠第四个常驻入口|常规 stops 过滤 seeking；market-gacha 或 up/exchange 的深链能切 seeking，但这个组件**只提示迁移并可转 talents**，不是仍能在仙坊抽卡。资源导航另有寻仙令/碎片→market-gacha，可能多走一跳。|`src/components/panels/MarketPanel.tsx:77-99`、`src/components/panels/MarketPanel.tsx:136-142`、`src/components/panels/market/SeekingMarket.tsx:5-26`；`src/engine/resourceDisclosure.ts:177-188`|
|旧入口排除|HubMountain 及其 LaterDock 仍有 JSX，但 GameApp 的 MountainSlot 实挂 ImmortalMountainMap；WorldDomainHub 不是当前 WorldDomainSlot，实际用 WorldJourneys。直接访问 ?sandbox=sect-rts/v11-showcase 是 App 顶级出枝，非正常底栏流。|`src/components/hub/HubMountain.tsx:108-123`、`src/components/hub/HubMountain.tsx:947-949`、`src/components/world/WorldDomainHub.tsx:48-62`；`src/App.tsx:100-108`、`src/App.tsx:1117-1134`|

## 七、390×844 生产构建实读：头带和两个导航反例

取该 SHA **独立 git archive**，Node 24.24.0 / Vite 6.4.6 的 production `dist`；编译产物 2723 个模块。Playwright Core 1.58.2，云端 headless Chromium **158.0.8127.0**，CSS viewport 390×844、DPR 2、触控开、reduced-motion=reduce、SW 关闭。以 Playwright `route.fulfill` 从同一构建目录交付页面及静态文件，非该合成源的请求阻断。没有触碰真实用户存档。这里是**浏览器样本**，不是全关卡或物理手机验收。

**复现路径：** 将 `src/engine/saveEngine.ts:355-379` 的 `createGrandInitialState → serializeSave → parseSave` 用于 F0/R0；第二个隔离场景以 `src/test/uiAuditFixtures.ts:93-117` 的 `createUiAuditFixture('06_endgame_ascension')` 为基底，显式置 600 关模式、当世 best/peak/reward/token/manual 里程均 600、R10、小境2、轮回1、无待择命、`unlockedSystems=REALMS[10].unlocksSystems`、`activeTab='combat'`。先按源往返核对 R/F，再仅在独立浏览器上下文播种 SAVE_KEY 且将 lastSavedAt 设启动时刻。第二例是**用于放开导航的合成快照**，不是自然打到 F600 的存档。激活底栏、页签及表中指定控件，记录 `.is-five-domain[data-view]`、`[data-scene]`、`dialog[open]`；对前景该元素读 `getBoundingClientRect().top/bottom`。下列 y 区间是成功状态的 CSS 像素，不包含未完成的切换：

|已实读状态|实际可见的组件带，y 起止|额外观测|
|---|---|---|
|F0/R0 初登|H 0–72；F 72–102；无四路条；底栏 783.8–844|底栏仅 tower/cultivation；下一解锁 586.1–630.1、敌境 635.1–663.8、试演 669.8–713.8，均非紧贴顶部的第三层。按 Esc 后实读 `data-view=hub`。|
|F600/R10 演武|H 0–72；F 72–102；四路 104–138；底栏 774.6–844|下一解锁 409.7–453.7、敌境 458.7–487.4、试演 720.3–764.3。|
|坐禅；经脉|H 0–72；修行 .fd-subnav 72–117；坐禅正文境界牌 129–184；切经脉后 F 117–148|两个模式共用 activeView=meridian；坐禅无 F、经脉有 F。|
|铸剑；铭纹；器传|H 0–72，A 72–117，G 117–152，共鸣条 152–184.9，F 184.9–214.9（铭纹至 215.4），内签 216.9–272.9（铭纹 217.4–273.4）|均见 data-view=gear、data-scene=forge/refining/annals；铭纹页触发图谱后仍 `dialog[open]=0`，见 §六前缀核对。|
|星宫默认请星|H 0–72；A 72–117；F 117–153.9；星道四签 155.9–203.9；卡池条 211.9–255.9|此快照默认请星，与旧星盘默认假设不同。|
|镇世碑；山河卡页|世界王：F 0–54；令/晶带 64–160；五王轨 167–223。厅内 Esc：H 0–72＋山河头 84–164.2|厅时 `data-view=world/data-scene=combat`，有镇世碑 open dialog；按 Esc 后仍 world、dialog=0。|
|九州图→回山河|地图 `.wm-heading` 0–102，无 H；点其返回后 H 0–72＋山河头 84–164.2|两屏 data-view 都为 world；高层同 ID 不代表同一画面。|

一轮独立冷启动/探路使用过紧等待期限，部分点击/挂载超时；仅把随后确实读到目标组件及几何的结果列入此表。未将超时归因为产品缺陷或加载耗时。云机重启后原临时浏览器输出不保留；此处列的是重启前已经读取到的区间，非保存的截图或连续录像。其余场景按 §§三、四之冻结代码/样式推导，不宣称 31/31 实机通过。

## 八、复查方法、显式跳转边与缺口

复查不需要改源码或生产存档。从仓库根先 `git rev-parse HEAD HEAD:src`；结果应与首段一致。下面三条是可直接重跑的静态入口：

```sh
rg -n 'export type SystemId|export type PrimaryDomainId|export const (FIVE_DOMAIN_TABS|MOUNTAIN_BUILDINGS|DISCLOSURE_REGISTRY)' src/types/game.ts src/data/fiveDomainsContract.ts
rg -n 'const activeDomain|const isPrimaryDomainView|const showDomainChrome|useReturnPath|returnToHub|openWorld|sheetBelongsToScene|onChangeGearTab' src/App.tsx
rg -n 'navigateTo\(|followGuide\(|onEnterBuilding\(|onEnterScene\(|openSheet\(' src/components/{shell,mountain,world,panels} --glob '*.tsx' --glob '!*.test.tsx'
```

为防把“多入口”压成举例，下面另列**限定口径的完整字面导航调用点**：扫描 `src/App.tsx` 和所有非测试 `src/components/**/*.tsx` 中七个函数名 `navigateTo/navigate/navigateToGoal/onEnterScene/onJumpTo/onJump/onSelectDomain` 后接直接字符串常量。含可能仅在旧壳或特定结局下挂载的点，列出的是**代码边，不是现行入口数**。数组映射、动态表达式、sheet 字符串、引导参数对象非此口径，已另从实际渲染与门卫核对；物品详情及所有弹窗以 S2 为准。

|直接字符串目标|调用点数|逐点坐标|
|---|---:|---|
|annals|1|`src/components/hub/HubMountain.tsx:803`|
|arena|1|`src/components/world/WorldDomainHub.tsx:64`|
|cave|5|`src/components/hub/LaterDock.tsx:46`；`src/components/panels/AlchemyPanel.tsx:418`；`src/components/panels/AlchemyPanel.tsx:553`；`src/components/panels/AlchemyPanel.tsx:568`；`src/components/panels/LawsPanel.tsx:90`|
|combat|10|`src/App.tsx:1042`；`src/components/hub/LaterDock.tsx:36`；`src/components/onboarding/ActiveInvitation.tsx:82`；`src/components/onboarding/StrongTutorialOverlay.tsx:302`；`src/components/onboarding/StrongTutorialOverlay.tsx:305`；`src/components/onboarding/StrongTutorialOverlay.tsx:310`；`src/components/panels/ClonePanel.tsx:151`；`src/components/panels/LawsPanel.tsx:89`；`src/components/panels/market/CommonMarket.tsx:272`；`src/components/panels/star/StarCallAltar.tsx:539`|
|forge|2|`src/components/hub/HubMountain.tsx:777`；`src/components/relic/Stage.tsx:611`|
|gear|11|`src/components/hub/LaterDock.tsx:30`；`src/components/modals/TribulationModal.tsx:123`；`src/components/onboarding/ActiveInvitation.tsx:84`；`src/components/onboarding/StrongTutorialOverlay.tsx:301`；`src/components/onboarding/StrongTutorialOverlay.tsx:303`；`src/components/onboarding/StrongTutorialOverlay.tsx:304`；`src/components/onboarding/StrongTutorialOverlay.tsx:372`；`src/components/panels/CombatPanel.tsx:357`；`src/components/panels/prestige/FerryPapers.tsx:41`；`src/components/panels/tower/TowerOverlay.tsx:139`；`src/components/panels/tower/TowerOverlay.tsx:322`|
|hub|1|`src/components/onboarding/StrongTutorialOverlay.tsx:300`|
|laws|1|`src/components/panels/TalentsPanel.tsx:197`|
|meridian|4|`src/components/hub/HubMountain.tsx:362`；`src/components/hub/HubMountain.tsx:761`；`src/components/panels/tower/TowerThreshold.tsx:289`；`src/components/panels/tower/TowerThreshold.tsx:370`|
|prestige|5|`src/components/artifacts/RebirthGateCard.tsx:47`；`src/components/hub/HubMountain.tsx:650`；`src/components/panels/tower/TowerOverlay.tsx:230`；`src/components/panels/tower/TowerThreshold.tsx:128`；`src/components/world/WorldDomainHub.tsx:81`|
|refining|3|`src/components/hub/HubMountain.tsx:790`；`src/components/panels/GearPanel.tsx:387`；`src/components/panels/GearPanel.tsx:590`|
|school|2|`src/components/panels/SectPanel.tsx:311`；`src/components/world/WorldDomainHub.tsx:73`|
|talents|6|`src/components/hub/HubMountain.tsx:204`；`src/components/panels/CombatPanel.tsx:373`；`src/components/panels/LawsPanel.tsx:156`；`src/components/panels/market/SeekingMarket.tsx:18`；`src/components/panels/tower/TowerPreparation.tsx:312`；`src/components/panels/tower/TowerPreparation.tsx:329`|
|world_boss|1|`src/components/playerLoop/DailyRoutineBar.tsx:87`|

以上 53 个字面调用点、14 种字面目标，不将旧 HubMountain/LaterDock/WorldDomainHub 的出现次数当作当前屏热度。

**结论边界。** 能定位不同的锁态、前缀、重复入口与返回目的地；没有不依赖状态且穷尽全操作的“不可退出循环”实证。层数只对应所列分支；离线报告/新邀请/试演/多类战斗/首轮飞升会改变前景。没有用合成后期档证明真实自然获取速度、点击概率、实际阅读时长或玩家感受。
