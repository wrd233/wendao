# V16-W1-DOT1｜内部事实盘点总览

**冻结源：** `93710ee938cedc473f05170d2dc3ae14164d4200`（`origin/v16/experience-research`）；`src` tree `4c4daa85b1e73aa6f209ae2dad642b2f4d25975f`。本分支仅交客观事实，不修改业务、CSS、美术或原文，不裁决设计、美感、配色及改词。F＝已通最高塔层，R＝境界索引，不能互相硬换算。

## 1. 六路索引与去重后的量化底账

下表是六个原生 GPT-6.2 Astra Max 子代理的最终恢复版。引用索引均指其详细清册，原始证据为冻结仓库的路径及行号。不同集合不会叠加成一个“病灶数量”。

|任务|核心分母和读数|证据文件|
|---|---|---|
|S1 场景|5 一级域；19 个字符串位置＝17 SystemId＋hub/world；31 个非重复主要落点或全屏模式；10 仙山建筑、5 活动牌＋条件地图；43 披露节点。7 导航函数的 53 字面调用点、14 目的地，含旧壳。|[s1-screen-flow-topology.md](s1-screen-flow-topology.md) §§1–8，逐屏、级别、门槛及 390×844 头部表|
|S2 弹层|三种题定公共封装 184 源调用点/75 文件＝InkDialog 40＋InkSheet 139＋JadeCard 5；内含 3 封装内部位，非 184 个互不相干的业务弹窗。|[s2-modals-forms-inventory.md](s2-modals-forms-inventory.md) §§1–3|
|S2 表单|127 个题定 JSX 开标签/47 文件：select 10、input 32、fieldset 5、details 36、summary 36、kbd 8。另 textarea 4、form 4，非同一分母。|同上 §4|
|S3 文案|997 个非测试 TS/TSX 文件、25,595 个中文/标签 AST 位；主账 590 说明性文本位/540 源行/128 文件/571 不同原文；375 旁证位，不能算现役曝光。|[s3-copy-narrative-audit.md](s3-copy-narrative-audit.md) §§1–5|
|S4 图像|public/art 596 跟踪文件（595 WebP＋1 JSON）；src/assets 615（611 图＋4 非图）；主范围共 1,206 图，23,990,520 B；外围 21 图，逐件合计 1,227。|[s4-art-assets-matrix.md](s4-art-assets-matrix.md) §§1–5、逐件原图账|
|S5 CSS|src 120 文件、48,720 行、1,568,155 B、448 条 !important；117 有生产路径、3 未连通旧文件；另文档原型 1 文件6条，故全仓 121/454。|[s5-css-cascade-debt.md](s5-css-cascade-debt.md) §§1–6|
|S6 操作与保护|8 条条件化操作链，9 条 V15 决策分解为 26 回归主题；全 src 52 个 testid 发射站位/12 非测试生产 TSX（含 1 属性对象展开）。|[s6-v15-layer2-separation-map.md](s6-v15-layer2-separation-map.md) §§1–3|

口径：源码存在 ≠ 正常路由可达 ≠ 该分支挂载 ≠ 视口实际可见 ≠ 真人出现频率。没有全量玩家遥测。“高频”按任务书指定入口或常驻条件，不填虚构概率。受条件重复展示的源坐标只算一次；表单嵌套、图片预取、旧注册、剧情分支不重复计数。首轮实际构建和浏览器读数与云盘重置后重新生成的文档分开；未保存的原临时日志不冒充可复跑的录屏。

## 2. S1｜拓扑、头部与多头入口（事实索引）

|一级域|标准显露／可进入|冻结定位|
|---|---|---|
|仙山|F50 或 R2|src/data/fiveDomainsContract.ts:45-58|
|山河|F50 或 R2 显露；F60 或 R2 可进入，F50–59 且 R<2 的雾锁状态不能进|src/data/fiveDomainsContract.ts:59-72|
|演武|F0/R0 默认|src/data/fiveDomainsContract.ts:73-86|
|修行|F0/R0，先 zen 而非自动穴图|src/data/fiveDomainsContract.ts:87-100；src/components/panels/CultivationHub.tsx:44-53|
|器阵|F10 或 R1，记住上次 gear/stars|src/data/fiveDomainsContract.ts:101-115；src/App.tsx:528-535|

