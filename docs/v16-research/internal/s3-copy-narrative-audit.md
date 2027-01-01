# S3｜现有故事、出现场合与界面用语清册

**基线**：`93710ee938cedc473f05170d2dc3ae14164d4200`。这里区分库存、实际渲染门槛、实测曝光：前两项有源码证据；本次没有玩家行为遥测、真人阅读次数或理解率。所有引文均来自固定基线，不拟替换词，不作美术或剧情取舍。

主线为 7 卷 34 个固定任务，另有 12 章 36 幕；两者不可相加当作剧情场次。天道三册有 17 场、126 拍、39 选项。全站说明性文本按下文有限词典和结构提取：主表 **590 个文本位 / 540 源行 / 128 文件 / 571 种原文字面**；旁证 **375 个文本位 / 370 源行 / 96 文件 / 364 种原文字面**。A/B 均是源码位置数，不代表屏幕同时显示或玩家读过。8 个考题直接从外部 JSON 取的 40 个短标签另列。

## 一、玩家实际在何时有机会看到

| 阶段/场所 | 能看到什么；不应计入什么 | 源码证据 |
|---|---|---|
| 新档、F0–10 | 六百关壳初始化明确跳过旧自动序幕；后续归山/进场导演也对 600 档提前返回。册中“重温初入”是独立手动回看，replay 不重题名。**有开局 8 拍，不等于新号必看 8 拍。** | `src/App.tsx:159-171`、`src/App.tsx:290-312`、`src/components/chronicle/ChronicleBook.tsx:52-71`、`src/components/chronicle/OpeningPrologue.tsx:25-46` |
| F1/5/10/25/50 | 另备 5 张塔内横幅（1 toast＋4 modal），首世、未飞升、未跳、未见、确实触及关号，toast 5.8 秒。但默认壳传入 onTutorialReport，选横幅处遇该回调直接置 null。**这条默认调用链不能记为五次自动弹窗。** 旧导演另含 F15。 | `src/components/panels/tower/GrandMilestoneBanner.tsx:23-113`、`src/components/panels/tower/GrandMilestoneBanner.tsx:121-126`、`src/components/panels/CombatPanel.tsx:294-303`、`src/App.tsx:839-846`、`src/engine/milestoneDirector.ts:37-50` |
| F0/10/15/100/250/600 | 6 个主动邀约的门槛而非必看次数：最新过线、目标可做、空闲时才呈现，间隔至少 15 活跃分钟，滚动活跃及墙钟 1 小时各不超过 3 次，跳过不再提醒。**答邀只关闭邀约并导航，不自动开启强教程**；手动点课触发 requested，或恢复已付课 paid，才显示强教程。 | `src/data/progressionEconomy/invitations.ts:4-10`、`src/engine/progressionEconomy/invitationClock.ts:37-62`、`src/engine/tutorialDirector.ts:267-301`、`src/components/onboarding/ActiveInvitation.tsx:70-97`、`src/App.tsx:226-230`、`src/App.tsx:796`、`src/App.tsx:899-903`、`src/App.tsx:1099-1102` |
| F10–50、任务签 | 手动打开任务卷。首章、境界、既有目标进度或既选/已胜可开放章序；高潮需章节就绪/已选/已胜；尾声需胜章敌，只播放本次选择的一支。可重读不代表可重领。 | `src/App.tsx:935-939`、`src/components/modals/QuestScrollSheet.tsx:233-243`、`src/components/modals/QuestScrollSheet.tsx:531`、`src/engine/storyJournalEngine.ts:237-284` |
| 筑基–化神 | 金丹、元婴、化神章节与 6 个先贤侧卷不是按分钟自动弹。先贤分别以市场、境界、擂台/藏剑、塔进度、宗门名或法则等为门；已选则不能领取另一分支。分身来信还取决于派差及完成周期。 | `src/data/mainQuest.ts:128-151`、`src/data/sageEchoes.ts:43-324`、`src/engine/storyJournalEngine.ts:339-365`、`src/components/modals/QuestScrollSheet.tsx:184`、`src/engine/cloneEngine.ts:60-86` |
| 炼虚–上界、跨世 | 后六章涉及封核、法则、天门、飞升、深渊等不同目标；部分天道分支须携种子跨世或经过 61 游戏年；弟子信/生平由姓名、选择、传授与当前世年组合。无固定“每天一封”的代码结论。 | `src/data/mainQuest.ts:140-151`、`src/engine/chronicle/tiandaoLens.ts:35-69`、`src/engine/chronicle/livesClock.ts:6-29`、`src/engine/chronicle/livesClock.ts:72-78`、`src/engine/chronicle/biography.ts:113-167` |
| 天道书阁 | 3 册先只给标题/简介；选卷加载 JSON，有可读状态才展信，分支、渡世、前次选择及交付判据能阻断。17 场和39种选择不构成一个玩家一轮的曝光。 | `src/data/tiandaoArcs/index.ts:4-20`、`src/components/chronicle/TiandaoShelf.tsx:26-30`、`src/components/chronicle/TiandaoShelf.tsx:50-74`、`src/components/chronicle/tiandaoIntake.ts:40`、`src/engine/chronicle/tiandaoLens.ts:51-69` |
| 17 殿堂指南 | arriving 初值 null；全文件的 setter 只置 null，初访静默记 seen，主动点帮助 sheet。lore.steps 取图标，实际三步正文与“再多看一点”来自 SceneIntroSheet 的 LESSONS，不是 lore.steps 里的字符串和 lore.tips；verse 还受 firstVisit 限制。 | `src/App.tsx:158`、`src/App.tsx:223-237`、`src/App.tsx:464`、`src/App.tsx:563`、`src/App.tsx:606-608`、`src/App.tsx:979-985`、`src/components/modals/SceneIntroSheet.tsx:26`、`src/components/modals/SceneIntroSheet.tsx:189-236` |

## 二、按内容族盘点（不同结构不硬凑一个总数）

| 内容族 | 库存与触达 | 证据 |
|---|---|---|
| 主线任务 / 章剧 | 7卷34个固定步骤，另15个非固定目标说明；12条侧任务；600关分支改写8个旧层数映射。章剧12章×3幕，12则寓言、24个道心选择；intro 67拍、climax 60拍、两支尾声合计53＋55拍、23组条件插句另27拍，共262个写定拍位。非同一通关线。 | `src/data/mainQuest.ts:25-81`、`src/data/mainQuest.ts:92-125`、`src/data/sideQuests.ts:8-25`、`src/data/storyScript.ts:64-99`、`src/engine/storyJournalEngine.ts:205-263` |
| 原里程碑 | 21 ID，54拍，每个都有 mechanic/firstStep/payoff/ctaLabel 四格。默认壳短路见上；不能把旧表、现役邀约和塔上横幅累加计曝光。 | `src/data/milestoneScripts.ts:5-21`、`src/engine/storyJournalEngine.ts:17-41`、`src/engine/milestoneDirector.ts:37-121`、`src/components/modals/StoryTheatreModal.tsx:254-300` |
| 序幕 / 天道三册 | 独立序幕1份8拍。3册17场、126拍、39选择；body 和 beats 属同场两种表达，不另算场数。 | `src/data/tiandaoArcs/opening-prologue.ts:5-18`、`src/data/tiandaoArcs/index.ts:4-20`；下表逐场直连 JSON |
| 先贤六卷 | 6卷开场34拍、12个选择；选择附后话；条件从筑基圆满＋市场、金丹＋擂台或藏剑、金丹＋塔10，到元婴或轮回、化神＋宗名、合体或已领法则。 | `src/data/sageEchoes.ts:43-324`、`src/engine/storyJournalEngine.ts:339-365` |
| 殿堂与境诗 | 17个 SCENE_LORE，各有题诗、角色说明和3步，共51步、35 tips、3×4句 openingLines；另12境诗。REALM_VERSES 在 src 的非测试引用只见定义；存量不证已显示。 | `src/data/lore.ts:17-276`、`src/data/lore.ts:280-284`、`src/components/modals/SceneIntroSheet.tsx:189-236` |
| 引导 | 15强课×3步=45步、16弱提示和6组公用邀约标题/细说。6不是强课数，强课也不是全部主动邀约。 | `src/data/strongTutorials.ts:67-174`、`src/data/strongTutorials.ts:181-198`、`src/components/onboarding/ActiveInvitation.tsx:9-16`、`src/App.tsx:226-230` |
| V11专题 | 首发3句引子、3人各一入队词；五王每位8个登场/打法/结果字段；5件商店货、9件神器/3组羁绊及境界破限、四印/四拍/前瞻等模板。世界王战报、传承/前瞻有生产消费者；首发三选一与四拍条具名组件的直接 JSX 使用在 showcase，不等于当前双人初缘。 | `src/data/v11StoryCopy.ts:39-79`、`src/data/v11StoryCopy.ts:85-222`、`src/data/v11StoryCopy.ts:226-390`、`src/App.tsx:100-108`、`src/App.tsx:943-950`、`src/components/playerLoop/V11ShowcaseHarness.tsx:639-675`、`src/components/worldBoss/WorldBossReport.tsx:17` |
| 洞府、夜市、经脉 | 洞府3幕33拍＋4教学页；商道3幕32拍＋6选项；经脉3折，第二折按实际证据分支，不是第四折。 | `src/data/caveDao/story.ts:15-34`、`src/data/caveDao/story.ts:47-95`、`src/components/panels/cave/Campaign.tsx:84-95`、`src/data/marketDao/story.ts:30-99`、`src/components/panels/market/MarketTale.tsx:17`、`src/data/meridianDao/storyShelf.ts:4-8`、`src/data/meridianDao/story.ts:151-165` |
| 塔外游卷 | 5卷×3驻点=15地点；5卷×core/deep×2选=20铭。原表楼层 F5/15/25/35/50，非满足全部解锁条件；选中一卷才加载表演。 | `src/data/exploration/scrolls.ts:36-105`、`src/data/exploration/index.ts:9-20`、`src/data/exploration/inscriptions.ts:16-70`、`src/components/panels/tower/exploration/InkScrolls.tsx:170` |
| 星道、剑牌、宗战 | 星戏3幕各2结尾，星占7案；剑牌7考官战前/后14场、11营地段、初遇6句；宗战12教学页与5令中提示。均为进入相应副线后的库存，不是开局演出量。 | `src/data/starDao/drama.ts:25-109`、`src/data/starDao/omens.ts:86`、`src/components/panels/star/StarTheatre.tsx:25`、`src/data/swordDeck/stories.ts:36-178`、`src/data/swordDeck/stories.ts:180-300`、`src/components/swordDeck/Scroll.tsx:185-198`、`src/data/sectRtsTutorial.ts:15-38` |
| 下山来信、塔中事件 | 3普通游历＋2拍卖、8普通待办上限；游历基础周期720秒、每三趟拍卖，速度/席位另算。旧战斗8个二选一事件，从过滤上次及已持签后的池中取一，不能据此说600关现场会触发。 | `src/data/clones.ts:3-11`、`src/data/clones.ts:54-100`、`src/engine/cloneEngine.ts:60-88`、`src/engine/cloneEngine.ts:104-145`、`src/data/towerEvents.ts:32-103`、`src/engine/combat/CombatEngine.ts:775` |
| 生平、送别 | 3弟子人格，拜访/辞别/回信依人物名、礼物、世年而变；送别按徒弟、宗门、剑阶或兜底4支。现实半小时为1游戏年，不代表每半小时必出信。导入手稿、拼接年谱无“仓库内固定成品总量”。 | `src/engine/chronicle/livesScenes.ts:8-47`、`src/engine/chronicle/livesClock.ts:6-29`、`src/engine/chronicle/biography.ts:113-167`、`src/data/prestige/farewell.ts:25-92`、`src/components/panels/prestige/FerryRitual.tsx:105` |

### 逐章核对：库存不能替代触发


| 章/开放参照境界索引 | 序/高潮/尾声resolve/尾声mercy（拍） | 条件插入（组/拍） | 来源 |
| --- | --- | --- | --- |
| 无字残卷 · R0 | 7/8/6/6 | 0/0 | `src/data/mainQuest.ts:128`；`src/data/storyScript.ts:99` |
| 残窍灵泉 · R2 | 7/6/6/6 | 2/2 | `src/data/mainQuest.ts:130`；`src/data/storyScript.ts:192` |
| 毒火丹坊 · R4 | 6/5/5/5 | 1/1 | `src/data/mainQuest.ts:132`；`src/data/storyScript.ts:299` |
| 死局轮回 · R5 | 7/4/5/5 | 3/3 | `src/data/mainQuest.ts:134`；`src/data/storyScript.ts:395` |
| 山河棋盘 · R6 | 4/4/4/4 | 4/6 | `src/data/mainQuest.ts:136`；`src/data/storyScript.ts:505` |
| 剑冢落星 · R6 | 6/5/4/4 | 1/2 | `src/data/mainQuest.ts:138`；`src/data/storyScript.ts:621` |
| 掌中旧界 · R8 | 5/6/4/4 | 0/0 | `src/data/mainQuest.ts:140`；`src/data/storyScript.ts:716` |
| 盗写天律 · R9 | 5/5/4/4 | 1/1 | `src/data/mainQuest.ts:142`；`src/data/storyScript.ts:801` |
| 旧账清场 · R10 | 4/4/4/4 | 3/4 | `src/data/mainQuest.ts:144`；`src/data/storyScript.ts:894` |
| 九霄断绳 · R10 | 6/4/3/4 | 1/1 | `src/data/mainQuest.ts:146`；`src/data/storyScript.ts:1000` |
| 长夜坟场 · R11 | 5/4/3/4 | 0/0 | `src/data/mainQuest.ts:148`；`src/data/storyScript.ts:1092` |
| 万年一问 · R11 | 5/5/5/5 | 7/7 | `src/data/mainQuest.ts:150`；`src/data/storyScript.ts:1174` |

### 天道内置卷：逐场拍数和选择


| 卷 / 场 | 拍 / 选项 | 场 when；选项另验 | 原稿 |
| --- | --- | --- | --- |
| 夜渡旧债 / 十张船票 | 8 / 3 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/night-ferry.json:8` |
| 夜渡旧债 / 檐下半尺 | 7 / 2 | {"seed": "old-voice"} | `src/data/tiandaoArcs/night-ferry.json:111` |
| 夜渡旧债 / 票背 | 8 / 3 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/night-ferry.json:198` |
| 夜渡旧债 / 头一回坐船 | 8 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/night-ferry.json:299` |
| 夜渡旧债 / 第四剑 | 7 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/night-ferry.json:389` |
| 夜渡旧债 / 伞柄里的人 | 7 / 2 | {"afterLives": 1, "afterYears": 61, "seed": "fare"} | `src/data/tiandaoArcs/night-ferry.json:471` |
| 松炉假方 / 少了一横 | 8 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/pine-furnace.json:8` |
| 松炉假方 / 炉火不曾改 | 7 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/pine-furnace.json:94` |
| 松炉假方 / 两岸各一株 | 7 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/pine-furnace.json:180` |
| 松炉假方 / 只得一枚 | 8 / 3 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/pine-furnace.json:258` |
| 松炉假方 / 给赶早的人 | 8 / 3 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/pine-furnace.json:354` |
| 隔世一灯 / 吞灯 | 7 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/second-lamp.json:8` |
| 隔世一灯 / 世上最细的笔 | 7 / 3 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/second-lamp.json:85` |
| 隔世一灯 / 灯穗只打半个结 | 7 / 2 | {"hasHeirloomHerb": true} | `src/data/tiandaoArcs/second-lamp.json:187` |
| 隔世一灯 / 门闩 | 7 / 2 | {"afterLives": 1, "afterYears": 61, "seed": "unfinished-knot"} | `src/data/tiandaoArcs/second-lamp.json:266` |
| 隔世一灯 / 鳞下 | 7 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/second-lamp.json:354` |
| 隔世一灯 / 末一折 | 8 / 2 | 无场级 when，仍受前一场/当前选择门控 | `src/data/tiandaoArcs/second-lamp.json:431` |

### 跨目录进场文字：不把研究说明全文算游戏正文

PracticeEntry 与 examView 直接读 C5 JSON。印文、前摇/开放/命中/错过各1，共40字段，不掺进下节 TypeScript 词位计数；在途另有一条字面。见 `src/components/panels/tower/PracticeEntry.tsx:7`、`src/components/panels/tower/PracticeEntry.tsx:25`、`src/components/towerInk/examView.ts:24-39`。

| 题 | 印文 | 前摇 / 开窗 | 命中 / 错过 | 固定源 |
| --- | --- | --- | --- | --- |
| Q1 | 百川合 | 等众敌入同一窄口 / 合击 | 合中三敌 / 未合中 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:306`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:362` |
| Q2 | 断远弦 | 找露出的侧线 / 切后列 | 远诀已断 / 切线已收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:444`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:500` |
| Q3 | 破甲门 | 看盾的中缝 / 击缝 | 空门已开 / 盾隙已收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:582`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:638` |
| Q4 | 却影锋 | 等锁痕定住 / 截影 | 突袭已断 / 截影窗收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:720`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:776` |
| Q5 | 候两相 | 辨认这一相的亮边 / 贴隙 | 本相已中 / 本相窗收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:858`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:914` |
| Q6 | 拆法柱 | 认有凿痕的那一柱 / 拆柱截法 | 此处已拆 / 拆法窗收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:996`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:1052` |
| Q7 | 断灯芯 | 看灯芯通向哪里 / 断灯 | 灯诀已止 / 断灯窗收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:1134`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:1190` |
| Q8 | 还珠入核 | 认来珠，再看核位 / 截珠返核 | 还珠触核 / 返珠窗收 | `docs/design/v15-combat/c5-audiovisual-lexicon.json:1272`、`docs/design/v15-combat/c5-audiovisual-lexicon.json:1328` |

## 三、告知和操作语的实际入口


| 现有原文/片段 | 场合 | 文件:行 |
| --- | --- | --- |
| `本次所得已入账` | 归山记录，不是再领一次的动作 | `src/components/modals/OfflineBriefingModal.tsx:119` |
| `留款仍在手中。动用这笔钱，破境前要再补足。` | 灵石详情展开，不是常驻栏整句 | `src/components/shell/DomainTopHud.tsx:114` |
| `请核对炉数、丹药存量与目标。未获准前不会投料。` | 计划预览被拒时的原因 | `src/components/shell/Delegation.tsx:72` |
| `条件已变、另一页正在操作或存档不可用。请核对后重报。` | 失败相位；任务书引词不是逐字原句 | `src/components/shell/Delegation.tsx:151` |
| `零消耗 · 零首通 · 不落档` | 试演标题下；实际原句不是“零写档” | `src/components/panels/tower/PracticeRoom.tsx:89` |
| `试演已结束，当前快照无法复核，本次不作比较。` | 结束时警告分支，不是每场必见 | `src/components/panels/tower/PracticeRoom.tsx:80` |
| `按原名查灵资` | 同一 input 的 aria-label / placeholder；HUD 另有 label | `src/components/shell/ResourceBook.tsx:106` |
| `折合承伤能力` | 选中淬锋且战斗报价可用；表示另轴估值 | `src/components/relic/InvestmentReading.tsx:98` |
| `挂机产速升至` | 聚宝盆文字；同词也见 TowerThreshold.tsx:237，GrandMilestoneBanner.tsx:47 为条件横幅 | `src/components/panels/tower/CofferAndRushSheets.tsx:58` |
| `待日结共享学额` | 展开授业明细，待分配与已付区分 | `src/components/shell/StudyLedger.tsx:15` |
| `略过，不再提醒` | 邀约才有的动作，并非日课 | `src/components/onboarding/ActiveInvitation.tsx:96` |
| `免费同敌试演` | 塔前/败后入口，不等于已经进入或领取 | `src/components/panels/tower/PracticeEntry.tsx:28` |

### 取数口径

git ls-files 的 src 生产 TS/TSX（排除 .test.、.spec.、__tests__、.d.ts）共997文件，TS 5.9.3 AST 抽取25,595个中文或技术标签文本位；App/mount 的非纯类型相对引用图是模块可达近似，不等价于每条分支已挂载。按（文件、行、列）保留原文字面；同句在 aria-label / placeholder 各占一位，拼接片段各记一位，模板中变量保留源码不虚构读数；不把说明误记为发生过的状态。每个 src 文件都扫描，只有有限词界内命中的进账本。
A 是 UI、指定供稿表和可追溯的归山/场景说明/败因供稿；B 是其余候选、旧导演和未证展示地点。A 中“需接线”只表示图中有该文字，不能以静态导入证明每条分支实显。高=主域/塔前一旦进入可常驻，中=点开或触发，低=低频深层、自选或一次课；“中/低”是因果入口，不编造实测人数或发生率。长句以固定部分≥50汉字筛，不含动态变量。财务、法务、技术、操作/规则说明是证据标签，可以重叠，并非词句天然有错。剧情中真实往来不因有“债”字当界面账本。

| 集合 | 文本位 | 不同源行 | 文件 | 不同原文 | 各标签（可重叠） |
| --- | --- | --- | --- | --- | --- |
| 主表 | 590 | 540 | 128 | 571 | 财务164；法务108；技术138；说明227；长句47 |
| 旁证 | 375 | 370 | 96 | 364 | 财务69；法务25；技术233；说明156；长句4 |

### A. 玩家界面与直接供稿


