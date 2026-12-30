# 14G5 · Dot C 第二轮大 Goal ｜机制质变、标志性流派作业与多赛道战斗生态重构设计

> 你已高水准完成第一轮 14G3（`origin/dot/14g3-macro-numerical-blueprint` @ `01baad0bd137049e746b111cd912eb5243067d86`），把 V13 的宏观曲线、乘区 DAG 与多世财务底账摸清了。**第二轮请立刻升维，不再原地重做公式底账审计**，而是对标《剑与远征》（经典版 + 启程）与《胜利女神：妮姬》等顶级放置 RPG 最核心的“低战力极限推图 / 抄作业 / 机制破局”护城河，结合本项目真实 120Hz 战斗源码，完成 **「15 位护道人机制质变（仙蛊/仙窍/铭刻）× 5 主兵形 × 七道附身 × 敌人/首领出题矩阵 × 多赛道验货场」** 的深度调研与重构设计。
> 请充分吃满 **最多 6 路并发 + 滚动续派子代理** 能力，一直推进到有 120Hz 实测证据、竞品机制深拆、可勾选的「老板 15 分钟拍板卡」、V15 战斗机制重构合同、离线交互式流派图谱沙盒与固定远端推送。本轮仍**只读生产源码、不改 `src/**`**。请用中文汇报。

## 1　为什么需要 14G5：从“算账不崩”升级到“能抄作业、换阵翻盘”

第一轮 14G3 与 14G4 已经解决“公式会不会崩、抽卡方差多大、货币有没有漏洞”，但真正让《剑与远征》玩家记住并疯狂讨论的核心体验，不是某个平滑曲线，而是：
- **一眼记住的“机制质变断点（Qualitative Breakpoints）”**：例如罗万专武 +30 补 400 能量让队友抢在敌方开大前先手控、斯克瑞斯 3 红家具把后排收进中央配埃隆五人聚怪、布鲁特斯专武 +20 多撑 1 秒保命接上治疗、骨王反伤一刀、戴蒙偷盾越战。**关键投入改变的是“第几秒出手、打到几个目标、撑过哪一轮致死、破盾窗口能吃几秒”，而不是千篇一律的“攻击 +15%”。**
- **5~6 套有名字、可抄作业、互相克制的标志性流派原型（Archetypes）**：玩家卡关时不是无脑等挂机，而是有真实理由切流派、换站位、借星试用，而且没有哪一队可以无脑通吃全部题型。
- **多赛道验货场（Multi-Track Content Demand）**：主线推图（极限越战）+ 种族塔（强制广度）+ 扭曲/诅咒梦境（Boss 机制竞速）+ 异界迷宫（单局肉鸽狂欢），让仓库里的不同角色和冷门流派都有不可替代的就业舞台。

回头看本项目 `14891402` 的真实底子，我们已经搭好了几乎完整对应的四层结构：
- **15 位护道人（5 阵营 × 3 人）**：`long_gong`（龙公）、`feng_jiuge`（凤九歌）、`chen_yi`（陈衣）、`bo_qing`（薄青）、`bai_ningbing`（白凝冰）、`zi_shan`（紫山真君）、`wu_yong`（武庸）、`lu_weiyin`（陆畏因）、`hei_loulan`（黑楼兰）、`dongfang_changfan`（东方长凡）、`qihai_laozu`（气海老祖）、`chu_du`（楚度）、`xing_su`（星宿仙尊）、`hong_lian`（红莲魔尊）、`you_hun`（幽魂魔尊）。每位都有 **12 档转数 + L2 本命仙蛊（1~30，对应专武）+ L3 仙窍（3/9 格，对应家具）+ L4 道痕铭刻（30/60 刻，对应刻印）**！
- **5 种主兵流派形态（`COMBAT_FORMS`）**：`flying_sword`（游龙御剑）、`heavy_melee`（斩岳近战）、`thunder_cast`（引雷天劫）、`venom_aura`（千蛊瘟域）、`orbit_array`（周天星轨），各自有甲/乙式与招式。
- **七道附身 + 套装 + 战备丹 + 经脉分枝**。
- **10 种敌方原型 + 15 尊塔王 + 5 尊镇世世界首领**（赤炉冥渊主、`nether_bone_emperor` 九幽万骨皇、`vermilion_phoenix` 焚天朱雀残灵、`abyss_kun` 太古噬界鲲、`chaos_sovereign` 混沌原初魔神）+ 心魔劫煞 + 上界深渊。

