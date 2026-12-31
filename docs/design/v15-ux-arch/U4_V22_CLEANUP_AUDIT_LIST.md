# U4｜V22 可以删什么，什么一行都不能少

**审计结论：能直接去掉的是旧入口与真死壳，不是已经兑现的权利。** 例如老山上的“收取”按钮在当前主程序不可达，但大塔每次前后台结算仍用同一引擎付本金，封存奖和每日首收又是另一笔。把三个名字一起删，测试也许变少，玩家的钱却会少。

**基准** `51d7993656ea3dc5174e6cc88e0febb79cbb471f`，仅施工规格，无生产改动。文件清单、确切测试名、命中位置、完整分块边见 [可机读清单](u4-cleanup-manifest.json)。下列都是该提交的证据，不是声称 V22 已经上线。

## 一、施工顺序与权限

1. Codex 1 先让**新建、加载、导入、重置和跨世**都直接创建 V22/600，不依赖进首页后的副作用；所有非 22 卷直接拒绝。把当前代构造和真物权从旧迁移文件分出，再删旧升格、百层映射及旧特权。
2. Codex 2 同轮只切战斗的旧保底；语义相关不等于有写权。两线在 Wave 2 合拢，再删最后的可选类型占位。资产身份、历史**当世/历世**物权与云事务原子性必须留下；不提供旧格式读取、兼容开关或补偿映射。
3. Wave 3 先打通真人可达的现行入口和测试，再裁低风险死壳。抽卡只做已拍板的普通池自选双人初缘；本清理不调整扫荡给付、跳关权限、首礼或既有资产单位。

**风险图例**：S0＝在本文指定入口及范围内删这个文件不改变现行用户行为，不意味着相关引擎/样式全都死；S1＝换调用或改相关回归后删；S2＝保护现行功能，仅替换专门列明的版本条件，或先交总控核准。**X** 表示关联路径不全在 Codex 1 白名单：Codex 1 只写有锁内文件，锁外清单（例如云封套、会话、装备身份、应用壳）交 Antigravity Wave 2/3 串行，不擅改另一线。

## 二、逐项手术清单

计数形如 **4/1/6**，是从生产入口可达 / 其他非测试 / 测试夹具的**物理匹配行数**，含声明和注释，同一行多次出现只计一次，绝不等同真实调用次数。精确模块入边、行号和词表在 JSON；所有声明与调用皆按同一份冻结源码核。

### 存档入口与字节安全

| 项／等级／归属 | 定位与静态引用（可达／其他／测试） | 施工与验收 |
|---|---|---|
| S01 · S1<br>Codex 1（经济/存档） | `src/engine/saveEngine.ts:47`<br>`src/engine/saveEngine.ts:267`<br>`src/engine/saveEngine.ts:316`<br>`SCHEMA_VERSION` 5/0/2 | 主卷只认数字 22；去掉 20 的升格支路，同时修携原件时 !==21 会误拒新卷的第二道门。保持原键（`src/saveKey.ts:2`），不改独立旁卷/剧本格式号。<br>**验**：带实物及未竟仪轨的 V22 在 JSON、备份码两条路均往返；19/20/21/未来/字符串/损坏输入均拒绝。 |
| S02 · S1<br>Codex 1（经济/存档） | `src/engine/historicalSave.ts:17`<br>`src/engine/historicalSave.ts:25`<br>`src/engine/historicalSave.ts:35`<br>`migrateV20ToV21` 4/0/1 | 删除 V19 冻结字段指纹、旧字段补齐与 V20 授予特权逻辑。仅留当前卷的安全 UTF-8 解包和解析。<br>**验**：拒绝不结算离线、不改变键值、不制造任何首礼或权益。 |
| S03 · S2<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/store/saveSession.ts:8`<br>`src/store/saveSession.ts:131`<br>`src/store/saveSession.ts:138`<br>`historicalKey` 4/0/0 | 撤 V19 专用快照入口，不清空用户数据；存在不受理字节是 invalid，不能当成空盘新建盖回；保留 :previous、:beforeReplace、坏卷保护与 CAS。<br>**验**：导入非法、晚到写入、磁盘已满，主卷与保险槽逐字节不变；V22 替换正常。 |
| S04 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/engine/returnLedger/strike.ts:7`<br>`src/engine/returnLedger/strike.ts:15`<br>`src/engine/returnLedger/strike.ts:25`<br>`openImportedClock` 3/0/0 | 删除仅旧包启用的整秒取整/WeakSet；保留已付雷击线上/离线共同结算与浮点尾差修正。<br>**验**：分片与整段的 V22 已付仪轨只结一次，不给任何跨版本输入计时。 |
| S05 · S2<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/cloud/envelope.ts:84`<br>`src/cloud/envelope.ts:86`<br>`src/cloud/envelope.ts:89`<br>`acceptMain` 3/0/0 | 云卷准入另写了 !==21；申请窄改为同一 V22 主卷校验，不能全局替换外层信封 version 或降低世号/手记属主检查。<br>**验**：V22 云导出与换机恢复成功；错版拒绝且本机不动。否则“本地绿、云上全拒”。 |
| S06 · S2<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/cloud/recovery.ts:5`<br>`src/cloud/recovery.ts:6`<br>`src/cloud/recovery.ts:13`<br>`recoverCloudRestore` 4/0/3 | 保护整文件。只有主卷仍等于事务前字节才回滚旁卷；主卷已成功不倒退，不能删除模块顶部恢复副作用。<br>**验**：主卷已落/未落、损坏待办、旁卷写失败、并发陈旧逐键对账，不改云恢复算法。 |
| S07 · S2<br>Codex 1（经济/存档） | `src/engine/marketDao/archive.ts:77`<br>`src/engine/marketDao/archive.ts:98`<br>`src/engine/marketDao/archive.ts:102`<br>`matchesMain` 3/0/0 | 商册归属另写死 21，切成唯一现行版本；保留 life/era/start/seed 联合核对。<br>**验**：同一主卷的商册可读，错世或换人不兑现，不随主档拒旧丢真明细。 |
| S08 · S2<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/engine/natalCraft/identity/v21.ts:15`<br>`src/engine/natalCraft/identity/v21.ts:21`<br>`src/engine/natalCraft/identity/v21.ts:48`<br>`openV21Laboratory` 0/1/8 | 不在生产入口可达图的身份实验工具。退役或与实验用例一起改成只支持 V22；严禁据文件名删全游戏原件所有与实持证据。<br>**验**：工具/测试消费者先过筛；两件同型实物、归属和付款限额仍能区分；不提供旧档运行入口。 |
| S09 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/test/uiAuditFixtures.ts:18`<br>`src/test/uiAuditFixtures.ts:230`<br>`src/store/worldStore.ts:727`<br>`readGameBackup` 7/0/17 | 合成巡检用例也写死 21；重制为真实 V22 输入，旧样本只作拒绝负对照。<br>**验**：新建、导入、重置、换世从第一帧即 V22/600。 |

