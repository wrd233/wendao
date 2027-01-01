# S5 · CSS 的装载边、级联与硬编码值

冻结基线：`93710ee938cedc473f05170d2dc3ae14164d4200`。以 Git 跟踪文件为母集，文件/行号从仓库根、从 1 起计。将「源样式存在」「运行时入口可达」「文件被打包/加载」「选择器命中 DOM」拆开；此报告不据此评价画风，也不提出任何改色或改版方案。

## 1. 读数（勿将 121、120、117、67 混称）

|范围|文件|行|源字节|重要声明|
|---|---:|---:|---:|---:|
|src 全部作者 CSS，含未连通文件|120|48,720|1,568,155|448|
|任务点名的 styles ＋ components|117|48,557|1,563,134|448|
|生产模块/路由具有来源路径|117|48,252|1,558,141|448|
|文档 HTML 原型|1|156|10,045|6|
|Git 跟踪的所有 .css|121|48,876|1,578,200|454|

37 份 src/styles + 80 份 src/components + 2 份 src/audio + 1 份 src/pwa。前两目录的 117 与运行时可达的 117 **不是同一集合**。120 份 src 内 12,236 条 PostCSS Rule（含关键帧步，逗号选择器列表不拆分）、41,060 条 Declaration。其中 `!important` 448 条；注释 0 条，Top 3 共 324 条（72.32%）。原型的 HTML 来源见 `docs/specs/current-design/prototype/index.html:6`。

按载入方式互斥：挂载静态 19，普通惰性 73，由路由 link 应用的 CSS URL 19，这些 URL 内部 @import 子表 2，JSX style 内联 4；合计 117。3 份 src 文件没有生产模块入边路径。打包后并非 117 个请求：本轮同 SHA 独立生产构建实见 67 份外置 CSS，见 §2.3。

计数排除 node_modules、第三方生成样式、HTML 内嵌 style（启动页自身有 `index.html:16-44`）、JSX style、SVG 内 fill、构建产物。行数以物理源行为单位；声明数按解析器而非匹配行计。

## 2. 加载链及逐文件硬表

1. `index.html:59` 指向 main；`src/main.tsx:27-42` 在成功进入写锁条件后才动态引入 mount，否则显示占用页。所称“挂载静态”是相对 mount 成功加载，不是相对最初的 HTML。

2. `src/mount.tsx:4-6` 显式依序导入 ink-theme、game-shell、App；`src/styles/ink-theme.css:1-4` 指定 fonts、外部 Tailwind 与 source 范围，`src/styles/game-shell.css:3-13` 明列 11 个本地 @import，`src/App.tsx:1` 首行导入 fiveDomains。S 序 = 模块声明顺序深搜、依赖先于父、首次去重。CSS 的本地 @import 边无环。

3. `vite.config.ts:25-42` 沿打包后静态 chunk 的 children → importedCss；`vite.config.ts:59-65` 仅先发 preload/as=style、modulepreload 与惰性 hints。预取不等于应用。不同路由可能并行预热，不存在一个固定的全游戏加载总序。

4. `src/components/layout/prefetch.ts:9-27` 导入 ?url 是取字符串。`src/components/layout/prefetch.ts:29-65` 按 href 缓存，低优先从 not all 到 all，场景 link 插在 overrides 标记之前、组件表可追加在后，失败则撤链接；`src/components/layout/prefetch.ts:69-99` 对 book 的低优先 CSS 仅 prefetch。`src/components/layout/prefetch.ts:106-126` 在同一 task 按 [sceneStamps, ...styles] 建链接并等待模块；`src/components/layout/prefetch.ts:176-214` 允许依网络/解锁状态预热，不能据此断言玩家已进场。

5. CSS 字符串还可由 JSX 安装 `<style href=… precedence="scene">`：`src/components/shell/DomainTopHud.tsx:5,55`；`src/components/panels/SectPanel.tsx:53,255` 与 `src/components/panels/SectLegacySheet.tsx:9,19`（同名 href）；`src/components/sect/SectMuster.tsx:17,207`；`src/components/world/WorldScroll.tsx:21,205`。旧 HubMountain 对 SoundSeal 的导入 `src/components/hub/HubMountain.tsx:36,477` 不是新首页的挂载证据。

**S 挂载样式源码序**：S01 `src/styles/fonts.css` → S02 `src/styles/ink-theme.css` → S03 `src/styles/frame.css` → S04 `src/styles/wave1-polish.css` → S05 `src/styles/wave2-scenes.css` → S06 `src/styles/wave3-endgame.css` → S07 `src/styles/journey.css` → S08 `src/styles/landscapes.css` → S09 `src/styles/spirit.css` → S10 `src/styles/mobile-craft.css` → S11 `src/styles/afk-storybook.css` → S12 `src/styles/materials.css` → S13 `src/styles/feedback.css` → S14 `src/styles/game-shell.css` → S15 `src/components/shell/fiveDomains.css` → S16 `src/components/gameUi/game-ui.css` → S17 `src/components/mountain/immortalMountain.css` → S18 `src/components/onboarding/strongTutorial.css` → S19 `src/components/layout/sceneTransition.css`。

|场景/条件|在 stamps 后的 URL 次序|触发点|
|---|---|---|
|gear / forge / annals|gear / workshops / workshops|`src/components/layout/prefetch.ts:130-132`|
|combat / cave / world|combat / cave / 无|`src/components/layout/prefetch.ts:133-135`|
|alchemy / meridian / market / laws|各自同名|`src/components/layout/prefetch.ts:136-139`|
|refining|refining → workshops|`src/components/layout/prefetch.ts:140`|
|clones / talents / codex|各自同名|`src/components/layout/prefetch.ts:141-143`|
|sect / arena / school / prestige|duel → 对应场景|`src/components/layout/prefetch.ts:144-147`|
|三种 CultivationDuel|duel|`src/components/layout/prefetch.ts:150-152`|
|SceneIntroSheet / BreakthroughGatesSheet|无|`src/components/layout/prefetch.ts:153-154`|
|道身、道阶、任务、策选、长生匣、归山、词典|ledgers|`src/components/layout/prefetch.ts:155-161`|

### 2.1 全路径表（直接入边及行号）

D 编号映射见 §2.2。若同一表有多个使用者，逐项列出；“未达”指该直接导入者在生产图外，不代表同一 CSS 的其他导入者也不达。

