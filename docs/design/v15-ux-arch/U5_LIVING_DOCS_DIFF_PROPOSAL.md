# U5｜别把设计目标写成已经上线：两份活文档逐节勘误

**交给谁**：Wave 2 合拢人改活文档；经济、战斗两线用本页校接口。**本次只出提案**，没有修改四份真相源、源码或旧文档。读法：**实**＝在下面的 SHA 查到；**差**＝基线实现与原句不符；**约**＝制作人指令已生效，不等于已经实装；**待**＝没有集成后实测，不判绿。

| 核验坐标 | 值 |
|---|---|
| 已读取、带行号的基座 | `v15/base@51d7993656ea3dc5174e6cc88e0febb79cbb471f`；`src` 树 `93fc5a7866a4a99546632b511add0e28b537b74e`。行号均指此版；下列文件引用不是对生产树的编辑。 |
| 显式区分 | 宪章所列 `14891402409462bacffde61cc5507634e59dd128` 是 V13 对照臂，不是此工作树。源码只读核验，不拿历史演算、源码断言或当前设计分支冒充新引擎实测。 |
| 建议每节加的标识 | “制作人锁定（不得回退）／基座已具备（SHA＋路径）／合拢待验（负责人＋证据）”。Wave 0 文字涉及“已”的地方，未过门禁先改成“必须”。 |

## 一、先改这八处会让施工接错线的表述

| 位置 | 可直接采纳的更正 | 放行证据 |
|---|---|---|
| AGENTS:3、63 | “V22 是目标；同键排他读取。当前基座读头仍为 21。”不能把真相源的时态当验收，也不能因此延续任何旧档迁移。 | 新写 22 可读，20/21/损坏拒绝、无半写；冷启云恢复故障逐阶段回滚。见下文。 |
| AGENTS:3 “601–800 深渊” | “凡间 1–600；601 起为深渊；601–800 是采样段，不是程序硬上限。” | `src/data/grandTowerContract.ts:8-26`、`src/engine/towerFusion.ts:196-201`：按仙阶每档加 50，仙阶 ≥5 的上界为 Infinity，仍受已推进关限制。800、801、实际合法边界分别测。 |
| AGENTS:53、57；契约:20 | “保留报价外壳；乘区数值待战斗线替换；投资读数合拢后接正式报价。”绝不能改公式又在经济侧维护另一份。 | 参见二／三；在同样的物与关上，对照真实快照，负收益不截零；统计选中一次引发的报价次数。 |
| 契约:62、67，AGENTS:97-98 | 失败理由的 `... \| string` 等价于 string；此基线没有第四种运行时拒因。成功附注也不是拒因。导入预热和“调用本身不碰时间/随机”要分开测。 | 非法楼层、非托管/坏方案、非大塔三样单测；精确 0 与未知各一例；冷导入、首次选中、热选中分别计时。 |
| 契约:97–131 | 战斗引擎已有整场末尾观察回调，但不是完整逐事件 Observation。特别是会话世代源为 number、协议字段为 string；不可直接类型断言成同一个类型。 | `src/engine/towerInk/index.ts:256-263`、`src/store/worldStore.ts:243`。输出边界用十进制字符串、保留原账号/试演隔离，非整数/缺失拒绝；同一合成档开关旁路，结果一致。 |
| 契约:178 与宪章铁律 5 | 初缘只上 A。把“目标 P99 = 51”和“最低验收 P99 ≤60”分列；52–60 不得对外写成达到 51。保留 P50≈22、D30 广度降幅 ≤0.20，与出货、保底账逐抽一致。 | 固定种子 0x14d400a1 为主样本，U6 的种子序列 1..10000 是独立复核，两套结果分报不拼凑；主样本至少一万次独立完整玩家试验，列口径、抽次分布、砸线与通过数；非“累计抽了一万张”。 |
| 契约:189–191 与宪章铁律 9 | “受控微平缓”不可解释为允许负阶差。已具准入时 F95–F120 及后续相邻级不跌；不能只把 F100 一点垫高。 | 本页四：F200+ 8h 账、D30 养星节拍、边界全扫描。 |
| 所有权:44 的邻接风险 | 所有权表给经济 L1–175／战斗 L176+，但 **75/120 秒及 30 管/里程碑在 L171–174**，不在 L176+。按符号与列归属，不按滚动行号抢写；需改这四行则登记，由集成者串行落笔。 | `src/data/playerLoopContract.ts:165-175`：2 令/日、上限 6、12h/令、90% 归经济；其后作战时长、管数和机制不随“前175行”经济修改。 |

## 二、AGENTS.md 的路径、命令与职责全检