### 百层残件、结算与保留物权

| 项／等级／归属 | 定位与静态引用（可达／其他／测试） | 施工与验收 |
|---|---|---|
| T01 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/engine/grandMigration.ts:34`<br>`src/engine/grandMigration.ts:55`<br>`src/engine/grandMigration.ts:88`<br>`migrateSaveToGrandTower600` 4/0/3 | 删旧百层层号、镇守及库存折算/自动补迁；先把新建与换世接到 600 缺省，不拿旧制模板临时开局。<br>**验**：非法、改标签或缺正规形状的卷不给塔券、不结旧工时；首帧不依赖 useEffect 补齐。 |
| T02 · S2<br>Codex 1（经济/存档） | `src/engine/grandMigration.ts:10`<br>`src/engine/grandMigration.ts:18`<br>`src/engine/grandMigration.ts:24`<br>`grandLifeDefaults` 10/0/7 | 不要整文件删除。先搬出纯粹的当前代构造器，保留劫池、匣、前沿、历世与当世归零语义。<br>**验**：新档、换世、飞升、重置分别验物权与去向，而非只断言 scale。 |
| T03 · S2<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/data/grandTower.ts:369`<br>`src/data/towerMilestones.ts:36`<br>`src/engine/bazaarEngine.ts:83`<br>`migrateLegacyFloorToGrandStage` 9/0/1 | 旧映射仍作当前商品、功法、塔奖的配置单位转换。写明 V22 原生门槛与身份替代后删除旧换算；绝不迁存档。<br>**验**：逐条同 ID 验门槛前一关/当关、金额与防重领；不得把已领的身份重新开放。 |
| T04 · S1<br>Codex 1＋Codex 2，Wave 2 编译合拢 | `src/types/game.ts:805`<br>`src/data/grandTower.ts:380`<br>`src/engine/towerAutoEngine.ts:307`<br>`legacyMigrationFloorCap` 9/1/10 | 经济线删存取与授予，只可暂留不赋值不持久化的类型占位；战斗线删注入/报价 MIGRATION；合拢删除占位。未分给其中任一线的调用由总控改。<br>**验**：基于真实主兵星淬的报价，无迁档保底；保留真实旧域/旧王实绩，最终无旧字段。 |
| T05 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/types/game.ts:578`<br>`src/types/game.ts:596`<br>`src/engine/saveEngine.ts:145`<br>`legacyV20Privileges` 20/1/12 | 清 fullSeals/natalSlot/sectInfusion 旧特许、类型、继承字符串、缩写键及对应紧凑字典；不要误删其他键或让其错位解码。<br>**验**：逐词表重验，现行经脉/实持/阶位授予的权限仍成立。 |
| T06 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/engine/gearSetEngine.ts:18`<br>`src/engine/singularityEngine.ts:53`<br>`src/engine/itemAvailability.ts:177`<br>`K_legacyV20Privileges` 13/0/0 | 逐项删除旧资格短路，不以恒真/恒假覆盖真实物权与阶位。其余生产/测试/紧凑键真实文本命中见 ledger。<br>**验**：同境无实绩不可借权；有真物、真实修为/师承按原准入。锁外文件只在集成期修改。 |
| T07 · S1<br>Codex 1 提案；锁外路径由 Wave 2 总控串行 | `src/engine/towerAutoEngine.ts:115`<br>`src/engine/towerAutoEngine.ts:122`<br>`src/engine/towerProgress.ts:47`<br>`grandTowerScale` 222/8/41 | 仅裁百层假臂/旧式数组与无参默认；ledger 按文件列出所有候选行，含必须保留的 600 真臂/类型。旧关回打、601+ 深渊不是旧档。<br>**验**：F99/100/101、599/600/601/800 对照，不得降权/重发；失去 600 制标记的已粘贴卷不得靠旧制分支自愈。 |
| T08 · S2<br>Codex 1（经济/存档） | `src/engine/towerAutoEngine.ts:112`<br>`src/engine/towerAutoEngine.ts:118`<br>`src/engine/towerAutoEngine.ts:119`<br>`claimIdleChestPatch` 5/0/7 | 托管实调 accrue 后 principalOnly=true 结本金，留余数和已封奖。false 显式领取另有结算，不能把内部工具连坐删除。<br>**验**：0.1s/23s/整段、在线/离线本金一致；不重复本息/奖励序号，连闯匣不丢。 |
| T09 · S1<br>Codex 1（权益/Store）＋Wave 3 UI（真实入口） | `src/App.tsx:1148`<br>`src/components/hub/HubMountain.tsx:923`<br>`src/components/hub/GatheringCoffer.tsx:97`<br>`claimIdleChest` 2/1/9 | 用户按钮仅旧山引用。先迁走封存奖励、首份收取与五星瓶熟田的一次性生效，再删除旧 UI/旧名 Action，不删结算工具。claimCofferStarter 的新手首礼不是同一笔。<br>**验**：V22 可达真入口显式支取；连点/断写/跨日不重发。新入口未完成前，禁止使 sealedUnits 的奖品无法到账。 |
| T10 · S2<br>Codex 1（经济/存档） | `src/types/game.ts:585`<br>`src/types/game.ts:766`<br>`src/types/game.ts:767`<br>`relicLifetime` 106/12/183 | 保护原件 ID、所有、实持、相态、来源、星淬/伤痕；见过不是拥有，投影与副本不是真器。保留既有 V22 世内可查轨迹，不搬运老版本卷。<br>**验**：同型双原件/授徒后原主失权/副本不并入真器，V22 编解码与前后归属逐对象核对。 |
| T11 · S2<br>Codex 1＋Codex 2，Wave 2 编译合拢 | `src/engine/towerAutoEngine.ts:244`<br>`src/engine/towerAutoEngine.ts:273`<br>`src/engine/towerAutoEngine.ts:331`<br>`settleGrandTowerClearPatch` 4/0/20 | 历史通关及旧域威压仍是当代实绩；保留真实层位、已领防重与已证关回打。<br>**验**：首通只发一次；前沿与已通不同；试演零结算。 |

