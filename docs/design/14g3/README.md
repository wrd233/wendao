# 14G3 ｜数值骨架、乘区与多世生命周期

**给总控的决定：先修“报的是哪笔账”，再谈换整套数值。** 同一把主兵，在仓库已付等级、当前可买上限、战斗给满价的等级及历史可读边界各有一个答案；同一关在首推、旧关和首领讨伐也有不同结算。把它们归在一个“战力”数字，既可能暗削老档，又可能给新高重复发奖。

- **读结论**：[V15 宏观合同草案](V15_MACRO_CONTRACT_DRAFT.md)。P0 可先做只读报价和门槛核对；P1 先对候选 I 做影子计算，**不得直接上线裸值**；P2 再决定深渊与器魄产出的取舍。
- **看图和反例**：下载 [单文件离线沙盒](wendao-macro-sandbox.html) 后用浏览器打开，无需本地服务器、不访问游戏存档。选 4-15 看名义墙与实际耗时的区别，再看同画像的旧关回追、新高、满星日；可用键盘操作。
- **查合拢接口和旧档**：[A/B/C/D 责任、真实支付与迁移](W3-B-INTEGRATION.md)。先保 V21 物权与已证战斗保底，再比较重构的收益；没有 B 的真实接口就写未测，不伪造 quote。

本轮研究基线：`14891402409462bacffde61cc5507634e59dd128`，生产 `src` 树 `674da38719df3b6849aa80889c913075cdf021db`。正式任务书只读自 `08931af07b60fa6d83053f03fa3de6587b73e279:docs/design/14g/14g3-dot-c.md`，它**不是开发基线**。分支 `dot/14g3-macro-numerical-blueprint`。这里的封存数字不随未来合拢 SHA 自动更新；远端 SHA 以实际 Git 引用核验，不把 HEAD 写进自己的提交造成自指。

## 先读五条，再选证据

|观察|对设计的含义|
|---|---|
|V13 域 6–12 尾段 105 层的诊断形状与实战入场值不同；最大约 +2.5%。F165 同域入域竹剑能胜，A0 跨境筑基样本却全超时。|先把敌关、角色域、小境、场景及对手种子对齐。域末卸压与换域同槽增长不是一个斜率。|
|同样 +.25 成色的 600 王样本，简装目标 DPS +23.026%，富集档仅 +0.0391%；已通同一关后旧域回追价可到 410.04 倍。|第一笔与最后一笔收敛速度悬殊。为主兵和条件机制分别定预算，旧域例外不得复制到前沿。|
|同档 99→100 灵石/分约 +32%，基础器魄/分反而 −52%。无额外来源时 9 魄周转 48→100 分钟；200→430 合法主兵训练倍率 +60.62%，F601 目标 DPS 仅 +10.29%。|分别报石、魄、合法购权和实际战斗报价。为消除跌速而托底会给 200+ 长驻档增发 3.5 倍基础魄，不能单线决议。|
|600 制的仙阶一用 650，而守关对手生成有入口用旧制 115；在侧证里 601 可提前叫出守关人，但未免费授阶。|以塔制和实际获胜回执定坐标，保留老档已得仙阶。能看见、能开打、已胜不能写成一个状态。|
|满镜旧200胜时 3.000→3.001 秒，路由从24战变成200战。15分钟画像种子17的缓退候选虽缩短二世追平，满星却从65天推到66天。|把旧域速度、新高解法、晶石周转拆开。后者是条件模型，不是已证明的玩家天数，不用局部加速推出全程变快。|

## 阅读地图