| 原章节与行 | 对照后的落笔 |
|---|---|
| §1:5–12（实） | 四份在树中：`AGENTS.md`、`docs/V15_DECISION_CHARTER.md`、`docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md`、`docs/ARCHITECTURE_OWNERSHIP.md`。宪章裁决产品；契约裁决量纲/接口；所有权裁决谁可写。规范不是生产证明。 |
| §2:16–34（实/约） | `package.json:7-13` 的完整五个脚本是 dev → vite，build → tsc -b && vite build，typecheck → tsc -b --noEmit，preview → vite preview，test → vitest run。安装用 npm ci（npm 命令，非自定义脚本）；单文件用 npm run test -- <路径>。Node 24 是项目约定，不是此文件已钉 engines；此核校机 Node v24.24.0，Homebrew 路径仅 macOS。5173 是 dev 常用默认端口而非保证；记录实际 URL，做隔离实测时用 --host 127.0.0.1 --port <空闲端口> --strictPort。两尺寸、键盘/Esc/减动及无错误是后续 UI 门禁，不写作本页已实测。 |
| §3.1:40–42（实） | `src/mount.tsx:1-17` 引入 App 和样式，随后挂载；“基础样式先于首帧”需实际资源时间线，不能把 import 顺序当首屏性能。五域由 `src/data/fiveDomainsContract.ts:44-116` 登记 mountain/world/tower/cultivation/armory，`src/App.tsx:884-890` 和 `src/App.tsx:1130-1139` 挂载底栏；100dvh 实际在 `src/components/shell/fiveDomains.css:1-14`。 |
| §3.1:43–47（约） | 实际仙山主景由 `src/App.tsx:825-830`、`src/App.tsx:1141-1148` 挂载；共用顶栏是 `src/components/shell/DomainTopHud.tsx:80-110`；`src/components/hub/HubMountain.tsx:476-534` 是旧模块，不能作为当前首页的施工定位；返回纸在 `src/components/modals/OfflineBriefingModal.tsx:115-146`；登记表在 `src/data/fiveDomainsContract.ts:435-1085`。不能把现有“有资源/有弹层”记为 3+1、5+2、6 次节流或回归一事通过，详见 U1/U2/U3。3/31/4/2 是 **40 个设计科目**、非“其余资产只有31个”，动态缺口钉不创造第41种财产。 |
| §3.1:48（实/约） | `src/styles/ink-theme.css:11-40` 定义色值；`src/styles/game-shell.css:1-13` 是聚合导入；`src/components/shell/fiveDomains.css:1-14` 定壳；`src/components/modals/InkSheet.tsx:15-22` 委托 `src/components/modals/InkDialog.tsx:29-55` 的焦点返回、cancel/遮罩，正文 `src/components/modals/InkDialog.tsx:69-71` 标记 data-local-scroll。不是每个旧弹窗都因此自动合规；未拍预览不签收。 |
| §3.2:50–55（实＋差） | `src/engine/combatBudget/pricing.ts:8-53` 仍是旧核；`src/engine/combatBudget/quote.ts:11-58` 是可用外壳。装配/主兵 `src/engine/domainBudget.ts:26-37`，战前快照 `src/engine/towerFusion.ts:358-369`，两境道压 `src/engine/realmSuppression.ts:12-47`，佩装真器 `src/engine/natalCraft/growth/battle.ts:36-44`。120Hz 实在 `src/engine/towerInk/index.ts:25-35`，引擎目录现有图形特例 `src/engine/combat/InkRenderer.ts:10-12` 直接建 Canvas，“保持无UI依赖”约束纯数值核，不实指全目录均无浏览器 API；其余新联动、全套试演与有限票不能由“目录存在”升级为实装。 |
| §3.2:56–57（差） | `src/engine/progressionEconomy/investment.ts:20-34`、`src/engine/progressionEconomy/investment.ts:57-72` 用临时双快照；破境等候 `src/engine/progressionEconomy/forecast.ts:9-41`、养器储备 `src/engine/progressionEconomy/reserve.ts:6-15`（是建议而非硬锁）、首领入账 `src/engine/progressionEconomy/raid.ts:6-11`、印数 `src/engine/progressionEconomy/seals.ts:7-20`。战败、回归指引非集中在该目录，另见 `src/engine/bottleneckDiagnosis.ts:115-125`、`src/components/modals/OfflineBriefingModal.tsx:31-55`。 |
| §3.2:58（实/待验） | 八个路径真实，但“在线/离线一致”是须证命题：市坊 `src/engine/bazaarEngine.ts:37-52`；派工 `src/engine/cloneEngine.ts:47-69`；宗门 `src/engine/sectEngine.ts:435-449`；炼丹 `src/engine/alchemyEngine.ts:244-257`；离线副产 `src/engine/offlineEngine.ts:133-145`；淬体 `src/engine/progressionEngine.ts:58-71`；讨伐 `src/engine/worldBossMetaEngine.ts:158-175`；前沿 `src/engine/frontierRushEngine.ts:11-25`。须跑旧瓶、外门切片、零收益、跨世重领四类实账，不用测试文件存在代替绿灯。 |
| §3.2:59–60（实＋差） | 祈星旧愿单/保底 `src/engine/starGuardians/engine.ts:275-319` 与新手一次首礼 `src/data/playerLoopContract.ts:17-22` 不是新双人替发。轮回 `src/engine/prestigeEngine.ts:174-186`，飞升及复归 `src/engine/ascensionEngine.ts:50-86`、`src/engine/ascensionEngine.ts:136-155`，考道 `src/engine/daoLadderEngine.ts:416-438`；**自然学习**另在 `src/engine/daoMasteryEngine.ts:12-19`、`src/engine/daoMasteryEngine.ts:46-72`。不能漏掉后者的变更归属：经济线需与总控按所有权补登记或交串行，Dot 不改。 |
| §3.2:61–64（实＋差） | `src/store/worldStore.ts:828-835` 建会话；`src/store/useGameStore.ts:1-9` 绑定同一会话，不是第二份存档。键常量定义在 `src/saveKey.ts:1-2`，`src/engine/saveEngine.ts:44-53` 转导并实际用 21；`src/engine/saveEngine.ts:223-237`、`src/engine/saveEngine.ts:267-270`、`src/engine/saveEngine.ts:319-322` 仍含旧入口。硬切后拒绝非22，同键。仅改版本常量会拒绝新真器档（`src/engine/saveEngine.ts:316`）、云端新卷（`src/cloud/envelope.ts:84-88`）、商册归属（`src/engine/marketDao/archive.ts:100-105`）；三处合法新22均需正例，21仍须拒绝。玩家存档不能经替代导入绕过。云恢复事务另在 `src/cloud/recovery.ts:1-27`，保锁、备份与回滚；不能把任一“旧”字当可删依据。 |
| §3.3:66–72（实） | 共享表 **3 个 data ＋ 1 个 engine**，不是4个 data 文件：`src/data/grandTowerContract.ts:8-54`（塔结构），`src/data/grandTowerContract.ts:113-123`（预算），`src/data/grandTowerContract.ts:140-145`、`src/data/grandTowerContract.ts:225-258`、`src/data/grandTowerContract.ts:279-289`（心魔/匣/动量）；`src/data/fiveDomainsContract.ts:44-116`、`src/data/fiveDomainsContract.ts:435-450`、`src/data/fiveDomainsContract.ts:1142-1150`；`src/data/playerLoopContract.ts:17-22`、`src/data/playerLoopContract.ts:55-98`、`src/data/playerLoopContract.ts:165-174`、`src/data/playerLoopContract.ts:202-216`；`src/engine/natalCraft/growth/training.ts:8-20`、`src/engine/natalCraft/growth/training.ts:42-98`（强化上限、倍率、价）。旧文件首部“冻结”注释不是 V15 所有权。 |
| §5:96–99（约） | 分块配置真实 `vite.config.ts:99-136`；区分静态运行时反依赖与 type-only 引用（例 `src/data/mainQuest.ts:4-5`），以实发 JS 图判断环。战斗报价不得进逐帧或列表渲染；用例 5s 是防超时准则，不能靠抬限掩盖重复开销。记录新分包告警数、实测冷热延迟和慢例，不设未经批准的“实测值”。 |

