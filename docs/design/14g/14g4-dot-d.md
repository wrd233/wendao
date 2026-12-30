# 14G4 · Dot D 独立大 Goal ｜横向抽卡经济、七大道生态、副玩法回流与全货币防崩坏重构设计

> 用户将本文件交给你作为独立云端/远端执行任务时，请充分利用你的 **多子代理并发（最多 6 路并发，完成后立即滚动续派）** 能力，一直推进到有完整可审计的各子系统拆账、10,000 次 Monte Carlo 抽卡与养成仿真、全游戏 15+ 货币小时等价汇率矩阵、跨系统反套利/死库存红队报告、横向重构合同草案、交互式试算面板和固定远端提交。你是四线并行架构中负责 **「横向养成、抽卡经济与七大道生态重构设计」** 的 **Dot D**。本轮**只读生产源码、不改 `src/**`**，中途无须等待 Codex A（14G1）、Codex B（14G2）或 Dot C（14G3）。请用中文汇报。14G4 是这次工作的编号。

## 1　为什么需要 14G4：一次验收要讲清的事

《问鼎长生录》不只是“推塔 + 挂机”，它拥有极其庞大的横向养成与玩法生态——星道护道人抽卡/升阶/命蛊/星窍/铭刻、七大道自然经验与破限、7 套深度副玩法（洞府五行与塔防、灵田炼丹与战备丹、仙坊黑市鬼市与商道牌局、宗门弟子与 RTS 占脉、剑匣牌局与剑灵剑谱、经脉分枝与炼体、星盘星核与星战）以及装备深度/套装/器灵/引雷洗练/奇珍图鉴。这些横向模块占了仓库一半以上的业务代码，但在 14G1（Codex A）和 14G2（Codex B）的首轮任务中大多处于只读或单点抽样状态。

在如此庞大的横向系统里，最致命的体验毁灭往往来自四类隐性病灶：
- **抽卡与换队方差失控**：非酋玩家能否在可预期时间内凑出能解题的护道人阵容？如果 4-15 换队要换新护道人，升阶（最高 11 阶）、命蛊（30 级）、星窍（9 窍）、铭刻（60 级）与洗点/换阵成本是不是把玩家锁死在原队？
- **七大道成长极度失衡**：`DAO_MASTERY_EXP_THRESHOLDS`（`0 / 120 / 480 / 1,600 / 4,800 / 13,500 / 36,000 / 90,000`）对七条大道共用同一条阈值，但 `DAO_PRACTICE_XP_EVENTS` 的产出机理天差地别（例如 `cave_world` 挂机每小时 450 XP vs `alchemy_sage` 单次炼丹 20 XP、`market_tycoon` 单次购买 16 XP）——挂机党、常规党、活跃党分别要多少天才能把每条大道拉到 T3/T4/T7？
- **副玩法回流两极分化**：某些副玩法要么产出太强导致玩家被迫每天重复上班，要么产出微乎其微沦为摆设；且不同副玩法的货币换算缺少统一标尺。
- **多货币体系的套利洞与死库存**：灵气、灵石、神识、器魄、请星令、魂晶、丹草、重铸石、时露、星尘、香火、道果、道韵、仙源、黑市筹码等 15+ 种资源之间，是否存在循环套利、负期望陷阱、早期解锁却长期花不出去、或中后期严重溢出却毫无 Sink（吸收去处）的死水？

你的核心交付，是要用**代码级精算 + 万次 Monte Carlo 仿真 + 红队攻击**彻底摸清全游戏横向生态的家底，拿出一份可落地、可量化的 **「V15 横向养成、抽卡与七大道生态重构设计合同」**。

## 2　唯一基线、云端工作流与严格写入红线

- 仓库：`wrd233/wendao`。四线共同基线为 `14891402409462bacffde61cc5507634e59dd128`（立项时对应 `origin/agy/v11-r2-integration`，已含 13G1、13G2）。
- 唯一交付分支：`dot/14g4-daos-gacha-ecosystem`。你在独立远端/云端算力环境执行，可放开利用 6 路并发子代理，但必须基于完整基线 SHA 创建干净开发分支。若同名分支已存在，先核对归属与提交历史，确认是续做再复用。
- **用户已明确授权 Dot D 在本次 14G4 工作完成、检查写入白名单与验证结果后，将开发提交正常推送至 `origin/dot/14g4-daos-gacha-ecosystem` 对应的唯一远端分支。** 禁止强推、禁止触碰其他任何远端分支、禁止合并进 `agy/v11-r2-integration` 或 `codex/14g-integration`、禁止发布部署。