**本轮 14G5 必须用真实 120Hz 源码实测 + 深度机制设计，彻底回答四个核心问题：**
1. 现有 15 位护道人的仙蛊（+10/+20/+30）、仙窍（3/9 格）、铭刻（30/60 刻）以及 5 主兵形、七道附身里，**究竟哪些已经在 `towerInk` 实战中产生了真正的“时序/几何/破盾/存活质变”，哪些只是文案宏大但代码落成纯数值加减（或被预算抵消）的“纸面质变”？**
2. 现有 10 种敌方原型、15 尊塔王和 5 尊世界首领，有没有构成清晰的**“考题矩阵”**？还是说无论对面是谁，实测都是“同一套高 DPS 阵容通吃一切”？
3. 对标《剑与远征》（经典 + 启程）和《妮姬》的顶级机制设计，本作的 **15 位护道人质变断点表 + 5~6 套修仙标志性毕业流派作业 + 关卡/世界首领出题宪法 + 多赛道验货场** 应该怎么重构，才能做到“既有修仙割草爽感，又有低战力抄作业破局的脑力爽感”？
4. **老板 15 分钟拍板约束**：把所有繁复的机制分析收敛成 **5~8 张可直接勾选的「产品拍板卡（Decision Cards）」**，挂在 `docs/design/14g5/README.md` 最顶部！

## 2　唯一基线、上游只读参考与严格写入红线

- 仓库：`wrd233/wendao`。游戏源码共同基线：`14891402409462bacffde61cc5507634e59dd128`。
- 唯一交付分支：`dot/14g5-combat-kits-archetypes-design`（独立云端/远端算力执行；完成后已获授权正常推送至 `origin/dot/14g5-combat-kits-archetypes-design`，禁止强推与触碰其他分支）。
- **第一轮产物作为上游只读输入（不要重复做第一轮审计，也不要拷贝其文件进本分支）**：
  - `origin/dot/14g3-macro-numerical-blueprint` @ `01baad0bd137049e746b111cd912eb5243067d86`（宏观乘区、预算限幅与双层压缩约束）
  - `origin/dot/14g4-daos-gacha-ecosystem` @ `d2314518422fb958b5a606eda9936bc9508a5b9f`（护道人抽卡成本、升阶/命蛊/仙窍/铭刻投入门槛与洗点摩擦）
  - `origin/codex/14g-design-contract` @ `HEAD`（含 `14g2-codex-b.md` 与 `wendao-combat-budget.html`，确保机制设计与 B 的战斗预算接口方向一致、不给每个角色乱加常驻攻击乘区）

```bash
git fetch origin 14891402409462bacffde61cc5507634e59dd128
git fetch origin refs/heads/codex/14g-design-contract
git fetch origin refs/heads/dot/14g3-macro-numerical-blueprint:refs/remotes/origin/dot/14g3-macro-numerical-blueprint
git fetch origin refs/heads/dot/14g4-daos-gacha-ecosystem:refs/remotes/origin/dot/14g4-daos-gacha-ecosystem
git ls-remote --heads origin refs/heads/dot/14g5-combat-kits-archetypes-design
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version
BASE=14891402409462bacffde61cc5507634e59dd128
git checkout -B dot/14g5-combat-kits-archetypes-design "$BASE"
git rev-parse HEAD
npm ci
```

### C（14G5）的写入白名单（严格零冲突铁律）

1. **只允许新增/修改**：
   - `docs/design/14g5/**`
   - `scripts/research/14g5/**`
2. **严禁修改任何其他文件**：
   - 严禁修改 `src/**`、`package.json`、`package-lock.json`、`tsconfig*.json`、`vite.config.ts`
   - 严禁修改 `docs/design/14g/**`、`14g1/**`、`14g2/**`、`14g3/**`、`14g4/**`、`14g6/**` 及其他线脚本
3. **运行规范**：沿用仓库锁定 `./node_modules/.bin/esbuild` + `node` 一键复跑（零新增依赖），大体积逐帧轨迹不提交进 Git，提交机器可读汇总 JSON/CSV + 确定性一键复跑入口。

## 3　核心一手源码锚点（按源码实测说话，不信文案）