### 教学和弹窗

| 项／等级／归属 | 定位与静态引用（可达／其他／测试） | 施工与验收 |
|---|---|---|
| N01 · S1<br>Wave 3 UI | `src/App.tsx:168`<br>`src/App.tsx:306`<br>`src/App.tsx:316`<br>`nextHubMilestoneBeat` 4/0/14 | 去非 600 的老自动导演；同一演员层仍被玩家主动看主线/回放使用。保住首礼真实认领与剧情手动重温。<br>**验**：不会两幕抢焦点；不看/已领/未付各走一次；主动回放不发东西。 |
| N02 · S2<br>Codex 1（权益/Store）＋Wave 3 UI（真实入口） | `src/App.tsx:242`<br>`src/App.tsx:890`<br>`src/components/onboarding/StrongTutorialOverlay.tsx:194`<br>`StrongTutorialOverlay` 3/0/2 | 强制课与轻推送汇入 U3 六次邀约。教学只是显示；先付款/授器、跳过确认、可自行重看需拆开。不能把全部 spotlight 判死。<br>**验**：6/23/10/4，原 43 项权限仍开，间隔≥15活跃分，滚动60分≤3，同时1；已付课先闭环，跳过不重追。 |
| N03 · S2<br>Wave 3 UI | `src/App.tsx:1068`<br>`src/App.tsx:1069`<br>`src/App.tsx:1070`<br>`TribulationModal` 3/0/1 | 雷劫、炼器、升仙三张真仪轨弹层条件各异，不是三个重复营销弹窗。只统一互斥优先级与焦点。<br>**验**：进行中回归先照料真实仪轨，不能丢手操或结算。 |

### 未挂载渲染组件

| 项／等级／归属 | 定位与静态引用（可达／其他／测试） | 施工与验收 |
|---|---|---|
| UI01 · S0<br>Wave 3 UI | `src/components/modals/GachaRevealModal.tsx:62`<br>`GachaRevealModal` 0/1/0；生产模块入边 0 | 旧演出无模块入边，保住真请星台和实际开箱业务。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI02 · S0<br>Wave 3 UI | `src/components/panels/market/ShardExchange.tsx:12`<br>`ShardExchange` 0/1/0；生产模块入边 0 | 仅旧展示壳；不能删除真实现存库存或实际的经济函数。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI03 · S0<br>Wave 3 UI | `src/components/panels/market/TargetPicker.tsx:26`<br>`TargetPicker` 0/1/0；生产模块入边 0 | 仅旧控件；不影响普通池双人初缘 A 与原池既有账。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI04 · S0<br>Wave 3 UI | `src/components/relic/Forge.tsx:262`<br>`Forge` 0/1/0；生产模块入边 0 | 只删整页旧渲染；不要误删实际锻造、自塑和结算。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI05 · S0<br>Wave 3 UI | `src/components/visuals/FarmSprout.tsx:10`<br>`FarmSprout` 0/1/0；生产模块入边 0 | 独立装饰无模块入口。保留当前灵田、珍株和收成。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI06 · S1<br>Wave 3 UI | `src/components/hub/HubMountain.tsx:108`<br>`HubMountain` 1/1/4；生产模块入边 0 | 主入口已换仙山图；先把挂旧山的覆盖迁到真实页面。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI07 · S1<br>Wave 3 UI | `src/components/hub/GatheringCoffer.tsx:37`<br>`GatheringCoffer` 0/3/0；生产模块入边 0 | 仅旧山 lazy 导入；先解决 T09 封存奖与首份收取，后裁外壳。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |
| UI08 · S1<br>Wave 3 UI | `src/components/hub/LaterDock.tsx:10`<br>`LaterDock` 0/3/4；生产模块入边 0 | 仅旧山及独立测试；以真实五域导航补测后退役旧 Dock。<br>**验**：查主入口静态、lazy、精确 glob，以及仓外入口脚本；S0 仅对当前生产入口图及单文件成立。 |