```bash
# 在干净的云端/远端仓库目录执行
git fetch origin 14891402409462bacffde61cc5507634e59dd128
git fetch origin refs/heads/codex/14g-design-contract
git ls-remote --heads origin refs/heads/dot/14g4-daos-gacha-ecosystem
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version  # 推荐 Node 24（云端 Linux 至少 Node 20+）
BASE=14891402409462bacffde61cc5507634e59dd128
git cat-file -e "$BASE^{commit}"
git checkout -B dot/14g4-daos-gacha-ecosystem "$BASE"
git rev-parse HEAD
npm ci
```

### D 的写入白名单（严格零冲突铁律）

1. **只允许新增/修改**：
   - `docs/design/14g4/**`（总入口 `README.md`、各子系统深度拆账、抽卡 Monte Carlo 报告、全货币小时汇率矩阵、红队漏洞与 Sink 审计、横向重构合同草案、交互式单文件 HTML 试算页）
   - `scripts/research/14g4/**`（只读导入 `src/` 真实引擎的各子系统审计脚本、万次抽卡 Monte Carlo 仿真器、七大道 XP 模拟器、候选横向公式对照模型 `scripts/research/14g4/models/**`、红队扫描器）
2. **严禁修改任何其他文件**：
   - 严禁修改 `src/**`（任何引擎、数据、Store、UI、类型、测试文件均**只读**）
   - 严禁修改 `package.json`、`package-lock.json`、`tsconfig*.json`、`vite.config.ts`
   - 严禁修改 `docs/design/14g/**`、`docs/design/14g1/**`、`docs/design/14g2/**`、`docs/design/14g3/**`、`scripts/research/v13IdlePacingSim.ts` 及 A/B/C 的任何路径
3. **脚本运行方式**：仓库 `devDependencies` 不含全局 `tsx`，但自带 `./node_modules/.bin/esbuild`、`typescript` 与 `vitest`。请优先用 `./node_modules/.bin/esbuild <entry.ts> --bundle --platform=node --format=esm --outfile=/tmp/14g4-run.mjs && node /tmp/14g4-run.mjs` 或 Node 原生方式执行研究脚本，确保任何开发者在干净 `npm ci` 后零额外依赖一键复跑。
4. **大数据产物纪律**：万次 Monte Carlo 的原始样本流不要全量提交进 Git；提交紧凑的统计汇总 JSON/CSV（P01/P10/P25/P50/P75/P90/P99、均值、方差、极值样例）和固定种子的可一键复跑脚本。

## 3　先读背景与核心源码，对齐职责边界

动笔前让首批研究子代理读透以下一手材料（以 `14891402` 源码为唯一事实真相；发现旧文档承诺与代码实际行为冲突时，逐项单列）：
- 根目录 `AGENTS.md`
- `codex/14g-design-contract` 上的 `docs/design/14g/14g1-codex-a.md`、`14g2-codex-b.md`、`wendao-combat-budget.html`（可用 `git show origin/codex/14g-design-contract:docs/design/14g/<file>` 读取，**不要拷贝提交进本分支**）
- `docs/design/01-core-constitution.md`、`05a-seven-daos-and-minigame-convergence.md`、`07-gear-simplification-and-workshops.md`、`08-dao-attachment-and-minigame-master-spec.md`、`11-player-loop-worldboss-and-dao-cap.md`、`12-five-domains-disclosure-and-suppression-spec.md`、`13b-afk-idle-juice-and-pacing-design.md`
- 横向核心源码清单：
  - **星道抽卡与护道人**：`src/data/starGuardians.ts`、`src/engine/starGuardians/engine.ts`、`src/data/gacha.ts`、`src/engine/gachaEngine.ts`、`src/data/constellations.ts`、`src/data/starCores.ts`、`src/engine/constellationEngine.ts`、`src/engine/starDao/**`
  - **七大道与破限**：`src/data/daoLadder.ts`、`src/data/daoAttachment.ts`、`src/data/playerLoopContract.ts`、`src/engine/daoMasteryEngine.ts`、`src/engine/daoLadderEngine.ts`、`src/engine/daoExamEngine.ts`、`src/engine/realmCapEngine.ts`、`src/engine/singularityEngine.ts`
  - **阵道与丹道**：`src/data/buildings.ts`、`src/data/formations.ts`、`src/engine/caveGrid.ts`、`src/engine/caveAdvisor.ts`、`src/engine/caveDao/worldBridge.ts`、`src/data/herbs.ts`、`src/data/pills.ts`、`src/data/alchemyDepth.ts`、`src/engine/alchemyEngine.ts`、`src/engine/farmEngine.ts`、`src/engine/battleMedicine.ts`
  - **商道与资源吸收**：`src/data/bazaar.ts`、`src/data/ghostMarket.ts`、`src/engine/bazaarEngine.ts`、`src/engine/ghostMarketEngine.ts`、`src/engine/marketDao/worldBridge.ts`、`src/engine/marketDao/balance.ts`、`src/engine/marketDao/pokerV3Shop.ts`、`src/engine/sinkEngine.ts`、`src/engine/gatheringEngine.ts`
  - **宗道与脉道**：`src/data/sect.ts`、`src/data/clones.ts`、`src/data/sectRts.ts`、`src/engine/sectEngine.ts`、`src/engine/sectRtsBridge.ts`、`src/engine/cloneEngine.ts`、`src/data/meridians.ts`、`src/engine/meridianEngine.ts`、`src/engine/meridianDao/**`、`src/data/attributes.ts`、`src/engine/attributeEngine.ts`
  - **剑道副玩法与装备深度**：`src/data/swordDao.ts`、`src/engine/swordDaoEngine.ts`、`src/engine/swordDeck/**`、`src/data/gearDepth.ts`、`src/data/gearSets.ts`、`src/data/curios.ts`、`src/data/refining.ts`、`src/engine/gearDepthEngine.ts`、`src/engine/gearSetEngine.ts`、`src/engine/refiningEngine.ts`、`src/engine/curioEngine.ts`、`src/engine/resonanceEngine.ts`