|编号与源文件|装载类型或入口次序|直接引用证据|行|字节|显式色词次数|!important|
|---|---|---|---:|---:|---:|---:|
|C001 `src/audio/SoundMixer.css`|惰性 D19|`src/components/modals/SaveModal.tsx:5`|123|3549|21|0|
|C002 `src/audio/SoundSeal.css`|JSX 内联|`src/components/hub/HubMountain.tsx:36` (?inline)〔未达〕；`src/components/shell/DomainTopHud.tsx:5` (?inline)|19|645|0|0|
|C003 `src/components/artifacts/artifacts.css`|惰性 D01,D34,D53|`src/components/artifacts/ArtifactHallModal.tsx:19`；`src/components/artifacts/RebirthGateCard.tsx:5`|879|17190|180|5|
|C004 `src/components/chronicle/InkAvgTheatre.css`|惰性 D02,D03,D04,D05,D06,D18,D21,D29,D34,D38,D41,D44,D46,D50,D57|`src/components/chronicle/InkAvgTheatre.tsx:15`|395|23284|120|0|
|C005 `src/components/chronicle/OpeningPrologueBook.css`|惰性 D02|`src/components/chronicle/ChronicleBook.tsx:11`|29|860|5|0|
|C006 `src/components/chronicle/StoryLamp.css`|仅未连通导入者|`src/components/hub/HubMountain.tsx:10`〔未达〕|27|895|2|0|
|C007 `src/components/chronicle/StoryStage.css`|惰性 D02,D05,D18,D21,D29,D34,D50|`src/components/chronicle/StoryRite.tsx:3`|240|13652|85|2|
|C008 `src/components/chronicle/TiandaoCabinet.css`|惰性 D02|`src/components/chronicle/TiandaoCabinet.tsx:13`|164|9787|47|0|
|C009 `src/components/chronicle/TiandaoTheatre.css`|惰性 D02,D05,D18,D21,D29,D34|`src/components/chronicle/TiandaoTheatre.tsx:7`；`src/components/modals/StoryTheatreModal.tsx:23`|50|2640|50|0|
|C010 `src/components/chronicle/chronicle.css`|惰性 D02|`src/components/chronicle/ChronicleBook.tsx:9`|184|10730|42|0|
|C011 `src/components/gameUi/game-ui.css`|S16|`src/components/gameUi/index.ts:1`|1499|33910|278|5|
|C012 `src/components/glossary/glossaryPopover.css`|惰性 D07|`src/components/glossary/GlossaryPopover.tsx:10`|123|2919|19|0|
|C013 `src/components/glossary/richRuleText.css`|惰性 D07,D08,D09,D10,D11,D16,D18,D20,D24,D26,D28,D30,D31,D32,D33,D34,D35,D37|`src/components/glossary/RichRuleText.tsx:2`|24|746|2|0|
|C014 `src/components/hub/gatheringCoffer.css`|仅未连通导入者|`src/components/hub/GatheringCoffer.tsx:1`〔未达〕|320|6856|64|0|
|C015 `src/components/layout/dispatch.css`|惰性 D12|`src/components/layout/JadeDispatch.tsx:1`|7|568|6|0|
|C016 `src/components/layout/lesson.css`|惰性 D14|`src/components/layout/SceneLesson.tsx:7`|31|1701|10|1|
|C017 `src/components/layout/retreatCase.css`|惰性 D11,D13,D29,D30,D34,D37,D49|`src/components/layout/RetreatActions.tsx:1`|234|5427|50|0|
|C018 `src/components/layout/sceneTransition.css`|S19|`src/components/layout/prefetch.ts:5`|40|1512|7|0|
|C019 `src/components/modals/SaveModal.css`|惰性 D19|`src/components/modals/SaveModal.tsx:13`|361|12234|65|0|
|C020 `src/components/modals/curated.css`|惰性 D15|`src/components/modals/CuratedPickModal.tsx:24`|489|11319|75|0|
|C021 `src/components/modals/offlineBriefing.css`|惰性 D17|`src/components/modals/OfflineBriefingModal.tsx:15`|70|2998|15|0|
|C022 `src/components/modals/questLeaf.css`|惰性 D18|`src/components/modals/QuestScrollSheet.tsx:22`|665|14134|82|0|
|C023 `src/components/mountain/immortalMountain.css`|S17|`src/components/mountain/ImmortalMountainMap.tsx:19`|351|7256|52|0|
|C024 `src/components/onboarding/strongTutorial.css`|S18|`src/components/onboarding/StrongTutorialOverlay.tsx:26`；`src/components/onboarding/UnlockCeremonyBanner.tsx:3`|179|6817|40|6|
|C025 `src/components/panels/alchemyCraft.css`|惰性 D22|`src/components/panels/AlchemyPanel.tsx:6`|248|10805|108|0|
|C026 `src/components/panels/arenaInk.css`|惰性 D23|`src/components/panels/ArenaPanel.tsx:9`|26|2243|12|0|
|C027 `src/components/panels/cave/Campaign.css`|惰性 D38|`src/components/panels/cave/Campaign.tsx:13`|258|14679|146|1|
|C028 `src/components/panels/cave/valleyBattle.css`|惰性 D38|`src/components/panels/cave/LivingFormation.tsx:9`|245|14717|125|0|
|C029 `src/components/panels/caveCraft.css`|惰性 D25|`src/components/panels/CavePanel.tsx:56`|171|6917|56|0|
|C030 `src/components/panels/crafts/CharacterWhisper.css`|惰性 D32,D40,D42|`src/components/panels/crafts/CharacterWhisper.tsx:4`|80|2498|15|0|
|C031 `src/components/panels/daoPaths.css`|惰性 D16|`src/components/modals/DaoBodySheet.tsx:19`|166|5962|54|0|
|C032 `src/components/panels/gearFlow.css`|惰性 D30,D35,D49|`src/components/panels/tower/BuildRibbon.tsx:16`|334|17691|104|1|
|C033 `src/components/panels/market/antique.css`|惰性 D39|`src/components/panels/market/AntiqueArt.tsx:5`|187|8759|66|2|
|C034 `src/components/panels/market/appraisal.css`|惰性 D39|`src/components/panels/market/AppraisalStage.tsx:16`|394|23036|143|3|
|C035 `src/components/panels/market/appraisalRooms.css`|惰性 D39|`src/components/panels/market/AppraisalStage.tsx:17`|317|19465|117|0|
|C036 `src/components/panels/market/appraisalV3.css`|惰性 D39|`src/components/panels/market/AppraisalStage.tsx:18`|126|8188|16|0|
|C037 `src/components/panels/market/marketHall.css`|惰性 D32|`src/components/panels/MarketPanel.tsx:13`|512|25299|242|0|
|C038 `src/components/panels/market/marketStage.css`|惰性 D40,D42|`src/components/panels/market/Gathering.tsx:17`；`src/components/panels/market/NightMarket.tsx:12`|469|18949|157|0|
|C039 `src/components/panels/market/spiritCards.css`|惰性 D39|`src/components/panels/market/SpiritCard.tsx:4`|82|4267|57|0|
|C040 `src/components/panels/meridian/MeridianJournal.css`|惰性 D43|`src/components/panels/meridian/MeridianJournal.tsx:10`|465|10029|119|0|
|C041 `src/components/panels/meridian/MeridianTrial.css`|惰性 D45|`src/components/panels/meridian/MeridianTrial.tsx:15`|353|16361|73|0|
|C042 `src/components/panels/prestige/DestinyStage.css`|惰性 D34|`src/components/panels/prestige/DestinyStage.tsx:10`|242|7565|55|0|
|C043 `src/components/panels/prestige/PrestigeSpotlight.css`|惰性 D34|`src/components/panels/prestige/PrestigeSpotlight.tsx:6`|194|7028|51|0|
|C044 `src/components/panels/prestige/SkyStage.css`|惰性 D34|`src/components/panels/prestige/SkyRite.tsx:11`|276|10911|58|0|
|C045 `src/components/panels/prestige/ferry-ritual.css`|惰性 D34|`src/components/panels/prestige/FerryRitual.tsx:20`|303|16073|103|0|
|C046 `src/components/panels/sectPanel.css`|JSX 内联|`src/components/panels/SectLegacySheet.tsx:9` (?inline)；`src/components/panels/SectPanel.tsx:53` (?inline)|1859|63032|210|4|
|C047 `src/components/panels/star/StarTheatre.css`|URL 子表|`src/styles/scene-talents.css:2`|110|6737|13|0|
|C048 `src/components/panels/star/omen.css`|URL 子表|`src/styles/scene-talents.css:1`|410|14803|69|0|
|C049 `src/components/panels/star/starGuardians.css`|惰性 D37,D49|`src/components/panels/TalentsPanel.tsx:2`；`src/components/panels/tower/TowerPreparation.tsx:39`|2010|44356|412|1|
|C050 `src/components/panels/tower/exploration/exploration.css`|惰性 D51|`src/components/panels/tower/exploration/InkScrolls.tsx:18`|383|20394|163|0|
|C051 `src/components/panels/tower/grandTowerUi.css`|惰性 D16,D28,D49|`src/components/panels/tower/GrandTowerWidgets.tsx:3`|867|17991|155|0|
|C052 `src/components/panels/tower/practice.css`|惰性 D16,D28,D49|`src/components/panels/tower/PracticeEntry.tsx:9`|305|7074|72|0|
|C053 `src/components/panels/tower/towerFlow.css`|惰性 D28|`src/components/panels/tower/TowerOverlay.tsx:22`|177|9135|84|0|
|C054 `src/components/panels/tower/towerJourneys.css`|惰性 D48|`src/components/panels/tower/TowerJourneys.tsx:9`|164|5537|49|2|
|C055 `src/components/panels/tower/towerThreshold.css`|惰性 D28,D49|`src/components/panels/tower/TowerThreshold.tsx:4`|68|2493|25|0|
|C056 `src/components/panels/tower/trial.css`|惰性 D28,D30,D49|`src/components/panels/tower/Trial.tsx:10`|68|4921|32|0|
|C057 `src/components/panels/towerStage.css`|惰性 D28|`src/components/panels/CombatPanel.tsx:33`|476|22132|173|1|
|C058 `src/components/playerLoop/playerLoop.css`|惰性 D22,D25,D30,D37,D52,D53|`src/components/playerLoop/CapOverrideBadge.tsx:4`；`src/components/playerLoop/DailyRoutineBar.tsx:15`；`src/components/playerLoop/FutureHorizonSheet.tsx:6`；`src/components/playerLoop/StarterGuardianModal.tsx:12`；`src/components/playerLoop/V11ShowcaseHarness.tsx:36`|1163|23163|220|15|
|C059 `src/components/relic/duel.css`|惰性 D54|`src/components/relic/Duel.tsx:4`|156|3395|21|0|
|C060 `src/components/relic/forge.css`|仅未连通导入者|`src/components/relic/Forge.tsx:2`〔未达〕|121|2263|24|0|
|C061 `src/components/relic/investment.css`|惰性 D16,D28,D49,D55|`src/components/relic/InvestmentReading.tsx:1`|110|2336|20|0|
|C062 `src/components/relic/stage.css`|惰性 D55|`src/components/relic/Stage.tsx:48`|1241|26905|177|1|
|C063 `src/components/sect/SectRtsSpotlight.css`|惰性 D56|`src/components/sect/SectRtsTutorial.tsx:14`|177|8792|64|0|
|C064 `src/components/sect/sectLotus.css`|惰性 D56|`src/components/sect/SectLotus.tsx:4`|56|2020|19|0|
|C065 `src/components/sect/sectRtsMuster.css`|JSX 内联|`src/components/sect/SectMuster.tsx:17` (?inline)|337|13647|89|0|
|C066 `src/components/sect/sectRtsSandbox.css`|惰性 D56|`src/components/sect/SectRtsStage.tsx:125`|526|13261|105|0|
|C067 `src/components/sect/sectRtsStage.css`|惰性 D56|`src/components/sect/SectRtsStage.tsx:126`|427|16037|94|2|
|C068 `src/components/shell/fiveDomains.css`|S15|`src/App.tsx:1`|1952|45778|321|88|
|C069 `src/components/swordDeck/BattleFx.css`|惰性 D57|`src/components/swordDeck/BattleFx.tsx:7`|70|3428|18|0|
|C070 `src/components/swordDeck/BattleStage.css`|惰性 D57|`src/components/swordDeck/BattleStage.tsx:16`|516|26087|145|3|
|C071 `src/components/swordDeck/KeywordTip.css`|惰性 D57|`src/components/swordDeck/KeywordTip.tsx:4`|78|2020|16|0|
|C072 `src/components/swordDeck/SpotlightCoach.css`|惰性 D10,D14,D28,D57|`src/components/swordDeck/SpotlightCoach.tsx:5`|90|4445|28|0|
|C073 `src/components/swordDeck/SwordTutorial.css`|惰性 D57|`src/components/swordDeck/SwordTutorial.tsx:8`|91|4841|32|0|
|C074 `src/components/swordDeck/TutorialDraft.css`|惰性 D57|`src/components/swordDeck/TutorialDraft.tsx:9`|120|7102|40|0|
|C075 `src/components/swordDeck/desk.css`|惰性 D57|`src/components/swordDeck/SwordDeck.tsx:29`|134|10126|84|0|
|C076 `src/components/swordDeck/entry.css`|惰性 D57|`src/components/swordDeck/SwordDeck.tsx:30`|115|6425|51|0|
|C077 `src/components/towerControls/controls.css`|惰性 D47,D58,D59,D60|`src/components/towerControls/ControlDeck.tsx:3`|265|9237|64|0|
|C078 `src/components/towerDream/dream.css`|惰性 D58|`src/components/towerDream/TowerDream.tsx:14`|199|8106|53|0|
|C079 `src/components/towerInk/duel.css`|惰性 D47,D59,D60|`src/components/towerInk/InkDuel.tsx:27`；`src/components/worldBoss/WorldBossStage.tsx:48`|387|12317|96|2|
|C080 `src/components/world/worldMap.css`|JSX 内联|`src/components/world/WorldScroll.tsx:21` (?inline)|518|17977|118|0|
|C081 `src/components/world/worldPanels.css`|惰性 D23,D26,D36|`src/components/panels/ArenaPanel.tsx:50`；`src/components/panels/ClonePanel.tsx:21`；`src/components/panels/SchoolPanel.tsx:23`|488|24412|108|0|
|C082 `src/components/worldBoss/worldBoss.css`|惰性 D53,D60|`src/components/worldBoss/WorldBossHall.tsx:35`；`src/components/worldBoss/WorldBossHud.tsx:16`；`src/components/worldBoss/WorldBossReport.tsx:21`；`src/components/worldBoss/WorldBossStage.tsx:52`|1421|26295|268|7|
|C083 `src/pwa/update.css`|惰性 D19,D61|`src/pwa/index.ts:3`|21|827|7|0|
|C084 `src/styles/afk-storybook.css`|S11|`src/styles/game-shell.css:11`|4099|112761|1161|130|
|C085 `src/styles/bag-redesign.css`|惰性 D16|`src/components/modals/DaoBodySheet.tsx:3`|37|3091|30|1|
|C086 `src/styles/feedback.css`|S13|`src/styles/game-shell.css:13`|80|3800|4|2|
|C087 `src/styles/fonts.css`|S01|`src/styles/ink-theme.css:1`|27|880|0|0|
|C088 `src/styles/frame.css`|S03|`src/styles/game-shell.css:3`|1269|35791|168|3|
|C089 `src/styles/game-shell.css`|S14|`src/mount.tsx:5`|13|455|0|0|
|C090 `src/styles/gear-redesign.css`|惰性 D16,D30|`src/components/modals/DaoBodySheet.tsx:2`；`src/components/panels/GearPanel.tsx:8`|125|10716|100|2|
|C091 `src/styles/ink-theme.css`|S02|`src/mount.tsx:4`|673|20290|262|8|
|C092 `src/styles/journey.css`|S07|`src/styles/game-shell.css:7`|81|3288|18|0|
|C093 `src/styles/landscapes.css`|S08|`src/styles/game-shell.css:8`|307|18873|87|3|
|C094 `src/styles/materials.css`|S12|`src/styles/game-shell.css:12`|112|5649|37|1|
|C095 `src/styles/mobile-craft.css`|S10|`src/styles/game-shell.css:10`|1732|47536|434|106|
|C096 `src/styles/requirements.css`|惰性 D16,D27,D36,D37|`src/components/modals/DaoBodySheet.tsx:1`；`src/components/panels/CodexPanel.tsx:1`；`src/components/panels/SchoolPanel.tsx:1`；`src/components/panels/TalentsPanel.tsx:1`|44|1032|10|0|
|C097 `src/styles/scene-alchemy.css`|场景 URL|`src/components/layout/prefetch.ts:14` (?url)|375|15405|127|2|
|C098 `src/styles/scene-arena.css`|场景 URL|`src/components/layout/prefetch.ts:23` (?url)|478|10939|104|0|
|C099 `src/styles/scene-cave.css`|场景 URL|`src/components/layout/prefetch.ts:12` (?url)|536|28756|265|0|
|C100 `src/styles/scene-clones.css`|场景 URL|`src/components/layout/prefetch.ts:17` (?url)|24|1296|10|0|
|C101 `src/styles/scene-codex.css`|场景 URL|`src/components/layout/prefetch.ts:18` (?url)|195|4685|35|0|
|C102 `src/styles/scene-combat.css`|场景 URL|`src/components/layout/prefetch.ts:11` (?url)|308|10640|90|0|
|C103 `src/styles/scene-duel.css`|场景 URL|`src/components/layout/prefetch.ts:26` (?url)|739|14836|141|0|
|C104 `src/styles/scene-gear.css`|场景 URL|`src/components/layout/prefetch.ts:10` (?url)|775|25927|124|2|
|C105 `src/styles/scene-laws.css`|场景 URL|`src/components/layout/prefetch.ts:19` (?url)|192|10663|68|0|
|C106 `src/styles/scene-ledgers.css`|场景 URL|`src/components/layout/prefetch.ts:27` (?url)|1542|37030|141|5|
|C107 `src/styles/scene-market.css`|场景 URL|`src/components/layout/prefetch.ts:15` (?url)|1472|35995|182|4|
|C108 `src/styles/scene-meridian.css`|场景 URL|`src/components/layout/prefetch.ts:13` (?url)|532|24123|193|2|
|C109 `src/styles/scene-prestige.css`|场景 URL|`src/components/layout/prefetch.ts:25` (?url)|737|23386|108|2|
|C110 `src/styles/scene-refining.css`|场景 URL|`src/components/layout/prefetch.ts:20` (?url)|19|431|4|0|
|C111 `src/styles/scene-school.css`|场景 URL|`src/components/layout/prefetch.ts:24` (?url)|670|14254|91|2|
|C112 `src/styles/scene-sect.css`|场景 URL|`src/components/layout/prefetch.ts:22` (?url)|79|1726|15|0|
|C113 `src/styles/scene-stamps.css`|场景 URL|`src/components/layout/prefetch.ts:9` (?url)|563|17188|156|1|
|C114 `src/styles/scene-talents.css`|场景 URL|`src/components/layout/prefetch.ts:16` (?url)|517|27927|112|2|
|C115 `src/styles/scene-workshops.css`|场景 URL|`src/components/layout/prefetch.ts:21` (?url)|290|5903|40|3|
|C116 `src/styles/spirit.css`|S09|`src/styles/game-shell.css:9`|8|492|2|2|
|C117 `src/styles/tower-pick.css`|惰性 D15|`src/components/modals/CuratedPickModal.tsx:25`|6|340|0|0|
|C118 `src/styles/wave1-polish.css`|S04|`src/styles/game-shell.css:4`|364|7525|32|10|
|C119 `src/styles/wave2-scenes.css`|S05|`src/styles/game-shell.css:5`|59|1287|8|1|
|C120 `src/styles/wave3-endgame.css`|S06|`src/styles/game-shell.css:6`|14|321|2|2|
|P001 `docs/specs/current-design/prototype/ink.css`|文档原型|`docs/specs/current-design/prototype/index.html:6`|156|10045|72|6|

### 2.2 可达惰性入口的静态子树顺序

下列 61 个 import() 目标各自拥有非 S 的普通 CSS。按源依赖递归，首次遇到只计一次，省去已是 S 的表。多个入口可共享同一 CSS，D 编号为索引并非入场顺序；这里不宣称入口内有几个 HTTP 请求。每个入口提供一个可达调用点。