### §4 的十二道门，逐项如何验（AGENTS:76–92）

1. **唯一源**。数据权归合同表；测试读实际函数并另设独立期望，不在 UI 再建新价格。例 `src/engine/natalCraft/growth/training.ts:81-98`。
2. **量纲**。40 是分组口径；草按株、票按张、经验按点、匣按实物列表。以 `src/data/grandTowerContract.ts:225-258` 为反例，匣不能折算一串灵石。
3. **三本账**。同一消费的物权、快照、战果分开；快照例 `src/engine/domainBudget.ts:26-37`，现有派生伤害路径 `src/engine/towerInk/exchange.ts:130-168`。端口命中不等于物权写入。
4. **拒付**。精确余额、差1、满阶、已持唯一物、15人全满各录前后余额和物件。入账函数例 `src/engine/starGuardians/engine.ts:190-212`。拒绝不生成有价物或事实。
5. **储备与预告**。待多久、花多少、同敌战斗增量三列分开；缺报价传 null/不可用而非0；查看不支付。见 `src/engine/progressionEconomy/investment.ts:44-72`。
6. **轴唯一**。第三级投一次同时引发面板、技能和体魄变化只能记净值；不把生存轴叠回输出。用三.1 的重命名/拆分负对照。
7. **反重领**。跨世＋刷新＋晚到旧响应不能再领首次奖励。已有可测夹具 `src/engine/progressionEconomy/settlement.test.ts:87-105`；战斗票与账号奖不是同一账。
8. **时间切片**。300s 比 0.1s 片，28,800s 比 23s 片（尾片不丢），含中途重读；比实际物、石、余量与报告。现有前两组见 `src/engine/progressionEconomy/settlement.test.ts:43-58`。
9. **跨世**。在现有 `src/engine/prestigeEngine.ts:174-186` 与 `src/engine/ascensionEngine.ts:136-155` 入口建字段级保留/重置测试；V22 内跨世与 V20/V21 迁移不是同义词。
10. **可观测**。参见三.3，事件来源SHA、尝试与拒因可追，展示器不改种子。
11. **可撤离**。正式与试演分开，退场、失败、重播都不改任何档；参见三.3。假练习靠清奖励弹窗不能通过。
12. **可复跑**。余额临界、同一首奖重复、切片、V22 往返和集成脚本均须在同一交付 SHA 签字；`src/engine/progressionEconomy/settlement.test.ts:42-87` 当前有双参数行＋另外3个用例，即4类5个测试；本核校没有用“5个基线用例存在”宣称“新核已绿”。

## 三、数值与战斗契约 §§1–4：引擎外壳不等于新验收

### 1. 每条乘区常量及反例（契约:10–39）

| 目标 | 当前真实实现 | 放行样例 |
|---|---|---|
| H＝境界、域内实装主兵、必修经脉；超额只进 w | `src/engine/domainBudget.ts:26-37` 仍取迁移底数；`src/engine/domainBudget.ts:47-53`、`src/engine/domainBudget.ts:206-224` 组基础及余量。域内上限和实际等级是两件事。 | 同一实物域内/越过限额前后各一级；未装主兵、借灵、重复读档不得虚增。 |
| p/0.6 限于 [0,1]，占0.20；w 占0.32；装备/修行/世界/护道四族 U 占0.48；独立 c、e，penaltyLog≤0 | `src/engine/combatBudget/pricing.ts:29-53` 仍按通道截非负，P×B 与旧保留池；`src/data/combatBudget/rules.ts:2-7` 标 14G2.1、0.16/0.16。仅有上界≠方案 I。 | p=0,0.6,>0.6；U 等额拆四份或重命名不变；e 单独翻倍不能改 DPS；同一事件拆标签不涨价，负项压低净值。 |
| h(x,k)=x/(x+k)，默认 k=1；L 锚2.5/4.5/5.8，经 [2,5]、[6,9] 三次平滑衔接 | `src/engine/mathCurves.ts:3` 第二参数实际必传；`src/data/grandTowerContract.ts:113-123` 仍为阶梯 L 和域 K=0.85/2.6。不可把新默认误当旧工具默认，或沿用旧域 K。 | 写明 smoothstep=3x²−2x³（窗内归一化 x 夹 0–1），验窗端、窗中、窗外锚点；k 只由一处决定。 |
| A=L^0.88−1；Z=L^0.12−1；主项 0.20t+0.32h(w,0.8k)+0.48h(U,2.6k)，条件 h(c,1.1k)，合式乘 exp(penaltyLog)；生存=1+(√L−1)h(e,1.5k) | `src/engine/combatBudget/pricing.ts:40-53` 的生存独立不等于全式；`src/engine/domainBudget.ts:225-242` 还区分旧关释放。新前沿 targetDps=H×spread；有限非负输入与 k>0 时上界分别 L、√L。 | 五轴及惩罚皆零→倍率均1；非零负惩罚可使输出低于1。满 p、强 c 不越界。允许极大样本在浮点下贴上界，不能错误地用裸严格小于断言。新前沿不得有返场威压。 |

### 2. 报价签名（契约:43–84）