> **与 Dot C（14G3）的职责分界**：Dot C 专攻 600 关/12 域/601+ 宏观曲线、`modifierEngine` 乘区宪法、武器强化阶跃与多世轮回/9 神器/飞升终局。你（Dot D）专攻横向系统内部经济、抽卡概率分布、七大道成长与副玩法回流、装备深度与全货币汇率/反套利。两边接口在“进入 `modifierEngine` / 主线资源流之前的产出与成本端”清晰切分，避免重复劳动。

## 4　多子代理滚动波次编排（6 并发 → 完成后立即续派）

你有最多 6 个并发子代理且可滚动续派。**请严格利用 6 路并发优势按系统横向拆解，再由主控 Dot D 汇总建立统一标尺与红队扫描**（先完成的子代理立即接下一波独立子任务）：

### Wave 1 · 6 路并发横向子系统深挖与实测仿真

| 子代理角色 | 负责范围与必交硬证据 |
|---|---|
| `W1-A` 抽卡与护道人 Monte Carlo 精算师 | 直接导入 `starGuardians.ts`、`starGuardians/engine.ts`、`gacha.ts`、`gachaEngine.ts`，跑固定种子 **10,000 次 Monte Carlo** 仿真（覆盖开局送 10 抽 + 7 天 / 14 天 / 30 天常规与低频抽数）。精算：请星池（`STAR_CALL_POOLS`、`OVERFLOW_COPY_SHARDS=30`、`SHARD_EXCHANGE_COST={elite:60,venerable:90}`、`MERCHANT_GUEST_COST=3600`）与法宝功法池（`TREASURE_BASE_WEIGHTS`、`WISH_WEIGHT=1.35`、`DUPLICATE_SHARDS`）的真实期望与保底效用、护道人升至 3/5/8/满阶的 P10/P50/P90/P99 成本、命蛊（30 级）+ 星窍（9 窍，`APERTURE_WISH_LIMIT=3`、`APERTURE_PITY_SELECT=30`、`APERTURE_CRAFT_COST=10`）+ 铭刻（60 级）总消耗，以及**临时换队试错与洗点（`ENGRAVE_RESPEC_STONES=500`）的真实摩擦成本**。 |
| `W1-B` 七大道自然经验与破限均衡审计师 | 直接导入 `daoMasteryEngine.ts`、`playerLoopContract.ts`、`daoLadder.ts`、`realmCapEngine.ts`，针对 4 类真实玩家画像（低频 5 分钟/天、常规 15 分钟/天、活跃 45 分钟/天、单道专精）逐一模拟 7 条大道通过 `DAO_PRACTICE_XP_EVENTS` 与考官试炼抵达 T1~T7（120→90,000）的真实天数，核对 `daoNaturalTierCapForRealm` 卡点与 `DAO_CAP_OVERRIDE_TABLE` 每一档破限的真实含金量（找出“白送道”“断档道”“鸡肋破限”）。 |
| `W1-C` 阵道（洞府+塔防）与丹道（灵田+炼丹）精算师 | 拆解 `caveGrid.ts` 5×5 / 6×6 五行相生最优布置 vs 普通随手摆的真实收益差、`formationPracticeCap`（1.0→32.0）卡点与 `caveDao/worldBridge.ts` 塔防回流；拆解 `farmEngine.ts` + `alchemyEngine.ts` + `battleMedicine.ts` 灵草产消平衡、自动压炉神识净耗（含 `warmSeconds`、黄金窗口压炉）、灵火加成、普通丹与战备丹的投入产出比。 |
| `W1-D` 商道（仙坊/黑市/鬼市+牌局）与 Sink 审计师 | 拆解 `bazaarEngine.ts`、`ghostMarketEngine.ts`、`marketDao/worldBridge.ts`、`marketDao/balance.ts`、`sinkEngine.ts`（`leylineBonuses`、`starDustBonuses`、`swordVaultBonuses`）。计算黑市奇货锁定跨刷新期望、牌局单局耗时与主线回报率、后期资源吸收槽的边际递减与封顶时刻。 |
| `W1-E` 宗道（宗门/分身+RTS）与脉道（经脉/炼体）精算师 | 拆解 `sectEngine.ts`、`sectRtsBridge.ts`（`SECT_RTS_FIRST_CLEAR`、`RTS_FAITH_THRESHOLD`）、`cloneEngine.ts` 分身岗位与游历效率，检查宗门是否将“已掌握流程”变成日复一日的手动劳役；拆解 `meridianEngine.ts`、`meridians.ts`、`meridianDao/**`、`attributeEngine.ts` 必修与分枝经脉的生存/时序收益及可逆性。 |
| `W1-F` 剑道深度与装备/套装/洗练/奇珍精算师 | 拆解 `swordDaoEngine.ts`、`swordDeck/**` 剑匣牌局永久加成与剑灵/剑谱边际；拆解 `gearDepthEngine.ts`、`gearSetEngine.ts`、`refiningEngine.ts`（引雷洗练概率与成本）、`curioEngine.ts`、`constellationEngine.ts`、`resonanceEngine.ts` 的养成周期、贬值速度与进塔真实兑现率。 |

