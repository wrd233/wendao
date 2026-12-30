# 11g2 · 第一轮大 Goal（电脑 2 · Codex B）：五尊世界 BOSS「割草 × 攻坚」实时战斗引擎 × 太古神器战内规则 × 柔性凡胎界壁 × 10e 防崩坏融合

> **三路跨电脑并行总览（2 轮收官 · 当前第 1 轮）**：
> - **电脑 1 · Codex A**（[11g1-codex-a-round1-goal.md](11g1-codex-a-round1-goal.md)）：分支 `codex/v11-r1-macro-caps-rebirth` —— 境界上限、大道自然经验、早期护道人、世界 BOSS 局外经济、轮回四印、9 件太古神器与 V21 存档。
> - **电脑 2 · Codex B（本 Goal）**：分支 `codex/v11-r1-worldboss-combat-artifacts` —— 全部实时战斗引擎：5 尊世界 BOSS「割草 × 挑战 BOSS」120Hz 实时战斗与 AI、太古神器战内规则（护体太古剑域 / 旧域缩地连跳 / 洪钟镇界等）、柔性凡胎界壁、护道人/大道破限与 `10e` 同域防崩坏预算融合、以及全量 `balanceAudit` 护航。
> - **会话 3 · Antigravity**（[11g3-antigravity-round1-goal.md](11g3-antigravity-round1-goal.md)）：分支 `agy/v11-r1-player-loop-ui-craft` —— 世界 BOSS 大厅/HUD/Canvas 渲染器、神器殿、10 分钟首发护道人、每日四拍与前路三站全套水墨 UI。
> - **共享只读契约已预提交冻结**：`src/types/game.ts` 与 `src/data/playerLoopContract.ts` 已在基线分支提交推送，**第 1 轮严禁修改这两个文件与 `src/store/**`**，确保第 2 轮三分支合并 **0 冲突**！

---

以下正文可直接完整发给 **电脑 2 的 Codex（Codex B）** 执行：

---

请作为《问鼎长生录》**实时战斗引擎、世界 BOSS 割草攻坚、神器战内机制与防崩坏数值架构师（Codex B · 第 1 轮）**，深入全面地完成 [docs/design/11-player-loop-worldboss-and-dao-cap.md](docs/design/11-player-loop-worldboss-and-dao-cap.md) 的全部战斗侧、属性侧与防崩坏侧核心引擎。

### 一、跨电脑 Git 启动铁律（开工前必做）
```bash
git fetch origin
git checkout -B codex/v11-r1-worldboss-combat-artifacts origin/agy/v9-grand-tower-ui-and-integration
```
完成后全部改动必须提交至 `codex/v11-r1-worldboss-combat-artifacts` 并 **`git push -u origin codex/v11-r1-worldboss-combat-artifacts`**，以供跨电脑第 2 轮合拢！

### 二、必读规范与只读共享契约
1. `docs/design/01-core-constitution.md`（宪法与负面清单）
2. `docs/design/11-player-loop-worldboss-and-dao-cap.md`（重点精读第四、五、六节）
3. `docs/design/10e-unified-numerical-and-implementation-contract.md`（同域防崩坏总预算红线）
4. `docs/specs/STAR_DAO_GUARDIANS_AND_COMBAT_SPEC.md`（`1680×1050` 大战场与实体护道人）
5. **共享只读契约（只读导入，严禁改动）**：`src/data/playerLoopContract.ts`、`src/types/game.ts`、`src/data/grandTowerContract.ts`

### 三、严格文件所有权边界（零合并冲突红线）
* **你独占新建的模块（均须配高覆盖单元测试）**：
  1. `src/engine/towerInk/worldBossArena.ts` + `src/engine/towerInk/worldBossArena.test.ts`
  2. `src/engine/towerInk/artifactCombat.ts` + `src/engine/towerInk/artifactCombat.test.ts`
  3. `src/engine/towerInk/mortalBarrier.ts` + `src/engine/towerInk/mortalBarrier.test.ts`
* **你独占修改的既有文件**：
  * `src/engine/towerInk/types.ts`、`src/engine/towerInk/index.ts`、`src/engine/towerInk/chainPush.ts`、`src/engine/towerInk/guardians.ts`、`src/engine/towerInk/exchange.ts`、`src/engine/towerInk/motion.ts`
  * `src/engine/towerFusion.ts`
  * `src/engine/modifierEngine.ts`、`src/engine/attributeEngine.ts`、`src/engine/domainBudget.ts`
  * `src/engine/balanceAudit.test.ts` 及上述文件对应的既有 `.test.ts` 单测文件