- `src/engine/combatBudget/quote.ts:11-36` 已导出四参 `quoteCombatInvestment(before: GameState, after: GameState, plan: TowerPlan, floor: number): CombatInvestmentQuote`；方案定义在 `src/engine/towerInkState.ts:9-18`。点的9项均 number：domain、mainLevel、fullCreditLevel、excessLevel、baseDps、targetDps、targetEhp、spread、spreadLimit。返回失败 {available:false,reason:string}；成功 {available:true,before,after,targetDpsGain,targetEhpGain,reasons:readonly string[]}。
- 顺序是非法层 INVALID_FLOOR → 非法方案或非托管 AUTO_ONLY → 两快照任一非600制 GRAND_ONLY，均在报价函数:33–36。UNSUPPORTED_MODE 是契约举例，不是已实返第四码。`src/engine/combatBudget/quote.ts:37-58` 的成功附注含待删 MIGRATION，不能当拒因或真实扣费。单位 after/before−1；0.0174 只乘100一次＝1.74%，负值保留，未知≠0。展示 `src/components/relic/InvestmentReading.tsx:11-13`；现临时边界 `src/engine/progressionEconomy/investment.ts:20-32`。
- `src/engine/combatBudget/quote.ts:7-9` 在模块加载预热，`src/engine/towerFusion.ts:303-312` 建参考。调用不得改入参、推进时间或随机源。现有正反向与拒因片段 `src/engine/combatBudget/quote.test.ts:25-69`；合拢同比真快照，冷热 P50/P95 与模块加载分开记，不用缓存时长冒充冷启动。

### 3. 票据与 Observation（契约:88–132）

基座 `src/engine/towerInk/exchange.ts:130-168` 只对部分派生伤害守卫；`src/engine/towerInk/index.ts:226-263` 记录输入、结算、末尾回调。生产 `src/engine/towerInk/` 未有 `rootEventID` 或导出的 `Observation`，既有 tally/末尾观察不是新逐击旁路。`src/data/playerLoopContract.ts:165` 是世界首领两模式，不是全场四种模式。

**逐字段（协议而非现有生产声明）**：上下文 sourceSHA/srcTree/rulesVersion/saveEpoch/encounterMode/attemptID/seed/setupFingerprint/inputTapeHash；因果 tick/rootEventID/parentID/origin；实体 sourceUID/targetUID/partUID/phaseID/castUID；动作 family/type/before/after/unit/causeID；裁决 accepted/rejection/terminal。共27项。现有快照见 `src/engine/firstJourney/diagnosis.ts:65-74`；会话世代 `src/store/worldStore.ts:243` 为 number，协议为 string。转译用十进制字符串、不改源档；无量值记 null 非0，身份/拒因按契约可空；成功与拒绝、终局与退场须分辨。

**放行向量**：tower / daily_raid / true_kill / practice 四模式分账。仅原生出手/受击/敌读条弹幕可生根；闭开窗测 open−1,open,close−1,close。等距用 UID 稳序；无活目标/错相/超距不扣票，成功后同根同族重发不能二次生效。换波/换人/回溯不退券，派生不生根、不回能；目标免疫不随施法方减 CD 缩短。试演看完、跳过、失败、反复重播均比较整份 V22 测试档，票/丹/经验/首通/掉落不动；同种子旁路开/关对照逐击与终局。不能先正式结算再做反向补币。

### 4. 护道人、作业、48关八题表（契约:136–169）

- 15位真实配置（12普通＋3尊者）在 `src/data/starGuardians.ts:153-719`；`src/engine/starGuardians/engine.ts:190-205` 普通首发 R0/尊者 R2、零蛊窍铭。R4蛊/R6窍/R7铭已有 `src/engine/starGuardians/engine.ts:164-176`；10/20蛊、3/9窍、30/60铭是增强节点，不是裸卡入场费。30蛊实际封顶 `src/data/starGuardians.ts:142-145`。现高级条件例 `src/engine/towerInk/guardians.ts:170-186`；每人零蛊动作、无目标拒绝与高阶放大必须分别举证。
- K1–K6 是目标排队，非已导出的生产队码。普通核见 `src/data/starGuardians.ts:156-607`、五兵甲乙见 `src/engine/towerInk/types.ts:7-22`。以下为试验输入，不是实测胜率：

| 作业 | 双核 / 兵与路 | 强 → 弱 |
|---|---|---|
| K1 青风合潮 | 武庸＋凤九歌／周天甲·阵 | Q1/Q7 → Q2/Q5 |
| K2 星枢截命 | 东方长凡＋紫山真君／引雷甲·星 | Q2/Q6 → Q4/Q8 |
| K3 一剑裂壳 | 薄青＋黑楼兰／斩岳乙·剑 | Q3/Q6 → Q1/Q8 |
| K4 归元借命 | 楚度＋陈衣／斩岳甲·脉 | Q4/Q5 → Q7/Q8 |
| K5 瘟鼎留痕 | 白凝冰＋陆畏因／千蛊乙·丹 | Q5/Q7/Q8 → Q3/Q6 |
| K6 镜天还锋 | 气海老祖＋龙公／御剑乙·宗或商 | Q8/Q2 → Q1/Q5 |

- `src/engine/towerInk/index.ts:27-30` 的120Hz使0.6–1.2秒=72–144刻，开场1秒=120刻；换算不代表窗口已接。5×6 联动须逐组；每个Q至少两种低门槛解并含无指定护道人；Q5 禁「薄青＋千蛊」「楚度＋御剑」分别跑。现有声音入口 `src/audio/inkSynth.ts:230` 并不代表八题开场已接。Q4 在 `src/engine/towerInk/ecology.ts:794-813` 放背刺危区；`src/engine/towerInk/ecology.test.ts:185-191` 只断言残影/白光。55预警0扣血是历史描述，须同种子站住真扣、移出不扣、被挡实际付费三种再测。
- `src/data/grandTowerContract.ts:37-54` 有12域及每域15/30/45硬墙与50域王；`src/data/towerEcology.ts:234-248`、`src/data/towerEcology.ts:462-478` 给12王名及3客座图鉴。**源码坐标不是Q排班表**。独立解析契约 Markdown：48关唯一；Q1–Q8各6次，含跨域全序相邻重复0。按15/30/45/50四槽，各域Q序列 1238、4754、1867、2416、7583、6312、5247、3168、2754、8536、1683、4275。F195太古劫主、395镇渊魔主、595噬星蜮皇不加新首杀/楼层；在集成 SHA 用同敌实战核对48格，而非把此表当已实装。