### Wave 2 · 5~6 路并发横向统一标尺、红队挖洞与重构方案

主控 Dot D 汇总 Wave 1 的 6 份系统账本后，立即滚动派发：
- `W2-A` **全游戏 15+ 货币统一“小时等价汇率矩阵”**：覆盖灵气、灵石、神识、器魄、请星令、镇世魂晶、关键丹草、重铸石、时露、星尘、宗门香火、道果、道韵、仙源、黑市/牌局货币等，按 **前期（1~2 域）/ 中期（3~5 域）/ 后期（6~10 域）/ 终局多世** 四阶段核算：单位小时基准产率、可转换渠道、单点边际战力/进度价值、预期库存水位。
- `W2-B` **跨系统红队漏洞与反套利扫描员**：专门扮演“极致套利玩家 + 佛系误操作玩家”双视角，系统排查：
  1. **循环套利漏洞**（商道/黑市/炼丹/分解/副玩法/跨刷新/跨世保留之间是否可刷无限资源）；
  2. **负期望与不可逆误购陷阱**（花大价钱买到几乎零收益或永久拖慢破境的坑）；
  3. **死库存与 Sink 枯竭清单**（哪些资源开了很久花不掉，哪些资源中后期无限堆积）；
  4. **逼肝/摆设失衡清单**（哪些副玩法不每天全清就掉队，哪些副玩法玩了等于白玩）。
- `W2-C` **抽卡、护道人养成与共鸣试阵重构设计**：独立核验公开竞品机制（如《剑与远征》共鸣水晶/心愿单/占星保底等，区分公开事实与提案并附链接与查阅日期），针对 W1-A 暴露的非酋方差与换队摩擦，提出至少 2 套候选参数方案（例如保底/定向碎片/免费或低成本试阵同步机制/升阶曲线平滑），**再用同一套 10,000 次 Monte Carlo 跑出改造前后的 P10/P50/P90/P99 对照表**。
- `W2-D` **七大道经验曲线与副玩法回流再平衡设计**：重校 `DAO_PRACTICE_XP_EVENTS`、`DAO_MASTERY_EXP_THRESHOLDS`（或单道权重）以及 7 套 `worldBridge` 回流回报，设定明确设计硬约束（例如：挂机党自然推进节奏 vs 副玩法专精加速上限；每条大道至少给出 1 个不可替代的玩法价值点，不互相替代也不全部强绑主线）。
- `W2-E` **交互式横向经济与抽卡试算面板 HTML**：输出 `docs/design/14g4/wendao-ecosystem-sandbox.html`（单文件、零外部 CDN 依赖、可离线打开），包含：① 抽卡与保底/心愿单分布试算器；② 七大道不同玩家画像达标天数可视化对比；③ 15+ 货币小时汇率与 Sink 健康热力图；④ 红队发现的高危漏洞清单。