|D 及目标|一个源码调用点|入口内 C 编号次序|
|---|---|---|
|D01 `src/components/artifacts/ArtifactHallModal.tsx`|`src/App.tsx:80`|C003|
|D02 `src/components/chronicle/ChronicleBook.tsx`|`src/App.tsx:71`|C007 → C004 → C009 → C008 → C010 → C005|
|D03 `src/components/chronicle/InkAvgTheatre.tsx`|`src/components/panels/prestige/FerryRitual.tsx:50`|C004|
|D04 `src/components/chronicle/OpeningPrologue.tsx`|`src/App.tsx:74`|C004|
|D05 `src/components/chronicle/StoryHub.tsx`|`src/App.tsx:70`|C007 → C004 → C009|
|D06 `src/components/chronicle/StoryParting.tsx`|`src/components/chronicle/StoryFarewell.tsx:25`|C004|
|D07 `src/components/glossary/GlossaryPopover.tsx`|`src/components/layout/prefetch.ts:161`|C013 → C012|
|D08 `src/components/glossary/TermText.tsx`|`src/components/panels/CavePanel.tsx:61`|C013|
|D09 `src/components/layout/CombatLedger.tsx`|`src/components/panels/MeridianPanel.tsx:42`|C013|
|D10 `src/components/layout/DaoLadderSheet.tsx`|`src/components/layout/prefetch.ts:156`|C072 → C013|
|D11 `src/components/layout/GoalCompass.tsx`|`src/components/layout/prefetch.ts:154`|C013 → C017|
|D12 `src/components/layout/JadeDispatch.tsx`|`src/App.tsx:69`|C015|
|D13 `src/components/layout/RetreatActions.tsx`|`src/components/panels/CavePanel.tsx:60`|C017|
|D14 `src/components/layout/SceneLesson.tsx`|`src/components/layout/SceneUi.tsx:13`|C072 → C016|
|D15 `src/components/modals/CuratedPickModal.tsx`|`src/components/layout/prefetch.ts:158`|C020 → C117|
|D16 `src/components/modals/DaoBodySheet.tsx`|`src/App.tsx:72`|C096 → C090 → C085 → C052 → C051 → C061 → C031 → C013|
|D17 `src/components/modals/OfflineBriefingModal.tsx`|`src/components/layout/prefetch.ts:160`|C021|
|D18 `src/components/modals/QuestScrollSheet.tsx`|`src/components/layout/prefetch.ts:157`|C022 → C013 → C004 → C007 → C009|
|D19 `src/components/modals/SaveModal.tsx`|`src/App.tsx:68`|C001 → C083 → C019|
|D20 `src/components/modals/SceneIntroSheet.tsx`|`src/components/layout/prefetch.ts:153`|C013|
|D21 `src/components/modals/StoryTheatreModal.tsx`|`src/App.tsx:76`|C004 → C007 → C009|
|D22 `src/components/panels/AlchemyPanel.tsx`|`src/components/layout/prefetch.ts:136`|C025 → C058|
|D23 `src/components/panels/ArenaPanel.tsx`|`src/components/layout/prefetch.ts:145`|C026 → C081|
|D24 `src/components/panels/BuildChanges.tsx`|`src/components/panels/MeridianPanel.tsx:43`|C013|
|D25 `src/components/panels/CavePanel.tsx`|`src/components/layout/prefetch.ts:134`|C058 → C029|
|D26 `src/components/panels/ClonePanel.tsx`|`src/components/layout/prefetch.ts:141`|C013 → C081|
|D27 `src/components/panels/CodexPanel.tsx`|`src/components/layout/prefetch.ts:143`|C096|
|D28 `src/components/panels/CombatPanel.tsx`|`src/components/layout/prefetch.ts:133`|C052 → C051 → C061 → C013 → C055 → C057 → C072 → C056 → C053|
|D29 `src/components/panels/CultivationDuel.tsx`|`src/components/layout/prefetch.ts:150`|C017 → C004 → C007 → C009|
|D30 `src/components/panels/GearPanel.tsx`|`src/components/layout/prefetch.ts:130`|C056 → C090 → C032 → C013 → C017 → C058|
|D31 `src/components/panels/LawsPanel.tsx`|`src/components/layout/prefetch.ts:139`|C013|
|D32 `src/components/panels/MarketPanel.tsx`|`src/components/layout/prefetch.ts:138`|C013 → C030 → C037|
|D33 `src/components/panels/MeridianPanel.tsx`|`src/components/layout/prefetch.ts:137`|C013|
|D34 `src/components/panels/PrestigePanel.tsx`|`src/components/layout/prefetch.ts:147`|C003 → C007 → C045 → C042 → C043 → C013 → C017 → C004 → C009 → C044|
|D35 `src/components/panels/RefiningPanel.tsx`|`src/components/layout/prefetch.ts:140`|C032 → C013|
|D36 `src/components/panels/SchoolPanel.tsx`|`src/components/layout/prefetch.ts:146`|C096 → C081|
|D37 `src/components/panels/TalentsPanel.tsx`|`src/components/layout/prefetch.ts:142`|C096 → C049 → C058 → C017 → C013|
|D38 `src/components/panels/cave/LivingFormation.tsx`|`src/components/panels/CavePanel.tsx:58`|C004 → C027 → C028|
|D39 `src/components/panels/market/AppraisalStage.tsx`|`src/components/panels/MarketPanel.tsx:15`|C033 → C039 → C034 → C035 → C036|
|D40 `src/components/panels/market/Gathering.tsx`|`src/components/panels/MarketPanel.tsx:17`|C030 → C038|
|D41 `src/components/panels/market/MarketTale.tsx`|`src/components/panels/market/AppraisalStage.tsx:21`|C004|
|D42 `src/components/panels/market/NightMarket.tsx`|`src/components/panels/MarketPanel.tsx:16`|C030 → C038|
|D43 `src/components/panels/meridian/MeridianJournal.tsx`|`src/components/panels/meridian/MeridianTrial.tsx:17`|C040|
|D44 `src/components/panels/meridian/MeridianTheatre.tsx`|`src/components/panels/meridian/MeridianJournal.tsx:12`|C004|
|D45 `src/components/panels/meridian/MeridianTrial.tsx`|`src/components/panels/MeridianPanel.tsx:44`|C041|
|D46 `src/components/panels/star/StarTheatre.tsx`|`src/components/panels/star/StarObservatory.tsx:24`|C004|
|D47 `src/components/panels/tower/PracticeRoom.tsx`|`src/components/panels/tower/PracticeEntry.tsx:11`|C077 → C079|
|D48 `src/components/panels/tower/TowerJourneys.tsx`|`src/components/panels/CombatPanel.tsx:38`|C054|
|D49 `src/components/panels/tower/TowerPreparation.tsx`|`src/components/panels/CombatPanel.tsx:40`|C056 → C017 → C052 → C055 → C051 → C061 → C032 → C049|
|D50 `src/components/panels/tower/exploration/Encounter.tsx`|`src/components/panels/tower/exploration/InkScrolls.tsx:168`|C004 → C007|
|D51 `src/components/panels/tower/exploration/InkScrolls.tsx`|`src/components/panels/tower/TowerJourneys.tsx:29`|C050|
|D52 `src/components/playerLoop/FutureHorizonSheet.tsx`|`src/App.tsx:82`|C058|
|D53 `src/components/playerLoop/V11ShowcaseHarness.tsx`|`src/App.tsx:84`|C003 → C082 → C058|
|D54 `src/components/relic/Encounter.tsx`|`src/components/panels/tower/BattleLoot.tsx:16`|C059|
|D55 `src/components/relic/Stage.tsx`|`src/components/panels/WeaponHall.tsx:4`|C061 → C062|
|D56 `src/components/sect/SectRtsStage.tsx`|`src/App.tsx:90`|C064 → C066 → C067 → C063|
|D57 `src/components/swordDeck/SwordDeck.tsx`|`src/components/panels/CultivationDuel.tsx:215`|C069 → C071 → C070 → C072 → C074 → C073 → C004 → C075 → C076|
|D58 `src/components/towerDream/TowerDream.tsx`|`src/components/panels/CombatPanel.tsx:37`|C077 → C078|
|D59 `src/components/towerInk/InkDuel.tsx`|`src/components/panels/CombatPanel.tsx:36`|C077 → C079|
|D60 `src/components/worldBoss/WorldBossStage.tsx`|`src/App.tsx:78`|C077 → C079 → C082|
|D61 `src/pwa/index.ts`|`src/App.tsx:119`|C083|

### 2.3 编译产物实证（同一冻结 SHA、此前实测）

本轮 2027-01-01 在独立 Git archive 上按锁文件执行 npm ci / npm run build，成功生成 dist。以下为执行器重启前实读的产物证据；恢复报告时只重算源码，没有冒称又进行一次 build。**67 个外置 CSS 合计 1,213,744 B**，不是下载量/gzip；其中 1 个挂载包、19 个 scene-*、47 个其他包。dist/index.html 的 SHA256 为 `231b8f9aab4b3ebbfeb6fc5035e326a5228e4e080d931babab57b143590f8cdb`，唯一 style preload 指向 `mount-DvOta0mt.css`，283,225 B、SHA256 `d69db69f3848d3c0313923affcbf692f3f5bb98c72cdf31dae86492730663e31`。

|一份 mount 包内的 selector 起始文本|0 起始 UTF-8 字节偏移|源端锚点|
|---|---:|---|
|`.hub-mountain{`|42,031|`src/styles/frame.css:335`|
|`.hub-fixed-dock{`|57,465|`src/styles/frame.css:1190`|
|`.app-shell.v5-shell.is-five-domain{`|212,439|`src/components/shell/fiveDomains.css:6`|
|`.fd-top-hud{`|215,988|`src/components/shell/fiveDomains.css:162`|
|`.fd-dock{`|221,021|`src/components/shell/fiveDomains.css:474`|

实际 scene-hints 内的 CSS 子序列（仅清单，不是全部已请求）。共同前缀 /assets/、后缀 .css 从下表省去；书的低优先预取不直接应用。

|入口|产物文件按序|
|---|---|
|gear|`Trial-BUneZYvm` → `NextRelic-D3UhFFrl` → `BuildRibbon-DuvziWPM` → `RichRuleText-BhnnZVZk` → `RetreatActions-DNZLvR7z` → `playerLoop-VAJNso72`|
|combat|`InvestmentReading-DeoZpbU-` → `GrandTowerWidgets-Cl5rO_pv` → `RichRuleText-BhnnZVZk` → `Trial-BUneZYvm` → `SpotlightCoach-C8dDwILf` → `CombatPanel-QtrJD_8y`|
|cave|`playerLoop-VAJNso72` → `CavePanel-u8cZysM6`|
|alchemy|`playerLoop-VAJNso72` → `AlchemyPanel-BboTOL2H`|
|meridian|`RichRuleText-BhnnZVZk`|
|world|无 CSS 条目|
|book|`StoryRite-CTld-LTa` → `InkAvgTheatre-CLmv6BK3` → `TiandaoTheatre-xpaBQPev` → `ChronicleBook-mA0JVpcP`|
|intro|`RichRuleText-BhnnZVZk`|

`scene-talents-BHUw0CNe.css` 为 43,763 B，含 .omen- 和 .star-theatre，无字面 @import；对照 `src/styles/scene-talents.css:1-2`。另例：`src/audio/SoundSeal.css:2-9` 的定位 `right:calc(100% + 6px)` 在 world-rules-CWuD3NCp.js，`src/components/world/worldMap.css:2` 的 `.wm-stage{` 在 WorldScroll-CxJpOezM.js。未见同名 CSS 产物不能否认内联字符串已打包。

## 3. !important 排名

源声明计数，不是行数。次数相同按完整路径字典序；第 15 名之外同分项另列。

|顺位|文件|次数|第一处|其中 reduced-motion 条件|
|---:|---|---:|---|---:|
|1|`src/styles/afk-storybook.css`|130|`src/styles/afk-storybook.css:274`|0|
|2|`src/styles/mobile-craft.css`|106|`src/styles/mobile-craft.css:155`|3|
|3|`src/components/shell/fiveDomains.css`|88|`src/components/shell/fiveDomains.css:33`|0|
|4|`src/components/playerLoop/playerLoop.css`|15|`src/components/playerLoop/playerLoop.css:51`|3|
|5|`src/styles/wave1-polish.css`|10|`src/styles/wave1-polish.css:127`|2|
|6|`src/styles/ink-theme.css`|8|`src/styles/ink-theme.css:184`|4|
|7|`src/components/worldBoss/worldBoss.css`|7|`src/components/worldBoss/worldBoss.css:127`|2|
|8|`src/components/onboarding/strongTutorial.css`|6|`src/components/onboarding/strongTutorial.css:5`|2|
|9|`src/components/artifacts/artifacts.css`|5|`src/components/artifacts/artifacts.css:824`|3|
|10|`src/components/gameUi/game-ui.css`|5|`src/components/gameUi/game-ui.css:839`|0|
|11|`src/styles/scene-ledgers.css`|5|`src/styles/scene-ledgers.css:710`|5|
|12|`src/components/panels/sectPanel.css`|4|`src/components/panels/sectPanel.css:911`|0|
|13|`src/styles/scene-market.css`|4|`src/styles/scene-market.css:957`|4|
|14|`src/components/panels/market/appraisal.css`|3|`src/components/panels/market/appraisal.css:391`|3|
|15|`src/components/swordDeck/BattleStage.css`|3|`src/components/swordDeck/BattleStage.css:191`|1|

第 15 名并列但按路径排序在后：`src/styles/frame.css`、`src/styles/landscapes.css`、`src/styles/scene-workshops.css`。全仓口径另含原型 6 条；不要把 454 报作游戏声明。

## 4. 颜色、字号、圆角离散度

src 声明中的色词 11,294 次：7,619 hex、2,515 rgba()、1 rgb()、1,159 命名色（1,111 transparent、38 black、10 white）。#RGB[A] 展开、数值 RGB 转 8 位 sRGB，alpha 单列到 8 位小数；得到 **7,563 种 RGBA**，剥 alpha 后 **6,445 种 RGB**。跳过 url()、字符串、currentColor 和未解的 var()；保留 gradient/color-mix 中明确写出的色词，不假算混色。按未叠底的 RGB 分桶，不是屏幕色统计。

