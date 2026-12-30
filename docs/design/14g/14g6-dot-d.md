# 14G6 · Dot D 第二轮大 Goal ｜全周期留存节拍、40 资源与 7 副玩法减法、每日减负与轮回自动化演进设计

> 你已高水准完成第一轮 14G4（`origin/dot/14g4-daos-gacha-ecosystem` @ `d2314518422fb958b5a606eda9936bc9508a5b9f`），把抽卡分布、七大道天数撕裂、40 项资源小时矩阵和真账漏洞全部查实了。**第二轮请立刻升维，不再原地重复第一轮的财务盘点**，而是正面迎击第一轮自己暴露出的本作最大产品级危机——**“40 种资源、7 条大道、7 套深度副玩法、43+ 个披露节点、12 大境、9 神器、多世轮回叠加带来的系统过载、日常上班感与中后期疲劳”**。
> 请深度对标《剑与远征》（经典版 + 启程）、《胜利女神：妮姬》、《寻道大千 / 咸鱼之王》、《Tap Titans 2 / Antimatter Dimensions / Melvor Idle》及放置游戏学术研究（CHI *Playing to Wait* 等），吃满 **最多 6 路并发 + 滚动续派子代理** 能力，一直推进到有量化操作摩擦审计、40 资源与 7 副玩法“大手术减法清单”、全周期留存节拍剧本（0 分钟 → Day 30 → 五世 → 飞升）、可勾选的「老板 15 分钟拍板卡」、离线交互式工作台与固定远端推送。本轮仍**只读生产源码、不改 `src/**`**。请用中文汇报。

## 1　为什么需要 14G6：从“把账算平”升级到“让人每天想回来 15 分钟、越玩越爽又不累”

第一轮 14G3 与 14G4 给了一个极其清醒的诊断：哪怕把所有公式都修光滑，一个背着 **40 种资源、7 套独立副玩法（塔防/牌局/RTS/炼丹/洞府/剑匣/星战）、12 大境、5 尊世界首领、9 件神器、多世轮回和上界飞升** 的放置修仙游戏，如果缺少顶级的**节奏编排、减法纪律和自动化演进**，依然会在三个节点大面积流失玩家：
1. **首 30 分钟 ~ 首日（Day 1）**：解锁太密让人眼花，或者解锁了却“开了用不了 / 反馈平淡”，玩家睡前说不出“明天早上醒来最想干成哪一件事”。
2. **第 3 ~ 14 天（中期疲劳墙）**：7 套副玩法 + 黑市刷新 + 丹炉 + 洞府 + 宗门 + 世界首领 + 推塔全堆到脸上，从“爽快托管修仙”异化成“每天打卡 45 分钟上班”，且缺少《剑与远征》式的**交替短缺（Alternating Shortages）与阶段性机制大质变钩子**。
3. **首世轮回 → 多世 → 飞升上界（长线倦怠墙）**：如果轮回只是“倍率 ×2 然后把上一世的烦琐操作重新点一遍”，玩家到第二、三世就会厌倦；而顶级放置游戏（《Antimatter Dimensions》《Tap Titans 2》《AFK 启程》）的精髓在于 **“自动化即奖励（Automation-as-Reward）”——每一世都在永久接管上一世的重复微操，把玩家注意力释放到更高层的策略决策上！**

