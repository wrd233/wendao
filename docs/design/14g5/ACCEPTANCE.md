# 14G5｜主控验收与独立复跑

本轮研究基线 `14891402409462bacffde61cc5507634e59dd128`；任务书只读 `16ffa8c01428220c970376b94f568203072560a8:docs/design/14g/14g5-dot-c.md`（130行，18,679字节）。14G3、14G4的唯一只读输入依次是 `01baad0bd137049e746b111cd912eb5243067d86`、`d2314518422fb958b5a606eda9936bc9508a5b9f`；都不在本分支变更集内。唯一交付目标为 `wrd233/wendao:dot/14g5-combat-kits-archetypes-design`。签收看最终远端 SHA，不把本地文件、推送权限或未验证的 CI 当作完成。

## 从干净环境复跑

先检出交付分支，在仓库根运行；若缺上游参考对象，按正式任务书第2节仅 fetch 这两条远端只读 ref 和合同分支（不得合并）。Node 24，已锁 npm 依赖；无需装任何新的项目包：

```bash
npm ci
bash scripts/research/14g5/run-all.sh
```

Playwright 的可用本地 Chromium 是**浏览器验收**的前提；已有兼容二进制时可指定：

```bash
WENDAO_CHROMIUM=/absolute/path/to/chromium bash scripts/research/14g5/run-all.sh
```

正式入口**不联网、不推送、不改研究数据**。在唯一临时目录编译每个入口、重新生成输出，再按字节比对；默认失败即非零。每步 exit、毫秒与产物 SHA-256 输出到终端和临时目录 `steps.tsv`，该目录也保留 stdout、stderr、esbuild模块元数据。所有研究比较包括了冻结 SHA 对应的逐行数值，不是只核验文件存在。`--w1` 为快速跑完第一波，不可代替正式全量。Chromium 版本号记入真实回执；跨平台补丁号可不同，其余交互、数据、错误、HTML SHA 等字段必须与冻结浏览器证据一致。HTML是单文件，玩家离线打开它不需 Node/浏览器自动化工具。完整体量的逐帧战斗日志不入Git。

## 完整入口及复算对象

| 入口（`scripts/research/14g5/`） | 重新生成后比较的 `docs/design/14g5/` 文件 | 验证性质 |
|---|---|---|
| `w1-a-guardians.ts`（依赖 `w1-a-ledger.ts`） | `data/w1-a-guardians.json` | 15人×四层、120组相邻断点、60场完整原始战斗 |
| `w1-b.ts` | `w1-b/results.json` | 五兵形、甲乙式、附身/套装/战备丹 |
| `w1-c-enemies.ts`、`w1-c-counterchecks.ts` | `data/w1-c-enemies.json`、`data/w1-c-counterchecks.json` | 十敌/十五王/五世界首领与反例 |
| `w1-d-matrix.ts` 三种执行：默认、`--controls`、`--q4` | `w1-d-battles.csv`、`w1-d-summary.json`、`w1-d-controls.csv`、`w1-d-controls.json`、`w1-d-q4.json` | 冻结V13同资源笛卡尔矩阵、控制臂、Q4真实突袭 |
| `w1-e-pillar-window.ts` | `data/w1-e-pillar-window.json` | 外部对标独立于本作；此处只复验朱雀拆柱事件 |
| `w1-f-budget.ts` | `w1-f-budget.json` | 真实校准、反例与候选有限票据 |
| `w2-a-guardian-kits.ts`（依赖 `w2-a-kits.ts`） | `data/w2-a-guardian-kits.json` | 15套件、105待做节点与15个核心候选模型，非105个实装技能 |
| `w2-b-kits.ts` | `w2-b-kits.json` | 标志性作业的门槛、互克条件与替代 |
| `w2-c-exams.ts` | `data/w2-c-exams.json` | 六百关、塔王及世界首领出题/轮换 |
| `w2-d-tracks.ts` | `data/w2-d-tracks.json` | 15人5主形的四赛道有限就业，无强制额外日常 |
| `w3-a-redteam.ts`（依赖 `w3-a-guardrails.ts`） | `w3-a-redteam.json` | 独立越权/循环/垄断及生产战场负样本、原样输入哈希 |
| `w2-e-build.ts`（真实读取 `w2-e-shell.html`、`w2-e-ui.js`、原始机器数据及 `data/w3-b-cards.json`） | `wendao-combat-archetypes-sandbox.html` | 新生成完整HTML与交付物逐字节一致；C卡为决策者编辑数据，不伪称引擎输出 |
| `w2-e-verify.ts` | `data/w2-e-offline-qa.json` | 解析嵌入JSON、编译内联JS，再运行真实 Chromium file:// 的1280×800与390×844两种视口（移动视口不是真机） |
| 入口收尾 | 临时元数据、文档链接清单、界内文本格式、`npm run typecheck`、`git diff --check` | 检查所有研究TS都实际打入至少一个执行过的bundle；无 src/包管理/A/B/D越线变更 |

