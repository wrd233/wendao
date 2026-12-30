# 14G2 · Codex B 独立大 Goal ｜让剑道破限、流派与护道人真正改变一场战斗

> 用户将本文件交给你作为执行任务时，请一直推进到有可审查的引擎改动、实际战斗结果、可重复运行的工具和固定提交。你是两条并行主线中负责战斗数值的 Codex B。可独立作出范围内的技术与调参决定，先测旧版，给出候选对照，选优实施，再复核。中途不必等待 A 完成经济或界面。请用中文汇报。14G2 是这次工作的编号。

## 1　玩家承诺

《问鼎长生录》平时可以安心托管，遇到强敌时值得亲自研究。普通玩家依靠主线培养和挂机可以稳步前进。认真修剑、练兵、试招和搭配护道人的玩家，能在筑基击败一部分金丹敌人。极少数真正专精的组合，能在合适的对局里表现出跨境压制力。同样的人遇到另一种敌人，仍有理由换招、换人或破境。保留境界、跨两大境的难度、五域披露与轮回门槛的价值。

交付时，拿真实的三段战斗给我看。第一段，练剑让一场僵持少打一轮。第二段，换队与练剑一起让原本差一点的对局翻盘。第三段，换一个对手后，刚才的答案不再处处最优。再给出一次当前境界仍需等待或突破的失败。能说清每处胜负在哪一秒发生改变，以及玩家花了什么代价。

## 2　唯一基线、交付归属

- 请从本机已有的 wrd233/wendao 仓库根目录开始。共同基线为 `origin/agy/v11-r2-integration` 在本次立项时的完整提交 `14891402409462bacffde61cc5507634e59dd128`，已经集成 13G1、13G2。集成由 A 另行处理。
- 唯一交付分支为 `codex/14g2-combat-budget-builds`。原工作目录有人在改界面。只在独立 worktree 工作。首次执行时可用下方命令。如果分支或目录已存在，先核对归属、工作树、基线与已有提交。同一任务续做时复用工作树。保护其他人的工作，不重置、不强推、不清理别人的未跟踪文件。
- **用户已明确授权 Codex B 在本次 14G2 工作完成、检查交付范围和验证结果后，将自己的开发提交正常推送到 `origin/codex/14g2-combat-budget-builds` 对应的唯一远端分支。** 推送命令和核验见末节。不需要再向用户申请这一次推送。禁止强推、修改其他远端分支、合并到集成线、发布部署或上传个人数据。保护玩家存档。遵守项目 AGENTS.md，使用本地 Codex 与公开资料，外部检索仅用通用机制和游戏名称。

```bash
cd "$(git rev-parse --show-toplevel)"
git fetch origin agy/v11-r2-integration
git ls-remote --heads origin refs/heads/codex/14g2-combat-budget-builds
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version  # 使用 Node 24
BASE=14891402409462bacffde61cc5507634e59dd128
git status --short --branch
git worktree list
git cat-file -e "$BASE^{commit}"
git branch --list codex/14g2-combat-budget-builds
git worktree add -b codex/14g2-combat-budget-builds ../wendao-14g2 "$BASE"
cd ../wendao-14g2
git rev-parse HEAD
npm ci
```

### B 的写入范围