|0–11 桶|按顺序首个命中规则（HSV）|出现|RGBA 种|CSS 数|常见写法及次数|定位|
|---|---|---:|---:|---:|---|---|
|00 透明|α=0|1126|7|97|`transparent` ×1111|`src/components/artifacts/artifacts.css:30`|
|01 近中性|S<.12|1060|568|99|`#000` ×68|`src/components/chronicle/InkAvgTheatre.css:90`|
|02 暖浅宣纸区|20≤H<65,V≥.82,S≤.32|1097|771|100|`#f7ecd2` ×17|`src/components/artifacts/artifacts.css:33`|
|03 棕木暗区|8≤H<55,V≤.55|1126|839|91|`#2f1b08` ×37|`src/components/artifacts/artifacts.css:12`|
|04 暗青绿区|126≤H<198,V≤.55|1160|1053|101|`#146652` ×19|`src/components/artifacts/artifacts.css:175`|
|05 冷深蓝灰区|198≤H<255,V≤.58|812|702|82|`#070b10` ×13|`src/styles/mobile-craft.css:33`|
|06 赤红区|H<20 或 H≥340|535|463|78|`#a82b20` ×15|`src/components/artifacts/artifacts.css:91`|
|07 暖黄橙（余）|H<65|3051|2000|111|`#e5b95c` ×77|`src/components/artifacts/artifacts.css:130`|
|08 黄绿|H<126|48|47|29|`#bdceaa47` ×2|`src/components/panels/cave/Campaign.css:146`|
|09 青绿（余）|H<198|1027|886|108|`#91e5c4` ×26|`src/components/hub/gatheringCoffer.css:91`|
|10 蓝（余）|H<255|61|60|25|`#3ba4e8` ×2|`src/components/towerInk/duel.css:193`|
|11 紫洋红|其余|191|167|42|`#c49bff` ×11|`src/components/layout/retreatCase.css:34`|

同一挂载链：`src/styles/ink-theme.css:11-23` 将 --ink-bg/--ink-paper 定为 #1e1812/#2a2119；`src/styles/ink-theme.css:31-49` 又声明 --sb-parchment/wood/gem 系列；五域壳 `src/components/shell/fiveDomains.css:6-11` 写 #0c1b1d/#091417，`src/styles/afk-storybook.css:774-786` 和 `src/components/shell/fiveDomains.css:80-88` 对详情键都直写颜色。共存或覆盖由位置可证，不把数值桶升级为审美判断。

### 字号：font-size 及 font 简写 size

2,861 次，**346 种归一表达式**，涉及 108 份 CSS；单一字面数值 154 种，表达式拆取的有单位值/裸 0 共 309 种。原始属性：font-size=2260；font=601。

|常见写法|次数|一处源声明|
|---|---:|---|
|`12px`|161|`src/components/artifacts/artifacts.css:144`|
|`13px`|160|`src/components/artifacts/artifacts.css:58`|
|`14px`|136|`src/components/artifacts/artifacts.css:235`|
|`.8rem`|111|`src/components/chronicle/StoryLamp.css:24`|
|`.78rem`|109|`src/components/chronicle/InkAvgTheatre.css:323`|
|`11px`|96|`src/components/artifacts/artifacts.css:17`|
|`.82rem`|86|`src/components/chronicle/InkAvgTheatre.css:317`|
|`.76rem`|84|`src/components/chronicle/chronicle.css:168`|
|`1rem`|83|`src/components/chronicle/InkAvgTheatre.css:9`|
|`.72rem`|80|`src/components/hub/gatheringCoffer.css:267`|

全部出现过的数值 token（按单位；不等同于计算样式）：

- 无单位：0。

- %：70%, 80%。

- cqh：1.8cqh, 2.9cqh, 3cqh, 4cqh, 5cqh, 6cqh, 10cqh, 11cqh, 15cqh, 41cqh。

- cqw：1.45cqw, 1.48cqw, 1.5cqw, 1.55cqw, 1.6cqw, 1.65cqw, 1.66cqw, 1.85cqw, 1.9cqw, 1.95cqw, 2cqw, 2.1cqw, 2.15cqw, 2.2cqw, 2.22cqw, 2.25cqw, 2.4cqw, 2.5cqw, 2.6cqw, 2.8cqw, 2.9cqw, 3.1cqw, 3.2cqw, 3.4cqw, 3.45cqw, 3.48cqw, 3.5cqw, 3.6cqw, 3.7cqw, 3.75cqw, 3.8cqw, 4cqw, 4.1cqw, 4.2cqw, 4.25cqw, 4.3cqw, 4.4cqw, 4.6cqw, 4.9cqw, 5cqw, 5.4cqw, 5.5cqw, 6.4cqw, 7cqw, 9.8cqw, 14cqw, 15cqw, 21cqw, 31cqw, 59cqw。

- dvh：2.5dvh, 4dvh, 4.8dvh, 10dvh。

- em：.24em, .65em, .76em, .78em, .8em, .83em, .84em, .85em, .87em, 1em, 1.1em, 1.11em, 1.22em, 1.34em。

- px：9px, 9.5px, 10px, 10.5px, 11px, 11.5px, 12px, 12.5px, 13px, 13.5px, 14px, 14.5px, 15px, 15.5px, 16px, 16.5px, 17px, 18px, 19px, 20px, 21px, 22px, 23px, 24px, 25px, 26px, 27px, 28px, 29px, 30px, 31px, 32px, 34px, 38px, 42px, 43px, 44px, 46px, 50px, 56px, 86px, 98px。

- rem：.58rem, .6rem, .62rem, .63rem, .64rem, .65rem, .66rem, .67rem, .68rem, .6875rem, .69rem, .7rem, .71rem, .72rem, .73rem, .74rem, .75rem, .76rem, .77rem, .78rem, .79rem, .8rem, .81rem, .8125rem, .82rem, .83rem, .84rem, .85rem, .855rem, .86rem, .87rem, .875rem, .88rem, .89rem, .9rem, .90625rem, .91rem, .92rem, .925rem, .93rem, .94rem, .945rem, .95rem, .96rem, .97rem, .98rem, .99rem, 1rem, 1.01rem, 1.02rem, 1.03rem, 1.035rem, 1.04rem, 1.05rem, 1.06rem, 1.07rem, 1.075rem, 1.08rem, 1.09rem, 1.1rem, 1.11rem, 1.12rem, 1.13rem, 1.14rem, 1.15rem, 1.16rem, 1.17rem, 1.18rem, 1.19rem, 1.2rem, 1.21rem, 1.22rem, 1.24rem, 1.25rem, 1.26rem, 1.27rem, 1.28rem, 1.3rem, 1.32rem, 1.34rem, 1.35rem, 1.36rem, 1.38rem, 1.4rem, 1.41rem, 1.42rem, 1.45rem, 1.46rem, 1.48rem, 1.49rem, 1.5rem, 1.52rem, 1.55rem, 1.6rem, 1.63rem, 1.65rem, 1.66rem, 1.68rem, 1.7rem, 1.72rem, 1.75rem, 1.78rem, 1.8rem, 1.82rem, 1.85rem, 1.86rem, 1.9rem, 1.95rem, 2rem, 2.05rem, 2.1rem, 2.15rem, 2.2rem, 2.25rem, 2.3rem, 2.42rem, 2.5rem, 2.6rem, 2.65rem, 2.7rem, 2.75rem, 2.8rem, 3rem, 3.1rem, 3.25rem, 3.5rem, 3.55rem, 4.6rem, 6rem。

- vw：1vw, 1.1vw, 1.14vw, 1.15vw, 1.2vw, 1.25vw, 1.3vw, 1.32vw, 1.4vw, 1.45vw, 1.5vw, 1.55vw, 1.6vw, 1.65vw, 1.8vw, 1.9vw, 2vw, 2.2vw, 2.3vw, 2.4vw, 2.5vw, 2.6vw, 2.7vw, 2.8vw, 2.85vw, 2.9vw, 3vw, 3.05vw, 3.1vw, 3.2vw, 3.3vw, 3.35vw, 3.36vw, 3.55vw, 3.6vw, 3.7vw, 3.73vw, 3.8vw, 3.85vw, 4vw, 4.1vw, 4.15vw, 4.2vw, 4.3vw, 4.35vw, 4.4vw, 4.5vw, 4.6vw, 5vw, 5.1vw, 5.2vw, 5.4vw, 5.8vw, 6vw, 6.5vw, 7vw, 11.9vw。

### 圆角：border-radius 及四角长写

1,317 次，**166 种归一表达式**，涉及 104 份 CSS；单一字面数值 83 种，表达式拆取的有单位值/裸 0 共 118 种。原始属性：border-radius=1313；border-top-left-radius=1；border-top-right-radius=1；border-bottom-left-radius=1；border-bottom-right-radius=1。

|常见写法|次数|一处源声明|
|---|---:|---|
|`999px`|215|`src/components/artifacts/artifacts.css:109`|
|`50%`|148|`src/components/chronicle/InkAvgTheatre.css:72`|
|`10px`|96|`src/components/artifacts/artifacts.css:278`|
|`8px`|87|`src/components/gameUi/game-ui.css:39`|
|`12px`|58|`src/components/artifacts/artifacts.css:205`|
|`9px`|49|`src/components/artifacts/artifacts.css:161`|
|`6px`|37|`src/audio/SoundMixer.css:24`|
|`11px`|34|`src/components/artifacts/artifacts.css:231`|
|`14px`|33|`src/components/artifacts/artifacts.css:76`|
|`0`|29|`src/components/modals/SaveModal.css:229`|

全部出现过的数值 token（按单位；不等同于计算样式）：

- 无单位：0。

- %：5%, 6%, 7%, 8%, 9%, 10%, 12%, 14%, 15%, 16%, 17%, 24%, 28%, 30%, 40%, 42%, 45%, 46%, 47%, 49%, 50%, 51%, 52%, 53%, 54%, 55%, 60%, 61%, 65%, 66%, 85%, 90%, 95%, 100%。

- em：.45em, 1em, 1.2em。

- px：1px, 2px, 3px, 4px, 5px, 6px, 7px, 8px, 9px, 10px, 11px, 12px, 13px, 14px, 15px, 16px, 18px, 20px, 22px, 24px, 25px, 34px, 55px, 56px, 66px, 99px, 999px。

- rem：.1rem, .15rem, .17rem, .18rem, .2rem, .22rem, .23rem, .24rem, .25rem, .26rem, .28rem, .29rem, .3rem, .32rem, .34rem, .35rem, .36rem, .37rem, .38rem, .4rem, .42rem, .43rem, .44rem, .45rem, .46rem, .48rem, .5rem, .52rem, .54rem, .55rem, .56rem, .58rem, .6rem, .63rem, .64rem, .65rem, .66rem, .68rem, .7rem, .74rem, .75rem, .8rem, .85rem, .9rem, 1rem, 1.1rem, 1.3rem, 1.35rem, 1.5rem, 1.65rem, 1.75rem, 2rem, 2.25rem。

0.8rem 与 .8rem 合并；空格/大小写作规范化。px 与 rem 不跨单位合并；clamp、var、多角取值保留原表达式。font 简写不将 weight/行高算作字号，font:inherit 不算新字号。

## 5. 旧壳入边、仍载入的规则及条件覆盖