## 补充检查与保留的红灯

- [独立 W3-C 证据核稿](w3-c-evidence-audit.md)是作者在正式一键启动后定稿的额外只读交叉检查，不是上表任一研究程序的替身。主控线另行执行文中完整 Node 片段，50组断言通过。复核会读取固定参考、原始 CSV、机器字段、票据与沙盒，不能拿既有汇总计数代替。
- [补充 build / Vitest 与两个纯基线控制](evidence/w3-b-extra-validation.md)：生产构建退出0。全仓 Vitest 发现347个测试文件，首文件91例已有14项失败，随后主动 SIGINT；剩余346个文件没有全量结果。以未改的 V13 单独复核两个例子，分别 98,921ms 对30,000ms、5,153ms 对5,000ms，均超时。其余12项不归因为同一原因。未改断言或延长阈值。正式设计验收不等于全仓回归通过，更不是生产发布许可。

## 封板实跑回执（2026-12-30，Dot 独立云端）

**正式一键全量：exit 0，54/54 步成功。** [每步退出码、耗时、输出角色和 SHA-256](evidence/full-run.tsv)。从一个全新临时目录开始，不拼接前次进程的检查。14个独立入口经仓库 esbuild 打包覆盖全部17个研究 TS 文件；W1-D 单独运行三种模式；18项结果比较（含真实 Chromium 交互回执）。输出为准确检查点，不以耗时作性能对比。各步骤计时加总711,097毫秒，包含当次 typecheck 87,600毫秒；未含独立补充build/Vitest。执行环境 Node v24.24.0。源树 `674da38719df3b6849aa80889c913075cdf021db` 与共同基线一致。

- W1-A/G5 原生相邻断点和完整战斗字节相等；W1-B 79,212ms；W1-C 敌人普查262,096ms；W1-D 主矩阵109,915ms、原生对照59,880ms、Q4补样9,247ms，五份独立CSV/JSON逐字节一致。
- W2 15×7节点、六份作业、600关考题、4赛道、W3红队汇总全部重新执行；引用的上游标识、台账及反例重新校核。HTML重生为268,589B，SHA-256 `ae9c1fd04d6315a376bfcede18a70e4d683b9ce8474e4c0ae40bfb3fe8041c12`。内联JS语法通过。真实 Chromium 158.0.8127.0 两端各132次操作、逐个105个节点、720格对照、0 HTTP/0页面错误；此版本新QA回执甚至原始字节也一致。范围/本地Markdown链接、合并标记和未跟踪文本格式检查通过。
- 预试曾因 Bash 包装函数污染调用方变量而找错 bundle；未把那次退出1计入正式通过。已修复为函数局部变量；以上54步来自修正后同一进程。同一研究脚本的独立复跑与各作者更早的试验不混算。
- 单独 W3-C 文中50组针对性核稿也执行通过；全仓 Vitest 明确保留未绿状态，见上节。设计文档、沙盒、研究脚本可交付，不构成“V15已实装/可发布”声明。
