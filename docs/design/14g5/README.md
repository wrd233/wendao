# 14G5 · Dot C ｜战斗机制与流派生态：15 分钟拍板

| 卡号 | 决策命题 | V13 实测痛点 | 竞品解法参考 | 方案 A（保守/快落地） | 方案 B（重构） | 推荐项 | 改动影响面 |
|---|---|---|---|---|---|---|---|
| C1 | 先修战报与卡面，还是重定角色价格？ | 105 条具名节点中 29 条无对应专属动作、2 条只写标记；F606 同一武庸从二窍 3222 刻胜变三窍 3600 刻超时。 | 罗万的能量瓶看首招抢没抢到，不看永久平均攻击。 | ☐ A：先把“已触发、仅加数、未兑现”写清；快，暂不改变胜负。 | ☐ B：同时重做参考战报价；能释放被抹平的动作，但可能削弱满配旧档。 | 选 A；B 只作影子报价，保留胜转败对照。 | starGuardians.ts、guardians.ts、towerFusion.ts、domainBudget.ts、战报 |
| C2 | 第一套可抄作业，必须抽齐两张毕业卡吗？ | F45 的 30 局均 61 刻结束、没等到护道人首大；14G4 默认双目标齐备已要中位 145 抽、P99 为 632 抽。 | 狮子本来就能保命，专武 +20 只是多等一秒救援。 | ☐ A：基础主兵/裸卡先给可观察解法，降低试错成本；要维护隔离的同敌试演，借阵不能代替实装。 | ☐ B：把关键解锁放在满蛊九窍；后期目标鲜明，但早期卡关只剩等材料。 | 选 A。试演不发货、不把收卡天数写成毕业天数。 | starGuardians/engine.ts、realmCapEngine.ts、试演与经济结算隔离 |
| C3 | 流派比较的是能不能过，还是哪一拍更值得？ | 同资源主矩阵 846/864 胜，144 个六队对照块中没有一块只剩唯一赢家，却有六套各自拿到最速。 | 绿沙罩依靠站位把敌人送入范围；妮姬清杂开大与单王留大不是同一解。 | ☐ A：只发布同预算实测阵容与时间表；快，但卡关玩家仍要自己猜换谁。 | ☐ B：做六本含门槛、时序、替补和死穴的作业；更易照抄，但需六套同价留出对照。 | 选 B；禁把克制评分当 V15 胜率。 | combatForm.ts、forms.ts、daoAspect.ts、战前阵容与复盘 |
| C4 | 硬墙继续考同一种护甲，还是轮换八类问题？ | 36 道普通硬墙均满定力 32、承伤 ×0.65、首震地 tick 168；不同域的王技仍有差异，并非逐帧相同。 | 启程的地形、站位格改变可命中对象；不是每张地图加同一数值门槛。 | ☐ A：保留关位，只改预告与推荐；风险低但连续重复考题仍在。 | ☐ B：保留 600 关和 48 个关口，轮换八题、3 位旧王客座；解法更丰富，但须逐域复查旧档回放。 | 选 B 分批灰测；客座不增三份首杀奖。 | grandTowerContract.ts、towerEcology.ts、towerBestiary.ts、encounters.ts、phases.ts |
| C5 | 五王按统一输出排行，还是区分存活、答题、真杀？ | 朱雀弱档三种子托管全活满 75 秒却零拆柱、零碎管；受控档托管又比读柱路线早 396 刻首断。 | 妮姬拦截区分破部件与及时打断；拆更多不总是正确。 | ☐ A：沿用碎管/斩杀，另显示真实机制事件；成本低，不能比较窗口精通。 | ☐ B：保留原结算，按五王分“及格/精通”，同 ID、同模式才比；新增验票成本。 | 选 B；允许托管过线，不造手动专属伤害。 | worldBossArena.ts、playerLoopContract.ts、worldBossMetaEngine.ts、首领战报 |
| C6 | 给替补四种工作，要不要同时加四份日课？ | F29 心魔前沿/重打 16 局中 0 次斩魔；“上过场”不等于有贡献。现有无神器基础票上限 6，满票时间不会继续入库。 | 种族塔换可用名单，梦境换评分目标，迷宫换局内资源；不照搬多套氪养。 | ☐ A：四份成绩单挂回已有入口，不增货币与补签；曝光较弱，须清楚区分各项成绩。 | ☐ B：每赛道设独立带奖榜和每日首胜；曝光更高，但多一套催勤与财务负担。 | 选 A；候选 15×5 是待证岗位，不宣称没有仓管。 | heartDemonEngine.ts、towerBoons.ts、worldBossMetaEngine.ts、14G6 减负接口 |
| C7 | 保留有限机制收益，怎样防永动及老档吃亏？ | 星宿星移同包三次只受理一次；受控 65 能时 8/9 窍分别生 1/2 棋盘，64 能时九窍只生 1。 | 魅魔的连续控与卢克雷蒂亚的献祭可成体系；无限续控、献祭刷数恰是不要移植的部分。 | ☐ A：沿用各自冷却；接线少，但多来源同时触发会漏记或重复收费。 | ☐ B：同根一票、同族恢复、子事件不回灌；能阻止永动，但需逐 UID/模式重验旧权益。 | 选 B 仅影子实测；未发生的动作不折成常驻攻击。 | exchange.ts、guardians.ts、daoAspect.ts、artifactCombat.ts、domainBudget.ts、旧档读写 |
| C8 | 现在上线，还是让反例决定逐步放行？ | 同队噬界鲲蛊 20→30 在种 17 败转胜、种 42 胜转败；F293 的 55 道背刺预警在该预算下 0 次扣主角红血。 | 妮姬的爆裂阶段与真正打中的部位分账；亮图标不能代替动作结果。 | ☐ A：先上观测与无奖练习，再按原语、题型分批；慢，但可撤回并留存失败样本。 | ☐ B：一次替换全部战斗；统一感强，但定价、旧存档与低练度可能一起失真。 | 选 A。任一强制题缺低价真解、旧权益下降或循环无上限，该项不放行。 | A/B 合拢 SHA 重跑、旧存档回放、幂等结算、离线练习、负责人验收 |