|对象/判断等级|源证据|可以确认与不能推出的内容|
|---|---|---|
|HubMountain / LaterDock：生产组件图不达|`src/components/hub/HubMountain.tsx:6,461,945-948`；`src/components/hub/LaterDock.tsx:28-48`|旧山图渲染 hub-mountain/hub-fixed-dock，!early 才挂 LaterDock；LaterDock 返回按钮，无独立 LaterDock.css。生产外入边没有，测试仍导入：src/engine/equipmentDisclosure.test.tsx:12,148；src/components/gameUi/mobileCraft.test.tsx:4,95-102。|
|新壳正例|`src/App.tsx:19-21,779,893,1106-1124`；`src/components/shell/FiveDomainDock.tsx:76-88`|渲染 ImmortalMountainMap 和 .fd-dock，不等于旧山图。src/App.tsx:388,789-792 与 src/components/layout/prefetch.ts:274 虽仍查询旧类，查询不生成 DOM。|
|无生产组件入边的 3 份表|`src/components/hub/HubMountain.tsx:10`；`src/components/hub/GatheringCoffer.tsx:1`；`src/components/relic/Forge.tsx:2`|三者各自导入 StoryLamp.css / gatheringCoffer.css / forge.css；GatheringCoffer 的上游是旧山图 :72,922。ForgeHallPanel 是另一模块（src/components/layout/prefetch.ts:131；src/components/panels/ArmoryDomainHub.tsx:18）。没有此批模块入边不等于 .story-lamp 等选择器不可能出现在别的全局表。|
|旧选择器仍进静态表|`src/styles/game-shell.css:3-13`；`src/styles/frame.css:335,1190-1222`；`src/styles/mobile-craft.css:518,947-965`；`src/styles/afk-storybook.css:1223-1244`|见 §2.3 mount 包字节锚点。不能把“组件不达”写成“未传输样式”，也不能因文件含旧类认定整表可删。|
|共享声印|`src/audio/SoundSeal.tsx:8-14`；`src/audio/SoundSeal.css:2-19`；`src/components/shell/DomainTopHud.tsx:5,54-55`；`src/components/shell/fiveDomains.css:399-414,422-430`|原样式 absolute/44×44；含≤17rem容器、≤360px媒体分支。新 HUD 在 .fd-hud-right 内使用 relative/34×34/9px!important 并去内印边框；旧组件失联不等于共享声印无用。|
|嵌入顶栏|`src/components/layout/SceneUi.tsx:123,134-152`；`src/styles/frame.css:844-854,1072-1074`；`src/styles/mobile-craft.css:1046-1049`；`src/styles/afk-storybook.css:711-724`；`src/components/shell/fiveDomains.css:32-41`|frame 用安全区 padding；frame:1072 只在 max-width:40rem；后两代重复写背景/padding；新壳 .is-domain-embedded 下 min-height:30px、padding:2px 10px、display:flex 标重要。非嵌入不套用。|
|装备表与父布局|`src/styles/scene-gear.css:334-347`；`src/components/shell/fiveDomains.css:32-34,51-58`|≤44rem 时装备场景希望顶栏 display:grid 并给子项 grid-area；五域嵌入父指定 flex!important。须同时核对父容器 display 及媒体/嵌入条件。|
|标题与详情键|`src/styles/frame.css:887-895`；`src/styles/mobile-craft.css:1076-1084`；`src/styles/afk-storybook.css:774-786,3202-3207`；`src/components/shell/fiveDomains.css:60-66,80-88`|旧标题 ellipsis、后版 visible/clip/.94rem、嵌入壳 .78rem!important；信息键 36px/6px!important 或 36px/10px 的旧声明与嵌入 24px/7px!important 并存。|
|同一宗门表单的两个装载方式|`src/styles/scene-sect.css:5`；`src/components/layout/prefetch.ts:144`；`src/components/panels/sectPanel.css:1648`；`src/components/panels/SectPanel.tsx:53,255`|首者 URL 下 width:min(82cqw,20rem)、gap:.52rem，后者 JSX 内联下 width:min(80cqw,19rem)、gap:.94rem；不把二者说成两张同时打开的表单。|
|挂载静态表中提及的完整类名|规则块数/文件数|逐文件次数与首行|
|---|---|---|
|`.hub-mountain`|97/5|`src/components/layout/sceneTransition.css:31` ×1；`src/styles/frame.css:335` ×7；`src/styles/landscapes.css:4` ×71；`src/styles/mobile-craft.css:518` ×17；`src/styles/wave1-polish.css:92` ×1|
|`.hub-fixed-dock`|27/6|`src/styles/afk-storybook.css:1223` ×4；`src/styles/frame.css:1190` ×10；`src/styles/landscapes.css:76` ×2；`src/styles/materials.css:10` ×1；`src/styles/mobile-craft.css:947` ×9；`src/styles/wave1-polish.css:50` ×1|
|`.hub-dantian-anchor`|16/4|`src/styles/frame.css:537` ×3；`src/styles/landscapes.css:4` ×9；`src/styles/mobile-craft.css:680` ×2；`src/styles/wave1-polish.css:14` ×2|
|`.hub-landmark`|30/4|`src/styles/afk-storybook.css:2217` ×2；`src/styles/frame.css:241` ×12；`src/styles/landscapes.css:7` ×14；`src/styles/mobile-craft.css:734` ×2|
|`.hub-hud-top`|19/6|`src/styles/afk-storybook.css:3689` ×3；`src/styles/frame.css:355` ×3；`src/styles/landscapes.css:209` ×1；`src/styles/materials.css:49` ×10；`src/styles/mobile-craft.css:545` ×1；`src/styles/wave1-polish.css:99` ×1|

同一规则可提及不止一个旧类，勿把五行相加。逗号、:not()、:is() 也未必要求旧类命中。

### 5.1 精确同键异值账（全部）

以完整 selector 列表（压缩连续空白）、嵌套父选择器/媒体/容器条件、属性构成键。排除 keyframes 步与无选择器声明；同键 (字面值, !important) 不相同才列。40,233 个键中 133 个有异值，85 个跨文件、48 个仅同文件。不同 specificity/简写长写等不在同键法内，需结合上表；同键也可为合法 fallback，不统称缺陷。超长值截到 65 字，行号可见完整值。