**两处会误判的反例。** `src/App.tsx:1148` 挂当前仙山，并不挂 `src/components/hub/HubMountain.tsx:108`。旧山在 `src/components/hub/HubMountain.tsx:72` 懒载旧匣、在该文件第 923 行挂载；按钮到 Store 看似“有调用”，自根遍历却不可达。另一方面，`src/engine/towerAutoEngine.ts:119` 明确传 true 结本金，`src/engine/idleChestEngine.ts:102` 保留封存序列，连闯又在 `src/engine/towerInk/chainPush.ts:230` 加一只箱。先以相同封存序号让玩家确实打开一次，并验本金不二发，再退旧门。

真器的版本门也不能漏：`src/engine/saveEngine.ts:316` 中“只对 21 核验器谱”实际写成**不是 21 就拒绝**；V22 门开了之后，空装通过并不证明带器谱的档能加载。要用两个同型原件、持有人不同、带附伤/托付的样本实测，验证 `src/engine/natalCraft/lifetime/validate.ts:37`、`src/engine/natalCraft/lifetime/validate.ts:115` 仍参与。

## 三、未挂载与 Store 候选：不用静态零调用替代判断

以 `src/main.tsx:29` 为根，包含正常启动、显式 lazy、可选展示页及 `src/components/bridge28.ts:17`、`src/components/bridge28.ts:18` 的两条实际 TS glob；其余源码 glob 为 SVG 资源，不产生 TSX 挂载。扫 1313 个跟踪模块、生产图 852 个。全仓未入根图的非测试 TSX 正好是 UI01–08；旧山、旧 Dock 在测试中仍被直接挂载，不能拿测试能渲染证明玩家能点到。

在 `src/store/worldStore.ts:457` 处直接声明的 233 个接口键中，下列是**在主程序中剔除 Store 文件自身后，标识符/完整字符串没有 AST 命中**的候选。它不是“全都安全删”的排行榜；继承接口、同名引擎、工具与动态拼名不受该断言覆盖。

| 已核过的键 | 实现与内部命中 | 归属／等级 | 判断 |
|---|---|---|---|
| `createMasterDuel` | `src/store/worldStore.ts:483`、`src/store/worldStore.ts:1390` | Codex 1（经济/存档） / S1 | 仅在确认所有正式对决已改走新路后裁旧桥；保留真对决引擎及互通测试。 |
| `claimIdleChest` | `src/store/worldStore.ts:525`、`src/store/worldStore.ts:2017` | Codex 1（经济/存档） / S1 | 见 T08–T09：撤旧门，不撤本金、封存奖与首收权益。 |
| `claimStarterGuardian` | `src/store/worldStore.ts:528`、`src/store/worldStore.ts:1490` | Codex 1（经济/存档） / S1 | 非600旧选人路径；保住 F10 新手首礼、已领防重与普通池 A。 |
| `markDailyBeat` | `src/store/worldStore.ts:545`、`src/store/worldStore.ts:1618` | Codex 1（经济/存档） / S1 | 仅去 Store 包装；玩法自身写的真完成与防重奖留存，不应用按钮伪造标记。 |
| `toggleEquipRelic` | `src/store/worldStore.ts:640`、`src/store/worldStore.ts:2622` | Codex 1（经济/存档） / S1 | 保留真器验证、槽位、实持与战备；旧包装须先把外部测试迁至实际装配动作。 |
| `retryTowerAuto` | `src/store/worldStore.ts:644`、`src/store/worldStore.ts:2636` | Codex 1（经济/存档） / S1 | 旧百层重试入口先确认无生产调用，保留已证/未证、主动再战的当前路径。 |
| `recordCombatProgress` | `src/store/worldStore.ts:645`、`src/store/worldStore.ts:2646` | Codex 1（经济/存档） / S2 | 合成全生命周期/历史脚本仍调用；不得借清入口删除战果、掉落或重复领取断言。先迁调用者。 |
| `takeTowerEventReward` | `src/store/worldStore.ts:646`、`src/store/worldStore.ts:2670` | Codex 1（经济/存档） / S1 | 仅旧奖励包装，无现行外部入口；按源码核查特殊遭遇与当前授奖现场不变后裁。 |
| `recordTowerBossDefeat` | `src/store/worldStore.ts:647`、`src/store/worldStore.ts:2694` | Codex 1（经济/存档） / S2 | 合成模拟及旧测试仍调用，主线首过须防重；先适配合法战果再撤。 |
| `spendBossBreakStacks` | `src/store/worldStore.ts:659`、`src/store/worldStore.ts:941`、`src/store/worldStore.ts:2067` | Codex 1（经济/存档） / S2 | 反例：Store 文件内部异步回调仍实际调用；明确保留，不能以跨文件零引用删。 |

