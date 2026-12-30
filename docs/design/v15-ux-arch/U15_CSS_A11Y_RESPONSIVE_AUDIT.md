# U1.5-4 · V15 响应式、局部滚动与暗色/纸色 WCAG AA 施工审计

适用：Wave 3 Antigravity 串行施工，承接 U1–U3 视觉与 U1.5-2 双端验收。基线 2ea90040f582d678c20778ad3f74ac8bfaed866d（生产源与 Wave 1 相同）。**Dot 2 仅只读 src，下文所有修法都不是正式产品已修改的代码。** 决策宪章优先：V22 硬切，抽卡只按方案 A，不复辟已删系统。S0=Wave 3 交付阻断，S1=首轮实玩前修，S2=边缘/视觉复查。不得靠隐藏内容、缩小目标或全局 overflow:hidden 伪造通过。

## 0. 结论

1. 先修纸色与漆木两类系统性问题而非单修 Lv78：选择键在悬停时继承了旧深底亮字/透明背景；背包六维标题直接把为暗幕调的色值印到浅纸；锁了但能点看条件的标签整体 opacity 降低，把决策信息一起压没。
2. 390 下要辨有意画布与意外裁切：1920 逻辑仙山、1120 山河地图、宗门 660px/200% 地图应保留局部拖滚。根横向溢出为零不能证明内容可达；必须点实物控件、量父级裁切与最后一项。
3. data-local-scroll 不只是滚动条装饰：useSpotlight 的目标定位只靠该 marker 并显式 focus({preventScroll:true})，漏 marker 会在裁切外得到焦点；nested marker 还需内到外逐层滚动。先修 3+1 钱包/域导航/地图，其他长列表同步处理。
4. 219 个 keyframes 全量查证，普通 CSS 有全局 !important 禁动兜底，无须 219 处重复代码。真正缺口是设备极静/清简未覆盖 AVG ::backdrop，以及某些动画关掉后没有静态表现；非 CSS 的 WAAPI/Canvas 动作须另测，结算逻辑 120Hz 不动。

## 1. 证据与范围

| 维度 | 全仓 AST 结果 |
|---|---:|
| src/styles/** + src/components/**/*.css | 116 CSS |
| 音频及 PWA 补充 | 3 CSS |
| PostCSS 规则 / color 声明 | 11,627 / 3,564（主域 11,590 / 3,555） |
| width/min-width/inline-size/flex/grid-template-columns 声明 | 2,611（主域 2,601） |
| 保守宽度候选（含已经安全约束的项） | 180 |
| overflow/overflow-x/overflow-y 含 auto/scroll | 135 条声明，并非 135 个节点 |
| JSX AST class/style/data 属性定位点（排除 test） | 4,937 |
| @keyframes 定义 / animation(-name) 声明 | 219 / 326 |
| 唯一 keyframe 名 / 无字面 CSS 引用 | 219 / 2 |

依据 WCAG 相对亮度 L=0.2126R+0.7152G+0.0722B；srgb ≤.04045 时除12.92，其余 ((s+.055)/1.055)^2.4；比值 (Lmax+.05)/(Lmin+.05)。玩家决策文字一律 ≥4.5:1；非文字状态形状、焦点环、可操作轮廓 ≥3:1。真正 disabled/纯装饰有 WCAG 例外，但能查未解锁条件的 button 并非 inactive，且锁定条件仍要读清。透明色必须按实际背板合成，渐变按字下位置，不以未覆盖的色停点当实机失败。

证据等级：**E** Chromium 源 CSS 隔离 DOM 夹具实测；**S** 源码+静态计算，非全游戏实测；**C** 对照/有意画布；**F** 候选修法在夹具额外注入，绝不代表产品已修。机器表 u15-css-audit.json 覆盖每份 CSS、180宽候选、135滚声明、219动画定义和消费引用、直接色值/渐变下探与实际像素对。其广义 JSX 匹配是任何复合选择器类的候选（机器表每条最多展示5例；完整扫描结果可复跑），不是最终节点命中；下面另做 26 组人工末端节点复核。完整附录可复跑。

## 2. 390px 响应式：保留正确的局部边界

| 优先/证据 | CSS 源；实际节点源 | 结论与修法 |
|---|---|---|
| S0 E/C | src/components/world/worldMap.css:163–178；src/components/world/WorldScroll.tsx:242–254 | 1120×566 最小本体有意横纵滚；保留画卷与坐标，给实际 wm-view 补 marker/region/键盘可达，不缩成小按钮或全页拖。 |
| S1 C | src/components/mountain/immortalMountain.css:5–29；src/components/mountain/ImmortalMountainMap.tsx:313–325 | 1920×1280 是逻辑画布，父 overflow:hidden，由 JS camera translate3d/scale 控制。保留原坐标，验真实建筑中心、拖缩及重置；不因固定宽误判失败。 |
| S1 E/C | src/components/panels/sectPanel.css:7–22,608–615,1818–1839；src/components/panels/SectPanel.tsx:272–293 | 660/680px、移动全图200% 是可吸附地图双页，sect-map-stage 已有 marker。保持不裁断远点名字/触点，横滚只能发生在此。 |
| S1 E/S | src/components/panels/sectPanel.css:1405–1413,1525–1528,1568,1803–1808；src/components/panels/SectPanel.tsx:273–279 | 中列 minmax(18rem,28rem) 后级已有 ≤760px :has 移动两列规则，390未证明横向故障。若将来桌面侧栏宽<760，应用容器规则；长门名与说明须换行、动作可见。 |
| S1 E/S | src/styles/scene-talents.css:28–34,175–184,455,473–491；src/components/panels/TalentsPanel.tsx:409–415、src/components/panels/star/ChartCompass.tsx:113、src/components/visuals/StarChart.tsx:35–36,75–76 | 星盘/星轮 min-width:310px、--disk:clamp(310px,...), armillary-frame clip。390和320夹具实际槽宽足够；如果200%字/嵌套栏把内径降到310以下，星轮右缘会被裁，根宽仍正常。选择专属局部滚（保留310和44px目标）或 min-inline-size:min(310px,100%) 并测星位碰撞，不能只裁切。 |
| S1 E/C | src/components/panels/meridian/MeridianTrial.css:88,285–304；src/components/panels/meridian/MeridianTrial.tsx:31,169–170、src/components/panels/meridian/TrialSession.tsx:89 | 桌面392px最小右列，≤790 已转一列；正确响应式负对照。将来嵌入窄侧栏用容器规则，不强改业务。 |
| S1 S/C | src/components/swordDeck/SpotlightCoach.css:32,64,66–70,79；src/components/swordDeck/SpotlightCoach.tsx:33–40,113–135,201–209 | 370px弹文实际 JS room.width=viewport−24 并写 maxWidth（390≤366）。保留 JS 找位，初始 CSS max-width:calc(100dvw - 24px) 可消测量前闪；长文200%和短横屏检查退出/按钮 ≥44。 |
| S1 S | src/components/gameUi/GameSlotGrid.tsx:29–34 + src/components/gameUi/game-ui.css:873–900；src/components/panels/tower/TowerPreparation.tsx:465 | 动态 repeat(columns,minmax(44px,1fr)) 不只静态 px。真 rail 局部滚，普通格保持44触点再断行，最后一格必须可达、长名完整。 |
| S0 E/S | src/components/shell/fiveDomains.css:100–107,391–398,404–418,448–477；src/components/shell/DomainTopHud.tsx:80、src/components/panels/ArmoryDomainHub.tsx:97,140、src/components/panels/CultivationHub.tsx:133 | 钱包/域页签/器阵 nowrap 横滚，U1压到3+1后钱包不应藏币。真正多项轨道明确局部滚/min-inline-size:0/scroll-padding:8px/子按钮flex:0 0 auto；不要 blanket 让整个舞台滚。 |
| S1 S | src/styles/ink-theme.css:628；src/App.tsx:994 | save-warning nowrap fixed：当前短文并非390已溢出。失败恢复是关键入口，长文/字号时 max-inline-size:calc(100% - safe gaps) + 换行，44目标且底部不遮挡，不删除恢复。 |
| S2 C | src/styles/landscapes.css:78–94、src/styles/mobile-craft.css:756–758；src/components/hub/CloudSeat.tsx:28,44–60、src/components/hub/HubMountain.tsx:472 | 540–680px石布景在 aria-hidden/overflow:hidden 的 MountainAir 旧仙山内。U4 已识别 HubMountain 不再生产挂载；CloudSeat 仍由 CultivationHub 使用，不得一起删；先证无活节点再清样式。 |
| S2 C | src/components/panels/arenaInk.css:13–16、src/styles/scene-meridian.css:503 | 桌面≥950的24rem与短横屏332px非390竖屏故障；另验844×390。 |

### 实测布局（原 CSS、同结构夹具；实际有效舞台宽度以表为准）

| 视口 | 夹具 | 节点 | client W×H | scroll W×H | 根client/scroll W | marker | 中心命中（全画布可不命中） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390×844 | world | .wm-view | 390×718 | 1120×718 | 390/390 | False | True |
| 390×844 | world | .wm-paper | 1120×718 | 1120×718 | 390/390 | False | False |
| 390×844 | sect | .sect-atlas-head | 374×53 | 374×96 | 390/390 | False | True |
| 390×844 | sect | .sect-map-stage | 374×691 | 748×691 | 390/390 | True | True |
| 390×844 | sect | .sect-panorama | 59×42 | 59×42 | 390/390 | False | True |
| 390×844 | star | .armillary-frame | 382×426 | 382×426 | 390/390 | False | True |
| 390×844 | star | .armillary-dial | 382×382 | 382×382 | 390/390 | False | True |
| 390×844 | star | #dial | 44×44 | 44×44 | 390/390 | False | True |
| 390×844 | star | .sky-scroll | 382×331 | 382×458 | 390/390 | True | True |
| 390×844 | meridian | .mtr-shelf | 367×771 | 367×771 | 390/390 | False | True |
| 1280×800 | world | .wm-view | 452×708 | 1120×708 | 1280/1280 | False | True |
| 1280×800 | world | .wm-paper | 1120×708 | 1120×708 | 1280/1280 | False | False |
| 1280×800 | sect | .sect-atlas-head | 417×123 | 417×137 | 1280/1280 | False | True |
| 1280×800 | sect | .sect-map-stage | 417×577 | 680×577 | 1280/1280 | True | True |
| 1280×800 | sect | .sect-panorama | 62×42 | 62×42 | 1280/1280 | False | True |
| 1280×800 | star | .armillary-frame | 444×432 | 444×432 | 1280/1280 | False | True |
| 1280×800 | star | .armillary-dial | 388×388 | 388×388 | 1280/1280 | False | True |
| 1280×800 | star | #dial | 44×44 | 44×44 | 1280/1280 | False | True |
| 1280×800 | star | .sky-scroll | 444×273 | 444×458 | 1280/1280 | True | True |
| 1280×800 | meridian | .mtr-shelf | 1140×700 | 1140×700 | 1280/1280 | False | True |
| 320×568 | world | .wm-view | 320×442 | 1120×566 | 320/320 | False | True |
| 320×568 | world | .wm-paper | 1120×566 | 1120×566 | 320/320 | False | False |
| 320×568 | sect | .sect-atlas-head | 304×53 | 304×53 | 320/320 | False | True |
| 320×568 | sect | .sect-map-stage | 304×415 | 608×530 | 320/320 | True | True |
| 320×568 | sect | .sect-panorama | 59×42 | 59×42 | 320/320 | False | True |
| 320×568 | star | .armillary-frame | 312×354 | 312×354 | 320/320 | False | True |
| 320×568 | star | .armillary-dial | 310×310 | 310×310 | 320/320 | False | True |
| 320×568 | star | #dial | 44×44 | 44×44 | 320/320 | False | True |
| 320×568 | star | .sky-scroll | 312×265 | 312×458 | 320/320 | True | False |
| 320×568 | meridian | .mtr-shelf | 301×495 | 301×495 | 320/320 | False | True |

R1 已发现夹具错误省略 is-five-domain/v5-stage 导致个别纵向 stage 为0，且透明字过渡未即时停导致非 hover 色样污染。**R1 宽度与污染色样全部排除**；R2改成真实壳类且测色先禁过渡、保留物理 1×DPR。源 CSS 自身可能将1280桌面场限制在窄舞台；报告 clientWidth 而非把外视口宽等同舞台宽。夹具只保留相关 DOM/属性与合成长名和远点，不是挂载完整 React/Store 游戏。根/局部宽、中心命中、scroll 行为及色样分别保存。对照中地图局部 scrollWidth 远大于 clientWidth 是正确结果。

## 3. 真正滚动元素与焦点递进

src/styles/frame.css:3,22,47 的根/场景 overflow:clip 是正确的一屏结构；6–10 的 marker 规则仅色和滚条，并不创建滚动。src/components/layout/useSpotlight.ts:7–16,50–59 取最近标记定位后 focus(preventScroll:true)。下列是末端节点确定缺 marker 或内外滚动层待收口，不把条件未触发或短内容当当前实机故障。

