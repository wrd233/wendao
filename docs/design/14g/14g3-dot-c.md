# 14G3 · Dot C 独立大 Goal ｜纵向宏观数值骨架、全局乘区宪法与全生命周期重构设计

> 用户将本文件交给你作为独立云端/远端执行任务时，请充分利用你的 **多子代理并发（最多 6 路并发，完成后立即滚动续派）** 能力，一直推进到有完整可审计的源码全景拆账、外部标杆核验、多套数学重构候选模型、可重复运行的仿真与交互式沙盒、红队边界报告、V15 底层数值合同草案和固定远端提交。你是四线并行架构中负责 **「纵向宏观数值骨架与底层公式重构设计」** 的 **Dot C**。本轮**只读生产源码、不改 `src/**`**，中途无须等待 Codex A（14G1）、Codex B（14G2）或 Dot D（14G4）。请用中文汇报。14G3 是这次工作的编号。

## 1　为什么需要 14G3：一次验收要讲清的事

14G1（Codex A）和 14G2（Codex B）正在 V13 基线上并行修补主线放置经济与塔内战斗预算，但为了双线零冲突，**两者首轮明确冻结了 4 张底层共享数值合同**：
1. `src/data/grandTowerContract.ts`（600 关 12 域 `grandDomShape`、血量秒数 `grandStageHpBudget`、威胁倍率、`DOMAIN_BUDGET_SPECS` 与 601+ 上界深渊）
2. `src/data/fiveDomainsContract.ts`（五域 600 关唯一披露真相源与道压体系）
3. `src/data/playerLoopContract.ts`（12 大境统一承载上限 `REALM_CAP_TABLE`、大道破限梯度 `DAO_CAP_OVERRIDE_TABLE`、世界首领与 9 件太古轮回神器、四印轮回门槛）
4. `src/engine/natalCraft/growth/training.ts`（主兵强化成长倍率、整十级阶跃、强化定价曲线与 200/300 上限口径）

同时，全游戏所有数值最终经由 `src/engine/modifierEngine.ts`（20+ 子系统汇总与三层软上限）汇入 `src/engine/domainBudget.ts`（`X` 池双曲收敛），形成了**双层黑盒压缩**；而中后期的 **多世轮回 × 9 件太古神器 × 飞升上界 × 洞天核/法则/奇点/因果秘境 × 601+ 深渊** 尚未做过全周期联立方程审计。

你的核心交付，是要拿出一份**经得起代码级复算和跨竞品对标检验的「V15 整体宏观数值重构蓝图与可执行沙盒」**，清晰回答五个根本问题：
1. **从第 1 分钟到第 30 天、再到第 2~5 世轮回与飞升 601+ 深渊**，现有 12 域 600 关 + 破境 + 武器强化 + 轮回的底层曲线到底断在哪里、平在哪里、炸在哪里？
2. **`modifierEngine.ts` 与 `domainBudget.ts` 的双层压缩**究竟吞掉了多少玩家可见成长？下一代 V15 统一乘区宪法应该怎么分桶，才能既防 38,000× 乘区崩坏、又不让主兵/流派/中后期养成失感？
3. **域间跳变与口径裂痕**（如 `DOMAIN_BUDGET_SPECS` 在 3→4 域 `L:2.5→4.5, K:0.85→2.6` 和 7→8 域 `4.5→5.8` 的断崖、`REALM_CAP_TABLE` 太初真仙 `weaponLevelCap=300` vs `training.ts` `MAX_ENHANCE_LEVEL=200`、整十级过陡/中间九级无感、99→100 器魄跌落）如何从公式根部治愈？
4. **多世轮回 × 9 件太古神器（5★ 共 1,314 魂晶）× 飞升上界**的长线节奏：首转到五转每世追平前世要多久、新高推进靠什么、哪些神器会引发跨世膨胀失控或废掉旧系统？
5. **当 Codex A + B 合拢完成（`codex/14g-integration`）后**，你的仿真脚本能否零改动切到合拢 SHA 一键重跑，无缝衔接 V15 底层施工？

## 2　唯一基线、云端工作流与严格写入红线