首批研究子代理必须逐行核对以下源码与背景文档：
- `AGENTS.md`、`docs/specs/AFK_ARENA_RESEARCH.md`、`docs/specs/STAR_DAO_GUARDIANS_AND_COMBAT_SPEC.md`、`docs/V11_COMBAT_FORMS_AND_SMART_AUTO_SPEC.md`、`docs/design/08a-tower-dao-attachment-spec.md`
- `src/data/starGuardians.ts`、`src/engine/starGuardians/engine.ts`、`src/engine/starGuardians/types.ts`
- `src/engine/combat/combatForm.ts`、`src/engine/combat/styleEffects.ts`、`src/data/daoAttachment.ts`、`src/data/gearSets.ts`、`src/data/towerBoons.ts`、`src/data/towerEvents.ts`、`src/data/pills.ts`、`src/engine/battleMedicine.ts`
- `src/data/towerEcology.ts`、`src/data/towerBestiary.ts`、`src/data/playerLoopContract.ts`（`WORLD_BOSS_SPECS`）、`src/data/grandTowerContract.ts`
- `src/engine/towerFusion.ts`、`src/engine/domainBudget.ts`、`src/engine/towerInk/`（全核心逻辑：`guardians.ts`、`forms.ts`、`skills.ts`、`moves.ts`、`exchange.ts`、`daoAspect.ts`、`artifactCombat.ts`、`attunement.ts`、`ecology.ts`、`encounters.ts`、`phases.ts`、`mortalBarrier.ts`、`demonIntrusion.ts`、`worldBossArena.ts`、`types.ts`）
- 只读查阅第一轮摘要：`git show 01baad0bd137049e746b111cd912eb5243067d86:docs/design/14g3/V15_MACRO_CONTRACT_DRAFT.md` 与 `git show d2314518422fb958b5a606eda9936bc9508a5b9f:docs/design/14g4/V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md`。

## 4　多子代理滚动波次编排（6 并发 → 完成后立即续派）

### Wave 1 · 6 路并发“源码真实机制解剖 + 120Hz 实测分化 + 竞品深拆”

| 子代理角色 | 负责范围与必交硬证据 |
|---|---|
| `W1-A` 15 护道人实装机制解剖师 | 逐一核对全部 15 位护道人在 `starGuardians.ts` 中的文案描述 vs `towerInk/guardians.ts`、`starGuardians/engine.ts`、`towerFusion.ts` 中的**真实运行代码**。逐位拆解：转数（0~11）、仙蛊（+1/+10/+20/+30）、仙窍（3/9 格）、铭刻（30/60 刻）到底触发了什么机制（聚怪/打断/充能/锁血/反伤/破定/护盾/易伤/召唤）还是仅仅加属性进 `X` 池？输出 15×4 的「真实机制 vs 纸面文案」体检表。 |
| `W1-B` 5 主兵形 × 甲乙式 × 七道附身 × 丹药/套装协同审计师 | 逐一追踪 5 种 `COMBAT_FORMS`（游龙御剑/斩岳近战/引雷天劫/千蛊瘟域/周天星轨）、甲乙式切换、7 道 `daoAspect`、套装 2/4 件与战备丹在 `towerInk/` 里的真实命中、弹道、冷却、覆盖率与和护道人的化学反应；找出“表面不同实则同质”和“互相冲突/抵消”的组合。 |
| `W1-C` 10 敌方原型 × 15 塔王 × 5 世界首领出题审计师 | 拆解 `towerEcology.ts`、`towerBestiary.ts`、`encounters.ts`、`phases.ts`、`worldBossArena.ts`、`demonIntrusion.ts`：逐项记录敌人的真实威胁模式（密集怪海/分散远程/高护盾高定力/秒杀爆发/召唤复活/弹幕压迫/时间狂暴），检查 600 关硬墙（15/30/45/50）和 5 尊世界首领到底有没有把“机制题”真正考出来。 |
| `W1-D` 120Hz 真实战场分化度矩阵实验员 | 编写纯研究脚本导入 `makeHordeSetup`/`makeWorldBossSetup`/`createArena`/`stepArena`，构造 6~8 类典型考题战场（密集群体、分散远程、高盾破壳、高压生存/秒杀前排、单体持久战、赤炉冥渊主、九幽万骨皇、焚天朱雀/太古噬界鲲），在**同资源预算**下交叉实跑多套护道人 + 主兵形 + 甲乙式 + 仙蛊/仙窍断点（如 0/10/20/30 蛊、0/3/9 窍）的对局矩阵。量化证明当前版本到底存不存在“无脑唯一最优队”以及各机制断点的真实胜负翻转率。 |
| `W1-E` 《剑与远征》经典/启程 + 《妮姬》机制质变深拆研究员 | 独立核查公开资料（附直链与查阅日期，严格区分公开事实与设计推断）：深度剖析 **12~15 个放置 RPG 殿堂级机制断点与流派原型**，至少涵盖：① AFK 经典版（罗万 +30 能量瓶、绿沙罩 3 红聚怪、狮子 +20 绝境锁血、骨王反伤一刀、戴蒙偷盾越战、魅魔控链、卢克雷蒂亚献祭单挑）；② AFK 启程（站位地形互动/阵营天赋格/赛季回响机制）；③ AFK 多赛道（种族塔/扭曲梦境/诅咒梦境/异界迷宫如何盘活冷门卡）；④《妮姬》（爆裂 I/II/III 轴配速、部位破坏/红圈打断、单体拦截 Boss 与清杂推图分化）。每例必须抽象成**不依赖攻击膨胀、适配本作 120Hz 实时水墨竞技场**的机制原语。 |
| `W1-F` 本作“机制预算兼容性”审查员 | 结合 14G2（战斗预算）与 14G3（乘区宪法）的限制，研究一个最核心的底层难题：**如何让“聚怪/打断/提前开大/多活 1 秒/破盾翻倍”这类机制在 120Hz 引擎中兑现为真实翻盘，而不会被 `targetDps × pacing / unit` 参考战反算抹平，也不会在满配时叠出无限永动机或无脑一队通吃？** 给出“机制类设计红线清单（Allowed vs Forbidden Mechanism Primitives）”。 |