**本轮 14G6 必须结合真实源码与顶级竞品研究，彻底回答五个核心产品设计问题：**
1. **系统大手术（40 资源 × 7 副玩法 × 43+ 披露节点）**：哪些是必须死保的核心驱动？哪些货币/入口应当**合并、精简、后移或降级为纯可选风味**？每一条减法裁决给清“删/并之后省下多少认知与点击、损失什么、如何保护老档物权”。
2. **每日操作摩擦预算（Daily Friction Budget）**：逐一审计当前源码里一个 5 分钟党 / 15 分钟党 / 45 分钟党在不同阶段（Day 1 / Day 7 / Day 14 / Day 30 / 三世）每天要进几个页面、点几次、做几次重复操作，对标《AFK 启程》与《妮姬》的减负革命，制定硬性的**点击预算、防错过机制与一键托管/扫荡解锁阶梯**。
3. **全周期留存节拍剧本（Beat-by-Beat Pacing Script）**：精确编排 `0~5m / 5~15m / 15~60m / 首夜 8h / Day 1~3 / Day 4~7 / Day 8~14 / Day 15~30 / 首转 / 二~五转 / 飞升上界` 的完整体验曲线——每个拍点写明：主瓶颈资源（如何形成健康的“交替短缺”）、卡关类型、解锁的机制质变钩子、睡前留的预期、回归 3 分钟内兑现的爽感动作。
4. **多世轮回“去微操化”与 9 神器演进设计**：把四印轮回与 9 件太古神器重新编排为一条**“从手动练剑 → 分身托管 → 阵图铭心 → 扫荡跳关 → 宏观策略”**的自动化阶梯，确保“绝不逼玩家在第二世重复第一世已经证明掌握的机械劳动”。
5. **回归 3 分钟简报 × 战败一句话诊断 × 前路预告的信息架构**：承接 14G1/14G3/14G4 的实测痛点，设计零公式阅读成本的决策反馈模型；并在 `docs/design/14g6/README.md` 最顶部收敛为 **5~8 张可直接勾选的「老板 15 分钟拍板卡（Decision Cards）」**！

## 2　唯一基线、上游只读参考与严格写入红线

- 仓库：`wrd233/wendao`。游戏源码共同基线：`14891402409462bacffde61cc5507634e59dd128`。
- 唯一交付分支：`dot/14g6-pacing-simplification-retention`（独立云端/远端算力执行；完成后已获授权正常推送至 `origin/dot/14g6-pacing-simplification-retention`，禁止强推与触碰其他分支）。
- **第一轮产物作为上游只读输入（不要重复做第一轮财务审计，也不要拷贝其文件进本分支）**：
  - `origin/dot/14g4-daos-gacha-ecosystem` @ `d2314518422fb958b5a606eda9936bc9508a5b9f`（40 项资源四阶段矩阵、七大道天数与副玩法账本、红队误购/重复劳动清单）
  - `origin/dot/14g3-macro-numerical-blueprint` @ `01baad0bd137049e746b111cd912eb5243067d86`（600 关/破境/多世轮回/飞升生命周期模型）
  - `origin/codex/14g-design-contract` @ `HEAD`（含 `14g1-codex-a.md` 与 `14g5-dot-c.md`，注意与 Dot C 的边界：**Dot C 管战斗内机制质变与流派作业，你管系统减法、节奏剧本、日常摩擦、交替短缺、回归体验与轮回自动化演进**）

```bash
git fetch origin 14891402409462bacffde61cc5507634e59dd128
git fetch origin refs/heads/codex/14g-design-contract
git fetch origin refs/heads/dot/14g3-macro-numerical-blueprint:refs/remotes/origin/dot/14g3-macro-numerical-blueprint
git fetch origin refs/heads/dot/14g4-daos-gacha-ecosystem:refs/remotes/origin/dot/14g4-daos-gacha-ecosystem
git ls-remote --heads origin refs/heads/dot/14g6-pacing-simplification-retention
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
node --version
BASE=14891402409462bacffde61cc5507634e59dd128
git checkout -B dot/14g6-pacing-simplification-retention "$BASE"
git rev-parse HEAD
npm ci
```

### D（14G6）的写入白名单（严格零冲突铁律）

1. **只允许新增/修改**：
   - `docs/design/14g6/**`
   - `scripts/research/14g6/**`
2. **严禁修改任何其他文件**：
   - 严禁修改 `src/**`、`package.json`、`package-lock.json`、`tsconfig*.json`、`vite.config.ts`
   - 严禁修改 `docs/design/14g/**`、`14g1/**`、`14g2/**`、`14g3/**`、`14g4/**`、`14g5/**` 及其他线脚本