以上是**待你选择**的八项，不代表已批准。A/B 的推荐是设计建议；保留不选也能阅读。卡片唯一内容源 [C1–C8 JSON](data/w3-b-cards.json)，实测证据 C1/7 看 [W1-A](data/w1-a-guardians.json) 与 [W1-F](w1-f-budget.json)，C2 看 [W1-A](data/w1-a-guardians.json) 与 [培养成本](w2-b-kits.json)，C3/8 看 [864局](w1-d-battles.csv) 与 [背刺留出](w1-d-q4.json)，C4 看 [600次开场/48个关口](data/w1-c-enemies.json)，C5 看 [朱雀18局](data/w1-e-pillar-window.json)，C6 看 [心魔16局/票券](data/w2-d-tracks.json)；外部原型的直链/日期在 [W1-E](w1-e-benchmarks.md)。

**交付入口：** [打开离线图谱 HTML](wendao-combat-archetypes-sandbox.html)（下载后本地打开，不需服务器） · [V15 战斗机制与生态合同](V15_COMBAT_KITS_AND_ECOLOGY_CONTRACT.md) · [六本流派作业](w2-b-playbook.md) · [复跑与验收](ACCEPTANCE.md)。读者有 15 分钟：先看八卡，打开沙盒分别选一次“我有的流派”和“卡住的考题”，最后看合同末尾哪些仍未通过上线门槛。

## 最值得改变决策的 5 个事实

1. **护道人并非全是贴纸，但不是一百多次质变。** 105 条具名养成：28 对应核心描述，43 部分吻合，29 未找到对应本级专属动作，2 只写无消费者标记，2 仅改幅度，1 把基础能力写成解锁。27 类定向场景不是自然触发率。受控致命单击下，龙公蛊30可保本人且恢复，白凝冰蛊30从尚余血过阈值会起 480 刻保护，却不能从该次直接归零中获救；两者不能都写作“无条件锁血”。[逐人机读](data/w1-a-guardians.json)。
2. **同家底测到的是竞速分化，不是非抽谁不可。** 864 个预算配平 V13 对局，846 胜/18 败；4 套各 144/144。144 个六队块没有一块只一队能过，六套都拿过最速（27/40/10/6/33/28 块）。同套对噬界鲲 20→30 蛊：种17由败转胜，种42由胜转败。[主表](w1-d-battles.csv) · [对照](w1-d-controls.json)。**probe:T1–T6 是 V13 探针，不是六本 K 作业；track:T1–T4 是赛道。**
3. **花钱能让这场变慢，按键也并非总是更快。** 同 UID、F606、木剑 Lv30，武庸二窍 3222 刻胜，三窍 3600 刻超时。三窍同快照换成固定按键可 3540 刻胜；F601 另一档相同策略却更慢。[实际预算/按键](w1-f-budget.json)。换输入同时改变位置和能量，不能都归因“首大提前”。
4. **要轮换的是考题，不只是换王立绘。** 36 个普通硬墙同为 32 定力、满定 ×0.65、首震地 168 tick；跨域王的独特招式与相位仍不同。反过来，特殊首领的炉壳、骨魂、三柱、星核、两相都已有真实消费者。三种子朱雀弱档托管均 75 秒存活却 0 柱/0 管，受控档托管比指定手动路线还早 396 刻止涅槃。[关卡/王](data/w1-c-enemies.json) · [获得与未获得的专属结果](data/w1-e-pillar-window.json)。
5. **买同套装并不等于同兵形吃到同一动作。** 同一九幽四件，御剑实测 156 条蚀骨，千蛊 0；千蛊仍可能触发毒巢，不能因此说“整套都没用”。兵形/甲乙、七道、套装二四件、药/经脉和护道人协作要按动作/根/目标逐一对账。[W1-B 全表](w1-b/results.json)。