已另扫仓内 `scripts/`、`tools/`、`tiandao/`：两套研究脚本直接调用结算工具（`scripts/research/v11PlayerLoopSim.ts:84`、`scripts/research/v13IdlePacingSim.ts:205`）；`scripts/research/grandTowerPacingSim.ts:692` 将版本写死为 21，不能拿它在 V22 的预期失败作兼容理由。旧验收构造数据还有 `scripts/v8-01/journey.mjs:604`、`scripts/v8-02/imports.mjs:17`；只标记历史脚本，不在本线改它们。旧生命周期模拟仍会用到战果动作；例如 `src/test/lifeSimulation.ts:51` 至第 53 行。保留这些对照的意义，不给未挂载旧按钮留任何旧版入口。即便完全零模块入边，也不连带删同名函数、纯数据或同 CSS 类。

## 四、旧测试剪哪一刀

下表是容易误伤的具体切口。JSON 的 `testCases` 按实际 AST 展开完整 describe/it 标题与起始行；含正例、混合用例、仅需改夹具/标题或绝不可减的反例。改变因旧迁移变绿的预期并不是删全文件，尤其不能删掉批量坏值/并发测试。

| 真实用例 | 处理 |
|---|---|
| `src/cloud/client.test.ts:233`<br>中断恢复只看主卷落笔；已落笔不倒退、未落笔还原先前各页 | 检查测试本体、describe 的参数化夹具及依赖：旧版本成功分支替换为拒绝；当前权益、受损拒绝、并发、计时等原断言用 V22 重跑，不按名称整文件删。 |
| `src/engine/combatBudget/quote.test.ts:60`<br>保底与原件分开，回追和威压均标注，旧塔、手操与非法关位明确拒绝 | 撤迁移保底期望；同物同域的真实满额、旧域威压与拒报价仍独立核验。 |
| `src/engine/domainBudget.test.ts:105`<br>迁移保底只补已证域的战斗槽，追平后退出，不写入原件或库存 | 撤迁移保底期望；同物同域的真实满额、旧域威压与拒报价仍独立核验。 |
| `src/engine/equipmentDisclosure.test.tsx:117`<br>炼气开局新档：藏剑阁、仙山与行囊绝对不出现未解锁术语与零数量器魄 | 替换为实际仙山/五域导航的可达 UI；保留零剧透、空态与触控断言。 |
| `src/engine/grandMigration.test.ts:31`<br>十五个落点、插值舍入、深渊百带无漂移 | 移除旧迁移正例，保留为非 V22 拒绝的最小输入；若同时断言现行里程碑/物权，另以原生 V22 验。 |
| `src/engine/grandMigration.test.ts:40`<br>V21 旧 %i 层，保原钱包与独立已领、峰值、仙阶 | 移除旧迁移正例，保留为非 V22 拒绝的最小输入；若同时断言现行里程碑/物权，另以原生 V22 验。 |
| `src/engine/grandMigration.test.ts:82`<br>已领取的 10 个永久身份各对齐一次，深渊仙印按新带宽追加 | 移除旧迁移正例，保留为非 V22 拒绝的最小输入；若同时断言现行里程碑/物权，另以原生 V22 验。 |
| `src/engine/grandMigration.test.ts:103`<br>镇守向下对齐、保留余秒，委托和旧战力指纹不作为新关通关凭证 | 移除旧迁移正例，保留为非 V22 拒绝的最小输入；若同时断言现行里程碑/物权，另以原生 V22 验。 |
| `src/engine/grandMigration.test.ts:140`<br>旧离线按旧路径只结一次；渡劫、V20 与重生高水位分别保留 | 移除旧迁移正例，保留为非 V22 拒绝的最小输入；若同时断言现行里程碑/物权，另以原生 V22 验。 |
| `src/engine/grandMigration.test.ts:164`<br>V21 往返包含封存残余、劫池、入场锁、匣和可选字段，拒收越界与破损嵌套值 | 移植整组嵌套坏值与匣、劫池往返为 V22，仅删迁移字段。 |
| `src/engine/historicalSave.test.ts:24`<br>原始与导出的旧卷都保留实数，不猜测亲临旧事，旧的公共解析边界不变 | 旧版成功升级/专存语义退役；改断言明示拒绝、原始字节/恢复键不动。 |
| `src/engine/historicalSave.test.ts:53`<br>首次写入前按字节留存旧卷，后续日常保存不覆盖它 | 旧版成功升级/专存语义退役；改断言明示拒绝、原始字节/恢复键不动。 |
| `src/engine/historicalSave.test.ts:67`<br>另一页先更新、旧卷留存失败或空间不足，不覆盖主卷 | 用 V22 重建坏对象、重复占用/并发失败保护；旧卷只作拒绝负例。 |
| `src/engine/historicalSave.test.ts:83`<br>残卷、伪装的新版、坏物品、越层领取及非整层一律只读拒绝 | 用 V22 重建坏对象、重复占用/并发失败保护；旧卷只作拒绝负例。 |
| `src/engine/historicalSave.test.ts:98`<br>旧式 V%i 续用既有层数和战备，不推断亲破记录 | 旧版成功升级/专存语义退役；改断言明示拒绝、原始字节/恢复键不动。 |
| `src/engine/returnLedger/live.test.ts:214`<br>a manually imported V20 (%s) uses its historical strike clock only once, even when the V21 retains privileges | 删除旧特权正例；实物、真实阶位和跨世的合法所有权用 V22 对照证明。 |
| `src/engine/saveEngine.test.ts:15`<br>原键名往返保留设置、装备、后台镇妖、已投药炉与时间戳 | 检查测试本体、describe 的参数化夹具及依赖：旧版本成功分支替换为拒绝；当前权益、受损拒绝、并发、计时等原断言用 V22 重跑，不按名称整文件删。 |
| `src/engine/saveEngine.test.ts:49`<br>拒绝 V1 至 V19、未来版本及无法解析的 JSON | 检查测试本体、describe 的参数化夹具及依赖：旧版本成功分支替换为拒绝；当前权益、受损拒绝、并发、计时等原断言用 V22 重跑，不按名称整文件删。 |
| `src/engine/saveEngine.test.ts:58`<br>V20 玉印、参悟、保底和星辉均完整往返 | 检查测试本体、describe 的参数化夹具及依赖：旧版本成功分支替换为拒绝；当前权益、受损拒绝、并发、计时等原断言用 V22 重跑，不按名称整文件删。 |
| `src/engine/saveEngine.test.ts:120`<br>V19 冻结原文及备份码经实际导入路径补空剑意，首胜写回后再导入不丢失 | 检查测试本体、describe 的参数化夹具及依赖：旧版本成功分支替换为拒绝；当前权益、受损拒绝、并发、计时等原断言用 V22 重跑，不按名称整文件删。 |
| `src/engine/v21DaoPhase1.test.ts:223`<br>V20 旧键首载、导入码和 V21 回读保留已付本命、装备、极境、账本及仪轨 | 删除旧特权正例；实物、真实阶位和跨世的合法所有权用 V22 对照证明。 |
| `src/store/grandTowerIntegration.test.ts:43`<br>迁入六百关后仍能收取旧匣一次，重置不串账 | 迁至可达的 V22 本金/封存奖实际入口，保持重复收取、跨世与五星瓶守卫。 |
| `src/store/grandTowerIntegration.test.ts:69`<br>migrates fresh and legacy saves into grandTowerScale 600 | 撤迁移保底期望；同物同域的真实满额、旧域威压与拒报价仍独立核验。 |
| `src/store/grandTowerIntegration.test.ts:151`<br>supports heart demon ignite/calm, pending loot boxes, and 5-minute sealed idle chest claims | 迁至可达的 V22 本金/封存奖实际入口，保持重复收取、跨世与五星瓶守卫。 |
| `src/store/v11PlayerLoopIntegration.test.ts:315`<br>练功大阵在线/离线按 8 秒整数槽持续累积阵道自然经验，掌天青瓶加速灵草生长并触发 5★ 每日催熟 | 迁至可达的 V22 本金/封存奖实际入口，保持重复收取、跨世与五星瓶守卫。 |