3. **运行规范**：沿用仓库锁定 `./node_modules/.bin/esbuild` + `node` 一键复跑（零新增依赖），所有摩擦计数、披露密度曲线、交替短缺时序和回归兑现数据均由真实导入源码的确定性脚本产出。

## 3　核心一手源码锚点（基于真实代码与已有架构，不空想重做一款新游戏）

首批研究子代理必须逐行核对以下一手材料：
- `AGENTS.md`、`docs/design/01-core-constitution.md`、`03-disclosure-topology-and-onboarding.md`、`05a-seven-daos-and-minigame-convergence.md`、`09-progressive-economy-and-onboarding-master-spec.md`、`11-player-loop-worldboss-and-dao-cap.md`、`12-five-domains-disclosure-and-suppression-spec.md`、`13a-afk-strong-onboarding-design.md`、`13b-afk-idle-juice-and-pacing-design.md`、`docs/specs/AFK_ARENA_RESEARCH.md`
- 披露、引导、日常与自动化源码：
  - `src/data/fiveDomainsContract.ts`（`FIVE_DOMAIN_TABS`、`DISCLOSURE_REGISTRY` 43+ 节点）
  - `src/data/playerLoopContract.ts`（`DailyBeatId`、`FUTURE_HORIZON_SYSTEMS`、`WORLD_BOSS_DAILY_TICKETS`/`TICKET_CAP=6`、`REINCARNATION_ARTIFACTS`、`REINCARNATION_GATE_SPECS`）
  - `src/data/strongTutorials.ts`、`src/data/milestoneScripts.ts`、`src/data/mainQuest.ts`
  - `src/engine/disclosureEngine.ts`、`src/engine/resourceDisclosure.ts`、`src/engine/tutorialDirector.ts`、`src/engine/chainedOnboarding.ts`、`src/engine/onboardingProgress.ts`、`src/engine/milestoneDirector.ts`、`src/engine/futureHorizonEngine.ts`、`src/engine/horizonMilestones.ts`
  - `src/engine/offlineEngine.ts`、`src/engine/offlineReturnEngine.ts`、`src/engine/idleChestEngine.ts`、`src/engine/cofferEvolutionEngine.ts`、`src/engine/frontierRushEngine.ts`、`src/engine/towerAutoEngine.ts`、`src/engine/smartNextAction.ts`、`src/engine/bottleneckDiagnosis.ts`、`src/engine/heartDemonEngine.ts`
  - `src/engine/prestigeEngine.ts`、`src/engine/reincarnationArtifactEngine.ts`、`src/engine/ascensionEngine.ts`、`src/engine/cloneEngine.ts`、`src/engine/sectEngine.ts`、`src/engine/alchemyEngine.ts`、`src/engine/caveBlueprint.ts`
  - `scripts/research/v13IdlePacingSim.ts`
- 只读查阅第一轮成果：`git show d2314518422fb958b5a606eda9936bc9508a5b9f:docs/design/14g4/w2-a/HOUR_MATRIX.md`、`w2-b/README.md`、`V15_HORIZONTAL_ECOSYSTEM_CONTRACT.md` 与 `git show 01baad0bd137049e746b111cd912eb5243067d86:docs/design/14g3/w1-c-realms.md`、`W1-E-lifecycle.md`。

## 4　多子代理滚动波次编排（6 并发 → 完成后立即续派）

### Wave 1 · 6 路并发“源码披露/摩擦量化 + 顶级放置留存与减负标杆深拆”