## 给总控、战斗作者和数值作者的导航

|波次|看什么|交付与界限|
|---|---|---|
|W1-A / B|15 人实装文案对照；5 主形 10 式 × 七道与丹装|[15×4 体检](W1-A-GUARDIAN-AUDIT.md)；[兵形协同/反例](w1-b/README.md)。同价、同面板、相邻节点和窗口实验分开。|
|W1-C / D|10 原型、15 王、5 首领与真实分化度|[敌方审计](w1-c-enemy-audit.md)；[864 局主表、90+180 对照及 24 留出](w1-d-matrix.md)。含旗标反事实，不合计为独立玩家。|
|W1-E / F|竞品哪些可学，哪些不可照搬；机制价值会否被反算抹平|[15 个具名案例](w1-e-benchmarks.md)；[生产快照和候选动作界线](w1-f-budget.md)。|
|W2-A / B|15 位逐人 7 节点、每人两个可见断点；6 套同价作业与死穴|[15 人总表](W2-A-GUARDIAN-KITS.md)；[阵容、最低门槛、替补、技能与开销](w2-b-playbook.md)。14G4 的抽取预算不等于可达双 G20。|
|W2-C / D|600 关保持原编号，八题 48 关；15×5 主/副职和四赛道|[出题表](w2-c-exam-constitution.md)；[四赛道工作图](w2-d-tracks.md)。末端三位客座不发新首奖，轮换不造每日新债。|
|W2-E|离线筛选 V13/候选，点格看真实分母，决策可撤回|[HTML](wendao-combat-archetypes-sandbox.html)；[实际桌面/触屏 QA](data/w2-e-offline-qa.json)。模拟屏幕不是自然用户访测。|
|W3-A / B / C|试图制造永控/特定卡霸权/假早熟/旧档损失，逐项结论复核|[红队](w3-a-redteam.md)；[本轮合同](V15_COMBAT_KITS_AND_ECOLOGY_CONTRACT.md)；[独立机器证据核稿](w3-c-evidence-audit.md)。|

**候选作业速记。** K1 青风合潮（聚进束线，怕分散/定桩）；K2 星枢截命（先递球再截读条，怕不可断）；K3 一剑裂壳（真破壳才收斩，怕小怪四散）；K4 归元借命（留命接救援，怕硬计时无致命）；K5 瘟鼎留痕（主角毒场持续，怕净化换相/远部件）；K6 镜天还锋（截真实来弹回送，怕无弹孤王）。正反 6×8 分值是候选标签，不是胜率。T1 过墙、T2 五王答题、T3 心魔救险、T4 塔签/深渊变阵只复用已有入口；15×5 表含 15 主职和 15 副职，并非 75 个全适配。

**仍留红。** 联合禁 1 人+1 形，75 组中 2 组缺 Q5；无专属卡的真正低价过线须在合拢树补证。V13 有反向升级局，V15 尚无真实候选原生胜率。没有自然首14天全部毕业、真实60日达成、真实玩家读懂率或全旧档无损证明。有限票据反例修复、HTML 验收和脚本全重跑均不等于游戏发布授权。

## 复跑与检验（仓库根，Node 24，零新增项目依赖）

游戏共同基线 14891402409462bacffde61cc5507634e59dd128；任务书 16ffa8c01428220c970376b94f568203072560a8；只读 14G3=01baad0bd137049e746b111cd912eb5243067d86，14G4=d2314518422fb958b5a606eda9936bc9508a5b9f。远端分支仅 dot/14g5-combat-kits-archetypes-design。验证时使用带交付研究文件的工作树；**不要先 checkout 成仅 V13 生产树再找本轮脚本**。若只作本地复验而 Git 对象缺失，先正常 fetch 14G3、14G4 的只读分支。各 CSV/JSON/HTML 不依赖远端服务。不要在验证中提交生成的 bundle，或把临时位相/研究快照写回玩家档。

