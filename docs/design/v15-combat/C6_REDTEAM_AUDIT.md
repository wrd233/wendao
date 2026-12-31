# C6 · 怎样否决这份规格

**检验对象是设计数据和最小参考账本，不是生产通关率。** C1–C5 的源数据、依据的源码表指纹、95 种禁选情形的逐题下限、逐项反例与真值在 [可复算报告](c6-redteam-report.json)。运行脚本不调用网络、写存档或改动任何文件。

## 1 · 三层证据

- **现状锚**：由当前基线源码受限段落解析 ID，不在全仓搜到字符串就算数。分别读取护道人实体表与稀有度、主兵 A/B 原生招表、塔图鉴基础型、十种行为原型、十五个关主及名字；从契约 §4.2 独立取排班。C5 指向真实合成器方法，检查提示画幅和硬预算。源文件稍有换位导致读不准时，脚本拒绝而不猜。
- **设计静态约束**：每个已付节点回指同一 G0 原语和实测前的确定性正/反夹具。30 个格子有真实出手部件，挪用本次命中的既有份额（共 10,000 bps）；分两段不等于命中两个实体。原生→族券→终端构图时，输出与输入用同一命名空间，接回原生节点不是“另一个名字的叶子”。冲突优先级和原子核销是图无环之外的独立约束。
- **逐禁/逐关筛选**：显式穷举 15 次禁人、5 次禁形、75 次联禁，按每一关的 routeIds 过滤具体普通/无护道人、主兵、蛊等级、尊者条件与逐拍动作；不从别关借解。不同 tacticId、不同动作序列才计作两条；至少一路允许空编。Q5 另检薄青＋千蛊、楚度＋御剑、禁楚度且不可反复破定。报告中的两列是六关中「独立 tactic 数／无指定护道 tactic 数」的最小值。**路线可配置 ≠ 在真实战斗中获胜**，不从参与者个数推胜率。

## 2 · 怎么试图把它打穿

这些是实际执行的注入或负对照，不是假称线上发生过的事故。具体输入、拒绝字段/计数见报告的 `ledger.cases` 与 `mutations`。

|攻击|对照与守门参数|
|---|---|
|同根交给两个不同族（两种顺序）|若按“根＋族”记账，负对照真付两次；正确键为同一尝试全局根，第二次拒绝且账不动。|
|粗暴把 tick 当根|同刻两个原生攻击选不同族均可受理。反例排除“全部拒绝”的假绿。|
|4096 次同帧高攻速请求|真实 C2 行的全队 360 刻硬锁；在独立根压力下仅首次成功，其余不扣。|
|最短红圈每刻连点|open−1 与 close 都拒绝；[open,close) 的首个实际接触成功，其余同根拒绝；点击本身不是命中。|
|尸体、越距、墙后、未接触、虚假/负/小数目标|均先拒后不扣；同一根随后给真实命中仍能成功。|
|NaN、负数、半刻、过早/过晚|时钟必须为安全整数，禁用容错四舍五入；末个有效刻有正控。|
|派生借权、同名假根、跨尝试|分开 native/derived，由真实签发注册表核对；复制身份或跳到试演另一张账均无权。|
|跨波留窗、换相位|未消费的旧窗也失效；此前已付家族锁和每场限次不重开，新原生事件在边界仍可结算。|
|耗尽后换波或压个人冷却|重复换波直到真实 C2 格子的每场上限；下一次拒绝。锁前一刻不行，锁结束刻可行。|
|120 行里偷换 G30、三窍假装裸卡、E60 新族|对逐人八键、G0 夹具、同族关系逐项注入，光数总行数不能通过。|
|多 1 点能、1 bps、永久乘区、输出重入攻击|分别改真 JSON 再跑同一生产候选验收器，不用另写一个总能判错的 stub。|
|仍有 30 格/48 行但重复一格、把兽形当 AI、把 Q5 所有路径都改成千蛊|对照实际笛卡尔积、主表 ID 与每一关逐禁后的独立战术数，不能靠手写覆盖率过关。|
|43px 假合格、提示早一刻、伪造音型、展示写存档|核查 CSS 尺寸、C3/C5 对齐、真 `InkNote` 类型和视觉旁路的权限。|