| 子代理角色 | 负责范围与必交硬证据 |
|---|---|
| `W1-A` 43+ 披露节点与前 7 天认知密度审计师 | 编写脚本直接解析 `fiveDomainsContract.ts`（`DISCLOSURE_REGISTRY`）、`strongTutorials.ts`、`mainQuest.ts`、`FUTURE_HORIZON_SYSTEMS`，按关号（1~600）与自然进度时间轴画出**系统解锁爆发曲线**。精准标出“单小时连弹 4+ 新系统的认知雪崩段”“解锁后长时间用不上的空挂节点”“120 分钟后突然无新钩子的真空带”。 |
| `W1-B` 每日操作摩擦与重复劳动量化师 | 逐系统统计当前版本中 5 分钟党 / 15 分钟党 / 45 分钟党在 **Day 1 / Day 3 / Day 7 / Day 14 / Day 30 / 三世** 的完整日常动作树（必须进入的场景数、必填决策数、最低点击步数、重复手动劳役如反复种草/压炉/刷新黑市/打已掌握副玩法/重复推旧关）。量化每个系统消耗的注意力 vs 给出的有效成长比（Return-per-Click / Return-per-Minute）。 |
| `W1-C` 40 资源与 7 副玩法“去留解剖师” | 结合 14G4 `w2-a/matrix.json` 的 40 项资源与 7 套副玩法（塔防/牌局/RTS/炼丹/洞府/剑匣/星战），逐项按 4 维打分：**① 不可替代的玩法心流；② 认知理解成本；③ 对主线的有效反馈清晰度；④ 是否已沦为僵尸货币/重复打工**。输出全量 40 资源 + 7 副玩法体检档案，标记出所有“高成本低回响”的冗余节点。 |
| `W1-D` 回归闭环、卡关体验与自动化阶梯审计师 | 审查 `offlineReturnEngine.ts`、`cofferEvolutionEngine.ts`、`frontierRushEngine.ts`、`bottleneckDiagnosis.ts`、`smartNextAction.ts`、`towerAutoEngine.ts`、`cloneEngine.ts`、`caveBlueprint.ts`、`prestigeEngine.ts`、`reincarnationArtifactEngine.ts`：检查玩家离线 2h / 8h / 24h 回归后实际能完成几件事、是否存在“睡醒收完菜还是原地卡死”、当前跨世保留了哪些自动化（如阵图铭心/前世道忆/分身）又丢掉了哪些导致二世重演繁琐手动。 |
| `W1-E` 《剑与远征》经典/启程 + 《妮姬》留存与减负深拆研究员 | 独立核查公开资料（附直链与查阅日期，严格分栏公开事实与设计推断）：① AFK 经典版前 30 天解锁节拍与“金币/经验/粉尘”交替短缺结构；② **AFK 启程每日减负革命**（如何压缩日课到 10~15 分钟、赛季手册托底低频玩家、时光之峰消除错过焦虑、一键共鸣与自动连续推关）；③《妮姬》前哨基地期待感、每日拦截战快速扫荡与周期目标编排。提炼可直接落到本作的 6~8 条硬规则。 |
| `W1-F` 修仙放置钩子 + 转生自动化标杆研究员 | 独立核查公开资料与经典研究（附直链与查阅日期）：① 修仙/开箱放置代表作（如《寻道大千》《咸鱼之王》等品类公开机制与分析）的前 30 分钟超高密度正反馈、渡劫破境仪式感与短期“再差一点就能突破”的期待设计；② 《Tap Titans 2》《Antimatter Dimensions》《Melvor Idle》的 **Automation-as-Reward（每一世转生解锁自动化、淘汰上一世手操层）** 设计谱系；③ CHI 2018《Playing to Wait》关于“计划感（Anticipation）与回归兑现窗口”的核心机制。 |

### Wave 2 · 5~6 路并发“大手术减法方案 + 全周期剧本 + 自动化阶梯 + 交互工作台”

主控 Dot D 汇总 Wave 1 证据后，滚动派发：
- `W2-A` **40 资源与 7 副玩法「系统减法与收编宪法」**：给出态度鲜明、不和稀泥的四分类重构裁决表：
  1. **核心常驻层（Core Spine）**：每日 15 分钟必看的主干循环（资源压到玩家 5 秒能数清的核心口袋）；
  2. **合并/隐藏中间币层（Consolidated / Auto-Absorbed）**：把无决策意义的中间碎片/副材料直接合并或退居后台自动转化；
  3. **周常/可选深度游乐场（Opt-in Playgrounds）**：将 7 套重度副玩法从“每日上班打卡”改造成“随时想玩就爽一把、首次通关拿永久质变/高额加速、之后全自动扫荡或按周结算”的可选游乐场；
  4. **老档物权零损迁移规则**：任何合并/退场货币给出精确 1:1 折算与历史纪念保留方案。
