# 13g2 · 大 Goal（Codex B）：《剑与远征》级「放置数值爽点重构 × 阶梯质变 × 解锁节拍调优 × 探索性放置系统引擎」

> **双路并发总览（零合并冲突架构）**：
> - **基线分支**：`origin/agy/v11-r2-integration`（已合入 V12 五域恒定架构、600 关唯一披露真相源 `disclosureEngine.ts` 与偏爽快型道压 `realmSuppression.ts`）。
> - **Codex A（`13g1`）**：分支 `codex/13g1-afk-strong-onboarding` —— 独占前端强引导遮罩、解锁仪式 UI、`App.tsx`、`src/components/**` 与 `worldStore.ts` 引导小钩子。
> - **Codex B（本 Goal）**：分支 `codex/13g2-afk-idle-juice-pacing` —— 独占**全部数值经济、放置爽点曲线、600 关功能解锁节拍深调、探索性创新放置引擎、V21 可选状态扩展与多时间尺度仿真审计**！
> - **严格零冲突边界**：本分支**严禁修改** `src/App.tsx`、`src/components/**`、`src/store/**`、`src/styles/**`、`public/**`！所有新增系统的状态变更一律导出为纯 TypeScript `xxxPatch(state)` 引擎函数 + 完备单测，留待最终合拢轮一键接入 UI 与 Store，保证 0 合并冲突。

---

以下正文可直接完整复制发给 **Codex B** 执行：

---

请作为《问鼎长生录》**首席放置游戏数值策划与系统经济架构师（13g2）**，深度剖析《剑与远征》（AFK Arena）及其他头部放置 RPG 令人“前 30 分钟停不下来、睡醒 8 小时必有大惊喜、卡关后一夜破壁连推 10 关、玩一个月还想换阵容试构筑”的底层数值与解锁秘密，对本游戏当前的 **600 关数值曲线、功能解锁节拍、境界道压体验与放置爽点系统** 进行一次**有深度的探索性重构与仿真验证**。

### 一、Git 启动约定
```bash
git fetch origin
git checkout -B codex/13g2-afk-idle-juice-pacing origin/agy/v11-r2-integration
```
完成后提交并推送至 `origin/codex/13g2-afk-idle-juice-pacing`。

### 二、必读上下文（先用数据看清现行曲线的真实体感）
1. `docs/design/12-five-domains-disclosure-and-suppression-spec.md` & `src/data/fiveDomainsContract.ts`（V12 五域披露总表与道压常数）
2. `docs/specs/AFK_ARENA_RESEARCH.md` & `docs/design/10e-unified-numerical-and-implementation-contract.md` & `docs/design/11-player-loop-worldboss-and-dao-cap.md`
3. 现行数值与解锁核心文件：
   - `src/data/grandTower.ts`、`src/data/grandTowerContract.ts`、`src/data/balance.ts`、`src/data/playerLoopContract.ts`
   - `src/engine/disclosureEngine.ts`、`src/engine/realmSuppression.ts`、`src/engine/realmCapEngine.ts`
   - `src/engine/offlineEngine.ts`、`src/engine/resourceDisclosure.ts`、`src/engine/natalCraft/growth/training.ts`
   - `src/engine/balanceAudit.test.ts`（了解必须守住的防崩坏红线！）

---

### 三、核心探索命题（请大胆批判现状，拿出你自己的深度设计想法！）

请先做一轮硬核审计并写进 `docs/design/13b-afk-idle-juice-and-pacing-design.md`，然后把真正高价值的方案落成可运行的纯 TypeScript 引擎与仿真验证：

#### 探索方向 1 · 打造《剑与远征》式「锯齿波爽点（Sawtooth Spikes）」与「阶梯质变节点」
放置游戏最忌讳“每升一级 +3%，推关像在拉磨”。《剑与远征》的灵魂在于**「蓄力卡顿 → 触发关键质变节点（21/41/61 级、专武+10/+20/+30、家具 3/9）→ 战力陡增 → 一口气横扫 5~15 关」**的强烈锯齿波节奏：
- **审计并升级前 30 分钟“高密爽点泵”**：
  - 模拟玩家从 `1-1` 开始的前 5 分钟、15 分钟、30 分钟：检查挂机产速跳点（如 1-5、1-10、1-15、1-25、1-50）、武器强化逢关键级（如 Lv.5 / Lv.10 / Lv.20 / Lv.40 / Lv.60...）的质变倍率、以及 `1-10` 首位护道人入阵瞬间的战力跃迁——**要让玩家每次跨过质变点都能体验“刚才打得磕磕绊绊，升完立刻割草连推 5~10 关”的多巴胺峰值**！