### Wave 3 · 跨线对齐与横向重构合同定稿

- `W3-A` **与 14G1 / 14G2 / 14G3 协同与落地分期规划**：梳理每项横向改动与 A（主线经济/诊断）、B（战斗预算/护道人局内协同）、C（宏观曲线与乘区宪法）的依赖关系，划分：
  1. **独立可落地的横向修复（不依赖改宏观乘区）**：如抽卡保底/碎片折算、七大道 XP 权重校准、明显负期望定价与套利堵洞、死库存 Sink；
  2. **需与 C（14G3）乘区宪法联动的深改**：如副玩法永久战力加成、套装/器灵/星盘汇总权重；
  3. **需要保留老档物权与反稀释补偿的迁移项**。
- `W3-B` **总控收口与复现验收**：汇总全部子代理产物，产出总入口 `docs/design/14g4/README.md` 与 `docs/design/14g4/V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md`，确保所有数据可由 `scripts/research/14g4/**` 一键复现。

## 5　必须守住的科学口径与反注水红线

1. **概率与方差必须完整披露**：所有抽卡/随机掉落/洗练审计，禁止只报“期望均值”，必须同时报告 **P10 / P25 / P50 / P75 / P90 / P99、保底触发率与最黑 1% 谷底体验**，公开样本量与随机种子。
2. **四类陈述严格分栏**：公开外部资料、V13 源码实测、仿真推断、候选方案严格区分；禁止把本地模拟当作已验证的线上商业化或留存结论。
3. **不回避“删繁就简”**：如果某子系统或副货币实测证明徒增认知负担却无独特价值，直接提出合并、退场或改为纯纪念/可选体验的方案，不要为了照顾历史代码给每个系统硬凑永久攻击乘区。
4. **面向 `codex/14g-integration` 可复用**：所有 `scripts/research/14g4/**` 必须直接导入仓库源码真实表与纯函数，确保 A+B 合拢后可一键复跑回归。

## 6　验收清单与已授权远端推送

交付前在开发分支按顺序跑齐以下检查：
1. 确认未改动任何白名单外文件：
   - `git diff --name-status 14891402409462bacffde61cc5507634e59dd128 HEAD` 输出的每一行路径都只落在 `docs/design/14g4/` 或 `scripts/research/14g4/`。
   - `git diff --check 14891402409462bacffde61cc5507634e59dd128 HEAD` 无空白/冲突标记报错。
2. 运行类型检查与研究脚本复现验证：
   - `npm run typecheck`（确认未破坏任何 `src/` 编译）
   - 逐条实际运行 `docs/design/14g4/README.md` 中给出的全部仿真与审计命令（含 10,000 次 Monte Carlo、七大道 XP 模拟、全货币汇率审计），确认退出码为 0 且输出与文档引用数字一致。
   - 验证交互式 HTML 试算页内脚本无语法错误。
3. 核对远端指向 `wrd233/wendao`，执行已授权推送并校验远端完整 SHA（严禁强推、严禁触碰其他分支）：

```bash
set -e
BRANCH=dot/14g4-daos-gacha-ecosystem
BASE=14891402409462bacffde61cc5507634e59dd128
test "$(git branch --show-current)" = "$BRANCH"
git merge-base --is-ancestor "$BASE" HEAD
test -z "$(git status --porcelain)"
# 校验白名单：禁止出现 docs/design/14g4/ 与 scripts/research/14g4/ 以外的任何改动
BAD=$(git diff --name-only "$BASE" HEAD | grep -Ev '^(docs/design/14g4/|scripts/research/14g4/)' || true)
test -z "$BAD"
DELIVERY=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$BRANCH"
REMOTE=$(git ls-remote --heads origin "refs/heads/$BRANCH" | cut -f1)
test "$REMOTE" = "$DELIVERY"
echo "$DELIVERY"
```

最终中文汇报需依次交代：
1. **3~5 个最致命的横向生态实测发现**（抽卡非酋分位、七大道天数失衡、套利洞/死库存/逼肝点，均给源码锚点与真实数据）；
2. **横向重构的核心方案与前后对比数据**（含抽卡万次分位改进、七大道 XP 再平衡、全货币汇率与 Sink 治理）；
3. **子代理波次执行记录与各脚本实际复跑结果**；
4. **本地与远端完整 SHA**、交付入口 `docs/design/14g4/README.md` 与试算页路径、已推送确认，以及待与 A/B/C 合拢对齐的接口清单。