|关心的决策|先读|可回查的证据|
|---|---|---|
|1–600／601–800；哪些“墙”真挡住给定装备？|[W1-A 基线](W1-A-CURVE.md) · [W2-B 重校准](W2-B-CURVE.md)|[逐关实值](evidence/w1-a-curve.csv) · [双档真实对局](evidence/w1-a-duels.csv) · [候选逐关](../../../scripts/research/14g3/data/w2-b-curve.csv)|
|正常强化、购买上限、老档及 99→100 钱包|[W1-B 源码](W1-B-WEAPON.md) · [W2-C 方案](W2-C-WEAPON.md)|[实际付款和重读](data/w1-b-weapon.json) · [等石时和魄的选择](data/w2-c-weapon.json)|
|破境、五域披露、道压与仙阶双坐标|[W1-C 门槛和披露](w1-c-realms.md)|[13 组破境、43 个披露节点及预算](data/w1-c-realms.json)|
|两层压缩、归因来源、两种宪法与旧档保护|[W1-D DAG](W1-D-MULTIPLIER-DAG.md) · [W2-A 宪法](W2-A-MULTIPLIER-CONSTITUTION.md)|[40 组来源](data/w1-d-dag.json) · [成对旧/新前沿与旧域战斗](data/w2-a-multipliers.json)|
|轮回、9 神器、仙劫、洞天核／法则／奇点／因果|[W1-E 门槛和入场](W1-E-lifecycle.md) · [W2-D 五世轨迹](W2-D-lifecycle-model.md)|[票晶与九雷](data/w1-e-lifecycle.json) · [策略、种子、未达](data/w2-d-lifecycle.json)|
|外部标杆如何支持或否决选择|[W1-F 分级来源与直链](W1F_EXTERNAL_BENCHMARKS.md)|[本作可复算衔接与计算控制](data/w1f-benchmark-bridges.json)|
|离线交互 / 模型边界|[W2-E 导出说明](W2-E-SANDBOX.md) · [直接打开沙盒](wendao-macro-sandbox.html)|[浏览器双视口](data/w2-e-browser.json) · [独立导出交叉验收](data/w3-d-crosscheck.json)|
|压力样本与接入|[红队机器证据](data/w3-a-redteam.json) · [跨线交接](W3-B-INTEGRATION.md)|[V21 迁移、冻结文件 blob 与接口探针](data/w3-b-interfaces.json)|

## 一条命令重算，不在目标分支上开发

在**含本交付两个研究目录**的本地 clone，先按任务书安装锁定依赖 `npm ci`。需 Node 20+（本次 24）、Git 和本地 npm 依赖；正式运行时不依赖 global tsx、额外 npm 包或远程模型。用于复核 A0 的文档对象必须可读，可先按任务书 `git fetch origin refs/heads/codex/14g-design-contract`，绝不 checkout 它。

**本分支从头验收**（一条 shell 命令，非快速摘要）：

```sh
./node_modules/.bin/esbuild scripts/research/14g3/run-all.ts --bundle --platform=node --format=esm --outfile=/tmp/wendao-14g3-all.mjs && node /tmp/wendao-14g3-all.mjs
```

**未来切相同研究到 A+B 实际合拢提交**：从交付分支运行下式。若远端尚无这个分支，应停止，不拿默认分支冒充。可将 `TARGET` 换成总控已提供并已 fetch 的完整40位 SHA。入口在 /tmp 创建独立 clone，checkout 那个精确 commit，只把 **C 的两处研究目录**作为本地测量夹具放入临时 clone；不复制 14g 正式合同文件，不改当前工作树，不向 A/B 提交或推送。它检查共同祖先、完整 SHA 与干净生产源码；没有共同祖先或出现接口不兼容必须报告，不换成旧数字。

```sh
git fetch origin refs/heads/codex/14g-integration && TARGET=$(git rev-parse FETCH_HEAD) && ./node_modules/.bin/esbuild scripts/research/14g3/run-all.ts --bundle --platform=node --format=esm --outfile=/tmp/wendao-14g3-all.mjs && node /tmp/wendao-14g3-all.mjs --target "$TARGET"
```

同包清单和 lockfile 可复用现有 node_modules；有变则在临时 clone 中执行目标自己的 `npm ci`（此时需可用注册源）。临时代码保留真实 .git 对象，使研究能读原始来源提交、schema、基线与 A0。输出位置在终端打印的 `wendao-14g3-audit-…`；`diff-summary.json` 区分实际 checkout SHA、源码树、参考基线，逐项记退出结果、耗时、原/新 SHA-256、字节与 JSON 数值变化示例，全部新 JSON/CSV/HTML 留于该临时 repo。**同源树**要求封存主产物逐字节等同；**异源树**显示变化而非强行等同。变更非 src 的报告/锁文件也可能影响功能；须结合各自 SHA 和依赖复核。某项失败会标红并继续其他独立入口；不计作通过。旧结果不被新实验覆盖，确认收取后自行清理临时目录。

### 每条入口的单独复跑表

下列每一行都是相同一条模式，不省略昂贵的真实战斗：在仓库根先设 `RUN=/tmp/wendao-14g3-all.mjs`，按上文编译一次总入口，再执行 `node "$RUN" --only 入口名`。多个入口可用逗号相连。每个入口单独用锁定 esbuild 以 `--bundle --platform=node --format=esm` 编译，工作目录都在隔离 clone，专题报告同时保留不经总入口的原始命令。不同源码必须跑全套，不能用 --only 偷换完整比较。