**新增拒绝组合**：空库应建 V22；有人为数据但版本非 22 返回 null／invalid，绝不认成新玩家；V22 非法原件/重复物权一样拒绝；合法 V22 的同源 JSON／base64 都能重读；云端写失败不发布本地变更。既有云失败与中断分支见 `src/cloud/client.test.ts:211`、`src/cloud/client.test.ts:233`，必须保留其真实原子性断言。

## 五、分块相互依赖：实发图，不是 grep 猜测

以正式 Vite 配置的输入在隔离目录打包，`generateBundle` 读取实发 chunk 与其中模块的静态 importedIds。**观察到原警告：** `Circular chunk: world-data -> world-rules -> world-data. Please adjust the manual chunk logic for these chunks.`。这里关闭压缩和输出落盘仅为检查依赖，不是首屏字节、体积或性能验收。

| 实发块 | 本项目源码模块 | 依赖块 | 跨另一块模块级边 |
|---|---:|---|---:|
| world-data | 66 | world-rules、palette | 13 |
| world-rules | 182 | world-data、react-vendor、saveKey、palette | 549 |

分块算法应按实际语义读：`vite.config.ts:109` 从 mount 的静态图分组，`vite.config.ts:115`–119 还排除专用场景；最后 `vite.config.ts:132`–133 才按路径放入 data/rules。类型导入不会在 JS 中形成这条环；同位于 data/engine 不等于一定进了这两个 chunk。实际 data→rules 的全部直接边为：