```sh
npm ci
npm run typecheck
git diff --check
bash scripts/research/14g5/run-all.sh
```

没有自带浏览器但已有兼容 Chromium 时，为上一命令设置 WENDAO_CHROMIUM 为它的可执行文件绝对路径。完整一键脚本包含真实入口及浏览器检查；逐项解释执行顺序如下，可在仓库根用 Bash 实际复算单项（使用系统临时目录）。[验收日志与每项结论](ACCEPTANCE.md)独立区分本轮正式门与补充项目测试。

```bash
set -euo pipefail
D=docs/design/14g5
S=scripts/research/14g5
T=$(mktemp -d)
build() {
  ./node_modules/.bin/esbuild "$S/$1.ts" --bundle --platform=node --target=node24 --format=cjs "--outfile=$T/$1.cjs"
}
one() {
  build "$1"
  node "$T/$1.cjs" > "$T/$1.json"
  cmp "$T/$1.json" "$D/$2"
}
# Wave 1：真实入口；其中部分为受控机制夹具，见逐项文档。
one w1-a-guardians data/w1-a-guardians.json
one w1-b w1-b/results.json
one w1-c-enemies data/w1-c-enemies.json
one w1-c-counterchecks data/w1-c-counterchecks.json
build w1-d-matrix
mkdir "$T/matrix"
node "$T/w1-d-matrix.cjs" "--out=$T/matrix"
node "$T/w1-d-matrix.cjs" --controls "--out=$T/matrix"
node "$T/w1-d-matrix.cjs" --q4 "--out=$T/matrix"
for f in w1-d-battles.csv w1-d-summary.json w1-d-controls.csv w1-d-controls.json w1-d-q4.json; do cmp "$T/matrix/$f" "$D/$f"; done
one w1-e-pillar-window data/w1-e-pillar-window.json
one w1-f-budget w1-f-budget.json
# Wave 2：真实成本/负控与候选；不得用此处相性模型冒称实装胜率。
one w2-a-guardian-kits data/w2-a-guardian-kits.json
one w2-b-kits w2-b-kits.json
one w2-c-exams data/w2-c-exams.json
one w2-d-tracks data/w2-d-tracks.json
# Wave 3：独立红队；读取已 fetch 的 14G3 与 14G4 原始对象。
one w3-a-redteam w3-a-redteam.json
# 离线 HTML 原样重建，再过内联 JS 语法/实际浏览器交互检查。
build w2-e-build
node "$T/w2-e-build.cjs" > "$T/sandbox.html"
cmp "$T/sandbox.html" "$D/wendao-combat-archetypes-sandbox.html"
build w2-e-verify
node "$T/w2-e-verify.cjs" > "$T/browser-qa.json"
```

**输入文件而非漏跑入口：** w1-a-ledger.ts、w2-a-kits.ts、w3-a-guardrails.ts 分别随 W1-A、W2-A/W2-D、W3-A 一起编译执行；w2-e-shell.html / w2-e-ui.js 由 HTML 构建、内联语法和真实 Chromium 测试共同消费。W3-C 的 [逐证据复核](w3-c-evidence-audit.md)另提供可直接重跑的只读命令。切换未来 A-only/B-only/A+B 时，保持组别、UID、mode、seed、输入与依赖一致，对照新增输出并保留真正差异；不得为追求 cmp 成功而覆盖 V13 原表。最终复现看 [ACCEPTANCE](ACCEPTANCE.md)，不是“文件存在即验收”。

**执行责任。** 实际先请求 Dot 原生 GPT‑6.3 Astra / Persistent，本账户运行时报该模型不支持，未产出该模型结果。六位实际承担 W1-A 至 F 的 Dot 原生子代理均为 **GPT‑6.2 Astra / Ultra（该模型最高推理档）**。空槽滚动：A→W2-A/全量验收，B→W2-B，C→W2-C/W3-C 独立证据复核，D→W3-A 红队，E→W2-D/W3-B 总控合同，F→W2-E 离线图谱/双视口验收；主控另行核对来源、体量、部分复跑、白名单及交付 SHA。未用本地模型、未另开 Work/Codex 任务。此说明是开发波次，不是六次独立玩家试验。