S1 §3–5 按31落点/模式及43披露节点提供逐关/境、点击数、组件名与类名，局部子页及全屏替换另列。头部独立带（实读 CSS px，非 z-index 计数）：

- F0 演武 H 0–72，SceneFrame 72–102；F600 四路 104–138。提示 y409.7/458.7/720.3（F600）不是紧贴顶部的独立导航层。坐禅 H0–72、子签72–117；境界牌129–184 是正文。经脉另 SceneFrame117–148。
- 铸剑、铭纹、器传：HUD、器阵子签、gear-subbar、共鸣、SceneFrame、殿内签六带，可见 y0–272.9（铭纹至273.4）。请星五带；镇世碑三带（此样本无 HUD），九州图只有地图头，不能跨状态加总。
- HUD：src/components/shell/DomainTopHud.tsx:53-99；SceneFrame：src/components/layout/SceneUi.tsx:113-161；器阵层：src/components/panels/ArmoryDomainHub.tsx:95-145,195-238；390px 条件：src/components/shell/fiveDomains.css:1937-1952。实读详见 S1 §7。

源/实测反例（同一冻结源，不外推至整个系统）：

1. **F0 Esc 到 hub**：标准底栏只有演武和修行，Escape 可到尚不显露的仙山外壳；不代表提前解锁建筑或可付款。src/App.tsx:446-459,610-622；src/engine/disclosureEngine.ts:83-92。
2. **铭纹入口前缀不一致**：普通器阵切铭纹仍 activeView=gear，按钮发 refining:affixes，外壳过滤前缀；实际点图谱 dialog[open]=0。直接 navigate('refining') 的路径不同，未实测第二条。src/App.tsx:231-237,471-494,527-534；src/components/layout/sheetRouting.ts:75-77；src/components/panels/RefiningPanel.tsx:112-120,461-463。
3. **镇世碑并非唯一入口/唯一返回**：山河、塔阈门、邀约、渡口汇入同壳；普通返回通用 returnToHub，厅内 Esc closeSheet 实读回山河卡页。src/components/shell/WorldJourneys.tsx:47-55；src/components/panels/tower/TowerThreshold.tsx:296-307；src/components/worldBoss/WorldBossStage.tsx:441-446,590-599；src/App.tsx:446-459,816-819,943-955。
4. 地图返卡页不是通用栈，来源单清除条件见 src/components/layout/useReturnPath.ts:19-49；src/App.tsx:514-523,589-622。没有证据声称必然无出口的死循环。
5. 仙坊旧寻宝签不等于现役抽卡入口。src/components/panels/MarketPanel.tsx:77-99,136-142；src/components/panels/market/SeekingMarket.tsx:5-26。

## 3. S2 / S3｜交互打断与原文账的交叉关系

S2 底层原生 dialog19、非原生 role=dialog9（其中3处 aria-modal=true）、createPortal16（含非模态转挂），JadePopover36、JadeReading3，均与三封装调用可能包含/重叠，不能相加。触发业务面184点：开局引导2、战斗试演32、归山仙山7、养成内务117、托付1、商店仙坊9、剧情游记9、设置1、壳层查询3、公共封装3。详见 S2 §§2–5。公共焦点/关闭规则：src/components/modals/InkDialog.tsx:20-71；src/components/modals/InkSheet.tsx:15-22。