| 编号 | 序 | 实际规则（声明行） | 末端 JSX/源 | 节点 | 说明/施工 |
| --- | --- | --- | --- | --- | --- |
| 01 | S0 | src/components/shell/fiveDomains.css:105 | src/components/shell/DomainTopHud.tsx:80 | fd-hud-resources | 水平钱包行；祖先没有本地滚动标记。U1 3+1重构后保留标记与弱网/长数读数。 |
| 02 | S0 | src/components/shell/fiveDomains.css:396 | src/components/panels/CultivationHub.tsx:133; src/components/panels/ArmoryDomainHub.tsx:97 | fd-subnav-tabs | 器阵/修行选项组。 |
| 03 | S0 | src/components/shell/fiveDomains.css:456 | src/components/panels/ArmoryDomainHub.tsx:140,235 | fd-gear-subbar | 页签行；235 状态文字优先换行，不新增可滚层。 |
| 04 | S0 | src/components/world/worldMap.css:165 | src/components/world/WorldScroll.tsx:242 | wm-view | 有意双轴真地图，保留拖动和触摸；只补标记/键盘可达性。 |
| 05 | S1 | src/components/gameUi/game-ui.css:895 | src/components/gameUi/GameSlotGrid.tsx:29-34; src/components/panels/tower/TowerPreparation.tsx:465 | gf-kit .ui-grid | 共用 Grid 渲染器配 opt-in local-scroll 或该入口传递属性；不要让全部 tile-grid 变滚动。 |
| 06 | S1 | src/components/gameUi/game-ui.css:1249 | src/components/layout/DaoLadderSheet.tsx:167 | dao-stele-rail | 阶碑多级横栏。 |
| 07 | S1 | src/components/layout/dispatch.css:1 | src/components/layout/JadeDispatch.tsx:10 | jade-dispatch-history | 最近20条传书可滚历史，不截尾。 |
| 08 | S1 | src/components/panels/market/appraisalV3.css:64 | src/components/panels/market/AppraisalTrade.tsx:149 | ad-pocket | 鬼市 V3 可滚法宝格；检查内层 MagicSeats，不重复纵滚。 |
| 09 | S1 | src/components/panels/prestige/SkyStage.css:13 | src/components/panels/AscensionScene.tsx:101 | sky-gate | 短窗九霄仙门含正文和主动作，补标记。 |
| 10 | S1 | src/components/panels/sectPanel.css:625 | src/components/layout/SceneUi.tsx:164 | scene-tools | 仅宗门存在 vein-map 的移动页工具栏可横滚，按 variant 或 explicit opt-in。 |
| 11 | S1 | src/components/panels/sectPanel.css:1636 | src/components/layout/SceneUi.tsx:163; src/components/panels/SectPanel.tsx:258 | scene-stage | 仅宗门未开山表单区域，避免全局 scene-stage 自动滚。 |
| 12 | S1 | src/components/panels/sectPanel.css:1794 | src/components/sect/sectDisclosureView.tsx:84 | sect-spot section | 聚光教学正文；短屏+放大文字才形成长滚动。 |
| 13 | S1 | src/components/panels/star/starGuardians.css:28 | src/components/panels/TalentsPanel.tsx:378 | star-top-tabs | 星宫页签横排；方案 A 落地后仅保留批准入口。 |
| 14 | S1 | src/components/panels/star/starGuardians.css:863 | src/components/panels/star/StarCallAltar.tsx:248 | sg-gacha-showcase | 请星展示正文，留主按钮。 |
| 15 | S1 | src/components/panels/star/starGuardians.css:1740 | src/components/panels/star/StarCallRevealModal.tsx:367 | sg-cinema-cards | 10抽结果按移动2列，必须能滚到底部最后一项。 |
| 16 | S1 | src/components/panels/tower/exploration/exploration.css:27 | src/components/panels/tower/exploration/InkScrolls.tsx:198 | xe-tabs | 五境卷签导航滚动。 |
| 17 | S1 | src/components/panels/tower/exploration/exploration.css:298 | src/components/panels/tower/exploration/InkScrolls.tsx:217 | xe-coda | 探索卷尾正文，保持后果可达。 |
| 18 | S1 | src/components/sect/sectRtsSandbox.css:213 | src/components/sect/SectRtsStage.tsx:1772 | rts-settings | 长设定抽屉本地滚。 |
| 19 | S1 | src/components/sect/sectRtsSandbox.css:453 | src/components/sect/SectRtsStage.tsx:1582 | rts-result-card | 长战后纸面本地滚。 |
| 20 | S1 | src/components/swordDeck/BattleStage.css:501 | src/components/swordDeck/BattleStage.tsx:188 | wj-stage | 短横屏才有纵滚，保留 SpotlightCoach.tsx:118-123 的专用滚动处理。 |
| 21 | S1 | src/components/world/worldPanels.css:324 | src/components/combat/DuelStage.tsx:309 | duel-result-card | 只在 school/arena 的场景限定下生效；已核实际 DuelStage DOM。 |
| 22 | S1 | src/styles/gear-redesign.css:79 | src/components/panels/GearPanel.tsx:435-438 | gear-tech-slots | gb-library 双层；外层标记433，内层真实滚才补。 |
| 23 | S1 | src/styles/scene-arena.css:26 | src/components/panels/ArenaPanel.tsx:571-572 | arena-focus-card | 外层 overflow:auto + 已标记内层 arena-invitation-scroll；若外层非滚则 clip；否则补。 |
| 24 | S1 | src/styles/scene-laws.css:176,186 | src/components/panels/LawsPanel.tsx:161 | law-stage | 小容器下整个 stage 纵滚，内层 law-leaf 166 已标记；祖先链需逐层露出。 |
| 25 | S1 | src/styles/scene-talents.css:500 | src/components/layout/SceneUi.tsx:140 | scene-status | 640以下星道横条；仅真实滚动时标记。 |
| 26 | S2 | src/components/chronicle/InkAvgTheatre.css:213 | src/components/chronicle/InkAvgTheatre.tsx:256 | ink-avg-warning | 错误段无限长/放大字时可滚；尽量全文换行，若仍限制高度给本地滚。 |

正确负对照：src/components/modals/InkDialog.tsx:71 ↔ frame.css:72；src/components/panels/SectPanel.tsx:281 ↔ sectPanel.css:11；src/components/modals/QuestScrollSheet.tsx:276,333 ↔ questLeaf.css:147,655；src/components/panels/market/AppraisalTrade.tsx:189 匿名子 div 已有 marker（appraisalRooms.css:223，只搜父class会误判）；AppraisalSeats.tsx:47 / AppraisalTable.tsx:175（同目录）有 marker；src/components/panels/meridian/MeridianTrial.tsx:169；src/components/panels/GearPanel.tsx:433,474,481,501；src/components/panels/star/StarGuardianRoster.tsx:98；src/components/chronicle/InkAvgTheatre.tsx:249,259；src/components/modals/DaoBodySheet.tsx:356（scene-ledgers.css:1535 实际子 div）。外 dialog 的 ink-theme.css:198 overflow:auto 被 frame.css:68 clip 覆盖，正确滚区为 InkDialog.tsx:71。mtr-opening 是载入短语（MeridianTrial.tsx:193），不需另造列表。旧 HubMountain.tsx:496,758 和 GatheringCoffer.tsx:157、旧 TargetPicker.tsx:79 相关滚动候选应先走 U4 清理闭环，而非恢复旧UI。未匹配生产 JSX 的 gear-stage / gear-loadout-zone / tf-stanza / tower-report / zz section / armory-box / tower-event / tower-entry-strip / weapon-reading / weapon-rack / glossary-popover-body / story-chapter-strip / bazaar-arena / gacha-arena 仅静态风险表，查动态拼接和真实引用，保护现存结算。

施工（Wave 3 Antigravity 独占 UI）：
- 给真实 overflow 盒加 data-local-scroll 及必要 min-height:0;min-width:0;overscroll-behavior:contain。纯读历史可 tabIndex=0，已有可聚焦子项的不新增无意义 Tab；不要全局 marker=overflow:auto，避免嵌套抢滚和 Canvas 争触。
- 延续 InkDialog.tsx:20–35,39–57,71 的顶层退出/焦点归还；标题/关闭/唯一确定在滚区外可达。嵌套返回只退一层。
- useSpotlight.ts:7–16,50–59 只取最近祖先，内外都滚时须从实际目标向上逐个 marker，按 overflow:auto/scroll 的实际可滚轴校 rect，每层滚后重测；offsetWidth 非0不证明没被裁。没找到真实目标不自动点购买，沿现有诚实提示（77–85）回来源。只在玩家另按确认时扣款。
- 隔离夹具的远点同坐标有/无 marker 对照：实际 closest 无结果→0；加 marker 复制源 reveal 算法→624px（390地图）/234px（390合成长器阵栏）。根仍零横滚；这是定位机制实证，**不声称当前某 QuestRoute 已实际命中该远点**。
- 验收 390/1280/320/844×390+200%字、长名/大数：滚动末项、触摸横滑、键盘 Tab/方向、esc归还。每个当前主动作中心 elementFromPoint 属于自身，≥44×44（地图远点先滚至可见）；逐层断言裁切、局部 scrollTop/Left、全页宽是否无滚，禁止文字被裁却算通过。

## 4. WCAG AA：纸、漆、动态色与状态

| 优先/证据 | 精确源位点 | 问题与施工 |
|---|---|---|
| S0 E | src/components/relic/InvestmentReading.tsx:46–71,120–124、src/components/relic/investment.css:9–16、src/components/gameUi/JadePopover.tsx:8–23 → src/components/modals/InkDialog.tsx:39–44,64–71；src/components/gameUi/game-ui.css:345–366、src/styles/afk-storybook.css:3729–3740 | 选中 #fff2cf/#155448=7.877，hover selector(0,3,1)赢过(0,2,1)，#f7e2b3/rgba(229,185,92,.1)叠宣纸。实际1.05/1.06；交换 lazy CSS 顺序正常色也变5.46。修 paper+组件状态显式覆盖，normal/hover/focus均稳定；不改真实报价数值。和U3一致。 |
| S0 E | src/components/modals/QuestScrollSheet.tsx:246,525–528；src/components/gameUi/game-ui.css:345–373,541 | ui-tiles 追踪项选中约1.04，未选hover约1.05，通用玉简 hover 同源。若 U1 削去旧追踪入口则同时清 CSS；若保留新入口用纸色深正文/不透明选中色且选中不只靠颜色。其它 JadePopover 按实际 children 分类，TowerPreparation.tsx:125–131（src/components/panels/tower/）、DaoLadderSheet.tsx:297–307（src/components/layout/）。不可全局覆盖内嵌 lacquer 子纸。 |
| S0 E/C | src/components/visuals/SixAttrRadar.tsx:13–20；src/components/modals/DaoBodySheet.tsx:320,552–579；src/styles/scene-ledgers.css:263–289,292–319；src/styles/afk-storybook.css:532–534 | 动态六维色在纸上 h3 内联绕过语义变量，六色1.40–1.95；而 strong 已有较高 specificity 纸色规则，实测数字14.118（负对照，不能说六维数字全坏）。雷达装饰原亮色保留，h3改语义深色 token；数字保留高对比，选中边线深青/形状，禁直接亮色继承回正文。 |
| S0 E | src/components/shell/fiveDomains.css:289–292,428–431,486–488,919–923,968–971；src/components/shell/FiveDomainDock.tsx:100–115,125–132；src/components/panels/ArmoryDomainHub.tsx:111–126,147–165；src/components/world/WorldDomainHub.tsx:138–176 | 仍有 onClick 查看进度，不是 disabled 例外。星宫/器阵/底栏/世界标签真实2.41/3.14/2.66/3.84；去整体opacity .58/.52/.48/.68，光影只施于装饰图，保留虚线、锁形和条件字；focus环不能随父opacity变暗。 |
| S1 E | src/components/panels/star/starGuardians.css:1575–1587,1632–1636；src/components/panels/star/StarCallRevealModal.tsx:299–321 | rank/new渐变亮端文字3.54/4.04。建议 rank底 #8a2a20→#8a490b、new底 #125945→#1a6958，原亮文字与稀有印边保持。读得清且不增加抽卡B入口。 |
| S1 S | src/components/playerLoop/playerLoop.css:125–138、src/components/playerLoop/StarterGuardianModal.tsx:106–113（实际路径须按方案A，showcase不算真实抽取）；src/components/panels/tower/grandTowerUi.css:576–598、src/components/panels/tower/GrandTowerWidgets.tsx:240–243；活入口 src/components/panels/CombatPanel.tsx:453 与 src/components/modals/DaoBodySheet.tsx:411 | 同源首礼和长生匣白字亮渐变端点：金档2.524、青档4.431、朱档4.381。深底 #86510e/#146653/#9a2a21 或深墨+金青朱边，身份文字保留。保护原结算/实物/已领语义。 |
| S1 E/C | src/components/panels/star/starGuardians.css:259–278、src/components/panels/star/StarGuardianRoster.tsx:156–164 | 空护道席自身实际背景 rgba(12,18,28,.78) 而非纯 #352318；前景 #8b8477 夹具5.026达标。勿把所有灰字误判。 |
| S1 E/S/C | src/data/starGuardians.ts:79–90；src/components/panels/star/StarCallAltar.tsx:264、src/components/panels/star/StarCallRevealModal.tsx:313,389,411、src/components/playerLoop/StarterGuardianModal.tsx:127；starGuardians.css:926–937,1840–1847 | 尊者内联 #f26a5b 实际深色chip 6.345达标；天庭、影宗、五域、散修、尊者都按实际背板测，移到纸面不可继续用亮色。阵营色可保持Canvas数据，UI字单列语义token。 |
| S1 S | src/components/panels/market/marketStage.css:349；src/components/gameUi/game-ui.css:232；src/components/worldBoss/worldBoss.css:700；src/components/towerControls/controls.css:108,189 | 成交/红CTA/热键的渐变端点候选低于4.5，真实文字落点/交互状态待验；深衬背/清晰形状，危险不只颜色。其它渐变逐行见机器色表。 |
| S2 S/C | src/components/layout/retreatCase.css:59,66,71,76；src/components/panels/meridian/MeridianJournal.tsx:173–175,192–195 / MeridianJournal.css:229,259,270；src/styles/scene-stamps.css:467–470,548–560 + src/components/layout/RetreatActions.tsx:283–310 | 同色退关圆点无文字、真正 disabled 有 AA 例外，透明色假设不代表真实失败。InkSheet 中箭头已有深色后级覆盖，不能只看旧 CSS 值报故障。旧 hub-starter-banner/coffer-close/bazaar-price-bar 不为删去的旧入口做新UI。 |

### 实测：原状态与建议 CSS 非生产注入同条件对比

| 视口 | 对象 | 原始实测：状态:比值 | 候选 CSS 夹具复验 | 证据 |
| --- | --- | --- | --- | --- |
| 390×844 | #lv78 | normal:7.8768,hover:1.0537,focus:7.8768 | normal:7.8768,hover:7.8768,focus:7.8768 | E/F |
| 390×844 | #lv61 | normal:8.9462,hover:8.9462,focus:8.9462 | 未注入/无需 | E/C |
| 390×844 | #lockedstar | normal:2.4074,focus:2.4074 | normal:10.2785 | E/F |
| 390×844 | #lockedgear | normal:3.1407,focus:3.1407 | normal:9.4005 | E/F |
| 390×844 | #docklocked | normal:2.6649 | normal:9.796 | E/F |
| 390×844 | #worlddesc | normal:4.8818 | normal:9.0294 | E/F |
| 390×844 | #worldtag | normal:3.8368 | normal:6.492 | E/F |
| 390×844 | #rank | normal:3.5393 | normal:7.0951 | E/F |
| 390×844 | #new | normal:4.0398 | normal:6.8912 | E/F |
| 390×844 | #emptyslot | normal:5.0262 | 未注入/无需 | E/C |
| 390×844 | #faction | normal:6.3451 | 未注入/无需 | E/C |
| 390×844（lazy逆序） | #lv78 | normal:5.4571,hover:1.0537,focus:5.4571 | normal:7.8768,hover:7.8768,focus:7.8768 | E/F |
| 390×844（lazy逆序） | #lv61 | normal:8.9462,hover:8.9462,focus:8.9462 | 未注入/无需 | E/C |
| 1280×800 | #lv78 | normal:7.8768,hover:1.0632,focus:7.8768 | normal:7.8768,hover:7.8768,focus:7.8768 | E/F |
| 1280×800 | #lv61 | normal:8.9462,hover:8.9462,focus:8.9462 | 未注入/无需 | E/C |
| 1280×800 | #lockedstar | normal:2.4074,focus:2.4074 | normal:10.2785 | E/F |
| 1280×800 | #lockedgear | normal:3.1407,focus:3.1407 | normal:9.4005 | E/F |
| 1280×800 | #docklocked | normal:2.6649 | normal:9.796 | E/F |
| 1280×800 | #worlddesc | normal:4.8717 | normal:9.0294 | E/F |
| 1280×800 | #worldtag | normal:3.8475 | normal:6.492 | E/F |
| 1280×800 | #rank | normal:3.5393 | normal:7.0951 | E/F |
| 1280×800 | #new | normal:4.0398 | normal:6.8912 | E/F |
| 1280×800 | #emptyslot | normal:5.0262 | 未注入/无需 | E/C |
| 1280×800 | #faction | normal:6.3451 | 未注入/无需 | E/C |
| 1280×800（lazy逆序） | #lv78 | normal:5.4753,hover:1.0632,focus:5.4753 | normal:7.8768,hover:7.8768,focus:7.8768 | E/F |
| 1280×800（lazy逆序） | #lv61 | normal:8.9462,hover:8.9462,focus:8.9462 | 未注入/无需 | E/C |
| 390×844 | 道体·qiPower #7de3c8 | h3=1.4607；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | 道体·physique #8fd9a8 | h3=1.5801；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | 道体·swordDao #9cd2f5 | h3=1.5445；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | 道体·spiritSense #f3d184 | h3=1.4022；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | 道体·fortune #f0b96e | h3=1.6851；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | 道体·karmaBane #cfa3f7 | h3=1.9543；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 390×844 | #track0 | normal:1.0379,hover:1.0379,focus:1.0379 | 未注入；改paper token | E |
| 390×844 | #track1 | normal:5.4571,hover:1.0537,focus:5.4571 | 未注入；改paper token | E |
| 1280×800 | 道体·qiPower #7de3c8 | h3=1.4607；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | 道体·physique #8fd9a8 | h3=1.5801；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | 道体·swordDao #9cd2f5 | h3=1.5445；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | 道体·spiritSense #f3d184 | h3=1.4022；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | 道体·fortune #f0b96e | h3=1.6851；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | 道体·karmaBane #cfa3f7 | h3=1.9543；数字=14.1183 | h3拟深墨，未单独复测；数字原已通过 | E/C |
| 1280×800 | #track0 | normal:1.0482,hover:1.0482,focus:1.0482 | 未注入；改paper token | E |
| 1280×800 | #track1 | normal:5.4813,hover:1.0638,focus:5.4813 | 未注入；改paper token | E |