- 仓库：`wrd233/wendao`。四线共同基线为 `14891402409462bacffde61cc5507634e59dd128`（立项时对应 `origin/agy/v11-r2-integration`，已含 13G1、13G2）。
- 唯一交付分支：`dot/14g3-macro-numerical-blueprint`。你在独立远端/云端算力环境执行，可放开利用 6 路并发子代理，但必须基于完整基线 SHA 创建干净开发分支。若同名分支已存在，先核对归属与提交历史，确认是续做再复用。
- **用户已明确授权 Dot C 在本次 14G3 工作完成、检查写入白名单与验证结果后，将开发提交正常推送至 `origin/dot/14g3-macro-numerical-blueprint` 对应的唯一远端分支。** 禁止强推、禁止触碰其他任何远端分支、禁止合并进 `agy/v11-r2-integration` 或 `codex/14g-integration`、禁止发布部署。

```bash
# 在干净的云端/远端仓库目录执行
git fetch origin 14891402409462bacffde61cc5507634e59dd128
git fetch origin refs/heads/codex/14g-design-contract
git ls-remote --heads origin refs/heads/dot/14g3-macro-numerical-blueprint
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version  # 推荐 Node 24（云端 Linux 至少 Node 20+）
BASE=14891402409462bacffde61cc5507634e59dd128
git cat-file -e "$BASE^{commit}"
git checkout -B dot/14g3-macro-numerical-blueprint "$BASE"
git rev-parse HEAD
npm ci
```

### C 的写入白名单（严格零冲突铁律）

1. **只允许新增/修改**：
   - `docs/design/14g3/**`（总入口 `README.md`、专题拆账报告、V15 底层数值合同草案、竞品拆解、红队边界报告、交互式单文件 HTML 沙盒）
   - `scripts/research/14g3/**`（只读导入 `src/` 真实引擎的诊断脚本、候选公式纯函数模型 `scripts/research/14g3/models/**`、长周期与灵敏度仿真脚本、机器可读 JSON/CSV 导出脚本）
2. **严禁修改任何其他文件**：
   - 严禁修改 `src/**`（任何引擎、数据、Store、UI、类型、测试文件均**只读**）
   - 严禁修改 `package.json`、`package-lock.json`、`tsconfig*.json`、`vite.config.ts`
   - 严禁修改 `docs/design/14g/**`、`docs/design/14g1/**`、`docs/design/14g2/**`、`docs/design/14g4/**`、`scripts/research/v13IdlePacingSim.ts` 及 A/B/D 的任何路径
3. **脚本运行方式**：仓库 `devDependencies` 不含全局 `tsx`，但自带 `./node_modules/.bin/esbuild`、`typescript` 与 `vitest`。请优先用 `./node_modules/.bin/esbuild <entry.ts> --bundle --platform=node --format=esm --outfile=/tmp/14g3-run.mjs && node /tmp/14g3-run.mjs` 或 Node 原生运行方式执行研究脚本，确保任何开发者在干净 `npm ci` 后零额外依赖一键复跑。
4. **大数据产物纪律**：超过 500 KB 的原始逐帧日志或巨型明细表不要塞进 Git；在仓库提交精炼的机器可读汇总 JSON/CSV 与一键再生脚本，确保可精确复现。

## 3　先读背景与已有证据，对齐口径

动笔前让首批研究子代理读透以下一手材料（以 `14891402` 源码为唯一事实真相；历史文档与源码不一致时，必须单列“文档承诺 vs 源码实测”对照表）：
- 根目录 `AGENTS.md`
- `codex/14g-design-contract` 上的 `docs/design/14g/14g1-codex-a.md`、`14g2-codex-b.md`、`wendao-combat-budget.html`、`A0-replay.md`、`v13-stage165.csv`（可用 `git show origin/codex/14g-design-contract:docs/design/14g/<file>` 读取，**不要拷贝提交进本分支**）
- `docs/design/01-core-constitution.md`、`10e-unified-numerical-and-implementation-contract.md`、`11-player-loop-worldboss-and-dao-cap.md`、`12-five-domains-disclosure-and-suppression-spec.md`、`13b-afk-idle-juice-and-pacing-design.md`
- 核心源码：
  - `src/data/grandTowerContract.ts`、`src/data/grandTower.ts`、`src/data/fiveDomainsContract.ts`、`src/data/playerLoopContract.ts`、`src/data/balance.ts`、`src/data/realms.ts`、`src/data/heartDemon.ts`、`src/data/laws.ts`、`src/data/ascension.ts`、`src/data/singularities.ts`、`src/data/karmaRealms.ts`
  - `src/engine/modifierEngine.ts`、`src/engine/mathCurves.ts`、`src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/engine/realmCapEngine.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/training.ts`、`src/engine/natalCraft/growth/battle.ts`
  - `src/engine/prestigeEngine.ts`、`src/engine/reincarnationArtifactEngine.ts`、`src/engine/ascensionEngine.ts`、`src/engine/pocketCosmosEngine.ts`、`src/engine/lawEngine.ts`、`src/engine/karmaEngine.ts`、`src/engine/singularityEngine.ts`、`src/engine/tribulationEngine.ts`、`src/engine/heartDemonEngine.ts`
  - `src/engine/balanceAudit.test.ts`、`src/engine/domainBudget.test.ts`、`scripts/research/v13IdlePacingSim.ts`