1. `src/engine/domainBudget.ts`、`src/engine/towerFusion.ts`、`src/engine/realmSuppression.ts`、`src/engine/natalCraft/growth/battle.ts`。新增战斗计价、追踪和无副作用查询集中在 `src/engine/combatBudget/**`，参数与解释集中在 `src/data/combatBudget/**`。
2. 需要让真正的机制在对局中生效时，可改 `src/engine/towerInk/` 下的 `exchange.ts`、`forms.ts`、`guardians.ts`、`skills.ts`、`daoAspect.ts`、`artifactCombat.ts`、`attunement.ts`、`worldBossArena.ts`、`types.ts`。先定位现象再做最小必要改动，保留回放、结算与现有对外接口。其他战斗文件如有必要，写清具体文件、原因、所需接口交 A 合拢，继续能独立完成的部分。
3. 新增测试放 `src/engine/combatBudget/**/*.test.ts`，独立仿真放 `scripts/research/14g2/**`，研究、对账、设计说明和运行入口放 `docs/design/14g2/**`。大批日志与明细置于工作树外的交付目录，提供命令和摘要。原测试保留。禁止移除、放宽断言或拉长超时掩盖退化。
4. 其余文件只读，尤其是 `src/data/grandTowerContract.ts`、`src/data/grandTower.ts`、`src/data/fiveDomainsContract.ts`、`src/data/playerLoopContract.ts`、武器训练价格和倍率表、经济、掉落、成长、首领票与结算、`bottleneckDiagnosis.ts`、Store、UI、存档、共享类型、原有模拟脚本与依赖配置。A 在第一轮也冻结四张共享表中的战斗参数和主兵倍率曲线。跨界需求写入交接单，由 A 在合拢时统一处理。不要复制出第二份共用常量。

## 3　先还原问题，保留可以重放的旧版

先读根目录 AGENTS.md 与项目要求的设计背景，再核对下列文件。遇到历史版本冲突，应列出最新实际行为与本轮要改变的旧承诺。

- `docs/design/01-core-constitution.md`、`10e-unified-numerical-and-implementation-contract.md`、`11-player-loop-worldboss-and-dao-cap.md`、`12-five-domains-disclosure-and-suppression-spec.md`、`13b-afk-idle-juice-and-pacing-design.md`。后四篇与第一篇同目录。
- `docs/specs/AFK_ARENA_RESEARCH.md`、`src/engine/domainBudget.test.ts`、`src/engine/balanceAudit.test.ts`、`src/engine/towerFusion.test.ts`、`scripts/research/v13IdlePacingSim.ts`。认真追踪训练、双原件、本命、星级、借星、战前投影、附身、参考战与真实命中的完整调用链。
- 任务书目录中可打开 [上一轮战斗专题](wendao-combat-budget.html) 及本任务书同目录的 [V13 复战数据](v13-stage165.csv) 与 [A0 复跑方法](A0-replay.md)。没有附件也可以按下述步骤复原，禁止依赖临时目录里的个人存档。

**基线回归点。** 用 V13 仿真驱动中的普通路线 `Run(false)`，请星种子 13，依次调用 play 到 5、15、30、60、120 个模拟分钟并 snapshot。停在 4-14 已通，最高关 164，筑基圆满，主兵三星 60，剑道有效三阶，可付费练到 78，灵石 265,873，破境需 121,128，神识缺约 1,392。以 `applyGrowth` 真扣款，从同一档分叉。用 `makeHordeSetup → createArena → stepArena → inkResult` 打 165，启用生态、托管，御剑。保留基线状态供新公式重放，另从零跑新版。新经济导致路径漂移时，分别报告“同档”和“自然推进”两组。

| 固定回归 | V13 观察 |
|---|---|
| 陈衣、陆畏因，甲式 | 60→70 花 89,471，淬锋倍率 +16.436%，基础秒伤 128,668.49 不动，X 从 1.430970 到 1.595402，目标秒伤 255,503→259,952，45 秒敌方余血 20.15%→18.76% |
| 原队乙式 | 60→70 敌方余血 12.01%→10.24% |
| 陆畏因、薄青，甲式 | 60→70 敌方余血 16.32%→15.69% |
| 陆畏因、薄青，乙式 | 60→70 敌方余血 6.75%→5.93%，目标秒伤只增约 0.88% |
| 等待及渡劫 | 60、70 都等 521 秒达到破境条件，金丹原队甲式用时约 20.11、18.05 秒。升满 78 需等 1,651 秒 |