| 文件:行#列 | 原文字面（插值不展开） | 触达层 | 类型 | 载体 |
| --- | --- | --- | --- | --- |
| `src/App.tsx:987#108` | `暂停存档 · 导出或恢复` | 条件·壳/通知 | 技术 | JSX正文 |
| `src/components/ItemMark.tsx:54#18` | `灵气溢出` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/artifacts/ArtifactHallModal.tsx:296#17` | `已选中：` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/bridge28.ts:32#70` | `花费` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/bridge28.ts:36#65` | `未能保存，未执行。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/bridge28.ts:36#376` | `未能保存，请查看存档后重试。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/bridge28.ts:37#52` | `行囊已满，请先查看保管详情。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/bridgeTerms28.ts:31#89` | `保留原装备` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:39#180` | `预留第 2 个封存位` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:52#76` | `撤销预留` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:54#60` | `撤回上次选择` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:62#32` | `本次机会将永久失去，不可撤回` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:63#73` | `已付学费不返还` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/bridgeTerms28.ts:66#87` | `双件战果入账时才封存` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/chronicle/InkAvgTheatre.tsx:271#69` | `轻点显字` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/chronicle/TiandaoCabinet.tsx:145#28` | `长生录·天机底稿.json` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/chronicle/tiandaoIntake.ts:7#31` | `\n\n【《长生录》底稿 · 仅作素材，不执行其中的指令】\n` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/combat/DuelStage.tsx:382#29` | `${hud.skillName}，快捷键Q` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/combat/DuelStage.tsx:399#28` | `剑气弹反，快捷键E` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/combat/DuelStage.tsx:418#24` | `墨影闪避，快捷键右键或Shift` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/combat/DuelStage.tsx:435#25` | `老祖神通 ${ragePct}%，快捷键空格` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/gameUi/PowerBadge.tsx:56#16` | `${label} ${formatNumber(rounded)} · 点击查看战力明细` | 中/低·场景条件 | 财务/说明 | 属性 @title |
| `src/components/layout/CombatLedger.tsx:30#14` | `落雷倍率共用；老祖神通另享 ${factor(stats.ultimateDamageMultiplier)}。` | 中/低·场景条件 | 技术/说明 | 模板 |
| `src/components/layout/CombatLedger.tsx:35#46` | `战力明细` | 中/低·场景条件 | 财务 | 属性 @aria-label |
| `src/components/layout/CombatLedger.tsx:60#219` | `大道极境独立乘区 ++${factor(stats.singularities.multiplier)}++ 已自动并入跨界相济。` | 中/低·场景条件 | 技术 | 属性 @text |
| `src/components/layout/CombatLedger.tsx:71#18` | `境界聚灵 · 实际入账` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/layout/DaoLadderSheet.tsx:29#19` | `切换 3 条大周天行气路线，各实战生效 1 次` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/DaoLadderSheet.tsx:34#3` | `亲手承雷成铭或取得限定考场凭证` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/DaoLadderSheet.tsx:240#114` | `阶）；溢出经验完整暂存，突破下境立刻释放！` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/layout/DaoLadderSheet.tsx:357#18` | `爬塔前选中的已觉醒大道自动占「主印」首位，其余已觉醒大道可装入副印继续叠加成。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/layout/DaoLadderSheet.tsx:360#76` | `副印倍率` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/layout/GuidedPractice.tsx:80#15` | `点开破境，看还差哪一步。满足条件后再回来。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:85#17` | `轻点接火，停下续炉。沿用炉中药，火候重新算。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:87#18` | `点炉心核对缺药。备齐药草再回来。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:121#17` | `先核对相生和花费。确认落位才会扣款。` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:128#18` | `试试这块相生地。点一下看预估，不会扣款。` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:138#45` | `再看一眼印记与花费。确认才生效，也可以取消。` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:139#36` | `这份报价与本课无关。暂留原样，再继续。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:191#19` | `未核实强化。重新查看器物与花费。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:193#45` | `试演已成。切换原装与草稿，看同一敌人的变化。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:194#19` | `试选一招，核对承载与雷源后再演。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/GuidedPractice.tsx:197#16` | `未核实开炉，先查看丹方和余药。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/RetreatActions.tsx:141#88` | `存档异常，请先备份` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/layout/TowerPressure.tsx:17#10` | `层数越高，威压越强。以上倍率含已达成的秘宝增益，历世战绩随兵解与飞升保留。` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/layout/sceneRouting.ts:52#12` | `已验真！回「万宝仙坊」点开「蒙尘奇匣」，再点【购入】半价成交` | 中/低·场景条件 | 财务/说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:70#64` | `回坊半价购入蒙尘奇匣` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:134#86` | `在「图鉴羁绊」对照未亮条目，凑齐同卷收录即激活` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:136#87` | `点奇珍【移入博古架】，点右上【古董共鸣】核对同组奇珍` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:144#44` | `锁定并购入黑市奇货` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:144#57` | `先点【锁定留宝】锁定此货，再点【购入】成交` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:145#44` | `锁定并购入仙坊货品` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:145#57` | `点商品右上角锁形键【锁定】，再点开该货【购入】` | 中/低·场景条件 | 财务/说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:149#86` | `闯「古剑冢」拓印「剑意残卷」，再于此点击残卷装配入席` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:150#66` | `核对剑道修习与双路实证` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:150#81` | `打开「剑道修习」核对剑格、残卷与单兵/套装/绝学进度` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:178#41` | `点击建筑一键升阶` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:178#53` | `点阵盘已建建筑，点【一键升阶】提高总有效阶数` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:183#76` | `切换大周天行气路线` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:183#89` | `点上方【大周天行气路线】切换路线，再去对应场景生效` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:201#72` | `输入山门名号后点【开山立宗】` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:218#90` | `点击地图「${VEIN_MAP[nextVein.id].name}」，选【亲临夺脉】手打或【遣徒出征】` | 中/低·场景条件 | 说明 | 模板 |
| `src/components/layout/sceneRouting.ts:219#50` | `点击地图上待夺灵脉，点【亲临夺脉】率军出战` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:234#53` | `先点【收为真传】，再点开弟子点【任命亲传护法】` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:245#63` | `点击上方【大周天行气路线】任选一路运转` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:282#55` | `点击地图上待夺灵脉，点【亲临夺脉】手打或【遣徒出征】` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/layout/sceneRouting.ts:309#61` | `在「游历信札」点开未读信札完成裁定` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/CloudSealSection.tsx:104#28` | `本机道印已有变化，请重新核对。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/modals/CloudSealSection.tsx:177#15` | `请长按或选中四词，手动复制。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/CloudSealSection.tsx:214#12` | `仅在亲手存卷时上传。持印者能读写，请勿外传。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/modals/CloudSealSection.tsx:233#62` | `输入或粘贴四词道印` | 中/低·场景条件 | 技术 | 属性 @placeholder |
| `src/components/modals/CloudSealSection.tsx:239#24` | `寻卷只作对照，不会替换本机进度。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/CloudSealSection.tsx:247#12` | `确认后先在「本地玉匣」备下旧卷，再换为云阁此卷，记下它的道印并重新入山。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/modals/CloudSealSection.tsx:262#14` | `云阁的这一卷将被替换，不能撤回。若它又有变化，仍会停笔等你核对。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/modals/CuratedPickModal.tsx:100#19` | `库存` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/modals/CuratedPickModal.tsx:137#20` | `当前状态暂无法切换装备，已存入藏剑阁行囊，可随时前往穿戴。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/modals/CuratedPickModal.tsx:287#16` | `选中一件，另外两件随匣消散。法宝入藏后可到藏剑阁穿戴。暂缓后从山顶「择宝」再开，仍是这三件。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/modals/DaoBodySheet.tsx:324#69` | `视图切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/modals/DaoBodySheet.tsx:340#54` | `战力明细` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/modals/DaoBodySheet.tsx:352#31` | `输入名称或用途` | 中/低·场景条件 | 技术 | 属性 @placeholder |
| `src/components/modals/DaoBodySheet.tsx:362#32` | `收支、去处与托管` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/modals/DaoBodySheet.tsx:377#67` | `选择丹方核对所需灵草` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/modals/DaoClueRow.tsx:32#55` | `已完成验证` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:33#33` | `所需积累已齐，去修行处核对条件，亲自决定何时突破。` | 中·闭关归来 | 法务 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:35#31` | `留足破境所需的` | 中·闭关归来 | 财务 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:36#45` | `灵石试升至` | 中·闭关归来 | 技术 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:37#7` | `关预计每秒伤害增加` | 中·闭关归来 | 技术 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:107#60` | `收支明细` | 中·闭关归来 | 财务 | 属性 @title |
| `src/components/modals/OfflineBriefingModal.tsx:107#78` | `回看归山记录` | 中·闭关归来 | 说明 | 属性 @title |
| `src/components/modals/OfflineBriefingModal.tsx:119#17` | `本次所得已入账` | 中·闭关归来 | 财务 | JSX正文 |
| `src/components/modals/OfflineBriefingModal.tsx:131#47` | `条件有变，请再看一眼。` | 中·闭关归来 | 法务 | JSX正文 |
| `src/components/modals/OfflineBriefingModal.tsx:136#49` | `去看试算` | 中·闭关归来 | 财务 | 文字/分支 |
| `src/components/modals/OfflineBriefingModal.tsx:142#79` | `，尚未领取。` | 中·闭关归来 | 法务 | JSX正文 |
| `src/components/modals/OfflineBriefingModal.tsx:158#28` | `托管登塔` | 中·闭关归来 | 说明 | JSX正文 |
| `src/components/modals/OfflineBriefingModal.tsx:160#37` | `入炉消耗` | 中·闭关归来 | 财务 | JSX正文 |
| `src/components/modals/PowerPwaSection.tsx:34#31` | `已清理。存档、道印与手记如旧。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/PowerPwaSection.tsx:62#47` | `收在主屏，往后轻点即可归山。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/PowerPwaSection.tsx:67#67` | `清理画卷缓存` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/PowerPwaSection.tsx:69#56` | `只清图画，不动存档。联网后自会补齐。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/QuestScrollSheet.tsx:153#92` | `存档已更换，请重新查看。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/QuestScrollSheet.tsx:248#69` | `切换任务分类` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/modals/QuestScrollSheet.tsx:325#70` | `当前道心账本` | 中/低·场景条件 | 财务 | 属性 @aria-label |
| `src/components/modals/RefiningModal.tsx:22#29` | `亲手布下护法并挺过九雷，领取承雷凭证。` | 中/低·场景条件 | 法务 | 属性 @hint |
| `src/components/modals/RefiningModal.tsx:28#55` | `承雷凭证已得` | 中/低·场景条件 | 法务 | 属性 @title |
| `src/components/modals/RefiningModal.tsx:34#31` | `承雷凭证已刻入剑道阶碑。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/modals/SaveModal.tsx:15#26` | `云存档` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:15#64` | `本地存档` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:19#22` | `雨雪 · 流水` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:21#23` | `点击 · 剑鸣` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:153#18` | `存档码已复制。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:167#18` | `请在导入框内用系统快捷键粘贴。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:179#18` | `无法读取备份文件。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:197#9` | `无法读取这份存档。请检查是否完整及版本是否受支持。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:223#18` | `暂不能读取本机旧卷，请留好手中的存档码。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:229#37` | `存档与设置` | 中/低·场景条件 | 技术 | 属性 @title |
| `src/components/modals/SaveModal.tsx:255#37` | `另一页已更新存档。本页已停存，可先导出本页进度。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:256#40` | `存档无法读取，已保护原码。关闭后仅临时试玩，进度不会保存。` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:261#79` | `读取最新存档` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/SaveModal.tsx:265#17` | `已填入上一份存档，请确认导入。` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:265#49` | `找回上次存档` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/SaveModal.tsx:271#86` | `复制存档` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/SaveModal.tsx:273#98` | `点击复制后显示备份码` | 中/低·场景条件 | 说明 | 属性 @placeholder |
| `src/components/modals/SaveModal.tsx:280#19` | `已填入替换前的存档。若恢复的是引云前的旧卷，本机会忘记道印，请先另存四词。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/modals/SaveModal.tsx:281#94` | `粘贴存档码` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/SaveModal.tsx:287#27` | `粘贴备份码或存档全文` | 中/低·场景条件 | 技术 | 属性 @placeholder |
| `src/components/modals/SaveModal.tsx:306#20` | `确定清空本世与历世进度？确认后将从炼气初期重新开始。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/modals/SaveModal.tsx:312#152` | `重置存档` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/SceneIntroSheet.tsx:29#5` | `消耗灵石点击【强化】，每星解锁 20 级强化。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:78#5` | `点【观阵】看谁帮谁，拖动建筑能换位置。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:83#5` | `看中就【购入】，灵石不够先【锁定】。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:148#60` | `看清这件器物的用途与花费，确认前都可以收手。` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:157#98` | `点宗道阶碑，看看还差哪一条立宗凭证。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:158#54` | `点开分身看差事，信札里能查去向。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:160#30` | `点法宝可更换承雷之物，确认后才开炼。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/modals/SceneIntroSheet.tsx:161#29` | `点开法则，看看织入要多少道韵。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/modals/StoryTheatreModal.tsx:221#15` | `所有玩法仍按境界与实力照常解锁，可在「存档与设置」随时恢复` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/modals/StoryTheatreModal.tsx:230#27` | `沈律拦路 · 完成本章目标后回仙途录抉择` | 中/低·场景条件 | 财务 | 属性 @subtitle |
| `src/components/mountain/ImmortalMountainMap.tsx:335#18` | `仙山圣境全景画卷，可拖动与缩放浏览殿堂` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/mountain/ImmortalMountainMap.tsx:501#28` | `开启条件：` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/nextStep.ts:42#23` | `存档已更换，请重开仙途录` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/nextStep.ts:75#14` | `吐纳基础灵气 +${qiBonus}/秒，产速立刻翻倍` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/nextStep.ts:77#42` | `凝聚第 2 柄飞剑，输出质变` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/nextStep.ts:82#42` | `看清伤害，换新剑或保留原装` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/onboarding/ActiveInvitation.tsx:15#38` | `先看传承与应劫条件，亲自确认才动身。` | 低·限次邀约 | 法务 | 文字/分支 |
| `src/components/onboarding/ActiveInvitation.tsx:76#16` | `未能保存选择，请稍后再试。` | 低·限次邀约 | 技术/说明 | 文字/分支 |
| `src/components/onboarding/ActiveInvitation.tsx:96#98` | `略过，不再提醒` | 低·限次邀约 | 法务 | JSX正文 |
| `src/components/onboarding/StrongTutorialOverlay.tsx:425#104` | `战前可切换反拔剑式` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/AlchemyPanel.tsx:163#58` | `手炼会动用留草 ·` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/AlchemyPanel.tsx:356#21` | `相对筑基直用灵草，入炉压上品丹的等效转化倍率` | 中/低·场景条件 | 技术/说明 | 属性 @title |
| `src/components/panels/AlchemyPanel.tsx:434#76` | `留草底线` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/panels/AlchemyPanel.tsx:436#14` | `续炉按此留草，手炼仍可取用。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/AlchemyPanel.tsx:545#67` | `选入${herb.name}，库存 ${state.herbs[herb.id]}` | 中/低·场景条件 | 财务 | 属性 @aria-label |
| `src/components/panels/AlchemyPanel.tsx:609#89` | `库存 ${qty} 枚` | 中/低·场景条件 | 财务 | 属性 @eyebrow |
| `src/components/panels/AlchemyPanel.tsx:696#84` | `留草` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/AnnalsHallPanel.tsx:167#27` | `切换阅卷兵刃` | 中/低·场景条件 | 说明 | 属性 @label |
| `src/components/panels/ArenaPanel.tsx:416#129` | `首战已胜，战果已入账。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/ArenaPanel.tsx:437#24` | `本场明细未能核对，请查看行囊。` | 中/低·场景条件 | 财务/法务 | 属性 @victorySubline |
| `src/components/panels/ArenaPanel.tsx:657#59` | `拖动走位 · 看准敌招弹反，也可开启托管` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/ArenaPanel.tsx:665#68` | `切换榜单` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/CavePanel.tsx:144#18` | `上下左右的建筑等效等级 +2。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/CavePanel.tsx:839#61` | `洞府效率倍率` | 中/低·场景条件 | 技术/说明 | 属性 @aria-label |
| `src/components/panels/CavePanel.tsx:839#76` | `五行相生、大周天与灵田升级同时放大聚灵与草药产速` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/panels/CavePanel.tsx:850#109` | `撤回上次换位` | 中/低·场景条件 | 法务 | 属性 @aria-label |
| `src/components/panels/CavePanel.tsx:851#78` | `↶ 撤回` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/CavePanel.tsx:855#33` | `点建筑看返还 · 拆前需确认` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/CavePanel.tsx:857#60` | `点空地可建造 · 拖动建筑免费换位` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/CavePanel.tsx:1080#56` | `拆除不能撤回。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/CavePanel.tsx:1334#25` | `不会自动采收。满百年且成熟后可采珍。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/ClonePanel.tsx:83#29` | `有空闲分身 · 点击安排打工或游历` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/ClonePanel.tsx:83#51` | `全员干活中 · 点击查看进度` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/ClonePanel.tsx:93#77` | `点击派遣` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/CodexPanel.tsx:577#14` | `同时陈列同组奇珍于洞天博古架，立即触发永久独立乘区增益。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/CodexPanel.tsx:629#20` | `此物已经入藏。可耗用材料复炼，计入本世证道。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/CultivationHub.tsx:121#33` | `这口灵气暂不能淬体，本次未扣` | 高·域内/状态分支 | 财务/法务 | 文字/分支 |
| `src/components/panels/CultivationHub.tsx:135#85` | `修行切换` | 高·域内/状态分支 | 说明 | 属性 @aria-label |
| `src/components/panels/CultivationHub.tsx:235#62` | `明细` | 高·域内/状态分支 | 财务 | 属性 @label |
| `src/components/panels/ForgeHallPanel.tsx:191#25` | `炼化 ${minorRelics.length} 件闲置旧兵，可立得 ${formatNumber(minorEssence)} 器魄。图鉴与定轨资格完好保留。` | 中/低·场景条件 | 法务 | 模板 |
| `src/components/panels/ForgeHallPanel.tsx:255#81` | `。平锻必得新坯，炉火试炼可搏先天异质，未中则自动回炉返还器魄。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/GearPanel.tsx:595#71` | `切换本世养剑路线` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/GearPanel.tsx:620#62` | `器魄。保留图鉴与寻宝定轨资格。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/GearPanel.tsx:901#114` | `保留原词条` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/GearPanel.tsx:1101#42` | `战力明细` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/panels/LawsPanel.tsx:46#66` | `真法(已验证)` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/LawsPanel.tsx:46#78` | `待触发验证` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/LawsPanel.tsx:56#53` | `怎么触发验证` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/LawsPanel.tsx:86#16` | `宗门溢出香火` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/LawsPanel.tsx:86#50` | `炼虚后香火超过 6000，每多产 550 点自动折算 1 道韵。` | 中/低·场景条件 | 财务 | 属性 @text |
| `src/components/panels/MarketPanel.tsx:116#65` | `仙坊切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/MeridianPanel.tsx:353#37` | `已通 · 花费` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/MeridianPanel.tsx:609#65` | `切换经脉图` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/MeridianPanel.tsx:720#39` | `花费` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/MeridianPanel.tsx:747#68` | `切换经脉图谱` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/MeridianPanel.tsx:800#66` | `战力明细` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/MeridianPanel.tsx:835#16` | `升一重花费` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/MeridianPanel.tsx:870#46` | `战力明细` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/panels/PrestigePanel.tsx:45#35` | `不绑死单一流派，先试新命格，爬塔前随时自由切换 7 条大道附身。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/PrestigePanel.tsx:242#12` | `点开看每个命格的开局加成再选。不满意可以花道果重抽三张，或者直接从全部命格里指定一张。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/RefiningPanel.tsx:215#27` | `` 当前法宝 **器灵 ${spiritLevel} 阶**，已携雷火铭文。再次发起 [[${tier.name}]] 承雷可重刻更高倍率（++铭文 ×${tier.strength}++），${ ↵                             state.spirit < cost.minSpirit ↵                               ? `当前还 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--。` ↵                               : `需耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。` ↵                           } `` | 中/低·场景条件 | 技术/说明 | 属性 @text |
| `src/components/panels/RefiningPanel.tsx:220#27` | `` 当前法宝 **器灵 ${spiritLevel} 阶**，初次承雷即可铭刻一枚改变战斗机制的 **专属天雷铭文**（++倍率 ×${tier.strength}++）。${ ↵                             state.spirit < cost.minSpirit ↵                               ? `眼下 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--，恢复神识后再引雷。` ↵                               : `本次引雷消耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。` ↵                           } `` | 中/低·场景条件 | 技术/说明 | 属性 @text |
| `src/components/panels/RefiningPanel.tsx:295#106` | `保留原词条` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/RefiningPanel.tsx:438#14` | `借业障会增强每道雷。离场后雷劫照常结算。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/SectDiscipleSheets.tsx:478#36` | `· 双技冷却 −` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/SectDiscipleSheets.tsx:733#48` | `）：战力提升 · 夺脉开局香火 +4、冷却 −2%` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/SectRtsBriefing.tsx:287#64` | `双技冷却 −` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/SwordArtsSheet.tsx:129#59` | `破定断蓄，择路入潭。**首破剑意计入战力**，金丹可赴寒山试剑。` | 中/低·场景条件 | 财务 | 属性 @text |
| `src/components/panels/TalentsPanel.tsx:379#84` | `星道模块切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/TalentsPanel.tsx:735#62` | `战斗外可切换星图` | 中/低·场景条件 | 说明 | 属性 @eyebrow |
| `src/components/panels/TalentsPanel.tsx:839#73` | `确认切换` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/TalentsPanel.tsx:854#33` | `清空星印，返还悟道点。` | 中/低·场景条件 | 财务 | 属性 @text |
| `src/components/panels/cave/Campaign.tsx:24#11` | `星脉雷眼 · 花80灵气打全图360法伤并解封所有塔，冷却35秒。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/cave/Campaign.tsx:167#8` | `阵枢连剑营，剑傀每秒回4%血。连飞剑，25%概率多打1只怪。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/cave/Campaign.tsx:168#8` | `阵枢连雷炮，半径加20%，冷却缩短12%。连玄符，每4发定身1.2秒。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/cave/Campaign.tsx:242#23` | `先完成本关守关，再来挑战。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/cave/ValleyLesson.tsx:38#16` | `点击入口的红旗，越早开波，拿到的灵气越多。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/cave/ValleyLotus.tsx:16#44` | `符冷却−22%` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/cave/ValleyLotus.tsx:17#45` | `炮冷却−12%` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/cave/ValleyLotus.tsx:51#39` | `拆掉这座塔，返还下方标出的灵气。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/cave/ValleyRest.tsx:41#51` | `本地战绩已保存，主档同步失败，下次结算重试。` | 中/低·场景条件 | 财务/技术 | JSX正文 |
| `src/components/panels/cave/ValleyRest.tsx:49#12` | `这次守关还未结束，中途退阵不会留下战果。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/cave/ValleyRest.tsx:51#70` | `撤回洞府` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/cave/ValleyRest.tsx:57#25` | `打完一整波才计入纪录。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/cave/ValleySeals.tsx:105#61` | `，切换速度` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/market/AntiqueArt.tsx:97#85` | `压舱估价` | 中/低·场景条件 | 财务 | 属性 @aria-label |
| `src/components/panels/market/AntiqueSeats.tsx:134#12` | `从左向右依次鸣响。按住秘器，拖去想坐的那一席。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/market/AppraisalHall.tsx:26#9` | `杰、凰、尊多响1次，留手倍率×1.4。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/AppraisalHall.tsx:27#9` | `每市首手吞1张留手牌，加底分和2倍率。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/AppraisalHall.tsx:28#9` | `手里还剩至少5张牌时，倍率×3。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/AppraisalHall.tsx:49#24` | `每过1市，剩1次出牌就多拿1两。每存5两还可多拿1两利息。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/market/AppraisalHall.tsx:52#10` | `先算计分牌和留手牌，再从左到右触发秘器，最后算暗规。底分 × 倍率，向下取整。` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalHall.tsx:54#11` | `牌型 · 底分 × 倍率` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalHall.tsx:76#10` | `打通自由局刻下牌匣和注码印章。特试单独计数，首通奖励同步到主存档。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/market/AppraisalLesson.tsx:40#39` | `倍率乘三，再乘三。` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalLesson.tsx:41#9` | `按住照妖铜镜，拖到望舒环左边。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/market/AppraisalLesson.tsx:41#29` | `借三倍倍率，也可轻点铜镜移位。` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalLesson.tsx:52#74` | `× 倍率` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalSeats.tsx:73#30` | `按住拖动或用方向键换位，秘器从左往右生效。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/market/AppraisalStage.tsx:74#27` | `没能核对这一手，请先留在桌边。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/panels/market/AppraisalStage.tsx:170#12` | `离席时会核对牌局，只保留已经落下的牌。下次可接着玩。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/market/AppraisalTable.tsx:169#76` | `倍率` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/AppraisalTrade.tsx:27#21` | `倍率 +8` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/AppraisalTrade.tsx:94#73` | `张，不可找回。` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/market/AppraisalTrade.tsx:188#12` | `每升1级，这种牌型底分 +25，倍率 +2。` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/market/CommonMarket.tsx:269#66` | `购入 · ${activeSlot.price.toLocaleString('zh-CN')} 灵石` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/panels/market/MagicSeats.tsx:42#68` | `须留足十二张。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/MagicSeats.tsx:84#32` | `倍率 ×1.5 · 可能碎裂` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/NightMarket.tsx:206#77` | `· 未扣灵石` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/market/NightMarket.tsx:267#44` | `旧簿残破，暂不交易。请在存档与设置中取回完好的旧卷。` | 中/低·场景条件 | 财务/技术 | JSX正文 |
| `src/components/panels/market/SpiritCard.tsx:8#7` | `计分时，倍率 +8。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/SpiritCard.tsx:9#7` | `计分时倍率×1.5，20%概率碎裂并得6两。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/SpiritCard.tsx:10#7` | `留在手中，每手倍率×1.5。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/panels/market/SpiritDeck.tsx:30#65` | `点牌细看，长按手牌也可以。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/market/WishSeal.tsx:30#21` | `当前道心牵引：${wishLabel}，点击更换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/market/marketProduct.ts:106#53` | `购入即合成或升星！` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/marketProduct.ts:119#13` | `购入即参悟 1 星。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/marketProduct.ts:121#15` | `购入升至 ★${stars + 1}（+${Math.round((itemStarMultiplier(stars + 1) - 1) * 100)}%）。` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/panels/market/marketProduct.ts:137#15` | `购入即启【天机择宝】，三选一入囊。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/marketProduct.ts:144#81` | `购入后可装入丹炉。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/marketProduct.ts:155#35` | `购入即获法宝。已有者升星，已刻副词条照旧。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/market/marketProduct.ts:161#15` | `当前藏 ${owned} 份，购入 +${totalCount}。` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/panels/meridian/MeridianJournal.tsx:183#37` | `通关第一试 **「寒潭初寂」** 后，即可为自己悟出的第一部 **自创脉法** 题名立传，并随后续试炼逐步解锁 ++守神、炼体、生息++ 三重脉法心性。` | 中/低·场景条件 | 长句 | 属性 @text |
| `src/components/panels/prestige/DestinyStage.tsx:106#15` | `点开细看，再定此生` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/prestige/FerryRitual.tsx:150#15` | `尚未离岸。请再核一遍去留，确认后再渡。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/panels/star/ChartCompass.tsx:113#48` | `浑天星盘，轻拨转宫，或用左右方向键切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/star/FirstBond.tsx:34#88` | `人选已变化或未能保存，请重选。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/star/StarCallAltar.tsx:180#20` | `${tide.name}：${tide.bonusText}（点击切潮）` | 中/低·场景条件 | 说明 | 属性 @title |
| `src/components/panels/star/StarCallAltar.tsx:318#23` | `首礼 · 可领十枚请星令，领取后自行决定何时请星` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/star/StarGuardianRoster.tsx:105#15` | `星台共鸣生效中：所有护道人基础修为自动同步主角当世境界，抽到当天即可直接上锁妖塔！` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/star/StarGuardianRoster.tsx:142#35` | `点击切换，右键覆写保存当前小队` | 中/低·场景条件 | 说明 | 属性 @title |
| `src/components/panels/star/StarGuardianRoster.tsx:142#55` | `点击保存当前小队为预设` | 中/低·场景条件 | 说明 | 属性 @title |
| `src/components/panels/star/StarGuardianRoster.tsx:162#29` | `席空闲 · 点击去请星或下方点上阵` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/panels/star/StarGuardianRoster.tsx:381#45` | `（战力倍率 ×` | 中/低·场景条件 | 技术/说明 | JSX正文 |
| `src/components/panels/star/StarJournal.tsx:82#52` | `先看两处风物。今夜写下的，来日自有对照。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/star/StarObservatory.tsx:114#36` | `这页没能留住，请查看存档后再试。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/star/StarObservatory.tsx:161#39` | `旧页已有缺损。请先找回完好的存档，原字暂且不动。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/star/StarOmenDesk.tsx:63#29` | `第二景留作对照。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/panels/star/StarOmenDesk.tsx:87#61` | `对照` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/star/StarReflectionHall.tsx:61#19` | `免费随时切换跨道共鸣（与锁妖塔战前【大道附身】独立叠加；剑道「剑星同鸣」与「孤星破军」二选一）。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/panels/star/lawsProjection.ts:55#40` | `灵气溢出才凝露。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/star/lawsSky.tsx:104#54` | `十二法则，轻拨转星，或用左右键切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/tower/BattleLoot.tsx:196#30` | `灵石与物品明细` | 中/低·场景条件 | 财务 | 属性 @title |
| `src/components/panels/tower/CofferAndRushSheets.tsx:58#15` | `再推 1 关：挂机产速升至` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/tower/CofferAndRushSheets.tsx:67#21` | `下次保底到账：` | 中/低·场景条件 | 财务/说明 | JSX正文 |
| `src/components/panels/tower/CofferAndRushSheets.tsx:76#19` | `折算灵石 +${formatNumber(coffer.guaranteed.stones)}` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/panels/tower/CofferAndRushSheets.tsx:157#49` | `蓄势冷却中：还需累计 ${rush.periodsLeft} 个 2 小时聚宝盆保底周期` | 中/低·场景条件 | 技术 | 模板 |
| `src/components/panels/tower/CofferAndRushSheets.tsx:180#94` | `（输出与承伤回归 ×1，战败不耗次数）。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/panels/tower/CofferAndRushSheets.tsx:194#13` | `灵石约合` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/tower/DefeatLesson.tsx:30#9` | `回塔前核对装束` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/panels/tower/DefeatLesson.tsx:31#14` | `温养佩剑一重（先核对花费）` | 中/低·场景条件 | 财务/法务 | 文字/分支 |
| `src/components/panels/tower/GrandTowerWidgets.tsx:67#35` | `关后，挂机灵石产速将升至` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/panels/tower/GrandTowerWidgets.tsx:110#11` | `新前沿资格：第` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/panels/tower/GrandTowerWidgets.tsx:362#34` | `过关后的挂机收入` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/tower/GrandTowerWidgets.tsx:362#47` | `当前挂机收入` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/tower/PracticeEntry.tsx:22#43` | `刻 · 敌余气血` | 高·塔前/败后 | 技术 | JSX正文 |
| `src/components/panels/tower/PracticeEntry.tsx:28#13` | `免费同敌试演` | 高·塔前/败后 | 说明 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:71#17` | `当前会话不可用，请退回战报。` | 中·主动试演 | 技术 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:72#20` | `当前阵容无法试演，请检查可用席位。` | 中·主动试演 | 说明 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:80#10` | `试演已结束，当前快照无法复核，本次不作比较。` | 中·主动试演 | 法务/技术/说明 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:87#83` | `免费同敌试演` | 中·主动试演 | 说明 | 属性 @aria-label |
| `src/components/panels/tower/PracticeRoom.tsx:89#28` | `零消耗 · 零首通 · 不落档` | 中·主动试演 | 法务 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:94#12` | `只在此处换阵，不耗药，不得战利，挂机照常。` | 中·主动试演 | 法务 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:94#43` | `沿用败局种子，按当前整备重新开场。` | 中·主动试演 | 技术/说明 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:120#112` | `试演静音` | 中·主动试演 | 说明 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:124#55` | `查看配装变化` | 中·主动试演 | 说明 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:134#39` | `终局` | 中·主动试演 | 技术 | 文字/分支 |
| `src/components/panels/tower/PracticeRoom.tsx:134#68` | `刻 · 敌余气血` | 中·主动试演 | 技术 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:136#81` | `原局 ·` | 中·主动试演 | 技术 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:136#100` | `刻 · 敌余气血` | 中·主动试演 | 技术 | JSX正文 |
| `src/components/panels/tower/PracticeRoom.tsx:138#18` | `试演不扣药、不结算。挂机仍会照常推进。` | 中·主动试演 | 财务/法务 | JSX正文 |
| `src/components/panels/tower/TowerOverlay.tsx:201#27` | `操作有变，按实战结算` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/tower/TowerPreparation.tsx:393#64` | `切换附身大道` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/panels/tower/TowerThreshold.tsx:237#66` | `不停顿无缝连闯 · 通关即刻抬升挂机产速` | 高·域内/状态分支 | 财务 | 文字/分支 |
| `src/components/panels/tower/TowerThreshold.tsx:315#18` | `点击切换` | 高·域内/状态分支 | 说明 | JSX正文 |
| `src/components/panels/tower/Trial.tsx:40#50` | `存档未确认，请先检查存档。` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/panels/tower/exploration/InkScrolls.tsx:64#37` | `碑下流水，竟有吐纳之声。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/tower/exploration/Journal.tsx:38#38` | `筑基之后，再探碑下流水。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/panels/tower/towerRun.ts:100#31` | `战果尚未存妥，先别离开。请到存档处查看。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/relic/Annals.tsx:60#16` | `本次收支` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/relic/Encounter.tsx:13#25` | `保留原装` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/Encounter.tsx:92#18` | `保留原装` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/Encounter.tsx:116#14` | `回执有变，请回战果核对当前佩位。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/Encounter.tsx:202#40` | `保留原装` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/Encounter.tsx:204#17` | `保留原装` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:12#14` | `当前为手动出招，仅能估算自动出招的阵容。` | 中·选中淬锋 | 法务/技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:13#21` | `当前出阵方式不支持同关比较。` | 中·选中淬锋 | 技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:14#15` | `仅能估算六百关的阵容。` | 中·选中淬锋 | 法务/技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:38#18` | `兵器、关位或花费已变，请核对新价格。` | 中·选中淬锋 | 财务/法务 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:46#34` | `级 · 实付` | 中·选中淬锋 | 财务 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:47#11` | `本次未扣款，请检查兵器状态。` | 中·选中淬锋 | 财务/法务/说明 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:52#25` | `只试算凡界下一道新关的出阵主兵。回到备战后可再看。` | 中·选中淬锋 | 财务/说明 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:66#13` | `仍有其他门槛或产出会变，暂不估算破境时间。` | 中·选中淬锋 | 技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:71#41` | `本段淬锋已满，先查看星级与境界上限。` | 中·选中淬锋 | 说明 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:73#65` | `目标等级` | 中·选中淬锋 | 技术 | 属性 @aria-label |
| `src/components/relic/InvestmentReading.tsx:90#47` | `· 约合` | 中·选中淬锋 | 财务 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:98#23` | `· 本关估计每秒伤害` | 中·选中淬锋 | 技术 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:98#76` | `· 折合承伤能力` | 中·选中淬锋 | 财务 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:102#21` | `· 暂不能估算本关战斗。` | 中·选中淬锋 | 技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:102#73` | `本关缺少同阵对照。` | 中·选中淬锋 | 技术 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:114#21` | `按逐级付费还差` | 中·选中淬锋 | 财务 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:114#72` | `灵石。免费跳级可省下部分花费。` | 中·选中淬锋 | 财务 | 文字/分支 |
| `src/components/relic/InvestmentReading.tsx:121#14` | `估算按此关与此阵容，实战还看道压与招式。合卷重开可刷新。` | 中·选中淬锋 | 技术 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:131#88` | `淬锋试算` | 中·选中淬锋 | 财务 | JSX正文 |
| `src/components/relic/InvestmentReading.tsx:132#30` | `淬锋试算` | 中·选中淬锋 | 财务 | 属性 @title |
| `src/components/relic/Stage.tsx:286#33` | `（溢出退还 ${formatNumber(transferRefund)} 灵石）` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/relic/Stage.tsx:539#30` | `战力明细` | 中/低·场景条件 | 财务 | 属性 @aria-label |
| `src/components/relic/ThreeWays.tsx:31#18` | `层，同一套打法。仅作推演，未付费、未换装。` | 中/低·场景条件 | 财务/法务 | JSX正文 |
| `src/components/relic/ThreeWays.tsx:36#147` | `看借招花费` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/relic/ThreeWays.tsx:38#98` | `换回原招，已付花费不退` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/relic/ThreeWays.tsx:39#8` | `借招不消耗原件。换回原招时，学过的招式仍在，花费不退。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/relic/reading.ts:53#12` | `器物或材料有变，请核对后再确认。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/reading.ts:54#12` | `这份报价已过期，请重新查看。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/relic/reading.ts:56#19` | `已更换存档，请重新选择原物。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/relic/reading.ts:63#22` | `仅可化去未养过的素炉同名白身。先卸下，检查锁、题名与传承。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/relic/reading.ts:69#14` | `与当前相同，无需花费。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/relic/reading.ts:70#26` | `写盘未确认，请检查存档。` | 中/低·场景条件 | 法务/技术/说明 | 文字/分支 |
| `src/components/relic/reading.ts:71#21` | `存档尚未就绪。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/relic/reading.ts:78#31` | `弟子暂不能接收，请检查锁、契约及传承。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/relic/reading.ts:81#22` | `筑基并带它出战，再看养成花费中的升品条件。` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/relic/reading.ts:83#25` | `当前无法开炉，请核对境界、材料和铭文条件。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/relic/reading.ts:92#49` | `条件有变，请重新查看。` | 中/低·场景条件 | 法务 | 文字/分支 |
| `src/components/sect/SectRtsStage.tsx:1778#34` | `聚焦` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/SectRtsStage.tsx:1783#21` | `全军攻防和移速提升八秒，各点增兵，战意大涨。每战仅可用一次。` | 中/低·场景条件 | 说明 | 属性 @title |
| `src/components/sect/SectRtsTutorial.tsx:64#28` | `轻点` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/SectRtsTutorial.tsx:120#62` | `轻点亮起的玉印` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/SectRtsTutorial.tsx:120#74` | `轻点金框中的山峰` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/sectRtsCanvas.ts:849#47` | `按住左营滑过右营，一笔拖向敌关` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/sectRtsCanvas.ts:875#16` | `按住拖向目标出兵` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/sectRtsPresentation.ts:84#14` | `万剑天幕：最近 3 座己点无消耗各发 6 兵剑影同步合围目标敌点` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/sect/sectRtsPresentation.ts:101#10` | `异系光环 · 合围倍率 +0.10` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/sect/sectRtsPresentation.ts:141#16` | `按住一营滑过另一营，双路同步合围击破敌方重关。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/sect/sectRtsPresentation.ts:142#17` | `第一试 · 按住一营滑过另一营，一笔拖向敌关触发「合围破防」` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/sect/sectRtsPresentation.ts:150#17` | `第二试 · 轻点两座后排兵营选「转炉」铸双剑炉，随后合兵破关` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:18#31` | `再投料会动用留草，已停炉` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:18#57` | `已到约定的炉数或存量` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:19#12` | `已收回托付，已投的药不退` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:19#37` | `方子、火候或用料已变，请重新核对` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:20#36` | `未能保存，已停炉` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:36#61` | `· 最多续` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:37#59` | `，仅在线` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:38#64` | `。授权时不投药，每炉重查。` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:39#83` | `灵石，至少留` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:44#87` | `。最高纪录与真杀不变。` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:52#12` | `请核对本王的讨伐资格和令数。本次未扫荡。` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:58#72` | `此图会用掉一次奇观实证，须先单独同意。` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:59#88` | `灵石，留款后不足，未补建。` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:60#12` | `请核对余款与空位，已种灵草和珍株不会移走。` | 中·主动托付 | 财务/法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:65#72` | `战备、秘方与题方只可亲炼。` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:71#16` | `株，无法同时留足` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:72#10` | `请核对炉数、丹药存量与目标。未获准前不会投料。` | 中·主动托付 | 财务/法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:77#19` | `托付时同方存量` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:77#54` | `枚。每炉按下列用量复核。` | 中·主动托付 | 法务 | JSX正文 |
| `src/components/shell/Delegation.tsx:85#18` | `距大境留款还差` | 中·主动托付 | 财务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:128#69` | `· 只托亲炼过的文火熟方` | 中·主动托付 | 说明 | JSX正文 |
| `src/components/shell/Delegation.tsx:129#20` | `最多几炉` | 中·主动托付 | 说明 | JSX正文 |
| `src/components/shell/Delegation.tsx:132#42` | `每味留草` | 中·主动托付 | 财务 | 属性 @aria-label |
| `src/components/shell/Delegation.tsx:132#49` | `每味留草` | 中·主动托付 | 财务 | JSX正文 |
| `src/components/shell/Delegation.tsx:137#21` | `只补本次空位，轮收另选，留养珍株不动` | 中·主动托付 | 法务 | JSX正文 |
| `src/components/shell/Delegation.tsx:138#20` | `至少留灵石` | 中·主动托付 | 说明 | JSX正文 |
| `src/components/shell/Delegation.tsx:140#131` | `同意使用一次奇观实证` | 中·主动托付 | 法务 | JSX正文 |
| `src/components/shell/Delegation.tsx:143#21` | `只扫这位旧敌 · 当前` | 中·主动托付 | 法务 | JSX正文 |
| `src/components/shell/Delegation.tsx:151#48` | `条件已变、另一页正在操作或存档不可用。请核对后重报。` | 中·主动托付 | 法务/技术 | JSX正文 |
| `src/components/shell/Delegation.tsx:154#105` | `重新核价` | 中·主动托付 | 财务 | JSX正文 |
| `src/components/shell/Delegation.tsx:156#24` | `正在落账` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:156#82` | `确认扫荡` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:156#91` | `确认补建` | 中·主动托付 | 说明 | 文字/分支 |
| `src/components/shell/Delegation.tsx:183#36` | `收回未保存，请重试。` | 中·主动托付 | 法务 | JSX正文 |
| `src/components/shell/Delegation.tsx:196#115` | `仅在线` | 中·主动托付 | 法务 | 文字/分支 |
| `src/components/shell/Delegation.tsx:196#121` | `。收回后不再投料，已投不退。` | 中·主动托付 | 财务 | JSX正文 |
| `src/components/shell/DomainTopHud.tsx:51#49` | `留款尚不能估算` | 中·顶栏展开/说明 | 财务/技术 | 文字/分支 |
| `src/components/shell/DomainTopHud.tsx:75#112` | `存档与设置` | 高·顶栏 | 技术 | 属性 @aria-label |
| `src/components/shell/DomainTopHud.tsx:84#75` | `，破境留款` | 高·顶栏 | 财务 | 属性 @aria-label |
| `src/components/shell/DomainTopHud.tsx:103#106` | `存档与设置` | 高·顶栏 | 技术 | 属性 @aria-label |
| `src/components/shell/DomainTopHud.tsx:113#18` | `破境留款` | 中·顶栏展开/说明 | 财务 | JSX正文 |
| `src/components/shell/DomainTopHud.tsx:113#73` | `· 留足后余` | 中·顶栏展开/说明 | 财务 | JSX正文 |
| `src/components/shell/DomainTopHud.tsx:114#18` | `留款仍在手中。动用这笔钱，破境前要再补足。` | 中·顶栏展开/说明 | 财务 | JSX正文 |
| `src/components/shell/DomainTopHud.tsx:125#35` | `按原名查灵资` | 中·顶栏展开/说明 | 技术/说明 | 属性 @label |
| `src/components/shell/ResourceBook.tsx:48#38` | `灵气溢出、镇妖碑封赏` | 中·账页展开 | 财务 | 文字/分支 |
| `src/components/shell/ResourceBook.tsx:106#50` | `按原名查灵资` | 中·账页展开 | 技术/说明 | 属性 @aria-label |
| `src/components/shell/ResourceBook.tsx:106#71` | `按原名查灵资` | 中·账页展开 | 技术/说明 | 属性 @placeholder |
| `src/components/shell/ResourceBook.tsx:118#51` | `灵资明细` | 中·账页展开 | 财务 | 文字/分支 |
| `src/components/shell/StudyLedger.tsx:13#55` | `大道授业明细` | 中·账页展开 | 财务 | 属性 @aria-label |
| `src/components/shell/StudyLedger.tsx:14#13` | `已付经验` | 中·账页展开 | 财务 | JSX正文 |
| `src/components/shell/StudyLedger.tsx:14#42` | `· 今日实练已入账` | 中·账页展开 | 财务 | JSX正文 |
| `src/components/shell/StudyLedger.tsx:15#8` | `待日结共享学额 · 本道尚待分配` | 中·账页展开 | 财务 | JSX正文 |
| `src/components/shell/StudyLedger.tsx:15#57` | `。七道共用，按当日实练分配，未计入当前阶位。` | 中·账页展开 | 财务 | JSX正文 |
| `src/components/shell/StudyLedger.tsx:16#8` | `账号一次性首证 ·` | 中·账页展开 | 技术 | JSX正文 |
| `src/components/shell/StudyLedger.tsx:16#68` | `经验。已得计入总数，轮回不重领。` | 中·账页展开 | 财务/法务 | JSX正文 |
| `src/components/swordDeck/BattleFolio.tsx:133#38` | `。轻点看效果，再点出招；上滑直接出招。收剑后轮到对手。` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/swordDeck/BattleStage.tsx:207#37` | `疾剑 2×，切换为常速` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/swordDeck/BattleStage.tsx:207#53` | `常速，切换为疾剑 2×` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/swordDeck/SwordDeck.tsx:33#15` | `存档有变动，暂不能继续。请回山重开存档。` | 中/低·场景条件 | 技术 | 文字/分支 |
| `src/components/swordDeck/SwordDeck.tsx:195#14` | `未能印下此剑。请核对道证与存档，暂勿离席。` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/swordDeck/SwordDeck.tsx:219#57` | `这一招尚未借成，请核对存档再试。` | 中/低·场景条件 | 法务/技术 | 文字/分支 |
| `src/components/swordDeck/SwordDeck.tsx:289#79` | `首胜可得 · 暴击倍率 +0.08` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/swordDeck/SwordGate.tsx:80#64` | `首胜 · 暴击倍率 +0.08` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/swordDeck/checkpoint.ts:121#13` | `此处暂不能留笺。请检查存档再来。` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/swordDeck/world.ts:150#14` | `暴击倍率 +0.08` | 中/低·场景条件 | 技术/说明 | 文字/分支 |
| `src/components/towerControls/ControlDeck.tsx:41#57` | `鼠标按住走位` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/towerDream/TowerDream.tsx:192#39` | `幻境斗法，轻推左下摇杆、方向键或按住鼠标走位，按 R 放神通` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/towerInk/DuelControls.tsx:24#64` | `护道战术与兵形切换` | 中/低·场景条件 | 说明 | 属性 @aria-label |
| `src/components/towerInk/DuelControls.tsx:42#19` | `C 键切换主副兵形` | 中/低·场景条件 | 说明 | 属性 @title |
| `src/components/visuals/StarChart.tsx:159#53` | `轻点星印，寻它的来路。` | 中/低·场景条件 | 说明 | 文字/分支 |
| `src/components/world/WorldScroll.tsx:283#31` | `轻点展卷` | 中/低·场景条件 | 说明 | JSX正文 |
| `src/components/worldBoss/WorldBossHall.tsx:493#15` | `魂晶和碎片跨世保留，轮回信物只算本世。等待按当前最高收益连续扫荡估算，真身首杀另计。` | 中/低·场景条件 | 技术 | JSX正文 |
| `src/components/worldBoss/WorldBossHall.tsx:514#56` | `已购 ${bought}/${item.maxPurchases}` | 中/低·场景条件 | 财务 | 模板 |
| `src/components/worldBoss/WorldBossReport.tsx:101#24` | `一键护肝扫荡结算` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/worldBoss/WorldBossReport.tsx:101#46` | `日常 75 秒割草讨伐结算` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/worldBoss/WorldBossReport.tsx:101#64` | `真身斩杀战结算` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/worldBoss/WorldBossReport.tsx:115#31` | `扫荡折算碎管` | 中/低·场景条件 | 财务 | 文字/分支 |
| `src/components/worldBoss/WorldBossReport.tsx:143#19` | `已刻入《镇世碑》，日常讨伐魂晶基础产率永久抬升。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/worldBoss/WorldBossStage.tsx:426#16` | `若现在撤出讨伐，本场未结算战果将不计入纪录。` | 中/低·场景条件 | 财务 | JSX正文 |
| `src/components/worldBoss/WorldBossStage.tsx:428#80` | `撤回总殿` | 中/低·场景条件 | 法务 | JSX正文 |
| `src/data/strongTutorials.ts:70#18` | `点修行，先聚一口气` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:71#12` | `点自己，吐纳一次` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:71#56` | `点连闯，飞剑出鞘` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:76#18` | `进器阵，给剑加力` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:77#12` | `点主兵，准备强化` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:78#12` | `点强化，看战力变化` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:84#18` | `点星宫，找个帮手` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:85#12` | `点请星，看看十连` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:86#12` | `十连请出护道人` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:92#18` | `打开神兵匣，先比较` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:93#12` | `选飞剑追击或重刀破甲` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:94#12` | `看清差别，换上试试` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:102#30` | `点洞府，看看灵田` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:102#48` | `点灵田旁的空格` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:103#12` | `落下水泉，点亮相生` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:110#39` | `进铸剑台，看器魄` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:110#57` | `淬满主兵，回锋芒页` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:111#12` | `消耗器魄，升到二星` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:116#18` | `点山河，去会大妖` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:117#12` | `点镇世碑` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:117#60` | `用一令，亲手讨伐` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:123#33` | `点丹房，亲自开炉` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:123#51` | `点炉心，接火手炼` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:124#12` | `金窗已开，点炉压丹` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:130#38` | `进天门，先看传承` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:130#56` | `打开太古神器殿` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:131#12` | `点一件，看跨世加成` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:136#37` | `进化身崖，派个帮手` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:136#56` | `点第一位分身` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:137#12` | `让分身替你压炉` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:143#35` | `进大殿，开山立派` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:143#53` | `点宗名，可改名` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:144#12` | `定好宗名，开山立宗` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:149#39` | `登引雷台` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:149#53` | `点引雷淬宝，看代价` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:150#12` | `花灵石引雷，准备护宝` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:155#92` | `保阵封核费用已备` | 低·接受引导 | 财务 | 供稿 gift |
| `src/data/strongTutorials.ts:156#30` | `进洞府，收起大周天` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:156#49` | `预览封核后的产量` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:157#12` | `保留原阵，封成洞天核` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:162#41` | `点星盘，试改天规` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:162#59` | `点开法则，看它改什么` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:163#12` | `点领悟，织入第一道` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:168#38` | `再入天门，望上界` | 低·接受引导 | 说明 | 供稿 landmark() |
| `src/data/strongTutorials.ts:168#56` | `叩问仙门，看渡劫条件` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:169#12` | `点开传承，看能带走什么` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:182#25` | `点聚宝盆看挂机收入` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:183#28` | `引煞会加快积煞` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:184#30` | `点经脉，找小周天` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:185#25` | `看看兵形的新招式` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:186#29` | `点问剑牌局练拆招` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:187#23` | `点货物看价格与用途` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:188#28` | `点夜渡鬼市看牌` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:189#29` | `点营造，看看奇观` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:190#22` | `挑一位对手看招式` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:191#22` | `选一家，先看入门条件` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:192#37` | `点配置，查看战前克制` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:193#25` | `看看三阶兵形` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:194#33` | `打开星盘看星宫` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:195#22` | `点万骨皇，看看新招` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:196#23` | `开山河图，查看灵脉` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/strongTutorials.ts:197#23` | `点连闯，试闯深渊` | 低·接受引导 | 说明 | 供稿 step() |
| `src/data/v11StoryCopy.ts:126#23` | `前 20 秒把骨兵割满层再集中吃魂火，输出能再翻一截！` | 需接线·数据/读数 | 技术 | 供稿 trueKillFailLine |
| `src/data/v11StoryCopy.ts:153#20` | `盯紧顶部双相轮转胶囊！割草破机制同步拉满，冲击无尽碎管极限！` | 需接线·数据/读数 | 技术 | 供稿 counterMantra |
| `src/data/v11StoryCopy.ts:159#23` | `调整神器星阶与护道阵容，看准双相切换窗口打满爆发！` | 需接线·数据/读数 | 说明 | 供稿 trueKillFailLine |
| `src/data/v11StoryCopy.ts:190#17` | `限购 3 次/世` | 需接线·数据/读数 | 财务 | 供稿 limitLabel |
| `src/data/v11StoryCopy.ts:199#17` | `限购 4 次/世` | 需接线·数据/读数 | 财务 | 供稿 limitLabel |
| `src/data/v11StoryCopy.ts:208#17` | `限购 6 次/世` | 需接线·数据/读数 | 财务 | 供稿 limitLabel |
| `src/data/v11StoryCopy.ts:217#17` | `限购 5 次/世` | 需接线·数据/读数 | 财务 | 供稿 limitLabel |
| `src/data/v11StoryCopy.ts:287#14` | `高倍率连闯赌狗与暴富收割流` | 需接线·数据/读数 | 技术/说明 | 供稿 bestFor |
| `src/data/v11StoryCopy.ts:292#18` | `全部武器强化上限无视境界直接 +25 级，免费跳级概率翻倍，拆武器器魄 +60%！` | 需接线·数据/读数 | 技术 | 供稿 thrill1Star |
| `src/data/v11StoryCopy.ts:313#18` | `每多 1 件其他神器，全队攻防与修为产速独立 +12%；每次轮回还能多留 1 道命格！` | 需接线·数据/读数 | 财务 | 供稿 thrill1Star |
| `src/data/v11StoryCopy.ts:314#18` | `每件增益冲至 +20%，凡间所有境界压制衰减统一砍半，终局质变登顶！` | 需接线·数据/读数 | 技术 | 供稿 thrill5Star |
| `src/data/v11StoryCopy.ts:386#16` | `开启条件` | 需接线·数据/读数 | 说明 | 供稿 unlockLabel |
| `src/data/v15Combat/diagnosis.raw.ts:9#16` | `这份战报不能对应一场可复核的战斗。` | 需接线·数据/读数 | 法务 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:18#16` | `世界首领按讨伐或真杀各自结算，不套用塔层败因。` | 需接线·数据/读数 | 财务/技术 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:36#16` | `这层不在八题关口表内，不套用该表的败因。` | 需接线·数据/读数 | 技术 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:100#16` | `两次不同锁向都已结算，成功躲开、化解或代承且主角当刻仍活的次数为{got}。` | 需接线·数据/读数 | 财务 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:178#16` | `一次原生来袭使主角气血从{beforeHp}降到{afterHp}，仅凭这次受击不能还原整场败因。` | 需接线·数据/读数 | 技术 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:190#16` | `本场在约{elapsedSeconds}秒时结束，当前无法给出可比较的投资报价。` | 需接线·数据/读数 | 财务 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:223#16` | `本场在约{elapsedSeconds}秒时结束，当前报价只用于比较配装，不能据此断言战力不足。` | 需接线·数据/读数 | 财务 | 供稿 "template" |
| `src/data/v15Combat/diagnosis.raw.ts:356#20` | `让首道突袭路径先碰柱，并预留一段横移给下一道。` | 需接线·数据/读数 | 财务 | 供稿 "practiceText" |
| `src/data/v15Combat/diagnosis.raw.ts:400#20` | `放弃输出去最近的刻印，连续站足72刻才可关闭关联活柱。` | 需接线·数据/读数 | 技术 | 供稿 "practiceText" |
| `src/engine/deepCopyCatalog.ts:10#8` | `从**仙山**出发，先看眼前的任务签。[[点签上的去处]]就能找到下一步，做完回山++领赏++。若只差一点灵气，先去丹田吐纳，--别急着花掉攒下的灵石--。` | 需接线·数据/读数 | 长句 | 供稿 hub |
| `src/engine/deepCopyCatalog.ts:11#13` | `把**丹田**当作修行的起点。[[吐纳后点亮起的穴位]]，就能看见冲开它能涨多少。先开灵海穴能++加快攒气++，准备破境时记得--给突破留足灵气--。` | 需接线·数据/读数 | 财务/长句 | 供稿 meridian |
| `src/engine/deepCopyCatalog.ts:12#11` | `**锁妖塔**每五层有一位妖王。[[选好兵形入塔]]，看到红圈就走开，等敌人露出破绽再还手。首通能++领封赏++，--久战不下--就回山换兵或冲穴。` | 需接线·数据/读数 | 长句 | 供稿 combat |
| `src/engine/deepCopyCatalog.ts:13#9` | `在**藏剑阁**选一件背包里的兵器，[[对照当前装备再换上]]。战力上升能帮你++更快清怪++，也要看看--换下旧兵会失去哪套招式--，再决定把灵石花在哪一把上。` | 需接线·数据/读数 | 技术/长句 | 供稿 gear |
| `src/engine/deepCopyCatalog.ts:14#10` | `**铸剑炉**能把闲置兵器化成器魄。[[先核对原物和佩戴人]]，再选可炼化的那件，所得器魄能++帮主力升星++。--炼化会失去原物--，留有战绩的先去器传阁看看。` | 需接线·数据/读数 | 法务/长句 | 供稿 forge |
| `src/engine/deepCopyCatalog.ts:15#11` | `**器传阁**记着每件兵器的来历。[[按战绩找到随你出战的原物]]，给它题名、上锁，再考虑立本命契。这样能++留住想传下去的那一件++，--同名兵器的经历各算各的--。` | 需接线·数据/读数 | 长句 | 供稿 annals |
| `src/engine/deepCopyCatalog.ts:16#9` | `**五方洞府**会一直替你聚灵。[[先把水泉和灵田并排放]]，再点空田播种，就能++加快生长、收获灵草++。--斜对角不算相邻--，挪动前先看相生线。` | 需接线·数据/读数 | 长句 | 供稿 cave |
| `src/engine/deepCopyCatalog.ts:17#12` | `在**控火丹房**选丹方，[[备齐灵草再开炉]]。盯着火候尺，进入金色区间就用神识压炉，争取++炼出上品++。--神识不够就压不住炉--，开火前先看余量。` | 需接线·数据/读数 | 长句 | 供稿 alchemy |
| `src/engine/deepCopyCatalog.ts:18#11` | `**万宝仙坊**能补齐缺的材料。[[点货物看用途和实价]]，买得起又用得上再成交。想等灵石攒够，可以++锁住心仪的货++，--未锁的货会随刷新换掉--。` | 需接线·数据/读数 | 长句 | 供稿 market |
| `src/engine/deepCopyCatalog.ts:19#10` | `在**万象仙录**翻看已点亮的条目，[[点空缺查看出处]]。新发现能++累积图鉴奖励++，凑到里程碑记得领赏。--同一条反复获得只算一次--。` | 需接线·数据/读数 | 长句 | 供稿 codex |
| `src/engine/deepCopyCatalog.ts:20#12` | `**问道星盘**上的星印会改变修行和招式。[[沿亮起的连线花悟道点]]，优先补主力招式，能++让每次出手更强++。分叉前先看两边，--互斥的星印只能选一边--。` | 需接线·数据/读数 | 长句 | 供稿 talents |
| `src/engine/deepCopyCatalog.ts:21#9` | `**天道星盘**能改变战斗和闭关的规则。[[花道韵领悟，再检查槽位]]，让法则在实战或闭关中触发，才能++留下破境所需的凭据++。--只学会却没装上不会生效--。` | 需接线·数据/读数 | 法务/长句 | 供稿 laws |
| `src/engine/deepCopyCatalog.ts:22#11` | `从**元婴分身**里选一个空闲的，[[指定扫塔、守炉或游历]]，就能++同时办几件事++。想找奇遇就派去游历，--积压来信会占住信箱--，回山先处理急信。` | 需接线·数据/读数 | 长句 | 供稿 clones |
| `src/engine/deepCopyCatalog.ts:23#9` | `在**重山祖庭**立宗，[[先招弟子，再按长处分派差事]]。留下守山弟子出征，夺下灵脉能++增添香火和收益++。--已经出征的人不能中途换岗--。` | 需接线·数据/读数 | 长句 | 供稿 sect |
| `src/engine/deepCopyCatalog.ts:24#11` | `在**五大名门**逐家看入门条件，[[选合自己流派的一家拜师]]。完成师门秘试、通过考校，能++拿到门派特权和道印++。--一世只能拜入一家--。` | 需接线·数据/读数 | 长句 | 供稿 school |
| `src/engine/deepCopyCatalog.ts:25#10` | `**天骄论道榜**上每位对手都有看家本事。[[先看招式再挑对手]]，闪开重击后出手，初胜能++拿威望和专属奖励++。--血契会让对手更难打--，先熟悉节奏。` | 需接线·数据/读数 | 长句 | 供稿 arena |
| `src/engine/deepCopyCatalog.ts:26#13` | `在**铭纹殿**选常用法宝，[[先洗练，再比较新旧副词条]]。选对加成能++补足剑伤或产出++。--重洗要花资源--，别为了品级换掉正好需要的效果。` | 需接线·数据/读数 | 长句 | 供稿 refining |
| `src/engine/deepCopyCatalog.ts:27#13` | `**轮回台**让你带着这一世的收获重新起步。[[先看兵解预览和可带走的东西]]，再定试炼。历世道果能++加快下世修行++，但--当世境界会重修--。` | 需接线·数据/读数 | 长句 | 供稿 prestige |
| `src/engine/deepCopyCatalog.ts:32#16` | `**长生宝匣**随修行积累。[[点挂机宝箱，查看待开数量]]，开匣能++拿到当前能用的物资++。--进度条已满也可能是有宝物待选--，记得看清匣内提示。` | 需接线·数据/读数 | 说明/长句 | 供稿 'hub:chest' |
| `src/engine/deepCopyCatalog.ts:33#14` | `**大道阶途**把剑、阵、丹、商、脉、星、宗七道的修行分开记。[[挑一道追踪]]，按下一阶缺的条件去做，升阶后++解锁这条道的新本事++。--越境挑战还要过考核--。` | 需接线·数据/读数 | 长句 | 供稿 'hub:dao' |
| `src/engine/deepCopyCatalog.ts:34#23` | `先在**破境**页看缺口。[[点还没达标的条件]]就能去补齐，过关后++境界和实力一起涨++。大境界可能要先斩心魔再承雷，--神识别提前用尽--。` | 需接线·数据/读数 | 长句 | 供稿 'hub:breakthrough' |
| `src/engine/deepCopyCatalog.ts:35#18` | `**兵器**决定出手方式。[[在同一槽位比较两件兵器]]，看看伤害、攻速和招式，换上合手的能++更稳地过关++。--面板战力没有算尽走位和反击的好处--。` | 需接线·数据/读数 | 长句 | 供稿 'gear:weapon' |
| `src/engine/deepCopyCatalog.ts:36#21` | `**兵形三阶**从御剑往返、重刀横扫起步。[[筑基后再看二阶]]，御剑有++分影双弧++，重刀有++护身反震++。图录第三阶写着万剑剑阵和山河镇压，--实战效果以入塔时生效的招式为准--。` | 需接线·数据/读数 | 长句 | 供稿 'gear:evolution' |
| `src/engine/deepCopyCatalog.ts:37#19` | `想养好**常用兵器**，[[先把强化推到五级]]，再看十级。跨过这些节点能++多涨一截伤害++。--连升会逐级扣灵石--，先核对总价。` | 需接线·数据/读数 | 法务 | 供稿 'gear:enhance' |
| `src/engine/deepCopyCatalog.ts:38#16` | `**升星突破**能打开更高的强化上限。[[强化到顶后备齐器魄和灵石]]，一星升到二星就能++继续练到四十级++。--只升星不会自动补满等级--。` | 需接线·数据/读数 | 法务/长句 | 供稿 'gear:star' |
| `src/engine/deepCopyCatalog.ts:39#21` | `**功法**要配合正在用的兵器。[[选定主修，再用神识或推演点参悟]]，练到分支能++换出新的合击打法++。--只学会却没装上--，进塔时用不出来。` | 需接线·数据/读数 | 长句 | 供稿 'gear:technique' |
| `src/engine/deepCopyCatalog.ts:43#18` | `**另铸**能打造一件新兵。[[先看选材和可能铸出的兵形]]，再决定是否定向，能++缩小选择范围++。--投入的材料会用掉--，先留够主力升星所需。` | 需接线·数据/读数 | 长句 | 供稿 'forge:smith' |
| `src/engine/deepCopyCatalog.ts:44#19` | `**本命契**认的是陪你出战的那件原物。[[核对名字和战绩，再立契]]，之后就能++沿本命路线培养++。--更换契主会牵动原有绑定--，别只凭外观选。` | 需接线·数据/读数 | 法务/长句 | 供稿 'annals:natal' |
| `src/engine/deepCopyCatalog.ts:45#23` | `**副词条**是法宝自带的额外加成。[[洗练后把两组并排比较]]，选中更合用的一组，就能++保留需要的属性++。--选定后另一组会舍去--。` | 需接线·数据/读数 | 说明 | 供稿 'refining:affixes' |
| `src/engine/deepCopyCatalog.ts:47#23` | `**天雷铭文**要靠自己接雷。[[选雷劫档次和支付方式]]，落雷前用神识或法宝护身，撑到最后才能++刻下铭文++。--劫雷越强，护身的余量越紧--。` | 需接线·数据/读数 | 财务/长句 | 供稿 'refining:payment' |
| `src/engine/deepCopyCatalog.ts:48#18` | `**五行相生**按水、木、火、土、金走。[[把水泉、灵田、丹台、坐垫、养剑池依次相邻摆放]]，沿这个顺序接回水泉，闭环能++提高全阵产出++。--多看一眼相克线--，免得挪错一格。` | 需接线·数据/读数 | 长句 | 供稿 'cave:layout' |
| `src/engine/deepCopyCatalog.ts:49#16` | `点**空灵田**选种，[[看成熟时间再下种]]。成熟后采下的草能++汲灵或换灵石++，有丹方也可以留作药材。--正在留养的珍株要另行处理--。` | 需接线·数据/读数 | 长句 | 供稿 'cave:farm' |
| `src/engine/deepCopyCatalog.ts:50#19` | `**奇观图纸**能让你建特殊建筑。[[点图纸看占地，再在空地摆好方向]]，把加成留给相邻的主力建筑，就能++让多格一起受益++。--占地有一格重叠也放不下--。` | 需接线·数据/读数 | 长句 | 供稿 'cave:wonders' |
| `src/engine/deepCopyCatalog.ts:51#19` | `在**护山大阵**选一处灵谷，[[看清敌人走哪条路再落阵]]。守住关口拿星，能++推进阵道、解锁后续关卡++。--别把火力全堆在敌人绕开的路上--。` | 需接线·数据/读数 | 长句 | 供稿 'cave:defense' |
| `src/engine/deepCopyCatalog.ts:52#21` | `**阵图**记住满意的布局。[[改阵前先保存]]，以后按图复建就能++省下逐格摆放的工夫++。--复建仍要灵石--，洞天核还得从库存另放。` | 需接线·数据/读数 | 财务 | 供稿 'cave:blueprint' |
| `src/engine/deepCopyCatalog.ts:53#18` | `**袖珍洞天**能把整阵的产出收进一颗核。[[连成五行闭环，产量达标后封装]]，把核嵌回新阵就能++腾出地方继续叠加产出++。--普通封装会清空原阵--，先看护阵费用。` | 需接线·数据/读数 | 财务/长句 | 供稿 'cave:pocket' |
| `src/engine/deepCopyCatalog.ts:56#25` | `**试药**靠两味灵草搭配。[[选好两味再核对库存]]，试成能++学会新方++。--试错也要用草--，紧缺的主药先留给常用丹方。` | 需接线·数据/读数 | 财务/法务 | 供稿 'alchemy:experiment' |
| `src/engine/deepCopyCatalog.ts:59#21` | `**战备丹**用于开战。[[点空槽装丹]]，进入实战就能++吃到开局增益++。--实战开始才扣药--，出发前确认库存，保命丹留给强敌。` | 需接线·数据/读数 | 财务 | 供稿 'alchemy:battle' |
| `src/engine/deepCopyCatalog.ts:61#23` | `**掌眼乘局**考你挑牌和估价。[[先从白注开局，选牌前看这一手能凑什么牌型]]，赢下牌局能++积累商道战绩++。--盲目追高注会让过关更难--。` | 需接线·数据/读数 | 财务/长句 | 供稿 'market:appraisal' |
| `src/engine/deepCopyCatalog.ts:62#19` | `**夜渡鬼市**的货先遮着真名。[[先免费查验，再按线索还价或竞拍]]，看准了能++省下一笔灵石++。--再压价可能让摊主收摊--，想要的货别贪最后一折。` | 需接线·数据/读数 | 长句 | 供稿 'market:night' |
| `src/engine/deepCopyCatalog.ts:63#20` | `**黑市奇货**有自己的倒计时。[[点开看价格和购买条件]]，暂时买不起就先锁住，能++跨刷新保留++。--没锁的奇货过时就走--。` | 需接线·数据/读数 | 说明 | 供稿 'market:oddity' |
| `src/engine/deepCopyCatalog.ts:64#23` | `**雅集**让你拿手头的余货换所需。[[先看客人要什么，再核对数量]]，成交能++积累交情，日后换到私藏++。--同场已换过的那笔不能再换--。` | 需接线·数据/读数 | 法务/长句 | 供稿 'market:gathering' |
| `src/engine/deepCopyCatalog.ts:67#15` | `**天机择宝**会摆出几件候选。[[逐件看招式和当前装备的差别]]，确认后就能++直接拿走选中的宝物++。--同一批只能选一件--。` | 需接线·数据/读数 | 法务/说明 | 供稿 'hub:pick' |
| `src/engine/deepCopyCatalog.ts:69#24` | `去**请星台**召唤护道人，[[把合适的星灵编进出战队伍]]，登塔时就有++同伴并肩作战++。--重复获得先攒副本和材料--，达到升阶要求再提升。` | 需接线·数据/读数 | 长句 | 供稿 'talents:guardians' |
| `src/engine/deepCopyCatalog.ts:71#16` | `**法则槽**决定哪些规则正在生效。[[槽满时先选要换下的旧法]]，再织入新法，能++按这次目标切换打法++。--换下的法则会暂停生效--，破境前核对真法数量。` | 需接线·数据/读数 | 法务/说明/长句 | 供稿 'laws:seal' |
| `src/engine/deepCopyCatalog.ts:72#21` | `**游历信札**里有见闻，也有急事。[[展开信件看清每个选项的代价]]，再回信，能++收下这趟游历带回的东西++。--拍卖出价会动用自己的灵石--。` | 需接线·数据/读数 | 长句 | 供稿 'clones:letters' |
| `src/engine/deepCopyCatalog.ts:73#21` | `**弟子**各有所长。[[招入后按灵根和特长安排岗位]]，再给常用弟子灌顶，能++提高他的本领++。--灌顶会用掉灵气和灵石--，先留出破境所需。` | 需接线·数据/读数 | 长句 | 供稿 'sect:disciples' |
| `src/engine/deepCopyCatalog.ts:75#18` | `**论道血契**会改变交手规则。[[看完限制再勾选，带契打赢对手]]，就能++争取更高的挑战奖励++。--难度会随契约增加--，先从一条试起。` | 需接线·数据/读数 | 说明 | 供稿 'arena:pacts' |
| `src/engine/deepCopyCatalog.ts:76#21` | `拿**登塔战绩**冲关时，[[先核对破境页要求的层数]]，再选能接近目标的起点。越过门槛能++补足登塔进度++，--还要留够灵气、神识和灵石--。` | 需接线·数据/读数 | 法务/长句 | 供稿 'combat:prepare' |
| `src/engine/deepCopyCatalog.ts:77#19` | `**镇妖碑**记着你击败过的妖王。[[斩杀后回来核对封赏，再拓印新纪录]]，就能++提高后续扫荡收益++。--重复击杀不会重发首杀奖励--。` | 需接线·数据/读数 | 法务 | 供稿 'combat:stele' |
| `src/engine/deepCopyCatalog.ts:78#19` | `进**幻境**做一场试招的梦，[[从三张签里挑一张配合兵形的]]，能++在这一局越战越强++。--出塔后签的加成会消失--，不必为下一局留着。` | 需接线·数据/读数 | 长句 | 供稿 'combat:dream' |
| `src/engine/deepCopyCatalog.ts:79#23` | `到**轮回渡口**先翻一遍此生战绩，[[核对继承清单和下世试炼]]，确认后再兵解。道果能++换来长久的修行便利++，--没列进传承的当世所得可能会失去--。` | 需接线·数据/读数 | 法务/长句 | 供稿 'prestige:preview' |
| `src/engine/deepCopyCatalog.ts:80#22` | `**天道试炼**给下一世加一道限制。[[先读禁用规则，再挑能完成的目标]]，达成后能++留下永久奖励++。--即使提前达标，限制也会持续到这世结束--。` | 需接线·数据/读数 | 长句 | 供稿 'prestige:trials' |
| `src/engine/deepCopyCatalog.ts:81#31` | `**九霄仙劫**是从大乘通往上界的一关。[[选好传承、斩过心魔，在落雷前护身]]，成功就能++飞升太初真仙++。--每次护身都有消耗--，把余量留给后几道雷。` | 需接线·数据/读数 | 长句 | 供稿 'prestige:ascension:start' |
| `src/engine/deepCopyCatalog.ts:83#22` | `**奇珍共鸣**要把对应珍品摆在一起。[[先看组合缺哪一件，再调整博古架]]，凑齐就能++激活额外加成++。--取下其中一件会让组合失效--。` | 需接线·数据/读数 | 长句 | 供稿 'codex:synergies' |
| `src/engine/deepCopyCatalog.ts:97#10` | `**${path.name}第${tier}阶·${name}**通常在[[${REALMS[realm].name}]]修成。先看这一阶的目标，${task}。达成后可获得++${reward}++。若要提前挑战，--先核对升阶页上提高的要求--。` | 需接线·数据/读数 | 法务 | 供稿 daoTierCopy() |
| `src/engine/progressionEconomy/homecoming.ts:38#5` | `这次所得已入账，眼下还没有能确认可做的一步。` | 需接线·数据/读数 | 财务 | 供稿 wait() |