## 四、经济与体验契约 §§5–6：逐项数字核校，不造虚假“达标”

| 位置｜目标 | 源码事实、差异与验收 |
|---|---|
| §5.1 两席初缘，仅 A | 现有三选一和10令在 `src/data/playerLoopContract.ts:17-22`；`src/engine/starGuardians/engine.ts:131-154` 有首礼；`src/engine/starGuardians/engine.ts:275-319` 普通池按现愿单、普通命中、尊者与保底结算。不能把已有愿单/首礼当双人初缘。只替换普通池**当次本会出普通大能且两目标均未自然命中**的对象；未发首席前可改选；一次自然出货恰好一张，保住等级/尊者与保底原账，其他正当途径已持亦占席；两席齐即永久退出，跨世不重开。验收参见一，另列 P10/P25/P50/P75/P90/P99、未命中、尾部与 D30。 |
| §5.2 阈值与境界帽 | `src/data/playerLoopContract.ts:76-85` 实为 [0,120,480,1600,4800,13500,36000,90000]，不是40,000；`src/engine/daoMasteryEngine.ts:12-19` 的自然帽 [2,2,3,3,4,5,6,6,7,7,7,7] 已吻合，仅限制自然道、不可回削已考阶位。目标保留 T0=0，再写 T1–7=[120,400,1200,3000,7500,18000,40000]。 |
| §5.2 主动/被动/首证 | `src/engine/daoMasteryEngine.ts:46-75` 现为真实事件基数×加成，并非共享池。目标分账：每账号480/日（不是每道），库容3360=7日，初始1440=3日，36/实练分，1260/日顶=35有效分钟；实际可发同时受池余额、当日上限和有效成果约束。阵15/有效小时；宗3/真实趟、24h最多120趟，同三席不扩学习时钟；被动首3200满、过线部分只取20%，跨线一笔分段，不能整笔打折。轮回/回表不再领；事件日志不得把“配置了动作”当“已经实得”。 |
| §5.2 七道首证与目标 | 剑5×200=1000、星4×150=600、阵（5章首证＋5首领首证）×620=6200、丹5×300=1500、脉6×320=1920、商3×180=540、宗16×280=4480；共 **16,240 XP 上限**，非每世补发或每道再叠一份。把含糊的“5章5首领”改成十个独立资格；不做5×5×620。对照当前旧事件集 `src/engine/daoMasteryEngine.ts:46-55`，目标为T7专精67–151天、全道T3≤24天，不等于测到的周期；零收益淬体、重复摆阵、锁货、空压炉均发0。 |
| §5.3 器魄（每分钟，不是每结算刻） | `src/data/grandTower.ts:290-293` 准入：≥65 且已开锻造或境界≥2，否则0。真实四档：65–99=6/32=0.1875；100–149=9/100=0.09；150–199=12/170≈0.070588；200+=15/280≈0.053571。99→100 是−52%。`src/data/grandTower.test.ts:81-94` 锁旧样本。F200 的8h基础本金=480×15/280≈25.7143，不含乘数/途径首奖。要平滑且不靠3.5倍通胀，就不能只向上填谷：校准较早区间锚点并同时报到F99的累计所得、8h、D30升星/破境差。多解需比较，不把单个观测当重构已完成。 |
| §6.1 40资源 | 3常驻/31按需/4托管/2局内，加一钉不增资产。完整逐行物权、单位和场景以本分支 `u1-resource-placement.json` 为准；“合并”只指展示层收纳。热路径现状 `src/App.tsx:825-830`、`src/App.tsx:1141-1148`、`src/components/shell/DomainTopHud.tsx:80-110`。器魄需可养实物，灵气是刻度。阵营道痕四派分账计一个设计科目；“夜渡/雅集”不能捏造通用钱；旧宝池的天机碎片和护道人的天机碎玉不可串账，见 U1 的原字段证据。 |
| §6.2 七玩法 | 五常开＝塔防、商册牌局、宗门大战、剑匣、星战；二托管＝已亲证配方的丹炉、已存阵图的洞府。按 U2 的现有入口、真实结算与恢复分类，不把“全局已保存”冒充每个局中回合可续。旧首领批扫保持90%历史碎管，`src/data/playerLoopContract.ts:167-174`、`src/engine/worldBossMetaEngine.ts:62-68` 仍须有令、已开、有效旧绩；不提升回报、不免道具跳旧关，每次给付复验。 |
| §6.3 六次邀约 | 实际 `src/data/fiveDomainsContract.ts:435-1085` 一次性解析出43个唯一ID；契约分箱 6/23/10/4 是目标不是基线次数。权限用 `src/engine/disclosureEngine.ts:107-140` 决定；邀约另做同开最多1、相邻≥15活跃分钟、60活跃分钟滚动≤3、跳过不追发。用第15/60分钟边界、两个同时可邀、跨后台不计时证伪。 |
| §6.4 回归及点击 | `src/components/modals/OfflineBriefingModal.tsx:31-55`、`src/components/modals/OfflineBriefingModal.tsx:115-146` 为实际回执/回归入口；目标是一件可兑现或诚实等待、不报遗漏数。绝不能为验证“买得起”真的扣款。5/15/45分钟上限各3/4/6入口、10/18/34输入，是预算而非基线测量；以 U6 定义的动作口径记录每一笔，不能把真实确认藏成隐形输入。 |

**六邀约的原权限与拟邀达点分别登记**（所有行是基座真实 ID，并非六个硬锁）：