|条件类型|客观边界|证据|
|---|---|---|
|存档异常 / 归山|未 ready/unsafe 的设置槽；离线≥600秒的回执或旧 pending；归山需 !showSave、!ritual，不是再次领取。|src/App.tsx:156,192-202,987-990；src/engine/offlineEngine.ts:55；src/engine/saveEngine.ts:380-384|
|主动邀约|6 个候选节点 F0/10/15/100/250/600；至少15活跃分钟，60分钟限制，拒绝/略过不追。到层≠必弹；答邀约仅应答并导航，不等于开启强课。|src/data/progressionEconomy/invitations.ts:4-10；src/engine/progressionEconomy/invitationClock.ts:34-62；src/components/onboarding/ActiveInvitation.tsx:72-88；src/store/worldStore.ts:976-980|
|强课 / 旧演出|点课或续已付课；当前600壳旧自动序幕导演短路，五张旧里程碑横幅在普通 App 传 onTutorialReport 的路径不选取。|src/App.tsx:159-171,226-230,290-312,839-846,1099-1102；src/components/panels/CombatPanel.tsx:294-303|
|玩家触发|真实战果、首脉、择宝、仪式可在动作后接管；免费同敌试演必须明确手动打开，不是主线自动抢焦点。|S2 §5 逐触发/互斥表；src/components/panels/tower/PracticeEntry.tsx:28|
|未测|条件交集由源码推导，不将可能重叠报告为发生率、抢焦点实测次数。|S2 §5.1与§6，S1 §7|

S3 结构存量（不同编码单位不相加）：
- 主线7卷34固定步骤、15非固定目标说明、12侧任务；12章36幕、12寓言、24选择；262写定拍位含两路尾声及条件插句，不是一位玩家的必播剧本。src/data/mainQuest.ts:25-81,92-125；src/data/storyScript.ts:64-99；src/engine/storyJournalEngine.ts:205-263。
- 21旧里程碑54拍；序幕1份8拍；天道3册17场126拍39选择；先贤6卷34拍12选择；17殿堂、51步35 tips、12境诗；15强课45步、16弱提示、6主动邀约。各族的实际触发/历史或未证消费者见 S3 §§1–2。
- 文案主账 590 位含财务164、法务108、技术138、说明227、长句47；标签重叠，不能合称684个病灶。另有375旁证（财务69、法务25、技术233、说明156、长4），不算玩家当前曝光。18个既有原文正面对照片段见 S3 §4；未产生任何改文案。
- 典型原文的实际位置：归山“本次所得已入账” src/components/modals/OfflineBriefingModal.tsx:119；灵石详情留款说明 src/components/shell/DomainTopHud.tsx:114；托付拒因 src/components/shell/Delegation.tsx:72,151；试演标题下“零消耗 · 零首通 · 不落档” src/components/panels/tower/PracticeRoom.tsx:89；资源输入 src/components/shell/ResourceBook.tsx:106；淬锋承伤估值 src/components/relic/InvestmentReading.tsx:98。入口/频类不等价于真实阅读或错误。

## 4. S4｜资产与当前状态混用 Top 10（不作风格优劣判断）

public/art 的 595 张比目视底本约577多18，不把差值称作新版新增。五族仅按 Antigravity 底本明示目录：A 59，B 103，C 12，D 5，E 5，另411未逐种归类（351同产线、60其他），完整逐件留“不确定”而非凭路径冒充目视。主1,206张互斥引用状态：定址41、造址182、登记371、预取49、旧登记519、制图15、无当前正常生产路径29。最后一类非删除清单；其中28旧图与 weapons/spirit_spring.webp，后者和真正消费者 props 的文件相同但路径不同，详见 S4 引用账。

同一具体状态已证族数降序，先独立正文/实战、后依赖底栏的组合；同档固定次序，不是流量或审美评分。