- `W2-B` **全周期留存节拍剧本（0 分钟 → Day 30 → 五世 → 飞升）**：按时间窗口精确编排 **11 个关键人生节拍**：`0~5m / 5~15m / 15~60m / 首夜 8h 回归 / Day 1~3 / Day 4~7 / Day 8~14 / Day 15~30 / 首转启世 / 二~五转 / 飞升上界`。每个节拍严格落表：① 对应关段与大境；② 此时主卡点资源（设计健康的“交替短缺”循环，避免 30 天全程只卡同一种东西）；③ 解锁的 1 个“肉眼可见质变钩子”；④ 睡前给玩家留下的唯一期待；⑤ 明早 3 分钟内能连推几关/点完哪 3 件事；⑥ 与 `fiveDomainsContract.ts` 披露表的精确调整对照。
- `W2-C` **每日操作摩擦预算与“减负宪法”**：为 5 分钟党 / 15 分钟党 / 45 分钟党制定可审计的硬上限指标（如 5 分钟党 ≤3 个核心入口 / ≤10 次操作可拿满 ≥80% 日常基础成长；15 分钟党拿满 ≥95% 且含 1 次策略实验或首领攻坚；45 分钟党靠副玩法研究/首领高分/多流派尝试获取“提前解锁与荣誉上限”，而非靠重复机械劳动碾压低频党）。设计具体的“防错过蓄积上限”（如扩充/对齐世界首领 3 日蓄票、丹炉/灵田/宗门/黑市的离线自动托管与一键收菜）。
- `W2-D` **多世轮回“Automation-as-Reward”演进蓝图**：重新编排第 1 世 → 第 5 世 → 飞升上界以及 9 件太古神器的体验分工——明确每一世**永久自动化接管了哪一层旧微操**（例：首转接管旧域跳关与基础冲穴，二转接管丹阵常规循环与旧首领扫荡，三转接管宗门委派与词条自动留优……），同时**释放出哪一层新的高阶策略选择**（无缝对接 14G5 的多赛道流派与上界词缀），杜绝“每一世从头点一遍同一批按钮”。
- `W2-E` **回归 3 分钟简报 × 战败一句话诊断 × 前路预告信息架构规范**：基于 14G1/14G3/14G4 实测痛点，设计“绝不堆砌公式、3 秒给行动”的三块核心反馈面板规范：① 离线回归 3 分钟简报（直接把昨晚产出翻译成“今早可做的 1~2 件大事 + 离下次破境还差什么”）；② 战败诊断（只给 1 条当下最高杠杆动作，展开才看 14G1/14G2 真实代价与破境延迟）；③ 前路三站预告（让人永远知道 20 分钟后、今晚睡前、3 天后各自有什么好玩的新东西在等他）。
- `W2-F` **交互式单文件全周期节拍与系统减法工作台 HTML**：输出 `docs/design/14g6/wendao-pacing-simplification-workbench.html`（单文件、零外部依赖、离线可打开），集成：① 披露密度曲线（V13 现行 vs V15 重排 1~600 关）；② 5/15/45 分钟党每日点击与耗时摩擦对比仪表盘；③ 40 资源 × 7 副玩法四分类裁剪交互表（支持筛选“保留/合并/可选/自动化”）；④ 11 节拍时间轴与轮回自动化阶梯；⑤ 老板拍板卡交互视图。

### Wave 3 · 红队体验反审、拍板卡收敛与 V15 体验架构合同定稿