- **深度校准「偏爽快型境界道压」的实战体验**：
  - 实测当前 `REALM_SUPPRESSION_TUNING`（越 1 大境输出 `0.74` / 承伤 `1.18`，越 2+ 大境 `0.36 / 1.85`）配合 12 大域血量锯齿曲线 `grandDomShape(slot)`：
  - 验证它是否精准落在甜蜜区——**普通散装配置踩进下一大域（如炼气进 2-1、筑基进 4-1）会明显感到压力、迫切想回【修行】破境；但认真强兵+升星+搭对护道人/机制兵的玩家，真的能爽快顶着道压越一大境打穿前半域甚至硬砍守关妖王，提前撬开下一阶段的关卡解锁功能！** 若实测发现某几域过松或过死，提出有仿真数据支撑的精确校准。

#### 探索方向 2 · 深度重审「600 关功能解锁节拍」：把系统卡在“最雪中送炭”的那一关！
`src/data/fiveDomainsContract.ts` 目前是第一版 V12 披露排期。请你以顶级系统策划的眼光逐条挑刺并优化：
- 有没有哪些系统解锁后玩家**手里没材料、点开干瞪眼**？（比如仙坊、铸剑升星、洗练、丹房战备丹、论道台、名门、轮回天门预告）
- 有没有哪些减负/破局功能（如**护道人 2 号/3 号席位、自动连推倍速/跳过熟路、黑市锁货、共鸣借力、聚宝盆大升级**）应该精准挪到玩家**第一次遇到真实硬墙（`1-15 / 1-30 / 2-15 / 2-30 / 3-15 / 4-15`）前 1~2 关**，形成“刚觉得卡住 → 立刻解锁对症外挂 → 暴走连推”的教科书级 AFK 体验？
- 请直接优化 `src/data/fiveDomainsContract.ts` 与 `src/engine/disclosureEngine.ts`（确保保留并增强 `fiveDomainsUi.test.tsx` / `disclosureEngine.test.ts` 的全部契约，不破坏五域结构与方案 B！），并在设计文档里用对比表讲清**每一处挪动背后的玩家心理与经济理由**。

#### 探索方向 3 ·「交替短缺」与「睡醒 8 小时必有大事可干」的放置经济闭环
借鉴《剑与远征》金币 / 经验 / 英雄粉尘交替当瓶颈、且绝不让玩家睡醒发呆的精妙设计：
- 审计灵气、灵石、器魄、请星令、青灵草、镇世魂晶在 **5分钟 / 15分钟 / 1小时 / 8小时过夜 / 第3天 / 第7天** 的产出与消耗比；
- 解决两大放置通病：① **睡醒 8 小时收益太抠，连一次像样的强化/升星/破境都点不动**；② **中后期灵石/灵气溢出爆仓，但稀缺催化物完全断供**；
- 校验 `offlineEngine.ts` + `grandIdleStonesPerMin` + 聚宝盆收益：让**每次过夜回归都能带来至少 1~2 次立即可感的阶跃成长 + 至少连推 5~12 关的新进度**，并让推过的新关立刻肉眼可见地拉升下一次离线产速！

#### 探索方向 4 · 自主创新：设计与实现 2~3 个最具 AFK 灵魂的全新纯引擎爽点系统！
这是你自由发挥深度创意的核心舞台！参考下面 4 个候选方向，**至少精选并彻底落地其中 2~3 个**（或者提出你认为比这更绝的修仙放置爽点机制！），做成纯 TypeScript 引擎 + 完整单测 + 接入现有属性/掉落/战斗流水线：
1. **【天道星幕 · Field of Stars 永久里程碑星网】**（`src/engine/starVeilEngine.ts`）：把玩家零散的推进成就（首破各域、收集护道人/器谱、越境斩杀、世界 BOSS 碎管）转化为可见的永久星幕节点——永久提升**聚宝盆上限、挂机惊喜爆率、请星令产出、离线时长、器魄转化率**，让每一次小进步都滚成终身复利！
2. **【共鸣灵台 · 仿 AFK 共鸣水晶】**（`src/engine/resonanceEngine.ts`）：解决换装/换护道人成本高的问题！自动取玩家当前最高培养基准（如主力主兵等级或主力护道人转阶），为新获得的机制兵器或新抽到的护道人提供**免费/低门槛共鸣基准线**，做到“抽到新大能 / 掉出新神兵，当天立刻能拉上战场爽打测试”！
3. **【聚宝盆阶梯进化 + 挂机惊喜保底掉落】**（`src/engine/cofferEvolutionEngine.ts`）：挂机聚宝盆不再只是冷冰冰的线性灵石计数器——随 600 关推进分阶进化（青木匣 → 灵玉鼎 → 紫金聚宝盆 → 太初造化鼎），并内置**AFK 式伪随机保底计时器（Pity Loot Clock）**：挂机每满一定时长必出惊喜稀缺品（器魄、请星残令、洗练石、随机秘匣），且严格受 `resourceDisclosure.ts` 门禁保护（未解锁资源自动高价折灵石，绝不污染背包）！
4. **【越境逆伐天骄悬赏】**（`src/engine/crossRealmBountyEngine.ts`）：把本游戏独有的「偏爽快型道压 + 可越境通关」做成全网独一份的爽点！每当玩家顶着 `cross_one` 或 `cross_two_plus` 道压首次攻破硬墙（`x-15/30/45`）或镇域妖王（`x-50`），触发「逆伐天骄」首破大赏（额外请星令/器魄/天道星幕点数 + 战报荣誉标记），让“越境打穿”既有操作尊严又有丰厚回报！