* **绝对禁止修改（属于 Codex A / Antigravity / 冻结基线 / 第 2 轮连线）**：
  * `src/types/game.ts`、`src/data/playerLoopContract.ts`、`src/store/**`、`src/components/**`
  * `src/engine/combat/worldBossRenderer.ts`（由 Antigravity 独占实现渲染，但你需在 `worldBossArena.ts` 暴露干净的只读实体坐标与特效事件供其直接绘制！）
  * 一切 Codex A 独占文件（`src/data/daoLadder.ts`、`src/engine/{realmCapEngine,daoMasteryEngine,reincarnationArtifactEngine,worldBossMetaEngine,futureHorizonEngine,daoLadderEngine,prestigeEngine,saveEngine,caveGrid,alchemyEngine}.ts`、`src/engine/starGuardians/**`、`src/engine/natalCraft/growth/{index,training}.ts`）

---

### 四、五大核心工程交付物（把“割草 × 攻坚”手感与数值做透）

#### 交付 1 · `src/engine/towerInk/worldBossArena.ts`：五尊世界 BOSS「割草 × 挑战 BOSS」120Hz 实时战斗引擎
直接复用 `towerInk` 的战场物理、主角操控（全托管 + `WASD`/鼠标/闪避/战技/大招 0 延迟手操）、实体 AI 护道人小队与 `1680×1050`（或兼容既有逻辑坐标映射）空间规则，打造极爽的**“清小怪 = 给 BOSS 上核弹”**引擎：

- **双模式统一状态机**：
  - **`daily_raid`（75 秒多管血割草讨伐）**：BOSS 拥有 `WORLD_BOSS_MAX_BARS = 30` 管阶梯递增血条（第 `k` 管血量 = `barBaseHp * 1.13^(k-1)`，确保变强 1 倍肉眼多碎 5~6 管血！）；每打碎 1 管血瞬间触发 `barShatterEvents`（全屏灵珠爆发 + 阶段播报），打满 30 管提前凯旋或 75 秒倒计时结束平稳结算；
  - **`true_kill`（120 秒三阶段真身斩杀）**：BOSS 拥有完整真身总血量，于 `65%` 与 `30%` 触发阶段狂暴跃迁；打空血量即 `victory: true`，超时或主角阵亡即 `victory: false`。
- **五尊世界 BOSS 差异化「割草打 BOSS」核心机制（全部实装、可测、零换皮！）**：
  1. **`red_furnace_lord`（1 号 · 赤炉冥渊主 · 万妖护体割草炸盾）**：
     - 每 18 秒展开 `75%` 减伤冥渊厚壳（`shieldHp`），四周涌出 `24~32` 只低血冥炉妖潮；
     - 每割死 1 只妖潮小怪，自动生成 1 枚追踪 BOSS 的**「噬主煞火弹（`homingFlames`）」**，命中削盾 **`4.5%`**（携带 `world_bell` 翻倍至 `9%`）；
     - 护盾归零当场炸碎，BOSS 进入 **`8 秒` 瘫痪易伤（全队最终伤害 `×2.8`）**！
  2. **`nether_bone_emperor`（2 号 · 九幽万骨皇 · 招魂骨海 + 魂火滚雪球）**：
     - 持续刷新高密度骨兵潮 + 每 12 秒刷一只逃窜「金骨贪灵」；
     - 每割杀 `10` 只小怪叠 1 层**「杀意沸腾（最高 `20` 层）」**（每层范围 `+3%`、攻速频 `+2.5%`、全队终伤 `+4%`；携带 `world_bell` 每 5 只叠 1 层）；
     - 骨兵/贪灵死亡概率掉落地面**「碧绿魂火（`soulOrbs`）」**，主角磁吸拾满 5 颗立刻朝骨皇齐射一轮高额「万魂穿心箭雨」！
  3. **`vermilion_phoenix`（3 号 · 焚天朱雀残灵 · 火羽妖柱断涅槃）**：
     - 每 22 秒（或真身掉至 `65%/30%`）腾空开始 `9 秒`「焚天涅槃」读条，场地三角刷出 **3 座实体「火羽献祭柱（`pillars`）」**且每座周围刷出一团护柱火灵；
     - 割草清火灵并拆掉全部 3 座妖柱：瞬间打断涅槃把朱雀拍落地面进入 **`7 秒` 眩晕易伤（`×2.5`）**，且每拆 1 座柱爆出 **6 颗「满怒灵珠」**磁吸后全队立刻满怒连开大招！未及时拆完则 BOSS 回护盾并释放全屏火雨预警圈。
  4. **`abyss_kun`（4 号 · 太古噬界鲲 · 吞弹星核反吐核爆）**：
     - BOSS 定期扫射扇形/环形星渊弹幕并召出「星渊幼鲲群」，场地中央常驻 **「反噬星核（`starCore`）」**；
     - 主角极限擦弹（`+14%`）、龙公/气海老祖护道人挡弹（`+3%`）及割杀幼鲲（`+5%`）均向星核充能；蓄满 `100%` 立即（或按大招键）引爆**「星核反噬」**：清空全屏敌方弹幕并按吞弹数反向轰击 BOSS 巨额无视护甲真伤 + 5 秒破防！
  5. **`chaos_sovereign`（5 号 · 混沌原初魔神 · 混沌双相轮转）**：
     - 按自然周/种子组合轮转上述两套机制（例：割草炸盾 + 魂火滚雪球，或火羽妖柱 + 反噬星核）并叠加混沌深渊增压。