> **与 Dot D（14G4）的职责分界**：Dot D 专攻星道抽卡/护道人 Monte Carlo、七大道自然经验、7 套副玩法内部经济与回流、装备深度/套装/词条、全游戏 15+ 货币小时汇率与反套利。你（Dot C）只把上述系统当作「进入 `modifierEngine` / 宏观推进的输入边界」审视其汇总接口与乘区归属，不重复做抽卡分布和 7 套副玩法细账。

## 4　多子代理滚动波次编排（6 并发 → 完成后立即续派）

你有最多 6 个并发子代理且可滚动续派。**不要把整个任务串行交给单代理，也不要让多个子代理重复写同一份文档。** 建议按以下 3 波次编排，每波由主控 Dot C 验收数据口径、消除冲突后再派下一波（某子代理先完成时，可将下一波中不依赖其他子代理的独立任务提前顶上）：

### Wave 1 · 6 路并发源码全景解剖与跨竞品调研

| 子代理角色 | 负责范围与必交硬证据 |
|---|---|
| `W1-A` 600 关与 601+ 曲线审计员 | 完整导出 1~600 关（12 域×50 关）及 601~800 深渊的 `grandDomShape`、`grandStageHpBudget`、`grandStageThreatMult`、敌方 HP/ATK、基础灵石/器魄产率、`grandRealmForce(d)=2.55^d`、`GRAND_MINOR_FORCE=[1,1.38,1.9,2.62]`、`OLD_DOMAIN_BOSS_AWE_MULT=2.6`。识别每一处“假墙 / 绝望墙 / 域交接断崖 / 深渊发散点”。 |
| `W1-B` 武器阶跃与上限口径审计员 | 全量拆解 `training.ts`（强化倍率曲线、整十级跳跃、累进价格指数、升星/淬炼价格）并与 `REALM_CAP_TABLE`、`DAO_CAP_OVERRIDE_TABLE.swordWeaponLevelLift`、`kunlun_forge_anvil`（+25/+50）、`MAX_ENHANCE_LEVEL=200` vs `realmIndex=11` `weaponLevelCap=300` 逐项核对；对比每 10 级花费与同段挂机产速斜率（含 99→100 基础器魄跳变）。 |
| `W1-C` 境界、五域披露与道压审计员 | 核对 12 大境破境资源门槛（灵气/灵石/神识/心魔/守关）、`fiveDomainsContract.ts` 披露时点与爽快型道压（跨 1 境 / 跨 2 境系数与越境蓄势关系）、`REALM_CAP_TABLE` 全列梯度，标出“早开无用 / 晚开断档 / 破境负体验”节点。 |
| `W1-D` 全局乘区 DAG 与双层压缩架构师 | **逐行测绘 `modifierEngine.ts` 的全部 20+ 来源** → `flat/additive/more` → `boundedIncrease`/`softcap`/`hyperbolic` → `domainBudget.ts` 参考战与 `X` 池 → `DOMAIN_BUDGET_SPECS`（重点剖析域 3→4 `L:2.5→4.5, S:1.12→1.6, K:0.85→2.6` 与域 7→8 `L:4.5→5.8` 的阶跃影响）。输出机器可读 DAG 表，标明所有重复计价、边际窒息点与满配倒退风险。 |
| `W1-E` 多世轮回、9 神器与飞升终局审计员 | 精算四印轮回门槛（1~4+ 世）、9 件太古轮回神器 1★→5★ 系数与总魂晶成本（`[0,12,24,42,68]`×9）、`spring_autumn_mirror` 跳关与印钞倍率、`ten_thousand_swords_box` 旧层倍率、`star_myriad_seal` 提前解封 + 满怒开局、飞升九霄仙劫、`CORE_RETENTION=0.62`、`pocketCosmosEngine`、`lawEngine`、`karmaEngine`、`singularityEngine` 在 2~5 世与上界的叠加效应与失控边界。 |
| `W1-F` 外部标杆宏观数值研究员 | 独立核查公开资料并区分“公开事实 / 项目实测 / 推断 / 候选方案”（附直链与查阅日期）：①《剑与远征》经典版等级/粉尘/推图产出 vs《剑与远征：启程》赛季制减负；②《胜利女神：妮姬》前哨基地每 5 关阶梯与品质跃迁；③《Tap Titans 2》指数转生与神器边际递减；④ 修仙/开箱放置品类的境界大跨度与长线通胀治理；⑤ Pecorella《放置游戏数学》几何成本与里程碑；⑥《暗黑 IV》/《FFXIV》乘区拆解与模式同步。每条必须落到本作具体决策或说明为何舍弃。 |