### Wave 2 · 5~6 路并发“重构蓝图 + 反制矩阵 + 离线沙盒”

主控 Dot C 汇总 Wave 1 实测暴露的全部同质化与缺口后，滚动派发：
- `W2-A` **15 位护道人 V15 机制质变重构总表**：为全部 15 位护道人逐一重新定义（或保留并强化）：一句话战术标签、**仙蛊 +10/+20/+30**、**仙窍 3/9 格**、**铭刻 30/60 刻**的精确机制断点（明确区分“质变机制节点”与“平滑副属性”，要求每位角色至少有 2 个可被战报观测到秒级/几何级变化的记忆点，并与 14G4 的抽取/养成成本对齐——核心解题机制优先落在 6~7 转 + 仙蛊 20 / 3 窍可达区间，而非锁死在 9 转满铭刻）。
- `W2-B` **5~6 套标志性毕业流派作业手册（Synergy Archetypes）**：串联「护道人组合 × 5 主兵形/甲乙式 × 七道附身 × 战备丹 × 经脉分枝」，设计 5~6 套玩家一眼能懂、可抄作业、修仙味十足的标志性体系（例如：聚怪清屏流、先手充能打断流、破壳核爆流、绝境反杀/铁桶保命流、异常瘟毒/持续引爆流等）。逐套写明**成型最低门槛（对应 14G4 抽卡天数）、核心触发时序、绝对优势对局、天然天敌（被什么怪克制）**。
- `W2-C` **600 关硬墙 × 5 尊世界首领 × 15 塔王“出题宪法”**：重新编排敌方波次生态与 15/30/45/50 硬墙考题分配，确保相邻硬墙轮换不同考题（不连续出同类纯 DPS 桩），并让每尊世界首领的专属机制（煞火破壳 / 骨海滚雪球 / 拆柱断涅槃 / 吞弹星核 / 混沌双相）在托管和手动间有清晰可观测的“机制及格线 → 机制精通线”阶梯。
- `W2-D` **多赛道验货场与冷门护道人就业设计**：对照 AFK 种族塔 / 扭曲梦境 / 异界迷宫，在不新增强制日常负担的前提下（为 14G6 留好减负接口），把本作现有玩法（主塔推图、5 世界首领、心魔劫煞、塔签肉鸽、上界深渊轮换词缀）整合成 4 条职责互斥的验货赛道，证明 15 位护道人与 5 主兵形**无一人沦为永久仓管**。
- `W2-E` **交互式单文件流派与机制图谱沙盒 HTML**：输出 `docs/design/14g5/wendao-combat-archetypes-sandbox.html`（单文件、零外部依赖、离线可打开），集成：① 15 位护道人现行 vs 重构断点对比卡片（支持按阵营/职业/机制原语筛选）；② Wave 1 真实 120Hz 分化度矩阵热力图；③ 5~6 套流派 vs 8 类考题的克制关系交互矩阵（选流派看优势/死穴，选考题看推荐作业与最低门槛）；④ 老板拍板卡交互视图。

