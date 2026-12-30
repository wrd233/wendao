# 14G2 复跑手册

[回交接入口](README.md) · [本次实测与异常](evidence.md) · [测试现场](validation.md)

下列命令是给接手者的操作顺序。完成情况以[任务清单](HANDOFF.md)为准。一组命令能运行哪些实验，与交接前实际跑完哪些实验，是两个问题。

## 1. 找准工作树与任务对象

在已有的 `wrd233/wendao` 克隆中检查。若用新机器，先正常克隆 [wrd233/wendao](https://github.com/wrd233/wendao) 的完整历史。工作树外另建专用证据目录。以下使用 Bash，同一段复跑尽量留在同一个 shell 中。

```bash
BASE=14891402409462bacffde61cc5507634e59dd128
TASK=baa0b1e8a85e149307f45a6b66ad867b2556de3b
BRANCH=codex/14g2-combat-budget-builds
git remote get-url origin
git remote get-url --push origin
git worktree list
git status --short --branch
git branch --list "$BRANCH"
git fetch origin "refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
git fetch origin refs/heads/codex/14g-design-contract
git show FETCH_HEAD:docs/design/14g/14g2-codex-b.md
git cat-file -e "$TASK^{commit}"
git cat-file -e "$BASE^{commit}"
git ls-tree -r --name-only "$TASK" -- docs/design/14g
git merge-base --is-ancestor "$BASE" "origin/$BRANCH"
git log --oneline "$BASE..origin/$BRANCH"
```

- 原机器查找末级目录 `wendao-14g2`，核实已检出的分支，在该工作树继续。若本地有不同提交，先看 `git log --left-right --oneline "HEAD...origin/$BRANCH"` 与 `git status --porcelain=v1 -uall`。仅在干净、确认同一任务、仅落后时于 B 树执行 `git merge --ff-only "origin/$BRANCH"`。主树属于并行工作，不在主树切分支。
- 新机器尚无本地分支、目录空缺时，执行 `git worktree add -b "$BRANCH" ../wendao-14g2 "origin/$BRANCH"`，然后 `cd ../wendao-14g2`。本地分支已存在且未检出时，核对提交后可直接 `git worktree add ../wendao-14g2 "$BRANCH"`。**从远端交接分支续做**，不要再从 1489140 建一条同名空线。
- 任务书分支如有移动，完整要求仍按固定 TASK 读取。完成开发前已读这六份原件。接手者可按下方方法在输出目录复原，禁止把资料分支合到源码树。若历史为浅克隆，先取齐缺失的 Git 对象。
- `git rev-parse HEAD` 应指向包含本文的交接提交或其后继。用 `git log -1 --format=%H -- docs/design/14g2/HANDOFF.md` 定位最近的交接文档修改。初次交接的代码提交见[交接单](HANDOFF.md)。

```bash
test "$(git branch --show-current)" = "$BRANCH" || exit 1
git merge-base --is-ancestor "$BASE" HEAD || exit 1
git status -sb --untracked-files=all
git diff --check "$BASE" HEAD
git diff --name-status "$BASE" HEAD
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then
  export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
fi
node --version
node -e "if (process.versions.node.split('.')[0] !== '24') process.exit(1)" || exit 1
R=scripts/research/14g2
OUT=$(mktemp -d "../14g2-recheck-$(git rev-parse --short HEAD)-XXXXXX")
OUT=$(cd "$OUT" && pwd)
echo "$OUT"
git rev-parse HEAD > "$OUT/source-commit.txt"
git archive "$TASK" docs/design/14g | tar -xf - -C "$OUT"
ls "$OUT/docs/design/14g"
npm ci
```

`npm ci` 仅在自己的隔离工作树准备依赖时执行。无需另改 lockfile。上次用 Node 24.19.0、Darwin x64。仓库 [AGENTS.md](../../../AGENTS.md) 和任务书都要求检查。测试期间不要并发重仿真。`PLAYWRIGHT_BROWSERS_PATH` 如指到自定义目录，安装与运行须一致。缺本地 Chromium 才需用随仓 Playwright 安装。上次原机器用工作树外 `../14g2-evidence/pw`。

## 2. 先固定 V13，自然档和同档分开跑

```bash
unset PULLS EXPERT HOLD SWEEP RAID A0_CASH
node "$R/run.mjs" v13 natural "$OUT"
node "$R/run.mjs" v13 replay "$OUT"
node "$R/run.mjs" v13 fixed "$OUT"
node "$R/compare.mjs" "$OUT"
A0_CASH=1 node "$R/run.mjs" v13 replay "$OUT"
node "$R/run.mjs" v13 candidates "$OUT"
node "$R/run.mjs" v13 control "$OUT"
node "$R/run.mjs" current benchmark "$OUT"
```

每条成功后再继续。中断时看对应文件及行数，尤其检查最后的断言。输出同名会覆盖，另起版本请另开 OUT。`A0_CASH=1` 是可选的单因素诊断，输出加 `cash-only-`，正常对照不需改钱。

| 入口 | 数据来源和产物 | 核对点 |
|---|---|---|
| [run.mjs](../../../scripts/research/14g2/run.mjs) | TypeScript AST 从 BASE 的 `v13IdlePacingSim.ts` 与 `balanceAudit.test.ts` 提取声明，省去 CLI、测试注册。esbuild 内存打包 | v13 臂按 `git diff --name-only BASE -- src` 将已改的源码从基线对象读回。其余读当前盘。夹具来自 BASE，实验工具来自交接分支。不能把含无关改动的工作树当成纯 V13 |
| [natural.ts](../../../scripts/research/14g2/natural.ts) | 默认 `Run(false)`、请星种子 13，依次推进到 5、15、30、60、120 分钟。`v13-ordinary-13.json` 与五份分钟快照 | `lab.start()` 默认取 `v13-ordinary-13-120.json`，current 复战也读这份。仅重新跑 current natural 无法生成同档入口 |
| [replay.ts](../../../scripts/research/14g2/replay.ts) | 逐级走 `applyGrowth`，每级测筑基、再从同一购买状态逐秒等条件，实际渡劫至金丹。`*-stage165.json` 每臂 152 场，CSV 为 A0 对应 120 场 | 保持 164 已通、三星 60 和筑基起点。等待只算条件具备前的时长。`*-crossed.json` 仅为 60 级渡劫后 |
| [fixed.ts](../../../scripts/research/14g2/fixed.ts) | `kit(d,true)`，每个关位把当世、历世和心魔前沿一起置为关号减一。`*-fixed.json` 35 组，每组 4 战 | 低档、提升十级后的完整投影、在低档快照只加一半或全部名义攻击。后两种只改主角和护道人攻击。预设等级不作真实扣款证明 |
| [compare.mjs](../../../scripts/research/14g2/compare.mjs) | 从固定 TASK 读 CSV、HTML，校验原件和 120 行关键列。`baseline-delta.json` 含剩余列差及 140 个预设对照差异 | 脚本允许非关键列差异。必须逐项读，详见[基线](baseline.md) |
| [candidates.ts](../../../scripts/research/14g2/candidates.ts) | `v13-candidates.json` | 研究选型用的重放，与实装的 current 分开看。只对 v13 运行 |
| [control.ts](../../../scripts/research/14g2/control.ts) 与 [benchmark.ts](../../../scripts/research/14g2/benchmark.ts) | `v13-setup-pair-benchmark.json`、`current-quotes.json`、`current-quote-benchmark.json` | 冷 16，热 320。清理的是参考战缓存。两次入阵对一份前后报价。只测查询，不含购买和模块加载。控制组与试验组在相同机器空闲时顺序运行 |

## 3. 两版逐项复战，最后单独跑新档

```bash
(
  set -e
  for version in v13 current; do
    if [ "$version" = current ]; then
      node "$R/run.mjs" current replay "$OUT"
      node "$R/run.mjs" current fixed "$OUT"
    fi
    node "$R/run.mjs" "$version" frontiers "$OUT"
    node "$R/run.mjs" "$version" tactics "$OUT"
    node "$R/run.mjs" "$version" stress "$OUT"
    RAID=7 node "$R/run.mjs" "$version" boss "$OUT"
    node "$R/run.mjs" "$version" pressure "$OUT" > "$OUT/$version-pressure.log" 2>&1
    node "$R/run.mjs" "$version" bounds "$OUT" > "$OUT/$version-bounds.log" 2>&1
  done
  node "$R/timing.mjs" "$OUT"
  node "$R/run.mjs" current natural "$OUT"
  EXPERT=1 node "$R/run.mjs" v13 natural "$OUT"
  EXPERT=1 node "$R/run.mjs" current natural "$OUT"
)
```

若想先定位交接时的中断点，在第 2 节后单独执行 `node "$R/run.mjs" current pressure "$OUT"` 和 `node "$R/run.mjs" current bounds "$OUT"` 即可。两者独立，耗时长。若已跑完，循环内相应项可略过。

| 入口 | 应看哪些数据 | 边界 |
|---|---|---|
| [frontiers.ts](../../../scripts/research/14g2/frontiers.ts) | `rows` 为独立试阵，`route` 为用未升级首个胜阵推进并经 Store 确认首通的路线，`denied` 为入口阻挡，`overnight` 为失败后离线 8h 与蓄势支线 | 从 V13 的 5、15、30、60 分钟重新出发。每站重开，最多前进六站。仅 route 入账。过夜后用正式补丁。不能视为持续连闯或最新自然档 |
| [tactics.ts](../../../scripts/research/14g2/tactics.ts) | `*-tactics-builds.json` 分 `pairs`、`scenes`、`steps`、`survival`，分别 80、72、7、32 行 | pairs 沿用 164 前沿。scenes 每关单设前沿。50、59 回调等级，60 以上真实购买。后续新增的追踪字段需复跑 |
| [stress.ts](../../../scripts/research/14g2/stress.ts) | `*-stress.json` 共 105 条，8 组 A–D，砧、回追、高阶、跨域、生存与满配 | 含构造极限和越过解锁条件的直接入场。只验证数值和战斗边界 |
| [boss.ts](../../../scripts/research/14g2/boss.ts) | `*-boss-7.json` 每臂 20 条，手操带 `v13-tape-7-*.json`。无钟，每臂每场再无探针回放并断言一致 | 同一 OUT 先 V13 后 current。手操由 pilot 生成。逐帧输入复用，不能当成真人或旧版签名跨版本兼容测试 |
| [pressure.ts](../../../scripts/research/14g2/pressure.ts) | `*-pressure.json`，域 2、4、6、8、10、11、12。每域依次传 `(false,false)`、`(true,false)`、`(true,true)` 给原 testPressure | 看原函数口径。断言首列胜数 <10、末列 ≥25。中列单独复核。仅有控制台几行不代表完成 |
| [bounds.ts](../../../scripts/research/14g2/bounds.ts) | `*-bounds-main.json` 的 borders 为 608 条，1–600 加 601/615/650/651/700/850/901/1250。rows 是各域 6、14、15、16、50 位及八个深渊点，共 68 场 | 逐条看关号、角色、HP、攻击、首发怪总血、预算和实战结果。静态遍历没有逐关实打 600 次 |
| [timing.mjs](../../../scripts/research/14g2/timing.mjs) | 读 current 的 fixed、stage165、frontiers、tactics-builds。`current-timing.json` 含 comparisons、rows | 比较时长或余血变坏的行，排除从死亡变为活下来的行。按阵容、关位及相邻等级配对。部分行没有命中明细。独立比较过夜支线、首领与其它压力样本 |
| natural 与 EXPERT | `current-ordinary-13.json`、`*-active-13.json` | 对照机械结果和自然成长漂移。active 是脚本策略，不能代替真人 |

`run.mjs` 在 benchmark/control 及 tactics 中分别匹配 `const prior = responses.get(key)`、`const attack = targetDps * pacing / unit` 插探针。若遇到 `refresh the timing probe` 或 `refresh the response probe`，先核查生产实现，再同步研究入口。不要删除异常后继续出报告。

## 4. 参数封存后才打开的样本

**交接时尚未封存。** 记录候选参数、代码 SHA、判据与校准结果后再执行。1-17 有一次旧版曝光，处理方式见[交接单](HANDOFF.md)。这里给出可重放的登记样本，未额外虚构新的留出位。

```bash
(
  set -e
  for version in v13 current; do
    HOLD=1 node "$R/run.mjs" "$version" bounds "$OUT"
    SWEEP=hold node "$R/run.mjs" "$version" tactics "$OUT"
    for p in 29 73; do
      PULLS=$p node "$R/run.mjs" "$version" natural "$OUT"
      EXPERT=1 PULLS=$p node "$R/run.mjs" "$version" natural "$OUT"
    done
    RAID=41 node "$R/run.mjs" "$version" boss "$OUT"
  done
)
```

`bounds-hold` 每臂 12×4 场，位 7、17、31、46。`tactics-hold` 以御剑、斩岳、引雷、千蛊、周天各四场，在低阶 B 无附身做 20 行，高阶 D 七道做 140 行。核对实际生效的附身、层级、觉醒，补齐伤害、控制、清波和生存证据。旧测试已覆盖的组合单独标记。若看到结果后再调参，这批应转为已见样本，下一批在跑前登记。

## 5. 正式检查与时间诊断

```bash
export VITEST_MAX_WORKERS=2
npm run typecheck
VITE_UI_PW=playwright npm run test
npm run build
```

逐条留退出码、完整日志、设备和版本。失败也继续下一项，不能用最后一次命令的退出码概括整轮。单独定位可跑下列命令。

```bash
VITEST_MAX_WORKERS=1 VITE_UI_PW=playwright npm run test -- src/engine/combatBudget src/engine/resonanceEngine.test.ts
VITEST_MAX_WORKERS=1 VITE_UI_PW=playwright npm run test -- src/engine/balanceAudit.test.ts src/engine/domainBudget.test.ts src/engine/natalCraft/combat/combat.test.ts src/store/grandTowerIntegration.test.ts
node "$R/bundled.mjs" "$OUT"
```

[bundled.mjs](../../../scripts/research/14g2/bundled.mjs) 仅为诊断候选，交接时未执行。它在 OUT 临时目录把四个原套件打成 ESM，再以单 worker 运行并清掉自身临时目录。保留原断言和超时，但模块转换、运行上下文有差异。即便诊断通过，仍要报告正式命令结果。不得增加超时、跳过原测试或删掉失败行。