- **纯净渲染快照接口（零耦合对接 Antigravity 的 `worldBossRenderer.ts`）**：
  - 导出 `createWorldBossArena(setup, seed)`、`stepWorldBossArena(arena, input?)`、`readWorldBossLiveHud(arena): WorldBossLiveHud`、`readWorldBossRenderSnapshot(arena): WorldBossRenderSnapshot`（含 BOSS 位置/护盾/读条/阶段、全部小怪、妖柱坐标与血比、追踪煞火、地面魂火/满怒球、星核充能度、碎管震屏与清屏事件）与 `finalizeWorldBossOutcome(arena): WorldBossBattleOutcome`。
- **托管与手操双优 AI（同步升级 `towerInk/guardians.ts`）**：
  - 全托管模式下主角与护道人自动识别并优先清理妖潮、集火献祭柱、磁吸地面魂火/满怒球与躲主红圈；
  - 用确定性仿真在单测中验证：同战力下全托管稳定打出手动满发挥的 **`78% ~ 88%`**，而手操主动绕柱拆柱/精准擦弹可稳定拉开 **`+15% ~ +28%`** 上限优势！

#### 交付 2 · `src/engine/towerInk/artifactCombat.ts`：太古轮回神器战内规则引擎
直接读取 `state.reincarnationArtifacts?.owned`（缺省安全返回零增益，绝不影响旧测试），实现 9 件神器在战斗与连闯中的真实规则效应：
1. **`ten_thousand_swords_box`（万剑归宗匣）**：
   - 在 `towerInk` 战斗中常驻展开**「护体太古剑域」**（按星级半径 `140..280px` 自动周期斩杀域内小怪，5★ 每累计斩杀 12 怪额外齐射无视防御太古剑雨轰击首领）；
   - 当当前塔层 `stage <= state.towerPeakWave`（历世已通关旧层）时，全队伤害直接乘以 **`×2.5 ~ ×4.0`**（实现第 2 世转生后极速割草碾穿前世 1~200 层的炸裂爽感！）；
2. **`spring_autumn_mirror`（春秋轮回镜）**：
   - 导出 `planOldDomainSpeedSkip(state, currentStage, estimatedClearSec)`：处于历世已通旧域（`currentStage < state.towerPeakWave`）且预计清关极快（碾压态）时，无缝连闯直接**「缩地成寸」连跳 5 关（5★ 跳 10 关，严禁跳过未首通层或第 50 关镇域妖王）**，并返回跳过关列表供连闯结算一次性补发全部基础灵石；
3. **`world_bell`（镇世镇魂钟）**：
   - 世界 BOSS 战割草炸盾与杀意叠层效率 `×2.0 ~ ×3.2`；5★ 时最后 15 秒触发**「洪钟镇界」**（全队攻速 `+45%` 且暴击率锁 `100%`）；
4. **`demon_blood_gourd` / `primordial_dao_stele` / `eternal_chronicle` / `star_myriad_seal`**：
   - 统一导出 `artifactCombatModifiers(state, context)`（`star_myriad_seal` 5★ 开场全队护道人 `100%` 满怒；`primordial_dao_stele` 按七道总阶位给独立增伤；`eternal_chronicle` 按其他神器件数叠攻防 + 3/6/9 件全局收藏羁绊）！