|序|状态|同状态可共用族|主证据（其他条件详 S4 §同屏矩阵）|
|---:|---|---|---|
|1|星影剧场·东方长凡第二拍|B+C+E|src/data/sageEchoes.ts:45-59；src/components/chronicle/InkAvgScene.tsx:7-10,98-105,129-141|
|2|塔战画布|B+D|src/components/towerInk/figures.ts:129-148,511-525|
|3|世界王实战|B+D|src/components/worldBoss/WorldBossStage.tsx:331-345,394-404；src/data/worldBossArt.ts:14-59|
|4|洞府·已摆普通建筑|A+E|src/components/panels/CavePanel.tsx:732,974-978；src/components/visuals/Garden.tsx:19-32；src/components/layout/SceneUi.tsx:47,73|
|5|铸剑炉中央台|A+E|src/components/panels/ForgeHallPanel.tsx:127,161-169；src/components/layout/SceneUi.tsx:52,73|
|6|万宝仙坊常市掌柜|C+E|src/components/panels/market/CommonMarket.tsx:135-149；src/components/layout/SceneUi.tsx:50,73|
|7|请星台常规池|A(底栏)+B|src/components/panels/star/StarCallAltar.tsx:164-169,253-258；src/components/shell/FiveDomainDock.tsx:105-112|
|8|藏剑阁非全屏|A(底栏)+E|src/components/panels/GearPanel.tsx:410；src/components/layout/SceneUi.tsx:51|
|9|铭纹殿非全屏|A(底栏)+E|src/components/panels/RefiningPanel.tsx:85-88,173-183；src/components/layout/SceneUi.tsx:49|
|10|历世器录非全屏|A(底栏)+E|src/components/panels/AnnalsHallPanel.tsx:98-103；src/components/layout/SceneUi.tsx:53|

S4 逐一拆真实图片、代码绘制、预取、隐藏、回退。例如丹炉/铸剑炉本体 WebP，仅风门/烟是 SVG（src/components/visuals/BronzeFurnace.tsx:20-42；src/components/panels/ForgeHallPanel.tsx:161-169），导航底栏主体图片与 Lucide 锁不是同一物件（src/components/shell/FiveDomainDock.tsx:105-122）；经脉内景、星盘为 SVG 路径（src/components/panels/meridian/InnerLandscape.tsx:20-38；src/components/visuals/StarChart.tsx:35-55,75-109）。83文件139 SVG/11 canvas词法开标签仅为源索引。

十个390×844合成生产状态的视口已解码 img URL / computed背景URL 分别为：演武15/0、坐禅14/0、藏剑阁13/1、铸剑炉14/0、铭纹殿14/0、器录15/0、请星21/2、仙山14/0、洞府11/0、万宝仙坊9/3。两个分母不可加作图片张数；遮挡/Canvas/真人访问频率未测。原临时日志未保存。

## 5. S5｜CSS 级联与硬编码事实

- 120份src/48,720行/448重要声明，前三 afk-storybook 130（src/styles/afk-storybook.css:274）、mobile-craft 106（src/styles/mobile-craft.css:155）、fiveDomains 88（src/components/shell/fiveDomains.css:33）合计324/448=72.32%。Top15完整源锚及同分规则见 S5 §3。
- 源路径互斥：静态19、普通惰性73、路由 CSS URL19、URL子表2、JSX inline4，共117可达。单个独立生产构建外置CSS67/1,213,744 B；首预载 mount-DvOta0mt.css 283,225 B。不能将67请求、117源入边或 git 跟踪121互换。
- 硬编码色词11,294次，7,563种RGBA/6,445 RGB；12个按HSV参数定义的固定分桶（非屏幕混色）。字号2,861次/346种归一表达式，圆角1,317次/166种。精确同选择器/上下文/属性键40,233，133异值键（85跨文件、48同文件）；不等价于133可见故障。S5 §4–5逐值/逐键。
- 旧壳不挂载≠旧样式不传输：.hub-mountain 97、.hub-fixed-dock 27个静态源Rule块仍命中旧类，源与dist首CSS有据；另3个src CSS只有未连通组件。S5 §5；S1 §6从 App.tsx:100-108,1117-1134核对当前挂载。CSS中的实际暗青/棕木/浅宣色值按固定规则统计，不给后续设计师预设色板。

## 6. S6｜八条操作链的现状输入/外显跳转数

指定起点、条件成立、无额外弹窗；收益自动结算/等候不是输入，不得把条件路径当实测人均、最低材料起号或五分钟完成率。详细前置、阅读项、额外分支见 S6 §1。

