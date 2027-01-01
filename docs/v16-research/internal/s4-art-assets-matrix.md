# S4｜全站美术资产、图像来源与同屏组合

快照 **93710ee938cedc473f05170d2dc3ae14164d4200**；src tree **4c4daa85b1e73aa6f209ae2dad642b2f4d25975f**。下表回答三件不同的事：文件在不在、当前代码能不能选到它、同一个屏幕状态是否会一起调用。任何一项都不代替真人访问频次或审美裁决。

## 分母与核对结果

|Git 跟踪目录|总文件|图像数|原图字节|非图像，不计张|
|---|---:|---:|---:|---|
|public/art/**（14 个一级子目录＋根文件）|596|**595 WebP**|22,346,286|unified/art-prompts.json，37,691 B|
|src/assets/**|615|**596 SVG＋15 WebP＝611**|1,644,234|palette.ts，13,432 B；3 个 WOFF2（具体入口 src/styles/fonts.css:5–25）|
|主范围合计|1,211|**1,206**|**23,990,520**|5|
|外围防漏：其余 public/**、src/** 中的独立图像|—|21|1,926,231|PWA 6、市场物件/河图 7、宗战 2、其他 6|
|本册逐件图片行|—|**1,227**|**25,916,751**|不计归档截图、构建缓存、内联节点或 CSS 重复声明|

按目录逐件清点与 RIFF/PNG/XML 头读数，不是按文件名猜尺寸。对 WebP 又用独立 Pillow 解码头核对；SVG 若仅有 viewBox 列后缀 vb，不将逻辑坐标当作实际屏幕 px。基线目视报告写“约 577”（docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:9–20）；此快照 public 有 595 张，比 577 多 18 张，不等于从某旧版“新加 18 张”，也不应算成 596 张。

### 五宇宙标签的证明边界

|标签|依据目视底本明示范围|此快照 public 张数|出处|
|---|---|---:|---|
|A 晨曦青绿|summit 17、mountain 22、unified/building 20|59|docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:13|
|B 暗黑星穹|guardians 60（包含战场小图）、enemies 40、star 3|103|docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:14|
|C 宣纸工笔|portraits 全部 12|12|docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:15|
|D Q 版战斗小人|hero 全部 5|5|docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:16|
|E 灰炭背景|scene-cave、scene-market、scene-sanctuary、scene-alchemy、scene-astral 共 5；不含 hub-mountain/spirit/hall|5|docs/v16-research/01-VISUAL-BASELINE-EYEWITNESS.md:17|
|?（?¹ 是同批制图，非已验定族）|351 个其他 unified 的生产绘本族可对照；还有 60 个其他目录/根件，底本无逐件标注。src/assets 的 611 和外围 21 也非该报告的逐图判断。|411|src/data/unifiedArtManifest.ts:16–23,31–59；public/art/unified/art-prompts.json:24,43,62,89|

595 张逐件有标签和用途。“?¹”保留产线信息但不借“等”把 351 件未获逐图判定的器材加入 A 的目击计数；“?”不是第六画风。没有把法宝和主角同屏当成法宝必属 D，或把每个暗场都塞进 E。样张品质/重绘取舍由后续美术负责人判断。

### 引用的七种互斥状态（主范围）

|状态|件数|如何读这一列|
|---|---:|---|
|定址|41|正式源含确切路径；样例 src/components/layout/SceneUi.tsx:46–76,133–135。多个路径键可能指向同一图。有动态证据者优先列作造址：41 不是所有含字面引用的资产数。|
|造址|182|由具体 id/枚举/相对路径解析成图并可在渲染点请求。典型 src/data/towerEcology.ts:345–429 → src/components/towerInk/sprites.ts:39–108；不能因整串 URL 不在代码中而判孤儿。|
|登记|371|palette 的 (category,id) 与 public/art/unified/*/*.webp 双向差集为空，见 src/data/unifiedArtManifest.ts:16–23,47–59,72–95，scripts/audit-unified-art.mjs:48–59。报告分出表行、解析器、类型消费者；能查到某键不是每张都实际显示。错键/不存在的 id 可回默认。|
|预取|49|src/data/itemArt.ts:3–5,13–16,42–47＋src/components/panels/tower/TowerPreparation.tsx:433–443：只有已联网且有 SW controller 才根据持有法宝前 6 个设置 Image.src；稳定档外不一定发请求，非挂载 DOM。|
|旧登记|519|v8-21b 的 marks 15 件（src/data/itemArt.ts:6–9,17–21；现行预取只给 relic:）；v8-22b 的 460 件在 src/data/natalCraft/art.ts:6–14,91–94 注册；v8-23b 的 44 件被 src/data/natalCraft/lifetimeArt/index.ts:6–7,45–53 登记。对这三个集未发现现行界面 load→display 的完整调用链；不是“从未被代码引用”。|
|制图|15|src/assets/unified 的 15 张联系表由 scripts/generate-unified-art.mjs:171–194 按页写出。它们不是 public 展示小图，也不是无归属文件。|
|无链（限定当前正常生产代码/合法输入）|**29**|v8-28c 28 张的目录/URL 不在当前 import 或 glob 范围，历史清单在 docs/development/V8-28C/FILES.txt:589–616；另一个是 public/art/weapons/spirit_spring.webp：src/engine/towerInkState.ts:9–11 合法兵形不含灵泉，src/data/towerEcology.ts:378–387 分开 props/ 和 weapons/。src/components/towerInk/guardiansPaint.ts:143 取的是 props/spirit_spring，两个文件 SHA-256 均等于 444a5bd32e222397a66c17320e222cc9d80828e8022bb7339f9420a786d7cc6f。不同路径不能抵消。|