**本轮抓到并修正的真实接缝（非线上事故）：**

1. 前件为空时，旧的逐元素检查会得到真；伪造 Observation、重复前件也可能混过。现对 6 套前置集合与具体战斗状态键做精确比较，并跑「同刻的新前件不生效／下一独立原生根生效」。C1/C2 仲裁同时统一为：强制遭遇结算→原生保护/打断→合格 G0→有既存前件的可选 C2。调换申请数组顺序不改变赢家，明确操作不能借可选层越级。
2. Q2 的「一柱吃两矢」原在自然语言中成立，机读过线却曾只写“止住一个读条”。现 48 关把路线谓词逐个连接到 `autoPass.anyOf`，Q2 的备选需要同一波次、两个不同原生弹 UID 实际被消去。
3. 初稿 F100 两圈几何和横移安全距离冲突。以旧建议 1.15 世界单位躲第二个半径 1.0 的圈，加角色半径 0.28 后**仍在范围内**。现按该关唯一安全净距 1.50 核查；另拒绝把画布像素当世界半径。Q8 补齐活发射部位、在途截止和正作用要求，躲开弹幕绝不自动发「返核」报告。
4. C5 辅助描边最初有自己的排序，可能亮起与 C3 响应钉不同的目标。现在可操作描边/标签/开窗声绑定 C3 已锁定的同根同部位；只把排序用于旁观装饰/同帧声音取舍。此为契约改正，不声称已做生产触屏验证。

参考账本用 C1 的真实 G0 族与 C2 的一个核心格参数；“负对照允许双付”只在显式突变版本里观测，用来证明单凭 DAG 或“一族一次”不充分，不是生产 bug 报告。帧数/突变数都是脚本样本，不是玩家样本。

## 3 · 仍为红色的生产验收

1. **Q4**：历史归档的“55 道预警、真实扣血 0”不是 V15 修好了的证据。实现后须在同 SHA、同 seed、相同预算下保存站定命中／横移落空／代承／末刻边界对应的实际位移、HP/盾与 `Observation`。只看到箭头、音效、存活不算。
2. **Q5 与 48 关**：低配编组/流程已能列举；自然起号战力分布、实际胜率、托管低配过线、手操抢秒幅度与玩家能否读懂未验证。用同敌同装两臂真机回放；不把同题的六关当成六个独立玩家样本。
3. **生产核销**：Wave 1 当时仅验参考模型；Round 1.5 已针对固定 Codex 2 M4 独立验真实账本、试演及源状态不变（见第5节），这不代表待接入的15人/30格/48关已与生产事务合拢。后续合拢实测任何不一致均不放行。V22 硬切，无旧档迁移补偿票。
4. **双端可用性**：44 CSS px 是设计下限，不是已在手机测得的触控命中率。需在 390×844 / 1280×800 对真实输入、减动、静音、隐藏/回放、音画预算满额与多威胁锁定做生产验收。

## 4 · 原始复跑

从仓库根运行 `node scripts/research/v15-combat/validate-v15-combat-specs.ts`。默认把本次结构化结果与已提交报告逐字节比较；`--json` 仅把重算结果写往 stdout，不篡改输入。应将改判前后的样本一起审阅，不要在不理解差异时直接刷新报告。

附：在同一冻结源码独立复跑 C4 的三臂探针，结果如下（真实施术、真实结算，中间冻结动作，**不是完整对局**）：

~~~text
still	1	79	true	false	76	100
leave	1	79	false	false	100	100
backline	1	79	false	true	100	100
~~~

从左到右：组别、施术刻、结算刻、主角相交、治疗位相交、主角剩余 HP、治疗位剩余 HP。后排已在线、却未被同根扣血；站定主角能扣 24，故不能把 55 次历史预警概括成“所有背刺都没有伤害代码”。C1 的裸卡局部数值正控/反控各 15，不与这一三臂探针累加为胜局。