新一轮实付对照还确认了一个交界。75 级虽使现金降至 90,267，神识达标时已补足破境费用，仍等 521 秒。76 级增加到 839 秒。70 至 75 级的金丹原队甲式用时均为 18.05 秒。对照表里的四种阵容共用一条养成路线。

两场共同的越境道压 ×0.74 不解释上述压缩。仅改变 K 在本档的理论最好相对增幅约 2.18%。之前的假设试验从 60 级直接给主角和护道人加 8.218% 攻击，换队乙式 43.35 秒胜，原队甲式即使加 16.436% 仍剩敌方约 7.02%。这些只证明一个潜在的配合窗口。**50% 兑现率、43.35 秒、指定英雄和指定关卡均未被指定为产品定值。** 若用户重新配置基线，先报告差值并排查原因。

## 4　研究成熟机制，提出并验证备选

独立核查经典《剑与远征》至少三种节点。罗万能量药改变出手顺序，斯克瑞斯与埃隆改变命中范围，布鲁特斯延长保命时间。另查一种同类词条加算与条件乘法的改版，以及一种限制只作用于特定玩法的做法。区分原版、启程、历史版本，给出直接链接和查阅日期。每例写出发生了什么、如何影响胜负、本作对应机制、可能失控之处、如何用数据证明。公开规则不足以推断竞品私有公式。可从 [罗万](https://www.afk.global/afk-arena/characters/rowan)、[家具组合](https://afk.guide/furniture/)、[布鲁特斯](https://www.afk.global/afk-arena/characters/brutus)、[暴雪改版说明](https://news.blizzard.com/en-gb/article/24014289/master-your-power-in-season-of-blood) 开始。

列出每个成长来源的归属。至少覆盖境界小段、必修经脉、主兵正常等级、超额等级、星级与借星、套装及本命、暴击攻速、护道人、七道附身、丹药、神器、旧关、心魔、蓄势。逐项记录来源、基准是否包含、是否随战斗域重置、加算或乘算、上限、实际受益对象、进入参考战几次、最终命中位置、重复计价或抵消风险。说明旧公式原本防住了哪些极端情况。

至少比较以下方案。先写同一套评估标准，再选能解释的最简方案实施。

- V13 原规则和只调 K 的负对照。
- 从共享正增量里剥离主兵超额贡献，为它预留有限空间，按累计超额定价。研究不同已有投入下的边际收益。在试验工具里测 25%、50%、75% 名义增量。另做一个可替代方案，例如按连续成长段分配预算、平滑衔接上沿。
- 全额释放只作为压力上界，重点看最高剑道破限、神器额外等级、主副兵、套装与多护道人叠加。所有实验策略留在研究工具中，生产只保留选定规则。

优先解决三类问题。其他养成不能轻易把主兵一笔可见投资压到几乎消失。第 60/70/80 级、升星、破境和更换战斗域时不应出现同一收益重复结算或无解释回退。技能聚怪、频率和协同的优势应在合适敌人身上兑现，检查 `targetDps × pacing / unit` 反算是否抹掉了这些优势。若要在总上限 L 内保留武器增益 w，其他来源最大可用的乘积是 L/(1+w)。请给出接近满配旧档所付代价和实际处理办法。不要靠普降怪物、按当前角色动态改敌方血量、按种子或关卡编号发特权来达标。

## 5　你要交付的战斗能力

**主兵成长。** 实现可审计的超额计价与跨境转正。普通升一级、整十级、连续批量购买的最终状态应一致。对超额段多种已有 X、神器额外 +25/+50、剑道最高 +80 的组合以实际有效上限为准。比较每一段对持有者与全队的变化。低等级、无兵、双原件、外借、星级受限、共鸣试剑、老档保底、满级和无上限可买时都要有明确结果。

**流派与协同。** 至少将两种原有机制的价值落实在可重放的战斗里，另保留一个生存场景。覆盖单体、密集群体、分散群体、破盾或重甲、长战。用同投入、同战场的四格对照“原配、只换打法、只强化、两者同时”。记录哪一波提前清完、第一轮控制或治疗、生死时点、有效命中目标数。对所有主兵形和七道附身做覆盖审计，不能用单一模板判断强弱。只在证实存在抵消或失真时改行为。不能为凑数量给每个系统新增常驻乘区。

**世界首领与回追。** 追踪 `makeWorldBossSetup` 经过的同一战斗入口，五尊首领都要核对日常和真身，分别看托管与可重复的输入回放。重点复原无钟加成时赤炉冥渊主第 22、23 道煞火，记录破盾时点、有效无盾覆盖和集中爆发，不把固定攻击倍率当作必然结果。检查已通域释放、轮回神器与首次攻坚隔离。绝不修改奖励、票券与开门条件。

**A、B 唯一首轮接口。** 保留现有 `makeInkSetup`、`makeHordeSetup`、`makeWorldBossSetup`、`grandEnemy` 以及原预算读数的兼容性。新增纯函数入口 `src/engine/combatBudget/quote.ts`，由 B 唯一持有。请将以下最小契约先写入本地测试。A 传入合法的购买前后状态，在合拢时直接接入同一函数。A 不在自己的分支复制算法，也不提前导入未合拢文件。

```ts
import type { GameState } from '../../types/game'
import type { TowerPlan } from '../towerFusion'

export interface CombatQuotePoint {
  domain: number
  mainLevel: number
  fullCreditLevel: number
  excessLevel: number
  baseDps: number
  targetDps: number
  targetEhp: number
  spread: number
  spreadLimit: number
}
export type CombatInvestmentQuote =
  | { available: false, reason: string }
  | { available: true, before: CombatQuotePoint, after: CombatQuotePoint,
      targetDpsGain: number, targetEhpGain: number, reasons: readonly string[] }

export function quoteCombatInvestment(
  before: GameState, after: GameState, plan: TowerPlan, floor: number
): CombatInvestmentQuote
```

- `floor` 是全局关号，例 165。主兵等级按真实原件，`fullCreditLevel` 是主兵等级中按基础线计算的部分，迁移保底等单独解释。返回 `0.0174` 表示相对 +1.74%，差值可以为负。倍率字段按倍数。明确 `spread` 和 `targetDps` 是否包含旧关释放、威压和道压。保持两侧口径一致。
- 只读、确定性，不能修改状态、推进随机、消耗物品、提交战报或写档。结果要与同状态的实际托管准备快照一致。特殊模式无法可靠报价则显式标注。提供稳定原因码，如域内、超额、旧关、迁移保底，说明其组合。真实战果另列，不能将预测目标输出直接叫做整队实伤或必胜率。
- 禁止把完整实战或多次参考战塞进每帧、列表循环。报告冷、热调用耗时与次数，含设备、样本数和基线。A 在选中详情、实际状态变化后按需读取。界面所需的价格、等待与神识归 A，B 不实现第二份经济预测。

## 6　验收关卡与证据

1. **同档对照。** 复跑第 165 关四套打法、60 至 78 级，另测筑基 50→60 与金丹 60→70。完整保留输出、余血、耗时、波次与失利原因。原队与巧搭都要从投入中得到有解释的收益。证明在至少两处独立、资源可达的临界战中，调整打法和成长共同改变结果。至少一处来自 4-15 以外。展示另一个单靠加攻依然过不去的病例。对 4-15 巧搭仍不能赢、原队轻易碾压或完全依赖唯一角色的结果须给出复盘和改进，不能把单点调成硬编码剧情。
2. **全域与留出。** 先用第 2、4、6、8、10、11、12 域各 14/15/30/45/50 位的 35 组固定对照，使用 V13 `kit(d,true)` 配置，保留原配置、十级实升、半额攻击试验、全额攻击试验。再覆盖第 1～12 域 600 关静态边界与 601+ 代表点，逐域实打普通、墙前、墙后及妖王。提前留出部分关位、兵形和随机种子不参加调参。在参数封存后再跑一次。单关预设、连续推进、自然养成分表。不能将同一确定性对局重复计算为多份独立样本。
3. **上下限与反例。** 检查同域 A/B/C/D 画像递进、原有 DPS 与 EHP 比值上限、零投入、极高投入、切境、老档、跨一境与跨两境、试剑结束、旧关与首通。保留原有 `balanceAudit`、`domainBudget` 等测试。分开检查数学单调性和实战时序。若发生强化后打得更慢，给出逐帧归因、幅度和是否可接受。不能删除失败样本。
4. **防止补偿失控。** 检查是否出现无条件最优阵容、正常玩法必须精通小游戏、无成本越两境、无限套用临时加成、保存刷新重复兑现、回放签名失效、首领奖励资格漂移。原有行为测试与新设计确有冲突时保留失败证据，写明旧约束与替代验证，优先找到兼容实现，不得宣称已全绿。
5. **可扩展证明。** 在独立测试加入一个虚拟的新成长来源，走现有定价、上下限、报价及归因，再移除它。生产不加测试装备。提供一页作者指南，写清以后新增武器或护道人时在哪里配置、如何避免重复计价、如何选择场景、如何回归。只抽取已经有两个以上真实用途的共用逻辑。

## 7　交付、验证与协作

- 在本地分别保留基线证据、可用接口、候选与选型、完成版的可追溯节点。尽早报接口样例和首个可用提交，随即继续完整实现。A 在自己线上独立做经济仿真，最后由 A 取你的完整固定提交合拢。发现共同依赖时给出最小变更说明，不抢改 A 的文件。
- 提交 `docs/design/14g2/README.md` 作为入口，连到研究依据、公式与取舍、旧新结果、留出样本、接口、风险和新增内容指南。提供可重跑的命令、机器可读逐战数据、参数版本、种子和可复现的失败案例。列清当前可玩、模拟成立、尚未接入三类状态。
- 在自己的 worktree 依次跑 `npm run typecheck`、`VITE_UI_PW=playwright npm run test`、`npm run build` 和新增仿真。不要与重仿真抢占浏览器测试资源。核对 `git status --short --branch`、`git diff --check`、未跟踪文件和精确暂存清单，按明确路径 commit。最后以完整基线核查 `git diff --check 14891402409462bacffde61cc5507634e59dd128 HEAD`、`git diff --name-status 14891402409462bacffde61cc5507634e59dd128 HEAD` 与 `git rev-parse HEAD`。测试有失败要区分基线既有与新增，能修的继续修。
- 最终回复先讲一场新旧战斗出现了什么变化，再交代完整 SHA、工作树、本地复跑方法、真实测试结果、证据路径、已知损失、A 应接入的文件和是否已推送。若尚无可取提交，明确列为在做。未经合拢验证，不能把独立分支结果当作整款游戏已达到目标。


## 8　已授权的交付推送

确认 worktree 在 B 分支、无遗漏文件、全部提交都属于本轮，并核对 origin 指向 wrd233/wendao。以下命令在 B 工作树执行。若已有同名远端且不能快进，先核实归属和差异，保留双方工作。若无仓库写权限，保留本地提交并报告实际阻塞。

```bash
set -e
BRANCH=codex/14g2-combat-budget-builds
test "$(git branch --show-current)" = "$BRANCH"
git merge-base --is-ancestor 14891402409462bacffde61cc5507634e59dd128 HEAD
test -z "$(git status --porcelain)"
DELIVERY=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$BRANCH"
REMOTE=$(git ls-remote --heads origin "refs/heads/$BRANCH" | cut -f1)
test "$REMOTE" = "$DELIVERY"
echo "$DELIVERY"
```

在最终回复中报告本地与远端完整 SHA、测试和仿真结论、需要 A 接线的内容，以及仍需验证的风险。仅在远端核对一致后标注已推送。