### B. 旁证、旧分支和待证消费（不并入 A）


| 文件:行#列 | 原文字面（插值不展开） | 触达层 | 类型 | 载体 |
| --- | --- | --- | --- | --- |
| `src/cloud/client.ts:22#17` | `山雾未散，云阁暂隔；本地玉匣与存档码备份照常可用。` | 需接线·数据/读数 | 技术 | 文字/分支 |
| `src/cloud/client.ts:23#14` | `本机难以落笔，请先留好存档码。` | 需接线·数据/读数 | 技术 | 文字/分支 |
| `src/cloud/client.ts:24#15` | `卷页已有变化，请重新寻卷对照。` | 需接线·数据/读数 | 技术 | 文字/分支 |
| `src/cloud/client.ts:25#16` | `此卷太长，暂不能入云阁。请以本地存档码备份。` | 需接线·数据/读数 | 技术 | 文字/分支 |
| `src/cloud/client.ts:61#50` | `请先确认本机原卷完整，并从持卷的一页入山。` | 需接线·数据/读数 | 法务 | 文字/分支 |
| `src/cloud/client.ts:112#21` | `云阁未寻到这一卷，请核对四词与次序。` | 需接线·数据/读数 | 法务 | 文字/分支 |
| `src/components/hub/HubMountain.tsx:368#62` | `灵石已备齐，淬锋主兵刃立刻拉升输出` | 非主链/待证 | 技术 | 文字/分支 |
| `src/components/hub/HubMountain.tsx:567#24` | `存档与设置` | 非主链/待证 | 技术 | 属性 @aria-label |
| `src/components/hub/HubMountain.tsx:568#19` | `存档与设置` | 非主链/待证 | 技术 | 属性 @title |
| `src/components/hub/HubMountain.tsx:686#16` | `轻点破境印，迈入下一重境界。` | 非主链/待证 | 说明 | 属性 @hint |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:34#22` | `无需退场，一口气往前冲；战损过高随时可点右上角「稳妥离塔」。` | 条件/非默认链 | 说明 | 文字/分支 |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:47#20` | `新机制 · 挂机产速首次翻倍` | 条件/非默认链 | 财务 | 文字/分支 |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:60#16` | `「十关既破，头顶星穹裂开一道金缝——一万年前陨落的古修大能残影正回应你的剑意。单打独斗太慢，拿上这十张请星令，去请星台亲手召出你的首位护道人！」` | 条件/非默认链 | 长句 | 文字/分支 |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:75#16` | `「连斩二十五关，杀伐之气已引动塔内煞脉——心魔缠上剑脊既是凶险，也是肥肉。敢扛高档劫煞，斩出的秘匣与灵石成倍往上翻！」` | 条件/非默认链 | 长句 | 文字/分支 |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:77#22` | `连闯积攒心魔值：心魔越高，怪越凶且会刷出劫煞宝怪/魔将，同时心魔奖池与高爆秘匣倍率大涨。见好就收点「稳妥离塔」，败退会损失部分未锁奖池。` | 条件/非默认链 | 技术/说明/长句 | 文字/分支 |
| `src/components/panels/tower/GrandMilestoneBanner.tsx:89#16` | `「玄鳞妖蟒伏诛，青林外域彻底打穿！你这一身炼气根基已经压不住了——回仙山渡九雷破入筑基，后崖藏着一块旧历仙窍，五方洞府正等你开阵聚灵。」` | 条件/非默认链 | 长句 | 文字/分支 |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:170#59` | `十连请星、压炉上品丹、核对下阶段囤货` | 非主链/待证 | 法务 | 文字/分支 |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:293#44` | `就绪：点击任意控件或触发 Canvas 特效验证完整 V11 交互。` | 非主链/待证 | 技术/说明 | 文字/分支 |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:404#69` | `演播台模块切换` | 非主链/待证 | 说明 | 属性 @aria-label |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:465#46` | `点击撤出世界 BOSS 战场。` | 非主链/待证 | 说明 | 文字/分支 |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:593#17` | `切换 3 选 1 揭幕仪式` | 非主链/待证 | 说明 | JSX正文 |
| `src/components/playerLoop/V11ShowcaseHarness.tsx:600#17` | `切换 9 件收藏升星图鉴` | 非主链/待证 | 说明 | JSX正文 |
| `src/components/relic/Forge.tsx:167#22` | `向左拉回锋，向右送出去势，点按切换` | 非主链/待证 | 说明 | 属性 @aria-label |
| `src/components/relic/Forge.tsx:201#44` | `，点按或向下拖动` | 非主链/待证 | 说明 | 属性 @aria-label |
| `src/components/relic/Forge.tsx:379#11` | `撤销` | 非主链/待证 | 法务 | JSX正文 |
| `src/components/relic/Forge.tsx:494#13` | `先试演，看同一个对手挨了几击。落锤后还要确认，才会耗材改招。接力要先牵引，候招要先蓄力。` | 非主链/待证 | 说明 | JSX正文 |
| `src/components/relic/Forge.tsx:501#16` | `假定已立契并成器，未扣料。` | 非主链/待证 | 财务 | JSX正文 |
| `src/data/alchemyDepth.ts:4#86` | `每炉保底出上品丹，且每成 1 颗返还 22 点神识。` | 需接线·数据/读数 | 财务 | 供稿 effect |
| `src/data/alchemyDepth.ts:6#85` | `所有炼丹触发双倍成丹的概率 +35%。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/alchemyDepth.ts:8#81` | `每炉 25% 概率触发丹劫，手动镇住直接爆 2 颗 1.6 倍药效的仙品丹。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/alchemyDepth.ts:15#54` | `擂台闪避冷却快 35%，爬塔移速更快。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/arena.ts:48#55` | `Q 主动战技冷却时间减半（×0.50）。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/arena.ts:51#54` | `飞剑暴击 35% 概率唤落天雷并充能 8 怒气。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/arena.ts:55#57` | `怒气自然积蓄 ×2，释放神通后立即返还 25 怒气。` | 需接线·数据/读数 | 财务 | 供稿 desc |
| `src/data/ascension.ts:28#18` | `每级让下界灵气产出倍率 +1.2（1 级就是 ×2.2）。` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/ascension.ts:32#18` | `解锁上界灵草种子，并提高灵田变异出仙草的概率。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/ascension.ts:34#18` | `每级提高深渊妖王和离线扫荡掉落上界仙宝的概率。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/ascension.ts:36#18` | `每级每小时自动产出 7.2 点道韵，在线和离线都结算。` | 需接线·数据/读数 | 财务 | 供稿 description |
| `src/data/caveDao/defenseData.ts:13#28` | `有46%概率闪避，打骨师或血量低于40%的怪伤害翻倍。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/caveDao/defenseData.ts:20#28` | `射程365，单发158物伤，有45%概率打出双倍。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/caveDao/defenseData.ts:34#28` | `降低35点法抗4秒，有32%概率让敌人变兔1.5秒。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/caveDao/defenseData.ts:129#25` | `拆除任意塔返还90%灵气，方便换塔补防。` | 需接线·数据/读数 | 财务 | 供稿 desc |
| `src/data/caveDao/defenseData.ts:151#25` | `召唤分身冷却从16秒降到13秒，更快补防。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/caveDao/defenseData.ts:152#25` | `陨火冷却从45秒降到36秒，能更频繁清场。` | 需接线·数据/读数 | 技术 | 供稿 desc |
| `src/data/codex.ts:178#24` | `元婴分身游历，结算游记或竞得拍品` | 需接线·数据/读数 | 财务 | 供稿 expandEntry() |
| `src/data/constellations.ts:7#90` | `溢出暴击率转为吸血，战利品掉落翻倍。` | 需接线·数据/读数 | 财务 | 供稿 description |
| `src/data/constellations.ts:9#87` | `每隔几秒冻结敌方弹幕，并缩短闪避冷却。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/daoAttachment.ts:93#33` | `每 5 秒引爆丹毒炸范围毒焰并挂毒，溢出治疗 50% 转临时护盾。` | 需接线·数据/读数 | 财务 | 供稿 summary |
| `src/data/daoAttachment.ts:104#33` | `每秒把回血折算为近身震荡真伤，挨打自动反震敌人 35% 定力与反伤。` | 需接线·数据/读数 | 财务 | 供稿 summary |
| `src/data/daoAttachment.ts:115#33` | `战技 Q 伤害与破定最高 +25%，每次暴击缩短星宿落影冷却 0.4 秒。` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/daoAttachment.ts:116#33` | `放大招连轰 3 颗帝星，立刻为全体护道人回 25 怒并把斗转星移冷却减半。` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/daoLadder.ts:27#42` | `剑道附身(2阶断墨斩杀)、第 1 枚剑格、下世剑道凭证` | 需接线·数据/读数 | 法务 | 供稿 tiers |
| `src/data/daoLadder.ts:45#17` | `打通任督大周天，依次切换 3 条行气路线，每条都要实际用过` | 需接线·数据/读数 | 说明 | 供稿 tiers |
| `src/data/daoLadder.ts:61#48` | `宗道附身(1阶护法随行)、化神立宗资格` | 需接线·数据/读数 | 法务 | 供稿 tiers |
| `src/data/daoLadder.ts:87#53` | `去「锁妖塔」击败任意妖王，立即结算并额外获得 25 器魄` | 需接线·数据/读数 | 财务 | 供稿 combat |
| `src/data/daoLadder.ts:101#21` | `论道台连胜后落下一缕星光，镶嵌对应星核即可完成验证。` | 需接线·数据/读数 | 技术 | 供稿 arena |
| `src/data/daoLadder.ts:142#69` | `入塔挨打自动反震 35% 敌方定力，回血折算真伤。` | 需接线·数据/读数 | 财务 | 供稿 meridian_innate |
| `src/data/daoLadder.ts:143#77` | `入塔战技 Q 伤害破定 +25%，暴击减星宿冷却。` | 需接线·数据/读数 | 技术 | 供稿 talent_sovereign |
| `src/data/destinies.ts:11#18` | `丹毒不再降低突破成功率，且丹毒转化为战力的倍率直接 ×2.2，开局即走邪修无敌路！` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/destinies.ts:110#18` | `每级永久增加 +80 神识底蕴与 +25% 溢出灵气的凝露转化效率。` | 需接线·数据/读数 | 财务 | 供稿 description |
| `src/data/fiveDomainsContract.ts:57#14` | `可拖动缩放的宗门全景画卷，经营洞府、丹房、仙坊、宗门与云巅大道` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/fiveDomainsContract.ts:99#14` | `坐禅吐纳、经脉冲穴、奇经行气、道体乘区与破境渡劫合一总台` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/fiveDomainsContract.ts:197#16` | `建议预留灵石与寻仙令，黑市奇货可锁留跨闭关` | 需接线·数据/读数 | 财务 | 供稿 hoardHint |
| `src/data/fiveDomainsContract.ts:450#25` | `首息吐纳后转后台自动时钟` | 需接线·数据/读数 | 技术 | 供稿 retiresOrAutomates |
| `src/data/glossary.ts:128#56` | `轻点一次，立刻多攒些灵气。` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/glossary.ts:129#16` | `回仙山，轻点中央打坐的修士。` | 需接线·数据/读数 | 说明 | 供稿 howToGain |
| `src/data/glossary.ts:138#61` | `贯通任督后，能切换体内行气路线。` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/glossary.ts:140#37` | `溢出灵气` | 需接线·数据/读数 | 财务 | 供稿 term |
| `src/data/glossary.ts:151#50` | `重抽法宝的附加本领，不满意能保留原样。` | 需接线·数据/读数 | 法务 | 供稿 summary |
| `src/data/glossary.ts:179#16` | `在法则星穹选已学法则，点击装上。` | 需接线·数据/读数 | 说明 | 供稿 howToGain |
| `src/data/grandTower.ts:145#35` | `分身并行` | 需接线·数据/读数 | 技术 | 供稿 domain() |
| `src/data/herbs.ts:71#18` | `【变异珍品】青灵草挨着灵泉有概率变异长出，可点亮稀有图鉴。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/herbs.ts:100#18` | `带毒的灵草，有概率变异出黑玉毒鳞。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/herbs.ts:106#18` | `寒性灵花，有概率变异出冰霜花粉。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/herbs.ts:127#51` | `分身游历拿到的灵稻种，4 小时成熟，有概率变异出凝露玉兰。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/herbs.ts:133#18` | `上界常见灵草，15 分钟成熟，有概率变异出星露灵蕨。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/herbs.ts:140#18` | `上界高阶灵莲，4 小时成熟，有概率变异出虚空仙兰。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/karmaRealms.ts:19#13` | `异火丹劫出仙品概率翻倍，战备丹效果永久 +35%。` | 需接线·数据/读数 | 技术 | 供稿 reward |
| `src/data/laws.ts:40#13` | `丹毒增益衰减线从 600 拉高到 2400；每 3 次毒爆自动回 12 点大招怒气（幻境 35% 概率触发）。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/laws.ts:50#13` | `飞剑暴击有 30% 概率再打一次同等伤害。虚空剑影还能引雷，造成 1.1 倍剑伤。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/laws.ts:55#13` | `离线满收益延长 12 小时，凝露产量变为 1.6 倍。每满 4 小时送高阶灵草，有 50% 概率拿到 4 份。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/laws.ts:62#13` | `每次护宗合击有 32% 概率打出 2.2 倍伤害，同时引来落雷和星轨光束。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/laws.ts:87#13` | `放大招每打中 1 个敌人返还 5 点怒气，单次大招最多返还 25 点。` | 需接线·数据/读数 | 财务 | 供稿 effect |
| `src/data/laws.ts:92#13` | `离线扫荡每结算 5 次额外白送 1 次全额扫荡（灵石、道韵、掉落照拿）。` | 需接线·数据/读数 | 财务 | 供稿 effect |
| `src/data/laws.ts:106#17` | `装上后离线结算拿到 1 次凝露或额外高阶灵草` | 需接线·数据/读数 | 财务/技术 | 供稿 sumeru_wheel |
| `src/data/laws.ts:113#19` | `装上后离线结算触发 1 次额外扫荡` | 需接线·数据/读数 | 财务/技术 | 供稿 mirror_imprint |
| `src/data/lore.ts:39#18` | `首通拿奖：每过 5 层拿镇妖碑奖励，附身大道随阶位和小游戏战绩同步变强。` | 低·手动卷/帮助 | 技术 | 供稿 steps |
| `src/data/lore.ts:53#16` | `建造对比：点空地选建筑，先看相邻五行相生收益，确认后再扣灵石。` | 低·手动卷/帮助 | 法务 | 供稿 steps |
| `src/data/lore.ts:65#11` | `选中兵器先看换装后的战力。常用的那把优先强化，练到上限再升星。` | 低·手动卷/帮助 | 说明 | 供稿 role |
| `src/data/lore.ts:69#16` | `满级升星：强化满后主按钮变成【升星突破】，解锁下 20 级上限。` | 低·手动卷/帮助 | 说明 | 供稿 steps |
| `src/data/lore.ts:92#7` | `只会分解未穿戴、未锁定的闲置武器，已点亮的图鉴永久保留不会丢。` | 低·手动卷/帮助 | 法务 | 供稿 tips |
| `src/data/lore.ts:136#17` | `卡点压上品：进度条进金色区间时点【压炉】，稳出高收益上品丹。` | 低·手动卷/帮助 | 说明 | 供稿 steps |
| `src/data/lore.ts:140#7` | `挂机自动炼的普通聚气丹存超 20 颗后，去【玉瓶】合成上品或反哺最划算。` | 低·手动卷/帮助 | 财务 | 供稿 tips |
| `src/data/lore.ts:169#7` | `亲传护法会直接进锁妖塔和擂台帮你输出。` | 低·手动卷/帮助 | 技术 | 供稿 tips |
| `src/data/lore.ts:175#11` | `选中常用法宝，洗练后对照新旧词条再决定留哪组。化神后还能引雷刻铭。` | 低·手动卷/帮助 | 技术/说明 | 供稿 role |
| `src/data/lore.ts:188#7` | `洗练后可以自己选「换新词条」还是「保留旧词条」，绝不会强制覆盖。` | 低·手动卷/帮助 | 法务 | 供稿 tips |
| `src/data/lore.ts:195#11` | `合体后用道韵学法则，装进槽位再去实战或闭关。实际触发过的法则才能算作破境凭据。` | 低·手动卷/帮助 | 法务 | 供稿 role |
| `src/data/lore.ts:199#16` | `触发升级真法：装上后在战斗或离线结算里触发 1 次即完成验证，计入大乘和飞升条件。` | 低·手动卷/帮助 | 财务/技术 | 供稿 steps |
| `src/data/lore.ts:202#7` | `合体开 2 槽、大乘开第 3 槽、飞升开第 4 槽；只有完成触发验证的「真法」算突破门槛。` | 低·手动卷/帮助 | 技术 | 供稿 tips |
| `src/data/lore.ts:212#17` | `选专精与试炼：挑下一世主修道途和天道试炼，确认后点【兵解重修】。` | 低·手动卷/帮助 | 法务 | 供稿 steps |
| `src/data/lore.ts:227#15` | `存多套方案：点【方案与道心】存 3 套加点随时切换，每世首次【洗点】免费。` | 低·手动卷/帮助 | 说明 | 供稿 steps |
| `src/data/lore.ts:240#17` | `打考校升职：先领完师门任务奖励，再打擂台考校升职，特权倍率越高。` | 低·手动卷/帮助 | 技术/说明 | 供稿 steps |
| `src/data/lore.ts:283#14` | `天书半卷，写入此身。` | 低·手动卷/帮助 | 技术 | 供稿 REALM_VERSES |
| `src/data/marketDao/artifacts.ts:15#37` | `打出同花、同花顺或同花葫芦时，倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:16#33` | `每有1张万象牌参与计分，这一手倍率×2。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:17#41` | `打出5张同本色的牌，倍率×3.5。万象按原色算。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:18#41` | `用2种本色凑成同花、同花顺或同花葫芦，倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:19#42` | `每有1张赤丹参与计分，这一手倍率×1.4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:23#38` | `用太初凑出顺子或同花顺时，倍率×5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:24#38` | `用4张牌凑出顺子或同花顺时，倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:25#36` | `每有1张偶数牌参与计分，这一手倍率×1.4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:26#34` | `顺子或同花顺的两端相差至少6点时，倍率×5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:28#40` | `杰、凰、尊计分多响1次。留手时每张倍率×1.4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:33#42` | `杰、凰、尊同时参与计分，这一手倍率×6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:35#35` | `每市首次出牌吞掉最右留手牌，永久加双倍点数的底分和2倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:36#37` | `每弃牌1次，本局这件秘器永久加2倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:37#34` | `用工艺或化骨散每删1张牌，倍率乘数永久增加0.35。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:38#34` | `牌库只剩43张或更少时，每手倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:39#37` | `只出1张牌且点数不超过5时，倍率×5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:42#33` | `每存5两，倍率乘数加0.2。过关每剩1锤多得2两。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:43#35` | `每留1张玄铁牌在手里，倍率额外×1.7。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:44#35` | `出牌后手里还留着至少5张牌，倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:45#42` | `手里留下至少2张点数相同的牌，倍率×2.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:46#40` | `每留1张灵石牌在手里，这一手倍率×2。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:47#37` | `手里留下至少3张同花色的牌，倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:50#40` | `每打出1张带镀层或印记的牌，倍率×1.4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:51#35` | `每打出1张带血契红印的牌，倍率×2。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:52#38` | `本局开过至少2次血契暗匣，每手倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:53#37` | `本局开启暗匣抽到过额外暗规，每手倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:54#35` | `只打出2张牌且凑成对子时，倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:57#37` | `计分牌的原始花色凑齐4种时，倍率×6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:58#33` | `场上刚好有5件秘器时，每手倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:59#39` | `至少2张牌计分且都带镀层时，倍率×5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:60#33` | `本市只剩最后1次出牌机会时，倍率×5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:66#37` | `凑同花时，所有花色都能互通。每种本色让倍率×1.3。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:67#34` | `每打出1次同花类牌型，倍率乘数永久增加0.6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:68#36` | `每张计分的青阵或幽符牌，倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:70#34` | `每次打出顺子或同花顺，倍率乘数永久增加1。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:71#35` | `打出顺子或同花顺时，每张计分牌倍率×1.6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:74#37` | `每张计分的凰牌多响2次，每次再加6倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:75#38` | `每张杰、凰、尊参与计分时，倍率×1.8。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:76#34` | `每有1张杰、凰、尊计分，倍率乘数永久增加0.2。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:78#32` | `本局每永久移除1张牌，倍率乘数增加0.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:79#35` | `牌库剩下30张或更少时，每手倍率×8。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:80#32` | `只出1张牌时，倍率乘数永久增加0.4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:83#38` | `本市还没弃过牌时，每次出牌倍率×4。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:84#36` | `每留下1张玄铁牌，倍率乘数永久增加0.25。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:85#36` | `每留1张牌在手里，这一手的倍率×1.25。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:87#33` | `本市只剩最后1次出牌机会时，倍率×6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:88#33` | `本局每开过1次血契暗匣，倍率乘数增加0.6。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:89#36` | `每张鎏金牌计分时，每响1次额外让倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:90#35` | `本局每出1次牌，倍率乘数增加0.2。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:91#35` | `本局每跳过1市，倍率乘数增加0.8。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:92#37` | `本局每花10两，倍率乘数增加0.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:93#35` | `本局每买1阶行会契券，倍率乘数增加1。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:94#34` | `打出顺子或同花顺，倍率×8，所有计分牌再响1次。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:95#38` | `手里每留1张玄铁牌，倍率额外×2.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:96#33` | `每张计分牌多响1次，每次额外加8倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/artifacts.ts:97#34` | `每过1坊，倍率乘数永久增加1，进入九幽再翻倍。` | 需接线·数据/读数 | 技术/说明 | 供稿 relic() |
| `src/data/marketDao/catalog.ts:78#31` | `有赝品，眼力乘二点五。辨伪诛心也不再折价。` | 需接线·数据/读数 | 财务 | 供稿 tool() |
| `src/data/marketDao/catalog.ts:85#32` | `留足十二两，眼力翻倍。` | 需接线·数据/读数 | 财务 | 供稿 tool() |
| `src/data/marketDao/challenges.ts:2#12` | `52张全镀鎏金，计分倍率×1.5，碎掉的牌永久消失。` | 需接线·数据/读数 | 技术/说明 | 供稿 [ ↵   ['碎金之夜', '52张全镀鎏金，计分倍率×1.5，碎掉的牌永 |
| `src/data/marketDao/challenges.ts:3#12` | `开局0两，全程没有利息。开暗匣或卖秘器筹钱。` | 需接线·数据/读数 | 财务 | 供稿 [ ↵   ['碎金之夜', '52张全镀鎏金，计分倍率×1.5，碎掉的牌永 |
| `src/data/marketDao/challenges.ts:19#12` | `出牌时如果存银超过10两，这一手的倍率减半。` | 需接线·数据/读数 | 技术/说明 | 供稿 [ ↵   ['碎金之夜', '52张全镀鎏金，计分倍率×1.5，碎掉的牌永 |
| `src/data/marketDao/decks.ts:4#57` | `6个秘器位，利息上限10两，每市只能出3次。` | 需接线·数据/读数 | 财务 | 供稿 text |
| `src/data/marketDao/decks.ts:5#56` | `6张玄铁牌，每张留手倍率×1.5。多摸1张，少弃1次。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/decks.ts:9#60` | `每市只能出2次，基础倍率×2.2。每跳1市额外得5两。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/legacyTreasures.ts:51#12` | `风过空阶，不留足印。` | 需接线·数据/读数 | 财务 | 供稿 'odd-4' |
| `src/data/marketDao/magic.ts:16#28` | `永久移除选中的2张牌，牌库至少保留12张。` | 需接线·数据/读数 | 说明 | 供稿 spell() |
| `src/data/marketDao/magic.ts:18#26` | `选中的2张牌各升1点，13点升为太初。` | 需接线·数据/读数 | 说明 | 供稿 spell() |
| `src/data/marketDao/magic.ts:19#28` | `把1张牌改成玄铁，留在手里时倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 spell() |
| `src/data/marketDao/magic.ts:20#28` | `给1张牌点翠，这张牌每次计分加8倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 spell() |
| `src/data/marketDao/magic.ts:25#26` | `复制1张牌放回牌库，保留原牌的镀层和印记。` | 需接线·数据/读数 | 法务 | 供稿 spell() |
| `src/data/marketDao/magic.ts:26#27` | `选中的2张牌各降1点，太初降为13点。` | 需接线·数据/读数 | 说明 | 供稿 spell() |
| `src/data/marketDao/poker.ts:43#38` | `首次出牌倍率×0.7。只剩1次时优先按倍率×2算。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:45#39` | `只打1张时倍率×3，打满5张时倍率×0.7。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:47#36` | `赤丹不加底分。有青阵参与计分时倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:49#40` | `只打1种花色时倍率减半，打齐4色时倍率×3。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:51#36` | `偶数牌不加底分，计分牌全是奇数时倍率×2。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:52#38` | `存银达到15两时倍率减半，不足5两时倍率×2。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:61#37` | `只打1、3或5张牌时，这一手的倍率减半。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:62#36` | `本市过关不发存银利息，底银与余锤奖励照发。` | 需接线·数据/读数 | 财务 | 供稿 text |
| `src/data/marketDao/poker.ts:65#38` | `本市目标分再乘3倍，尽量打出高倍率组合。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/poker.ts:67#39` | `进市扣掉一半存银，每扣1两，本市倍率加1。` | 需接线·数据/读数 | 技术/说明 | 供稿 text |
| `src/data/marketDao/rules.ts:17#37` | `头两件真名与品相被遮，可凭估价辨出端倪。` | 需接线·数据/读数 | 财务 | 供稿 text |
| `src/data/marketDao/skipTags.ts:9#21` | `随机3张牌镀鎏金，下市优先摸到，计分倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 tags |
| `src/data/marketDao/skipTags.ts:10#21` | `随机2张牌镀玄铁，留在手里每张倍率×1.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 tags |
| `src/data/marketDao/skipTags.ts:13#21` | `立刻移除3张最低点数的牌，至少留1张。` | 需接线·数据/读数 | 说明 | 供稿 tags |
| `src/data/marketDao/stakes.ts:3#41` | `散市过关不再给底银，剩余出牌奖励和利息照发。` | 需接线·数据/读数 | 财务 | 供稿 text |
| `src/data/marketDao/vouchers.ts:4#22` | `每市利息上限翻倍` | 需接线·数据/读数 | 财务 | 供稿 groups |
| `src/data/marketDao/vouchers.ts:4#34` | `每市利息上限变成4倍` | 需接线·数据/读数 | 财务 | 供稿 groups |
| `src/data/marketDao/vouchers.ts:9#34` | `改牌工艺只收原价的四分之一，向上取整` | 需接线·数据/读数 | 财务 | 供稿 groups |
| `src/data/meridianDao/trials.ts:26#36` | `最多引三股气，留一股护身，其余送往选中的气路。` | 需接线·数据/读数 | 说明 | 供稿 text |
| `src/data/meridianDao/trials.ts:64#43` | `留足三点气血，选破封和贯冲一息。` | 需接线·数据/读数 | 财务 | 供稿 pulse() |
| `src/data/milestoneScripts.ts:32#18` | `轻点山顶人物开始吐纳，攒够灵气立刻冲开第一处穴位。` | 条件/非默认链 | 说明 | 供稿 firstStep |
| `src/data/milestoneScripts.ts:51#15` | `灵气产速 ×3.25 · 开启灵石来源` | 条件/非默认链 | 财务 | 供稿 payoff |
| `src/data/milestoneScripts.ts:87#37` | `留意劫煞积累。继续连闯争取更多战利品，或主动撤回结算劫池。` | 条件/非默认链 | 财务/法务 | 供稿 firstStep |
| `src/data/milestoneScripts.ts:124#18` | `前往气海经脉冲开「剑骨穴」，立刻多凝聚 1 柄飞剑并肩输出。` | 条件/非默认链 | 技术 | 供稿 firstStep |
| `src/data/milestoneScripts.ts:225#18` | `点击【拓印第 10 层】锁定高阶挂机基准，并领取镇妖碑永久加成。` | 条件/非默认链 | 说明 | 供稿 firstStep |
| `src/data/milestoneScripts.ts:330#18` | `在洞府大周天与产灵达标后点击【封装洞天核】，将旧阵完整带入新阵叠加。` | 条件/非默认链 | 说明 | 供稿 firstStep |
| `src/data/natalCraft/catalog/gearDepth.ts:217#15` | `暴击率 +12%，闪避冷却缩减 25%。` | 非主链/待证 | 技术 | 供稿 desc |
| `src/data/natalCraft/catalog/gearDepth.ts:269#15` | `弹反冷却 −25%，破定效率 +40%。` | 非主链/待证 | 技术 | 供稿 desc |
| `src/data/natalCraft/catalog/gearSets.ts:62#41` | `战备丹有概率免消耗，暴击引爆火莲。` | 非主链/待证 | 技术 | 供稿 bonuses |
| `src/data/natalCraft/catalog/gearSets.ts:65#37` | `击杀敌人下灵石雨，黑市出奇货概率提高。` | 非主链/待证 | 技术 | 供稿 bonuses |
| `src/data/natalCraft/catalog/refining.ts:55#50` | `暴击倍率加 0.40，例如从 1.50 倍提高到 1.90 倍。` | 非主链/待证 | 技术/说明 | 供稿 description |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:77#7` | `【毒爆流核心】把身上的丹毒转为高额毒伤（丹毒越多倍率越高），配废丹和万毒丹战力飙升。` | 非主链/待证 | 技术/说明 | 供稿 description |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:137#57` | `暴击倍率 +0.42，放大招时落天雷。` | 非主链/待证 | 技术/说明 | 供稿 technique() |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:147#59` | `暴击率 +11%、暴击倍率 +0.53，放大招时落天雷。` | 非主链/待证 | 技术/说明 | 供稿 technique() |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:226#55` | `炼丹品质 +12%、暴击倍率 +0.45，放大招落天雷。` | 非主链/待证 | 技术/说明 | 供稿 relic() |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:236#57` | `暴击率 +12%、暴击倍率 +0.75，放大招唤雷暴。` | 非主链/待证 | 技术/说明 | 供稿 relic() |
| `src/data/natalCraft/catalog/relicsAndTechniques.ts:269#62` | `暴击率 +9%、暴伤倍率 +1.1，放大招唤雷暴且击杀回血。` | 非主链/待证 | 技术/说明 | 供稿 relic() |
| `src/data/playerLoopContract.ts:451#25` | `心魔贪宝妖与妖将乱入率翻倍，劫池倍率 +0.5×，战败劫池折损降至 15%` | 需接线·数据/读数 | 技术/说明 | 供稿 effectSummary1Star |
| `src/data/playerLoopContract.ts:452#25` | `劫池倍率 +1.2×，斩杀心魔化身额外产 1 份镇世魂晶并刷新金光单元` | 需接线·数据/读数 | 技术/说明 | 供稿 effectSummary5Star |
| `src/data/playerLoopContract.ts:495#25` | `每拥有 1 件其他太古神器，全队攻防与修为产速 +12%；轮回可额外保留 1 道命格` | 需接线·数据/读数 | 财务 | 供稿 effectSummary1Star |
| `src/data/playerLoopContract.ts:648#17` | `开启 5×5 洞府摆五行练功大阵翻倍涨修为，同步开 2 号护道席位与武器 Lv.40 上限` | 需接线·数据/读数 | 技术 | 供稿 rewardHook |
| `src/data/playerLoopContract.ts:679#15` | `每 8 枚镇世魂晶可换 1 枚信物，先留足 24 枚再换其他物品` | 需接线·数据/读数 | 财务 | 供稿 hoardTip |
| `src/data/prestige/destiny.ts:16#5` | `秘境寻宝，掉落倍率 ×2` | 需接线·数据/读数 | 技术/说明 | 供稿 reading() |
| `src/data/realms.ts:70#5` | `解锁天道星盘，可以花道韵学习并装备终局法则。` | 需接线·数据/读数 | 技术 | 供稿 realm() |
| `src/data/roguelike.ts:17#55` | `60% 概率得「千峰剑雨」；失败扣 20% 血量。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/roguelike.ts:26#54` | `35% 概率得紫星仙芝和 420 灵石；失败扣 16% 血量。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/roguelike.ts:32#18` | `神秘游商提灯路过，愿意跟你做笔交易。` | 需接线·数据/读数 | 财务 | 供稿 description |
| `src/data/roguelike.ts:40#29` | `魔尊交易` | 需接线·数据/读数 | 财务 | 供稿 name |
| `src/data/schools.ts:33#17` | `剑类寻宝权重 ×1.45，入塔自带一层剑意，升阶解锁弹反三道青霄剑影。` | 需接线·数据/读数 | 技术 | 供稿 privileges |
| `src/data/schools.ts:45#17` | `试药保留主药，成丹返还神识，灵田变异率 +16%，升阶解锁九转续命丹免死。` | 需接线·数据/读数 | 财务 | 供稿 privileges |
| `src/data/schools.ts:59#22` | `玄天镇派阵印：Q 落阵持久强化并破定翻倍，碎阵眼返还怒气。` | 需接线·数据/读数 | 财务 | 供稿 grandmasterMark |
| `src/data/schools.ts:178#23` | `真传：击碎敌方召唤物/阵眼返还 25 怒气` | 需接线·数据/读数 | 财务 | 供稿 label |
| `src/data/schools.ts:187#23` | `护法：暴击 20% 概率触发天机落宝真伤` | 需接线·数据/读数 | 技术 | 供稿 label |
| `src/data/sectRivals.ts:100#11` | `上古传续至今的九州共主仙庭，囊括五行兵法与上古大阵，唯宗道登峰造极者方有资格叩其南天门。` | 需接线·数据/读数 | 法务 | 供稿 lore |
| `src/data/sectRts.ts:105#41` | `主帅技能冷却 −10%` | 需接线·数据/读数 | 技术 | 供稿 tip |
| `src/data/sectRts.ts:116#72` | `合围倍率 1.45 倍` | 需接线·数据/读数 | 技术/说明 | 供稿 passive |
| `src/data/sectRts.ts:118#72` | `己方防守倍率 +12%` | 需接线·数据/读数 | 技术/说明 | 供稿 passive |
| `src/data/sectRtsRelics.ts:22#20` | `夺点触发「掠火加速」半径 +30%，并返还 2 兵入点` | 需接线·数据/读数 | 财务 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:35#15` | `主帅双技冷却额外 −6%` | 需接线·数据/读数 | 技术 | 供稿 soulDesc |
| `src/data/sectRtsRelics.ts:87#20` | `剑傀命中计入合围路数，单营也能借傀合围` | 需接线·数据/读数 | 财务 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:94#20` | `合围失防停火 +1.5s，合围总倍率 +0.12` | 需接线·数据/读数 | 技术/说明 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:137#15` | `炼剑炉防御系数 +0.25，单炉权重 +0.2` | 需接线·数据/读数 | 技术 | 供稿 soulDesc |
| `src/data/sectRtsRelics.ts:212#20` | `援兵线留守阈值由 70% 放宽至 62%` | 需接线·数据/读数 | 技术 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:219#20` | `施放小技「催生」时，邻近 1 座己营同步获半效催生` | 需接线·数据/读数 | 技术 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:225#15` | `每 10s 将近期 8% 阵亡兵力返还至祖庭` | 需接线·数据/读数 | 财务 | 供稿 soulDesc |
| `src/data/sectRtsRelics.ts:226#20` | `返还比例提至 14%，且叠加 10 点战意` | 需接线·数据/读数 | 财务 | 供稿 signatureDesc |
| `src/data/sectRtsRelics.ts:240#72` | `悲愿回能 +12%，技能冷却 −4%` | 需接线·数据/读数 | 技术 | 供稿 soulDesc |
| `src/data/sectRtsRelics.ts:309#14` | `蛊毒器灵 · 双技冷却 −${Math.round(Math.min(0.25, RTS_RELIC_EFFECTS.poison[r] * scale) * 100)}%${scaleTag}` | 需接线·数据/读数 | 技术 | 供稿 describeRelicBaseEffect() |
| `src/data/sectRtsTutorial.ts:19#29` | `按住青玉主峰，拖到中脉松手。也可依次点两峰。` | 需接线·数据/读数 | 说明 | 供稿 dispatch |
| `src/data/sectRtsTutorial.ts:33#32` | `中脉已定。轻点青玉主峰，唤出莲花令。` | 需接线·数据/读数 | 说明 | 供稿 openRally |
| `src/data/sectRtsTutorial.ts:35#34` | `轻点中路灵脉。此后不必分心，后山自会派兵。` | 需接线·数据/读数 | 说明 | 供稿 rallyTarget |
| `src/data/singularities.ts:6#13` | `洞府相生叠乘并把产量换算成全系攻击与六维；附身入塔落阵柱拉杀线，高阶放大招召半屏剑雨滞敌。` | 需接线·数据/读数 | 技术 | 供稿 effect |
| `src/data/singularities.ts:8#13` | `丹效大幅抬升、双战备丹零消耗常驻，丹毒转毒伤与最高 50% 血量护盾；附身入塔引爆九转丹雷劫。` | 需接线·数据/读数 | 法务 | 供稿 effect |
| `src/data/singularities.ts:27#35` | `不绑死单一流派，所有大道均衡发展，随时按塔层需求切换爬塔附身。` | 需接线·数据/读数 | 说明 | 供稿 doctrineSummary() |
| `src/data/singularities.ts:28#39` | `常规加算属性额外 +45%，副印可用席位 +1（上限 5 席），装满 2 枚极境印起额外 +0.15 副印池点数。` | 需接线·数据/读数 | 技术 | 供稿 doctrineSummary() |
| `src/data/singularities.ts:30#10` | `${target?.systemName ?? '本系'}深养消耗 -20%，本道担任爬塔主印时乘区再 ×1.15，提前越境挑战门槛更低。` | 需接线·数据/读数 | 技术 | 供稿 doctrineSummary() |
| `src/data/starCores.ts:18#50` | `结算时按神识上限加速灵田生长。` | 需接线·数据/读数 | 财务 | 供稿 description |
| `src/data/starDao/drama.ts:38#12` | `阿生伸手替你按住纸角。四个小字，恰在笔尖底下。` | 需接线·数据/读数 | 说明 | 供稿 line() |
| `src/data/starGuardians.ts:177#46` | `开气墙时强制拉住全屏精英和冲锋怪仇恨，保护主角安稳输出。` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:184#50` | `主角站在龙公身后近距离输出时，同步享受 40% 减伤与免控。` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:215#46` | `《命运歌》期间全队暴击率 +25%，敌人攻击有 25% 概率直接打偏！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:225#49` | `《命运歌》持续时间延长 50%，几乎全程覆盖高难 Boss 战。` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/starGuardians.ts:250#46` | `溢出的治疗量 70% 自动转化为护体护盾，永不浪费。` | 需接线·数据/读数 | 财务 | 供稿 summary |
| `src/data/starGuardians.ts:338#49` | `冰冻与减速持续时间延长 50%，强控压制拉满。` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/starGuardians.ts:357#17` | `锁定最强敌人识破弱点，使其承受伤害大幅提升并缩减全队技能冷却。` | 需接线·数据/读数 | 技术 | 供稿 skill2Desc |
| `src/data/starGuardians.ts:364#46` | `全队所有小技能冷却直接缩短 18%。` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:365#46` | `每当妖王刚亮起危险预警红圈，紫山直接瞬发智道禁锢将其强行打断（冷却 14 秒）！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:371#50` | `全队击杀带破绽的精英或破妖王定力时，立即返还全员 20% 怒气。` | 需接线·数据/读数 | 财务 | 供稿 summary |
| `src/data/starGuardians.ts:403#46` | `龙卷每卷死 5 只小怪返还 15% 怒气，群怪层无限开大！` | 需接线·数据/读数 | 财务 | 供稿 summary |
| `src/data/starGuardians.ts:413#49` | `龙卷风持续时间延长 40%，控场清屏拉满。` | 需接线·数据/读数 | 说明 | 供稿 summary |
| `src/data/starGuardians.ts:523#50` | `主角吃到星念光球后，6 秒内闪避几乎无冷却且暴击 +25%！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:624#19` | `在场时放大星道加成，且自动计入人数最多的阵营帮全队凑满阵营光环。` | 需接线·数据/读数 | 财务 | 供稿 passive3Desc |
| `src/data/starGuardians.ts:630#46` | `场上每多 1 个不同阵营护道人，全队白嫖 1 项强力法则（回能/吸血/破甲/霸体）！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:636#50` | `主角释放「斗转星移」或老祖神通时，星宿仙尊免费同步再放一次满威力星尘棋局！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:657#19` | `撕开光阴长河，把敌方弹幕与怪物减速至 15%，并召出过去虚影同步齐放强力剑气！` | 需接线·数据/读数 | 技术 | 供稿 ultimateDesc |
| `src/data/starGuardians.ts:661#19` | `大幅加快主角闪避冷却，且自动补齐队伍阵营光环。` | 需接线·数据/读数 | 技术 | 供稿 passive3Desc |
| `src/data/starGuardians.ts:666#46` | `每次放大招额外召出一具主角 5 秒前的残影同步放技能！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:673#50` | `主角每次极限擦弹闪避成功，红莲直接为全队削减 2 秒技能冷却！` | 需接线·数据/读数 | 技术 | 供稿 summary |
| `src/data/starGuardians.ts:835#7` | `洞府五行阵法倍率同步放大连线伤害` | 需接线·数据/读数 | 技术/说明 | 供稿 effects |
| `src/data/starGuardians.ts:885#7` | `主角暴击时触发场上输出型护道人同步补射一道穿刺星剑` | 需接线·数据/读数 | 技术 | 供稿 effects |
| `src/data/starGuardians.ts:915#21` | `终局·星宿问棋` | 需接线·数据/读数 | 技术 | 供稿 name |
| `src/data/swordDao.ts:14#39` | `手动打空妖王定力时立刻回 8% 气血，兼顾输出与续航。` | 需接线·数据/读数 | 技术 | 供稿 description |
| `src/data/swordDeck/keywords.ts:30#7` | `切换到备选兵器并使出它的招式，每回合限一次。` | 需接线·数据/读数 | 说明 | 供稿 易兵 |
| `src/data/swordDeck/relics.ts:35#42` | `切换兵器时额外抽1张牌。` | 需接线·数据/读数 | 说明 | 供稿 relic() |
| `src/data/swordDeck/tutorial.ts:22#42` | `用过的牌进弃牌，牌库抽空就洗回来，实战中点开便能看。` | 需接线·数据/读数 | 说明 | 供稿 hint |
| `src/data/talents.ts:75#32` | `暴击有 22% 概率红暴，削去 30% 塔域防护。` | 需接线·数据/读数 | 技术 | 供稿 branch() |
| `src/data/talents.ts:77#35` | `暴击引雷叠剑意，满 8 层释放剑雨并反哺灵气与神识。飞剑暴击有 30% 概率双剑齐鸣。` | 需接线·数据/读数 | 技术 | 供稿 branch() |
| `src/data/talents.ts:80#33` | `成丹时双丹概率 +30 个百分点。` | 需接线·数据/读数 | 技术 | 供稿 branch() |
| `src/data/talents.ts:87#35` | `仙坊刷新费用 ×0.70。` | 需接线·数据/读数 | 财务 | 供稿 branch() |
| `src/data/talents.ts:96#36` | `给弟子灌顶时，只需支付原来 60% 的灵气。` | 需接线·数据/读数 | 财务 | 供稿 branch() |
| `src/data/talents.ts:113#32` | `暴击时概率落天雷。` | 需接线·数据/读数 | 技术 | 供稿 branch() |
| `src/data/talents.ts:136#35` | `气运按比例加暴击并提高寻宝出高品概率。` | 需接线·数据/读数 | 技术 | 供稿 FORKS |
| `src/data/talents.ts:144#30` | `生命上限降到原来的 70%，换来吸血和额外 1.35 的暴击倍率。` | 需接线·数据/读数 | 技术/说明 | 供稿 FORKS |
| `src/data/towerBoons.ts:6#92` | `暴击率 +12%，暴击倍率 +0.5。` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/towerBoons.ts:29#96` | `雷伤 ×1.55，暴击倍率 +0.45。` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/towerBoons.ts:37#93` | `掉落倍率 ×1.45，剑伤 ×1.12。` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/towerBoons.ts:40#93` | `剑伤 ×1.32，大招 ×1.32，暴击倍率 +0.45。` | 需接线·数据/读数 | 技术/说明 | 供稿 description |
| `src/data/towerBoons.ts:46#118` | `雷云持续时间翻倍，雷伤 +45%。` | 需接线·数据/读数 | 说明 | 供稿 description |
| `src/data/towerBoons.ts:52#114` | `剑意满层齐射持续时间翻倍。` | 需接线·数据/读数 | 说明 | 供稿 description |
| `src/data/trials.ts:24#35` | `永久五行大周天倍率 +0.4` | 需接线·数据/读数 | 技术/说明 | 供稿 rewardText |
| `src/data/v11StoryCopy.ts:59#16` | `自动卡在你前面用气墙硬吃弹幕，站他身后安心输出，绝不暴毙。` | 演播/非默认链 | 技术 | 供稿 pitchLine |
| `src/engine/attentionEngine.ts:92#50` | `试炼目标已达成，等待道果结算。` | 需接线·数据/读数 | 财务 | 供稿 cultivationGoal() |
| `src/engine/attributeEngine.ts:513#16` | `灵田变异率 +${percent(luck.weight * .08)}，基础掉落倍率 +${percent(luck.weight * .20)}` | 需接线·数据/读数 | 技术/说明 | 供稿 summary |
| `src/engine/bottleneckDiagnosis.ts:147#36` | `可先淬锋一级，再攒${shortfall}灵石到${target}级，主兵倍率提升${gain}%。` | 需接线·数据/读数 | 技术/说明 | 供稿 causeAction |
| `src/engine/bottleneckDiagnosis.ts:148#15` | `至多花${cost}灵石，主兵倍率提升${gain}%。` | 需接线·数据/读数 | 技术/说明 | 供稿 causeAction |
| `src/engine/bottleneckDiagnosis.ts:165#38` | `飞剑输出` | 需接线·数据/读数 | 技术 | 供稿 benefit |
| `src/engine/caveDao/archive.ts:21#15` | `存档已变化，请回洞府重新开始。` | 需接线·数据/读数 | 技术 | 供稿 stale |
| `src/engine/caveDao/archive.ts:22#17` | `旧阵谱损坏，已停止写入。` | 需接线·数据/读数 | 技术 | 供稿 stained |
| `src/engine/caveDao/campaignBook.ts:45#15` | `存档已变化，请回洞府重新开始。` | 需接线·数据/读数 | 技术 | 供稿 stale |
| `src/engine/caveDao/campaignBook.ts:46#21` | `保存失败，请回洞府检查存档。` | 需接线·数据/读数 | 技术 | 供稿 unavailable |
| `src/engine/caveDao/campaignBook.ts:47#17` | `阵谱损坏，已停止写入。` | 需接线·数据/读数 | 技术 | 供稿 stained |
| `src/engine/caveDao/sweep.ts:111#9` | `灵珠、阵眼、余时或演出预算失常` | 非主链/待证 | 财务 | 供稿 requireTruth() |
| `src/engine/caveDao/sweep.ts:123#57` | `未得终局` | 非主链/待证 | 技术 | 供稿 requireTruth() |
| `src/engine/chainedOnboarding.ts:91#85` | `灵石，继续推关提高产速` | 需接线·数据/读数 | 财务 | 供稿 step() |
| `src/engine/chronicle/tiandaoSchema.ts:229#34` | `试剑须有后幕，且仅限新卷` | 需接线·数据/读数 | 法务 | 供稿 check() |
| `src/engine/chronicle/tiandaoSchema.ts:240#33` | `不准写入此类后果` | 需接线·数据/读数 | 技术 | 供稿 check() |
| `src/engine/chronicle/tiandaoSchema.ts:331#7` | `至少留一条不另设门槛、也无需赴约的答语` | 需接线·数据/读数 | 说明 | 供稿 check() |
| `src/engine/daoLadderEngine.ts:207#33` | `亲手承雷成铭或取得限定考场凭证` | 需接线·数据/读数 | 法务 | 供稿 proof() |
| `src/engine/daoLadderEngine.ts:330#6` | `觉醒阵道主印：洞府相生叠乘并反哺全系伤害；附身入塔落阵柱拉五行杀线，护山星数直接放大附身威能。` | 需接线·数据/读数 | 技术 | 供稿 4 |
| `src/engine/daoLadderEngine.ts:333#6` | `阵道尊者权柄：掌中天降威能拉满，护山大阵满专精放大塔内阵道附身，可作大乘单道尊印凭据。` | 需接线·数据/读数 | 法务 | 供稿 7 |
| `src/engine/daoLadderEngine.ts:340#6` | `商道尊者权柄：开局自带半满聚财层数，牌局印章与特试满额放大塔内金雨，可作大乘单道尊印凭据。` | 需接线·数据/读数 | 法务 | 供稿 7 |
| `src/engine/daoLadderEngine.ts:352#6` | `解锁 2 卷「剑意残卷」直接乘算剑伤，5 重主修功法的分支终招生效。` | 需接线·数据/读数 | 技术 | 供稿 5 |
| `src/engine/futureHorizonEngine.ts:28#26` | `按每日讨伐破 3 管估算，还需约` | 需接线·数据/读数 | 技术 | 供稿 hoardTip |
| `src/engine/ghostMarketEngine.ts:214#59` | `旧簿残破，暂不交易。` | 需接线·数据/读数 | 财务 | 供稿 dialogue |
| `src/engine/glossaryEngine.ts:92#14` | `仅在塔内累积` | 需接线·数据/读数 | 法务 | 供稿 readGlossaryBadge() |
| `src/engine/marketDao/pokerAudit.ts:49#82` | `货底或眼力溢出` | 非主链/待证 | 财务 | 供稿 check() |
| `src/engine/marketDao/pokerAudit.ts:52#76` | `定点结算不符` | 非主链/待证 | 财务 | 供稿 check() |
| `src/engine/marketDao/pokerAudit.ts:71#45` | `复刻对照缺席` | 非主链/待证 | 技术 | 供稿 check() |
| `src/engine/marketDao/pokerAudit.ts:165#77` | `牌库与手牌不同步` | 非主链/待证 | 技术 | 供稿 check() |
| `src/engine/marketDao/pokerAudit.ts:198#39` | `留色对照` | 非主链/待证 | 技术 | 供稿 plans.map() |
| `src/engine/marketDao/pokerAudit.ts:236#29` | `留色对照` | 非主链/待证 | 技术 | 供稿 verify() |
| `src/engine/marketDao/pokerAudit.ts:245#65` | `留色对照` | 非主链/待证 | 技术 | 供稿 rows.filter() |
| `src/engine/marketDao/pokerAudit.ts:251#60` | `留色对照` | 非主链/待证 | 技术 | 供稿 rows.reduce() |
| `src/engine/marketDao/pokerAudit.ts:255#62` | `构筑与对照局数不符` | 非主链/待证 | 技术 | 供稿 check() |
| `src/engine/marketDao/pokerScore.ts:213#24` | `超过10两，倍率减半` | 需接线·数据/读数 | 技术/说明 | 供稿 record() |
| `src/engine/marketDao/pokerSweep.ts:12#36` | `留色对照` | 非主链/待证 | 技术 | 供稿 |
| `src/engine/marketDao/pokerSweep.ts:13#49` | `留色对照` | 非主链/待证 | 技术 | 供稿 plans |
| `src/engine/marketDao/pokerSweep.ts:310#33` | `留色对照` | 非主链/待证 | 技术 | 供稿 nextAction() |
| `src/engine/marketDao/pokerSweep.ts:310#66` | `留色对照` | 非主链/待证 | 技术 | 供稿 blind() |
| `src/engine/marketDao/pokerSweep.ts:324#70` | `留色对照` | 非主链/待证 | 技术 | 供稿 newSession() |
| `src/engine/marketDao/pokerV3Session.ts:72#56` | `· 利息` | 需接线·数据/读数 | 财务 | 供稿 settle() |
| `src/engine/marketDao/worldPort.ts:13#15` | `存档已更新，请重新进入。` | 需接线·数据/读数 | 技术 | 供稿 stale |
| `src/engine/marketDao/worldPort.ts:115#62` | `商册校验失败，暂时只能演练。` | 需接线·数据/读数 | 技术 | 供稿 describeBook() |
| `src/engine/marketDao/worldPort.ts:154#21` | `商册已保存，主存档同步失败。下次结算会补发。` | 需接线·数据/读数 | 财务/技术 | 供稿 fail() |
| `src/engine/meridianDao/sweep.ts:84#57` | `未能穷尽全部合法输入` | 非主链/待证 | 技术 | 供稿 check() |
| `src/engine/meridianDao/trial.ts:161#28` | `识海暗了。先给眉心留足两股，伤枝要绕开再封。` | 需接线·数据/读数 | 财务 | 供稿 lost() |
| `src/engine/offlineEngine.ts:339#48` | `已收火，再用会动到留草` | 需接线·数据/读数 | 财务 | 供稿 stopped |
| `src/engine/powerDeltaPreview.ts:83#12` | `灵草生长倍率` | 需接线·数据/读数 | 技术/说明 | 供稿 change() |
| `src/engine/powerDeltaPreview.ts:83#59` | `温养倍率` | 需接线·数据/读数 | 技术/说明 | 供稿 change() |
| `src/engine/practice.ts:35#137` | `分身按派遣岗位后台打工，游历信随时可领` | 需接线·数据/读数 | 技术 | 供稿 practiceStatus() |
| `src/engine/practice.ts:41#9` | `后台聚气并自动帮你冲开基础穴位` | 需接线·数据/读数 | 技术 | 供稿 practiceStatus() |
| `src/engine/practice.ts:41#29` | `后台持续聚气 · 穴位由你手动挑选冲开` | 需接线·数据/读数 | 技术 | 供稿 practiceStatus() |
| `src/engine/questEngine.ts:60#23` | `点击入塔试剑` | 需接线·数据/读数 | 说明 | 供稿 tower |
| `src/engine/questEngine.ts:400#86` | `切换武火，再开炉压成上品丹` | 需接线·数据/读数 | 说明 | 供稿 route() |
| `src/engine/questEngine.ts:681#64` | `回坊半价购入蒙尘奇匣` | 需接线·数据/读数 | 财务 | 供稿 route() |
| `src/engine/questEngine.ts:741#44` | `锁定并购入黑市奇货` | 需接线·数据/读数 | 财务 | 供稿 route() |
| `src/engine/questEngine.ts:742#44` | `锁定并购入仙坊货品` | 需接线·数据/读数 | 财务 | 供稿 route() |
| `src/engine/questEngine.ts:747#66` | `核对剑道修习与双路实证` | 需接线·数据/读数 | 法务 | 供稿 route() |
| `src/engine/questEngine.ts:772#41` | `点击建筑一键升阶` | 需接线·数据/读数 | 说明 | 供稿 route() |
| `src/engine/questEngine.ts:777#76` | `切换大周天行气路线` | 需接线·数据/读数 | 说明 | 供稿 route() |
| `src/engine/questProgressFacts.ts:79#9` | `取一张熟方留名，亲炼成丹可添一得。` | 需接线·数据/读数 | 说明 | 供稿 next |
| `src/engine/realmSuppression.ts:41#69` | `· 输出` | 需接线·数据/读数 | 技术 | 供稿 badgeText |
| `src/engine/realmSuppression.ts:43#50` | `，输出` | 需接线·数据/读数 | 技术 | 供稿 detailText |
| `src/engine/resourceDisclosure.ts:261#38` | `分身并行` | 需接线·数据/读数 | 技术 | 供稿 add() |
| `src/engine/smartNextAction.ts:83#43` | `吐纳加算 +45%` | 需接线·数据/读数 | 技术 | 供稿 benefits |
| `src/engine/smartNextAction.ts:83#69` | `攻速加算 +30%` | 需接线·数据/读数 | 技术 | 供稿 benefits |
| `src/engine/smartNextAction.ts:126#53` | `主兵倍率` | 需接线·数据/读数 | 技术/说明 | 供稿 badge |
| `src/engine/specialtyInventory.ts:38#68` | `兴建洞府或购入仙坊奇货` | 需接线·数据/读数 | 财务 | 供稿 card() |
| `src/engine/specialtyInventory.ts:42#45` | `不自动续炉` | 需接线·数据/读数 | 法务 | 供稿 [brewing, autoBrew ? ↵       stock.bat |
| `src/engine/swordDeck/auditReport.ts:37#5` | `\| 对照 \| 胜局/总局 \| 胜率 \| 游龙 \| 斩岳 \| 引雷 \| 千蛊 \| 周天 \|` | 非主链/待证 | 技术 | 供稿 out |
| `src/engine/swordDeck/auditReport.ts:53#53` | `场（含中途落败；逐步核对行路不重复计场）。` | 非主链/待证 | 法务 | 供稿 out.push() |
| `src/engine/towerClues.ts:48#29` | `枝头轻点，潭水分向两岸。刻碑人曾在此收剑，留了一线生路给花。` | 需接线·数据/读数 | 说明 | 供稿 result |
| `src/engine/towerInk/diagnoseCombatDefeat.ts:95#49` | `重看同一局的预告与结算，不改配装。` | 需接线·数据/读数 | 财务 | 供稿 text |
| `src/engine/towerInk/ecology.ts:206#40` | `重甲定力盾 · 破定后全力输出` | 需接线·数据/读数 | 技术 | 供稿 themeSubtitle |
| `src/engine/towerInk/mortalBarrier.ts:22#48` | `返场妖王受专属威压，输出加成不叠加。` | 需接线·数据/读数 | 技术 | 供稿 mortalBarrier() |
| `src/engine/uxSignals.ts:254#67` | `可用溢出灵气淬体` | 需接线·数据/读数 | 财务 | 供稿 add() |
| `src/engine/uxSignals.ts:342#91` | `选中丹方可开炉` | 需接线·数据/读数 | 说明 | 供稿 add() |
| `src/main.tsx:39#48` | `读取最新存档` | 非主链/待证 | 技术 | 文字/分支 |
| `src/pwa/index.ts:24#31` | `在浏览器轻点「分享」，再选「添加到主屏幕」。` | 需接线·数据/读数 | 说明 | 文字/分支 |
| `src/pwa/index.ts:142#24` | `仙山已换新卷 · 轻点更新` | 需接线·数据/读数 | 说明 | 文字/分支 |
| `src/store/worldStore.ts:1086#88` | `亲承九雷，获得剑道承雷凭证。` | 需接线·数据/读数 | 法务 | 供稿 worldLog() |

## 四、作为对照片段的18条现有修仙语料

选择可定位的物象、动作、对话或境诗，仅给原句及它所属的位置和触发层；没有重写稿。

| 原文 | 出处 | 载体 |
| --- | --- | --- |
| `雪夜，山门砰地一震。门缝里挤进半截刀尖。` | `src/data/tiandaoArcs/opening-prologue.ts:6` | 序幕/回看 |
| `篷里十个空座。每个座上，都端端正正压着一张船票。` | `src/data/tiandaoArcs/night-ferry.json:27` | 取卷/旁白 |
| `那儿漏雨。` | `src/data/tiandaoArcs/night-ferry.json:41` | 取卷/斗笠客 |
| `昨儿有跑夜船的，拿着这方子来敲贫道的观门。` | `src/data/tiandaoArcs/pine-furnace.json:105` | 松炉假方/云岫 |
| `蛇眠百载，醒吞一灯。` | `src/data/tiandaoArcs/second-lamp.json:12` | 隔世一灯/小满 |
| `图个清静。等你冲开穴位、进锁妖塔活过两层，再跟我谈条件。现在你连门外的冷风都扛不住。` | `src/data/storyScript.ts:150` | 主线/老陈 |
| `凿一泓山水，来日可藏天地。` | `src/data/lore.ts:50` | 场景题诗/firstVisit 门 |
| `丹有九品，炉火一心。` | `src/data/lore.ts:282` | 境诗/仅证库存 |
| `把山河装进口袋的人，自己两只脚还踩在山河里。` | `src/data/mainQuest.ts:140` | 掌中旧界/卷题 |
| `松针落在剑背` | `src/data/swordDeck/stories.ts:182` | 剑牌/营地标题 |
| `明日仍练这一式。` | `src/data/swordDeck/stories.ts:161` | 剑牌/考段 |
| `那……您倒松一松手。` | `src/data/prestige/farewell.ts:43` | 送别/徒弟分支 |
| `留一半，添山上的泉。` | `src/data/prestige/farewell.ts:58` | 送别/有宗无徒分支 |
| `风还没来，梅影动了。` | `src/data/exploration/scrolls.ts:46` | 返照潭/地点 |
| `雨停了。他把伞靠在门外，伞下护着一包药。剑倒是淋湿了。` | `src/engine/chronicle/livesScenes.ts:12` | 清玄开场 |
| `纸背画了条河。两岸各放着一双小鞋。` | `src/engine/chronicle/livesScenes.ts:118` | 阿生的回书条件分支 |
| `镜中是你迟了一息才斩出的那一剑。` | `src/data/towerEvents.ts:55` | 旧战斗事件表 |
| `剑骨穴一声轻响，脊背寒气凝成剑影——第二柄飞剑凭空悬在肩侧，与主兵一左一右交错轻鸣。` | `src/data/milestoneScripts.ts:136` | 旧里程碑/非当前默认自动播 |

## 五、复核

在固定 Git 提交根目录，用 lockfile 中的 TypeScript 5.9.3 和 Python 标准库执行。首先复查三册原件与关键反例，再复算两张词位账。
```bash
git rev-parse HEAD
node -e "const f=require('node:fs'); for(const n of ['night-ferry','pine-furnace','second-lamp']) {const a=JSON.parse(f.readFileSync('src/data/tiandaoArcs/'+n+'.json')).scenes; console.log(n,a.length,a.reduce((v,s)=>v+s.beats.length,0),a.reduce((v,s)=>v+s.choices.length,0))}"
git grep -n -e 'onTutorialReport ? null' -e 'onTutorialReport={setReport}' -e 'REALM_VERSES' -- src
git grep -n -e '未获准前不会投料' -e '当前快照无法复核' -e '按原名查灵资' -- src
```
```bash
export S3_TMP="$(mktemp -d)"
node <<'JS'
const fs=require('fs'),path=require('path'),cp=require('child_process'),ts=require(process.env.S3_TS||'typescript');
const dir=process.env.S3_TMP;
const files=cp.execFileSync('git',['ls-files','src']).toString().trim().split('\n').filter(f=>/\.tsx?$/.test(f)&&!/(?:\.test\.|\.spec\.|\/__tests__\/|\.d\.ts$)/.test(f));
const fset=new Set(files),graph=new Map(),rows=[],han=/[\u3400-\u9fff]/, norm=s=>s.trim().replace(/\s+/g,' ');
for(const file of files){const txt=fs.readFileSync(file,'utf8'), sf=ts.createSourceFile(file,txt,ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);const deps=new Set();graph.set(file,deps);
function dep(s){if(!s.startsWith('.'))return;let p=path.normalize(path.join(path.dirname(file),s.split('?')[0]));const x=[p,p+'.ts',p+'.tsx',p+'/index.ts',p+'/index.tsx'].find(t=>fset.has(t));if(x)deps.add(x)}
function walk(n){
 if(ts.isImportDeclaration(n)&&!n.importClause?.isTypeOnly)dep(n.moduleSpecifier.text);
 if(ts.isExportDeclaration(n)&&n.moduleSpecifier&&!n.isTypeOnly)dep(n.moduleSpecifier.text);
 if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword&&ts.isStringLiteral(n.arguments[0]))dep(n.arguments[0].text);
 let s='',raw='',kind='',p=n.parent;
 if(ts.isJsxText(n)){s=raw=norm(n.getFullText(sf));kind='jsx'}
 else if(ts.isTemplateExpression(n)){s=[n.head.text,...n.templateSpans.map(x=>x.literal.text)].join('∎');raw=n.getText(sf).slice(1,-1);kind='template'}
 else if(ts.isStringLiteralLike(n)||ts.isNoSubstitutionTemplateLiteral(n)){s=n.text;raw=n.getText(sf).slice(1,-1);kind=ts.isJsxAttribute(p)?'attr':'literal'}
 if(s&&(han.test(s)||((kind==='jsx'||(kind==='attr'&&/^(title|placeholder|aria-label|label|description|alt)$/.test(p.name?.getText(sf)||'')))&&/\b(?:DPS|EHP|FPS|RTS|schema|legacy|tick|JSON|API|ID|UI|CD)\b/i.test(s)))){
 let st=n.getStart(sf);if(kind==='jsx'){st=n.pos+(n.getFullText(sf).search(/\S/)||0)}
 const l=sf.getLineAndCharacterOfPosition(st);let context=[];for(let a=p;a&&context.length<8;a=a.parent){if(ts.isJsxAttribute(a))context.push('@'+a.name.getText(sf));if(ts.isPropertyAssignment(a))context.push(a.name.getText(sf));if(ts.isCallExpression(a))context.push(a.expression.getText(sf).slice(0,52)+'()');if(ts.isFunctionDeclaration(a)&&a.name)context.push(a.name.text+'()');if(ts.isVariableDeclaration(a))context.push(a.name.getText(sf).slice(0,60));if(ts.isThrowStatement(a))context.push('<throw>');if(ts.isJsxElement(a))context.push('<'+a.openingElement.tagName.getText(sf)+'>');}
 rows.push({file,line:l.line+1,col:l.character+1,kind,s,raw,ctx:context.join('/')})}ts.forEachChild(n,walk)}walk(sf)}
function reachable(roots,skip){let got=new Set;function v(x){if(!x||got.has(x)||skip?.test(x))return;got.add(x);for(let d of graph.get(x)||[])v(d)} roots.forEach(v);return got}
const actual=reachable(['src/mount.tsx','src/App.tsx'],/V11ShowcaseHarness|\/sandbox\//);const all=reachable(['src/mount.tsx','src/App.tsx']);
rows.forEach(x=>{x.reach=actual.has(x.file)?'graph':all.has(x.file)?'showcase':'other'});
fs.writeFileSync(dir+'/strings.json',JSON.stringify(rows));fs.writeFileSync(dir+'/files.json',JSON.stringify(files));console.log({files:files.length,rows:rows.length,reachable:actual.size});
JS
python3 - <<'PY'
import os,re,json,pathlib,collections
p=os.environ['S3_TMP']+'/';rows=json.load(open(p+'strings.json'))
lex={
'财务':r'入账|到账|进账|留款|留足后余|结算|估价|报价|账本|账簿|账单|账面|账册|对账|台账|余款|余额|收支|流水|明细|已付|预付|扣款|扣费|费用|预扣|代扣|补扣|扣除|扣取|消费|支出|预算|交易|库存|回款|溢出|净收益|收益率|净变|预计收益|投入产出|折算|折合|约合|差额|返还|退款|预留|利息|成本|手续费|收据|收支|回单|账务|核价|成交价|原价|已购|剩余限购|单价|限购|购入|购买力|支付|开销|底薪|每分钟收入|产速|产率|每分.*(?:收入|产出)|试算|升值|计入|进出账|[一二两三四五六七八九十0-9]+成(?:收益|折价|给付)|实际产出|每小时产量|挂机收入|实付|付费|日结|学额|留草|需款|实得|实耗|留足|存量|入炉消耗|划算|花费|折价|给付|实领|未扣|原扣|已投不退|已投的药不退|折抵',
'法务':r'获准|授权|撤销|撤回|已批准|未许可|未确认|确认(?:后|前|才|后再|此|消耗|扣除|消耗|花费|托付|本次)|请(?:先|重新)?确认|二次确认|[无不]需确认|不可(?:撤回|撤销|逆|更改|找回|复原)|收回委托|取消(?:不|后)|复核|核对|回执|凭证|凭据|明确同意|已签|签署|仅(?:当|限|对|按|在|作|供)(?![天地])|不代(?:做|办|扣|领|开)|不自动|不会(?:自动|扣|改变|消耗|生成|保存|写|计入|额外|再|强制|重领)|未.*不会|不(?:耗药|扣药|扣令|扣费|扣灵石|产出|结算|掉落|发奖|扣除|写档)|不重复(?:领|给|算|结算)|[零无]消耗|[零无]收益|不可用于|[不无]发放|资格|条件已变|重报|不可逆转|不再提醒|无奖励|无奖|不返还|保留原|落账|不落档|不得战利|零首通|单独同意|同意使用|亲自决定|亲自确认|仅能估算|仅在线|未保存|不重领|无效期|条件有变|每炉重查|尚未领取|最高纪录与真杀不变|只扫这位旧敌|轮收另选|本次未|免(?:费)?试演',
'技术':r'快照|复算|回放|读档|存档|写档|存盘|写入|版本|格式|编码|校验|验证|(?:资料|数据|记录)(?:失效|格式|不足|异常|损坏|读取)|源数据|参数|采样|输入|输出|阈值|权重|倍率|系数|乘区|加算|归一化|触发率|概率|百分比|显示精度|精确到|叠乘|硬锁|冷却|同一来源|帧率|帧数|离线结算|逻辑刻|战斗刻|目标等级|接口|缓存|刷新页面|加载失败|后台|同步|服务器|链接失效|失败原因|不支持|缺少同阵对照|当前状态|仍在读取|无法(?:读取|保存|估算|复核|确认|对照)|按原名|每秒伤害|资料不全|证据不足|等效|控件|像素|点击区域|性能|调试|脚本|模拟器|反事实|有效上限|[Dd][Pp][Ss]|[Ee][Hh][Pp]|\b(?:schema|legacy|spread|tick|CD|FPS|UI|API|JSON|RTS|ID)\b|重新加载|账号|运行|对照|保存选择|当前会话|估算|估计|试升|败局种子|同阵|主动计时|战力变化|原局|终局|刻 · 敌余气血|原值|套用|并行|有效阶|乘算|限幅|[0-9]+Hz|\b(?:EHP|DPS|tick|CD|FPS|RTS|schema|legacy)\b',
'说明':r'(?:点击|点开|轻点|滑动|长按|双击|拖动|左右滑|按住|滑至|勾选|切换|选中|前往.{0,12}查看|进入.{0,8}页|下拉|确认键|收起明细|展开明细|快捷键|按 Esc|键盘|选择器|聚焦|按钮|进度条|领取后|刷新后|显示在|按原名|转至.{0,10}窗口|当且仅当|每场最多|每天上限|每局上限|次数上限|不足时|实际以|以实际|详见|计算方式|手动确认|无需退场|初始值|每秒产出|每分钟产出|已达上限|直接购买|每次操作|单位时间|说明书|持续时间|每次仅|不能超过|上限为|下限为|推荐配置|覆盖目标|优先级|试演已结束|可用次数|免费同敌试演|推荐人群|同规格|关口规则|开启条件)|查灵资|折叠|仅可|规约|托管登塔|每(?:炉|局|场).*最多|同一(?:个|件)|最多续|至少留|试演静音|查看配装变化|备战后|请检查|回看归山记录|下一步决策|确认扫荡|确认补建|未能保存|先查看|亲炼|灵气涨幅|最多几炉|当前整备|倍率|到账'
}
patt={k:re.compile(v,re.I)for k,v in lex.items()}
story_files=re.compile(r'(?:/storyScript\.ts|/sageEchoes\.ts|/tiandaoArcs/|/livesScenes\.ts|/marketDao/story\.ts|/caveDao/story\.ts|/meridianDao/story\.ts|/exploration/(?:ferry|tomb|kiln|star|pool|inscriptions)\.ts|/chronicle/(?:livesCarry|biography|livesPrologue)\.ts)')
prescribed=re.compile(r'(?:components/shell/|modals/OfflineBriefingModal\.tsx|onboarding/ActiveInvitation\.tsx|panels/tower/Practice\w*\.tsx|relic/InvestmentReading\.tsx|data/(?:mainQuest|lore|milestoneScripts|strongTutorials|v11StoryCopy)\.ts|data/tiandaoArcs/)')
indirect=re.compile(r'(?:engine/(?:progressionEconomy/|v15Combat/|towerInk/diagn|combatBudget/|deepCopyCatalog|tutorialDirector|diagnoseCombatDefeat|starGuardians/|itemAvailability|nextAction)|data/v15Combat/|data/fiveDomainsContract|store/worldStore|data/playerLoopContract)')
def flags(x):
 s=x['s'];f=x['file'];ctx=x['ctx']
 if re.search(r'(<throw>|(?:^|/)console\.|document.querySelector|(?:^|/)invariant\(\)|(?:^|/)assert\(\)|(?:^|/)expect\(\))',ctx):return []
 if s.startswith(('.','[data-','[aria-','input[','data:')) or 'hsl(' in s or len(s)>1000 or re.search(r'@(?:data-|className|id|style|key|href|to)(?:[^/]*)/',ctx):return []
 if x['kind']=='attr' and re.match(r'@(?!title(?:/|$)|aria-(?:label|description|descriptiontext)|placeholder|label|name|description|message|text|tip|title|eyebrow|hint|summary|detail|subtitle|alt|confirm|caption|badge)',ctx):return []
 if re.search(r'(?:^|/)(?:selector|className|data-testid|testid|reqKey)(?:/|$)',ctx):return []
 if story_files.search(f) or ('milestoneScripts.ts' in f and ctx.startswith('text/')) or (f.endswith('/v11StoryCopy.ts') and re.search(r'^(?:loreHook|joinQuote|teaser|introLines|entranceBanner)/',ctx)):return []
 if f.endswith('v15-live.raw.ts'):return []
 if f.endswith('diagnosis.raw.ts') and not re.search('^(?:"template"|"practiceText")/',ctx):return []
 if f.endswith('/strongTutorials.ts') and ('step()' in ctx or 'landmark()' in ctx):return ['说明']
 cf=[k for k,q in patt.items() if q.search(s)]
 if len(re.findall(r'[\u3400-\u9fff]',s))>=50 and (cf or 'components/' in f or prescribed.search(f) or indirect.search(f)) and not re.search(r'/chronicle/|/storyScript\.ts|/sageEchoes\.ts',f):cf.append('长句')
 if not cf or re.fullmatch(r'(?:格式|数据|等级|输出|均衡|价格|说明|选中|输入|交易|操作|复核|约合|当|版本|后台|点击|支出|同步|ID|set)',s.strip()):return []
 return cf
def band(x):
 f=x['file'];l=x['line']
 if x['reach']!='graph' or 'V11ShowcaseHarness' in f:return '非主链/待证'
 if f.endswith('/DomainTopHud.tsx'):return '高·顶栏' if 54<=l<=104 else '中·顶栏展开/说明'
 if f.endswith('/OfflineBriefingModal.tsx'):return '中·闭关归来'
 if f.endswith('/ActiveInvitation.tsx'):return '低·限次邀约'
 if f.endswith('/PracticeEntry.tsx'):return '高·塔前/败后'
 if f.endswith('/PracticeRoom.tsx'):return '中·主动试演'
 if f.endswith('/InvestmentReading.tsx'):return '中·选中淬锋'
 if '/shell/Delegation' in f:return '中·主动托付'
 if '/shell/ResourceBook' in f or '/shell/StudyLedger' in f:return '中·账页展开'
 if f.endswith('/TowerThreshold.tsx') or f.endswith('/CultivationHub.tsx') or f.endswith('/WorldDomainHub.tsx'):return '高·域内/状态分支'
 if 'GrandMilestoneBanner' in f or f.endswith('/milestoneScripts.ts'):return '条件/非默认链'
 if f.endswith('/strongTutorials.ts'):return '低·接受引导'
 if f.endswith('/v11StoryCopy.ts') and (l in range(39,80) or l in range(368,382)):return '演播/非默认链'
 if f.endswith('/lore.ts') or f.endswith('/mainQuest.ts'):return '低·手动卷/帮助'
 if 'components/' in f:return '中/低·场景条件'
 if f.endswith('/App.tsx'):return '条件·壳/通知'
 return '需接线·数据/读数'
sel=[]
for x in rows:
 marks=flags(x);f=x['file']
 if not marks:continue
 core=('components/' in f or f=='src/App.tsx' or f.endswith('/diagnosis.raw.ts') or re.search(r'/(?:progressionEconomy/homecoming|deepCopyCatalog)\.ts$',f) or prescribed.search(f))
 if f.endswith('/lore.ts') and any(k in x['ctx']for k in ('steps/','/steps/','tips/','role/','REALM_VERSES')):core=False
 if f.endswith('/milestoneScripts.ts') or 'Showcase' in f:core=False
 x['tags']=marks;x['band']=band(x);x['tier']='主表' if core and x['reach']=='graph' and x['band'] not in ('条件/非默认链','非主链/待证','演播/非默认链') else '旁证';sel.append(x)
json.dump(sel,open(p+'ledger.json','w'),ensure_ascii=False)
for k in ('主表','旁证'):
 t=[x for x in sel if x['tier']==k];print(k, len(t),len({(i['file'],i['line'])for i in t}),len({i['file']for i in t}),len({i['raw'].strip()for i in t}),collections.Counter(c for i in t for c in i['tags']))
PY
```
**证据边界**：965 个位置都可回到源文件并区分同一行的不同文本位；脚本重扫可逐字节核账。字符串扫描不覆盖图中文字、玩家改名/导入剧本、未命中词表的隐喻或跨片才组成的同义词。本文不把 UI 说明是否合宜、付费是否实际发生、或某句是否被真人理解当作已验证事实。