| 节点 | 实际原权限／V15 邀约拍点 | 证据 |
|---|---|---|
| core_tower_cultivation | F0／B01，限新档可演武 | `src/data/fiveDomainsContract.ts:438-451` |
| star_call_altar | F10 **或 R1**／B02 F10，首礼可领；权限早开不能被教程卡回 | `src/data/fiveDomainsContract.ts:483-495` |
| gear_form_compare | 原F13／B03 F15且可比两物或真有待选兵 | `src/data/fiveDomainsContract.ts:497-509` |
| world_boss_1 | 原F100／B05 F100，真实可讨伐且持令；登记的 guardian_slot_2 是附带元数据，不替代真实讨伐门槛 | `src/data/fiveDomainsContract.ts:647-659`、`src/engine/worldBossMetaEngine.ts:62-68` |
| nascent_clones | 原权限 **R5**（展示参考 F250）／B06 F250 且有可派席；不得误写成原本还须F250 | `src/data/fiveDomainsContract.ts:886-898` |
| mahayana_ascension | 原F600 **且 R10**／B11 F600，邀赴镜不是免镜试飞升 | `src/data/fiveDomainsContract.ts:1053-1066`、`src/engine/ascensionEngine.ts:50-70` |

## 五、历史横幅台账（本次未改任何这些文件）

**横幅口径**：“历史只读归档。记录当时的版本与研究，不作为 V15 现行施工命令。以 AGENTS、决策宪章、数值契约、架构所有权为准。”插在原文前，保留历史内容和锚点，链接按所在目录换算；旧分支绝不回写。只给历史功能文档标历史，不应把美术素材目录、测试证据、JSON数据或真正活文档一锅封存。

| 基座逐一查到的目标 | 动作与边界 |
|---|---|
| 根 `README.md:1`，`docs/design/14g1/README.md:1`、`docs/design/14g2/README.md:1` | **已有**只读横幅，不重复叠。根横幅列到三份真相源，更新时补所有权入口；14g 入口维持只读。 |
| `docs/GDD.md`、`docs/SYSTEMS_AND_BALANCE.md`、`docs/ARCHITECTURE.md`、`docs/POLISH_RESEARCH_AND_DESIGN.md` | 首部仍为早期设计/架构/数值口径，应在集成线加历史标而非改写旧公式。 |
| `docs/V3_5_VALIDATION.md`、`docs/V4_REARCHITECTURE_DESIGN.md`、`docs/V5_COMPLETION_SPEC.md`、`docs/V5_INK_SCROLL_UI_REDESIGN.md`、`docs/V6_GRAND_EXPANSION_SPEC.md`、`docs/V7_REINCARNATION_KARMA_SPEC.md`、`docs/V8_COMBAT_OVERHAUL_AND_UI_SLIM_SPEC.md` | 均为具名旧版本；尤其 V6/V7 首部仍写旧 schema、旧版本施工，不可当新任务。仅加横幅。 |
| `docs/V9_PLAYTEST_AND_COGNITIVE_LOAD_AUDIT.md`、`docs/V9_PROGRESSION_AND_SINGULARITY_SPEC.md`、`docs/V11_COMBAT_FORMS_AND_SMART_AUTO_SPEC.md`、`docs/V12_DAO_LADDER_AND_CLUES_SPEC.md`、`docs/V13_PROGRESSIVE_IDLE_AND_TOWER_DEPTH_SPEC.md`、`docs/V13_PROJECT_BACKGROUND_AND_DAO_DESIGN.md` | 旧验收/路线均加横幅；旧跑数只说明当时版本。 |
| `docs/《问鼎长生录》七条大道与诸仙境界深度设计案（V14+ 演进蓝图）.md`、`docs/《问鼎长生录》大道深度游玩模式设计总览.md`；`docs/问鼎长生录_V6全玩法终极手册.html`、`docs/问鼎长生录_V11全系统纵深与破境阻碍调研手卷.html` | 旧蓝图/手册如保留直达链接，应在目录旁标明版本，HTML 在阅读版页首标注，不当现行交互要求。 |
| `docs/design/14g1/` 下 EXPERIMENTS.md、NEXT.md；`docs/design/14g2/` 下 HANDOFF.md、baseline.md、evidence.md、mechanics.md、protocol.md、quote.md、replay.md、selection.md、validation.md | 13个已跟踪 Markdown＝2个已挂横幅入口＋11个深链副页；14g* 本身冻结。本轮不写，也不要求在冻结树内追加横幅；集成者可在活索引给每个深链标“历史”，毋须修改历史证据。 |
| 14g3、14g4、14g5、14g6 | 基座本地没有这些目录；依据宪章的归档 SHA 只读引用，不从远端复制、更不改远端。新建索引写“归档链接”，不写“已给本地四目录加横幅”。 |
| 明确不归档 | 四份活文档、`docs/v15-dispatch/` 现行派单、当前 U 系列；`docs/UNIFIED_ART_BIBLE.md` 是有来源版本的素材图谱，应保留素材定位，仅申明不裁决 V15 数值，不误删资产。 |

## 六、Wave 2 待填证据卡（无实测即留白，不能写0）

| 负责人／检查点 | 必填原始证据 | 当前结论 |
|---|---|---|
| 集成／同版号 | 整合提交40位 SHA、src 树、两线父 SHA、锁文件树、Node 与机器、实际命令/退出码、日志路径 | **待填** |
| 经济／硬切与4类实账 | 合成22读写；20/21/坏档拒绝；云事务中断恢复；商/阵跨世与新奖、0.1s/23s/整段、五星青瓶、零收益淬体，5项结果；全满误购原账前后 | **待填** |
| 战斗／608点/冷热 | 基线及本轮608点边界；同档/同种子冷、热报价 P50/P95，四模式零污染；Q4真命中账、8题×两低配、15裸卡、30联动、48格与3客座首账 | **待填** |
| 经济／长期 | 一万独立种子、各分位/最黑尾、保底不变、全角色广度；T7天数/T3天数/首证重复拒绝；F95–120逐步差、F200+8h比与D30累计账 | **待填** |
| 体验／预算与可读性 | 生产桌面1280×800、手机390×844，六邀约节流、7玩法恢复物权、40资源不丢，三预算实录、键盘/Esc/减动、4.5:1真实选中色 | **待填 Wave 3** |
| 集成／类型测试打包 | npm run typecheck/test/build 退出码、用例数/失败根因、分块循环数、慢例清单、被测分支和时间 | **待填** |