- `W3-A` **体验红队反审员**：专门挑刺 Wave 2 方案：① 减法会不会“减掉修仙沉浸感和老玩家最爱的玩法”？② 自动化太早开启会不会让前期变成无聊纯挂机数值条、失去互动乐趣？③ 交替短缺会不会在某些低频画像下演化成“所有资源一起卡死”？④ 披露节点后移会不会和现行 `fiveDomainsContract.ts` / `mainQuest.ts` / 强引导（13G1）冲突？保留全部冲突点与兜底方案。
- `W3-B` **总控收口：老板 15 分钟拍板卡 + V15 节奏与减法重构合同**：
  - 在 `docs/design/14g6/README.md` 最顶部强制输出 **5~8 张「产品拍板卡（Decision Cards D1~D8）」**，格式与 14G5 对齐：`| 卡号 | 决策命题 | V13 实测痛点 | 竞品解法参考 | 方案 A（温和改良）vs 方案 B（果断做减法/重排）利弊 | 推荐项 | 老档与代码影响面 |`。
  - 产出 `docs/design/14g6/V15_PACING_AND_SIMPLIFICATION_CONTRACT.md`，列清与 14G1/14G3/14G4/14G5 的耦合边界、可先落地的低风险减负项、需等 V15 统一调整的披露与轮回重排项。

## 5　科学口径与反空谈红线

1. **体验设计也要用代码数据说话**：披露拥堵度、每日点击/场景切换次数、离线 2h/8h/24h 兑现步数、资源重叠度必须由 `scripts/research/14g6/**` 直接解析 `14891402` 真实源码统计出来，禁止凭印象说“感觉系统有点多”。
2. **明确区分“学术/竞品启发”与“已验证结论”**：绝不宣称“照这套剧本改完次留/7 留必涨 X%”；每条节奏设计都必须附带一个**可证伪的本地仿真检验指标或真人试玩观察题**（如“无讲解试玩 15 分钟后，玩家能否准确说出下一次上线想先做什么”）。
3. **保护已交付心血，做聪明的减法**：7 套副玩法凝聚了大量玩法心血，减法的核心原则不是“一刀全删”，而是**“把强制日课变成自愿游乐场、把重复劳役变成轮回自动化奖励、把冗余中间币收进后台自动流转”**，只在确属纯噪音处建议彻底退场。

## 6　验收清单与已授权远端推送

交付前按顺序执行：
1. 白名单与整洁检查：仅改动 `docs/design/14g6/**` 与 `scripts/research/14g6/**`，`git diff --check` 零报错。
2. 跑 `npm run typecheck`，并逐条实际运行 `docs/design/14g6/README.md` 所列全部审计/量化脚本与 HTML 内联脚本校验，确保退出码 0 且文档关键数字与脚本输出一致。
3. 核对远端指向 `wrd233/wendao`，执行已授权推送并核验远端完整 SHA：

```bash
set -e
BRANCH=dot/14g6-pacing-simplification-retention
BASE=14891402409462bacffde61cc5507634e59dd128
test "$(git branch --show-current)" = "$BRANCH"
git merge-base --is-ancestor "$BASE" HEAD
test -z "$(git status --porcelain)"
BAD=$(git diff --name-only "$BASE" HEAD | grep -Ev '^(docs/design/14g6/|scripts/research/14g6/)' || true)
test -z "$BAD"
DELIVERY=$(git rev-parse HEAD)
git push origin "HEAD:refs/heads/$BRANCH"
REMOTE=$(git ls-remote --heads origin "refs/heads/$BRANCH" | cut -f1)
test "$REMOTE" = "$DELIVERY"
echo "$DELIVERY"
```

最终中文汇报需依次交代：
1. **5~8 张核心拍板卡摘要**（直接给决策者做 15 分钟勾选）；
2. **源码量化审计暴露的 3~5 个最扎心体验痛点**（披露雪崩点、每日摩擦点击数、40 资源/7 副玩法最大减负机会、跨世重复劳役）；
3. **重排后的全周期核心节拍与“轮回自动化阶梯”概览**；
4. **子代理波次记录、脚本复跑结果、本地与远端完整 SHA 及交互工作台路径**。