#### 交付 3 · `src/engine/towerInk/mortalBarrier.ts`：柔性凡胎界壁（中长线首世 `1~200` 关防穿破而不死锁）
- 当 `state.grandTowerScale === 600` 时，检查当前挑战关 `stage` 是否越过了玩家当前世次对应的 `REINCARNATION_GATE_SPECS[min(reincarnationCount, 3)].barrierStartStage`（如第 1 世为第 `201` 关），且尚未斩杀当世对应世界 BOSS：
  - 返回柔性界壁系数 `barrierDamageTakenMult`（未破界壁且无尊者大道时，敌方承受伤害压缩至 `~0.18` 形成极清晰的“凡胎极限阻力”信号与战前提示）；
  - **严格遵守宪法“首世极难可达、绝不死锁空气墙”**：每拥有 1 条高阶大道（5/6/7 重）或斩杀对应世界 BOSS / 完成本世轮回，界壁压制逐级削弱直至彻底归零（`1.0`），确保第 1 世普通玩家顺理成章在 200 关冲刺轮回拿首件神器，同时硬核单世专精者理论上依然可凭尊者大道硬破！

#### 交付 4 · 融合 `modifierEngine.ts`、`attributeEngine.ts`、`domainBudget.ts`、`towerFusion.ts` 与 `chainPush.ts`
- **纯净读取 V11 字段（零依赖 Codex A 未合入模块！）**：
  - 直接从只读契约 `src/data/playerLoopContract.ts`（`DAO_CAP_OVERRIDE_TABLE`、`REINCARNATION_ARTIFACT_MAP`、`WORLD_BOSS_MAP`）和 `state.{daoMastery, reincarnationArtifacts, worldBoss}` 读取数据；
  - 在 `modifierEngine.ts` & `attributeEngine.ts` 接入：
    - 大道自然阶位（`Math.max(state.daoTiers[id] ?? 0, state.daoMastery?.naturalTier?.[id] ?? 0)`）的常态增益（剑道剑伤/破定、心道护道承接、脉道血盾、丹道战备丹放大）；
    - 太古神器收藏倍率与 3/6/9 件羁绊；
    - 世界 BOSS《镇世碑》永久纪念光环；
- **铁守 `10e` 防崩坏预算红线（`domainBudget.ts` + `towerFusion.ts`）**：
  - **旧域碾压区（`stage <= state.towerPeakWave`）**：允许太古神器（万剑归宗匣 `×2.5~4.0`、春秋镜缩地连跳）与大道尊者破限全额释放，做到“转生后 20 分钟爽穿前世 200 关”；
  - **全新前沿未通域（`stage > state.towerPeakWave`）**：所有神器常驻伤害增益、大道破限溢价与护道人超额战力必须受控并入 `domainBudget.ts` 的 `P × B` 收敛框架（单道尊者享有前沿上限提升，但绝不击穿大乘 `D/A ≤ 5.8×` 历史防崩坏红线！）；
- **`towerFusion.ts` 新增 `makeWorldBossSetup(state, bossId, mode)`**：把玩家真实武器、兵形、护道人小队、大道附身与太古神器一键封箱送入 `createWorldBossArena`。

#### 交付 5 · 全量 `balanceAudit.test.ts` 与战斗仿真断言
- 保持原有全部测试 100% 绿灯；
- 新增 V11 专项防崩坏与手感回归测试：
  1. 5 尊世界 BOSS 各自在 75s `daily_raid` 与 120s `true_kill` 下完整跑完 120Hz 仿真（无 NaN、无越界、性能实体数稳控在预算内：同屏怪 ≤ 64、子弹 ≤ 96）；
  2. 证明「割草炸盾」「杀意滚雪球」「拆柱断涅槃」「吞弹星核」四种机制均真实触发并显著抬升对 BOSS 有效 DPS（清怪组 DPS 显著高于忽略小怪纯木桩组）；
  3. 证明全托管 vs 手操 DPS 比值稳落 `0.78 ~ 0.88`；
  4. 证明佩戴启世神器「万剑归宗匣」回打前世 `1~200` 关清关耗时缩短 ≥ 60%，且在新前沿大乘期依然严守 `D/A ≤ 5.8×` 防崩坏红线！

### 五、验证与推送红线
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test -- --maxWorkers=4 --testTimeout=30000
npm run build
```
全部通过后提交并推送：
```bash
git add -A
git commit -m "feat(v11-r1-b): implement 5 world boss horde-raid combat engine, artifact combat rules, mortal barrier & 10e budget integration"
git push -u origin codex/v11-r1-worldboss-combat-artifacts
```
汇报清单须包含：修改文件列表、5 尊世界 BOSS 托管/手操实测数据表（碎管数/触发次数/总伤）、启世神器旧域提速数据、`D/A` 预算回归对照表，以及留给第 2 轮 `towerActions` 连线的简洁入口签名。