|完整选择器及条件|属性|每处值与来源|
|---|---|---|
|`.ad-offers button` 〔常规〕|`grid-template-rows`|`src/components/panels/market/appraisalRooms.css:73` `minmax(0,1fr) auto 4.4rem`；`src/components/panels/market/appraisalRooms.css:215` `minmax(0,1fr) auto 6rem`|
|`.ad-offers button` 〔常规〕|`width`|`src/components/panels/market/appraisalRooms.css:72` `24%`；`src/components/panels/market/appraisalRooms.css:215` `min(30%,13rem)`|
|`.ad-seats` 〔常规〕|`height`|`src/components/panels/market/appraisal.css:64` `92%`；`src/components/panels/market/appraisal.css:192` `96%`|
|`.ad-shelf` 〔常规〕|`width`|`src/components/panels/market/appraisal.css:118` `min(86%,55rem)`；`src/components/panels/market/appraisal.css:197` `100%`|
|`.ad-trade nav button` `@media (max-width:760px)`|`font-size`|`src/components/panels/market/appraisalRooms.css:162` `.95rem`；`src/components/panels/market/appraisalRooms.css:280` `clamp(.78rem,3.73vw,.98rem)`|
|`.ad-trade nav button` `@media (max-width:760px)`|`padding-inline`|`src/components/panels/market/appraisalRooms.css:162` `.5rem`；`src/components/panels/market/appraisalRooms.css:280` `.3rem`|
|`.app-shell` 〔常规〕|`height`|`src/styles/frame.css:19` `100vh`；`src/styles/frame.css:20` `100dvh`|
|`.app-shell.v5-shell` 〔常规〕|`background`|`src/styles/afk-storybook.css:23` `#231b14`；`src/styles/mobile-craft.css:49` `#0a1016`|
|`.app-shell.v5-shell` 〔常规〕|`height`|`src/styles/mobile-craft.css:45` `100vh`；`src/styles/mobile-craft.css:46` `100dvh`|
|`.app-shell.v5-shell` `@media (min-width: 540px)`|`border-inline`|`src/styles/afk-storybook.css:28` `2.5px solid #c99645`；`src/styles/mobile-craft.css:56` `1.5px solid rgba(229, 185, 92, 0.32)`|
|`.app-shell.v5-shell` `@media (min-width: 540px)`|`box-shadow`|`src/styles/afk-storybook.css:29` `0 0 0 2px #24150a, 0 0 0 6px #3a2719, 0 0 0 7px rgba(236, 193, 10…`；`src/styles/mobile-craft.css:57` `0 0 0 1px rgba(6, 10, 14, 0.96), 0 0 0 4px rgba(17, 23, 29, 0.85)…`|
|`.app-shell.v5-shell .hub-rail-btn` 〔常规〕|`gap`|`src/styles/afk-storybook.css:1058` `2px`；`src/styles/afk-storybook.css:3882` `1.5px`|
|`.app-shell.v5-shell .hub-rail-btn` 〔常规〕|`padding`|`src/styles/afk-storybook.css:1060` `5px 2px 4px`；`src/styles/afk-storybook.css:3881` `5px 3px 4px`|
|`.app-shell.v5-shell .hub-rail-btn` 〔常规〕|`width`|`src/styles/afk-storybook.css:1059` `52px`；`src/styles/afk-storybook.css:3880` `54px`|
|`.app-shell.v5-shell .hub-right-rail` 〔常规〕|`gap`|`src/styles/afk-storybook.css:1051` `8px`；`src/styles/afk-storybook.css:3876` `6px`|
|`.app-shell.v5-shell .scene-topbar .scene-status` 〔常规〕|`gap`|`src/styles/afk-storybook.css:3218` `4px`；`src/styles/afk-storybook.css:3634` `8px`|
|`.app-shell.v5-shell .zz.v8-minimal-stage .alcove .ui-stats` 〔常规〕|`margin-top`|`src/styles/afk-storybook.css:3410` `10px`；`src/styles/afk-storybook.css:3518` `2px`|
|`.app-shell.v5-shell .zz.v8-minimal-stage .alcove .ui-stats` 〔常规〕|`padding`|`src/styles/afk-storybook.css:2522` `8px 12px`；`src/styles/afk-storybook.css:3519` `6px 10px`|
|`.app-shell.v5-shell .zz.v8-minimal-stage .portrait-wrap` 〔常规〕|`min-height`|`src/styles/afk-storybook.css:2474` `118px`；`src/styles/afk-storybook.css:3509` `82px`|
|`.app-shell.v5-shell .zz.v8-minimal-stage .sb-unified-portrait` 〔常规〕|`height`|`src/styles/afk-storybook.css:3404` `94px`；`src/styles/afk-storybook.css:3514` `clamp(68px, 10dvh, 86px)`|
|`.app-shell.v5-shell .zz.v8-minimal-stage .sb-unified-portrait` 〔常规〕|`width`|`src/styles/afk-storybook.css:3403` `94px`；`src/styles/afk-storybook.css:3513` `clamp(68px, 10dvh, 86px)`|
|`.app-shell.v5-shell .zz.v8-minimal-stage > section` 〔常规〕|`padding`|`src/styles/afk-storybook.css:2543` `6px 10px 10px`；`src/styles/afk-storybook.css:3523` `6px 10px 18px`|
|`.bazaar-card` 〔常规〕|`transition`|`src/styles/scene-market.css:140` `transform .18s ease, border-color .18s ease, box-shadow .18s ease`；`src/styles/scene-market.css:1279` `transform 120ms ease, border-color 140ms ease, box-shadow 140ms e…`|
|`.bazaar-lock-btn` 〔常规〕|`height`|`src/styles/scene-market.css:194` `1.9rem`；`src/styles/scene-market.css:1234` `36px`|
|`.bazaar-lock-btn` 〔常规〕|`width`|`src/styles/scene-market.css:193` `1.9rem`；`src/styles/scene-market.css:1233` `36px`|
|`.bazaar-price-bar` 〔常规〕|`background`|`src/styles/scene-market.css:300` `color-mix(in srgb, var(--sf-bg) 85%, transparent)`；`src/styles/scene-market.css:1320` `rgba(14, 22, 28, 0.88)`|
|`.gacha-currency-pill` 〔常规〕|`min-height`|`src/styles/scene-market.css:480` `1.85rem`；`src/styles/scene-market.css:1260` `36px`|
|`.gacha-currency-pill` 〔常规〕|`padding`|`src/styles/scene-market.css:481` `.14rem .58rem`；`src/styles/scene-market.css:1261` `0 11px`|
|`.gear-filter-pill` 〔常规〕|`min-height`|`src/styles/frame.css:1157` `1.95rem`；`src/styles/wave1-polish.css:273` `36px`|
|`.gear-library-modes` 〔常规〕|`flex-shrink`|`src/styles/scene-gear.css:514` `0`；`src/styles/scene-gear.css:645` `1`|
|`.gear-mode-pill[aria-pressed="true"]` 〔常规〕|`background`|`src/styles/scene-gear.css:126` `#e5b95c`；`src/styles/scene-gear.css:352` `rgba(229, 185, 92, 0.14)`|
|`.gear-mode-pill[aria-pressed="true"]` 〔常规〕|`color`|`src/styles/scene-gear.css:128` `#17140d`；`src/styles/scene-gear.css:354` `var(--sf-accent-gold)`|
|`.gear-stage` 〔常规〕|`gap`|`src/styles/scene-gear.css:13` `.38rem`；`src/styles/scene-gear.css:366` `8px`|
|`.hub-circle-seal` 〔常规〕|`height`|`src/styles/frame.css:497` `2.45rem`；`src/styles/wave1-polish.css:9` `36px`|
|`.hub-circle-seal` 〔常规〕|`width`|`src/styles/frame.css:496` `2.45rem`；`src/styles/wave1-polish.css:8` `36px`|
|`.hub-dantian-anchor` 〔常规〕|`top`|`src/styles/frame.css:540` `45%`；`src/styles/wave1-polish.css:15` `47%`|
|`.hub-fixed-dock button > small.is-boss` 〔常规〕|`color`|`src/styles/frame.css:1221` `var(--sf-accent-gold)`；`src/styles/wave1-polish.css:51` `#f48e79`|
|`.hub-gate-chip` 〔常规〕|`padding`|`src/styles/frame.css:564` `.24rem .72rem`；`src/styles/wave1-polish.css:25` `0 14px`|
|`.hub-mountain` `@media (max-width: 44rem)`|`padding-bottom`|`src/styles/frame.css:1231` `calc(3.8rem + env(safe-area-inset-bottom))`；`src/styles/wave1-polish.css:96` `calc(3.85rem + env(safe-area-inset-bottom))`|
|`.hub-quest-dock` 〔常规〕|`bottom`|`src/styles/frame.css:755` `max(1rem, calc(.7rem + env(safe-area-inset-bottom)))`；`src/styles/frame.css:1225` `5.4rem`；`src/styles/wave1-polish.css:37` `5.5rem`|
|`.hub-quest-dock` 〔常规〕|`display`|`src/styles/frame.css:1176` `inline-flex`；`src/styles/wave1-polish.css:38` `flex`|
|`.hub-quest-dock` 〔常规〕|`gap`|`src/styles/frame.css:1180` `.42rem`；`src/styles/wave1-polish.css:41` `8px`|
|`.hub-quest-dock` 〔常规〕|`max-width`|`src/styles/frame.css:758` `calc(100% - 1.5rem)`；`src/styles/wave1-polish.css:43` `min(34rem, calc(100vw - 24px))`|
|`.hub-travel-trigger` `@media (max-width: 44rem)`|`margin`|`src/styles/frame.css:1247` `.3rem .72rem .28rem 0`；`src/styles/wave1-polish.css:236` `0`|
|`.hub-travel-trigger` `@media (max-width: 44rem)`|`min-height`|`src/styles/frame.css:1247` `2.5rem`；`src/styles/wave1-polish.css:235` `38px`|
|`.ink-avg` 〔常规〕|`height`|`src/components/chronicle/InkAvgTheatre.css:8` `100vh`；`src/components/chronicle/InkAvgTheatre.css:8` `100dvh`|
|`.ink-avg .td-answered .story-theatre-actions button` 〔常规〕|`border-radius`|`src/components/modals/questLeaf.css:570` `6px`；`src/styles/afk-storybook.css:3838` `8px`|
|`.ink-avg .td-answered .story-theatre-actions button` 〔常规〕|`margin-top`|`src/components/modals/questLeaf.css:569` `0`；`src/styles/afk-storybook.css:3836` `10px`|
|`.ink-dialog` 〔常规〕|`max-height`|`src/styles/frame.css:68` `min(88dvh, 49rem)`；`src/styles/ink-theme.css:193` `90dvh`|
|`.ink-tag` 〔常规〕|`background`|`src/styles/ink-theme.css:123` `#6dc8b012`；`src/styles/mobile-craft.css:411` `linear-gradient(180deg, rgba(24, 46, 46, 0.78), rgba(14, 28, 30, …`|
|`.ink-tag-gold` 〔常规〕|`background`|`src/styles/ink-theme.css:130` `#dfb86b15`；`src/styles/mobile-craft.css:417` `linear-gradient(180deg, rgba(58, 44, 20, 0.85), rgba(32, 24, 12, …`|
|`.ink-tag-gold` 〔常规〕|`border-color`|`src/styles/ink-theme.css:130` `#d2ad665a`；`src/styles/mobile-craft.css:418` `rgba(232, 188, 102, 0.52)`|
|`.item-tile[data-rank='common'], .ui-slot[data-grade='common']` 〔常规〕|`--rim`|`src/styles/afk-storybook.css:822` `#b99e76`；`src/styles/mobile-craft.css:440` `#a49c8d`|
|`.item-tile[data-rank='epic'], .ui-slot[data-grade='epic']` 〔常规〕|`--rim`|`src/styles/afk-storybook.css:836` `#c588ff`；`src/styles/mobile-craft.css:455` `#bc86fc`|
|`.item-tile[data-rank='epic'], .ui-slot[data-grade='epic']` 〔常规〕|`box-shadow`|`src/styles/afk-storybook.css:837` `0 3px 0 #2e154d, inset 0 0 16px rgba(197, 136, 255, 0.32), inset …`；`src/styles/mobile-craft.css:457` `0 2px 0 #1f1230, inset 0 0 14px rgba(178, 124, 246, 0.22), inset …`|
|`.item-tile[data-rank='mythic'], .ui-slot[data-grade='mythic']` 〔常规〕|`--rim`|`src/styles/afk-storybook.css:845` `#ffd15c`；`src/styles/mobile-craft.css:466` `#f3c663`|
|`.item-tile[data-rank='mythic'], .ui-slot[data-grade='mythic']` 〔常规〕|`background`|`src/styles/afk-storybook.css:846` `radial-gradient(ellipse at 50% 32%, rgba(255, 209, 92, 0.4), tran…`；`src/styles/mobile-craft.css:468` `radial-gradient(ellipse at 50% 30%, rgba(245, 196, 86, 0.32), tra…`|
|`.item-tile[data-rank='mythic'], .ui-slot[data-grade='mythic']` 〔常规〕|`box-shadow`|`src/styles/afk-storybook.css:849` `0 3px 0 #593509, 0 0 14px rgba(255, 202, 74, 0.35), inset 0 1.5px…`；`src/styles/mobile-craft.css:471` `0 2px 0 #4e310c, inset 0 0 0 1px rgba(255, 224, 142, 0.34), inset…`|
|`.item-tile[data-rank='rare'], .ui-slot[data-grade='rare']` 〔常规〕|`--rim`|`src/styles/afk-storybook.css:827` `#4be2c8`；`src/styles/mobile-craft.css:445` `#5fd1c2`|
|`.item-tile[data-rank='rare'], .ui-slot[data-grade='rare']` 〔常规〕|`box-shadow`|`src/styles/afk-storybook.css:828` `0 3px 0 #0c332d, inset 0 0 14px rgba(75, 226, 200, 0.28), inset 0…`；`src/styles/mobile-craft.css:446` `0 2px 0 #0a2022, inset 0 0 0 1px rgba(95, 209, 194, 0.24), inset …`|
|`.market-mode-pill` 〔常规〕|`min-height`|`src/styles/scene-market.css:67` `2.05rem`；`src/styles/scene-market.css:1223` `36px`|
|`.nm-scene` 〔常规〕|`--nm-ink`|`src/components/panels/market/marketStage.css:3` `#0c171d`；`src/styles/afk-storybook.css:3095` `#241810`|
|`.rts-sandbox .rts-settings` 〔常规〕|`background`|`src/components/sect/sectRtsStage.css:337` `#0d1e1ef7`；`src/styles/frame.css:1257` `linear-gradient(145deg, var(--sf-bg-elevated), var(--sf-bg))`|
|`.rts-settings label` 〔常规〕|`min-height`|`src/components/sect/sectRtsSandbox.css:221` `36px`；`src/components/sect/sectRtsStage.css:340` `44px`|
|`.scene-back-btn` 〔常规〕|`min-height`|`src/styles/frame.css:869` `2rem`；`src/styles/wave1-polish.css:254` `36px`|
|`.scene-back-btn` 〔常规〕|`padding`|`src/styles/frame.css:870` `.22rem .66rem .22rem .5rem`；`src/styles/wave1-polish.css:256` `0 12px`|
|`.scene-info-btn` 〔常规〕|`height`|`src/styles/frame.css:918` `1.85rem`；`src/styles/wave1-polish.css:261` `36px`|
|`.scene-info-btn` 〔常规〕|`width`|`src/styles/frame.css:917` `1.85rem`；`src/styles/wave1-polish.css:260` `36px`|
|`.sect-foundation > .ink-glyph` 〔常规〕|`width`|`src/components/panels/sectPanel.css:1650` `min(48cqw,29cqh,12rem)`；`src/styles/scene-sect.css:4` `min(57cqw, 42cqh, 14rem)`|
|`.sect-foundation form` 〔常规〕|`gap`|`src/components/panels/sectPanel.css:1648` `.94rem`；`src/styles/scene-sect.css:5` `.52rem`|
|`.sect-foundation form` 〔常规〕|`width`|`src/components/panels/sectPanel.css:1648` `min(80cqw,19rem)`；`src/styles/scene-sect.css:5` `min(82cqw, 20rem)`|
|`.sheet-list > li` 〔常规〕|`background`|`src/styles/frame.css:99` `var(--sf-bg-elevated)`；`src/styles/mobile-craft.css:277` `linear-gradient(180deg, rgba(20, 27, 34, 0.88), rgba(12, 17, 23, …`|
|`.sheet-list > li` 〔常规〕|`border`|`src/styles/frame.css:99` `1px solid var(--sf-divider)`；`src/styles/mobile-craft.css:275` `1px solid rgba(229, 185, 92, 0.18)`|
|`.sheet-list > li` 〔常规〕|`border-radius`|`src/styles/frame.css:99` `.42rem`；`src/styles/mobile-craft.css:276` `6px`|
|`.sheet-list > li` 〔常规〕|`padding`|`src/styles/frame.css:99` `.45rem .55rem`；`src/styles/mobile-craft.css:274` `8px 10px`|
|`.sheet-metrics > div` 〔常规〕|`background`|`src/styles/frame.css:95` `var(--sf-bg-elevated)`；`src/styles/mobile-craft.css:263` `linear-gradient(180deg, rgba(14, 20, 27, 0.92), rgba(9, 13, 19, 0…`|
|`.sheet-metrics > div` 〔常规〕|`border`|`src/styles/frame.css:95` `1px solid var(--sf-divider)`；`src/styles/mobile-craft.css:261` `1px solid rgba(229, 185, 92, 0.22)`|
|`.sheet-metrics > div` 〔常规〕|`border-radius`|`src/styles/frame.css:95` `.37rem`；`src/styles/mobile-craft.css:262` `6px`|
|`.sheet-metrics > div` 〔常规〕|`padding`|`src/styles/frame.css:95` `.4rem .52rem`；`src/styles/mobile-craft.css:260` `7px 9px`|
|`.sheet-metrics dd` 〔常规〕|`color`|`src/styles/frame.css:97` `var(--sf-accent-gold)`；`src/styles/mobile-craft.css:269` `#fae1a2`|
|`.sheet-metrics dd` 〔常规〕|`font-weight`|`src/styles/frame.css:97` `650`；`src/styles/mobile-craft.css:268` `700`|
|`.singularity-stamp` 〔常规〕|`min-height`|`src/styles/scene-stamps.css:152` `1.78rem`；`src/styles/wave1-polish.css:267` `36px`|
|`.singularity-stamp` 〔常规〕|`padding`|`src/styles/scene-stamps.css:153` `.16rem .52rem .16rem .28rem`；`src/styles/wave1-polish.css:268` `0 10px`|
|`.talent-curated-btn` 〔常规〕|`min-height`|`src/styles/requirements.css:2` `1.78rem`；`src/styles/wave1-polish.css:279` `36px`|
|`.trial-battle .echo-head` 〔常规〕|`gap`|`src/components/panels/tower/trial.css:49` `1rem`；`src/components/relic/duel.css:133` `0.6rem`|
|`.ui-grid button.ui-slot, .item-tile` 〔常规〕|`--rim`|`src/styles/afk-storybook.css:808` `#c4a678`；`src/styles/mobile-craft.css:426` `#9f9888`|
|`.ui-grid button.ui-slot, .item-tile` 〔常规〕|`background`|`src/styles/afk-storybook.css:811` `radial-gradient(ellipse at 50% 34%, color-mix(in srgb, var(--rim)…`；`src/styles/mobile-craft.css:429` `radial-gradient(ellipse at 50% 34%, color-mix(in srgb, var(--rim)…`|
|`.ui-grid button.ui-slot, .item-tile` 〔常规〕|`border`|`src/styles/afk-storybook.css:810` `2px solid var(--rim)`；`src/styles/mobile-craft.css:428` `1.5px solid color-mix(in srgb, var(--rim) 44%, rgba(229, 185, 92,…`|
|`.ui-grid button.ui-slot, .item-tile` 〔常规〕|`border-radius`|`src/styles/afk-storybook.css:809` `11px`；`src/styles/mobile-craft.css:427` `7px !`|
|`.ui-grid button.ui-slot, .item-tile` 〔常规〕|`box-shadow`|`src/styles/afk-storybook.css:814` `0 3px 0 #1b1109, inset 0 1.5px 0 rgba(255, 248, 224, 0.28), inset…`；`src/styles/mobile-craft.css:432` `0 2px 0 rgba(6, 9, 14, 0.9), inset 0 1px 0 rgba(255, 246, 220, 0.…`|
|`.ui-price` 〔常规〕|`background`|`src/components/gameUi/game-ui.css:262` `rgba(20, 15, 8, 0.18)`；`src/styles/afk-storybook.css:417` `rgba(24, 14, 6, 0.24)`|
|`.ui-price` 〔常规〕|`font`|`src/components/gameUi/game-ui.css:259` `600 13px var(--font-ui)`；`src/styles/afk-storybook.css:416` `800 0.78rem/1.2 var(--font-ui)`|
|`.ui-price` 〔常规〕|`padding`|`src/components/gameUi/game-ui.css:263` `2px 7px`；`src/styles/afk-storybook.css:415` `2px 8px`|
|`.v5-shell .scene-stage` 〔常规〕|`padding`|`src/styles/frame.css:936` `.2rem clamp(.6rem, 2vw, 1.4rem) .4rem`；`src/styles/mobile-craft.css:73` `4px 10px 6px`|
|`.v5-shell .scene-stage` 〔常规〕|`width`|`src/styles/frame.css:934` `min(100%, 76rem)`；`src/styles/mobile-craft.css:72` `100%`|
|`.v5-shell .scene-tools` 〔常规〕|`background`|`src/styles/frame.css:942` `linear-gradient(0deg, rgba(7, 11, 16, .84), rgba(7, 11, 16, .45) …`；`src/styles/mobile-craft.css:79` `linear-gradient(180deg, rgba(16, 22, 29, 0.94), rgba(9, 13, 18, 0…`|
|`.v5-shell .scene-tools` 〔常规〕|`border-top`|`src/styles/frame.css:941` `1px solid rgba(218, 188, 126, .14)`；`src/styles/mobile-craft.css:78` `1px solid rgba(229, 185, 92, 0.22)`|
|`.v5-shell .scene-tools` 〔常规〕|`padding`|`src/styles/frame.css:940` `.42rem clamp(.6rem, 2vw, 1.4rem) max(.55rem, env(safe-area-inset-…`；`src/styles/mobile-craft.css:77` `7px 10px max(8px, env(safe-area-inset-bottom))`|
|`.vyl-sash b` `@media (max-width: 360px)`|`font-size`|`src/components/panels/cave/valleyBattle.css:207` `16px`；`src/components/panels/cave/valleyBattle.css:244` `14px`|
|`.wd-map` 〔常规〕|`font-family`|`src/components/panels/cave/Campaign.css:4` `var(--wfl-face)`；`src/styles/afk-storybook.css:3048` `var(--font-ui)`|
|`.wd-map .wd-map-btn` 〔常规〕|`background`|`src/components/panels/cave/Campaign.css:31` `linear-gradient(180deg, rgba(24, 32, 40, 0.92), rgba(14, 19, 25, …`；`src/styles/afk-storybook.css:3054` `linear-gradient(180deg, #4d3623, #302014)`|
|`.wd-map .wd-map-btn` 〔常规〕|`border`|`src/components/panels/cave/Campaign.css:30` `1px solid rgba(229, 185, 92, 0.3)`；`src/styles/afk-storybook.css:3052` `2px solid #c9984c`|
|`.wd-map .wd-map-btn` 〔常规〕|`border-radius`|`src/components/panels/cave/Campaign.css:30` `8px`；`src/styles/afk-storybook.css:3053` `11px`|
|`.wd-map .wd-map-btn` 〔常规〕|`box-shadow`|`src/components/panels/cave/Campaign.css:32` `inset 0 1px 0 rgba(255, 246, 224, 0.08), 0 3px 10px rgba(0, 0, 0,…`；`src/styles/afk-storybook.css:3057` `0 3px 0 #1c0f06`|
|`.wd-map .wd-map-btn` 〔常规〕|`color`|`src/components/panels/cave/Campaign.css:29` `#e4d8be`；`src/styles/afk-storybook.css:3055` `#fff3d6`|
|`.weapon-rack button` 〔常规〕|`background`|`src/styles/scene-gear.css:674` `linear-gradient(115deg,#51717b45,transparent)`；`src/styles/scene-gear.css:704` `none`|
|`.weapon-reading h3` 〔常规〕|`color`|`src/styles/scene-gear.css:665` `var(--sf-accent-gold)`；`src/styles/scene-gear.css:696` `var(--sf-fg)`|
|`.weapon-reading small` 〔常规〕|`color`|`src/styles/scene-gear.css:664` `var(--sf-accent-jade)`；`src/styles/scene-gear.css:697` `var(--sf-fg-secondary)`|
|`.weapon-reading small` 〔常规〕|`letter-spacing`|`src/styles/scene-gear.css:664` `.18em`；`src/styles/scene-gear.css:697` `.08em`|
|`.wish-trigger-pill` 〔常规〕|`min-height`|`src/styles/scene-market.css:28` `2rem`；`src/styles/scene-market.css:1227` `36px`|
|`.zz .edge-card` 〔常规〕|`background`|`src/components/relic/stage.css:538` `linear-gradient(110deg,#30685642,#17282719)`；`src/components/relic/stage.css:1017` `radial-gradient(ellipse at 50% 0%, rgba(229, 185, 92, 0.09), tran…`|
|`.zz .edge-card` 〔常规〕|`margin-block`|`src/components/relic/stage.css:536` `8px`；`src/components/relic/stage.css:1014` `6px 10px`|
|`.zz .edge-card li` 〔常规〕|`border-top`|`src/components/relic/stage.css:549` `2px solid #bdb19455`；`src/components/relic/stage.css:1034` `2px solid rgba(212, 204, 192, 0.22)`|
|`.zz .edge-card ol` 〔常规〕|`margin`|`src/components/relic/stage.css:544` `10px 0`；`src/components/relic/stage.css:1030` `8px 0`|
|`.zz .edge-card span` 〔常规〕|`color`|`src/components/relic/stage.css:552` `#deebde`；`src/components/relic/stage.css:1046` `var(--ink-soft)`|
|`.zz .edge-card span` 〔常规〕|`font-size`|`src/components/relic/stage.css:552` `14px`；`src/components/relic/stage.css:1045` `13px`|
|`.zz .horizon` 〔常规〕|`margin-block`|`src/components/relic/stage.css:315` `16px`；`src/components/relic/stage.css:800` `10px`|
|`.zz .stamp` 〔常规〕|`right`|`src/components/relic/stage.css:123` `12%`；`src/components/relic/stage.css:444` `5%`|
|`.zz .stamp` 〔常规〕|`top`|`src/components/relic/stage.css:124` `16%`；`src/components/relic/stage.css:443` `9%`|
|`.zz nav` `@media (max-width: 700px) and (orientation: portrait)`|`gap`|`src/components/relic/stage.css:169` `0`；`src/components/relic/stage.css:522` `2px`|
|`.zz nav button` `@media (max-width: 700px) and (orientation: portrait)`|`padding-inline`|`src/components/relic/stage.css:172` `0.58em`；`src/components/relic/stage.css:523` `4px`|
|`[data-tower-dream] button` 〔常规〕|`background`|`src/components/towerDream/dream.css:17` `#101c23ed`；`src/styles/afk-storybook.css:3171` `linear-gradient(180deg, #4c3522, #2f1f13)`|
|`[data-tower-dream] button` 〔常规〕|`border`|`src/components/towerDream/dream.css:16` `1px solid #eed29863`；`src/styles/afk-storybook.css:3169` `2px solid #c9984c`|
|`[data-tower-dream] button` 〔常规〕|`border-radius`|`src/components/towerDream/dream.css:18` `.25rem`；`src/styles/afk-storybook.css:3170` `11px`|
|`[data-tower-dream] button` 〔常规〕|`color`|`src/components/towerDream/dream.css:15` `#e6ddbf`；`src/styles/afk-storybook.css:3172` `#fff3d6`|
|`body` 〔常规〕|`min-height`|`src/styles/frame.css:4` `0`；`src/styles/ink-theme.css:80` `100vh`|
|`dialog.ad-stage` 〔常规〕|`background`|`src/components/panels/market/appraisal.css:9` `#070f13`；`src/styles/afk-storybook.css:3087` `#20150d`|
|`dialog.ink-dialog .ink-dialog-plaque` 〔常规〕|`background`|`src/styles/afk-storybook.css:478` `linear-gradient(180deg, #5d3a1e 0%, #3d2411 66%, #2c180b 100%)`；`src/styles/materials.css:22` `var(--texture-lacquer-wood), linear-gradient(145deg,#604025,#3523…`|
|`dialog.ink-dialog .ink-dialog-plaque` 〔常规〕|`box-shadow`|`src/styles/afk-storybook.css:479` `0 4px 0 #241308, 0 8px 16px rgba(0, 0, 0, 0.42), inset 0 1.5px 0 …`；`src/styles/materials.css:23` `var(--raised-edge)`|
|`dialog.ink-dialog[data-surface="paper"]` 〔常规〕|`background`|`src/styles/afk-storybook.css:3739` `var(--texture-xuan-paper), linear-gradient(160deg,#fff9eb,#f2e3c3…`；`src/styles/materials.css:19` `var(--texture-xuan-paper), linear-gradient(145deg,#fff9e9,#f6ecd7…`|
|`dialog.sd-desk` 〔常规〕|`background`|`src/components/swordDeck/desk.css:7` `#081417`；`src/styles/afk-storybook.css:3164` `#1d130b`|
|`html, body` 〔常规〕|`background-color`|`src/styles/afk-storybook.css:12` `#201812`；`src/styles/mobile-craft.css:32` `#060a0e`|
|`html, body` 〔常规〕|`background-image`|`src/styles/afk-storybook.css:13` `radial-gradient(ellipse at 50% 18%, rgba(235, 178, 92, 0.16), tra…`；`src/styles/mobile-craft.css:33` `radial-gradient(ellipse at 50% 24%, rgba(36, 62, 62, 0.24), trans…`|