### Wave 2 · 5~6 路并发重构候选模型、数学验证与交互沙盒

主控 Dot C 汇总 Wave 1 发现的全部结构性病灶，统一命名和口径后，并行派发：
- `W2-A` **V15 统一乘区宪法设计**：对比 V13 现行双层压缩，提出 **至少 2 套完整、可推导的候选乘区架构**（例如：方案 I「去双层黑盒：显式分桶加算 + 有限独立条件乘区 + 域内单调平滑预算」；方案 II「分源独立边际包络 + 跨境平滑移交」），证明关键数学性质（单调性、无重复计价、低/中/满配三档相对增量区间、域交界无倒退），并测算对满配老档的损益。
- `W2-B` **600 关 + 12 域 + 601+ 宏观曲线重校准模型**：在 `scripts/research/14g3/models/` 实现纯函数参数化模型，比较现行曲线与候选曲线在 12 域×50 关 + 601~800 深渊的“平推段 / 软墙 / 硬墙 / 镇域妖王 / 破境爆爽段”耗时分布与斜率连续性。
- `W2-C` **武器成长阶跃与上限统一重构方案**：提出解决“中间 9 级无感、整十级断崖、200/300 上限裂痕、99→100 器魄断点”的具体公式改版，并检验“升级收益 vs 破境等待”在 12 个域里的健康窗口。
- `W2-D` **多世轮回 × 9 神器 × 飞升上界长周期推演器**：编写确定性长周期仿真脚本（覆盖第 1 世 → 第 5 世 → 飞升 → 601+ 深渊），在固定策略画像（低频/常规/专精）下量化对比 V13 现行 vs 重构方案的：旧关追平时间、新高探索时间、9 神器升满耗时、神器间强度梯队与是否出现“单件神器压垮全系统”。
- `W2-E` **交互式全局数值诊断沙盒 HTML**：输出 `docs/design/14g3/wendao-macro-sandbox.html`（单文件、零外部 CDN 依赖、暗黑宣纸或清晰阅读排版、可离线在本地浏览器打开），内置 V13 真实导出数据，支持通过滑杆实时调整核心宏观参数（域斜率、硬墙系数、乘区预算参数 `L/S/K` 或新分桶参数、武器阶跃平滑度、轮回神器加速倍率），即时绘制 12 域曲线、边际收益热图与多世时间轴对比。

### Wave 3 · 3~4 路红队压测、跨线接口核对与 V15 冻结合同收口