|传入 `--only` 的入口|运行模式与断言|
|---|---|
|w1-a-curve|`--write` 重打 800 关各两档共 1,600 场；核 CSV、双档、两份摘要；`W1_A_JOBS=1..4` 只改变并发不减少对局|
|w1-b-weapon|执行真交易、差一石拒绝、V21 重读、四种等级口径；JSON 比对|
|w1-c-realms|境界/五域披露、差一门槛、道压、仙阶入口；JSON 比对|
|w1-d-dag|DAG、双预算边界、目标与真战；JSON 比对|
|w1-e-lifecycle|四印、9神器、九雷、上界结算；JSON 比对|
|w1f-benchmark-bridges|项目口径与外部研究的数学控制；JSON 比对（不把外网现状当可复写基线）|
|w2-a-multipliers|I/II 有界性、排重、同装配的裸案及保护/无保护对照；JSON 比对|
|w2-b-curve|`--write` 九组旋钮与88对／176场真实引擎战；CSV + JSON 比对，不用 --quick|
|w2-c-weapon|431 个等级、十级锚、买入与破境竞争、器魄；JSON 比对|
|w2-d-lifecycle|五世／飞升、3 个画像、种子、拒绝样本，钱包守恒；JSON 比对|
|w2-e-sandbox|从当前来源重生成 `--write` 后 `--check`，单独抽取所有可执行 script 交 `node --check`，与封存 HTML 比对|
|w3-a-redteam|零投入、低频、普通、极端合成与老档；保留失败及反向退化；JSON 比对|
|w3-b-interfaces|真支付、拒付、旧档往返与两把同种竹剑；没有真实 B quote 要标记，不能伪造|
|w3-d-sandbox-audit|独立读取 HTML，不导入 W2-E 序列化器；跨模型、拒绝样本与页面数据的数值检查；JSON 比对|

可选 DOM 验收在已有受信 Chromium 的机器上 `CHROMIUM_PATH=/实际路径/chromium node "$RUN" --only w2-e-sandbox,w3-d-sandbox-audit --browser`；若用 Playwright 自带已安装的 Chromium，可省路径。导出语法、静态交叉验收不用浏览器。操作系统/浏览器版本会记进可选日志，不强求不同浏览器的版本字符串相等。仓库级准入还需 `npm run typecheck` 与 `git diff --check 14891402409462bacffde61cc5507634e59dd128 HEAD`、核对提交白名单；额外 build/Vitest 单列，不能替代研究入口。

## 人员与边界

仅 Dot 云端，实际主力：**6 位 Dot 原生 GPT‑6.2 Astra，Ultra（当时的最高推理档）**。GPT‑6.3 Astra Persistent 实际启动时被账户拒绝，未计作参与者。Wave 1 六个独立专题；槽位释放后续派 W2-A…E、W3 红队/接口/独立页面审查/本总控。主控独立复核冻结任务书、生产树、抽样数、证据来源与最终远端提交。无本地推理，无 Work/Codex 替代任务。

**仍须复验**：A 的真实交易与在线/离线等待，B 的同装原队×换队报价和真战，D 的副玩法分布和钱包替代收益；自然 1 分钟到 30 天游玩、真实装置体验、留存和完整跨版本迁移没有在本轮伪装成已接受。只交研究，不触生产源码、A/B/D 目录、不合并/部署。

**六条原生流水实际分工**：A 槽 W1-A（关卡）→ W2-B（曲线）；B 槽 W1-B（装备）→ W2-C（主兵）→ W3-A（红队）；C 槽 W1-C（境界）→ W3-B（跨线）；D 槽 W1-D（DAG）→ W2-A（乘区）；E 槽 W1-E（终局）→ W2-D（多世）→ W3-C（本合同/复跑）；F 槽 W1-F（竞品）→ W2-E（页面）→ W3-D（独立消费者检查）。W3-D 没有另计第七位子代理：独立的是导出读取/对照路径，总控另从另一执行路径抽查。可查 [组合红队](W3-A-REDTEAM.md) 与 [沙盒独立审计](W3-D-SANDBOX-AUDIT.md) 的负样本和定义。[独立复跑收据](ACCEPTANCE.md) 记录各入口的退出状态。

**验收状态**：正式一键 14/14 入口退出0，18/18 文件字节一致；类型检查、生产构建、离线 HTML 与浏览器复核通过。额外全仓 Vitest 观察到28项失败后主动中止，不能声称回归全绿；纯 V13 子集复现一项原限时失败、另一项隔离通过。[原始口径、失败列表及复跑方式](ACCEPTANCE.md)。