### 5.2 字面筛查的未知项（不是删除建议）

取 src Rule 中 .类名，排除属性方括号/关键帧；与生产可达 TS/JS 非测试全文完整词（包括非 JSX、注释和查询）作差。3601 个不同类名中 506 个缺可达词；其中 105 个在未连通非测试代码中有词，另 401 个两侧均无词。静态变量拼接、SVG/HTML 或宿主挂类可能被漏，反之查询/注释可假命中；因此这不是逐状态 CSS coverage。

<details><summary>仅未连通代码有完整词（索引） 105</summary>

`bag-empty` `coffer-art-icon` `coffer-case` `coffer-close` `coffer-fill-track` `coffer-harvest` `coffer-head` `coffer-popover` `coffer-rates` `coffer-session` `coffer-smart-copy` `coffer-smart-cta` `coffer-toast` `coffer-trigger` `exchange-copy` `exchange-glyph` `exchange-list` `exchange-new-tag` `exchange-row` `exchange-title` `gacha-again-btn` `gacha-back-rune` `gacha-card` `gacha-card-back` `gacha-card-glyph` `gacha-card-name` `gacha-card-seals` `gacha-card-sub` `gacha-card-top` `gacha-inspect-bar` `gacha-inspect-head` `gacha-outcome-pill` `gacha-pillar` `gacha-rank-tag` `gacha-reveal-actions` `gacha-reveal-body` `gacha-reveal-footer` `gacha-reveal-summary` `gacha-scroll-grid` `gacha-seal-new` `gacha-seal-recall` `gacha-seal-refine` `gacha-seal-shard` `gacha-seal-starup` `gacha-seal-target` `gacha-seal-unseal` `hub-breakthrough-seal` `hub-ceremony-strip` `hub-corner-left` `hub-corner-right` `hub-dantian-anchor` `hub-dew-chip` `hub-fixed-dock` `hub-gate-pip` `hub-hero-bark` `hub-hud-top` `hub-landmark` `hub-landmark-name` `hub-landmarks` `hub-life-tag` `hub-quest-badge` `hub-quest-dock` `hub-rail-art` `hub-rail-sub` `hub-res-item` `hub-resources` `hub-right-rail` `hub-side-rail` `hub-starter-banner` `hub-temper-shockwave` `hub-travel-trigger` `hub-vignette` `is-boss` `is-epic` `is-mythic` `is-overflow` `is-ready-seal` `is-recall` `is-refine` `is-seal-gold` `is-shard` `is-smart-gold` `is-starup` `is-unseal` `mountain-history` `peak-workshop` `realm-name` `silk-actions` `silk-caption` `silk-draw` `silk-fine` `silk-fork` `silk-forms` `silk-map` `silk-note` `silk-pull` `silk-source` `silk-track` `skip-breath` `summit-watch` `up-current-bar` `up-current-info` `up-filter-bar` `up-rarity-pills` `up-search-input`

</details>

<details><summary>两侧均无完整词（索引） 401</summary>