- `W3-A` **极端与对抗红队压测员**：用固定多组随机种子与极端预设（0 投入、极低频 5 分钟/天、常规 15 分钟/天、满配老档、9 件 5★ 神器 + 满法则 + 满奇点、跨一境/跨两境、迁移旧档）对 Wave 2 选优方案发起压力测试。**保留并详细记录所有失败样例、反直觉退化点与无法同时满足的三角权衡（Trade-off）。**
- `W3-B` **与 14G1 / 14G2 / 14G4 协作边界核对员**：严格对照 `14g1-codex-a.md` 和 `14g2-codex-b.md` 的合同（包括 `quoteCombatInvestment`、经济预测接口、四张冻结表），将 V15 重构方案拆成三层：
  1. **P0（低耦合可优先接入）**：可在 14G1+14G2 合拢后优先修复的口径裂痕与参数缺陷；
  2. **P1（需解冻共享合同的 V15 核心重构）**：需要同步修改四张共享合同与 `modifierEngine`/`domainBudget` 的结构改造，给出精确文件清单、公式 diff 草案、老档 V21 兼容与防稀释迁移规则；
  3. **P2（中后期终局扩展）**：多世轮回、9 神器平衡与 601+ 深渊长线调优。
- `W3-C` **总控收口与复现验收**：汇总全部子代理产物，产出总入口 `docs/design/14g3/README.md` 与 `docs/design/14g3/V15_MACRO_CONTRACT_DRAFT.md`，确保所有数字来自可重跑脚本的真实输出，无一处口算拍脑袋。

## 5　必须守住的科学口径与反注水红线

1. **四类陈述严格分栏**：公开外部资料、V13 源码实测、数学推断、候选重构设计必须清晰标注，**严禁把本地仿真结果宣称为“已证明玩家留存或爽感提升”**。
2. **绝不藏匿反例**：任何“看似更好的公式”导致的旧档变弱、高投入收益缩水、边界不连续或新失衡，必须写入风险与代价表。
3. **脚本面向 `codex/14g-integration` 可复用**：所有 `scripts/research/14g3/**` 必须直接 `import` 仓库源码中的真实常量与纯函数作为基线（不硬编码一份抄死的假数据），并在 `README.md` 提供一条清晰命令，使未来切到 A+B 合拢 SHA 后能一键重跑前后对照。
4. **确定性与可审计**：所有带随机性的仿真固定并公开种子列表，输出机器可读摘要（JSON/CSV）与对应的基线 SHA。

## 6　验收清单与已授权远端推送

交付前在开发分支按顺序跑齐以下检查：
1. 确认未改动任何白名单外文件：
   - `git diff --name-status 14891402409462bacffde61cc5507634e59dd128 HEAD` 输出的每一行路径都只落在 `docs/design/14g3/` 或 `scripts/research/14g3/`。
   - `git diff --check 14891402409462bacffde61cc5507634e59dd128 HEAD` 无空白/冲突标记报错。
2. 运行类型检查与研究脚本复现验证：
   - `npm run typecheck`（确认未破坏任何 `src/` 编译）
   - 逐条实际运行 `docs/design/14g3/README.md` 中给出的全部研究/仿真复跑命令，确认退出码为 0 且产物与文档引用的关键数字一致。
   - 验证交互式 HTML 沙盒无语法错误（如抽取 `<script>` 用 `node --check` 校验）。
3. 核对远端指向 `wrd233/wendao`，执行已授权推送并校验远端完整 SHA（严禁强推、严禁触碰其他分支）：

```bash
set -e
BRANCH=dot/14g3-macro-numerical-blueprint
BASE=14891402409462bacffde61cc5507634e59dd128
test "$(git branch --show-current)" = "$BRANCH"
git merge-base --is-ancestor "$BASE" HEAD
test -z "$(git status --porcelain)"
# 校验白名单：禁止出现 docs/design/14g3/ 与 scripts/research/14g3/ 以外的任何改动
BAD=$(git diff --name-only "$BASE" HEAD | grep -Ev '^(docs/design/14g3/|scripts/research/14g3/)' || true)
test -z "$BAD"
DELIVERY=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$BRANCH"
REMOTE=$(git ls-remote --heads origin "refs/heads/$BRANCH" | cut -f1)
test "$REMOTE" = "$DELIVERY"
echo "$DELIVERY"
```

最终中文汇报需依次交代：
1. **3~5 个最震撼的源码实测发现**（给出精确文件、符号、现行数字与玩家体感后果）；
2. **V15 宏观重构核心建议与代价权衡**（重点讲清乘区宪法、600 关/破境曲线、武器阶跃与多世/9 神器 4 块结论）；
3. **子代理波次执行记录与各脚本实际复跑结果**；
4. **本地与远端完整 SHA**、交付入口 `docs/design/14g3/README.md` 与沙盒路径、已推送确认，以及需待 A+B 合拢后复验的事项。