| 反向导入语句 | 目标模块 | 处置 |
|---|---|---|
| `src/data/daoAttachment.ts:7` | `src/engine/daoLadderEngine.ts` | 把数据常量与状态投影分开，规则模块读表；不要让表 import 状态计算。 |
| `src/data/daoAttachment.ts:8` | `src/engine/caveGrid.ts` | 把数据常量与状态投影分开，规则模块读表；不要让表 import 状态计算。 |
| `src/data/daoAttachment.ts:9` | `src/engine/gearSetEngine.ts` | 把数据常量与状态投影分开，规则模块读表；不要让表 import 状态计算。 |
| `src/data/daoAttachment.ts:10` | `src/engine/starGuardians/engine.ts` | 把数据常量与状态投影分开，规则模块读表；不要让表 import 状态计算。 |
| `src/data/natalCraft/builtinRules.ts:2` | `src/engine/natalCraft/builtins.ts` | 纯词表／内建别名独立为无反向依赖公共叶；移走转出口前核对紧凑词序。 |
| `src/data/natalCraft/compactKeys.ts:2` | `src/engine/natalCraft/runtimeKeys.js` | 纯词表／内建别名独立为无反向依赖公共叶；移走转出口前核对紧凑词序。 |
| `src/data/strongTutorials.ts:4` | `src/engine/curatedPickEngine.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:5` | `src/engine/natalCraft/lifetime/core.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:6` | `src/engine/natalCraft/growth/training.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:7` | `src/engine/caveGrid.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:8` | `src/engine/pocketCosmosEngine.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:9` | `src/engine/progressionUnlocks.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |
| `src/data/strongTutorials.ts:10` | `src/engine/prestige/skyBeat.ts` | 把教材文本/表留 data，带状态判定放 rules 门面，由调用端组装。 |

反方向全部边列在 JSON `chunkAudit.rulesToData`；不逐项搬走正常的“规则读数据”。moduleCycleWitnesses 另外给每条反向边找出回到**同一源模块**的实际最短纯静态路径；若为空，它仍能参与**分块**循环，但不是同一源码模块 SCC 的证明。

其中一条真模块环：`src/data/daoAttachment.ts:7` → `src/engine/daoLadderEngine.ts:21` → `src/engine/singularityEngine.ts:19` → `src/engine/progressionEngine.ts:1` → `src/engine/attributeEngine.ts:1` → `src/engine/towerInk/artifactCombat.ts:11` → `src/engine/towerInk/exchange.ts:5` → `src/engine/towerInk/daoAspect.ts:4` → `src/data/daoAttachment.ts`。

**切法与拒收线**：先把教材/大道状态查询与共享的词表叶子分离；再重测两个 chunk **既无互相静态导入，也无借第三块形成的静态环**。不靠关闭 warning、把两大块粗暴并成一个、把静态 import 改成阻塞启动期的 async 或牺牲离线结算。新结构要以生产预览实走新建／云恢复、塔/装备/教学懒载，检查未初始化访问；普通 typecheck 绿不是无环证明。

## 六、复跑与证据边界

在该 SHA 独立干净副本执行。用 `git grep -n -w <关键字> -- src` 先逐字定位；`lineLedger` 逐文件列出旧标记/别名与所有 tower scale 的行号。注意紧凑键维护声明和转出（`src/engine/natalCraft/runtimeKeys.js:31`、`src/engine/natalCraft/runtimeKeys.js:108`）也是真消费者；只搜裸名或只搜 TS 会漏。

<details><summary>可复跑：模块可达性与精确测试名称（Node + 项目现有 TypeScript）</summary>

在独立副本运行 `npm ci`。将下段存作该副本根的临时 `u4-reach.cjs`，执行 `OUT_JSON=/tmp/u4-reach.json node u4-reach.cjs`，核完丢弃临时副本。分组：文件名含 .test.、.spec. 或目录 /test/、/__tests__/ 优先算测试；否则从 main 经非 type 边可达归 reachable，其余归 other。每条词的计数用 ASCII 标识符两侧边界 `(?<![A-Za-z0-9_$])词(?![A-Za-z0-9_$])` 在各组统计匹配物理行，同一行计一次。

```js
const fs=require('fs'),path=require('path'),cp=require('child_process'),ts=require(process.env.TS_LIB||'typescript');
const files=cp.execFileSync('git',['ls-files','src'],{encoding:'utf8'}).trim().split('\n').filter(f=>/\.(?:[cm]?[jt]s|[jt]sx)$/.test(f));
const F=new Set(files), edges=[],tests=[],actions=[], refs={};
const testing=f=>/\.test\.|\.spec\.|\/__tests__\/|\/test\//.test(f);
const resolve=(f,s)=>{if(!s?.startsWith('.'))return;const x=path.posix.normalize(path.posix.join(path.dirname(f),s));return [x,...['.tsx','.ts','.js','.mjs','.jsx','/index.ts','/index.tsx','/index.js'].map(t=>x+t)].find(v=>F.has(v))};
const store='src/store/worldStore.ts';for(const m of fs.readFileSync(store,'utf8').split('export interface GameActions extends TowerActions {')[1].split('\n}')[0].matchAll(/^  (\w+):/gm))actions.push(m[1]);
for(const f of files){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true);const line=n=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
function visit(n){if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){const c=n.importClause,nm=c?.namedBindings||n.exportClause,only=n.isTypeOnly||c?.isTypeOnly||(!c?.name&&nm?.elements?.length&&nm.elements.every(x=>x.isTypeOnly));const d=resolve(f,n.moduleSpecifier?.text);if(d)edges.push([f,line(n),d,only?'type':'static']);}
if(ts.isCallExpression(n)){const a=n.arguments[0],s=a&&ts.isStringLiteralLike(a)?a.text:null,expr=n.expression;
if(s&&(expr.kind===ts.SyntaxKind.ImportKeyword||expr.getText(sf)==='import.meta.glob')){const d=resolve(f,s);if(d)edges.push([f,line(n),d,expr.kind===ts.SyntaxKind.ImportKeyword?'lazy':'glob']);}
if(s&&testing(f)){let x=expr;while(ts.isCallExpression(x)||ts.isPropertyAccessExpression(x))x=x.expression;const k=x.getText(sf);if(['it','test','describe'].includes(k))tests.push([f,line(n),sf.getLineAndCharacterOfPosition(n.end).line+1,k,s]);}}
if((ts.isIdentifier(n)||ts.isStringLiteralLike(n))&&actions.includes(n.text))((refs[n.text]??={})[f]??=new Set()).add(line(n));
ts.forEachChild(n,visit)}visit(sf);}
const reach=new Set(),q=['src/main.tsx'];for(const f of q){if(reach.has(f))continue;reach.add(f);for(const [a,l,b,k]of edges)if(a===f&&k!=='type')q.push(b);}
for(const d of Object.values(refs))for(const key of Object.keys(d))d[key]=[...d[key]];
fs.writeFileSync(process.env.OUT_JSON,JSON.stringify({files,reachable:[...reach].sort(),edges,tests,actions,refs}));
```

</details>

<details><summary>可复跑：生产分块探针（不写正式仓库）</summary>

同一临时副本，把下段保存作 `u4-probe.mjs`，执行 `OUT_JSON=/tmp/u4-chunks.json node u4-probe.mjs`。将每条 edges 的源和目标按 chunks.modules 查归属，分别过滤 data→rules 及反向，得到上表。生成时按真实 JS 导入图，源位点再用上段 AST 对齐。

```js
import {build} from 'vite';import fs from 'node:fs';
const root=process.cwd()+'/',k=id=>id.startsWith(root)?id.slice(root.length):id;const out={chunks:{},edges:[]};
await build({logLevel:'warn',build:{write:false,minify:false,reportCompressedSize:false},plugins:[{name:'u4-audit',generateBundle(_,bundle){for(const ch of Object.values(bundle)){if(ch.type!=='chunk')continue;out.chunks[ch.name]={imports:ch.imports.map(n=>bundle[n]?.name||n),modules:Object.keys(ch.modules).filter(id=>id.startsWith(root+'src/')).map(k)};for(const id of Object.keys(ch.modules))if(id.startsWith(root+'src/'))for(const d of this.getModuleInfo(id)?.importedIds||[])if(d.startsWith(root+'src/'))out.edges.push([k(id),k(d)]);}fs.writeFileSync(process.env.OUT_JSON,JSON.stringify(out))}}]});
```

</details>

<details><summary>精确复核每项行数、测试名和实际 import 位置</summary>

先执行上文模块扫描，保存下段为临时副本根的 u4-check.py，然后执行 <code>python3 u4-check.py /tmp/u4-reach.json</code>。该命令不修改任何源文件，且会在计数或锚点漂移时失败。

```python
import json, pathlib, re, sys
from collections import defaultdict
M=json.load(open('docs/design/v15-ux-arch/u4-cleanup-manifest.json')); G=json.load(open(sys.argv[1])); reach=set(G['reachable']); texts={f:pathlib.Path(f).read_text().splitlines() for f in G['files']}
terms={z.get('search',z.get('action')) for z in M['entries']+M['storeCandidates']}; counts={s:{k:[0,0] for k in ('reachable','other','test')} for s in terms}; rx=re.compile(r'(?<![A-Za-z0-9_$])(?:'+'|'.join(map(re.escape,terms))+r')(?![A-Za-z0-9_$])')
for f,lines in texts.items():
 group='test' if re.search(r'\.test\.|\.spec\.|/__tests__/|/test/',f) else 'reachable' if f in reach else 'other'; seen=set()
 for line in lines:
  for key in set(rx.findall(line)): counts[key][group][1]+=1;seen.add(key)
 for key in seen:counts[key][group][0]+=1