`ad-fan` `ad-object` `ad-ranks` `afk-btn-forge` `afk-coach-actions` `afk-coach-payoff` `afk-cost-chip` `afk-cost-row` `afk-parchment-card` `afk-stat-pill` `afk-stat-strip` `alcove` `altar-orbit` `arena-affixes` `arena-boss` `arena-boss-banner` `arena-boss-meter` `arena-boss-name` `arena-entry-actions` `arena-entry-boons` `arena-entry-pressure` `arena-health` `arena-history-tag` `arena-next-pill` `arena-opening` `arena-row-history` `arena-row-rechallenge` `arena-treasure` `arena-ultimate` `armory-box` `armory-tools` `aspect-inscription` `auto-boon-seal` `battle-strip` `bazaar-arena` `bazaar-bonus-seal` `bazaar-card` `bazaar-card-copy` `bazaar-card-hit` `bazaar-card-meta` `bazaar-card-name` `bazaar-card-seal` `bazaar-discount-seal` `bazaar-dock` `bazaar-dock-actions` `bazaar-free-badge` `bazaar-glyph` `bazaar-glyph-wrap` `bazaar-lock-btn` `bazaar-origin-price` `bazaar-price-bar` `bazaar-reroll-btn` `bazaar-shelf` `bazaar-sold-overlay` `bazaar-sold-stamp` `blade-spirit` `cave-board-frame` `cave-dock-actions` `cave-grid-shell` `clone-orders` `clone-podium` `coffer-chest-bar` `coffer-claim` `coffer-count` `coffer-dot` `coffer-icon` `cols-3` `cols-4` `combat-prep-stack` `combat-stage` `curated-arch-badge` `curated-card-beam` `curated-card-desc` `curated-card-top` `curated-glyph` `curated-glyph-seal` `curated-kind-label` `curated-modal-body` `curated-modal-footer` `curated-modal-lead` `curated-pick-grid` `curated-rank-badge` `curated-stars-row` `curated-status-pill` `curated-wish-badge` `dantian-vessel` `dao-benefits` `dao-clue-meter` `dao-ladder-progress` `dao-ladder-rewards` `dao-reward-label` `dao-reward-tag` `dao-stele` `dao-tone-gold` `dao-tone-jade` `dao-tone-red` `dao-tone-violet` `edge-card` `gacha-altar-eyebrow` `gacha-altar-head` `gacha-altar-title` `gacha-arena` `gacha-currency-pill` `gacha-currency-switch` `gacha-dock` `gacha-meter-gold` `gacha-pity-card` `gacha-pity-grid` `gacha-pity-label` `gacha-up-altar` `gacha-up-copy` `gacha-up-empty` `gacha-up-glyph` `gacha-up-guarantee-pill` `gacha-up-head` `gacha-up-icon` `gacha-up-kind` `gacha-up-name` `gacha-up-pips` `gacha-up-progress` `gacha-up-rank` `gacha-up-slot` `gear-aura-strip` `gear-bulk-dissolve` `gear-combo-pill` `gear-five-slots` `gear-form-seal` `gear-library-bar` `gear-library-modes` `gear-loadout-zone` `gear-mode-pill` `gear-seat` `gear-seat-label` `gear-set-pill` `gear-slot-unlock-tag` `gear-stage` `gear-v6-rack` `gf-etch-page` `gf-rechoose` `gf-reserves` `gf-row` `gf-scene` `gf-tide` `gf-worn` `glossary-actions` `glossary-book-icon` `glossary-popover-body` `glossary-popover-header` `glossary-popover-inner` `glossary-popover-title` `glossary-section-label` `grade-seal` `guided-quote` `hall-actions` `hall-change` `hall-exchange` `hall-scroll` `hall-turn` `has-focus` `has-minor-relics` `hub-action-row` `hub-landmark-dot` `hub-seal-count` `hub-seal-stamp` `impact-caption` `impact-map` `ink-avg-box` `ink-avg-dialog` `ink-avg-text` `is-amber` `is-archived` `is-arena-glint` `is-auto` `is-cap` `is-centered` `is-danger` `is-disabled` `is-exceeded` `is-four` `is-generate` `is-guaranteed` `is-imminent` `is-ink` `is-just-bought` `is-law` `is-life-ready` `is-natal` `is-oddity` `is-parchment` `is-picked` `is-resonate` `is-ritual-flash` `is-school-special` `is-set` `is-shifted` `is-shrouded` `is-spirit` `is-star` `is-teaser` `is-todo` `is-two` `is-wish-match` `is-won` `is-wood` `kiln-reserves` `kit-depth` `letter-actions` `letter-garden` `loadout-rack` `market-mode-pill` `market-mode-switch` `market-stage` `market-topbar` `meridian-actions` `meridian-node` `meridian-sub-links` `moon-lattice` `moon-window` `offline-actions` `offline-chests` `offline-dawn` `offline-follow-ups` `offline-rewards` `offline-stat` `peak-cave` `peak-combat` `peak-gear` `portrait-wrap` `quest-block` `quest-card-hero` `rarity-epic` `rarity-mythic` `rarity-rare` `read-annals` `refining-affix-head` `relic-help` `resonance-strip` `return-chest-open` `return-chest-row` `return-chests` `return-delta` `return-delta-bar` `return-delta-before` `return-delta-block` `return-delta-gain` `return-delta-mark` `return-figures` `return-highlights` `return-ledger-chevron` `return-ledger-toggle` `return-secondary` `rts-balance-lead` `rts-balance-tail` `rts-intel-dismiss` `rts-node-rule` `rts-opening-bark` `rts-opening-fade` `rts-start-row` `rts-tier-hint` `run-choice` `run-choice-heading` `run-choices` `sage-echo-lock` `sb-gear-hero-card` `sb-gear-title-row` `sb-refining-swap-pill` `sb-rt-cost` `sb-rt-gain` `sb-rt-gold` `sb-rt-trigger` `sb-thunder-ring` `scene-intro-step-copy` `scene-seal` `scene-title` `scene-tool-row` `scene-top-bar` `school-duel-boost` `school-gate-card` `school-rank-scale` `sect-battle-note` `sect-battle-orders` `sect-chief-note` `sg-altar-card` `sg-banner` `sg-border-crimson` `sg-border-crimson-bright` `sg-border-gold` `sg-border-gold-bright` `sg-border-jade-white` `sg-border-venerable` `sg-border-violet` `sg-border-violet-bright` `sg-draw-btn` `sg-draw-row` `sg-mat-sheet-grid` `sg-mat-tile` `sg-pity-bar` `sg-pity-box` `sg-pity-row` `sg-pool-banner` `sg-pool-banner-scrim` `sg-reveal-card` `sg-reveal-grid` `sg-size-lg` `sg-size-md` `sg-size-sm` `sheet-card` `singularity-effect` `singularity-hero` `singularity-hero-copy` `singularity-hero-seal` `singularity-progress-bar` `singularity-progress-head` `singularity-req-label` `singularity-ritual-banner` `singularity-seal-chip` `singularity-seal-chip-head` `singularity-seal-chip-name` `singularity-seats-empty` `singularity-seats-head` `singularity-seats-panel` `singularity-seats-rule` `singularity-stamp-dots` `singularity-stamp-glyph` `singularity-stamp-text` `sky-house` `stage-head` `stage-jade-row` `stage-lore-line` `stage-meta` `stage-note` `stage-sub-actions` `stage-wallet` `stele-practice` `story-ch-pill` `story-chapter-card` `story-chapter-head` `story-chapter-strip` `story-choice-box` `story-choice-btn` `story-choice-grid` `story-choice-hint` `story-duel-mechanic` `story-epigraph` `story-goal-list` `story-goal-mark` `story-goal-right` `story-goal-title` `story-jump-btn` `story-lamp` `story-main-body` `story-side-check` `story-side-row` `story-subhead` `story-wick` `sword-dais` `tf-primary` `tf-stanza` `tower-canvas` `tower-custom-floor` `tower-entry-label` `tower-entry-seal` `tower-entry-section` `tower-entry-strip` `tower-event-card` `tower-event-choice` `tower-event-note` `tower-event-toggle` `tower-imprint-row` `tower-prep-notes` `tower-prep-notes-body` `tower-relic-section` `tower-report` `tower-rule-chip` `tower-script` `track-options` `v8-cap-badge` `v8-evo-head` `v8-gear-cta` `v8-milestone-hint` `v8-minimal-stage` `v8-progress-fill` `v8-progress-track` `v8-star-progress` `v8-star-row` `v8-stars` `v8-wallet-pill` `v9-pact-box` `votive` `vt-echo` `vt-tabs` `wd-map-best-wrap` `wd-map-tall` `wd-map-wide` `weapon-hall` `weapon-reading` `wish-label` `wish-strip` `wish-trigger-pill` `wm-beacon` `workshop-furnace-svg`

</details>

## 6. 复验与限制

在仓库根、冻结 SHA 运行。第一段只读 Git；第二段可还原所有逐声明/逐 CSS 边到临时 JSON，用明确的三种实际命中命名色复算；依赖只在临时目录。读屏、耗时和实际访问率均未从源码外推。

```sh
git rev-parse HEAD
git ls-files '*.css' | wc -l
git ls-files -z 'src/*.css' | xargs -0 wc -l | tail -1
git grep -hoiE '!([[:space:]]*)important\b' HEAD -- 'src/*.css' | wc -l
```

```sh
set -eu
D=$(mktemp -d)
npm install --prefix "$D" --ignore-scripts --no-audit --no-fund postcss@8.5.34 typescript@5.9.3 postcss-value-parser@4.2.0
cat > "$D/scan.cjs" <<'JS'
const fs=require('fs'),cp=require('child_process'),path=require('path').posix,ts=require('typescript'),pc=require('postcss'),vp=require('postcss-value-parser');
const files=cp.execFileSync('git',['ls-files','-z'],{maxBuffer:2e7}).toString().split('\0').filter(Boolean),tracked=new Set(files),styles=files.filter(f=>f.endsWith('.css')),edges={},decl=[],rules=[],stat={},cols=[],sz=[],rad=[];
const rt=x=>fs.readFileSync(x,'utf8'),edge=(f,ref,l,k)=>{if(!ref.startsWith('.'))return;let [w,q]=ref.split('?'),b=path.join(path.dirname(f),w),to=[b,...['.tsx','.ts','.mjs','.js','/index.ts','/index.tsx','/index.js'].map(x=>b+x)].find(x=>tracked.has(x));if(to)(edges[f]??=[]).push({to,l,k:['url','inline'].includes(q)?q:k})};
for(const f of files.filter(f=>f.startsWith('src/')&&/\.[mc]?[jt]sx?$/.test(f)&&!f.endsWith('.d.ts'))){
 const a=ts.createSourceFile(f,rt(f),ts.ScriptTarget.Latest,true);
 function go(n){const l=a.getLineAndCharacterOfPosition(n.getStart(a)).line+1;if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){if(n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier)&&!n.isTypeOnly&&!n.importClause?.isTypeOnly)edge(f,n.moduleSpecifier.text,l,'s');return}if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword){const x=n.arguments[0];if(x&&(ts.isStringLiteral(x)||ts.isNoSubstitutionTemplateLiteral(x)))edge(f,x.text,l,'d')}ts.forEachChild(n,go)}go(a)}
const fmt=t=>t.replace(/\s+/g,' ').replace(/\s*([(),/])\s*/g,'$1').replace(/(?<![\w-])(-?)0\.(?=\d)/g,'$1.').trim().toLowerCase();
const sizeWord=/^(?:[-+]?(?:\d+\.?\d*|\.\d+)(?:px|r?em|ch|ex|vw|vh|vmin|vmax|dvh|dvw|%|pt|cm|mm|in|pc|lh|rlh|cqw|cqh)|0|xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|larger|smaller)$/i;
for(const f of styles){const raw=rt(f),r=pc.parse(raw,{from:f});let im=0,rawIm=(raw.match(/!\s*important\b/ig)||[]).length,comm=[...raw.matchAll(/\/\*[\s\S]*?\*\//g)].reduce((n,c)=>n+(c[0].match(/!\s*important\b/ig)||[]).length,0);
 const ctx=n=>{let a=[];for(let z=n.type==='decl'&&n.parent.type==='rule'?n.parent.parent:n.parent;z;z=z.parent){if(z.type==='atrule')a.unshift('@'+z.name+' '+z.params);else if(z.type==='rule')a.unshift('ancestor('+z.selector+')')}return a.join(' > ')};
 r.walkAtRules('import',n=>{let x=n.params.match(/["']([^"']+)["']/)?.[1];if(x)edge(f,x,n.source.start.line,'s')});
 r.walkRules(n=>rules.push([f,n.source.start.line,n.selector,ctx(n)]));
 r.walkDecls(n=>{const l=n.source.start.line,p=n.prop,v=n.value; decl.push([f,l,p,v,n.parent.selector||'',!!n.important,ctx(n)]);im+=+!!n.important;
  const tree=vp(v),kw={transparent:'#00000000',black:'#000000',white:'#ffffff'},colorProp=/color|background|border|outline|fill|stroke|shadow|filter|mask|decoration|caret|column-rule|accent|scrollbar|^--/.test(p);
  const put=(hex,t,form,alpha)=>{let h=hex.replace('#','').toLowerCase();if(h.length<6)h=[...h].map(c=>c+c).join('');cols.push([f,l,p,h.slice(0,6),+(alpha??(h.length===8?parseInt(h.slice(6),16)/255:1)).toFixed(8),t,form])};
  tree.walk(t=>{const w=t.value.toLowerCase();if(t.type==='function'){if(w==='url')return false;if(/^rgba?$/.test(w)){let z=vp.stringify(t.nodes).trim().split(/\s*[,/]\s*|\s+/).filter(Boolean);if(![3,4].includes(z.length)||z.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)%?$/.test(x)))throw Error(f+':'+l+' nonliteral rgb');let hex=z.slice(0,3).map(x=>Math.max(0,Math.min(255,Math.round(parseFloat(x)*(x.endsWith('%')?2.55:1)))).toString(16).padStart(2,'0')).join('');put(hex,vp.stringify(t),w,z[3]?Math.max(0,Math.min(1,parseFloat(z[3])/(z[3].endsWith('%')?100:1))):1);return false}return}if(t.type!=='word')return;if(/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(w))put(w,w,'hex');else if(colorProp&&Object.hasOwn(kw,w))put(kw[w],w,'named')});
  if(p==='font-size')sz.push([f,l,p,fmt(v)]);else if(p==='font'){let z=tree.nodes.find(t=>(t.type==='function'&&['clamp','calc','min','max'].includes(t.value.toLowerCase()))||t.type==='word'&&sizeWord.test(t.value));if(z)sz.push([f,l,p,fmt(vp.stringify(z))]);else if(v!=='inherit')throw Error(f+':'+l+' font')}
  if(/^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/.test(p))rad.push([f,l,p,fmt(v)])
 });stat[f]={n:raw.split('\n').length-Number(raw.endsWith('\n')),bytes:Buffer.byteLength(raw),im,rawIm,comm}}
console.log(JSON.stringify({edges,decl,rules,stat,cols,sz,rad}));
JS
node "$D/scan.cjs" > "$D/data.json"
python3 - "$D/data.json" <<'PY'
import sys,json,re,colorsys,collections
from pathlib import Path
d=json.loads(Path(sys.argv[1]).read_text());m={f:v for f,v in d['stat'].items() if f.startswith('src/')}
c,s,r=([v for v in d[k] if v[0] in m] for k in ('cols','sz','rad'))
print('files,lines,bytes,important',len(m),*(sum(v[k] for v in m.values()) for k in ('n','bytes','im')))
print('color,RGBA,RGB',len(c),len({(x[3],x[4]) for x in c}),len({x[3] for x in c}),'size',len(s),len({x[3] for x in s}),'radius',len(r),len({x[3] for x in r}))
def bucket(v):
 h,s,b=colorsys.rgb_to_hsv(*(int(v[3][i:i+2],16)/255 for i in (0,2,4)));h*=360
 return next(i for i,t in enumerate((v[4]==0,s<.12,20<=h<65 and b>=.82 and s<=.32,8<=h<55 and b<=.55,126<=h<198 and b<=.55,198<=h<255 and b<=.58,h<20 or h>=340,h<65,h<126,h<198,h<255,True)) if t)
print('buckets',[sum(bucket(x)==i for x in c) for i in range(12)])
g=collections.defaultdict(set);fi=collections.defaultdict(set)
for f,l,p,v,sel,imp,ct in d['decl']:
 if f in m and sel and '@keyframes' not in ct:
  k=(re.sub(r'\s+',' ',sel).strip(),ct,p);g[k].add((v,imp));fi[k].add(f)
print('keys,diff,cross',len(g),sum(len(v)>1 for v in g.values()),sum(len(v)>1 and len(fi[k])>1 for k,v in g.items()))
def reach(mode):
 seen=set();css=[]
 def go(f):
  if f in seen:return
  seen.add(f)
  for t in d['edges'].get(f,[]):
   if t['k'] in mode:go(t['to'])
  if f.endswith('.css'):css.append(f)
 go('src/mount.tsx');return css
print('closures',[len(reach(m)) for m in ({'s'},{'s','d'},{'s','d','inline','url'})])
assert(len(m),sum(v['im'] for v in m.values()),len(c),len(s),len(r),len(g)) ==(120,448,11294,2861,1317,40233)
PY
```

构建证据复查：独立同 SHA 的 npm ci && npm run build 后读取 dist/index.html 的 link[rel=preload][as=style]、script#scene-hints；统计 dist/assets 下 *.css 数、sum(size_bytes)；对 mount-*.css 的 UTF-8 原始 bytes 使用 find(selector.encode())。这不等于所有 67 份文件均在用户的一次会话中下载。