Chromium 147.0.7727.0（外部临时 @sparticuz/chromium@147.0.2；原锁Chrome145 CDN下载403，实际147如实标注；sha256 bf7d8699042e0e1768ee136c19cf666371f74a39c8b6cfb246d15b3aa18c30ce）。+ Python Playwright 1.62.0/Pillow。原 CSS Tailwind preflight+ink-theme+game-shell import 顺序，场景独立附加样式；不把所有异步 CSS 同时拼入。按实际字域20/50/80%三点：关闭测色过渡并透明字取得实际背板，在同节点内等色3×3探针合成前景（含父 opacity），以像素 RGB 计算WCAG；不是拿抗锯齿像素假装前景。上下文/选择态/hover/focus-visible保存在JSON。三样点并非全梯度最坏点，实体真机、图像复杂背景及完整产品状态须合拢后复验。390视口用可悬停指针特意测移动sticky:hover，不能等同真触屏。

U3兼容 scoped 具体 CSS（只为 Wave3 建议）：
    dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button[aria-pressed="true"] {background:#155448;color:#fff2cf;border-color:#927247;}
    dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button[aria-pressed="false"] {background:#e9d9b7;color:#492e15;}
    dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button:focus-visible {outline:3px solid #955017;outline-offset:2px;}
选择状态除深青底应有文本/形状。壳层 .fd-subtab-btn.is-locked,.fd-gear-pill.is-locked,.fd-dock-btn.is-locked,.fd-world-card.is-locked {opacity:1;color:#d4bf9b;} 及虚线/锁印；装饰图继续dim。纸色六维正文优先替换 TSX 内联 meta.color 为 var(--sf-fg)，而非改变数据色；strong 保持实际覆盖。.ui-tiles 若保留，按 paper scope 定义两态等价深墨字及实底，不用 blanket !important 覆盖嵌套深底；试验状态必须明确焦点轮廓。

### 静态低对比候选（全部，同规则 literal/色停点解析）

直接 literal 评估 507 组，其中任一假设底色 <4.5 共 169 组；字面渐变端点评估 250 组，其中 <4.5 共 25 组。

| 证据 | CSS文字行 | 选择器 | 字色 | 背色/端点 | 对比（漆/纸或端点） | 类型 |
| --- | --- | --- | --- | --- | --- | --- |
| S | src/components/layout/retreatCase.css:59 | .retreat-case-dot | #91e5c4 | #91e5c4 | 1.0/1.0 | 同规则不透明 |
| S | src/components/layout/retreatCase.css:66 | .retreat-case-dot[data-tone="urgent"] | #f48e79 | #f48e79 | 1.0/1.0 | 同规则不透明 |
| S | src/components/layout/retreatCase.css:71 | .retreat-case-dot[data-tone="gold"] | #f6cd86 | #f6cd86 | 1.0/1.0 | 同规则不透明 |
| S | src/components/layout/retreatCase.css:76 | .retreat-case-dot[data-tone="violet"] | #c49bff | #c49bff | 1.0/1.0 | 同规则不透明 |
| S | src/components/artifacts/artifacts.css:624 | .rg-progress-seal | #ffe499 | rgba(240, 190, 82, 0.16) | 8.2743/1.0011 | 底色假设 |
| S | src/styles/ink-theme.css:124 | .ink-tag | #cdf0e0 | #6dc8b012 | 10.7193/1.006 | 底色假设 |
| S | src/components/panels/tower/grandTowerUi.css:252 | .gt-demon-btn.is-gold | #fde68a | rgba(229, 185, 92, 0.16) | 8.4269/1.0102 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:885 | .wb-hud-mode-tag.is-kill | #ffc2b8 | rgba(229, 77, 63, 0.22) | 7.4343/1.0111 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:277 | .wb-close-btn | #f7ecd2 | rgba(255, 255, 255, 0.08) | 9.9891/1.014 | 底色假设 |
| S | src/components/artifacts/artifacts.css:673 | .rg-seal-stamp | #ffe399 | rgba(240, 190, 82, 0.14) | 8.6333/1.0155 | 底色假设 |
| S | src/components/swordDeck/KeywordTip.css:21 | button.wj-keyword[data-sword-keyword]:is(:focus-visible, [aria-expanded=true]) | #ffdf9e | #ca9b371c | 9.6025/1.0156 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:268 | .wb-seal-counter | #ffe399 | rgba(240, 190, 82, 0.22) | 7.0835/1.0156 | 底色假设 |
| S | src/components/gameUi/game-ui.css:960 | .ui-ceremony-head strong.ui-seal.is-retreat | #b7cad8 | rgba(58, 76, 94, 0.22) | 8.0457/1.0159 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:173 | .pl-rec-pill | #ffe8a3 | rgba(245, 205, 112, 0.2) | 7.4254/1.0196 | 底色假设 |
| S | src/components/panels/tower/towerFlow.css:131 | .tf-bottleneck-head span | #ffe09c | #e5b95c26 | 8.4077/1.0231 | 底色假设 |
| S | src/styles/scene-alchemy.css:281 | .fire-choice button:hover:not([aria-pressed=true]) | #f4e6cc | rgba(229, 185, 92, 0.06) | 10.7006/1.0235 | 底色假设 |
| S | src/components/modals/questLeaf.css:362 | .story-act-pill.is-new | #ffe2a4 | rgba(229, 185, 92, 0.22) | 7.2204/1.0252 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:879 | .wb-hud-mode-tag.is-raid | #ffe08a | rgba(240, 190, 82, 0.18) | 7.6281/1.0257 | 底色假设 |
| S | src/styles/mobile-craft.css:823 | .v5-shell .hub-quest-badge | #ffe3a3 | rgba(246, 205, 134, 0.16) | 7.9769/1.0261 | 底色假设 |
| S | src/styles/scene-combat.css:183 | .tower-entry-seal.is-auto[aria-pressed="true"] | #b7f3d5 | rgba(145, 229, 196, 0.14) | 8.5418/1.0281 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1002 | .wb-bars-broken-seal | #ffe69b | rgba(240, 190, 82, 0.2) | 7.5987/1.0286 | 底色假设 |
| S | src/components/panels/tower/towerThreshold.css:61 | .vt-mortal-barrier-btn | #fde9be | rgba(242, 198, 126, 0.16) | 8.4895/1.031 | 底色假设 |
| S | src/components/swordDeck/SwordTutorial.css:72 | .sd-tutor-tools button:hover | #ffde97 | #9c925228 | 9.0979/1.0322 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:1629 | .sg-splash-new | #ffe89e | rgba(245, 195, 86, 0.2) | 7.5902/1.0338 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:956 | .sg-gacha-owned-tag | #9ff7e5 | rgba(79, 209, 197, 0.18) | 8.3703/1.0366 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:1815 | .sg-talisman-tag | #ffe8a3 | rgba(245, 201, 103, 0.24) | 6.745/1.0379 | 底色假设 |
| S | src/components/gameUi/game-ui.css:366 | .ui-tiles button:hover, button.ui-info.ui-info:hover, .ui-jade button:not(.ui-action):hover | #f7e2b3 | rgba(229, 185, 92, 0.1) | 9.4698/1.0395 | 底色假设 |
| S | src/components/modals/questLeaf.css:176 | .quest-chapter-rail.ui-tabs button[aria-pressed='true'] | #f7dfa5 | rgba(229, 185, 92, 0.16) | 8.0226/1.0398 | 底色假设 |
| S | src/styles/scene-codex.css:20 | .codex-volume-pill[aria-pressed="true"] | #fae09a | rgba(229, 185, 92, .14) | 8.4823/1.0398 | 底色假设 |
| S | src/styles/afk-storybook.css:427 | button.ui-action[data-tone='gold'] .ui-price | #3d1f04 | rgba(88, 46, 6, 0.16) | 1.0429/9.6891 | 底色假设 |
| S | src/styles/scene-meridian.css:285 | .inner-books [data-guide=breakthrough][data-ready=true] .inner-break-badge | #2b1c08 | rgba(25, 16, 6, 0.2) | 1.0463/9.1569 | 底色假设 |
| S | src/components/relic/stage.css:1002 | .zz .stage-sub-actions button:hover | #f7e1b0 | rgba(229, 185, 92, 0.1) | 9.3937/1.048 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:51 | .pl-skip-btn | #fff4d8 | rgba(255, 255, 255, 0.1) | 10.037/1.0545 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1473 | .ui-smart-cta em | #ffecbd | rgba(244, 206, 118, 0.2) | 7.6937/1.0569 | 底色假设 |
| S | src/components/hub/gatheringCoffer.css:271 | .coffer-smart-cta em | #ffecbd | rgba(244, 206, 118, 0.2) | 7.6937/1.0569 | 底色假设 |
| S | src/components/shell/fiveDomains.css:258 | .fd-dock-btn:hover:not(.is-locked) | #fff2d0 | rgba(255, 224, 158, 0.08) | 10.8634/1.0617 | 底色假设 |
| S | src/components/artifacts/artifacts.css:281 | .art-counter-pill | #fff4d6 | rgba(255, 245, 222, 0.08) | 10.8128/1.0639 | 底色假设 |
| S | src/styles/scene-cave.css:214 | .cave-tools button[data-cave-tool]:is(:hover,:focus-visible) | #f7dfa6 | rgba(229, 185, 92, 0.1) | 9.2264/1.067 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:899 | .wb-hud-timer | #fff5dc | rgba(255, 244, 214, 0.12) | 9.6428/1.072 | 底色假设 |
| S | src/styles/scene-codex.css:18 | .codex-volume-pill:hover | #ebe4d5 | rgba(235, 228, 213, .06) | 10.1035/1.074 | 底色假设 |
| S | src/styles/scene-workshops.css:218 | .workshop-note | #f6dca0 | rgba(229, 185, 92, 0.14) | 8.2045/1.075 | 底色假设 |
| S | src/components/shell/fiveDomains.css:96 | .fd-realm-btn .fd-life-pill | #ffd97d | rgba(238, 193, 101, 0.2) | 6.8528/1.0764 | 底色假设 |
| S | src/components/glossary/glossaryPopover.css:73 | .ink-leaf button:hover | #ffdda1 | #eac48516 | 9.4198/1.0799 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:663 | .pl-horizon-anchor | #ffe394 | rgba(255, 245, 222, 0.08) | 9.4045/1.0807 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:943 | .wb-hud-retreat | #f2e4c7 | rgba(255, 255, 255, 0.08) | 9.3266/1.086 | 底色假设 |
| S | src/components/panels/tower/grandTowerUi.css:716 | .gt-milestone-pill | #f6d98c | rgba(229, 185, 92, 0.18) | 7.2554/1.0869 | 底色假设 |
| S | src/components/panels/market/marketHall.css:236 | .hall-stamp | #f6b2a6 | rgba(140, 32, 26, 0.28) | 7.5741/1.087 | 底色假设 |
| S | src/components/relic/stage.css:773 | .zz .stage-note | #f5dca0 | rgba(229, 185, 92, 0.12) | 8.5752/1.087 | 底色假设 |
| S | src/components/chronicle/chronicle.css:43 | .cs-reader button:not(:disabled):hover | #f8dfad | #ecc4780d | 10.2657/1.0896 | 底色假设 |
| S | src/components/shell/fiveDomains.css:964 | .fd-world-card-tag | #ffd87e | rgba(238, 189, 92, 0.16) | 7.5849/1.0935 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1405 | .dao-proof-go | #f6dca0 | rgba(229, 185, 92, 0.1) | 8.9983/1.094 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:474 | .wb-mechanic-chip | #ffefc1 | rgba(240, 190, 82, 0.18) | 8.6061/1.1 | 底色假设 |
| S | src/components/panels/tower/towerThreshold.css:6 | .vt-discipline .vt-forms button[aria-disabled=true] .vt-mark | #738c90 | #0b171f80 | 4.6952/1.1002 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:1623 | .sg-splash-role | #f0e2c6 | rgba(255, 245, 222, 0.12) | 8.1572/1.1019 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:615 | .wb-ms-chip.is-reached | #fff2c6 | rgba(245, 205, 112, 0.2) | 8.0446/1.1046 | 底色假设 |
| S | src/components/chronicle/TiandaoCabinet.css:33 | .td-cabinet .td-note | #b4e9d5 | #79ad920e | 10.1594/1.107 | 底色假设 |
| S | src/components/panels/market/appraisalRooms.css:124 | .ad-ranks b[data-set=true] | #f3d18d | #724b2838 | 8.904/1.1094 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:204 | .sg-pool-tab[aria-selected="true"] | #faf1dc | rgba(229, 185, 92, 0.14) | 9.7848/1.1094 | 底色假设 |
| S | src/components/panels/alchemyCraft.css:172 | .kiln-ledger .kiln-seal | #f6b0a4 | rgba(168, 42, 34, 0.2) | 7.3854/1.1172 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:491 | .pl-ticket-capsule | #fff2cc | rgba(240, 190, 82, 0.16) | 9.2664/1.1186 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:306 | .sg-filter-pill[aria-pressed="true"] | #faf0d7 | rgba(229, 185, 92, 0.18) | 8.8224/1.1187 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:404 | .sg-detail-tabs button[aria-selected="true"] | #faf0d7 | rgba(229, 185, 92, 0.18) | 8.8224/1.1187 | 底色假设 |
| S | src/components/world/worldMap.css:380 | .wm-actions [data-world-hall] | #c6dacf | #567d7317 | 9.3277/1.1294 | 底色假设 |
| S | src/styles/ink-theme.css:130 | .ink-tag-gold | #f2d9a5 | #dfb86b15 | 9.1324/1.1318 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:443 | .pl-routine-count | #fff2c6 | rgba(240, 190, 82, 0.2) | 8.3674/1.1326 | 底色假设 |
| S | src/styles/scene-stamps.css:192 | .singularity-stamp.is-ready .singularity-stamp-glyph | #fff0c4 | rgba(229, 185, 92, .22) | 8.0203/1.1388 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1074 | .ui-loot.ui-loot-defeat header strong.ui-seal | #c2d4e2 | rgba(54, 72, 92, 0.24) | 8.9541/1.1401 | 底色假设 |
| S | src/styles/ink-theme.css:254 | .ink-action | #f5d992 | #e5b95c12 | 9.3413/1.1402 | 底色假设 |
| S | src/components/relic/stage.css:677 | .zz .worn-strip button[aria-pressed='true'] | #f4d794 | rgba(229, 185, 92, 0.1) | 8.6139/1.1428 | 底色假设 |
| S | src/components/chronicle/TiandaoCabinet.css:39 | .td-cabinet .td-note[role=alert] | #ffc7b3 | #b7552416 | 9.2105/1.1446 | 底色假设 |
| S | src/components/chronicle/TiandaoCabinet.css:82 | .td-cabinet .td-volume button | #f4d89e | #cfb16b0e | 9.7121/1.147 | 底色假设 |
| S | src/styles/ink-theme.css:132 | .ink-tag-danger | #ffc0b8 | #e5534b21 | 8.1972/1.1486 | 底色假设 |
| S | src/styles/ink-theme.css:131 | .ink-tag-violet | #e4cbf5 | #ba8ee821 | 8.1078/1.1506 | 底色假设 |
| S | src/components/relic/stage.css:599 | .armory-tools button.ink-action:hover | #f3d799 | rgba(229, 185, 92, 0.08) | 9.009/1.1531 | 底色假设 |
| S | src/components/relic/stage.css:29 | .zz button:hover, .zz button[aria-pressed='true'], .zz [role='status'] | #96e1c8 | #34605245 | 8.3612/1.1565 | 底色假设 |
| S | src/styles/wave2-scenes.css:31 | .scene-tools .ink-action[aria-pressed="true"] | #91e5c4 | rgba(110, 196, 168, 0.14) | 7.7606/1.1643 | 底色假设 |
| S | src/styles/scene-stamps.css:230 | .singularity-stamp.is-active.is-secondary .singularity-stamp-glyph | #0b1817 | rgba(11, 24, 23, .16) | 1.1672/11.0985 | 底色假设 |
| S | src/components/shell/fiveDomains.css:565 | .fd-suppression-jump | #fff1bf | rgba(236, 176, 67, 0.24) | 7.8154/1.1695 | 底色假设 |
| S | src/components/panels/daoPaths.css:34 | .dao-roots button, .dao-roots button:disabled | #f0e8da | #76522724 | 11.1569/1.1753 | 底色假设 |
| S | src/components/modals/curated.css:32 | .pick-warning | #f6b2a6 | rgba(168, 42, 34, 0.16) | 7.69/1.176 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:905 | .wb-hud-timer.is-urgent | #ffd0c9 | rgba(229, 77, 63, 0.28) | 7.5771/1.1772 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:902 | .pl-cap-badge.is-ink .pl-cap-seal | #ebd9b8 | rgba(255, 240, 206, 0.14) | 7.1322/1.1878 | 底色假设 |
| S | src/styles/scene-duel.css:495 | .duel-skill-btn.is-ult.is-ready .duel-keycap | #17140d | rgba(23, 20, 13, .14) | 1.1888/11.7336 | 底色假设 |
| S | src/components/modals/questLeaf.css:356 | .story-act-pill | #93e4ca | rgba(111, 216, 180, 0.14) | 7.5009/1.1895 | 底色假设 |
| S | src/components/panels/tower/grandTowerUi.css:100 | .gt-horizon-badge | #f2cf7e | rgba(229, 185, 92, 0.16) | 6.9974/1.1921 | 底色假设 |
| S | src/styles/scene-stamps.css:217 | .singularity-stamp.is-active.is-primary .singularity-stamp-glyph | #16120b | rgba(23, 18, 11, .16) | 1.1976/11.3677 | 底色假设 |
| S | src/styles/scene-combat.css:176 | .tower-entry-seal[aria-pressed="true"] | #f6cd86 | rgba(229, 185, 92, 0.14) | 7.3308/1.2032 | 底色假设 |
| S | src/styles/wave1-polish.css:248 | .gear-filter-pill[aria-pressed="true"], .wish-sheet-pills .wish-pill[aria-pressed="true"] | #f6cd86 | rgba(229, 185, 92, 0.14) | 7.3308/1.2032 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1058 | .wb-capsule.is-frenzy | #f2e1ff | rgba(181, 124, 246, 0.28) | 7.7129/1.2081 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1076 | .wb-capsule.is-starcore.is-ready | #fff6cf | rgba(245, 194, 107, 0.34) | 5.9399/1.2107 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:942 | .sg-gacha-role-tag | #e5d8bc | rgba(255, 245, 220, 0.12) | 7.4031/1.2142 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:349 | .sg-rank-badge | #f4cc74 | rgba(229, 185, 92, 0.16) | 6.8646/1.2152 | 底色假设 |
| S | src/styles/scene-meridian.css:88 | .inner-realm-name em | #8fe2cb | rgba(111, 220, 200, 0.12) | 7.6457/1.2294 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:1001 | .pl-showcase-tab | #e6d5b8 | rgba(255, 255, 255, 0.06) | 8.6781/1.2401 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1031 | .ui-edict-card header strong | #7ee3cc | rgba(111, 220, 200, 0.12) | 7.5566/1.2439 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1052 | .wb-capsule.is-vulnerable | #d4fff4 | rgba(76, 212, 190, 0.3) | 7.2181/1.2594 | 底色假设 |
| S | src/styles/ink-theme.css:93 | .ink-seal | #f8b4b0 | rgba(229, 83, 75, 0.14) | 7.2819/1.2598 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1325 | .dao-reward-tag | #7fe2ca | rgba(111, 220, 200, 0.1) | 7.8535/1.2637 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1046 | .wb-capsule.is-shield | #ffdcd0 | rgba(217, 87, 59, 0.28) | 8.1949/1.2651 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:516 | .sg-mat-chip | #dcd4c3 | rgba(255, 255, 255, 0.06) | 8.484/1.2685 | 底色假设 |
| S | src/components/panels/tower/grandTowerUi.css:741 | .gt-milestone-toast-close | #dfd3b8 | rgba(255, 255, 255, 0.04) | 8.9628/1.2734 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:494 | .wb-history-seal | #e2d2b4 | rgba(255, 240, 206, 0.14) | 6.6434/1.2752 | 底色假设 |
| S | src/components/panels/meridian/MeridianTrial.css:234 | .mtr-techniques button:disabled | #a5b7b2 | #10242762 | 7.4255/1.2779 | 底色假设 |
| S | src/components/modals/SaveModal.css:41 | [data-sheet="shell:save"] .ink-dialog-heading p | #ffbf9e | #712a234f | 8.4857/1.2821 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:182 | .wb-ticket-hint | #dfcaa4 | rgba(240, 190, 82, 0.16) | 6.4592/1.2825 | 底色假设 |
| S | src/components/glossary/glossaryPopover.css:54 | .ink-leaf .glossary-status | #abdbc8 | #8eeacd12 | 8.2807/1.2859 | 底色假设 |
| S | src/components/panels/towerStage.css:265 | .vt-scroll :is(.vt-tabs,.vt-dose,.vt-posts,.vt-map) button[aria-pressed=true] | #f4dfad | #5c4e2f3d | 9.9724/1.2877 | 底色假设 |
| S | src/components/panels/prestige/ferry-ritual.css:74 | .ferry-rite [role="alert"] | #ffcca2 | #68351a47 | 9.2531/1.2976 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1218 | .wb-report-stamp.is-muted | #dfd2bc | rgba(255, 255, 255, 0.14) | 6.4458/1.3003 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1064 | .wb-capsule.is-pillars | #ffebd2 | rgba(232, 106, 58, 0.28) | 8.4228/1.3292 | 底色假设 |
| S | src/components/panels/meridian/MeridianJournal.css:259 | .mj-book .mj-act:disabled | #8c7860 | rgba(235, 221, 192, 0.58) | 1.3409/3.332 | 底色假设 |
| S | src/components/shell/fiveDomains.css:970 | .fd-world-card.is-locked .fd-world-card-tag | #c2b093 | rgba(120, 106, 86, 0.22) | 5.7096/1.3771 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:553 | .wb-mantra-bar | #fff1dc | rgba(168, 43, 32, 0.2) | 11.9299/1.4461 | 底色假设 |
| S | src/components/modals/SaveModal.css:16 | .ink-action.save-destructive | #f3ac9b | #e881731a | 6.7335/1.4775 | 底色假设 |
| S | src/styles/scene-stamps.css:112 | .empty-slot | #dbc18c | #101d235c | 9.0962/1.4804 | 底色假设 |
| S | src/components/panels/market/appraisal.css:233 | .ad-spell-empty i | #a5beafb5 | #0b1d1978 | 4.8384/1.5107 | 底色假设 |
| S | src/components/panels/market/marketHall.css:63 | .hall-ferry span | #ffe3d4 | rgba(168, 42, 34, 0.28) | 10.3065/1.5108 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1037 | .ui-edict-card.is-retreat header strong | #f39c90 | rgba(229, 83, 75, 0.14) | 5.9764/1.535 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1070 | .wb-capsule.is-starcore | #e0f6ff | rgba(62, 123, 182, 0.32) | 9.4813/1.5357 | 底色假设 |
| S | src/components/panels/meridian/MeridianJournal.css:270 | .mj-act span | #6b4316 | rgba(140, 92, 34, 0.14) | 1.5386/6.1279 | 底色假设 |
| S | src/styles/afk-storybook.css:2732 | .sb-dao-tier-pill | #6b4316 | rgba(138, 92, 34, 0.14) | 1.5404/6.1241 | 底色假设 |
| S | src/styles/scene-market.css:1331 | .bazaar-price-bar.is-short | rgba(178, 168, 150, 0.44) | rgba(11, 17, 22, 0.62) | 2.4865/1.5482 | 底色假设 |
| S | src/styles/scene-meridian.css:194 | .inner-jump-seal | #f47b70 | rgba(168, 42, 34, 0.22) | 4.9445/1.5926 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:606 | .wb-ms-chip | #cbbba0 | rgba(255, 255, 255, 0.05) | 6.8531/1.6176 | 底色假设 |
| S | src/components/gameUi/game-ui.css:273 | button.ui-action[data-tone='crimson'] .ui-price | #fce2c8 | rgba(0, 0, 0, 0.24) | 13.4451/1.6651 | 底色假设 |
| S | src/components/gameUi/game-ui.css:950 | .ui-ceremony-head strong.ui-seal | #f37469 | rgba(168, 42, 34, 0.18) | 4.819/1.793 | 底色假设 |
| S | src/styles/scene-stamps.css:102 | .sheet-inscription | #ead3f5 | #3e2e4c65 | 10.0656/1.8089 | 底色假设 |
| S | src/components/panels/meridian/MeridianJournal.css:355 | .mj-testimony h4 span | #6b5237 | rgba(138, 96, 42, 0.14) | 1.8125/5.1979 | 底色假设 |
| S | src/components/gameUi/game-ui.css:1299 | .dao-track-pill.is-tracked | #7ee4cd | rgba(30, 62, 58, 0.45) | 9.0044/1.8367 | 底色假设 |
| S | src/components/panels/towerStage.css:177 | .vt-stances button | #b4c4bd | #0f22267a | 8.7324/1.9045 | 底色假设 |
| S | src/components/panels/meridian/MeridianJournal.css:359 | .mj-testimony li[data-signed='true'] h4 span | #116647 | rgba(20, 110, 78, 0.16) | 1.9423/4.7465 | 底色假设 |
| S | src/components/gameUi/game-ui.css:470 | .ui-loot header strong.ui-seal | #f06d63 | rgba(168, 42, 34, 0.16) | 4.5947/1.9682 | 底色假设 |
| S | src/styles/afk-storybook.css:432 | .ui-price[data-short='true'] | #b41e16 | rgba(176, 26, 18, 0.22) | 1.9968/3.9279 | 底色假设 |
| S | src/components/panels/caveCraft.css:24 | .cave-craft-rail .cave-home-action:disabled | #a9bdb3 | rgba(14, 20, 25, 0.5) | 8.5529/2.0002 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:1134 | .wb-hud-banner | #fff2c6 | rgba(120, 68, 22, 0.42) | 10.4234/2.079 | 底色假设 |
| S | src/styles/scene-meridian.css:281 | .inner-break-badge | #d9d0bd | rgba(12, 16, 22, 0.42) | 11.0217/2.0886 | 底色假设 |
| S | src/components/panels/market/appraisal.css:27 | .ad-stage .ad-taps button:disabled | #dac398 | #081a147a | 9.6824/2.1258 | 底色假设 |
| S | src/styles/afk-storybook.css:422 | button.ui-action[data-tone='gem'] .ui-price | #fffae9 | rgba(5, 47, 37, 0.34) | 14.5051/2.251 | 底色假设 |
| S | src/components/panels/prestige/PrestigeSpotlight.css:134 | .ferry-fateful button[aria-pressed=true] | #fff6d8 | #6048237a | 10.7348/2.4341 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:621 | .wb-ms-chip.is-claimed | #d7fff4 | rgba(20, 102, 82, 0.52) | 9.7495/2.4945 | 底色假设 |
| S | src/components/shell/fiveDomains.css:413 | .fd-subtab-btn | #d6bf97 | rgba(20, 13, 8, 0.55) | 9.801/2.6789 | 底色假设 |
| S | src/styles/afk-storybook.css:1139 | .app-shell.v5-shell .hub-quest-badge | #ffffff | rgba(10, 56, 76, 0.42) | 14.3047/2.6997 | 底色假设 |
| S | src/components/gameUi/game-ui.css:778 | .gf-kit [data-tower='auto'][aria-pressed='true'] | #82e6d4 | rgba(34, 66, 64, 0.62) | 8.5092/2.7207 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:1029 | .sg-featured-avatar.is-active | #fff6de | rgba(110, 68, 20, 0.56) | 10.1773/2.8756 | 底色假设 |
| S | src/components/playerLoop/playerLoop.css:511 | .pl-horizon-quick-btn | #d7fff4 | rgba(20, 82, 68, 0.55) | 10.9657/2.9482 | 底色假设 |
| S | src/components/relic/stage.css:1221 | .zz .v8-transfer-toggle | #b7eedc | rgba(24, 52, 47, 0.56) | 11.0545/2.9858 | 底色假设 |
| S | src/components/gameUi/game-ui.css:767 | .gf-kit [data-tower='auto'] | #cbe7dc | rgba(24, 42, 42, 0.55) | 11.5124/3.0298 | 底色假设 |
| S | src/components/shell/fiveDomains.css:473 | .fd-gear-pill | #d4bf9b | rgba(46, 33, 21, 0.65) | 8.5904/3.0308 | 底色假设 |
| S | src/components/panels/market/marketStage.css:278 | .nm-seal | #ffcfaf | #792c24ab | 7.9353/3.0707 | 底色假设 |
| S | src/components/panels/market/appraisalRooms.css:54 | .ad-stage .ad-row button:disabled | #dfc291 | #21190e9e | 9.6173/3.1473 | 底色假设 |
| S | src/components/panels/meridian/MeridianJournal.css:185 | .mj-book .mj-ink button:disabled | #826d52 | #dfd0b2 | 3.2413/3.2413 | 同规则不透明 |
| S | src/components/shell/fiveDomains.css:836 | .fd-zen-gate-chip | #e4cfa6 | rgba(18, 12, 8, 0.56) | 11.5889/3.2719 | 底色假设 |
| S | src/styles/scene-alchemy.css:207 | .kiln .hearth[aria-disabled=true] | #f6ead4 | #26100780 | 13.9551/3.3074 | 底色假设 |
| S | src/styles/scene-school.css:244 | .school-trial-done | #b7f5dd | #15353096 | 11.5576/3.3747 | 底色假设 |
| S | src/components/swordDeck/BattleStage.css:236 | .wj-stage .wj-arts button, .wj-stage .wj-cue button | #e4d4b6 | #10202499 | 11.0926/3.3932 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:299 | .sg-filter-pill | #b7b0a2 | rgba(16, 22, 32, 0.7) | 8.0401/3.4062 | 底色假设 |
| S | src/components/worldBoss/worldBoss.css:932 | .wb-control-toggle.is-manual | #d6fff6 | rgba(20, 92, 76, 0.65) | 9.5143/3.4086 | 底色假设 |
| S | src/styles/scene-duel.css:691 | .dao-pressure-power | #f6dc9c | #0d11188c | 12.9048/3.4867 | 底色假设 |
| S | src/components/modals/curated.css:458 | .pick-claimed-status | #9bf2da | rgba(18, 44, 38, 0.6) | 11.574/3.503 | 底色假设 |
| S | src/components/panels/market/appraisalRooms.css:31 | .ad-start button, .ad-row button, .ad-inspect > button, .ad-stage .ad-gilded, .ad-stage .ad-owned | #f5d49a | #160f0996 | 12.2841/3.7467 | 底色假设 |
| S | src/components/panels/gearFlow.css:271 | .gf-etch-copy em | #a6f0d8 | rgba(24, 52, 48, 0.65) | 10.7884/3.7492 | 底色假设 |
| S | src/components/relic/stage.css:637 | .zz .portrait-wrap > .ui-info | #dfd2b4 | rgba(15, 20, 27, 0.62) | 11.5501/3.8337 | 底色假设 |
| S | src/components/mountain/immortalMountain.css:329 | .im-teaser-box | #dfd0b4 | rgba(22, 16, 11, 0.62) | 11.5251/3.8635 | 底色假设 |
| S | src/components/shell/fiveDomains.css:843 | .fd-zen-gate-chip.is-met | #bdfae1 | rgba(20, 62, 48, 0.65) | 11.2655/3.9225 | 底色假设 |
| S | src/styles/scene-school.css:501 | .school-rank-step | #a6aba8 | rgba(14, 21, 28, .76) | 7.5936/3.9243 | 底色假设 |
| S | src/styles/gear-redesign.css:53 | .gb-slots button:disabled | #665b4a | #eee2c9de | 4.0774/5.2375 | 底色假设 |
| S | src/components/panels/star/starGuardians.css:48 | .star-top-tab | #b7b0a2 | rgba(20, 26, 36, 0.78) | 7.8872/4.2498 | 底色假设 |
| S | src/components/panels/prestige/ferry-ritual.css:108 | .ferry-scroll aside em | #fee3be | #822f22c7 | 8.1089/4.3295 | 底色假设 |
| S | src/components/panels/cave/Campaign.css:108 | .wd-map .wd-map-start:disabled | #9a9488 | rgba(22, 26, 33, 0.9) | 5.7168/4.4547 | 底色假设 |
| S | src/components/modals/curated.css:136 | .pick-scroll .curated-card | #e4ddcb | #5ec9bc | 1.4686 | 渐变端点候选 |
| S | src/styles/scene-meridian.css:387 | .inner-sea .sea-core | #fff3cd | #d8a653 | 1.9953 | 渐变端点候选 |
| S | src/components/panels/tower/grandTowerUi.css:592 | .gt-box-orb[data-step='gold'] .gt-box-tier-seal | #fff8e2 | #d98e1b | 2.5241 | 渐变端点候选 |
| S | src/components/playerLoop/playerLoop.css:135 | .pl-starter-rank-tag | #fff9e8 | #d4881a | 2.7219 | 渐变端点候选 |
| S | src/components/panels/star/starGuardians.css:1583 | .sg-splash-rank-seal | #fffaf0 | #d4881a | 2.7514 | 渐变端点候选 |
| S | src/styles/afk-storybook.css:3933 | .app-shell.v5-shell .hub-starter-banner | #fff8e2 | #c97714 | 3.2251 | 渐变端点候选 |
| S | src/styles/mobile-craft.css:674 | .v5-shell .hub-seal-count | #fff5e8 | #e75c4b | 3.2301 | 渐变端点候选 |
| S | src/styles/afk-storybook.css:1438 | .afk-coach-pill | #ffffff | #ef5a4b | 3.3685 | 渐变端点候选 |
| S | src/styles/afk-storybook.css:1180 | .app-shell.v5-shell .coffer-close | #ffffff | #ef5849 | 3.4079 | 渐变端点候选 |
| S | src/components/panels/star/starGuardians.css:1635 | .sg-splash-new.is-new | #f4fffb | #1d9b7b | 3.4087 | 渐变端点候选 |
| S | src/components/panels/market/marketStage.css:349 | .nm-swap-seal:enabled | #342718 | #ae7236 | 3.629 | 渐变端点候选 |
| S | src/styles/scene-ledgers.css:944 | .singularity-hero-seal.is-secondary | #091716 | #267c73 | 3.6771 | 渐变端点候选 |
| S | src/styles/scene-stamps.css:223 | .singularity-stamp.is-active.is-secondary | #0b1817 | #277d74 | 3.6914 | 渐变端点候选 |
| S | src/components/sect/sectRtsMuster.css:207 | .muster-drum | #ffe7ac | #ba5332 | 3.9527 | 渐变端点候选 |
| S | src/styles/afk-storybook.css:1811 | .app-shell.v5-shell [data-scene='alchemy'] .kiln[data-window='true'] .hearth | #3b1c03 | #c86d0c | 4.1737 | 渐变端点候选 |
| S | src/styles/mobile-craft.css:702 | .v5-shell .hub-breakthrough-seal | #1c1205 | #a86b1c | 4.2043 | 渐变端点候选 |
| S | src/styles/mobile-craft.css:226 | .ink-dialog .ink-dialog-heading .ink-close | #fff2e4 | #c64b3d | 4.2622 | 渐变端点候选 |
| S | src/components/panels/meridian/MeridianJournal.css:85 | .mj-heading span | #fff2d9 | #c94735 | 4.2728 | 渐变端点候选 |
| S | src/components/towerControls/controls.css:108 | .ink-thumb | #ddfff1 | #4c7f72 | 4.2844 | 渐变端点候选 |
| S | src/components/towerControls/controls.css:189 | .ink-arc .ink-skill[data-hot=true][data-ready=true] | #f5fffc | #4c8274 | 4.3329 | 渐变端点候选 |
| S | src/components/panels/tower/grandTowerUi.css:597 | .gt-box-orb[data-step='crimson'] .gt-box-tier-seal | #fff6f2 | #d63a2c | 4.3806 | 渐变端点候选 |
| S | src/components/panels/meridian/MeridianJournal.css:332 | .mj-testimony li[data-signed='true'] i | #fff6df | #c94632 | 4.4261 | 渐变端点候选 |
| S | src/components/panels/tower/grandTowerUi.css:584 | .gt-box-tier-seal | #f4fffb | #21856c | 4.4311 | 渐变端点候选 |
| S | src/components/gameUi/game-ui.css:232 | button.ui-action[data-tone='crimson'] | #f8ece4 | #b84a3c | 4.4356 | 渐变端点候选 |
| S | src/components/worldBoss/worldBoss.css:700 | .wb-cta-btn.is-crimson | #fff6f2 | #cf3f2e | 4.4774 | 渐变端点候选 |

其中透明同规则配对使用两种假设底色 #352318 或 #f6ecd7，渐变只取字可能覆盖的字面色停点（包括 color-mix 未解开的超保守项）。候选数**不是实际故障数**；活/死DOM、真实级联及组 opacity 判定详见前表；未实测项标记 S。实机验收应扩展到 actual button disabled/explain/focus/hover/pressed、对比箭头、价格/状态和所有五阵营的动态色。

## 5. 动画：全量 @keyframes 与真实缺口

src/mount.tsx:1–7 保证全局 ink-theme/game-shell 加载；src/styles/ink-theme.css:595–605 非 rich 关闭CSS动画，still同时停过渡；618–625 系统reduce对 *,*::before,*::after 强制停动画/过渡/平滑滚，并保留金框/边线/雷劫窗静态形状。src/utils/powerProfile.ts:28–29,47–57 系统reduce优先still，不改变游戏时钟；全部CSS animation/name 没有非none的 !important 正常动画复活。219定义皆有机器表；209个定义所在文件中出现含减动声明的媒体块（不是逐个选择器全部被覆盖）。10个定义没有**同文件局部**兜底：

| 定义 | 名称 | 明确的 animation 引用位置（保留全局兜底） |
| --- | --- | --- |
| src/components/panels/prestige/SkyStage.css:28 | sky-breath | src/components/panels/prestige/SkyStage.css:27 .sky-halo |
| src/components/panels/prestige/SkyStage.css:129 | sky-form | src/components/panels/prestige/SkyStage.css:128 .sky-shield |
| src/components/panels/prestige/SkyStage.css:131 | sky-fall | src/components/panels/prestige/SkyStage.css:130 .sky-hit；src/components/panels/prestige/SkyStage.css:237 .sky-end[data-sky-arrival="true"]::before |
| src/components/panels/prestige/SkyStage.css:133 | sky-pulse | src/components/panels/prestige/SkyStage.css:132 .sky-pulse |
| src/components/panels/prestige/SkyStage.css:225 | sky-cross | src/components/panels/prestige/SkyStage.css:224 .sky-end[data-sky-arrival="true"] .sky-crossed |
| src/components/sect/sectRtsSandbox.css:58 | rts-intel-fade | src/components/sect/sectRtsSandbox.css:56 .rts-intel-backdrop |
| src/components/sect/sectRtsSandbox.css:73 | rts-intel-slide | src/components/sect/sectRtsSandbox.css:71 .rts-intel-card |
| src/components/sect/sectRtsSandbox.css:318 | rts-alert-pulse | src/components/sect/sectRtsSandbox.css:303 .rts-edge-arrow |
| src/components/sect/sectRtsSandbox.css:425 | rts-tier-enter | src/components/sect/sectRtsSandbox.css:407 .rts-seal-bark；src/components/sect/sectRtsSandbox.css:424 .rts-tier-hint |
| src/components/sect/sectRtsSandbox.css:435 | rts-rule-rise | src/components/sect/sectRtsSandbox.css:433 .rts-node-rule |

**实际缺口和负对照：**
- E/S: src/components/panels/prestige/SkyStage.css:128–133 的 sky-hit 基础opacity0；global停动画后仍为0。src/components/panels/prestige/SkyPainting.tsx:98–114 在 beat.impact 才挂受击。极静应有不动细雷痕/护盾形状+真实掉血/窗口语义（SkyStage.css:122–127,134–150），不永久闪、不改逻辑时间。星光beam/鸟群/尘粒纯装饰关后消失可接受（starGuardians.css:1436–1437、landscapes.css:112,117、mobile-craft.css:1570–1571）。
- E: src/components/chronicle/InkAvgTheatre.css:370–385 把 avg-depart 用于 dialog 和 ::backdrop。OS reduce已排除 no-preference 块，设备 still/eco+OS normal 的通配却没覆盖 ::backdrop；实际两端 dialog为none、backdrop仍avg-depart。src/components/chronicle/OpeningPrologue.tsx:19–23,25–41,45–46 仅查OS，设备极静仍令fade并等430ms。拟加 html[data-ink-power]:not([data-ink-power=rich]) .ink-avg[data-fading=true]::backdrop{animation:none!important;transition:none!important}；极静用getPowerMode()==='still'立即**纯演出**退场，保留原chronicleAction、saveEpoch/saveStatus 拒绝和值 exactly once、onClose不重复。清简可轻淡（不新增等待）。
- 非 CSS: src/components/panels/prestige/DestinyStage.tsx:44–65 WAAPI已有still/OSguard与subscribePower取消；src/components/swordDeck/battleBrush.ts:51–74 / BattleFx.tsx:30（同目录）需测切模式停止旧帧；src/components/towerInk/InkDuel.tsx:132,174,329,343 有OS listener；src/components/sect/SectRtsStage.tsx:482,569–570 自身 power分档。此处 CSS 不证明 WAAPI/Canvas 游戏表现全通过，严禁为停动而减战斗tick/奖励判定。
- ink-wash（frame.css:332）、unseal（spirit.css:4）未见字面CSS消费，不等于已证可删。2个静态候选随U4处理。普通元素及before/after依全局兜底，勿重复撒219条媒体规则。

| 视口 | 模式 | 普通 animation-name | sky-hit opacity | AVG ::backdrop |
| --- | --- | --- | --- | --- |
| 390×844 | rich | avg-depart | — | avg-depart |
| 390×844 | reduce | none | — | none |
| 390×844 | still | none | — | avg-depart |
| 390×844 | eco | none | — | avg-depart |
| 390×844 | rich | skyhalo:sky-breath, skyhit:sky-fall, rtsarrow:rts-alert-pulse, rtstier:rts-tier-enter, beam:sg-beam-flash, spot:none/after:sd-lantern | 0.0112543 | — |
| 390×844 | reduce | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |
| 390×844 | still | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |
| 390×844 | eco | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |
| 1280×800 | rich | avg-depart | — | avg-depart |
| 1280×800 | reduce | none | — | none |
| 1280×800 | still | none | — | avg-depart |
| 1280×800 | eco | none | — | avg-depart |
| 1280×800 | rich | skyhalo:sky-breath, skyhit:sky-fall, rtsarrow:rts-alert-pulse, rtstier:rts-tier-enter, beam:sg-beam-flash, spot:none/after:sd-lantern | 0.198089 | — |
| 1280×800 | reduce | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |
| 1280×800 | still | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |
| 1280×800 | eco | skyhalo:none, skyhit:none, rtsarrow:none, rtstier:none, beam:none, spot:none | 0 | — |

## 6. 合拢施工顺序和验收门禁

1. S0 Antigravity 先修 paper/lacquer 的 normal/hover/pressed/focus、动态标题与锁定可读条件，原报价/拒付/回执不变；对最先出现的3+1资源和首战/战败提示做4.5/3比值门禁。
2. S0 主壳/域导航/真地图补 marker + 祖先显影；实际浏览器 Tab/方向/Esc/切页，focus和只读比较不触发购买、试演不发产出。锁定项展示条件、区分 disabled 与可问。
3. S1 逐条实走26组真实滚动器；十抽结果（只A）、法则、宗门地图、刀剑试炼/星盘、RTS 设置、九霄仙门和离线失败边界。已退场UI只检查新入口的对应功能，不复建旧日课/资源。
4. S1 实际 rich/eco/still × OSreduce/no-preference，检查每一真实危险形状、反制窗、失败/已投、静态回报；切模式取消旧动画、页面无重复结算。同步U1.5-2 Playwright及C5视听接点，Canvas逻辑继续120Hz；CSS motion测试不能当实战仿真证明。
5. S2 390/1280、320、844×390与200%字号/长中文/大数，根宽==client但还要所有真主控件中心命中、末项可达、44px目标，焦点环≥3与正文≥4.5，不为检验降级信息。

本轮只做隔离 CSS 浏览器和源文件审计，不运行 Zustand/玩家存档，不改项目依赖。真实生产预览、实体手机、复杂图像背景全状态/屏读/200%/短横屏、实际反制战斗仍是 Wave 3 合拢后的待验项。所有S行不可作为“实机故障数”，所有F仅为候选验证；没有全站 AA 完成声明。


## 附录 · 可复跑的只读扫描及隔离 Chromium 夹具

从本仓库根目录运行；npm ci 已由根按原锁执行，需 PostCSS/TypeScript 与 Tailwind preflight 来自锁内依赖。先将本章明确标记的脚本提取到独立临时目录，不运行生产游戏。不用全仓 CSS 一次性拼入，不写玩家状态。先使用已安装 Chromium；若官方锁版本仍无法取，在仓库外临时安装公开 @sparticuz/chromium@147.0.2 并记录实际版本（不得因替代版而宣称锁版本已通过）。

~~~bash
# 从仓库根目录运行；不修改生产源码
D=$(mktemp -d)
python3 - "$D" <<'PY'
import pathlib,sys
p=pathlib.Path('docs/design/v15-ux-arch/U15_CSS_A11Y_RESPONSIVE_AUDIT.md').read_text()
d=pathlib.Path(sys.argv[1])
for name in ['scan.cjs','fixture.py','quick.py','report.py']:
    text=p.split('<!-- REPRO:'+name+' -->',1)[1].split('~~~',2)[1]
    text=''.join(text.splitlines(keepends=True)[1:])
    (d/name).write_text(text)
PY
node "$D/scan.cjs" > "$D/scan.json"
# Python Playwright + Pillow；正式验收用锁版本
export AUDIT_CHROMIUM=/path/to/chromium
"$AUDIT_CHROMIUM" --version
AUDIT_CHROMIUM="$AUDIT_CHROMIUM" python3 "$D/fixture.py" > "$D/fixture-r2.json"
AUDIT_CHROMIUM="$AUDIT_CHROMIUM" python3 "$D/quick.py" > "$D/quick.json"
python3 "$D/report.py"
# $D/audit-generated.json 是复跑结果，不覆盖交付证据。
python3 - "$D/audit-generated.json" <<'PY'
import json,sys
x=json.load(open(sys.argv[1]))
assert len(x['inventory'])==119 and len(x['widthCandidates'])==180 and len(x['scrollCandidates'])==135
assert len(x['keyframes'])==219 and len(x['scrollManuallyConfirmed'])==26
a=x['chromiumFixture']['tests']; b=x['additionalChromiumFixture']['tests']
assert len(a)==22 and len(b)==4 and not any(t['errors'] for t in a)
for t in a:
    if t['case']=='investment':
        assert all(z['minRatio']>=4.5 for z in t['proposed'])
        assert next(z for z in t['colors'] if z['target']=='#lv78' and z['state']=='hover')['minRatio'] < 2
    if t['case']=='backdrop':
        assert t['motion']['reduce']['backdrop']=='none'
        assert t['motion']['still']['backdrop']=='avg-depart'
print('Frozen baseline audit witness: PASS; asserts reproduced defects, NOT production AA')
PY
~~~

<details><summary>scan.cjs · 原样复跑脚本（只读生产源）</summary>

<!-- REPRO:scan.cjs -->
~~~js
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const postcss=require(path.resolve('node_modules/postcss')),ts=require(path.resolve('node_modules/typescript'));
const list=(...args)=>execFileSync('git',['ls-files',...args],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
const cssFiles=list('src/styles/*.css','src/components/**/*.css');
const auxFiles=list('src/**/*.css').filter(x=>!cssFiles.includes(x));
const src=list('src/**/*.tsx').filter(x=>!x.endsWith('.test.tsx')&&!x.includes('/__'));
const jsx=[];
function text(n){return n?.getText()||''}
for(const file of src){const s=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.ESNext,true,ts.ScriptKind.TSX);function walk(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){const attrs=n.attributes.properties;const cls=attrs.find(a=>a.name?.getText()==='className');const style=attrs.find(a=>a.name?.getText()==='style');const mark=attrs.find(a=>a.name?.getText()==='data-local-scroll');if(cls||style||mark){const row={file,line:s.getLineAndCharacterOfPosition(n.getStart()).line+1,tag:text(n.tagName),cls:text(cls?.initializer),style:text(style?.initializer),marked:!!mark,data:attrs.filter(a=>/^data-/.test(a.name?.getText()||'')).map(text)};jsx.push(row)}}ts.forEachChild(n,walk)}walk(s);}
const keyframes=[],rules=[],inventory=[];
const ctx=n=>{const a=[];for(let p=n.parent;p&&p.type!=='root';p=p.parent)if(p.type==='atrule')a.push('@'+p.name+' '+p.params);return a.reverse()};
const inKey=n=>ctx(n).some(a=>a.startsWith('@keyframes')||a.startsWith('@-webkit-keyframes'));
for(const file of [...cssFiles,...auxFiles]){const ast=postcss.parse(fs.readFileSync(file,'utf8'),{from:file});let N=0,K=0,C=0,S=0,W=0,M=0;ast.walkAtRules(/^(?:-webkit-)?keyframes$/,r=>{K++;keyframes.push({file,line:r.source.start.line,name:r.params,ctx:ctx(r),steps:r.nodes.map(n=>({selector:n.selector,decls:n.nodes.filter(d=>d.type==='decl').map(d=>({prop:d.prop,value:d.value,line:d.source.start.line}))}))})});ast.walkRules(r=>{if(inKey(r))return;const d=r.nodes.filter(n=>n.type==='decl').map(n=>({prop:n.prop,value:n.value,line:n.source.start.line,important:!!n.important}));if(!d.length)return;N++;C+=d.filter(x=>x.prop==='color').length;S+=d.filter(x=>/^(?:overflow|overflow-[xy])$/.test(x.prop)&&/\b(auto|scroll)\b/.test(x.value)).length;W+=d.filter(x=>/^(?:width|min-width|inline-size|min-inline-size|flex-basis|flex|grid-template-columns)$/.test(x.prop)).length;M+=d.filter(x=>/^animation(?:-name)?$/.test(x.prop)).length;rules.push({file,line:r.source.start.line,selector:r.selector,ctx:ctx(r),d})});inventory.push({file,aux:auxFiles.includes(file),rules:N,keyframes:K,colorDeclarations:C,scrollDeclarations:S,widthDeclarations:W,animationDeclarations:M});}
const classes=s=>[...s.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m=>m[1]);const matches=(row,c)=>new RegExp('(?:^|[^\\w-])'+c.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'(?:$|[^\\w-])').test(row.cls);
const selectorRefs=(sel)=>{let cs=[...new Set(classes(sel))];if(!cs.length)return [];return jsx.filter(j=>cs.some(c=>matches(j,c))).map(j=>({f:j.file,l:j.line,c:j.cls,mark:j.marked}));};
for(const k of keyframes){const ref=[];for(const r of rules)for(const d of r.d)if(/^animation(?:-name)?$/.test(d.prop)&&new RegExp('(?:^|[ ,(])'+k.name.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'(?:$|[ ,)])').test(d.value))ref.push({f:r.file,l:d.line,s:r.selector,v:d.value,important:d.important,ctx:r.ctx});k.refs=ref;k.sameFileReduced=rules.some(r=>r.file===k.file&&r.ctx.some(c=>/^@media.*prefers-reduced-motion/.test(c))&&r.d.some(d=>/(^animation|^transition|opacity|display)/.test(d.prop)));}
const width=[],scroll=[],col=[],motion=[];
function px(v){const m=/^(-?[\d.]+)(px|rem|em)$/.exec(v.trim());return m?+m[1]*(m[2]==='px'?1:16):null}
for(const r of rules){for(const d of r.d){if(/^(?:width|min-width|inline-size|min-inline-size|flex-basis|flex|grid-template-columns)$/.test(d.prop)){let values=[...d.value.matchAll(/-?[\d.]+(?:px|rem|em)\b/g)].map(m=>px(m[0]));let literal=px(d.value);let sum=values.filter(x=>x>0).reduce((a,b)=>a+b,0);let repeat=[...d.value.matchAll(/repeat\(\s*(\d+)\s*,\s*([\d.]+(?:px|rem|em))/g)].map(m=>+m[1]*px(m[2]));if((literal!==null&&literal>=280)||Math.max(0,...values)>=320||((d.prop==='grid-template-columns')&&(sum>=300||Math.max(0,...repeat)>=300))){width.push({f:r.file,l:d.line,s:r.selector,v:d.value,p:d.prop,ctx:r.ctx,literal,values,sum,repeat,refs:selectorRefs(r.selector).slice(0,20)})}}
if(/^(?:overflow|overflow-[xy])$/.test(d.prop)&&/\b(auto|scroll)\b/.test(d.value))scroll.push({f:r.file,l:d.line,s:r.selector,v:d.value,p:d.prop,ctx:r.ctx,refs:selectorRefs(r.selector).slice(0,100)});
if(d.prop==='color')col.push({f:r.file,l:d.line,s:r.selector,v:d.value,ctx:r.ctx,important:d.important,bg:r.d.filter(x=>/^background(?:-color)?$/.test(x.prop)),opacity:r.d.filter(x=>x.prop==='opacity')});
if(/^animation(?:-name)?$/.test(d.prop))motion.push({f:r.file,l:d.line,s:r.selector,v:d.value,ctx:r.ctx,important:d.important,opacity:r.d.filter(x=>x.prop==='opacity'),display:r.d.filter(x=>x.prop==='display')});
}}
console.log(JSON.stringify({git:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),cssFiles,auxFiles,inventory,keyframes,width,scroll,col,motion,jsx,rules}));
~~~

</details>

<details><summary>fixture.py · 原样复跑脚本（只读生产源）</summary>

<!-- REPRO:fixture.py -->
~~~python
# Run from repository root; uses Python Playwright and the externally supplied Chromium.
import os,io,json,re,math,sys,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
root=Path.cwd()
base=['node_modules/tailwindcss/preflight.css','src/styles/ink-theme.css']
base += ['src/styles/'+n for n in re.findall(r"@import\s+['\"]\./([^'\"]+\.css)",(root/'src/styles/game-shell.css').read_text())]
# A scene imports these; no all-CSS concatenation. For investment compare both lazy order permutations.
global_extra=['src/components/gameUi/game-ui.css','src/components/shell/fiveDomains.css']
def css(file):
    return re.sub(r'@import[^;]+;|@source[^;]+;', '', (root/file).read_text())
def lum(c):
    v=[x/255 for x in c[:3]];return sum((a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4)*w for a,w in zip(v,[.2126,.7152,.0722]))
def contrast(a,b):
    lo,hi=sorted([lum(a),lum(b)]);return round((hi+.05)/(lo+.05),4)
def scene(body): return '<div id="root"><div class="app-shell v5-shell is-five-domain" data-surface="lacquer"><main class="app-stage v5-stage" id="active-system">'+body+'</main></div></div>'
def dialog(body):
    return '<dialog class="ink-dialog ink-panel" data-surface="paper"><div class="ink-dialog-content"><header data-surface="lacquer" class="ink-dialog-heading"><div class="ink-dialog-plaque"><h2>淬锋试算</h2></div><button class="ink-close" aria-label="关闭弹窗">×</button></header><div class="ink-dialog-scroll" data-local-scroll><div class="ui-jade">'+body+'</div></div></div></dialog>'
investment=dialog('<div class="growth-reading num-tabular" data-investment><strong>主兵 60 级</strong><p>先不花灵石，闭关约 1 分钟可冲关。</p><div class="growth-choices" role="group" aria-label="目标等级"><button id="lv61" type="button" aria-pressed="false">61 级</button><button id="lv70" type="button" aria-pressed="false">70 级</button><button id="lv78" type="button" aria-pressed="true">78 级</button></div><section><strong>淬锋至 78 级</strong><p>100 灵石</p></section></div>')
hud=scene('<section class="fd-domain-hub"><div class="fd-subnav"><div class="fd-subnav-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" class="fd-subtab-btn is-active">藏剑阁</button><button id="lockedstar" type="button" role="tab" aria-selected="false" class="fd-subtab-btn is-locked"><span>星宫护道</span></button></div><button class="fd-subnav-return">返回仙山</button></div><div class="fd-gear-subbar" role="tablist"><button class="fd-gear-pill is-active" role="tab">藏剑</button><button id="lockedgear" class="fd-gear-pill is-locked" role="tab"><span>共修</span></button><button class="fd-gear-pill">铭雷</button><button class="fd-gear-pill">藏经问道</button><button class="fd-gear-pill">远游灵材图录与历世传承</button><button class="fd-gear-pill">今日试炼藏经书卷</button><button class="fd-gear-pill" id="lastgear">七大道修行卷</button></div><div class="fd-domain-body"><div class="sg-panel" data-local-scroll><section class="sg-card"><div class="sg-squad-strip"><button id="emptyslot" class="sg-slot-box is-empty">第 1 席空闲 · 点击去请星或下方点上阵</button></div></section><div class="sg-card"><div class="sg-splash-rank-seal" id="rank" style="position:relative;display:inline-block;top:auto;left:auto">五转大能</div><div class="sg-splash-new is-new" id="new" style="display:inline-block;padding:3px 10px">新大能</div><div class="sg-gacha-faction-tag" id="faction" style="color:#f26a5b;border-color:#f26a5b">尊者</div></div><div class="fd-world-hub"><button class="fd-world-card is-locked"><div class="fd-world-card-meta"><strong>宗门大战</strong><p id="worlddesc">玉壶与七宗</p><span id="worldtag" class="fd-world-card-tag">筑基六重开启</span></div></button></div><div class="fd-dock-wrap"><nav class="fd-dock" data-surface="lacquer"><button id="docklocked" class="fd-dock-btn is-locked"><span class="fd-dock-label">山河</span></button></nav></div></div></div></section>')
# Keep wrappers, classes, axes, and containment; synthetic controls only. Pan targets use absolute position like actual worldMap.
world=scene('<section class="wm-stage"><header class="wm-heading"><button class="wm-back">回山</button><h2>九州山河图</h2><div class="wm-filters"><button aria-pressed="true">天下</button><button>灵脉</button><button>宗门</button><button>名门</button></div><button class="wm-practice">夺脉演练</button></header><div class="wm-view" data-world-viewport><div class="wm-paper"><button class="wm-point" style="left:85%;top:25%;position:absolute" data-guide="far" id="far">远山</button></div></div><footer class="wm-footer">山河一隅</footer></section>')
sect=scene('<section class="game-scene" data-surface="lacquer" data-scene="sect"><header class="scene-topbar"><h2 class="scene-topbar-title">宗门</h2></header><div class="scene-stage"><div class="sect-atlas" data-near="false"><div class="sect-atlas-head"><h3>山门初立</h3><div class="sect-missive"><strong>宗门初建</strong><span>旧事一封</span></div><button class="sect-panorama">展全图</button></div><div class="sect-map-stage" data-local-scroll><div class="vein-map"><button class="vein-node" style="left:80%;top:25%;position:absolute" id="vein">灵脉</button></div></div></div></div><div class="scene-tools">山门</div></section>')
star=scene('<section class="game-scene" data-surface="lacquer" data-scene="talents"><header class="scene-topbar"><h2 class="scene-topbar-title">问道星盘</h2></header><div class="scene-stage" style="container-name:sky-desk"><div class="talent-chart-stage" data-local-scroll><div class="armillary-frame"><div class="armillary-dial"><button id="dial" style="position:absolute;right:0;top:45%">星宿</button></div></div><div class="sky-page"><div class="star-wheel-space" data-local-scroll><div class="star-wheel"></div></div><div class="sky-scroll" data-local-scroll><div class="sky-chart"></div></div></div></div></div><div class="scene-tools">问星</div></section>')
meridian='<dialog class="mtr-dialog"><div class="mtr-scroll" data-local-scroll><div class="mtr-page"><header class="mtr-head"><button>收卷</button><h1>守神试炼</h1></header><section class="mtr-shelf"><div>内景六试</div><div class="mtr-volumes"><button>寒潭初寂</button></div></section></div></div></dialog>'
# Native mount CSS global kill applies to nested component sheets; chosen keyframe samples.
motion=scene('<div id="motion"><div class="sky-halo" id="skyhalo" style="height:30px">天门</div><div class="sky-hit" id="skyhit">雷</div><div class="rts-edge-arrow" id="rtsarrow">箭</div><div class="rts-tier-hint" id="rtstier">提示</div><div class="sg-astro-beam" id="beam">光</div><div class="sd-spot-frame" id="spot">引路</div></div>')
# Separate native dialog for backdrop; no game or save lifecycle.
backdrop='<dialog class="ink-avg" data-fading="true"><div>试卷</div></dialog>'
specs={
 'investment':(investment,['src/components/relic/investment.css']),
 'shellStar':(hud,['src/components/panels/star/starGuardians.css']),
 'world':(world,['src/components/world/worldMap.css']),
 'sect':(sect,['src/styles/scene-sect.css','src/components/panels/sectPanel.css']),
 'star':(star,['src/styles/scene-talents.css']),
 'meridian':(meridian,['src/components/panels/meridian/MeridianTrial.css']),
 'backdrop':(backdrop,['src/components/chronicle/InkAvgTheatre.css']),
 'motion':(motion,['src/components/panels/prestige/SkyStage.css','src/components/sect/sectRtsSandbox.css','src/components/panels/star/starGuardians.css','src/components/swordDeck/SpotlightCoach.css'])
}
def setup(p,key,reverse=False):
    body,extra=specs[key]
    # Fulfill only local fixture and repository assets; no actual state/store, no app or network.
    p.route('**/*',lambda route: route.fulfill(status=200,content_type='text/html',body='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body>'+body+'</body></html>') if route.request.url=='http://css-audit.test/' else route.fulfill(path=str(root/'public'/route.request.url.split('css-audit.test/',1)[1])) if route.request.url.startswith('http://css-audit.test/') and (root/'public'/route.request.url.split('css-audit.test/',1)[1]).is_file() else route.abort())
    p.goto('http://css-audit.test/')
    order=base+global_extra+extra if not reverse else base+extra+global_extra
    for f in order:p.add_style_tag(content=css(f))
    p.evaluate("document.querySelectorAll('dialog').forEach(d=>d.showModal()); document.documentElement.dataset.inkPower='rich';")
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(220)
    return order
def box(p,target):
    return p.locator(target).evaluate("""e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return {rect:[r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100),client:[e.clientWidth,e.clientHeight],scroll:[e.scrollWidth,e.scrollHeight],overflow:[s.overflowX,s.overflowY],minWidth:s.minWidth,grid:s.gridTemplateColumns,marker:e.hasAttribute('data-local-scroll'),centerHits:!!hit&&(hit===e||e.contains(hit)),root:[document.documentElement.clientWidth,document.documentElement.scrollWidth]}}""")
def sample(p,target,state):
    e=p.locator(target); e.scroll_into_view_if_needed()
    if state=='hover':e.hover()
    elif state=='focus':
        p.mouse.move(1,1); e.focus(); p.keyboard.press('Tab'); p.keyboard.press('Shift+Tab')
        if p.locator(':focus').count()==0 or not e.evaluate("e=>document.activeElement===e"):e.focus()
    else:p.mouse.move(1,1); p.evaluate("document.activeElement?.blur()")
    p.wait_for_timeout(200)
    v=e.evaluate("""e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(), t=[...e.childNodes].find(n=>n.nodeType===3&&n.textContent.trim())||e.querySelector('span')?.firstChild;
    const range=document.createRange();range.selectNodeContents(t||e);
    const tr=range.getBoundingClientRect();return {color:s.color,bg:s.background,opacity:s.opacity,font:s.fontSize,weight:s.fontWeight,outline:[s.outlineColor,s.outlineWidth,s.outlineStyle],hover:e.matches(':hover'),focus:e.matches(':focus-visible'),rect:[r.x,r.y,r.width,r.height],textRect:[tr.x,tr.y,tr.width,tr.height]}}""")
    # Sample center and 20/80 percent text positions at central line. Place 3x3 background-color probes within same compositing group to include ancestor opacity.
    px=p.evaluate("""({target,v})=>{const e=document.querySelector(target),r=e.getBoundingClientRect(),tr=v.textRect;
      const pts=[.2,.5,.8].map(k=>[Math.max(r.left+3,Math.min(r.right-3,tr[0]+tr[2]*k)),Math.max(r.top+3,Math.min(r.bottom-3,tr[1]+tr[3]*.5))]).map(u=>u.map(Math.floor));
      e.dataset.auditOldStyle=e.getAttribute('style')||''; if(getComputedStyle(e).position==='static')e.style.position='relative';
      e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important');
      e.style.setProperty('transition','none','important');const child=e.querySelector('span'); if(child){child.dataset.auditOldStyle=child.getAttribute('style')||'';child.style.setProperty('color','transparent','important');child.style.setProperty('text-shadow','none','important');child.style.setProperty('transition','none','important')}
      return pts;}""", {'target':target,'v':v})
    p.wait_for_timeout(260)
    a=Image.open(io.BytesIO(p.screenshot())).convert('RGB');
    p.evaluate("""({target,px,color})=>{const e=document.querySelector(target),r=e.getBoundingClientRect();for(const [x,y] of px){let s=document.createElement('i');s.dataset.auditProbe='';s.setAttribute('style','position:absolute!important;display:block!important;width:3px!important;height:3px!important;box-sizing:border-box!important;z-index:2147483647;pointer-events:none!important;border:0!important;padding:0!important;margin:0!important;top:'+(y-r.top-e.clientTop-1)+'px!important;left:'+(x-r.left-e.clientLeft-1)+'px!important;background:'+color+'!important;');e.appendChild(s)} }""", {'target':target,'px':px,'color':v['color']})
    b=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
    pairs=[{'xy':xy,'background':a.getpixel(tuple(xy)),'foreground':b.getpixel(tuple(xy))} for xy in px if 0<=xy[0]<a.width and 0<=xy[1]<a.height]
    for q in pairs:q['ratio']=contrast(q['foreground'],q['background'])
    p.evaluate("""target=>{const e=document.querySelector(target);e.querySelectorAll('[data-audit-probe]').forEach(n=>n.remove());for(const n of [e,...e.querySelectorAll('[data-audit-old-style]')]){n.setAttribute('style',n.dataset.auditOldStyle||''); delete n.dataset.auditOldStyle}}""",target)
    return {'target':target,'state':state,**v,'pixels':pairs,'minRatio':min(q['ratio'] for q in pairs) if pairs else None}
out={'tests':[],'cssBasis':'source CSS fixtures with Tailwind preflight; source mount imported game-shell order; no React/store/real save; synthetic DOM and asset requests intercepted','cases':{}}
with sync_playwright() as pw:
    exe=os.environ['AUDIT_CHROMIUM']; browser=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run'])
    out['browser']=browser.version
    def test_case(key,size,reverse=False):
        c=browser.new_context(viewport={'width':size[0],'height':size[1]},device_scale_factor=1,reduced_motion='no-preference');p=c.new_page(); errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
        order=setup(p,key,reverse);r={'case':key,'viewport':size,'reverseLazyOrder':reverse,'errors':errors,'loadedCss':order}
        if key=='investment':
            r['colors']=[sample(p,'#'+selector,state) for selector in ['lv78','lv61'] for state in ['normal','hover','focus']]
            r['layout']={t:box(p,t) for t in ['dialog','.growth-choices','#lv78']}
            p.add_style_tag(content='dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button[aria-pressed="true"]{background:#155448;color:#fff2cf;border-color:#927247}dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button[aria-pressed="false"]{background:#e9d9b7;color:#492e15}dialog.ink-dialog[data-surface="paper"] .ui-jade .growth-choices button:focus-visible{outline:3px solid #955017;outline-offset:2px}')
            r['proposed']=[sample(p,'#lv78',state) for state in ['normal','hover','focus']]
        elif key=='shellStar':
            r['colors']=[sample(p,'#'+selector,state) for selector in ['lockedstar','lockedgear','emptyslot','rank','new','faction','worlddesc','worldtag','docklocked'] for state in (['normal','focus'] if selector in ['lockedstar','lockedgear'] else ['normal'])]
            r['layout']={t:box(p,t) for t in ['.fd-subnav-tabs','.fd-gear-subbar','#lastgear']}
            p.add_style_tag(content='.fd-subtab-btn.is-locked,.fd-gear-pill.is-locked,.fd-dock-btn.is-locked,.fd-world-card.is-locked{opacity:1;color:#d4bf9b}.fd-subtab-btn.is-locked{border-style:dashed}.sg-splash-rank-seal{background:linear-gradient(90deg,#8a2a20,#8a490b)}.sg-splash-new.is-new{background:linear-gradient(90deg,#125945,#1a6958)}')
            r['proposed']=[sample(p,'#'+selector,'normal') for selector in ['lockedstar','lockedgear','rank','new','worlddesc','worldtag','docklocked']]
            r['reveal']=p.evaluate("""()=>{const target=document.querySelector('#lastgear'),host=document.querySelector('.fd-gear-subbar');host.scrollLeft=0;const before=host.scrollLeft,missing=target.parentElement.closest('[data-local-scroll]')===null;host.setAttribute('data-local-scroll','');const region=target.parentElement.closest('[data-local-scroll]');const item=target.getBoundingClientRect(),bounds=region.getBoundingClientRect();if(item.right>bounds.right-8)region.scrollLeft+=item.right-bounds.right+8;const after=host.scrollLeft;return {missing,before,after};}""")
        elif key=='world':
            r['layout']={t:box(p,t) for t in ['.wm-stage','.wm-view','.wm-paper','#far']}
            r['reveal']=p.evaluate("""()=>{const target=document.querySelector('#far'),host=document.querySelector('.wm-view');const missing=target.parentElement.closest('[data-local-scroll]')===null;const before=host.scrollLeft;host.setAttribute('data-local-scroll','');const region=target.parentElement.closest('[data-local-scroll]');const item=target.getBoundingClientRect(),bounds=region.getBoundingClientRect();if(item.right>bounds.right-8)region.scrollLeft+=item.right-bounds.right+8;return {missing,before,after:host.scrollLeft};}""")
        elif key=='sect':r['layout']={t:box(p,t) for t in ['.sect-atlas','.sect-atlas-head','.sect-panorama','.sect-map-stage','.vein-map']}
        elif key=='star':r['layout']={t:box(p,t) for t in ['.talent-chart-stage','.armillary-frame','.armillary-dial','#dial','.star-wheel-space','.star-wheel','.sky-scroll','.sky-chart']}
        elif key=='meridian':r['layout']={t:box(p,t) for t in ['.mtr-dialog','.mtr-scroll','.mtr-page','.mtr-shelf']}
        elif key=='backdrop':
            snapshot=lambda:p.evaluate("()=>{const e=document.querySelector('dialog'),s=getComputedStyle(e),b=getComputedStyle(e,'::backdrop');return {animation:s.animationName,backdrop:b.animationName,opacity:b.opacity}}")
            r['motion']={'rich':snapshot()}
            p.emulate_media(reduced_motion='reduce');r['motion']['reduce']=snapshot()
            p.emulate_media(reduced_motion='no-preference');p.evaluate("document.documentElement.dataset.inkPower='still'");r['motion']['still']=snapshot()
            p.evaluate("document.documentElement.dataset.inkPower='eco'");r['motion']['eco']=snapshot()
        elif key=='motion':
            snapshot=lambda:p.evaluate("""()=>Object.fromEntries(['skyhalo','skyhit','rtsarrow','rtstier','beam','spot'].map(id=>{let e=document.getElementById(id),s=getComputedStyle(e);return [id,{animation:s.animationName,opacity:s.opacity,transition:s.transitionDuration,pseudo:getComputedStyle(e,'::after').animationName}]}))""")
            r['motion']={'rich':snapshot()}
            p.emulate_media(reduced_motion='reduce');r['motion']['reduce']=snapshot()
            p.emulate_media(reduced_motion='no-preference');p.evaluate("document.documentElement.dataset.inkPower='still'");r['motion']['still']=snapshot()
            p.evaluate("document.documentElement.dataset.inkPower='eco'");r['motion']['eco']=snapshot()
        out['tests'].append(r)
        c.close()
    for size in [(390,844),(1280,800)]:
        for key in specs:test_case(key,size)
        test_case('investment',size,True)
    for key in ['world','sect','star','meridian']:test_case(key,(320,568))
    browser.close()
print(json.dumps(out,ensure_ascii=False))
~~~

</details>

<details><summary>quick.py · 原样复跑脚本（只读生产源）</summary>

<!-- REPRO:quick.py -->
~~~python
from pathlib import Path
exec(Path(__file__).with_name('fixture.py').read_text().split("out={'tests':")[0])
meta=re.findall(r"\s+(\w+): \{ subtitle: '[^']+', color: '(#[\da-f]+)'",(root/'src/components/visuals/SixAttrRadar.tsx').read_text())
head='<dialog class="ink-dialog ink-panel ink-sheet ink-dialog-wide" data-surface="paper" data-sheet="shell:daobody"><div class="ink-dialog-content"><header class="ink-dialog-heading" data-surface="lacquer"><h2>背包与角色</h2></header><div class="ink-dialog-scroll" data-local-scroll><div class="ink-dialog-body sheet-body">'
tail='</div></div></div></dialog>'
dao=head+'<div class="daobody-layout"><div class="daobody-overview"><div class="daobody-summary"><div class="daobody-grid">'+''.join(f'<button class="daobody-attr-pill {"is-selected" if i==0 else ""}" aria-pressed="{str(i==0).lower()}" style="--attr-color:{c}"><span class="daobody-attr-name">{name}</span><strong id="a{i}">123</strong></button>' for i,(name,c) in enumerate(meta))+'</div></div></div><section class="daobody-detail"><header class="daobody-detail-head"><h3 id="attrhead" style="color:'+meta[0][1]+'">真元底蕴</h3></header></section></div>'+tail
quest=head.replace('shell:daobody','shell:story')+'<div class="ui-tiles"><button id="track0" aria-pressed="true">当前任务</button><button id="track1" aria-pressed="false">大道阶途</button></div>'+tail
specs['dao']=(dao,['src/styles/scene-ledgers.css']);specs['quest']=(quest,['src/components/modals/questLeaf.css'])
out=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['AUDIT_CHROMIUM'],args=['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for sz in [(390,844),(1280,800)]:
  for key in ['dao','quest']:
   c=browser.new_context(viewport={'width':sz[0],'height':sz[1]},device_scale_factor=1);p=c.new_page();loaded=setup(p,key)
   t={'case':key,'viewport':sz,'loadedCss':loaded}
   if key=='dao':
    t['colors']=[sample(p,'#a'+str(i),'normal') for i in range(len(meta))]
    t['headers']=[]
    for i,(n,color) in enumerate(meta):
     p.locator('#attrhead').evaluate("(e,col)=>e.style.color=col",color)
     t['headers'].append(sample(p,'#attrhead','normal'))
    t['dataColors']=meta
    p.add_style_tag(content='dialog[data-surface="paper"] .daobody-attr-pill strong,dialog[data-surface="paper"] .daobody-detail-head h3{color:var(--sf-fg)!important}dialog[data-surface="paper"] .daobody-attr-pill.is-selected{border-color:var(--sf-accent-jade);box-shadow:inset 0 0 0 1px var(--sf-accent-jade)}')
    t['proposed']=[sample(p,'#a'+str(i),'normal') for i in range(len(meta))]
   else:
    t['colors']=[sample(p,'#track'+str(i),s) for i in [0,1] for s in ['normal','hover','focus']]
   out.append(t);c.close()
 version=browser.version; browser.close()
print(json.dumps({'browser':version,'tests':out},ensure_ascii=False))
~~~

</details>

<details><summary>report.py · 原样复跑脚本（只读生产源）</summary>

<!-- REPRO:report.py -->
~~~python
import json,re,math,collections
from pathlib import Path
D=Path(__file__).parent
x=json.loads((D/'scan.json').read_text())
f=json.loads((D/'fixture-r2.json').read_text())
q=json.loads((D/'quick.json').read_text())
def rgb(s):
 s=s.strip()
 if m:=re.fullmatch(r'#([\da-fA-F]{3,8})',s):
  h=m[1];h=''.join(c*2 for c in h) if len(h) in (3,4) else h
  if len(h)==6:h+='ff'
  if len(h)==8:return tuple(int(h[i:i+2],16)/255 for i in range(0,8,2))
 if m:=re.fullmatch(r'rgba?\(\s*([\d\.]+)[ ,]+([\d\.]+)[ ,]+([\d\.]+)(?:[ ,/]+([\d\.]+))?\s*\)',s):return tuple(float(t)/255 for t in m.groups()[:3])+(float(m[4]) if m[4] else 1,)
 if s=='white':return (1,1,1,1)
 if s=='black':return (0,0,0,1)
def lum(c):return sum((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)*w for v,w in zip(c,[.2126,.7152,.0722]))
def blend(c,b):return tuple(c[i]*c[3]+b[i]*(1-c[3]) for i in range(3))+(1,)
def ratio(c,b):
 a,d=sorted((lum(blend(c,b)),lum(b)));return round((d+.05)/(a+.05),4)
pairs=[];grad=[];directN=0;gradientN=0
for r in x['col']:
 if not r['bg']:continue
 c=rgb(r['v']);bg=r['bg'][-1]
 if c is None:continue
 b=rgb(bg['value'])
 if b is not None:
  directN+=1
  rb=ratio(c,blend(b,rgb('#352318')) if b[3]<1 else b)
  rp=ratio(c,blend(b,rgb('#f6ecd7')) if b[3]<1 else b)
  if min(rb,rp)<4.5:pairs.append({'file':r['f'],'line':r['l'],'bgLine':bg['line'],'selector':r['s'],'ctx':r['ctx'],'color':r['v'],'background':bg['value'],'lacquerApprox':rb,'paperApprox':rp,'alphaBaseIsOnlyHypothesis':b[3]<1})
 if 'gradient' in bg['value']:
  stops=[(s,rgb(s)) for s in re.findall(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^()]+\)',bg['value'])]
  stops=[(s,z) for s,z in stops if z and z[3]==1]
  if not stops:continue
  gradientN+=1
  z=min((ratio(c,b),s) for s,b in stops)
  if z[0]<4.5:grad.append({'file':r['f'],'line':r['l'],'bgLine':bg['line'],'selector':r['s'],'ctx':r['ctx'],'color':r['v'],'minStop':z[1],'ratio':z[0],'context':'Conservative literal stop only; color-mix/transparency/radial coverage/final cascade must be resolved.'})
# Width list is intentionally a superset. Classification does not imply actual overflow.
for w in x['width']:
 w['status']='static-review-only'
 if w['v'].startswith('min(') and re.search(r'\d(?:%|vw|cqw)',w['v']):w['status']='viewport-or-container-bounded-review-padding'
 if w['ctx'] and any(re.search(r'min-width:\s*(?:[4-9]\d\d|\d{4,})px',r) for r in w['ctx']):w['status']='desktop-breakpoint-excluded-at-390'
 if w['s'] in ['.im-canvas','.wm-paper','.vein-map'] and w['p'] in ['width','min-width']:w['status']='intentional-map-or-logical-canvas'
 if w['s'] in ['.armillary-dial,.star-wheel','.sky-chart'] and w['p']=='min-width':w['status']='narrow-inner-width-risk'
 if w['s']=='.sd-spot-tip' and w['p']=='width':w['status']='js-clamp-max-width-check'
 for r in w['refs']:r['match']='any-selector-class; not final-node-proof'
for s in x['scroll']:
 s['status']='selector-match-candidates; manually verify final node and media'
 if '[data-local-scroll]' in s['s']:s['status']='self-marked-selector'
 elif not s['refs']:s['status']='no static JSX class candidate; inspect dead or dynamic/manual DOM'
 elif all(r['mark'] for r in s['refs']):s['status']='all static class matches marked; still verify runtime'
 for r in s['refs']:r['match']='any-selector-class; not final-node-proof'
# True DOM-confirmed marker inventory independent of broad AST match.
# group = source CSS at declaration, DOM path (source lines), trigger/owner.
scroll_rows=[
('01','S0','src/components/shell/fiveDomains.css:105','src/components/shell/DomainTopHud.tsx:80','fd-hud-resources','水平钱包行；祖先没有本地滚动标记。U1 3+1重构后保留标记与弱网/长数读数。'),
('02','S0','src/components/shell/fiveDomains.css:396','src/components/panels/CultivationHub.tsx:133; src/components/panels/ArmoryDomainHub.tsx:97','fd-subnav-tabs','器阵/修行选项组。'),
('03','S0','src/components/shell/fiveDomains.css:456','src/components/panels/ArmoryDomainHub.tsx:140,235','fd-gear-subbar','页签行；235 状态文字优先换行，不新增可滚层。'),
('04','S0','src/components/world/worldMap.css:165','src/components/world/WorldScroll.tsx:242','wm-view','有意双轴真地图，保留拖动和触摸；只补标记/键盘可达性。'),
('05','S1','src/components/gameUi/game-ui.css:895','src/components/gameUi/GameSlotGrid.tsx:29-34; src/components/panels/tower/TowerPreparation.tsx:465','gf-kit .ui-grid','共用 Grid 渲染器配 opt-in local-scroll 或该入口传递属性；不要让全部 tile-grid 变滚动。'),
('06','S1','src/components/gameUi/game-ui.css:1249','src/components/layout/DaoLadderSheet.tsx:167','dao-stele-rail','阶碑多级横栏。'),
('07','S1','src/components/layout/dispatch.css:1','src/components/layout/JadeDispatch.tsx:10','jade-dispatch-history','最近20条传书可滚历史，不截尾。'),
('08','S1','src/components/panels/market/appraisalV3.css:64','src/components/panels/market/AppraisalTrade.tsx:149','ad-pocket','鬼市 V3 可滚法宝格；检查内层 MagicSeats，不重复纵滚。'),
('09','S1','src/components/panels/prestige/SkyStage.css:13','src/components/panels/AscensionScene.tsx:101','sky-gate','短窗九霄仙门含正文和主动作，补标记。'),
('10','S1','src/components/panels/sectPanel.css:625','src/components/layout/SceneUi.tsx:164','scene-tools','仅宗门存在 vein-map 的移动页工具栏可横滚，按 variant 或 explicit opt-in。'),
('11','S1','src/components/panels/sectPanel.css:1636','src/components/layout/SceneUi.tsx:163; src/components/panels/SectPanel.tsx:258','scene-stage','仅宗门未开山表单区域，避免全局 scene-stage 自动滚。'),
('12','S1','src/components/panels/sectPanel.css:1794','src/components/sect/sectDisclosureView.tsx:84','sect-spot section','聚光教学正文；短屏+放大文字才形成长滚动。'),
('13','S1','src/components/panels/star/starGuardians.css:28','src/components/panels/TalentsPanel.tsx:378','star-top-tabs','星宫页签横排；方案 A 落地后仅保留批准入口。'),
('14','S1','src/components/panels/star/starGuardians.css:863','src/components/panels/star/StarCallAltar.tsx:248','sg-gacha-showcase','请星展示正文，留主按钮。'),
('15','S1','src/components/panels/star/starGuardians.css:1740','src/components/panels/star/StarCallRevealModal.tsx:367','sg-cinema-cards','10抽结果按移动2列，必须能滚到底部最后一项。'),
('16','S1','src/components/panels/tower/exploration/exploration.css:27','src/components/panels/tower/exploration/InkScrolls.tsx:198','xe-tabs','五境卷签导航滚动。'),
('17','S1','src/components/panels/tower/exploration/exploration.css:298','src/components/panels/tower/exploration/InkScrolls.tsx:217','xe-coda','探索卷尾正文，保持后果可达。'),
('18','S1','src/components/sect/sectRtsSandbox.css:213','src/components/sect/SectRtsStage.tsx:1772','rts-settings','长设定抽屉本地滚。'),
('19','S1','src/components/sect/sectRtsSandbox.css:453','src/components/sect/SectRtsStage.tsx:1582','rts-result-card','长战后纸面本地滚。'),
('20','S1','src/components/swordDeck/BattleStage.css:501','src/components/swordDeck/BattleStage.tsx:188','wj-stage','短横屏才有纵滚，保留 SpotlightCoach.tsx:118-123 的专用滚动处理。'),
('21','S1','src/components/world/worldPanels.css:324','src/components/combat/DuelStage.tsx:309','duel-result-card','只在 school/arena 的场景限定下生效；已核实际 DuelStage DOM。'),
('22','S1','src/styles/gear-redesign.css:79','src/components/panels/GearPanel.tsx:435-438','gear-tech-slots','gb-library 双层；外层标记433，内层真实滚才补。'),
('23','S1','src/styles/scene-arena.css:26','src/components/panels/ArenaPanel.tsx:571-572','arena-focus-card','外层 overflow:auto + 已标记内层 arena-invitation-scroll；若外层非滚则 clip；否则补。'),
('24','S1','src/styles/scene-laws.css:176,186','src/components/panels/LawsPanel.tsx:161','law-stage','小容器下整个 stage 纵滚，内层 law-leaf 166 已标记；祖先链需逐层露出。'),
('25','S1','src/styles/scene-talents.css:500','src/components/layout/SceneUi.tsx:140','scene-status','640以下星道横条；仅真实滚动时标记。'),
('26','S2','src/components/chronicle/InkAvgTheatre.css:213','src/components/chronicle/InkAvgTheatre.tsx:256','ink-avg-warning','错误段无限长/放大字时可滚；尽量全文换行，若仍限制高度给本地滚。'),
]
# Resolve exact known path for DuelStage instead of assuming.
duel=next(r['file'] for r in x['jsx'] if 'duel-result-card' in r['cls'])
scroll_rows=[tuple(('src/components/panels/ArenaPanel.tsx:302; '+duel+':309') if a[0]=='21' and j==3 else y for j,y in enumerate(a)) if a[0]=='21' else a for a in scroll_rows]
# Avoid unused contextual line on DuelStage; precise DOM line only.
scroll_rows=[tuple((duel+':309') if a[0]=='21' and j==3 else y for j,y in enumerate(a)) if a[0]=='21' else a for a in scroll_rows]
# Include actual source-based palette matrix from TS and CSS.
meta=re.findall(r"\s+(\w+): \{ subtitle: '[^']+', color: '(#[\da-f]+)'",Path('src/components/visuals/SixAttrRadar.tsx').read_text())
attr=[{'id':n,'color':c,'paperElevated':ratio(rgb(c),rgb('#fff9eb')),'lacquerElevated':ratio(rgb(c),rgb('#352318'))} for n,c in meta]
out={'schema':'dot2.u15.css-responsive-a11y.v1','sourceSHA':x['git'],'sourceScope':{'primary':x['cssFiles'],'aux':x['auxFiles'],'jsxNodes':len(x['jsx']),'note':'Tracked CSS and production TSX AST (test TSX excluded). Read-only audit; static selectors approximate, actual CSS fixture evidence separate.'},'inventory':x['inventory'],'widthCandidates':x['width'],'scrollCandidates':x['scroll'],'scrollManuallyConfirmed':[dict(zip(['id','priority','css','dom','selector','note'],r)) for r in scroll_rows],'keyframes':[{'file':k['file'],'line':k['line'],'name':k['name'],'ctx':k['ctx'],'references':k['refs'],'sameFileContainsReducedBlock':k['sameFileReduced'],'globalOrdinaryAnimationFallback':'src/styles/ink-theme.css:595-605,618-625; excludes ::backdrop unless separately guarded'} for k in x['keyframes']],'contrastStatic':{'literalPairsAssessed':directN,'literalPairsBelow45UnderEitherBase':pairs,'gradientPairsAssessed':gradientN,'gradientStopBelow45':grad,'attributePalette':attr},'chromiumFixture':f,'additionalChromiumFixture':q}
out['scrollManuallyConfirmed'][20]['note']='只在 school/arena 的场景限定下生效；已核实际 DuelStage DOM。'
for k in ('widthCandidates','scrollCandidates'):
 for r in out[k]:
  r['broadClassMatchCountShown']=len(r['refs'])
  if len(r['refs'])>5:r['refs']=r['refs'][:5]
p=D/'audit-generated.json';p.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
~~~

</details>