for item in M['entries']+M['storeCandidates']:
 term=item.get('search',item.get('action'));assert counts[term]==item['staticRefs'],(term,counts[term],item['staticRefs'])
 for a in item['evidence']:
  f,n=a.rsplit(':',1);assert 1<=int(n)<=len(texts[f]) and texts[f][int(n)-1].strip(),a
tests={(f,start,title) for f,start,end,kind,title in G['tests'] if kind!='describe'}
for item in M['testCases']:
 f,n=item['at'].rsplit(':',1);assert (f,int(n),item['test']) in tests,item['at']
for k,v in M['lineLedger'].items():
 reg=re.compile(v['pattern'])
 expected={f:pos for f,L in texts.items() if (pos:=[i+1 for i,s in enumerate(L) if reg.search(s)])}
 assert v['files']==expected,k
by={(s,l,t) for s,l,t,k in G['edges'] if k=='static'}
for e in M['chunkAudit']['dataToRules']+M['chunkAudit']['rulesToData']:
 s,L,t=e;assert L and all((s,l,t) in by for l in L),e
print('OK',len(M['entries']),'entries;',len(M['storeCandidates']),'Store candidates;',len(tests),'distinct named tests indexed;',len(M['testCases']),'impacted cases;',len(M['chunkAudit']['rulesToData'])+len(M['chunkAudit']['dataToRules']),'cross-chunk source edges')
```

</details>

**交付边界**：本轮已实查冻结源码并在真实构建器复现现有分块问题，未在生产代码实施硬切，也未以此代替将来的 V22 实机／CI／云端断点验收。实施者再跑 `npm run typecheck`、受影响用例、全量 `npm test`、标准 `npm run build` 与实际生产双端预览。切口不满足物权/原子性/当前可达入口中的任一项，就不能以“删减完成”验收。