七类合计 1,206。以上“无链”非“可删除清单”：其他版本、离线生产资料和手输外部 URL 不在审计范围。**反向缺件也分开**：src/data/towerEcology.ts:355–357 能生成 15 个 guardians/sprites/*-awakened.webp，但实际战场目录只有 15 张普通态；src/components/towerInk/sprites.ts:59–65 未得觉醒小人图时回退普通。外层 guardians/*-awakened.webp 的 15 张大立绘俱在，另由 src/components/panels/star/GuardianPortrait.tsx:28–37 消费；两套不是一回事。

**构建反证**：主控从同一源码树构建的 dist，逐内容 SHA-256 扫独立 WebP/SVG/PNG。595/595 public 图都作为静态文件存在（即使是上述无链副本）；64/64 个 v8-21b 图均找到同字节独立文件；460＋44＋28＋15＝547 个其他 src/assets 图无同字节独立图；外围 21 个命中 15，未命中的是旧塔 pool/pool-phone、3 张 wash 与 ink-moon 矢量稿。这是“入独立资源”检查，不拿它等同“实际用过”，也不单凭字节不存在排除转码、内嵌或历史工具。

## 同屏矩阵与 Top 10

H＝非全屏五域壳，src/App.tsx:760–771,892–898 在相应域且无闭关/战斗等全屏状态挂载；src/components/shell/FiveDomainDock.tsx:29,82–84,105–112 经可见性过滤画出 A 的 tab 图，确切键见 src/data/fiveDomainsContract.ts:56,70,84,98,112。F＝SceneFrame 的 variant；src/components/layout/SceneUi.tsx:46–76,133–135 确定它的底图。两者都区别于全屏盖层、已经选装但尚未解码的图片、资源预取与输入事件。这里“可同屏”指 **同一状态选中且有像素输出机会**，不是跨标签累加。高频/低频是结构暴露（首屏/按条件出现/深层一次），没有用户访问遥测。

**Top 10 的选择规则**：一个确定状态的严格 A–E 族数降序；同数先不依赖通用底栏也有多族的正文/实战，再排需 H 的组合，同档以以下固定次序列出。只列有两种以上已归族资源的状态。是有证据的混用位置索引，不是风格好坏、曝光概率或重绘工单；不重复把同场试演计成另一种冲突。

|项|屏 / 出现条件|具名混用族|行为证据，附反例|
|---:|---|---|---|
|1|剧情剧场·东方长凡星影第二拍（条件事件/重放）|**B+C+E**|src/data/sageEchoes.ts:45–59 明示 lantern、左东方长凡＋右主角；src/components/modals/StoryTheatreModal.tsx:328–333,355–360 传 echo.mood；src/components/chronicle/InkAvgBlocking.ts:8–14,24–29,39–51 侧入不清另一侧，src/components/chronicle/InkAvgScene.tsx:7–10,98–105,129–141 选择 scene-market＋两幅像。不计候场预取。|
|2|演武·塔战画布（进入实战后）|**B+D**|src/components/panels/CombatPanel.tsx:240–243,269–275 开全屏；src/components/towerInk/figures.ts:129–148,511–525 主角五兵形与敌小人/王同画，src/components/towerInk/sprites.ts:71–88 分路。解码失败有本地回绘，不保证每次初帧显示；不把已隐藏 H 加回 A。|
|3|镇世碑·王战画布（日常/真杀）|**B+D**|src/components/worldBoss/WorldBossStage.tsx:108–116,138–146,331–345,394–404,591–604 复用 painter，src/data/worldBossArt.ts:14–59,68–82 取塔王/随从原型。大厅选王只有 B 像，不能把 D 搬到选王稍图。|
|4|洞府·已摆普通建筑的阵图|**A+E**|src/components/panels/CavePanel.tsx:732,974–978、src/components/layout/SceneUi.tsx:47,73，建筑图由 src/components/visuals/Garden.tsx:19–32、src/data/unifiedArtManifest.ts:90–95 解析。仅有裸空地 tile 或生长期 stage，不单凭它认 A。|
|5|铸剑炉·中台（二级标签）|**A+E**|src/components/panels/ForgeHallPanel.tsx:127,161–169 中央 bagua_furnace＋forge 底，src/components/layout/SceneUi.tsx:52,73 是 scene-alchemy。并非丹房主台。|
|6|万宝仙坊·已开常市／掌柜横幅|**C+E**|src/components/panels/MarketPanel.tsx:113,136–142，src/components/panels/market/CommonMarket.tsx:135–149 实取 lantern-keeper；src/components/layout/SceneUi.tsx:50,73 选 market 背景；src/components/panels/market/marketHall.css:459–464 窄屏调整位置。夜市不可叠算常市掌柜。|
|7|请星台·正常抽卡池（解锁，非全屏揭示）|**A(H)+B**|src/components/panels/ArmoryDomainHub.tsx:243–251，src/components/panels/TalentsPanel.tsx:377,403–406；src/components/panels/star/StarCallAltar.tsx:164–169,253–258 取池图、招式图和护道人立绘。talents 的 spirit/sky 不是 E。|
|8|藏剑阁·装备（非全屏）|**A(H)+E**|H 与 src/components/panels/ArmoryDomainHub.tsx:243–255 同时可见；src/components/panels/GearPanel.tsx:410 → src/components/layout/SceneUi.tsx:51。法宝又有统一图/矢量回退（src/components/relic/Portrait.tsx:21–45,69–87），不能按 Q 版主角归 D。|
|9|铭纹殿·炼器（非全屏）|**A(H)+E**|src/components/panels/ArmoryDomainHub.tsx:248–253、src/components/panels/RefiningPanel.tsx:85–88,173–183 与 src/components/layout/SceneUi.tsx:49。器物与 refining 局部特效只记同批制图。|
|10|历世器录·器缘（非全屏）|**A(H)+E**|src/components/panels/ArmoryDomainHub.tsx:251–255 切 annals，src/components/panels/AnnalsHallPanel.tsx:98–103 → src/components/layout/SceneUi.tsx:53。A 来自 H，不是册中器物的目视标签。|

|其他必查状态|具体选择 / 互斥点|证据|
|---|---|---|
|演武阈门 / 整备|A 塔楼与 Canvas 远景、SVG 光圈；护道整备页在 sheet 里画 B，不将可能被盖住的塔楼算成同屏。|src/components/panels/tower/TowerThreshold.tsx:56–74,328；src/components/panels/tower/TowerPreparation.tsx:348,464,533|
|修行·打坐 / 经脉|A 山景与衣袍同族；胎息带与岩印另走 SVG。meridian 默认背景虽在 F 映射，专用样式隐藏底和遮罩。|src/App.tsx:849–854；src/components/panels/CultivationHub.tsx:176–192；src/components/hub/CloudSeat.tsx:22–61,87–115；src/styles/scene-meridian.css:6|
|仙山全景|A 图、建筑、雾或失败回退＋A 底栏，不把旧 HubMountain 整屏与当下的 MountainSlot 叠加。|src/App.tsx:830–836；src/components/mountain/ImmortalMountainMap.tsx:342,355,404–407；src/data/fiveDomainsContract.ts:143–150,192–344|
|山河总览|A 地标，牌局入口引用统一法宝（?¹）；山河卷轴另状态会隐藏 H。|src/App.tsx:766–771,820–829；src/components/world/WorldDomainHub.tsx:52,62,71,80,88,159|
|控火丹房|spirit/hall、spirit/ding 未获五族命名；炉本体是实图，通风与香烟不是。**不能凭“丹房”一词把 forge/refining 的 E 承接到此**。|src/components/layout/SceneUi.tsx:48–49,52；src/components/panels/AlchemyPanel.tsx:353,380；src/components/visuals/BronzeFurnace.tsx:26–42；src/styles/scene-alchemy.css:7|
|宗门·山门 / 弟子回信|主场为 E＋灵脉内联图；有信时 C 弟子像在独立弹层，背景是否露出受遮罩影响，不列为稳定正文混用。|src/components/panels/SectPanel.tsx:243–258,272–286；src/components/layout/SceneUi.tsx:60；src/components/sect/sectDisclosureView.tsx:99–112；src/components/visuals/SpiritVeinMap.tsx:54–90|
|天骄论道台|arena 选 E；决斗另走 DuelStage canvas，不能套 towerInk 的 D+B 名录。|src/components/panels/ArenaPanel.tsx:304,350,415–417,458；src/components/layout/SceneUi.tsx:64；src/components/combat/DuelStage.tsx:128–147,283–287|
|镇世碑选王|B 王像＋未归类 hub-mountain；失败回退徽章；不与下一步的 B+D 实战共算。|src/components/worldBoss/WorldBossStage.tsx:586–604；src/components/worldBoss/WorldBossHall.tsx:140–155；src/data/worldBossArt.ts:14–59；src/components/layout/SceneUi.tsx:63|
|探幽/渡口|横/竖幅是 picture 的择一分支，不能仅凭同组件引用两张便认定混用；exploration 10 张未被目视底本定族。|src/components/panels/tower/exploration/Painting.tsx:10–22,31–45；src/components/panels/prestige/FerryStage.tsx:26|
|剧情仅 NPC|C 与 gate/snow/blade/incense 等对应的 E；没有星影不算 B，传入 landscapeArt 时默认底不挂。|src/components/chronicle/InkAvgScene.tsx:7–10,98–116,129–140；src/components/chronicle/InkAvgBlocking.ts:36–51|
|免费同敌试演|实际重放复用 InkDuel；输入/选择页不当作实战图，已计实战的状态不重复排名。|src/components/panels/tower/PracticeRoom.tsx:29–34,109–110,128；src/components/towerInk/figures.ts:129–148,511–525|

### 已实际打开的画面（与静态组合分开）

冻结快照外置生产构建，Node 24、Dot 云 Chromium 158.0.8127.0，390×844、DPR 2、触摸模拟、reduced-motion。仅测试用已序列化和 parseSave 成功的 V22 fixture（基于 06_endgame_ascension，F600/R10、解锁各系统、不含待择命）；隔离页面本地 route.fulfill 供应 dist，SW 禁用，与真人存档或网络返回无关。逐状态读取图片：非零矩形与视口相交、祖先 display/visibility/opacity 未隐藏、complete 且 naturalWidth>0 的 currentSrc 去重；另统计 in-view 元素含伪元素的 computed background-image 地址。它证明这些状态的**资源选择与解码/样式引用**，不证明无其他元素遮挡、Canvas 像素、实际访问频率或控件可触达；程序化点击只用于进入分支。该次云环境重置，原临时日志未封存，下面只记录已返回的读数；其余矩阵格是可按行号复查的静态链。

|状态|已解码视口 img URL / 样式背景 URL（分别去重，不可相加当张数）|
|---|---:|
|演武阈门|15 / 0|
|修行台·坐禅|14 / 0|
|藏剑阁|13 / 1|
|铸剑炉|14 / 0|
|铭纹殿|14 / 0|
|历世器录|15 / 0|
|请星台|21 / 2|
|仙山|14 / 0|
|洞府|11 / 0|
|万宝仙坊·该次返回|9 / 3|

演武样本输出包括五域 dock、coffer_vessel、summit/combat、hub-mountain 及 HUD 图。修行样本含 summit/cloud、crown、stone、storm。另一个触屏路径曾有定位/点按超时，不进入本表；不得由前两行推导其余场景在玩家端都高频，或“单张背景图只有一种画风”。不把视口交集当逐像素可见认证。

## 图像、CSS、内联图元各自承担什么

|高频视觉位|事实 / 反例|证据|
|---|---|---|
|主按钮、次按钮、强化交易|底色、边框、禁用态由 CSS/渐变承担，数量/图标为子内容，不能以按钮数替代素材数。|src/styles/ink-theme.css:239–255；src/components/gameUi/ActionForgeButton.tsx:40,65–73；src/components/gameUi/game-ui.css:192–216|
|导航锁与提示|底栏主体为图片，锁为 Lucide；红点/玉点是徽标/DOM。|src/components/shell/FiveDomainDock.tsx:105–122；src/components/shell/fiveDomains.css:551–581|
|战斗气血与盾|旧实战 track/fill 用宽度，塔战/镇世护道气血缩放；战斗头像另用图片。|src/components/combat/DuelStage.tsx:362–371；src/components/towerInk/InkDuel.tsx:444–453；src/components/worldBoss/WorldBossStage.tsx:352–367,394–405|
|考题红圈 / 破法提示|位置/封印/时窗/按键文字由导演状态进入 DOM，不是按帧换图。|src/components/towerInk/ExamRail.tsx:6–28|
|坐禅气海|衣袍/云台有图；按钮百分比、影、丹、岩印、衣带和吐纳轨迹为 DOM/SVG。|src/components/hub/CloudSeat.tsx:87–124|
|经脉与穴道|山水内景和经线为 SVG，点选穴位、详情和路线控件为交互元素，meridian 底图被隐藏。|src/components/panels/meridian/InnerLandscape.tsx:20–38；src/components/panels/MeridianPanel.tsx:420,717–775；src/styles/scene-meridian.css:6|
|星盘、星印|SVG 轨道与按位置渲染的星印按钮。|src/components/visuals/StarChart.tsx:35–55,75–109|
|宗门舆图、洞府路线|前者 SVG 绘地貌和连线，后者地图路点与连线；洞府建筑实图，升级点为 DOM。|src/components/visuals/SpiritVeinMap.tsx:54–90,130；src/components/panels/cave/Campaign.tsx:42–50,67–77；src/components/visuals/Garden.tsx:19–39|
|丹炉/铸剑炉|鼎本身是 WebP，风门和香烟 SVG；铸剑炉中央同样有 bagua_furnace 实图，不能列为“纯 CSS”。|src/components/visuals/BronzeFurnace.tsx:20–42；src/components/panels/ForgeHallPanel.tsx:161–169|
|宝箱、宝盆、卡框|宝匣和宝盆有不同确切文件；品阶边框也引图。数量/进度/按钮/弹层与它们是不同层。|src/components/panels/tower/GrandTowerWidgets.tsx:178–182,244；src/components/panels/tower/TowerThreshold.tsx:328；src/components/visuals/RarityFrame.tsx:5–9|
|法宝展示、格子|同形且有实图时优先；非同形及未覆盖可回 SVG/自绘。普通 ItemMark 走图片、加载失败另降级，格子骨架是 DOM。|src/components/relic/Portrait.tsx:20–45,69–87；src/components/ItemMark.tsx:116–147；src/components/gameUi/GameSlotGrid.tsx:35–49|
|演武阈门及飞行特效|阈门 Canvas＋SVG 光圈＋塔图；实战异步取图，图未解码可回画，不将回退效果误称另一个资源文件。|src/components/panels/tower/TowerThreshold.tsx:56–75；src/components/towerInk/sprites.ts:39–55,118–137；src/components/towerInk/paint.ts:263–276|
|剧情气候、井、地图热点|SVG/颜色/轨迹与 CSS 和背景可同时出现；没有依 SVG 复杂程度进行美术质量判断。|src/components/chronicle/InkAvgScene.tsx:12–22,66–95,129–140；src/components/panels/star/StarTheatreLand.tsx:6–28,75–81；src/components/panels/tower/exploration/Painting.tsx:41–56|
|通用图标|GameIcons 的 info/back 等走独立 HUD 图，另有返回 svg 分支；InkGlyph 有 item 与无 item 两条输出路。|src/components/visuals/GameIcons.tsx:51,101–117,176–181；src/components/visuals/InkGlyph.tsx:166–176|

### 最小复跑与范围

仓库根目录运行以下只读命令。要复核计数先读取固定版本而不是把文档截图或 node_modules 纳入；要复核引用，再以具体枚举在相应构造与渲染处交叉，而非仅搜 basename。

~~~sh
git rev-parse HEAD HEAD:src
git ls-tree -r --name-only 93710ee938cedc473f05170d2dc3ae14164d4200 -- public/art src/assets
git ls-files public/art src/assets | grep -Ei '\.(webp|svg|png|jpe?g|gif|ico|avif|bmp)$' | wc -l
rg -n 'ART_ROOT|guardianSpriteAsset|weaponSpriteAsset|resolveUnifiedAsset|import\.meta\.glob' src/data
rg -n 'v8-28c|loadNatalPlate|loadLifetimePlate|loadItemArt' src --glob '!*.test.*' --glob '!*.svg'
sha256sum public/art/{weapons,props}/spirit_spring.webp
~~~

本表不包含研究档案的截图、设计师主观判断、外站图片以及发布后流量。单档可能有多个调用来源；精确行号锚在给定 commit；次目录的材质校样、未命中深层入口和当前可请求的同名物用不同状态表达。下面保留全部目录、所有独立图的逐件表，以及附加的字面绘制节点索引。


## 目录尺寸账

每个目录只计直属图片，X×Y：张数；SVG 若仅有 viewBox 加 vb（非物理像素）。
|目录|图数|字节 B|画布 W×H：张数|
|---|---:|---:|---|
| public | 1 | 418 | 64×64 vb：1 |
| public/art | 6 | 288202 | 1376×768：6 |
| public/art/enemies/bosses | 30 | 2134516 | 384×384：25；768×768：5 |
| public/art/enemies/sprites | 10 | 533176 | 512×512：10 |
| public/art/exploration | 10 | 1101400 | 840×1493：4；1440×810：3；1440×652：1；730×1297：1；1440×720：1 |
| public/art/guardians | 45 | 3517500 | 512×512：30；768×240：15 |
| public/art/guardians/sprites | 15 | 899638 | 512×512：15 |
| public/art/hero | 5 | 261698 | 512×512：5 |
| public/art/icons/factions | 6 | 52458 | 128×128：6 |
| public/art/icons/star | 6 | 48526 | 128×128：6 |
| public/art/mountain | 1 | 583860 | 1920×1280：1 |
| public/art/mountain/buildings | 12 | 1031016 | 512×512：12 |
| public/art/mountain/tabs | 5 | 127292 | 256×256：5 |
| public/art/mountain/world | 4 | 107130 | 256×256：4 |
| public/art/portraits | 12 | 567670 | 363×360：3；386×360：1；353×366：1；355×360：1；382×366：1；356×366：1；357×366：1；344×360：1；373×360：1；349×360：1 |
| public/art/props | 6 | 116050 | 256×256：5；128×128：1 |
| public/art/spirit | 4 | 510006 | 1586×992：2；864×864：1；960×960：1 |
| public/art/star | 3 | 193228 | 768×280：3 |
| public/art/summit | 17 | 1570072 | 1586×992：6；300×300：4；940×182：1；510×499：1；510×543：1；510×478：1；700×992：1；510×520：1；1024×576：1 |
| public/art/unified/building | 20 | 478364 | 256×256：17；512×256：1；512×512：1；256×512：1 |
| public/art/unified/curio | 30 | 555882 | 256×256：30 |
| public/art/unified/dao | 7 | 161980 | 256×256：7 |
| public/art/unified/herb | 19 | 401392 | 256×256：19 |
| public/art/unified/hud | 16 | 307492 | 256×256：16 |
| public/art/unified/pill | 108 | 2868120 | 256×256：108 |
| public/art/unified/rarity | 5 | 102546 | 256×256：5 |
| public/art/unified/realm | 12 | 281776 | 256×256：12 |
| public/art/unified/refining | 3 | 87674 | 256×256：3 |
| public/art/unified/relic | 49 | 942446 | 256×256：48；512×512：1 |
| public/art/unified/resource | 24 | 426586 | 256×256：24 |
| public/art/unified/seed | 19 | 418330 | 256×256：19 |
| public/art/unified/spirit-fire | 5 | 89848 | 256×256：5 |
| public/art/unified/stage | 4 | 74938 | 256×256：4 |
| public/art/unified/star-core | 14 | 263370 | 256×256：14 |
| public/art/unified/sword | 5 | 214858 | 512×512：5 |
| public/art/unified/technique | 18 | 407152 | 256×256：18 |
| public/art/unified/tile | 3 | 50498 | 256×256：3 |
| public/art/unified/title | 3 | 71968 | 256×256：3 |
| public/art/unified/tower | 7 | 171090 | 256×256：7 |
| public/art/vfx/impacts | 4 | 92514 | 256×256：4 |
| public/art/vfx/projectiles | 9 | 45642 | 128×128：9 |
| public/art/vfx/slashes | 4 | 57504 | 256×256：4 |
| public/art/vfx/zones | 4 | 90534 | 256×256：4 |
| public/art/weapons | 6 | 40344 | 128×128：6 |
| public/icons | 5 | 196149 | 192×192：2；512×512：2；180×180：1 |
| src/assets/unified | 15 | 626138 | 624×520：8；624×416：4；624×312：2；624×208：1 |
| src/assets/v8-21b-items/marks | 15 | 20089 | 320×320：15 |
| src/assets/v8-21b-items/portraits | 49 | 252222 | 320×320：49 |
| src/assets/v8-22b-natal/micro | 230 | 325657 | 96×96：230 |
| src/assets/v8-22b-natal/regular | 230 | 355088 | 96×96：230 |
| src/assets/v8-23b-relics/micro | 22 | 23033 | 96×96：22 |
| src/assets/v8-23b-relics/regular | 22 | 26561 | 96×96：22 |
| src/assets/v8-28c | 28 | 15446 | 24×24 vb：28 |
| src/components/panels/market | 7 | 796580 | 950×760：4；1000×600 vb：1；1400×560：1；1400×788：1 |
| src/components/panels/tower | 2 | 494042 | 1024×1536：1；1536×1024：1 |
| src/components/sect | 2 | 428892 | 880×880：1；1080×1080：1 |
| src/pwa | 1 | 4986 | 512×512：1 |
| src/styles | 3 | 5164 | 85×80：1；160×100：1；147×83：1 |

## 代码绘制补充索引

生产 src/ 非测试 TSX 的字面起始标签；同一行多次保留。lucide、路径组件、CSS 伪元素不在此词法计数内。
|文件|SVG 行|Canvas 行|
|---|---|---|
| src/audio/SoundSeal.tsx | 12 | — |
| src/components/artifacts/ArtifactHallModal.tsx | 66,73,81,88,95,102,109,116,123,218 | — |
| src/components/chronicle/ChronicleBook.tsx | — | 47 |
| src/components/chronicle/InkAvgScene.tsx | 30,48,70,135 | — |
| src/components/chronicle/StoryFigure.tsx | 9 | — |
| src/components/chronicle/StoryRite.tsx | 26,50 | — |
| src/components/chronicle/TiandaoVignette.tsx | 110 | — |
| src/components/gameUi/HandCoach.tsx | 12 | — |
| src/components/hub/CloudSeat.tsx | 12,52,57,95,106,110,116 | — |
| src/components/layout/RetreatActions.tsx | 176,186,196 | — |
| src/components/modals/DaoBodySheet.tsx | 87,101 | — |
| src/components/modals/LightningRitual.tsx | 53 | — |
| src/components/modals/OfflineBriefingModal.tsx | 112 | — |
| src/components/onboarding/StrongTutorialOverlay.tsx | 196 | — |
| src/components/panels/CavePanel.tsx | 74,754,956,1025 | — |
| src/components/panels/GearPanel.tsx | 173 | — |
| src/components/panels/MarketPanel.tsx | 22 | — |
| src/components/panels/MeridianPanel.tsx | 420 | — |
| src/components/panels/cave/Campaign.tsx | 40,75 | — |
| src/components/panels/cave/ValleyBattle.tsx | 237 | 216 |
| src/components/panels/cave/ValleyLotus.tsx | 75 | — |
| src/components/panels/cave/ValleySeals.tsx | 9,33,102 | — |
| src/components/panels/market/AntiqueArt.tsx | 45,52 | — |
| src/components/panels/market/AntiqueSeats.tsx | 15 | — |
| src/components/panels/market/CommonMarket.tsx | 72 | — |
| src/components/panels/market/Gathering.tsx | 152 | — |
| src/components/panels/market/GatheringPortrait.tsx | 11 | — |
| src/components/panels/market/NightArt.tsx | 8,72 | — |
| src/components/panels/market/SpiritCard.tsx | 27 | — |
| src/components/panels/meridian/InnerLandscape.tsx | 7 | — |
| src/components/panels/meridian/MeridianJournal.tsx | 129 | — |
| src/components/panels/meridian/TrialFlow.tsx | 51 | — |
| src/components/panels/meridian/TrialLandscape.tsx | 8,46 | — |
| src/components/panels/prestige/DestinyStage.tsx | 27 | — |
| src/components/panels/prestige/FerryRitualDestinations.tsx | 31 | — |
| src/components/panels/prestige/FerryStage.tsx | 30,106 | — |
| src/components/panels/prestige/PrestigeSpotlight.tsx | 9 | — |
| src/components/panels/prestige/SkyPainting.tsx | 33,85 | — |
| src/components/panels/star/ChartCompass.tsx | 36,68,116,133 | — |
| src/components/panels/star/GuardianPortrait.tsx | 50 | — |
| src/components/panels/star/StarOmenArt.tsx | 16,25 | — |
| src/components/panels/star/StarTheatreLand.tsx | 10 | — |
| src/components/panels/star/lawsSky.tsx | 30,118 | — |
| src/components/panels/tower/BuildRibbon.tsx | 32 | — |
| src/components/panels/tower/TowerJourneys.tsx | 36 | — |
| src/components/panels/tower/TowerThreshold.tsx | 65 | 63 |
| src/components/panels/tower/exploration/InkScrolls.tsx | 29 | — |
| src/components/panels/tower/exploration/Painting.tsx | 44,71,91,98,105,112 | — |
| src/components/relic/Duel.tsx | 127 | — |
| src/components/relic/Portrait.tsx | 69 | — |
| src/components/relic/Regalia.tsx | 14 | — |
| src/components/sect/SectLotus.tsx | 21 | — |
| src/components/sect/SectMuster.tsx | — | 108,108 |
| src/components/sect/SectRtsSpotlight.tsx | 70 | — |
| src/components/sect/SectRtsStage.tsx | 2048 | 1520,1521 |
| src/components/sect/SectRtsTutorial.tsx | — | 92,93 |
| src/components/sect/VeinBattleSketch.tsx | 12 | — |
| src/components/swordDeck/BattleField.tsx | 120,173 | — |
| src/components/swordDeck/BattleFx.tsx | 138,178 | — |
| src/components/swordDeck/BattleHand.tsx | 75 | — |
| src/components/swordDeck/BattleStage.tsx | 104,208 | — |
| src/components/swordDeck/Scroll.tsx | 69 | — |
| src/components/swordDeck/SpotlightCoach.tsx | 186 | — |
| src/components/swordDeck/SwordGate.tsx | 14 | — |
| src/components/swordDeck/TowerForms.tsx | 17 | — |
| src/components/swordDeck/TutorialDraft.tsx | 13,30,115 | — |
| src/components/towerDream/DreamArts.tsx | 13 | — |
| src/components/towerDream/TowerDream.tsx | — | 192 |
| src/components/towerInk/InkDuel.tsx | — | 400 |
| src/components/visuals/Armament.tsx | 27 | — |
| src/components/visuals/BronzeFurnace.tsx | 32,41 | — |
| src/components/visuals/FarmSprout.tsx | 30 | — |
| src/components/visuals/GameIcons.tsx | 102,117,146,157,205 | — |
| src/components/visuals/Garden.tsx | 47 | — |
| src/components/visuals/InkGlyph.tsx | 176 | — |
| src/components/visuals/SixAttrRadar.tsx | 55 | — |
| src/components/visuals/SpiritVeinMap.tsx | 56,85 | — |
| src/components/visuals/StarChart.tsx | 38,77 | — |
| src/components/world/JourneyVignette.tsx | 14 | — |
| src/components/world/WorldInk.tsx | 5,55 | — |
| src/components/world/WorldPainting.tsx | 104 | — |
| src/components/world/WorldScroll.tsx | 220,235 | — |
| src/components/worldBoss/WorldBossHall.tsx | 84,92,101,108,116 | — |
共 83 文件、139 个 SVG、11 个 Canvas 字面开标签。

## 逐件原图账（1,206 主范围＋21 外围）

|仓库路径|画布 W×H|字节|宇宙|引用状态|出现位置（不代表用户频次）|文件:行/键链|
|---|---|---:|---|---|---|---|
| `public/art/enemies/bosses/abyss_lord-enraged.webp` | 384×384 | 54164 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:28 |
| `public/art/enemies/bosses/abyss_lord.webp` | 384×384 | 50132 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:28 |
| `public/art/enemies/bosses/ancient_emperor-enraged.webp` | 384×384 | 75810 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:31 |
| `public/art/enemies/bosses/ancient_emperor.webp` | 384×384 | 52092 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:31 |
| `public/art/enemies/bosses/bone_furnace-enraged.webp` | 384×384 | 74808 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:22 |
| `public/art/enemies/bosses/bone_furnace.webp` | 384×384 | 54290 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:22 |
| `public/art/enemies/bosses/calamity_lotus-enraged.webp` | 384×384 | 74678 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:24 |
| `public/art/enemies/bosses/calamity_lotus.webp` | 384×384 | 53464 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:24 |
| `public/art/enemies/bosses/glaze_crow-enraged.webp` | 384×384 | 70848 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:23 |
| `public/art/enemies/bosses/glaze_crow.webp` | 384×384 | 45572 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:23 |
| `public/art/enemies/bosses/immovable_king-enraged.webp` | 384×384 | 62622 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:26 |
| `public/art/enemies/bosses/immovable_king.webp` | 384×384 | 70268 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:26 |
| `public/art/enemies/bosses/iron_general-enraged.webp` | 384×384 | 67132 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:20 |
| `public/art/enemies/bosses/iron_general.webp` | 768×768 | 109564 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:20 |
| `public/art/enemies/bosses/iron_rhino-enraged.webp` | 384×384 | 72402 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:21 |
| `public/art/enemies/bosses/iron_rhino.webp` | 768×768 | 100658 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:21 |
| `public/art/enemies/bosses/lantern_ape-enraged.webp` | 384×384 | 82396 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:19 |
| `public/art/enemies/bosses/lantern_ape.webp` | 768×768 | 97778 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:19 |
| `public/art/enemies/bosses/mirage_immortal-enraged.webp` | 384×384 | 80016 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:25 |
| `public/art/enemies/bosses/mirage_immortal.webp` | 384×384 | 59108 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:25 |
| `public/art/enemies/bosses/nether_dragon-enraged.webp` | 384×384 | 82132 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:27 |
| `public/art/enemies/bosses/nether_dragon.webp` | 384×384 | 47828 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:27 |
| `public/art/enemies/bosses/python_king-enraged.webp` | 384×384 | 70866 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:17 |
| `public/art/enemies/bosses/python_king.webp` | 768×768 | 71546 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:17 |
| `public/art/enemies/bosses/star_devourer-enraged.webp` | 384×384 | 68090 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:29 |
| `public/art/enemies/bosses/star_devourer.webp` | 384×384 | 70502 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:29 |
| `public/art/enemies/bosses/tiger_king-enraged.webp` | 384×384 | 83630 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:18 |
| `public/art/enemies/bosses/tiger_king.webp` | 768×768 | 113826 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:18 |
| `public/art/enemies/bosses/tribulation_corpse-enraged.webp` | 384×384 | 59088 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:30 |
| `public/art/enemies/bosses/tribulation_corpse.webp` | 384×384 | 59206 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:364 → src/components/towerInk/sprites.ts:75–81；ID src/data/towerEcology.ts:30 |
| `public/art/enemies/sprites/archer_spirit.webp` | 512×512 | 61578 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:9 |
| `public/art/enemies/sprites/blink_assassin.webp` | 512×512 | 58968 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:11 |
| `public/art/enemies/sprites/bomber_spider.webp` | 512×512 | 51112 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:7 |
| `public/art/enemies/sprites/brood_mother.webp` | 512×512 | 42654 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:13 |
| `public/art/enemies/sprites/juggernaut_ram.webp` | 512×512 | 63274 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:12 |
| `public/art/enemies/sprites/laser_obelisk.webp` | 512×512 | 44006 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:14 |
| `public/art/enemies/sprites/shaman_lantern.webp` | 512×512 | 57612 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:10 |
| `public/art/enemies/sprites/shield_guard.webp` | 512×512 | 63842 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:8 |
| `public/art/enemies/sprites/swarm_mite.webp` | 512×512 | 58128 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:5 |
| `public/art/enemies/sprites/wolf_stalker.webp` | 512×512 | 32002 | B | 造址 | 战斗中·按敌 | src/data/towerEcology.ts:360 → src/components/towerInk/sprites.ts:71–73；ID src/data/towerEcology.ts:6 |
| `public/art/exploration/ferry-p.webp` | 840×1493 | 106198 | ? | 造址 | 条件/深层 | src/components/panels/prestige/FerryStage.tsx:26；src/components/panels/prestige/ferry-ritual.css:99,266；src/styles/scene-prestige.css:72,667；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/ferry.webp` | 1440×652 | 90672 | ? | 造址 | 条件/深层 | src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/kiln-p.webp` | 840×1493 | 111048 | ? | 造址 | 条件/深层 | src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/kiln.webp` | 1440×810 | 112670 | ? | 造址 | 条件/深层 | src/components/panels/cave/Campaign.css:204；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/pool-p.webp` | 840×1493 | 115416 | ? | 造址 | 条件/深层 | src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/pool.webp` | 1440×810 | 114740 | ? | 造址 | 条件/深层 | src/components/panels/cave/Campaign.css:205；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/star-p.webp` | 840×1493 | 107794 | ? | 造址 | 条件/深层 | src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/star.webp` | 1440×810 | 113914 | ? | 造址 | 条件/深层 | src/components/panels/cave/Campaign.css:207；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/tomb-p.webp` | 730×1297 | 117124 | ? | 造址 | 条件/深层 | src/components/swordDeck/BattleStage.css:398；src/components/swordDeck/desk.css:117；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/exploration/tomb.webp` | 1440×720 | 111824 | ? | 造址 | 条件/深层 | src/components/panels/cave/Campaign.css:206；src/components/swordDeck/BattleStage.css:27；src/components/swordDeck/desk.css:24；src/components/panels/tower/exploration/Painting.tsx:10–22,31–37 |
| `public/art/guardians/bai_ningbing-awakened.webp` | 512×512 | 92644 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:306 |
| `public/art/guardians/bai_ningbing-ult.webp` | 768×240 | 63054 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:306 |
| `public/art/guardians/bai_ningbing.webp` | 512×512 | 78978 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:306 |
| `public/art/guardians/bo_qing-awakened.webp` | 512×512 | 88552 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:269 |
| `public/art/guardians/bo_qing-ult.webp` | 768×240 | 58608 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:269 |
| `public/art/guardians/bo_qing.webp` | 512×512 | 79666 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:269 |
| `public/art/guardians/chen_yi-awakened.webp` | 512×512 | 70702 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:230 |
| `public/art/guardians/chen_yi-ult.webp` | 768×240 | 65944 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:230 |
| `public/art/guardians/chen_yi.webp` | 512×512 | 84192 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:230 |
| `public/art/guardians/chu_du-awakened.webp` | 512×512 | 78520 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:569 |
| `public/art/guardians/chu_du-ult.webp` | 768×240 | 69722 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:569 |
| `public/art/guardians/chu_du.webp` | 512×512 | 76844 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:569 |
| `public/art/guardians/dongfang_changfan-awakened.webp` | 512×512 | 101188 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:495 |
| `public/art/guardians/dongfang_changfan-ult.webp` | 768×240 | 66364 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:495 |
| `public/art/guardians/dongfang_changfan.webp` | 512×512 | 75504 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:9；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:495 |
| `public/art/guardians/feng_jiuge-awakened.webp` | 512×512 | 106630 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:193 |
| `public/art/guardians/feng_jiuge-ult.webp` | 768×240 | 63014 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:193 |
| `public/art/guardians/feng_jiuge.webp` | 512×512 | 88122 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:10；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:193 |
| `public/art/guardians/hei_loulan-awakened.webp` | 512×512 | 105510 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:456 |
| `public/art/guardians/hei_loulan-ult.webp` | 768×240 | 68060 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:456 |
| `public/art/guardians/hei_loulan.webp` | 512×512 | 86830 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:456 |
| `public/art/guardians/hong_lian-awakened.webp` | 512×512 | 102488 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:645 |
| `public/art/guardians/hong_lian-ult.webp` | 768×240 | 67574 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:645 |
| `public/art/guardians/hong_lian.webp` | 512×512 | 75938 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:13；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:645 |
| `public/art/guardians/long_gong-awakened.webp` | 512×512 | 80592 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:156 |
| `public/art/guardians/long_gong-ult.webp` | 768×240 | 59590 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:156 |
| `public/art/guardians/long_gong.webp` | 512×512 | 68972 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:11；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:156 |
| `public/art/guardians/lu_weiyin-awakened.webp` | 512×512 | 99676 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:419 |
| `public/art/guardians/lu_weiyin-ult.webp` | 768×240 | 71332 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:419 |
| `public/art/guardians/lu_weiyin.webp` | 512×512 | 72008 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:419 |
| `public/art/guardians/qihai_laozu-awakened.webp` | 512×512 | 89558 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:532 |
| `public/art/guardians/qihai_laozu-ult.webp` | 768×240 | 65886 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:532 |
| `public/art/guardians/qihai_laozu.webp` | 512×512 | 72544 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:532 |
| `public/art/guardians/sprites/bai_ningbing.webp` | 512×512 | 63498 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:306 |
| `public/art/guardians/sprites/bo_qing.webp` | 512×512 | 47862 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:269 |
| `public/art/guardians/sprites/chen_yi.webp` | 512×512 | 47816 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:230 |
| `public/art/guardians/sprites/chu_du.webp` | 512×512 | 78524 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:569 |
| `public/art/guardians/sprites/dongfang_changfan.webp` | 512×512 | 62322 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:495 |
| `public/art/guardians/sprites/feng_jiuge.webp` | 512×512 | 63728 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:193 |
| `public/art/guardians/sprites/hei_loulan.webp` | 512×512 | 59968 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:456 |
| `public/art/guardians/sprites/hong_lian.webp` | 512×512 | 64326 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:645 |
| `public/art/guardians/sprites/long_gong.webp` | 512×512 | 64744 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:156 |
| `public/art/guardians/sprites/lu_weiyin.webp` | 512×512 | 63274 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:419 |
| `public/art/guardians/sprites/qihai_laozu.webp` | 512×512 | 65810 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:532 |
| `public/art/guardians/sprites/wu_yong.webp` | 512×512 | 50836 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:382 |
| `public/art/guardians/sprites/xing_su.webp` | 512×512 | 57122 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:608 |
| `public/art/guardians/sprites/you_hun.webp` | 512×512 | 58532 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:682 |
| `public/art/guardians/sprites/zi_shan.webp` | 512×512 | 51276 | B | 造址 | 战斗中·按阵容 | src/data/towerEcology.ts:356 → src/components/towerInk/sprites.ts:59–65；ID src/data/starGuardians.ts:343 |
| `public/art/guardians/wu_yong-awakened.webp` | 512×512 | 66444 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:382 |
| `public/art/guardians/wu_yong-ult.webp` | 768×240 | 68600 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:382 |
| `public/art/guardians/wu_yong.webp` | 512×512 | 83096 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:12；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:382 |
| `public/art/guardians/xing_su-awakened.webp` | 512×512 | 104280 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:608 |
| `public/art/guardians/xing_su-ult.webp` | 768×240 | 63140 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:608 |
| `public/art/guardians/xing_su.webp` | 512×512 | 84154 | B | 造址 | 条件/深层 | src/components/chronicle/InkAvgBlocking.ts:14；src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:608 |
| `public/art/guardians/you_hun-awakened.webp` | 512×512 | 69776 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:682 |
| `public/art/guardians/you_hun-ult.webp` | 768×240 | 67074 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:682 |
| `public/art/guardians/you_hun.webp` | 512×512 | 85514 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:682 |
| `public/art/guardians/zi_shan-awakened.webp` | 512×512 | 90254 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:343 |
| `public/art/guardians/zi_shan-ult.webp` | 768×240 | 61468 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:352 → src/components/panels/star/StarCallAltar.tsx:169；角色键 src/data/starGuardians.ts:343 |
| `public/art/guardians/zi_shan.webp` | 512×512 | 78894 | B | 造址 | 条件/深层 | src/data/towerEcology.ts:348 → src/components/panels/star/GuardianPortrait.tsx:31；角色键 src/data/starGuardians.ts:343 |
| `public/art/hero/blade.webp` | 512×512 | 60346 | D | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:383 → src/components/towerInk/figures.ts:129,145；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/hero/gu.webp` | 512×512 | 57714 | D | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:383 → src/components/towerInk/figures.ts:129,145；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/hero/star.webp` | 512×512 | 57120 | D | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:383 → src/components/towerInk/figures.ts:129,145；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/hero/sword.webp` | 512×512 | 40096 | D | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:383 → src/components/towerInk/figures.ts:129,145；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/hero/thunder.webp` | 512×512 | 46422 | D | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:383 → src/components/towerInk/figures.ts:129,145；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/hub-mountain.webp` | 1376×768 | 69740 | ? | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:63；src/components/mountain/ImmortalMountainMap.tsx:342；src/components/panels/cave/Campaign.css:8；src/components/relic/stage.css:207；src/components/sect/SectRtsSpotlight.css:20；src/styles/scene-gear.css:659 |
| `public/art/icons/factions/coffer_full.webp` | 128×128 | 8884 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:429 → src/components/hub/GatheringCoffer.tsx:139,172 |
| `public/art/icons/factions/five_regions.webp` | 128×128 | 10540 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:425 → src/components/panels/star/StarCallAltar.tsx:243,268 |
| `public/art/icons/factions/heavenly_court.webp` | 128×128 | 8528 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:425 → src/components/panels/star/StarCallAltar.tsx:243,268 |
| `public/art/icons/factions/rogue_immortal.webp` | 128×128 | 7364 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:425 → src/components/panels/star/StarCallAltar.tsx:243,268 |
| `public/art/icons/factions/shadow_sect.webp` | 128×128 | 9060 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:425 → src/components/panels/star/StarCallAltar.tsx:243,268 |
| `public/art/icons/factions/venerable.webp` | 128×128 | 8082 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:425 → src/components/panels/star/StarCallAltar.tsx:243,268 |
| `public/art/icons/star/aperture_seal.webp` | 128×128 | 8154 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/icons/star/essence_stone.webp` | 128×128 | 6966 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/icons/star/natal_gu_core.webp` | 128×128 | 8978 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/icons/star/star_engrave_sand.webp` | 128×128 | 6342 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/icons/star/star_talisman.webp` | 128×128 | 8142 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/icons/star/venerable_edict.webp` | 128×128 | 9944 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:412 → src/components/panels/star/StarGuardianRoster.tsx:349；src/components/panels/star/StarCallAltar.tsx:131,385,402 |
| `public/art/mountain/buildings/alchemy.webp` | 512×512 | 89566 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:259；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/cave.webp` | 512×512 | 96128 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:226；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/clone_cliff.webp` | 512×512 | 100350 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:277；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/codex.webp` | 512×512 | 75904 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:208；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/coffer_vessel.webp` | 512×512 | 90312 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:145；src/components/panels/tower/TowerThreshold.tsx:328 |
| `public/art/mountain/buildings/forge_terrace.webp` | 512×512 | 77340 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:242；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/law_observatory.webp` | 512×512 | 95474 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:328；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/market.webp` | 512×512 | 86168 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:192；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/mist_cloud.webp` | 512×512 | 57124 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:144；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/rebirth_gate.webp` | 512×512 | 90496 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:344；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/sect_hall.webp` | 512×512 | 89162 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:293；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/buildings/thunder_altar.webp` | 512×512 | 82992 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:309；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/panorama.webp` | 1920×1280 | 583860 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:143；src/components/mountain/ImmortalMountainMap.tsx:342,355,404,407 |
| `public/art/mountain/tabs/armory.webp` | 256×256 | 27884 | A | 定址 | 五域首屏 | src/data/fiveDomainsContract.ts:112；src/components/shell/FiveDomainDock.tsx:29,107 |
| `public/art/mountain/tabs/cultivation.webp` | 256×256 | 24270 | A | 定址 | 五域首屏 | src/data/fiveDomainsContract.ts:98；src/components/shell/FiveDomainDock.tsx:29,107 |
| `public/art/mountain/tabs/mountain.webp` | 256×256 | 26540 | A | 定址 | 五域首屏 | src/data/fiveDomainsContract.ts:56；src/components/shell/FiveDomainDock.tsx:29,107 |
| `public/art/mountain/tabs/tower.webp` | 256×256 | 28936 | A | 定址 | 五域首屏 | src/data/fiveDomainsContract.ts:84；src/components/shell/FiveDomainDock.tsx:29,107 |
| `public/art/mountain/tabs/world.webp` | 256×256 | 19662 | A | 定址 | 五域首屏 | src/data/fiveDomainsContract.ts:70；src/components/shell/FiveDomainDock.tsx:29,107 |
| `public/art/mountain/world/arena.webp` | 256×256 | 27004 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:148；src/components/world/WorldDomainHub.tsx:52,62,71,80,159 |
| `public/art/mountain/world/karma.webp` | 256×256 | 25074 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:150；src/components/world/WorldDomainHub.tsx:52,62,71,80,159 |
| `public/art/mountain/world/school.webp` | 256×256 | 28392 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:149；src/components/world/WorldDomainHub.tsx:52,62,71,80,159 |
| `public/art/mountain/world/world_boss.webp` | 256×256 | 26660 | A | 定址 | 仙山/山河·按解锁 | src/data/fiveDomainsContract.ts:147；src/components/world/WorldDomainHub.tsx:52,62,71,80,159 |
| `public/art/portraits/asheng.webp` | 363×360 | 42186 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/ferryman-guest.webp` | 386×360 | 52730 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/keeper.webp` | 353×366 | 39492 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/lantern-keeper.webp` | 355×360 | 44636 | C | 定址 | 条件/深层 | src/components/panels/market/CommonMarket.tsx:141；src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/liu-tingchao.webp` | 382×366 | 54204 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/lu-qinghe.webp` | 356×366 | 54726 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/lu-qingsong.webp` | 357×366 | 41922 | C | 定址 | 条件/深层 | src/components/swordDeck/SwordTutorial.tsx:133；src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/qingxuan.webp` | 344×360 | 47340 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/traveler.webp` | 373×360 | 49484 | C | 定址 | 条件/深层 | src/components/swordDeck/BattleField.tsx:193；src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/xiaoman.webp` | 349×360 | 45442 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/yunxiu.webp` | 363×360 | 45236 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/portraits/zhiyao.webp` | 363×360 | 50272 | C | 造址 | 条件/深层 | src/engine/chronicle/tiandaoBeats.ts:10–14 → src/components/chronicle/InkAvgBlocking.ts:24–29 → src/components/chronicle/InkAvgScene.tsx:104 |
| `public/art/props/earth_wall.webp` | 256×256 | 29990 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:153,154 |
| `public/art/props/ink_pillar.webp` | 256×256 | 11316 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:171 |
| `public/art/props/ink_pillar_cracked.webp` | 256×256 | 14580 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:171 |
| `public/art/props/karma_tree.webp` | 256×256 | 37502 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:60 |
| `public/art/props/spirit_spring.webp` | 128×128 | 6672 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:143 |
| `public/art/props/star_lantern.webp` | 256×256 | 15990 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:379 → src/components/towerInk/guardiansPaint.ts:60,143,154,171,311；该键 src/components/towerInk/guardiansPaint.ts:311 |
| `public/art/scene-alchemy.webp` | 1376×768 | 42022 | E | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:49,52 |
| `public/art/scene-astral.webp` | 1376×768 | 32018 | E | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:55,56,57,58；src/components/panels/star/StarTheatreLand.tsx:9 |
| `public/art/scene-cave.webp` | 1376×768 | 52038 | E | 定址 | 条件/深层 | src/components/chronicle/StoryStage.css:107,168,237；src/components/layout/SceneUi.tsx:47 |
| `public/art/scene-market.webp` | 1376×768 | 26012 | E | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:50,51 |
| `public/art/scene-sanctuary.webp` | 1376×768 | 66372 | E | 定址 | 条件/深层 | src/components/chronicle/StoryStage.css:65,101,165；src/components/layout/SceneUi.tsx:53,59,60,61,64 |
| `public/art/spirit/ding.webp` | 864×864 | 201404 | ? | 定址 | 条件/深层 | src/components/layout/prefetch.ts:184；src/components/visuals/BronzeFurnace.tsx:28 |
| `public/art/spirit/hall.webp` | 1586×992 | 127802 | ? | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:48 |
| `public/art/spirit/sky.webp` | 1586×992 | 82832 | ? | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:54；src/components/panels/star/omen.css:12,84,297,389 |
| `public/art/spirit/soul.webp` | 960×960 | 97968 | ? | 定址 | 条件/深层 | src/components/layout/SceneUi.tsx:62；src/styles/scene-meridian.css:324 |
| `public/art/star/pool_factions.webp` | 768×280 | 71550 | B | 造址 | 请星首屏·按池 | src/data/towerEcology.ts:408 → src/components/panels/star/StarCallAltar.tsx:164 |
| `public/art/star/pool_standard.webp` | 768×280 | 53768 | B | 造址 | 请星首屏·按池 | src/data/towerEcology.ts:408 → src/components/panels/star/StarCallAltar.tsx:164 |
| `public/art/star/pool_venerable.webp` | 768×280 | 67910 | B | 造址 | 请星首屏·按池 | src/data/towerEcology.ts:408 → src/components/panels/star/StarCallAltar.tsx:164 |
| `public/art/summit/cave.webp` | 300×300 | 24820 | A | 造址 | 条件/深层 | src/components/panels/cave/Campaign.tsx:17,72 |
| `public/art/summit/cloud.webp` | 940×182 | 37850 | A | 造址 | 修行首屏 | src/components/hub/CloudSeat.tsx:50–51,60–61 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/combat.webp` | 300×300 | 18828 | A | 定址 | 演武首屏/条件 | src/components/panels/tower/TowerJourneys.tsx:47；src/components/panels/tower/TowerThreshold.tsx:72；src/components/panels/cave/Campaign.tsx:17,72 |
| `public/art/summit/crane.webp` | 510×499 | 61916 | A | 造址 | 修行首屏·境界 | src/components/hub/CloudSeat.tsx:87,102–105 → src/components/panels/CultivationHub.tsx:191 |
| `public/art/summit/crown.webp` | 510×543 | 72524 | A | 造址 | 修行首屏·境界 | src/components/hub/CloudSeat.tsx:87,102–105 → src/components/panels/CultivationHub.tsx:191 |
| `public/art/summit/gear.webp` | 300×300 | 22448 | A | 造址 | 条件/深层 | src/components/panels/cave/Campaign.tsx:17,72 |
| `public/art/summit/heaven.webp` | 1586×992 | 157530 | A | 造址 | 修行首屏·境界/方向 | src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/linen.webp` | 510×478 | 53534 | A | 造址 | 修行首屏·境界 | src/components/hub/CloudSeat.tsx:87,102–105 → src/components/panels/CultivationHub.tsx:191 |
| `public/art/summit/meridian.webp` | 300×300 | 14872 | A | 造址 | 条件/深层 | src/components/panels/cave/Campaign.tsx:17,72 |
| `public/art/summit/pine-portrait.webp` | 700×992 | 88000 | A | 定址 | 修行首屏·境界/方向 | src/components/swordDeck/desk.css:116；src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/pine.webp` | 1586×992 | 180754 | A | 定址 | 修行首屏·境界/方向 | src/components/swordDeck/desk.css:17；src/styles/gear-redesign.css:24；src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/snow.webp` | 510×520 | 73754 | A | 定址 | 修行首屏·境界 | src/components/swordDeck/desk.css:21；src/components/hub/CloudSeat.tsx:87,102–105 → src/components/panels/CultivationHub.tsx:191 |
| `public/art/summit/spring.webp` | 1586×992 | 172326 | A | 造址 | 修行首屏·境界/方向 | src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/stone.webp` | 1024×576 | 112418 | A | 造址 | 修行首屏 | src/components/hub/CloudSeat.tsx:50–51,60–61 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/storm.webp` | 1586×992 | 175292 | A | 造址 | 修行首屏·境界/方向 | src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/tide.webp` | 1586×992 | 133680 | A | 定址 | 修行首屏·境界/方向 | src/components/modals/SaveModal.css:157,359；src/components/panels/tower/towerJourneys.css:65；src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/summit/void.webp` | 1586×992 | 169526 | A | 定址 | 修行首屏·境界/方向 | src/styles/landscapes.css:144；src/components/hub/CloudSeat.tsx:22–28,45–48 → src/components/panels/CultivationHub.tsx:176 |
| `public/art/unified/building/aura_monolith.webp` | 256×256 | 17374 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:13 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/bagua_furnace.webp` | 256×256 | 20960 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:17 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/bane_banner.webp` | 256×256 | 18672 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:14 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/celestial_observatory.webp` | 256×256 | 22232 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:10 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/herb_plot.webp` | 256×256 | 21790 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:4 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/jade_temper_pool.webp` | 256×256 | 21656 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:15 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/meditation_mat.webp` | 256×256 | 20546 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:6 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/pill_furnace_node.webp` | 256×256 | 20268 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:5 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/pocket_core.webp` | 256×256 | 20396 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:22 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/soul_stele.webp` | 256×256 | 21334 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:12 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/spirit_spring.webp` | 256×256 | 21710 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:3 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/sword_corridor.webp` | 512×256 | 43740 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:19 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/sword_pool.webp` | 256×256 | 20132 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:7 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/sword_tomb.webp` | 256×256 | 20550 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:18 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/taiji_pool.webp` | 512×512 | 41824 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:21 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/taiyin_pool.webp` | 256×256 | 23294 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:16 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/thunder_hall.webp` | 256×512 | 37728 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:20 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/thunder_pavilion.webp` | 256×256 | 18638 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:9 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/treasure_basin.webp` | 256×256 | 22372 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:11 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/building/wind_bell_pavilion.webp` | 256×256 | 23148 | A | 登记 | 条件/深层 | src/assets/unified/palette.ts:8 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/curio/abyss_ice.webp` | 256×256 | 17920 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:308 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/altar_censer.webp` | 256×256 | 20822 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:286 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/ancestral_focus.webp` | 256×256 | 21282 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:297 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/arena_banner.webp` | 256×256 | 19382 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:289 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/astral_chart.webp` | 256×256 | 18508 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:300 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/bronze_mirror.webp` | 256×256 | 21242 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:282 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/caravan_jade.webp` | 256×256 | 13456 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:299 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/celestial_anchor.webp` | 256×256 | 18274 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:311 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/distant_bell.webp` | 256×256 | 18728 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:301 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/dragon_tooth.webp` | 256×256 | 16990 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:285 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/duel_jade.webp` | 256×256 | 17242 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:288 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/furnace_gasket.webp` | 256×256 | 21242 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:307 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/hero_tassel.webp` | 256×256 | 10900 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:287 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/incense_tablet.webp` | 256×256 | 18868 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:295 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/jade_calculator.webp` | 256×256 | 19150 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:292 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/last_challenger.webp` | 256×256 | 22290 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:290 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/living_root.webp` | 256×256 | 21318 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:303 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/merchant_weights.webp` | 256×256 | 22522 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:291 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/moon_leaf.webp` | 256×256 | 16684 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:304 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/old_vault_key.webp` | 256×256 | 11604 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:293 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/pill_ladle.webp` | 256×256 | 12178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:305 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/red_elixir.webp` | 256×256 | 14756 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:306 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/sect_compass.webp` | 256×256 | 23076 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:296 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/seed_amber.webp` | 256×256 | 17724 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:302 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/star_fragment.webp` | 256×256 | 13328 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:310 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/sword_rubbing.webp` | 256×256 | 22098 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:283 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/traveler_ink.webp` | 256×256 | 22044 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:298 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/vein_globe.webp` | 256×256 | 19952 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:294 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/void_blackstone.webp` | 256×256 | 19268 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:309 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/curio/ward_plate.webp` | 256×256 | 23034 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:284 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/dao/alchemy_sage.webp` | 256×256 | 23590 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:347 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/cave_world.webp` | 256×256 | 22804 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:350 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/gear_soul.webp` | 256×256 | 23014 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:349 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/market_tycoon.webp` | 256×256 | 22914 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:348 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/meridian_innate.webp` | 256×256 | 23366 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:351 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/sect_court.webp` | 256×256 | 23806 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:353 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/dao/talent_sovereign.webp` | 256×256 | 22486 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:352 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:274 |
| `public/art/unified/herb/ancient_star_lotus.webp` | 256×256 | 18256 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:117 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/black_jade_scales.webp` | 256×256 | 19346 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:124 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/chaos_tea.webp` | 256×256 | 19218 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:132 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/cloud_lotus.webp` | 256×256 | 17796 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:128 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/corrosive_vine.webp` | 256×256 | 24428 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:115 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/crimson_ginseng.webp` | 256×256 | 23592 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:116 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/frost_pollen.webp` | 256×256 | 15640 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:125 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/green_spirit_grass.webp` | 256×256 | 22124 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:114 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/heaven_orchid.webp` | 256×256 | 22866 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:130 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/heaven_reed.webp` | 256×256 | 22274 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:127 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/immortal_peach.webp` | 256×256 | 20776 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:131 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/jade_dew_orchid.webp` | 256×256 | 20598 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:118 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/moon_spirit_rice.webp` | 256×256 | 21132 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:126 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/nether_lotus.webp` | 256×256 | 16728 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:119 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/pearl_fern.webp` | 256×256 | 24770 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:129 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/scorpion_grass.webp` | 256×256 | 27488 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:121 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/snowbell.webp` | 256×256 | 22960 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:122 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/star_purple_lingzhi.webp` | 256×256 | 21142 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:120 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/herb/thunder_fungus.webp` | 256×256 | 20258 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:123 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/hud/armory.webp` | 256×256 | 21764 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:383 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:56 |
| `public/art/unified/hud/back.webp` | 256×256 | 13502 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:389 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:111 |
| `public/art/unified/hud/bag.webp` | 256×256 | 22184 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:382 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:51 |
| `public/art/unified/hud/chest_empty.webp` | 256×256 | 20614 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:380 → src/data/unifiedArtManifest.ts:22,74–80 |
| `public/art/unified/hud/chest_full.webp` | 256×256 | 22780 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:381 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:86 |
| `public/art/unified/hud/fierce.webp` | 256×256 | 20118 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:393 → src/data/unifiedArtManifest.ts:22,74–80 |
| `public/art/unified/hud/gentle.webp` | 256×256 | 11862 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:392 → src/data/unifiedArtManifest.ts:22,74–80 |
| `public/art/unified/hud/golden.webp` | 256×256 | 19234 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:394 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:125 |
| `public/art/unified/hud/info.webp` | 256×256 | 20374 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:391 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:181 |
| `public/art/unified/hud/lock.webp` | 256×256 | 17366 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:390 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:176 |
| `public/art/unified/hud/mail.webp` | 256×256 | 20860 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:387 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:91 |
| `public/art/unified/hud/map.webp` | 256×256 | 18564 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:385 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:71 |
| `public/art/unified/hud/power.webp` | 256×256 | 20240 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:379 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:166 |
| `public/art/unified/hud/settings.webp` | 256×256 | 21206 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:388 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:96 |
| `public/art/unified/hud/story.webp` | 256×256 | 18212 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:386 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:76,171 |
| `public/art/unified/hud/tower.webp` | 256×256 | 18612 | ?¹ | 登记 | 按具体控件 | src/assets/unified/palette.ts:384 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/GameIcons.tsx:61 |
| `public/art/unified/pill/battle_focus.webp` | 256×256 | 22362 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:172 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_focus_celestial.webp` | 256×256 | 28970 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:203 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_focus_fine.webp` | 256×256 | 28048 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:202 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_fury.webp` | 256×256 | 24678 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:168 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_fury_celestial.webp` | 256×256 | 29936 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:195 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_fury_fine.webp` | 256×256 | 29298 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:194 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_life.webp` | 256×256 | 22176 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:169 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_life_celestial.webp` | 256×256 | 28376 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:197 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_life_fine.webp` | 256×256 | 27406 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:196 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_pierce.webp` | 256×256 | 22240 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:171 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_pierce_celestial.webp` | 256×256 | 28648 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:201 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_pierce_fine.webp` | 256×256 | 27810 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:200 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_wind.webp` | 256×256 | 22122 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:170 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_wind_celestial.webp` | 256×256 | 28704 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:199 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/battle_wind_fine.webp` | 256×256 | 27674 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:198 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill.webp` | 256×256 | 23258 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:162 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_celestial.webp` | 256×256 | 29450 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:183 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_clear.webp` | 256×256 | 22974 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:231 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_clear_celestial.webp` | 256×256 | 29602 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:233 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_clear_fine.webp` | 256×256 | 28466 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:232 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_fine.webp` | 256×256 | 28432 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:182 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_warm.webp` | 256×256 | 23286 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:228 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_warm_celestial.webp` | 256×256 | 29870 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:230 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/frost_thunder_pill_warm_fine.webp` | 256×256 | 28750 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:229 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light.webp` | 256×256 | 22380 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:166 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_celestial.webp` | 256×256 | 28870 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:191 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_clear.webp` | 256×256 | 22242 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:255 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_clear_celestial.webp` | 256×256 | 29088 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:257 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_clear_fine.webp` | 256×256 | 28114 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:256 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_fine.webp` | 256×256 | 28052 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:190 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_warm.webp` | 256×256 | 22440 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:252 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_warm_celestial.webp` | 256×256 | 29306 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:254 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_crimson_light_warm_fine.webp` | 256×256 | 28338 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:253 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath.webp` | 256×256 | 23616 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:165 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_celestial.webp` | 256×256 | 29722 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:189 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_clear.webp` | 256×256 | 23298 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:249 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_clear_celestial.webp` | 256×256 | 29896 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:251 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_clear_fine.webp` | 256×256 | 28798 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:250 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_fine.webp` | 256×256 | 28784 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:188 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_warm.webp` | 256×256 | 23740 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:246 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_warm_celestial.webp` | 256×256 | 30120 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:248 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_frost_breath_warm_fine.webp` | 256×256 | 29094 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:247 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill.webp` | 256×256 | 21084 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:164 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_celestial.webp` | 256×256 | 28040 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:187 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_clear.webp` | 256×256 | 20928 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:243 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_clear_celestial.webp` | 256×256 | 28268 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:245 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_clear_fine.webp` | 256×256 | 26774 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:244 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_fine.webp` | 256×256 | 26854 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:186 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_warm.webp` | 256×256 | 21306 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:240 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_warm_celestial.webp` | 256×256 | 28524 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:242 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_reverie_pill_warm_fine.webp` | 256×256 | 27232 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:241 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill.webp` | 256×256 | 22022 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:163 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_celestial.webp` | 256×256 | 28584 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:185 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_clear.webp` | 256×256 | 21798 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:237 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_clear_celestial.webp` | 256×256 | 28754 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:239 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_clear_fine.webp` | 256×256 | 27854 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:238 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_fine.webp` | 256×256 | 27804 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:184 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_warm.webp` | 256×256 | 21970 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:234 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_warm_celestial.webp` | 256×256 | 28988 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:236 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_venom_pill_warm_fine.webp` | 256×256 | 28066 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:235 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom.webp` | 256×256 | 22780 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:167 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_celestial.webp` | 256×256 | 29180 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:193 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_clear.webp` | 256×256 | 22682 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:261 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_clear_celestial.webp` | 256×256 | 29350 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:263 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_clear_fine.webp` | 256×256 | 28160 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:262 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_fine.webp` | 256×256 | 28178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:192 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_warm.webp` | 256×256 | 22782 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:258 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_warm_celestial.webp` | 256×256 | 29608 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:260 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/hidden_void_bloom_warm_fine.webp` | 256×256 | 28424 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:259 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill.webp` | 256×256 | 21600 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:156 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_celestial.webp` | 256×256 | 28564 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:174 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_clear.webp` | 256×256 | 21268 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:207 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_clear_celestial.webp` | 256×256 | 28764 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:209 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_clear_fine.webp` | 256×256 | 27572 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:208 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_fine.webp` | 256×256 | 27536 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:173 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_warm.webp` | 256×256 | 21752 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:204 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_warm_celestial.webp` | 256×256 | 29006 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:206 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/qi_gathering_pill_warm_fine.webp` | 256×256 | 27888 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:205 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/refined_waste_pill.webp` | 256×256 | 22290 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:161 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/refined_waste_pill_nether.webp` | 256×256 | 26936 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:181 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill.webp` | 256×256 | 24044 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:157 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_celestial.webp` | 256×256 | 29698 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:176 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_clear.webp` | 256×256 | 24002 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:213 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_clear_celestial.webp` | 256×256 | 29830 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:215 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_clear_fine.webp` | 256×256 | 28732 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:214 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_fine.webp` | 256×256 | 28678 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:175 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_warm.webp` | 256×256 | 24110 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:210 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_warm_celestial.webp` | 256×256 | 30114 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:212 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/spirit_focus_pill_warm_fine.webp` | 256×256 | 28994 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:211 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill.webp` | 256×256 | 22980 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:159 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_celestial.webp` | 256×256 | 28842 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:180 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_clear.webp` | 256×256 | 23074 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:225 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_clear_celestial.webp` | 256×256 | 29004 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:227 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_clear_fine.webp` | 256×256 | 27876 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:226 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_fine.webp` | 256×256 | 27822 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:179 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_warm.webp` | 256×256 | 23168 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:222 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_warm_celestial.webp` | 256×256 | 29264 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:224 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/star_breakthrough_pill_warm_fine.webp` | 256×256 | 28120 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:223 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill.webp` | 256×256 | 22408 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:158 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_celestial.webp` | 256×256 | 28968 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:178 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_clear.webp` | 256×256 | 22426 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:219 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_clear_celestial.webp` | 256×256 | 29138 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:221 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_clear_fine.webp` | 256×256 | 28034 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:220 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_fine.webp` | 256×256 | 27948 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:177 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_warm.webp` | 256×256 | 22414 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:216 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_warm_celestial.webp` | 256×256 | 29398 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:218 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/toxic_fiend_pill_warm_fine.webp` | 256×256 | 28298 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:217 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/pill/waste_pill.webp` | 256×256 | 23132 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:160 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/rarity/common.webp` | 256×256 | 19918 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:397 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/RarityFrame.tsx:6 |
| `public/art/unified/rarity/epic.webp` | 256×256 | 20362 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:399 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/RarityFrame.tsx:6 |
| `public/art/unified/rarity/legendary.webp` | 256×256 | 20542 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:400 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/RarityFrame.tsx:6 |
| `public/art/unified/rarity/mythic.webp` | 256×256 | 21312 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:401 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/RarityFrame.tsx:6 |
| `public/art/unified/rarity/rare.webp` | 256×256 | 20412 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:398 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/RarityFrame.tsx:6 |
| `public/art/unified/realm/concord_1.webp` | 256×256 | 25344 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:365 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/deity_1.webp` | 256×256 | 23198 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:362 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/deity_2.webp` | 256×256 | 24628 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:363 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/foundation_1.webp` | 256×256 | 23112 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:358 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/foundation_2.webp` | 256×256 | 23880 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:359 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/golden_core_1.webp` | 256×256 | 22594 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:360 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/mahayana.webp` | 256×256 | 23858 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:366 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/nascent_soul_1.webp` | 256×256 | 23764 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:361 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/primordial_immortal.webp` | 256×256 | 23902 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:367 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/qi_1.webp` | 256×256 | 22146 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:356 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/qi_2.webp` | 256×256 | 22122 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:357 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/realm/void_refiner_1.webp` | 256×256 | 23228 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:364 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:11–12 |
| `public/art/unified/refining/karmic.webp` | 256×256 | 29900 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:406 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/panels/RefiningPanel.tsx:35 |
| `public/art/unified/refining/silver.webp` | 256×256 | 27708 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:404 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/panels/RefiningPanel.tsx:35 |
| `public/art/unified/refining/violet.webp` | 256×256 | 30066 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:405 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/panels/RefiningPanel.tsx:35 |
| `public/art/unified/relic/relic_cloud_sword.webp` | 256×256 | 16356 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:45 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_danhuo_beads.webp` | 256×256 | 20748 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:76 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_danhuo_fan.webp` | 256×256 | 22178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:74 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_danhuo_robe.webp` | 256×256 | 23054 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:75 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_dusk_brocade.webp` | 256×256 | 24418 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:59 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_earth_seal.webp` | 256×256 | 18678 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:41 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_heaven_drum.webp` | 256×256 | 24034 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:56 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_hidden_jade.webp` | 256×256 | 20562 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:53 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_ink_lantern.webp` | 256×256 | 13902 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:47 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_iron_cleaver.webp` | 256×256 | 13594 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:39 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_jade_thunder_chime.webp` | 256×256 | 17952 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:60 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_jiuxiao_armor.webp` | 256×256 | 24194 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:70 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_jiuxiao_spear.webp` | 256×256 | 14490 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:69 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_jiuyou_blade.webp` | 256×256 | 13342 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:64 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_jiuyou_robe.webp` | 256×256 | 21368 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:65 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_lucent_vessel.webp` | 256×256 | 15542 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:57 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_mingwang_armor.webp` | 256×256 | 26332 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:72 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_mingwang_pagoda.webp` | 256×256 | 16792 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:73 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_mingwang_staff.webp` | 256×256 | 14882 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:71 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_moon_bell.webp` | 256×256 | 18144 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:50 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_primordial_gourd.webp` | 256×256 | 20872 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:58 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_qingming_case.webp` | 256×256 | 17150 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:62 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_qingming_mark.webp` | 256×256 | 12364 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:63 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_qingming_robe.webp` | 256×256 | 21838 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:61 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_roaring_sword.webp` | 256×256 | 14464 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:48 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_shennian_armor.webp` | 256×256 | 23380 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:81 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_shennian_mask.webp` | 256×256 | 21586 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:82 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_shennian_sword.webp` | 256×256 | 17806 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:80 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_silk_sword.webp` | 256×256 | 12042 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:40 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_spider_ring.webp` | 256×256 | 19926 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:46 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_star_cannon.webp` | 256×256 | 22658 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:38 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_star_palace.webp` | 256×256 | 22218 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:55 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_star_sail.webp` | 256×256 | 20846 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:51 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_sun_furnace.webp` | 256×256 | 21286 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:44 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_taichu_edge.webp` | 256×256 | 14068 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:54 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_taixu_blade.webp` | 256×256 | 14686 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:83 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_taixu_orbit.webp` | 256×256 | 19460 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:84 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_thunder_box.webp` | 256×256 | 18834 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:49 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_tianji_coin.webp` | 256×256 | 23112 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:79 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_tianji_robe.webp` | 256×256 | 24408 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:78 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_tianji_sword.webp` | 256×256 | 13232 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:77 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_venom_gourd.webp` | 256×256 | 19518 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:37 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_wandering_seal.webp` | 256×256 | 23224 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:52 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_water_mirror.webp` | 256×256 | 18474 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:43 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_wood_token.webp` | 256×256 | 18862 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:42 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_wooden_sword.webp` | 512×512 | 28214 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:36 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_zhoutian_beads.webp` | 256×256 | 20764 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:68 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_zhoutian_robe.webp` | 256×256 | 23300 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:67 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/relic/relic_zhoutian_ruler.webp` | 256×256 | 13292 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:66 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/arenaPrestige.webp` | 256×256 | 20986 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:342 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/bodyTemperExp.webp` | 256×256 | 17318 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:340 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/bossBreakStacks.webp` | 256×256 | 21058 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:341 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/daoEssence.webp` | 256×256 | 18146 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:327 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/daoFruits.webp` | 256×256 | 16090 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:334 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/deductionPoints.webp` | 256×256 | 15014 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:332 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/faith.webp` | 256×256 | 18168 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:338 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/fragments.webp` | 256×256 | 21502 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:336 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/heavenShards.webp` | 256×256 | 21178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:329 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/immortalSeekTokens.webp` | 256×256 | 19234 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:325 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/immortalSource.webp` | 256×256 | 15770 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:333 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/longevityChests.webp` | 256×256 | 18896 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:339 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/memoirs.webp` | 256×256 | 19862 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:337 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/pendingCuratedPicks.webp` | 256×256 | 17852 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:343 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/pillRefinedEssence.webp` | 256×256 | 15100 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:344 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/qi.webp` | 256×256 | 19626 | ?¹ | 登记 | 主屏/条件 | src/assets/unified/palette.ts:321 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/reforgeStones.webp` | 256×256 | 19474 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:331 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/relicEssence.webp` | 256×256 | 14598 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:324 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/spirit.webp` | 256×256 | 14756 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:322 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/spiritStones.webp` | 256×256 | 16134 | ?¹ | 登记 | 主屏/条件 | src/assets/unified/palette.ts:323 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/starCoreShards.webp` | 256×256 | 16178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:330 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/starDust.webp` | 256×256 | 16752 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:335 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/talentPoints.webp` | 256×256 | 14230 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:328 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/resource/timeDew.webp` | 256×256 | 18664 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:326 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/ancient_star_lotus.webp` | 256×256 | 21926 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:138 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/black_jade_scales.webp` | 256×256 | 22294 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:145 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/chaos_tea.webp` | 256×256 | 22210 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:153 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/cloud_lotus.webp` | 256×256 | 21704 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:149 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/corrosive_vine.webp` | 256×256 | 22092 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:136 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/crimson_ginseng.webp` | 256×256 | 22000 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:137 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/frost_pollen.webp` | 256×256 | 22126 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:146 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/green_spirit_grass.webp` | 256×256 | 22008 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:135 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/heaven_orchid.webp` | 256×256 | 21858 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:151 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/heaven_reed.webp` | 256×256 | 21626 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:148 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/immortal_peach.webp` | 256×256 | 21646 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:152 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/jade_dew_orchid.webp` | 256×256 | 22056 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:139 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/moon_spirit_rice.webp` | 256×256 | 22156 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:147 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/nether_lotus.webp` | 256×256 | 21696 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:140 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/pearl_fern.webp` | 256×256 | 22352 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:150 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/scorpion_grass.webp` | 256×256 | 22022 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:142 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/snowbell.webp` | 256×256 | 22164 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:143 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/star_purple_lingzhi.webp` | 256×256 | 22178 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:141 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/seed/thunder_fungus.webp` | 256×256 | 22216 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:144 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/spirit-fire/chaos.webp` | 256×256 | 19708 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:318 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/spirit-fire/lotus.webp` | 256×256 | 17668 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:314 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/spirit-fire/moon.webp` | 256×256 | 16614 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:317 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/spirit-fire/nether.webp` | 256×256 | 17736 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:315 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/spirit-fire/thunder.webp` | 256×256 | 18122 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:316 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/stage/0.webp` | 256×256 | 16644 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:25 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/stage/1.webp` | 256×256 | 18252 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:26 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/stage/2.webp` | 256×256 | 19372 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:27 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/stage/3.webp` | 256×256 | 20670 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:28 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:22 |
| `public/art/unified/star-core/alchemy_core.webp` | 256×256 | 18254 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:267 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/body_core.webp` | 256×256 | 19232 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:269 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/boundary_core.webp` | 256×256 | 18750 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:273 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/cave_core.webp` | 256×256 | 18174 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:268 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/constellation_core.webp` | 256×256 | 19088 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:274 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/curio_core.webp` | 256×256 | 18532 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:276 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/dawn_core.webp` | 256×256 | 18718 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:279 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/dual_core.webp` | 256×256 | 18552 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:277 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/eclipse_core.webp` | 256×256 | 18032 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:278 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/fortune_core.webp` | 256×256 | 18872 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:271 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/set_core.webp` | 256×256 | 19456 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:275 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/spirit_core.webp` | 256×256 | 19784 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:272 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/sword_core.webp` | 256×256 | 19296 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:266 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/star-core/thunder_core.webp` | 256×256 | 18630 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:270 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/sword/1.webp` | 512×512 | 39626 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:87 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/relic/Portrait.tsx:23 |
| `public/art/unified/sword/2.webp` | 512×512 | 44450 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:88 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/relic/Portrait.tsx:23 |
| `public/art/unified/sword/3.webp` | 512×512 | 43518 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:89 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/relic/Portrait.tsx:23 |
| `public/art/unified/sword/4.webp` | 512×512 | 42506 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:90 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/relic/Portrait.tsx:23 |
| `public/art/unified/sword/5.webp` | 512×512 | 44758 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:91 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/relic/Portrait.tsx:23 |
| `public/art/unified/technique/tech_cloud_step.webp` | 256×256 | 21606 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:98 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_earth_manual.webp` | 256×256 | 22742 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:102 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_ember_script.webp` | 256×256 | 22054 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:100 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_five_elements_cannon.webp` | 256×256 | 22614 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:96 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_immortal_blade.webp` | 256×256 | 24046 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:111 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_jade_dragon.webp` | 256×256 | 23882 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:101 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_moon_guard.webp` | 256×256 | 22528 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:107 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_poison_sutra.webp` | 256×256 | 21872 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:95 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_qingyun_sword.webp` | 256×256 | 21318 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:94 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_quiet_light.webp` | 256×256 | 22678 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:104 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_sacred_pivot.webp` | 256×256 | 22660 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:110 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_storm_return.webp` | 256×256 | 23474 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:109 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_sword_rain_intent.webp` | 256×256 | 21712 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:97 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_taixu_heart.webp` | 256×256 | 23412 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:106 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_thunder_gate.webp` | 256×256 | 22738 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:105 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_toad_codex.webp` | 256×256 | 22330 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:103 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_viper_heart.webp` | 256×256 | 23158 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:108 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/technique/tech_wind_edge.webp` | 256×256 | 22328 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:99 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/ItemMark.tsx:116,139–147 |
| `public/art/unified/tile/empty_plot.webp` | 256×256 | 17290 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:31 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:21–22 |
| `public/art/unified/tile/generating_arrow.webp` | 256×256 | 15092 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:33 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:21–22 |
| `public/art/unified/tile/leyline_plot.webp` | 256×256 | 18116 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:32 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Garden.tsx:21–22 |
| `public/art/unified/title/golden_immortal.webp` | 256×256 | 24218 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:411 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:20 |
| `public/art/unified/title/tribulation.webp` | 256×256 | 23286 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:409 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:20 |
| `public/art/unified/title/true_immortal.webp` | 256×256 | 24464 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:410 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:20 |
| `public/art/unified/tower/abyss.webp` | 256×256 | 24122 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:376 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/chaos.webp` | 256×256 | 24934 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:375 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/forest.webp` | 256×256 | 25378 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:371 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/glaze.webp` | 256×256 | 24450 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:373 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/iron.webp` | 256×256 | 22902 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:372 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/king.webp` | 256×256 | 24602 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:374 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/unified/tower/verdant.webp` | 256×256 | 24702 | ?¹ | 登记 | 条件/深层 | src/assets/unified/palette.ts:370 → src/data/unifiedArtManifest.ts:22,74–80 → src/components/visuals/Badges.tsx:16 |
| `public/art/vfx/impacts/bomber_blast.webp` | 256×256 | 22752 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:399 → src/components/towerInk/paint.ts:96；src/components/towerInk/techniques.ts:268,290,347；该键 src/components/towerInk/paint.ts:92；src/components/towerInk/techniques.ts:290 |
| `public/art/vfx/impacts/frost_shatter.webp` | 256×256 | 25916 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:399 → src/components/towerInk/paint.ts:96；src/components/towerInk/techniques.ts:268,290,347；该键 src/components/towerInk/guardiansPaint.ts:106；src/components/towerInk/paint.ts:90；src/components/towerInk/techniques.ts:347 |
| `public/art/vfx/impacts/ink_burst.webp` | 256×256 | 19004 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:399 → src/components/towerInk/paint.ts:96；src/components/towerInk/techniques.ts:268,290,347；该键 src/components/towerInk/paint.ts:95 |
| `public/art/vfx/impacts/thunder_crack.webp` | 256×256 | 24842 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:399 → src/components/towerInk/paint.ts:96；src/components/towerInk/techniques.ts:268,290,347；该键 src/components/towerInk/paint.ts:94；src/components/towerInk/techniques.ts:268 |
| `public/art/vfx/projectiles/archer_arrow.webp` | 128×128 | 4624 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/paint.ts:271 |
| `public/art/vfx/projectiles/boss_fireball.webp` | 128×128 | 6490 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/paint.ts:266 |
| `public/art/vfx/projectiles/flying_sword.webp` | 128×128 | 4446 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/techniques.ts:138 |
| `public/art/vfx/projectiles/gu_needle.webp` | 128×128 | 3206 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/techniques.ts:277 |
| `public/art/vfx/projectiles/qi_crescent.webp` | 128×128 | 6414 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/paint.ts:266；src/components/towerInk/techniques.ts:138 |
| `public/art/vfx/projectiles/shaman_orb.webp` | 128×128 | 5702 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/paint.ts:268 |
| `public/art/vfx/projectiles/star_bolt.webp` | 128×128 | 4882 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/techniques.ts:338 |
| `public/art/vfx/projectiles/thunder_lance.webp` | 128×128 | 5056 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/techniques.ts:263 |
| `public/art/vfx/projectiles/venom_glob.webp` | 128×128 | 4822 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:395 → src/components/towerInk/paint.ts:272；src/components/towerInk/techniques.ts:138,263,277,290,338；该键 src/components/towerInk/paint.ts:270；src/components/towerInk/techniques.ts:290 |
| `public/art/vfx/slashes/blade_gold.webp` | 256×256 | 16354 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:391 → src/components/towerInk/techniques.ts:217,223；该键 src/components/towerInk/techniques.ts:223 |
| `public/art/vfx/slashes/claw_jade.webp` | 256×256 | 17320 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:391 → src/components/towerInk/techniques.ts:217,223；该键 src/components/towerInk/techniques.ts:223 |
| `public/art/vfx/slashes/ice_cyan.webp` | 256×256 | 10848 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:391 → src/components/towerInk/techniques.ts:217,223；该键 src/components/towerInk/techniques.ts:217 |
| `public/art/vfx/slashes/sword_jade.webp` | 256×256 | 12982 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:391 → src/components/towerInk/techniques.ts:217,223；该键 src/components/towerInk/techniques.ts:217,223 |
| `public/art/vfx/zones/heal_lotus_ring.webp` | 256×256 | 20992 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:403 → src/components/towerInk/guardiansPaint.ts:51,79,91,221；该键 src/components/towerInk/guardiansPaint.ts:51 |
| `public/art/vfx/zones/spawn_vortex.webp` | 256×256 | 20738 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:403 → src/components/towerInk/guardiansPaint.ts:51,79,91,221；该键 src/components/towerInk/guardiansPaint.ts:221 |
| `public/art/vfx/zones/star_chess_ring.webp` | 256×256 | 24608 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:403 → src/components/towerInk/guardiansPaint.ts:51,79,91,221；该键 src/components/towerInk/guardiansPaint.ts:91 |
| `public/art/vfx/zones/tornado_eye.webp` | 256×256 | 24196 | ? | 造址 | 条件/深层 | src/data/towerEcology.ts:403 → src/components/towerInk/guardiansPaint.ts:51,79,91,221；该键 src/components/towerInk/guardiansPaint.ts:79 |
| `public/art/weapons/blade.webp` | 128×128 | 4062 | ? | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:387 → src/components/towerInk/figures.ts:161,165；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/weapons/gu.webp` | 128×128 | 8496 | ? | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:387 → src/components/towerInk/figures.ts:161,165；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/weapons/spirit_spring.webp` | 128×128 | 6672 | ? | 无链 | 无上屏证据 | src/data/towerEcology.ts:382–387 → src/engine/towerInkState.ts:9–11（形集合不含灵泉）；真实道具在 src/components/towerInk/guardiansPaint.ts:143 |
| `public/art/weapons/star.webp` | 128×128 | 7312 | ? | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:387 → src/components/towerInk/figures.ts:161,165；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/weapons/sword.webp` | 128×128 | 4242 | ? | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:387 → src/components/towerInk/figures.ts:161,165；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/art/weapons/thunder.webp` | 128×128 | 9560 | ? | 造址 | 战斗中·按兵形 | src/data/towerEcology.ts:387 → src/components/towerInk/figures.ts:161,165；五兵形 src/engine/towerInkState.ts:9–11 |
| `public/favicon.svg` | 64×64 vb | 418 | ? | 定址 | 外围/条件 | index.html:14 |
| `public/icons/apple-touch-icon.png` | 180×180 | 11714 | ? | 定址 | 外围/条件 | index.html:8 |
| `public/icons/moon-192.png` | 192×192 | 13449 | ? | 定址 | 外围/条件 | public/manifest.webmanifest:13 |
| `public/icons/moon-512.png` | 512×512 | 79715 | ? | 定址 | 外围/条件 | public/manifest.webmanifest:14 |
| `public/icons/seal-192.png` | 192×192 | 12836 | ? | 定址 | 外围/条件 | public/manifest.webmanifest:15 |
| `public/icons/seal-512.png` | 512×512 | 78435 | ? | 定址 | 外围/条件 | public/manifest.webmanifest:16 |
| `src/assets/unified/armory1.webp` | 624×520 | 44952 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/armory2.webp` | 624×416 | 39144 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/controls1.webp` | 624×416 | 42534 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/emblems1.webp` | 624×520 | 43710 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/garden1.webp` | 624×520 | 43982 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/herbs1.webp` | 624×520 | 44118 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/herbs2.webp` | 624×208 | 21852 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/manuals1.webp` | 624×312 | 43372 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/pills1.webp` | 624×520 | 43424 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/pills2.webp` | 624×520 | 43460 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/pills3.webp` | 624×520 | 44422 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/pills4.webp` | 624×312 | 44822 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/resources1.webp` | 624×416 | 41594 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/stars1.webp` | 624×416 | 41360 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/unified/treasures1.webp` | 624×520 | 43392 | ? | 制图 | 离线校样 | scripts/generate-unified-art.mjs:8,171–194（拼版写出，不是 UI 调用） |
| `src/assets/v8-21b-items/marks/blueprint.svg` | 320×320 | 1803 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/codex.svg` | 320×320 | 2790 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/daoEssence.svg` | 320×320 | 872 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/heavenShards.svg` | 320×320 | 1451 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/herb.svg` | 320×320 | 883 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/immortalSeekTokens.svg` | 320×320 | 1619 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/pill.svg` | 320×320 | 924 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/qi.svg` | 320×320 | 1319 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/relicEssence.svg` | 320×320 | 1149 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/seed.svg` | 320×320 | 1207 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/spirit.svg` | 320×320 | 1355 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/spiritStones.svg` | 320×320 | 1164 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/talentPoints.svg` | 320×320 | 1091 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/technique.svg` | 320×320 | 1638 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/marks/timeDew.svg` | 320×320 | 824 | ? | 旧登记 | 无现行呈现证据 | src/data/itemArt.ts:6–9,17–21；当前预取仅 relic: 键 src/components/panels/tower/TowerPreparation.tsx:438–440 |
| `src/assets/v8-21b-items/portraits/relic_cloud_sword.svg` | 320×320 | 6040 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_danhuo_beads.svg` | 320×320 | 5283 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_danhuo_fan.svg` | 320×320 | 7790 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_danhuo_robe.svg` | 320×320 | 7664 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_dusk_brocade.svg` | 320×320 | 2926 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_earth_seal.svg` | 320×320 | 4082 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_heaven_drum.svg` | 320×320 | 4872 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_hidden_jade.svg` | 320×320 | 2516 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_ink_lantern.svg` | 320×320 | 5425 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_iron_cleaver.svg` | 320×320 | 7460 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_jade_thunder_chime.svg` | 320×320 | 3065 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_jiuxiao_armor.svg` | 320×320 | 14033 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_jiuxiao_spear.svg` | 320×320 | 5544 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_jiuyou_blade.svg` | 320×320 | 3743 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_jiuyou_robe.svg` | 320×320 | 4437 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_lucent_vessel.svg` | 320×320 | 2953 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_mingwang_armor.svg` | 320×320 | 7262 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_mingwang_pagoda.svg` | 320×320 | 6367 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_mingwang_staff.svg` | 320×320 | 3818 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_moon_bell.svg` | 320×320 | 4439 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_primordial_gourd.svg` | 320×320 | 3823 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_qingming_case.svg` | 320×320 | 5193 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_qingming_mark.svg` | 320×320 | 3996 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_qingming_robe.svg` | 320×320 | 3972 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_roaring_sword.svg` | 320×320 | 6490 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_shennian_armor.svg` | 320×320 | 6788 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_shennian_mask.svg` | 320×320 | 6627 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_shennian_sword.svg` | 320×320 | 4450 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_silk_sword.svg` | 320×320 | 8022 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_spider_ring.svg` | 320×320 | 3559 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_star_cannon.svg` | 320×320 | 4936 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_star_palace.svg` | 320×320 | 6867 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_star_sail.svg` | 320×320 | 4211 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_sun_furnace.svg` | 320×320 | 5744 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_taichu_edge.svg` | 320×320 | 6232 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_taixu_blade.svg` | 320×320 | 5390 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_taixu_orbit.svg` | 320×320 | 2487 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_thunder_box.svg` | 320×320 | 4772 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_tianji_coin.svg` | 320×320 | 2399 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_tianji_robe.svg` | 320×320 | 5380 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_tianji_sword.svg` | 320×320 | 7354 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_venom_gourd.svg` | 320×320 | 3727 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_wandering_seal.svg` | 320×320 | 3045 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_water_mirror.svg` | 320×320 | 2914 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_wood_token.svg` | 320×320 | 2773 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_wooden_sword.svg` | 320×320 | 6686 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_zhoutian_beads.svg` | 320×320 | 4768 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_zhoutian_robe.svg` | 320×320 | 5900 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-21b-items/portraits/relic_zhoutian_ruler.svg` | 320×320 | 3998 | ? | 预取 | 整备·有 SW 且持有 | src/data/itemArt.ts:3–5,13–16,42–47 → src/components/panels/tower/TowerPreparation.tsx:433–443 |
| `src/assets/v8-22b-natal/micro/category--curio.svg` | 96×96 | 1185 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/category--scroll.svg` | 96×96 | 1469 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/category--spirit-fire.svg` | 96×96 | 1192 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/category--star-core.svg` | 96×96 | 1696 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--abyss_ice.svg` | 96×96 | 1142 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--altar_censer.svg` | 96×96 | 1469 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--ancestral_focus.svg` | 96×96 | 1277 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--arena_banner.svg` | 96×96 | 1400 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--astral_chart.svg` | 96×96 | 1500 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--bronze_mirror.svg` | 96×96 | 1379 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--caravan_jade.svg` | 96×96 | 1149 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--celestial_anchor.svg` | 96×96 | 1515 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--distant_bell.svg` | 96×96 | 1165 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--dragon_tooth.svg` | 96×96 | 1130 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--duel_jade.svg` | 96×96 | 1297 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--furnace_gasket.svg` | 96×96 | 1729 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--hero_tassel.svg` | 96×96 | 1221 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--incense_tablet.svg` | 96×96 | 1117 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--jade_calculator.svg` | 96×96 | 1444 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--last_challenger.svg` | 96×96 | 1250 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--living_root.svg` | 96×96 | 1259 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--merchant_weights.svg` | 96×96 | 1296 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--moon_leaf.svg` | 96×96 | 1314 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--old_vault_key.svg` | 96×96 | 1034 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--pill_ladle.svg` | 96×96 | 1092 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--red_elixir.svg` | 96×96 | 1237 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--sect_compass.svg` | 96×96 | 1196 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--seed_amber.svg` | 96×96 | 1090 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--star_fragment.svg` | 96×96 | 1417 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--sword_rubbing.svg` | 96×96 | 1260 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--traveler_ink.svg` | 96×96 | 1184 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--vein_globe.svg` | 96×96 | 1056 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--void_blackstone.svg` | 96×96 | 1263 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/curio--ward_plate.svg` | 96×96 | 1128 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--ancient_star_lotus.svg` | 96×96 | 2497 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--black_jade_scales.svg` | 96×96 | 1412 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--chaos_tea.svg` | 96×96 | 2009 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--cloud_lotus.svg` | 96×96 | 1322 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--corrosive_vine.svg` | 96×96 | 1617 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--crimson_ginseng.svg` | 96×96 | 1627 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--frost_pollen.svg` | 96×96 | 1373 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--green_spirit_grass.svg` | 96×96 | 1970 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--heaven_orchid.svg` | 96×96 | 2398 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--heaven_reed.svg` | 96×96 | 2373 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--immortal_peach.svg` | 96×96 | 1640 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--jade_dew_orchid.svg` | 96×96 | 2702 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--moon_spirit_rice.svg` | 96×96 | 2475 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--nether_lotus.svg` | 96×96 | 1660 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--pearl_fern.svg` | 96×96 | 2613 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--scorpion_grass.svg` | 96×96 | 1676 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--snowbell.svg` | 96×96 | 2193 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--star_purple_lingzhi.svg` | 96×96 | 1320 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/herb--thunder_fungus.svg` | 96×96 | 1499 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_focus.svg` | 96×96 | 1150 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_focus_celestial.svg` | 96×96 | 1462 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_focus_fine.svg` | 96×96 | 1295 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_fury.svg` | 96×96 | 1137 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_fury_celestial.svg` | 96×96 | 1449 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_fury_fine.svg` | 96×96 | 1282 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_life.svg` | 96×96 | 1146 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_life_celestial.svg` | 96×96 | 1458 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_life_fine.svg` | 96×96 | 1291 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_pierce.svg` | 96×96 | 1124 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_pierce_celestial.svg` | 96×96 | 1436 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_pierce_fine.svg` | 96×96 | 1269 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_wind.svg` | 96×96 | 1141 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_wind_celestial.svg` | 96×96 | 1453 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--battle_wind_fine.svg` | 96×96 | 1286 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill.svg` | 96×96 | 1159 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_celestial.svg` | 96×96 | 1471 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear.svg` | 96×96 | 1332 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear_celestial.svg` | 96×96 | 1644 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_clear_fine.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_fine.svg` | 96×96 | 1304 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm.svg` | 96×96 | 1326 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm_celestial.svg` | 96×96 | 1638 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--frost_thunder_pill_warm_fine.svg` | 96×96 | 1471 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light.svg` | 96×96 | 1165 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_celestial.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear.svg` | 96×96 | 1338 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear_celestial.svg` | 96×96 | 1650 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_clear_fine.svg` | 96×96 | 1483 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_fine.svg` | 96×96 | 1310 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm.svg` | 96×96 | 1332 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm_celestial.svg` | 96×96 | 1644 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_crimson_light_warm_fine.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath.svg` | 96×96 | 1159 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_celestial.svg` | 96×96 | 1471 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear.svg` | 96×96 | 1332 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear_celestial.svg` | 96×96 | 1644 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_clear_fine.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_fine.svg` | 96×96 | 1304 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm.svg` | 96×96 | 1326 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm_celestial.svg` | 96×96 | 1638 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_frost_breath_warm_fine.svg` | 96×96 | 1471 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill.svg` | 96×96 | 1200 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_celestial.svg` | 96×96 | 1512 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear.svg` | 96×96 | 1373 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear_celestial.svg` | 96×96 | 1685 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_clear_fine.svg` | 96×96 | 1518 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_fine.svg` | 96×96 | 1345 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm.svg` | 96×96 | 1367 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm_celestial.svg` | 96×96 | 1679 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_reverie_pill_warm_fine.svg` | 96×96 | 1512 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill.svg` | 96×96 | 1136 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_celestial.svg` | 96×96 | 1448 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear.svg` | 96×96 | 1309 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear_celestial.svg` | 96×96 | 1621 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_clear_fine.svg` | 96×96 | 1454 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_fine.svg` | 96×96 | 1281 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm.svg` | 96×96 | 1303 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm_celestial.svg` | 96×96 | 1615 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_venom_pill_warm_fine.svg` | 96×96 | 1448 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom.svg` | 96×96 | 1165 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_celestial.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear.svg` | 96×96 | 1338 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear_celestial.svg` | 96×96 | 1650 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_clear_fine.svg` | 96×96 | 1483 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_fine.svg` | 96×96 | 1310 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm.svg` | 96×96 | 1332 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm_celestial.svg` | 96×96 | 1644 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--hidden_void_bloom_warm_fine.svg` | 96×96 | 1477 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill.svg` | 96×96 | 1141 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_celestial.svg` | 96×96 | 1453 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear.svg` | 96×96 | 1314 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear_celestial.svg` | 96×96 | 1626 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_clear_fine.svg` | 96×96 | 1459 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_fine.svg` | 96×96 | 1286 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm.svg` | 96×96 | 1308 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm_celestial.svg` | 96×96 | 1620 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--qi_gathering_pill_warm_fine.svg` | 96×96 | 1453 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--refined_waste_pill.svg` | 96×96 | 1148 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--refined_waste_pill_nether.svg` | 96×96 | 1460 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill.svg` | 96×96 | 1152 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_celestial.svg` | 96×96 | 1464 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear.svg` | 96×96 | 1325 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear_celestial.svg` | 96×96 | 1637 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_clear_fine.svg` | 96×96 | 1470 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_fine.svg` | 96×96 | 1297 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm.svg` | 96×96 | 1319 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm_celestial.svg` | 96×96 | 1631 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--spirit_focus_pill_warm_fine.svg` | 96×96 | 1464 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill.svg` | 96×96 | 1124 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_celestial.svg` | 96×96 | 1436 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear.svg` | 96×96 | 1297 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear_celestial.svg` | 96×96 | 1609 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_clear_fine.svg` | 96×96 | 1442 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_fine.svg` | 96×96 | 1269 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm.svg` | 96×96 | 1291 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm_celestial.svg` | 96×96 | 1603 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--star_breakthrough_pill_warm_fine.svg` | 96×96 | 1436 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill.svg` | 96×96 | 1174 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_celestial.svg` | 96×96 | 1486 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear.svg` | 96×96 | 1347 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear_celestial.svg` | 96×96 | 1659 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_clear_fine.svg` | 96×96 | 1492 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_fine.svg` | 96×96 | 1319 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm.svg` | 96×96 | 1341 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm_celestial.svg` | 96×96 | 1653 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--toxic_fiend_pill_warm_fine.svg` | 96×96 | 1486 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/pill--waste_pill.svg` | 96×96 | 1142 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/relic--relic_jiuxiao_spear.svg` | 96×96 | 1535 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/relic--relic_silk_sword.svg` | 96×96 | 1973 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/relic--relic_thunder_box.svg` | 96×96 | 1917 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/relic--relic_tianji_sword.svg` | 96×96 | 2008 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--arenaPrestige.svg` | 96×96 | 1388 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--bodyTemperExp.svg` | 96×96 | 1171 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--bossBreakStacks.svg` | 96×96 | 1297 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--daoEssence.svg` | 96×96 | 1068 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--daoFruits.svg` | 96×96 | 1486 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--deductionPoints.svg` | 96×96 | 1260 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--faith.svg` | 96×96 | 1130 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--fragments.svg` | 96×96 | 1260 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--heavenShards.svg` | 96×96 | 1242 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--immortalSeekTokens.svg` | 96×96 | 1190 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--immortalSource.svg` | 96×96 | 1284 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--longevityChests.svg` | 96×96 | 1406 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--memoirs.svg` | 96×96 | 1450 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--pendingCuratedPicks.svg` | 96×96 | 1427 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--pillRefinedEssence.svg` | 96×96 | 1264 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--qi.svg` | 96×96 | 1203 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--reforgeStones.svg` | 96×96 | 1260 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--relicEssence.svg` | 96×96 | 1217 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--spirit.svg` | 96×96 | 1120 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--spiritStones.svg` | 96×96 | 1257 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--starCoreShards.svg` | 96×96 | 1373 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--starDust.svg` | 96×96 | 1374 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--talentPoints.svg` | 96×96 | 1155 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/resource--timeDew.svg` | 96×96 | 1111 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--ancient_star_lotus.svg` | 96×96 | 1160 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--chaos_tea.svg` | 96×96 | 1193 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--cloud_lotus.svg` | 96×96 | 1128 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--corrosive_vine.svg` | 96×96 | 1146 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--crimson_ginseng.svg` | 96×96 | 1129 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--green_spirit_grass.svg` | 96×96 | 1112 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--heaven_orchid.svg` | 96×96 | 1111 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--heaven_reed.svg` | 96×96 | 1105 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--immortal_peach.svg` | 96×96 | 1147 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--jade_dew_orchid.svg` | 96×96 | 1124 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--moon_spirit_rice.svg` | 96×96 | 1123 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--nether_lotus.svg` | 96×96 | 1137 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--pearl_fern.svg` | 96×96 | 1154 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--scorpion_grass.svg` | 96×96 | 1152 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--snowbell.svg` | 96×96 | 1136 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/seed--thunder_fungus.svg` | 96×96 | 1134 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/spirit-fire--chaos.svg` | 96×96 | 1230 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/spirit-fire--lotus.svg` | 96×96 | 1192 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/spirit-fire--moon.svg` | 96×96 | 1030 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/spirit-fire--nether.svg` | 96×96 | 1175 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/spirit-fire--thunder.svg` | 96×96 | 1152 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--alchemy_core.svg` | 96×96 | 1177 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--body_core.svg` | 96×96 | 1302 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--boundary_core.svg` | 96×96 | 1272 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--cave_core.svg` | 96×96 | 1272 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--constellation_core.svg` | 96×96 | 1696 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--curio_core.svg` | 96×96 | 1164 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--dawn_core.svg` | 96×96 | 1266 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--dual_core.svg` | 96×96 | 1234 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--eclipse_core.svg` | 96×96 | 1155 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--fortune_core.svg` | 96×96 | 979 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--set_core.svg` | 96×96 | 1200 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--spirit_core.svg` | 96×96 | 1212 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--sword_core.svg` | 96×96 | 1108 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/star-core--thunder_core.svg` | 96×96 | 1111 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--bamboo-deep.svg` | 96×96 | 3521 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--bamboo-plain.svg` | 96×96 | 2489 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--bamboo-return.svg` | 96×96 | 3182 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--bamboo-scars.svg` | 96×96 | 2990 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--mirror-plain.svg` | 96×96 | 1613 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/micro/study--mirror-return.svg` | 96×96 | 1776 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/category--curio.svg` | 96×96 | 1321 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/category--scroll.svg` | 96×96 | 1467 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/category--spirit-fire.svg` | 96×96 | 1190 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/category--star-core.svg` | 96×96 | 1691 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--abyss_ice.svg` | 96×96 | 1277 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--altar_censer.svg` | 96×96 | 1468 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--ancestral_focus.svg` | 96×96 | 1275 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--arena_banner.svg` | 96×96 | 1398 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--astral_chart.svg` | 96×96 | 1736 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--bronze_mirror.svg` | 96×96 | 1379 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--caravan_jade.svg` | 96×96 | 1148 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--celestial_anchor.svg` | 96×96 | 1514 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--distant_bell.svg` | 96×96 | 1301 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--dragon_tooth.svg` | 96×96 | 1271 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--duel_jade.svg` | 96×96 | 1439 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--furnace_gasket.svg` | 96×96 | 1728 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--hero_tassel.svg` | 96×96 | 1220 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--incense_tablet.svg` | 96×96 | 1253 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--jade_calculator.svg` | 96×96 | 1766 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--last_challenger.svg` | 96×96 | 1248 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--living_root.svg` | 96×96 | 1397 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--merchant_weights.svg` | 96×96 | 1294 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--moon_leaf.svg` | 96×96 | 1602 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--old_vault_key.svg` | 96×96 | 1170 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--pill_ladle.svg` | 96×96 | 1229 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--red_elixir.svg` | 96×96 | 1236 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--sect_compass.svg` | 96×96 | 1194 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--seed_amber.svg` | 96×96 | 1232 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--star_fragment.svg` | 96×96 | 1736 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--sword_rubbing.svg` | 96×96 | 1258 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--traveler_ink.svg` | 96×96 | 1183 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--vein_globe.svg` | 96×96 | 1199 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--void_blackstone.svg` | 96×96 | 1261 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/curio--ward_plate.svg` | 96×96 | 1127 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--ancient_star_lotus.svg` | 96×96 | 3350 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--black_jade_scales.svg` | 96×96 | 1823 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--chaos_tea.svg` | 96×96 | 2425 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--cloud_lotus.svg` | 96×96 | 1607 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--corrosive_vine.svg` | 96×96 | 1894 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--crimson_ginseng.svg` | 96×96 | 2218 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--frost_pollen.svg` | 96×96 | 1912 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--green_spirit_grass.svg` | 96×96 | 2526 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--heaven_orchid.svg` | 96×96 | 3092 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--heaven_reed.svg` | 96×96 | 3207 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--immortal_peach.svg` | 96×96 | 1778 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--jade_dew_orchid.svg` | 96×96 | 3536 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--moon_spirit_rice.svg` | 96×96 | 2753 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--nether_lotus.svg` | 96×96 | 1816 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--pearl_fern.svg` | 96×96 | 3527 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--scorpion_grass.svg` | 96×96 | 2101 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--snowbell.svg` | 96×96 | 2469 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--star_purple_lingzhi.svg` | 96×96 | 1461 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/herb--thunder_fungus.svg` | 96×96 | 1496 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_focus.svg` | 96×96 | 1149 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_focus_celestial.svg` | 96×96 | 1605 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_focus_fine.svg` | 96×96 | 1294 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_fury.svg` | 96×96 | 1136 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_fury_celestial.svg` | 96×96 | 1592 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_fury_fine.svg` | 96×96 | 1281 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_life.svg` | 96×96 | 1145 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_life_celestial.svg` | 96×96 | 1601 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_life_fine.svg` | 96×96 | 1290 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_pierce.svg` | 96×96 | 1123 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_pierce_celestial.svg` | 96×96 | 1579 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_pierce_fine.svg` | 96×96 | 1268 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_wind.svg` | 96×96 | 1140 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_wind_celestial.svg` | 96×96 | 1596 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--battle_wind_fine.svg` | 96×96 | 1285 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill.svg` | 96×96 | 1158 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_celestial.svg` | 96×96 | 1614 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear.svg` | 96×96 | 1330 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear_celestial.svg` | 96×96 | 1786 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_clear_fine.svg` | 96×96 | 1475 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_fine.svg` | 96×96 | 1303 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm.svg` | 96×96 | 1324 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm_celestial.svg` | 96×96 | 1780 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--frost_thunder_pill_warm_fine.svg` | 96×96 | 1469 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light.svg` | 96×96 | 1164 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_celestial.svg` | 96×96 | 1620 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear.svg` | 96×96 | 1336 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear_celestial.svg` | 96×96 | 1792 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_clear_fine.svg` | 96×96 | 1481 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_fine.svg` | 96×96 | 1309 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm.svg` | 96×96 | 1330 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm_celestial.svg` | 96×96 | 1786 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_crimson_light_warm_fine.svg` | 96×96 | 1475 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath.svg` | 96×96 | 1158 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_celestial.svg` | 96×96 | 1614 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear.svg` | 96×96 | 1330 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear_celestial.svg` | 96×96 | 1786 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_clear_fine.svg` | 96×96 | 1475 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_fine.svg` | 96×96 | 1303 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm.svg` | 96×96 | 1324 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm_celestial.svg` | 96×96 | 1780 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_frost_breath_warm_fine.svg` | 96×96 | 1469 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill.svg` | 96×96 | 1199 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_celestial.svg` | 96×96 | 1655 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear.svg` | 96×96 | 1371 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear_celestial.svg` | 96×96 | 1827 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_clear_fine.svg` | 96×96 | 1516 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_fine.svg` | 96×96 | 1344 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm.svg` | 96×96 | 1365 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm_celestial.svg` | 96×96 | 1821 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_reverie_pill_warm_fine.svg` | 96×96 | 1510 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill.svg` | 96×96 | 1135 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_celestial.svg` | 96×96 | 1591 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear.svg` | 96×96 | 1307 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear_celestial.svg` | 96×96 | 1763 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_clear_fine.svg` | 96×96 | 1452 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_fine.svg` | 96×96 | 1280 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm.svg` | 96×96 | 1301 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm_celestial.svg` | 96×96 | 1757 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_venom_pill_warm_fine.svg` | 96×96 | 1446 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom.svg` | 96×96 | 1164 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_celestial.svg` | 96×96 | 1620 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear.svg` | 96×96 | 1336 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear_celestial.svg` | 96×96 | 1792 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_clear_fine.svg` | 96×96 | 1481 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_fine.svg` | 96×96 | 1309 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm.svg` | 96×96 | 1330 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm_celestial.svg` | 96×96 | 1786 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--hidden_void_bloom_warm_fine.svg` | 96×96 | 1475 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill.svg` | 96×96 | 1140 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_celestial.svg` | 96×96 | 1596 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear.svg` | 96×96 | 1312 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear_celestial.svg` | 96×96 | 1768 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_clear_fine.svg` | 96×96 | 1457 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_fine.svg` | 96×96 | 1285 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm.svg` | 96×96 | 1306 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm_celestial.svg` | 96×96 | 1762 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--qi_gathering_pill_warm_fine.svg` | 96×96 | 1451 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--refined_waste_pill.svg` | 96×96 | 1147 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--refined_waste_pill_nether.svg` | 96×96 | 1603 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill.svg` | 96×96 | 1151 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_celestial.svg` | 96×96 | 1607 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear.svg` | 96×96 | 1323 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear_celestial.svg` | 96×96 | 1779 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_clear_fine.svg` | 96×96 | 1468 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_fine.svg` | 96×96 | 1296 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm.svg` | 96×96 | 1317 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm_celestial.svg` | 96×96 | 1773 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--spirit_focus_pill_warm_fine.svg` | 96×96 | 1462 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill.svg` | 96×96 | 1123 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_celestial.svg` | 96×96 | 1579 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear.svg` | 96×96 | 1295 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear_celestial.svg` | 96×96 | 1751 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_clear_fine.svg` | 96×96 | 1440 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_fine.svg` | 96×96 | 1268 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm.svg` | 96×96 | 1289 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm_celestial.svg` | 96×96 | 1745 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--star_breakthrough_pill_warm_fine.svg` | 96×96 | 1434 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill.svg` | 96×96 | 1173 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_celestial.svg` | 96×96 | 1629 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear.svg` | 96×96 | 1345 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear_celestial.svg` | 96×96 | 1801 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_clear_fine.svg` | 96×96 | 1490 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_fine.svg` | 96×96 | 1318 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm.svg` | 96×96 | 1339 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm_celestial.svg` | 96×96 | 1795 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--toxic_fiend_pill_warm_fine.svg` | 96×96 | 1484 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/pill--waste_pill.svg` | 96×96 | 1141 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/relic--relic_jiuxiao_spear.svg` | 96×96 | 1533 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/relic--relic_silk_sword.svg` | 96×96 | 2119 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/relic--relic_thunder_box.svg` | 96×96 | 2064 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/relic--relic_tianji_sword.svg` | 96×96 | 2003 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--arenaPrestige.svg` | 96×96 | 1529 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--bodyTemperExp.svg` | 96×96 | 1170 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--bossBreakStacks.svg` | 96×96 | 1295 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--daoEssence.svg` | 96×96 | 1068 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--daoFruits.svg` | 96×96 | 1767 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--deductionPoints.svg` | 96×96 | 1260 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--faith.svg` | 96×96 | 1272 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--fragments.svg` | 96×96 | 1258 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--heavenShards.svg` | 96×96 | 1239 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--immortalSeekTokens.svg` | 96×96 | 1332 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--immortalSource.svg` | 96×96 | 1282 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--longevityChests.svg` | 96×96 | 1404 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--memoirs.svg` | 96×96 | 1448 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--pendingCuratedPicks.svg` | 96×96 | 1424 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--pillRefinedEssence.svg` | 96×96 | 1262 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--qi.svg` | 96×96 | 1201 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--reforgeStones.svg` | 96×96 | 1395 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--relicEssence.svg` | 96×96 | 1352 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--spirit.svg` | 96×96 | 1261 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--spiritStones.svg` | 96×96 | 1255 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--starCoreShards.svg` | 96×96 | 1370 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--starDust.svg` | 96×96 | 1612 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--talentPoints.svg` | 96×96 | 1153 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/resource--timeDew.svg` | 96×96 | 1253 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--ancient_star_lotus.svg` | 96×96 | 1316 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--chaos_tea.svg` | 96×96 | 1361 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--cloud_lotus.svg` | 96×96 | 1272 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--corrosive_vine.svg` | 96×96 | 1314 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--crimson_ginseng.svg` | 96×96 | 1273 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--green_spirit_grass.svg` | 96×96 | 1256 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--heaven_orchid.svg` | 96×96 | 1255 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--heaven_reed.svg` | 96×96 | 1243 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--immortal_peach.svg` | 96×96 | 1315 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--jade_dew_orchid.svg` | 96×96 | 1268 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--moon_spirit_rice.svg` | 96×96 | 1267 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--nether_lotus.svg` | 96×96 | 1299 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--pearl_fern.svg` | 96×96 | 1322 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--scorpion_grass.svg` | 96×96 | 1308 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--snowbell.svg` | 96×96 | 1292 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/seed--thunder_fungus.svg` | 96×96 | 1284 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/spirit-fire--chaos.svg` | 96×96 | 1228 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/spirit-fire--lotus.svg` | 96×96 | 1190 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/spirit-fire--moon.svg` | 96×96 | 1172 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/spirit-fire--nether.svg` | 96×96 | 1174 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/spirit-fire--thunder.svg` | 96×96 | 1150 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--alchemy_core.svg` | 96×96 | 1175 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--body_core.svg` | 96×96 | 1300 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--boundary_core.svg` | 96×96 | 1270 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--cave_core.svg` | 96×96 | 1270 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--constellation_core.svg` | 96×96 | 1691 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--curio_core.svg` | 96×96 | 1163 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--dawn_core.svg` | 96×96 | 1264 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--dual_core.svg` | 96×96 | 1232 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--eclipse_core.svg` | 96×96 | 1153 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--fortune_core.svg` | 96×96 | 1133 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--set_core.svg` | 96×96 | 1198 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--spirit_core.svg` | 96×96 | 1210 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--sword_core.svg` | 96×96 | 1107 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/star-core--thunder_core.svg` | 96×96 | 1110 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--bamboo-deep.svg` | 96×96 | 5350 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--bamboo-plain.svg` | 96×96 | 3281 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--bamboo-return.svg` | 96×96 | 5155 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--bamboo-scars.svg` | 96×96 | 4820 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--mirror-plain.svg` | 96×96 | 2737 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-22b-natal/regular/study--mirror-return.svg` | 96×96 | 2900 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/art.ts:6–14,36–40,91–94 |
| `src/assets/v8-23b-relics/micro/herb--thunder_fungus.svg` | 96×96 | 795 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill.svg` | 96×96 | 764 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_celestial.svg` | 96×96 | 1055 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear.svg` | 96×96 | 928 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear_celestial.svg` | 96×96 | 1219 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_clear_fine.svg` | 96×96 | 1074 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_fine.svg` | 96×96 | 910 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm.svg` | 96×96 | 921 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm_celestial.svg` | 96×96 | 1212 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/pill--star_breakthrough_pill_warm_fine.svg` | 96×96 | 1067 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/relic--relic_danhuo_robe.svg` | 96×96 | 1119 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/relic--relic_jiuxiao_armor.svg` | 96×96 | 1273 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/relic--relic_shennian_mask.svg` | 96×96 | 1221 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/seed--corrosive_vine.svg` | 96×96 | 648 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/seed--nether_lotus.svg` | 96×96 | 767 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/seed--pearl_fern.svg` | 96×96 | 928 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/study--bamboo-spring.svg` | 96×96 | 1325 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/trait--bamboo-ordinary.svg` | 96×96 | 1018 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/trait--bamboo-storm-knot.svg` | 96×96 | 1168 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/trait--bamboo-stout.svg` | 96×96 | 1157 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/trait--bamboo-swift.svg` | 96×96 | 1150 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/micro/trait--bamboo-twin.svg` | 96×96 | 1314 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/herb--thunder_fungus.svg` | 96×96 | 796 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill.svg` | 96×96 | 764 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_celestial.svg` | 96×96 | 1055 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear.svg` | 96×96 | 928 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear_celestial.svg` | 96×96 | 1219 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_clear_fine.svg` | 96×96 | 1074 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_fine.svg` | 96×96 | 910 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm.svg` | 96×96 | 921 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm_celestial.svg` | 96×96 | 1212 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/pill--star_breakthrough_pill_warm_fine.svg` | 96×96 | 1067 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/relic--relic_danhuo_robe.svg` | 96×96 | 1445 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/relic--relic_jiuxiao_armor.svg` | 96×96 | 1602 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/relic--relic_shennian_mask.svg` | 96×96 | 1595 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/seed--corrosive_vine.svg` | 96×96 | 878 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/seed--nether_lotus.svg` | 96×96 | 1013 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/seed--pearl_fern.svg` | 96×96 | 1072 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/study--bamboo-spring.svg` | 96×96 | 1638 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/trait--bamboo-ordinary.svg` | 96×96 | 1331 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/trait--bamboo-storm-knot.svg` | 96×96 | 1481 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/trait--bamboo-stout.svg` | 96×96 | 1470 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/trait--bamboo-swift.svg` | 96×96 | 1463 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-23b-relics/regular/trait--bamboo-twin.svg` | 96×96 | 1627 | ? | 旧登记 | 无现行呈现证据 | src/data/natalCraft/lifetimeArt/index.ts:6–7,29–39,45–53 |
| `src/assets/v8-28c/ancient_star_lotus.svg` | 24×24 vb | 534 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/arenaPrestige.svg` | 24×24 vb | 538 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/corrosive_vine.svg` | 24×24 vb | 571 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/crimson_ginseng.svg` | 24×24 vb | 567 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/daoEssence.svg` | 24×24 vb | 545 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/green_spirit_grass.svg` | 24×24 vb | 548 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/immortalSeekTokens.svg` | 24×24 vb | 544 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/jade_dew_orchid.svg` | 24×24 vb | 563 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/qi.svg` | 24×24 vb | 562 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/qi_gathering_pill.svg` | 24×24 vb | 549 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/reforgeStones.svg` | 24×24 vb | 546 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relicEssence.svg` | 24×24 vb | 532 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_earth_seal.svg` | 24×24 vb | 539 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_iron_cleaver.svg` | 24×24 vb | 548 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_jiuxiao_armor.svg` | 24×24 vb | 570 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_shennian_mask.svg` | 24×24 vb | 558 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_silk_sword.svg` | 24×24 vb | 568 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_venom_gourd.svg` | 24×24 vb | 560 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_water_mirror.svg` | 24×24 vb | 575 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/relic_wooden_sword.svg` | 24×24 vb | 555 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/scorpion_grass.svg` | 24×24 vb | 567 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/spirit.svg` | 24×24 vb | 554 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/spiritStones.svg` | 24×24 vb | 541 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/spirit_focus_pill.svg` | 24×24 vb | 538 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/talentPoints.svg` | 24×24 vb | 552 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/thunder_fungus.svg` | 24×24 vb | 557 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/timeDew.svg` | 24×24 vb | 536 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/assets/v8-28c/toxic_fiend_pill.svg` | 24×24 vb | 529 | ? | 无链 | 无上屏证据 | 现行源无目录/URL/glob 入口；历史清单 docs/development/V8-28C/FILES.txt:589–616 |
| `src/components/panels/market/NightRiver.svg` | 1000×600 vb | 7044 | ? | 定址 | 外围/条件 | src/components/panels/market/marketStage.css:44 |
| `src/components/panels/market/antiqueCurios.webp` | 950×760 | 157444 | ? | 定址 | 外围/条件 | src/components/panels/market/AntiqueArt.tsx:11 |
| `src/components/panels/market/antiqueRiver.webp` | 1400×560 | 111352 | ? | 定址 | 外围/条件 | src/components/panels/market/antique.css:5,15 |
| `src/components/panels/market/antiqueSeals.webp` | 950×760 | 170250 | ? | 定址 | 外围/条件 | src/components/panels/market/AntiqueArt.tsx:13 |
| `src/components/panels/market/antiqueTable.webp` | 1400×788 | 44440 | ? | 定址 | 外围/条件 | src/components/panels/market/antique.css:22 |
| `src/components/panels/market/antiqueTools.webp` | 950×760 | 159836 | ? | 定址 | 外围/条件 | src/components/panels/market/AntiqueArt.tsx:12 |
| `src/components/panels/market/antiqueWares.webp` | 950×760 | 146214 | ? | 定址 | 外围/条件 | src/components/panels/market/AntiqueArt.tsx:10 |
| `src/components/panels/tower/pool-phone.webp` | 1024×1536 | 215640 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
| `src/components/panels/tower/pool.webp` | 1536×1024 | 278402 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
| `src/components/sect/sectRtsBanners.webp` | 880×880 | 171264 | ? | 定址 | 外围/条件 | src/components/sect/SectMuster.tsx:15 |
| `src/components/sect/sectRtsBannersWide.webp` | 1080×1080 | 257628 | ? | 定址 | 外围/条件 | src/components/sect/SectMuster.tsx:16 |
| `src/pwa/ink-moon.svg` | 512×512 | 4986 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
| `src/styles/linen-wash.webp` | 85×80 | 2228 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
| `src/styles/pine-wash.webp` | 160×100 | 1190 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
| `src/styles/stone-wash.webp` | 147×83 | 1746 | ? | 无构建图 | 外围/条件 | 现行客户端未见正常载入路径；独立生产构建无同字节图片文件 |