---

### 四、文件所有权边界与具体交付物

#### 你可以独占新建与修改的文件
* **设计文档 & 仿真脚本（必交）**：
  1. `docs/design/13b-afk-idle-juice-and-pacing-design.md`（深度剖析、数值诊断、解锁表调优对照、创新系统设计、仿真数据报告）
  2. `scripts/research/v13IdlePacingSim.ts`（一键可跑的确定性多时间尺度仿真：覆盖 `5m / 15m / 30m / 2h / 8h 过夜 / Day 3 / Day 7` 以及“休闲常规线 vs 巧搭越境线”双画像，输出清晰的 Markdown 指标表）
* **独占新建的探索性引擎（至少落地 2~3 个，均配高覆盖 Vitest 单测）**：
  * 如 `src/engine/starVeilEngine.ts`、`src/engine/resonanceEngine.ts`、`src/engine/cofferEvolutionEngine.ts`、`src/engine/crossRealmBountyEngine.ts`（及对应 `*.test.ts`）
  * **每个引擎必须提供清晰的只读视图函数 `readXxxView(state)` 与纯状态变更函数 `xxxPatch(state, ...)`**，方便最终合拢轮直接挂上 UI 和 `worldStore`！
* **独占修改的既有数据/引擎/类型文件**：
  * `src/types/game.ts` & `src/engine/saveEngine.ts`（仅追加 **V21 可选字段**，保持 `SCHEMA_VERSION = 21` 不变，100% 兼容老档读写！）
  * `src/data/fiveDomainsContract.ts`、`src/data/grandTower.ts`、`src/data/grandTowerContract.ts`、`src/data/balance.ts`、`src/data/playerLoopContract.ts`
  * `src/engine/disclosureEngine.ts`、`src/engine/realmSuppression.ts`、`src/engine/realmCapEngine.ts`、`src/engine/offlineEngine.ts`、`src/engine/resourceDisclosure.ts`、`src/engine/modifierEngine.ts`、`src/engine/natalCraft/growth/training.ts`
  * 及上述文件对应的 `*.test.ts`（须保持既有 `balanceAudit.test.ts` 与 `fiveDomainsUi.test.tsx` 等全部 342 个测试文件全绿！）

#### 绝对禁止修改（属于 13g1 引导线，触碰会制造合并冲突）
- `src/App.tsx`、`src/components/**`、`src/store/**`、`src/styles/**`、`public/**`

---

### 五、硬性验收标准
完成全部探索、编码与仿真后，在本机 Node 24 环境下跑通并汇报实测数据：
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
npx tsx scripts/research/v13IdlePacingSim.ts   # 或 node 兼容运行命令，输出多日仿真报告
```
确保：
1. **342+ 测试文件全部通过（含 `balanceAudit.test.ts`、`disclosureEngine.test.ts`、`realmSuppression.test.ts`、`fiveDomainsUi.test.tsx` 及你新增的引擎单测）**；
2. 仿真报告清晰展示：**前 15 分钟爽点频次、8 小时过夜后可立刻执行的阶跃与连推关数、常规线 vs 越境线的推进差异、资源交替瓶颈健康度（无爆仓断层、无数值失控爆炸）**；
3. 在 `13b` 设计文档末尾附一份**极简的「合拢接线清单」**，列出每个新引擎的 `readXxxView` / `xxxPatch` 接口与建议展示位置，方便主控 Antigravity 在合拢轮 10 分钟内无缝接进五域 UI！