**Wave 1 原始 C6 stdout（退出码 0，原提交 75d20056）：**

~~~text
V15 Dot 1 | Node v24.24.0 | 120 Hz | proposal gate
C1: 15 guardians / 15 G0 / 105 upgrades (including G30)
C2: 30 form-kit cells; graph 67 vertices / 64 edges / acyclic
C3+C5: 8 exam windows / 8 cue contracts; C4: 48 checkpoints / 15 kings
Bans: 15 guardian + 5 form + 75 joint; 760 question / 4560 floor checks; min 2 tactics, 2 native; Q5 special cases 3
Red team: 16 ledger cases (including broken-ledger positive control), 32 bad specs rejected; report byte-for-byte verified
PASS | design contract only; integrated gameplay and UX not verified
~~~

## 5 · Round 1.5：真实接口与候选配置分闸验收

默认 Node 24 门禁保留 Wave 1 的全部检查，另外按实际 C4 原键连接 10 个世界王模式、15 关主、48 层诊断、200 层深渊表，检查五个完整 HTML 内嵌配置、蓝图独立用例以及失败样本。逐表去掉新加的 `runtimeBinding` 后与 75d20056 的 C1–C5 原件深比，五份一致。

- **配置/参考模型**：固定种子 0x15c65e01，1,200 组/12,000 次断言；8 个房、全部 75 组双禁、不同合法接触与超时、派生输入、同根两族和不同根同刻。逐例摘要 `0e26366c7605a3ff9265a61549a3768a03b2864324ddef3b1a46f810c4932fee`。17 个 R1.5 坏规格分别由预期检查拒绝，另有原 Wave 1 的 32 个坏规格，不把组数当战斗胜率。
- **实物而非参考模型**：显式运行 `--codex2`，在固定 M4 SHA `4a612569ba40081e0611ea85f02bc8b771068287` 的 Git 对象上实跑。15 组定价、26 组真实账本/战报/试演检查，外加另一随机序列（0x61a529d3）的 1,200 组 M4 原生账本/7,200 个结论。包含跨族双序第二次 SPENT、独立根同刻、目标保护跨族与绝对刻溢出拒绝。F150 练习与同档同敌未结算对照同为 7200 刻超时，400 条完整战报中仅一条终态。分项来源/精确导出、复跑命令与仍未接入的消费点见 [M4 审计](R15_CODEX2_SYNC_AUDIT.md)。
- **能证明/不能证明**：文件哈希、稳定排序、拒绝不扣、同档终局与同身份只读展示可以复算。167 条是已具名的测试规格，不是 167 次生产测试；独立沙盘也不替代新规则全套实装后的 48 关真打、手托比较和玩家盲测。

**R1.5 默认门禁 stdout（退出码 0）：**

~~~text
V15 Dot 1 | Node v24.24.0 | 120 Hz | proposal gate
C1: 15 guardians / 15 G0 / 105 upgrades (including G30)
C2: 30 form-kit cells; graph 67 vertices / 64 edges / acyclic
C3+C5: 8 exam windows / 8 cue contracts; C4: 48 checkpoints / 15 kings
Bans: 15 guardian + 5 form + 75 joint; 760 question / 4560 floor checks; min 2 tactics, 2 native; Q5 special cases 3
Red team: 16 ledger cases (including broken-ledger positive control), 32 bad specs rejected; report byte-for-byte verified
Round 1.5: 10 world modes / 15 kings; 200 abyss floors / 48 kit-room + 72 boon-kit cells; 22 ordered diagnosis rules / 74 fixtures
Artifacts: 5 complete embedded tables; 167 proposed test cases; 1200 deterministic groups / 12000 assertions; 17 R1.5 bad inputs rejected
PASS | proposed design; run --codex2 for real pinned M4 API probes; integrated gameplay and UX not verified
~~~

`--json` 再算与报告逐字节相同；`--codex2` 对应的真实探针结果和可提取 F150 原始观察样本另见接口审计。

## 6 · Round 1.6：不让对齐的名词替代缺失的证据