复核办法：固定提交 `git show <SHA>:<路径> | nl -ba`，勿套用漂移行号。按实读 `package.json` 里的命令、`git ls-tree <SHA> src` 和 `git ls-tree -r --name-only <SHA> docs/design` 对比；查符号用 `git grep -n -w <符号> <SHA> -- src`。资源与节点请以 U1/U3 的机器表对原表键做集合相等与分类计数，不能只数行；所有“待”项在实测之前保持未验。

**基座复跑（不是集成验收）**：本轮统验负责人在同一 src 树、Node 24.24.0 下完成 npm ci、typecheck；四个相关测试文件实跑 **49过/6败**。其中 `src/engine/progressionEconomy/settlement.test.ts:42-87` 的5个已知实账用例，另有 `src/engine/domainBudget.test.ts:250` 的主线连闯样本触发 TestTimeoutError（5,000ms 时限，观测墙钟16,746ms），不能解释成已证明业务断言错误。U4 基线 Rollup 内存构建已检出 world-data ↔ world-rules 循环告警；不能宣称基线或新机制全绿。最终退出码与复跑原因以本目录总索引为准。

## 七、Round 1.6 准终稿｜五分钟替换卡（2026-12-30 17:44 UTC+8 核对）

实际 `git ls-remote origin refs/heads/v15/codex-economy refs/heads/v15/codex-combat refs/heads/v15/dot-combat-design refs/heads/v15/integration`，再按确切 SHA fetch：

| 代号 | 最新远端提交 | src 树（非全仓树） |
|---|---|---|
| B 冻结基座 | `51d7993656ea3dc5174e6cc88e0febb79cbb471f` | `93fc5a7866a4a99546632b511add0e28b537b74e` |
| E 经济 M1 | `b99d0f02ebe0c79c059f7b55f1f1cdd5fd08b981` | `4196413f956625e7116d6e0bb42a6d5fa8abc1b2` |
| C 战斗 M1 | `3d9be4c6a19b9728c7ec8645d36047fc5a55df6d` | `390eac8d637095a47ce02bc8c242346af21d040d` |
| D Dot1 视听设计 | `75d20056dd02ad269729336f8475342de2c3379c` | `93fc5a7866a4a99546632b511add0e28b537b74e` |

E/C 同 Round1.5 SHA；远端未返回 integration ref，不证明其他本地工作状态。两点树差13＋9文件、路径交集0、两份 diff --check 退出0。D仅设计资料/研究脚本。**没有运行 E/C 候选，没有整合实测**；浅克隆限制见 U15。以下从核对时点的真实源给五张可粘贴卡，集成者先比对实际整合 SHA，接口变化重验；任何目标尚未实现，保留准确待验状态不放宽铁律。

### 卡 A｜AGENTS.md §3.1、§3.2（约60秒）

> 凡间600，深渊601起；601–800是设计采样段，实际范围由仙阶与前沿限制。五域3钱包＋一钉、五常开两授事托管、43原权限/6主动邀约是硬目标。基座首页实际由 App → ImmortalMountainMap 挂载，共用 DomainTopHud；旧 HubMountain 不是现行首页。
>
> M1 战斗已提供方案 I signed BudgetClaim、四族合池、域上限平滑、独立生存轴和实物域内主兵；来源去重、局内有限票、15裸卡、30联动、48题、Observation、零价试演仍须实证。120Hz 纯数值核无 UI 依赖；存于 engine 的 Canvas 绘制代码非数值核。M1 经济有外门/分身余数、独立玩法付过账、无收益及误购保护候选；七道自然学习在 daoMasteryEngine。投资暂经双快照，Wave 2 必须接唯一正式四参报价。
>
> V22 为唯一合法目标，同键、非22拒绝、不保旧迁移及保底；E 当前仍21。真器、云入档与商册须统一22；云合法新卷恢复原子性须保。未过门禁，不能写“已硬切”。

B `src/App.tsx:825-830`、`src/App.tsx:1141-1148`、`src/components/shell/DomainTopHud.tsx:80-110`、`src/engine/towerFusion.ts:196-201`、`src/engine/combat/InkRenderer.ts:10-12`；C `src/engine/combatBudget/pricing.ts:5-55`、`src/engine/domainBudget.ts:29-37`；E `src/engine/saveEngine.ts:47`、`src/engine/saveEngine.ts:267`、`src/engine/offlineEngine.ts:133-147`、`src/engine/progressionEconomy/investment.ts:20-32`、`src/engine/daoMasteryEngine.ts:46-80`。

### 卡 B｜契约 §1.2 与 §2（约60秒）

保留原方案 I 公式及不变量；C `src/data/combatBudget/rules.ts:2-9` 实有 .6、.20/.32/.48、.12、.8/2.6/1.1/1.5；`src/data/grandTowerContract.ts:102-114` 两窗连续移交；C `src/engine/combatBudget/pricing.ts:5-55` 实际接口：

```ts
export type PermanentFamily = 'equipment' | 'cultivation' | 'world' | 'guardian'
export type BudgetClaim = Readonly<{eventID:string; axis:'p'|'w'|PermanentFamily|'c'|'e'; value:number; active?:boolean}>
// compileClaims(claims: readonly BudgetClaim[])
// domainBudget(domain: number, claims: readonly BudgetClaim[], k = 1)
```