|链|起点→停止点|输入/跳转|关键分支|
|---|---|---:|---|
|归山→指定目标|已挂本次归山卡→可兑目标|自动收益0；1/1|翻账后3/3，若真冲穴再1；等待时不虚构go|
|吐纳→冲穴→破境|坐禅→普通破境发起|4/1|另穴+1；需回坐禅再+1/1，条件不足不算成功|
|连闯→败→整备再战|塔前→切配置后复战|5/4|不改方案直接再闯2/3；真实战报、切玩法另算|
|新兵→对比→成长|强化台已有入袋未佩同槽兵|3/0|已开二选一为5/2，未确认不是已得|
|请星→布阵|已有令的普通请星台→手动满席上阵|3/2|空席本体自动入队1/1；多段新角色演出另算|
|种草→炼丹|洞府默认种→丹房压炉|7/4|轮收−1，自选种+2；成熟不足等候|
|镇世碑|已经选合法王→讨伐/单扫/批扫|1/2、1/1、2/1|选王+1，交易前明确确认条件；日常与真杀不同|
|缺口→获取|HUD真实缺草钉→到洞府／实际成熟草|2/2、3/2|灵气→按原名查灵资→行明细3/2，仅查用途|

云端真实合成 F200 样本：山河→镇世碑→选赤炉→批扫→确认5次可信点击；批扫事务本身2击、默认1令、8旧管按7管给2魂晶/3器魄/6凡阶精粹。此为单样本，不延伸为其它前置、所有王、所有玩家。其余两次浏览器尝试超时未计成功，Vitest中断未报绿。（S6 §复核与证据边界。）

## 7. V15 不可破坏契约清册（S6 §2–3，保留定位、不重做设计）

|编号|现状需保真接口／不变量|代表性冻结源或单测|
|---|---|---|
|K01|V22存档版本、epoch、云恢复原子主卷；坏档拒绝|src/engine/saveEngine.ts:48,241-257,368-385；src/cloud/recovery.ts:3-30|
|K02–04|纯方案I唯一eventID、20/32/48常驻权重与条件12%独立上限，生存不回乘DPS；同物同阵同关无副作用淬锋报价、留款、实际可付款；旧域前沿不泄漏|src/engine/combatBudget/pricing.ts:15-56；src/engine/combatBudget/quote.ts:30-59；src/engine/frontierRushEngine.ts:11-65|
|K05–08|同根跨族一次、原生/活目标/真命中/相位/硬锁、派生不造根；15裸卡/105成长非唯一匙；5形×6套、48门槛八题；半开72–144刻、Q4/Q7/Q8真后件|src/engine/towerInk/ticketLedger.ts:59-92,112-180；src/data/v15Combat/index.ts:18-43；src/engine/towerInk/examDirector.ts:143-165,195-218,410-435|
|K09–10|只读Observation、有证才下诊断、同敌试演零丹耗/掉落/首通/XP/存档；借用资格、原局比对、焦点复原|src/engine/towerInk/observation.ts:43-65,80-119；src/engine/towerInk/diagnoseCombatDefeat.ts:8-21,82-112；src/engine/towerInk/practiceArena.ts:44-89|
|K11–14|商册/守阵首收据防跨世重领；外门/离线0.1s/23s/整段同账；掌天瓶直算在线闭关一致；零收益/满阶/唯一物不误扣|src/engine/progressionEconomy/settlement.test.ts:45-114；src/engine/progressionEconomy/receipts.test.ts:23-75,100-140|
|K15–16|双人初缘方案A不增卡/稀有度/保底；七道乙共享学额/限额、自然递减与首证独立|src/engine/starGuardians/firstBond.test.ts:9-42；src/engine/progressionEconomy/daoStudy.test.ts:23-89|
|K17–20|40资源分账不毁权；2/3钱包及至多1缺口钉；归山真实可兑单项与只读回看；6邀约节流；5游乐2熟务自选非日课|src/components/shell/wallet.test.tsx:24-67；src/engine/progressionEconomy/returnPractice.test.ts:63-112；src/engine/progressionEconomy/invitations.test.ts:28-101,133-140|
|K21–23|文火/洞府托付权限、目标、报价、留量、真实收据、可撤权；未授权不投、双击/过期/跨页签不重复扣；写盘失败不发布完成|src/engine/progressionEconomy/delegation.ts:16-21,56-72；src/engine/progressionEconomy/delegation.test.ts:30-95,120-154,174-224|
|K24–26|旧王原价90%扫荡与75s/120s模式不混，旧关无镜不普惠捷径，F99→100器魄无断崖且不送峰值到整个后段|src/engine/worldBossMetaEngine.ts:35-66,108-175,233-251；src/engine/reincarnationArtifactEngine.ts:88-99；src/data/grandTower.ts:264-301|

