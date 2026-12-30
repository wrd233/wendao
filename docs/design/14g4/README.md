# 14G4 · 把横向系统做成可选择的修仙之路

冻结事实基点：**14891402409462bacffde61cc5507634e59dd128**（正式任务书提交 **08931af07b60fa6d83053f03fa3de6587b73e279**，[原任务书](https://github.com/wrd233/wendao/blob/08931af07b60fa6d83053f03fa3de6587b73e279/docs/design/14g/14g4-dot-d.md)）。本交付属于 **dot/14g4-daos-gacha-ecosystem**，只含独立研究、模拟、设计合同与离线试算器；没有生产实现、没有改配置依赖、没有修改其它执行线。

## 给负责决策的人

[**V15 横向养成、抽卡与七大道生态重构合同**](V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md) · [**打开单文件离线试算页**](wendao-ecosystem-sandbox.html)（下载后可直接打开，不联网、不读存档） · [跨线落地分期与验收门](w3-a/HANDOFF.md)

我的优先判断：

1. **先堵真账，不先改全局倍率。** 商册重复跨世首奖（500石/35器魄/1聚财铜秤/420XP），同样300秒外门前台赤血参0、离线1，青瓶聚合漏倍产/上品，炼体实际零成果仍发XP，这些比给每道提高产出更紧急。
2. **两人初缘，不锁死一队。** 普通双人齐备抽数 P50/P99/最黑1%尾均，从默认145/632/756.04降为候选22/51/59.13；首缘A不增稀有度和原出货数。优先A加无奖演练；B长期三次普通大能定轨虽然满阶 P99 降至495，但挤占其它人，暂缓正式实施。
3. **把七道恢复为七种本领。** 常规15分钟原阵/宗T7只32日，商1449日；乙在相同外生进度、主动画像下的专精T7分布67–151日，但常规商仍559日、阵仍437日。全七道七阶均衡5→15→45四口径无逆序；15分钟普通T3最迟24日、T4最迟45日。不把长期毕业做成主线门票。主动共同学额、被动余量、有限首次真证必须分开计。
4. **没必要做万能兑换。** 四个冻结样本测40项资源×4阶段。65→465层净石8h约15.69万→8756万，器魄却96→37；满五星旧宝池后期花约一秒自然石的十连，魄中位68、81.75%超同档8h被动净37。它是单向廉价增发而非已证实无限返石闭环。满阶兑换、双战丹实扣双份、已持唯一器再次扣料是另类误购，应直接拒绝。
5. **保住真正改变行动的机制。** 经脉改变首技能2.900→2.417秒，洞府同十件摆法可从约119到1219气/秒，弟子已亲证的灵脉可以托付收复；关键比较须到真实动作和实得库存。测试中许多更强面板仍输，不替玩家宣称翻盘。

上述均有对应冻结证据。它们不是新版本已经实装的结果、线上商业留存分析或真人胜率。四个画像、候选公允边界和独立外部参考分别写在源报告。

## 研究目录

| 波次 | 研究 / 程序输出 | 主要读数与定位 |
|---|---|---|
| W1-A | [抽卡护道人](w1-a/README.md) · [首礼/策略](w1-a/entry-summary.json) · [三池](w1-a/star-summary.json) · [珍宝](w1-a/treasure-summary.json) · [投料拆账](w1-a/friction-summary.json) | 固定种10,000份每臂；7/14/30日常规低频、首十、保底、各阶、全蛊/窍/铭、洗点与换队 |
| W1-B | [七道原状](w1-b/README.md) · [196阶日历](w1-b/days.csv) · [672探针](w1-b/caps.csv) · [49阶实证](w1-b/exams.csv) · [14场真对照](w1-b/bouts.csv) · [汇总](w1-b/summary.json) | 4画像、真实自然/实证/生效阶位、生产24h负例、消费者是否真的得到破限 |
| W1-C | [阵道丹道](w1-c/README.md) · [阵/田/炉/塔防](w1-c/ledger.json) | 固定材料5×5/6×6实算、作物与火各10,000样本、火候/用药实扣、田与炉冲突 |
| W1-D | [商道与Sink](w1-d/README.md) · [实账](w1-d/summary.json) | 黑市/鬼市每臂10,000，牌局动作耗时模型、锁货与定价、重复胜利与三口长尾槽 |
| W1-E | [宗道脉道](w1-e/SECT_MERIDIAN.md) · [实账](w1-e/summary.json) | RTS实战/托付再战/3分身8h、招募万次×2、五种行气真战、在线细切对照 |
| W1-F | [剑道装备](w1-f.md) · [固定实证](w1-f-evidence.json) | 剑匣真解题、门槛、套装/奇珍/铭纹/词条、同关战斗而非面板 |
| W2-A | [统一40项小时坐标](w2-a/HOUR_MATRIX.md) · [160单元](w2-a/matrix.json) | 65/225/465/651，1/8/32h、纯生产和条件派遣、重复讨伐1/12/30管、真实消耗门 |
| W2-B | [红队与防崩](w2-b/README.md) · [风险总表](w2-b/summary.json) · [石付宝池新增四臂](w2-b/stone-pool.json) | 已证实漏洞与风险、误购/死水/重复劳动、保住的反例；B18分别审空持与全五星 |
| W2-C | [初缘/试演/共修](w2-c/README.md) · [四策略万次对照](w2-c/summary.json) | 默认/智能/候选A/B；全部尾部、来源分配、真实同敌投影双重回放、跨世不改变所有权 |
| W2-D | [候选再平衡与4画像](w2-d/README.md) · [参数及日期](w2-d/proposal.json) · [完整阶日](w2-d/days.csv) · [七桥](w2-d/bridges.json) | 甲只改门槛不解决白送；乙共享学额、首次有穷、自然递减、公平分配与旧档迁移 |
| W2-E | [离线互动台](wendao-ecosystem-sandbox.html) · [操作与复跑](w2-e/README.md) · [实测收据](w2-e/interactions.json) | 概率条件计算/玩家画像/货币健康/红队，内联、源指纹、边界脚本与操作验证 |
| W3-A | [跨线接手](w3-a/HANDOFF.md) · [验收门](w3-a/gates.csv) · [迁移独立核验](w3-a/REVIEW.md) | 各自真实所有者、不能越界修改的共享表、V21迁移、A+B与C分组验收 |
| W3-B | [合同](V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md) · [整套严格复跑](../../../scripts/research/14g4/w3-b/replay.sh) | 合并判断，源数据与未来待做项不混淆，集成复验入口 |

## 复跑：不刷旧预期、不访问真实玩家档

云端环境 Node 24.24.0；仓库自己锁定的 esbuild 0.25.12、Vitest、JSDOM。不安装额外依赖，不需要 tsx。进入此仓库根目录，确认基线是上述 SHA 或其研究交付（生产代码无变化）：

```bash
node --version
npm ci
npm run typecheck
bash scripts/research/14g4/w3-b/replay.sh
```

该脚本用 mktemp 建独立结果目录，打印其位置，保留失败现场；任何非零、字节差异或断言失败立即失败，不用 --write 自动重录。W1-A/W2-C 为每臂10,000份正式 Monte Carlo，W2-B 石付宝池为4臂各10,000个十连，W1-B 比较五份文件，W2-D 比较三份文件；不以少量调试代替正式跑。脚本的 esbuild 包只运行在临时目录而非游戏首屏资产。所有运行以仓库根目录为 cwd。

为区分脚本与辅助模块，下面列出 runner 真实执行的全部 TS 入口（相对 scripts/research/14g4），每项先用如下形式编译，再运行 Node：

```bash
work=$(mktemp -d)
./node_modules/.bin/esbuild "scripts/research/14g4/<入口>" --bundle --platform=node --format=esm --outfile="$work/run.mjs"
node "$work/run.mjs" > "$work/output"
# 普通研究入口：cmp "$work/output" "docs/design/14g4/<预期>"
# w1-b/audit.ts 与 w2-d/rebalance.ts：二者默认内部逐文件比较，stdout是核验摘要。
```

| # | 入口 | Node 参数 | 逐字核对预期（相对 docs/design/14g4） |
|---:|---|---|---|
|1|w1-a/star-study.ts|无|w1-a/star-summary.json|
|2|w1-a/entry-study.ts|无|w1-a/entry-summary.json|
|3|w1-a/treasure-study.ts|无|w1-a/treasure-summary.json|
|4|w1-a/friction-study.ts|无|w1-a/friction-summary.json|
|5|w1-b/audit.ts|无|w1-b/summary.json、bouts.csv、caps.csv、days.csv、exams.csv，内部比较|
|6|w1-c-cave-kiln.ts|无|w1-c/ledger.json|
|7|w1-d/audit.ts|all|w1-d/summary.json|
|8|w1-e/sect-meridian.ts|无|w1-e/summary.json|
|9|w1-f.ts|无|w1-f-evidence.json|
|10|w2-a/hour-matrix.ts|无|w2-a/matrix.json|
|11|w2-b/stone-pool.ts|无|w2-b/stone-pool.json|
|12|w2-b/audit.ts|无|w2-b/summary.json|
|13|w2-c/compare.ts|无|w2-c/summary.json|
|14|w2-d/rebalance.ts|无|w2-d/proposal.json、days.csv、bridges.json，内部比较|
|15|w2-e/generate.ts|无|wendao-ecosystem-sandbox.html|

W2-E 的 Node 验收脚本对上述新生成的 HTML 路径执行内联脚本语法、数据指纹、首屏、Tab键和各面板数字/拒绝/离线访问检查。可直接在已生成最终文件（不改预期）上运行：

```bash
node scripts/research/14g4/w2-e/verify.mjs docs/design/14g4/wendao-ecosystem-sandbox.html
# 如果环境已有可运行的 Chromium，可额外测试实际 file:// 桌面与手机视口；未安装不冒充浏览器通过：
CHROMIUM_BIN=/绝对路径/chromium node scripts/research/14g4/w2-e/verify.mjs docs/design/14g4/wendao-ecosystem-sandbox.html --browser
```

W3-A 亦实跑六个已有底座回归（168项、不是全仓或 V15迁移已通过），runner尾部会实跑同一组：saveEngine、starGuardians、daoMasteryEngine、realmCapEngine、worldBossMetaEngine、reincarnationArtifactEngine。

**合拢 A+B 后的工作方式不同。** 上述严格 runner 首次出现差异便停，完全适用于冻结版。新 SHA 首先应按上表逐入口重编译并保存到独立新目录，即使有第1处差异也要继续逐入口分析其它项（所有退出码、签名不兼容、数组差值都保留）。W1-B/W2-D 两个内部比较入口只允许在独立临时工作树、保全原预期后使用各自首版生成参数 --write 产出新证据再比，不在交付分支覆盖原表。W2-C、W2-B、W2-E读取前序证据组，跨SHA必须先在临时树生成同一个新基线的数据，禁止旧W1+新W2混拼。14G3若再准共同宏观改动，另建一组新SHA结果，不能冒称当前已过集成验收。

## 证据纪律和交付边界

- 此工作实际使用六路 Dot 原生工作者并持续接力；用户优先允许 GPT‑6.3 Astra Persistent/Max，在当前调用不能启动的情况下使用其已授权的 GPT‑6.2 Astra · Max。主控的独立审核、各阶段时间与最终远端SHA由交付回包确认。
- 工作目录允许范围仅 docs/design/14g4/** 与 scripts/research/14g4/**。合并到 codex/14g-integration 是独立后续工作，不在本次分支操作；任何生产修改、推送其它分支或部署均不属于本交付。
- 制作的候选都未改 src，外部事实只在抽卡方案报告中以原链接和查阅日列出；模型固定种子与真实支付、对局反事实不等于实际玩家行为。不能把候选的折合小时、真人耗时假设与历史首通/一次性奖励的峰值当持续现金速率。