> compileClaims 拒重复源；未激活 c 不入账；生存独立。实投入多效同源净差须由装配保证，固定轴标签非逐笔事件。输入非法轴（含负值）、聚合非有限、重复、拆名与等额拆族均实测；C 装配证据 `src/engine/domainBudget.ts:245-259`。新前沿不泄漏回追。
>
> quoteCombatInvestment 保留四参及9个点字段。失败联合精确写 `{available:false;reason:string}`，拒因顺序 INVALID_FLOOR（非法参数）→UNSUPPORTED_MODE（空或非法方案）→AUTO_ONLY（合法但非托管）→GRAND_ONLY；成功附注另列 NO_MAIN、DOMAIN、EXCESS、RESONANCE、OLD_STAGE、KING_AWE、BARRIER、压制类别、PREPARED_DOSE、DOMAIN_CHANGE；去除 MIGRATION。原始比例 after/before−1，0.0174只显示1.74%，负值保留、未知不是0。价格、破境等待和确认扣款属经济；Wave 2 接正式报价。冷导入、冷选中与热选中 P50/P95 分开报告。

C `src/engine/combatBudget/quote.ts:11-58`、E `src/engine/progressionEconomy/investment.ts:20-32` 及 :71、B `src/components/relic/InvestmentReading.tsx:11-13`。不把合法 floor 参数等同同档可入关。

### 卡 C｜契约 §§3–4.1（约55秒）

C 生产 towerInk 未见 rootEventID/Observation/practiceArena 实装；完整27字段、四模式、尝试隔离与票据不变量原样保留，增只读视听契约：

> C5 按 examId→windowId 联 C3/C4，120Hz 相位唯一；遭遇0–119刻无声开场印，首威胁≥120刻，各次威胁以前摇0为锚独立闭开窗（72–144刻）。按权威后件对应尝试/相位/施法/根/部件，不按点击或音画推断命中；Q4真身反断、Q6真实拆柱、Q8在途非触核。托管亲控同判据，试演零扣零奖零写。共享绘图112剑/40效/32字/96粒，C5每帧最多增0/2/1/0，危险优先，窄粒≤32、减动0；线型/动词/形状区分，响应钉≥48×48 CSS px、键盘同命令、使用当帧 view 投影。
>
> 现有 inkSynth.playInk(name,interval秒,notes) 单入口，非8新增方法。逻辑刻只读状态，每刻及每呈现帧≤1声，开窗＞实证命中＞预告；同名≥0.12s、全局≥12刻，丢弃不排队。暂停/静音/后台/无可信手势无声，恢复不补播。音画不改根票、随机或结算。

D `docs/design/v15-combat/C5_AUDIOVISUAL_LEXICON.md:5-30`；:32–49 报144干声PCM、干峰0.0359010、首尾零，仅为 Dot1 设计证据，不是本轮复测或产品实装。B `src/components/towerInk/InkDuel.tsx:131-132`、`src/components/towerInk/score.ts:64-85`、`src/components/towerInk/clock.ts:39-53`、`src/components/towerInk/view.ts:11-27`、`src/components/towerInk/paint.ts:140`、`src/audio/inkSynth.ts:71-83`、`src/audio/inkSynth.ts:211-212`。

### 卡 D｜契约 §§5–6 和宪章（约45秒）

不改9铁律，增加目标与 M1 状态：
> E M1 有付过账/余数/零收益保护候选，仍未实现新V22、初缘A两席、七道乙三通道及器魄平滑。P50≈22、产品目标P99=51、最低验收≤60、D30广度降幅≤0.20；七道T1–7=120/400/1200/3000/7500/18000/40000；主动480/日、3360库容、1440初值、36XP/有效分钟、1260日限；被动15/h、3XP/真实趟（同24h≤120、三席不叠时钟），首3200其后20%，首证16240上限、跨世不重发。99→100平滑不得用3.5倍通胀填谷。3钱包加一钉不消物权、五常开二熟务、43权限不回锁、6邀约间隔≥15活跃分钟/60分钟≤3；回归只读真验、本人确认。5/15/45分钟硬预算3/4/6入口和10/18/34输入，旧首领仅90%原给付显式授权批扫，无新价格特权、无新免道具跳旧关。全部须实际整合验收。

E 源仍旧阈值90,000 `src/data/playerLoopContract.ts:76-85`，旧事件表 `src/engine/daoMasteryEngine.ts:46-75`，旧愿单 `src/engine/starGuardians/engine.ts:275-319`，旧器魄坡 `src/data/grandTower.ts:290-293`。宪章末只加“实施状态以整合 SHA 和验收卡为准；冻结决定不因进度改变”。

### 卡 E｜所有权 §§3–4、历史横幅与验收（约55秒）

替换错切为按符号“票务经济与阈值归Codex1，战斗时长/管数及机制归Codex2；交叉由Antigravity串行。B playerLoopContract.ts:167–170票务、171–174战斗字段，不按漂移行号”。daoMasteryEngine 未在早期显式白名单，先总控登记或串行，非新增权限。E `src/cloud/envelope.ts:84-88` 拒非21、`src/engine/saveEngine.ts:316` 真器版本门、`src/engine/marketDao/archive.ts:100-105` 商册归属三处都需合法22正例；云校验修订只由总控批准，保 `src/cloud/recovery.ts:6-27` 原子恢复。E `src/types/game.ts:600`、`src/types/game.ts:810` 旧字段尚在；C战斗已弃迁移保底读者，最终清除临时类型。根README已有归档标，加第四份活文档链接；历史深链按第五节。

| 集成实际证据卡 | 状态 |
|---|---|
| 合拢完整SHA/srcTree/双祖先/Node24、相对日志 | 待填，浅 clone 补祖先。 |
| 22与非22拒绝、真器/云回滚/商册、6份物理夹具与strict双端 | 待填，现六 JSON 非存档。 |
| 4类5实账、新收据7例/满阶误购、5秒超时、全量测试构建警告 | 待填；B49/55、5业务断言+1超时，基座构建有循环/大块。 |
| 608点评价、冷热报价、15人/30联动/48关、Q4真扣血/Q5双禁、四模式零污染、视听 | 待填；D设计干声非正式接入。 |
| 万种分位、XP三通道、D1/8h/D30平滑及留款、双端入口预算 | 待填。 |

五卡约275秒文字编辑，不代表五分钟完成验证；最终代码不同先重核再写，未满足的条件不能删掉。