S6 §2 K01–K26逐项列出现有L1占位、需保留的L2数据/接口、生产及单测定位；§3列全部52个testid发射站位（含动态族/对象展开）及相关副作用回归。不是移除或改写清单。V15数值与机制底座100%保留为宪章明示要求，不把源测试存在误作本轮全仓通过。

静态未闭合边界：试演前台、周期存档/隐藏有 marker 守卫，但 resume 通路未以 marker 为前置，src/App.tsx:708-751、src/store/worldStore.ts:2805-2827。当前仅可达性风险，不报告为已发生写档；需要真页面隐藏→可见仍在试演时的实际保存字节/写次数和普通恢复控制。另 U6 真人协议未在本任务执行。

## 8. 交叉复核与复跑

六份最终文档的重新扫描、行号边界检查、源清册与复核命令均保存在各自报告；S2对S1/S3/S6的自动入口交叉核对消除旧里程碑/强课/归山/试演重复计数，S1与S4区分当前外壳 vs 历史图，S5的3旧不可达文件也不意味着同名规则不传输。各报告明确运行证据、源码推导及未证项。

在同一冻结 Git archive 独立目录以 Node 24.24.0 运行 npm ci（显式可写缓存）、npm run build：202包、Vite 6.4.6，2723模块，构建 exit 0（有大 chunk 警告）。Cloud Chromium 158.0.8127.0 / Playwright Core 1.58.2，以 390×844、DPR2、触控/减动、隔离合成V22存档、route.fulfill供应 dist 做 S1/S4/S6 限定探针。没有使用真人存档；没有全场景 runtime 通过、没有真人频率、没有全仓回归或视觉品质评级。临时执行器重置后，六表已恢复并重新核验，不冒充原日志仍在。

复验：`git rev-parse 93710ee938cedc473f05170d2dc3ae14164d4200:src`；`git diff --check`；`git diff --name-only 93710ee938cedc473f05170d2dc3ae14164d4200 HEAD`；读各报告末尾复算脚本（只读源或临时工具目录）。验收白名单仅本目录七份 MD。以下是报告最终复核 SHA256，既不把早期云盘原稿哈希混入，也不把归档受控代码当新生产实现。
- `s1-screen-flow-topology.md`：`642213867f8769b351b25d79b973f5a5d897876ef5a1e2e45734cdc29cb63d90`
- `s2-modals-forms-inventory.md`：`dd29ff08b1aa6be428d9b261153d1e25a76db462f184b241585fe6ce652812ba`
- `s3-copy-narrative-audit.md`：`716c998bc7b5249ef37b4db0e439ed6a44bdac9c25819d4a79eeaf0e6b57e62d`
- `s4-art-assets-matrix.md`：`715bd0e23c29505158c2f4775004358744d37ddfc1e0becdf40aef4d42a41477`
- `s5-css-cascade-debt.md`：`12f28ede46bd184197f17ed2245eb27cd70c29bb51fcdfe3bec540d4e6395f0a`
- `s6-v15-layer2-separation-map.md`：`a8f5766157356c92bbb39fcf41b72150c1c1d708bd1773d673a7a077af9659cc`