- **同一层，三次取证。** 默认门对本地 C4、R15 的真实楼层、角色、题签、法窗、原生路线、原始键校验；加 `--r16-sources` 用 7 个固定 Git blob 将 48 行逐字段对上 Dot 2 的 U16，并把 12 条 U3 文案、触发证据、去处逐句对回 U3 原件（不是对上编号即放行）。01–08 每类六层，09–12 只是跨层条件；不凭场景拿钱包短缺冒充败因。M4 的丰富专用败因生产者数为零。U6 四臂、两端、30 分钟与预注册阈值仍是规程，参试人数**不可由表格条数推断**。
- **相同报价、不同证据层。** 逐锚独立重算平滑域上限、方案 I 等输入 spread/survival；核对每个径向截点、半开时窗、原语、外圈代价、2 条以上无指定人的备选及真试演三臂同种同输入。真实 **45 场 M4 试演**是 5 层 × 3 臂 × 3 个种子，每锚每臂的 3 个种子在所列终局元组上相同；不代表 45 个独立结果。**858 个**是候选边界配对而非实战。有用的反例：在 F165，G20 可先够到不需优先停下的读条，却因此锁住真正的目标；持票等一下才有价值。F65 首锁主角，楚度只保本人：原排班两档支付为 0；额外假设楚度本人受击的环形测点不计此题过线。另查封印、星道/星印越阶例外、拒绝不耗、同根二次拒与跨相不可退票。
- **机器真的会否决。** 39 项 R16 定向破坏各自须由**预期理由**拒；加源对象比对时另替换一句同义 U3 文案，必须拒绝。重复楼层、挂错资源类、盲测稿冒充实测、改变 G20 永久乘数、补造外圈命中、调换种子、抹掉抢错根的代价、把冲突根降级作有因果的上一击，皆不能绿。旧各轮的负例、字节门与真实 M4 检查保留。

从仓库根目录运行（Node 24，仓库内无依赖安装，无生产写入）：

~~~sh
node scripts/research/v15-combat/validate-v15-combat-specs.ts
node scripts/research/v15-combat/validate-v15-combat-specs.ts --json | cmp - docs/design/v15-combat/c6-redteam-report.json
node scripts/research/v15-combat/validate-v15-combat-specs.ts --r16-sources
node scripts/research/v15-combat/r16-balance-sensitivity.ts --check
node scripts/research/v15-combat/validate-v15-combat-specs.ts --codex2
~~~

默认门禁只读本地文件。后三个带固定源对象的复跑应先备齐 Dot2 `702bb20d14efe0a8a6c676bc67d6c3f6a6a88788`、Codex2 `4a612569ba40081e0611ea85f02bc8b771068287` 及本线 R1.5 `b27da9d301a039604cabcf44ab885f6afb556ddf`；脚本不自行联网取浮动 HEAD。诊断桥的正例、反例、合规后退与边界的局部模型详见 [R16 联表](R16_DIAGNOSIS_U3_U6_ALIGNMENT.md) 与 [五锚点](R16_BALANCE_SENSITIVITY.md)。

**本轮新增 stdout（前述历史门禁仍完整执行）**：

~~~text
Round 1.6: 48 floor keys / 12 U3 templates; 5 paired anchors / 39 bad handoffs rejected
PASS | proposed design; run --codex2 for real pinned M4 API probes; integrated gameplay and UX not verified
PASS 5 anchors / 15 profile pairs / 45 M4 practice fights / 858 paired candidate geometry cells / 19 controls. d73a635910126de6d7e02e8ed9a26fcae5182f2ae9261e9103edff0bc0d7175c
~~~

映射规格内的独立复跑块还接入 R15 的 170 项基准：48 个本题与 192 个有独立凭证的跨题合成正例、80 个拒绝、11 个优先级/措辞分支、9 个来源与末根检查。仅用于验证证据与措辞的对应；正式丰富诊断准入仍为空。真实 M4 F150 的 400 行未产生专业 Q7 原因。归约器不接受把一根改刻重传、外场终局、已见原生受击却无末根、空准入表却配置了读取器等情况冒充有效专业回执。