### Wave 3 · 红队反制验算、拍板卡收敛与 V15 战斗机制合同定稿

- `W3-A` **反制与霸权红队审计员**：专门攻击 Wave 2 设计的 15 位护道人与 5~6 套流派，排查：① 是否存在“带了某人就全模式必上”的绝对人权卡（类似早期罗万无解垄断）？② 是否存在“零操作自动永动无限控/无限无敌”漏洞？③ 是否把关键机制断点锁在 14G4 测出的 60+ 天极后期导致前 14 天玩家感受不到策略乐趣？④ 是否会与 14G2/14G3 的预算参考战冲突？保留所有红队反例与修正记录。
- `W3-B` **总控收口：老板 15 分钟拍板卡 + V15 战斗机制重构合同**：
  - 在 `docs/design/14g5/README.md` 最顶部强制输出 **5~8 张「产品拍板卡（Decision Cards C1~C8）」**，每张卡格式统一：`| 卡号 | 决策命题 | V13 实测痛点 | 竞品解法参考 | 方案 A（保守/快落地）vs 方案 B（彻底重构）利弊 | 推荐项 | 改动影响面 |`，让决策者 15 分钟内就能勾选定案。
  - 产出 `docs/design/14g5/V15_COMBAT_KITS_AND_ECOLOGY_CONTRACT.md`，明确每个待改引擎/数据文件、机制原语边界、可观测战报指标（首大时刻、打断次数、破盾时刻、有效命中目标数、存活时长）与分期施工顺序。

## 5　科学口径与反空谈红线

1. **禁止“只写好听的技能文案”**：任何对 V13 现状的批评必须给出精确文件路径、代码逻辑与 120Hz 实测战报数据；任何重构机制必须写清**可编码的触发条件、冷却/上限、可观测战报事件与反制天敌**。
2. **禁止靠乱加永久攻击倍率制造假分化**：如果一个护道人的仙蛊/仙窍设计只靠“全队增伤 +40%”撑场，视为不及格，必须改用“时序/几何/目标数/生存窗/破盾/转化/代价交换”等机制杠杆。
3. **四类陈述严格分栏**：公开外部资料、V13 120Hz 实测、机制推断、候选重构设计清晰隔离，不宣称未经真人试玩的“已证明好玩/留存提升”。

## 6　验收清单与已授权远端推送

交付前按顺序执行：
1. 白名单与整洁检查：仅改动 `docs/design/14g5/**` 与 `scripts/research/14g5/**`，`git diff --check` 零报错。
2. 跑 `npm run typecheck`，并逐条实际运行 `docs/design/14g5/README.md` 所列全部 120Hz 实测/汇总脚本与 HTML 内联脚本校验，确保退出码 0 且文档数字与机器输出逐一吻合。
3. 核对远端指向 `wrd233/wendao`，执行已授权推送并核验远端完整 SHA：

```bash
set -e
BRANCH=dot/14g5-combat-kits-archetypes-design
BASE=14891402409462bacffde61cc5507634e59dd128
test "$(git branch --show-current)" = "$BRANCH"
git merge-base --is-ancestor "$BASE" HEAD
test -z "$(git status --porcelain)"
BAD=$(git diff --name-only "$BASE" HEAD | grep -Ev '^(docs/design/14g5/|scripts/research/14g5/)' || true)
test -z "$BAD"
DELIVERY=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$BRANCH"
REMOTE=$(git ls-remote --heads origin "refs/heads/$BRANCH" | cut -f1)
test "$REMOTE" = "$DELIVERY"
echo "$DELIVERY"
```

最终中文汇报需依次交代：
1. **5~8 张核心拍板卡摘要**（直接给决策者看关键取舍）；
2. **V13 120Hz 实测暴露的最意外 3~5 个机制真相**（哪些护道人/兵形/首领真分化了、哪些纯属纸面贴纸）；
3. **重构后的 5~6 套标志性流派原型与多赛道分工概览**；
4. **子代理波次记录、脚本复跑结果、本地与远端完整 SHA 及交互沙盒路径**。
