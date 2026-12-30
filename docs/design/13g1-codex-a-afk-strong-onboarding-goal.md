# 13g1 · 大 Goal（Codex A）：《剑与远征》级「强引导、破雾仪式与首见必爽教学导演系统」

> **双路并发总览（零合并冲突架构）**：
> - **基线分支**：`origin/agy/v11-r2-integration`（已合入 V12 五域恒定架构、可缩放仙山画卷、600 关唯一披露真相源 `disclosureEngine.ts` 与偏爽快型道压 `realmSuppression.ts`）。
> - **Codex A（本 Goal）**：分支 `codex/13g1-afk-strong-onboarding` —— 负责**探索性设计 + 完整落地**《剑与远征》式强引导、解锁破雾演出、痛点触发教练、3 步必爽锁屏手把手闭环与防卡死保护。
> - **Codex B（`13g2`）**：分支 `codex/13g2-afk-idle-juice-pacing` —— 负责放置数值爽点曲线、阶梯质变、600 关解锁节拍调优、探索性放置系统（如星幕/共鸣/聚宝盆惊喜/逆伐悬赏）与多日仿真。
> - **严格零冲突边界**：本分支**严禁修改** `src/types/game.ts`、`src/data/fiveDomainsContract.ts`、`src/data/grandTower.ts`、`src/data/balance.ts`、`src/data/playerLoopContract.ts`、`src/engine/disclosureEngine.ts`、`src/engine/realmSuppression.ts`、`src/engine/realmCapEngine.ts`、`src/engine/offlineEngine.ts`、`src/engine/saveEngine.ts`。

---

以下正文可直接完整复制发给 **Codex A** 执行：

---

请作为《问鼎长生录》**首席新手体验导演与交互引导架构师（13g1）**，深入研究并借鉴《剑与远征》（AFK Arena）与顶尖修仙放置游戏的引导哲学，为本游戏现行的「V12 五域架构 + 600 关披露体系 + 可缩放仙山画卷」完成一次**既有探索性深度思考、又直接可玩可验收**的强引导与首见爽感系统重构。

### 一、Git 启动约定
```bash
git fetch origin
git checkout -B codex/13g1-afk-strong-onboarding origin/agy/v11-r2-integration
```
完成后提交并推送至 `origin/codex/13g1-afk-strong-onboarding`。

### 二、必读上下文（先读透现状，不要拍脑袋）
1. `docs/design/12-five-domains-disclosure-and-suppression-spec.md`（V12 五域架构与 T1/T2/T3/T0 教学分级）
2. `docs/specs/AFK_ARENA_RESEARCH.md`（此前关于《剑与远征》循环与决策成本的研究）
3. `src/data/fiveDomainsContract.ts`（只读：五域、10 座仙山建筑、40 个披露节点与 `teachingTier`）
4. `src/engine/disclosureEngine.ts` & `src/engine/realmSuppression.ts`（只读：当前披露与道压真相源）
5. `src/App.tsx`、`src/components/shell/FiveDomainDock.tsx`、`src/components/mountain/ImmortalMountainMap.tsx`、`src/components/panels/CultivationHub.tsx`、`src/components/panels/ArmoryDomainHub.tsx`、`src/components/panels/tower/TowerThreshold.tsx`
6. 既有引导遗产（了解现状与痛点）：`src/engine/onboardingProgress.ts`、`src/engine/milestoneDirector.ts`、`src/components/gameUi/HandCoach.tsx`、`src/components/swordDeck/SpotlightCoach.tsx`

---

### 三、核心设计哲学与探索空间（鼓励你有自己的深度想法！）

你不是在写一个死板的“文字气泡弹窗”，而是在设计**《剑与远征》之所以让人前 30 分钟停不下来、且中后期每开一个新系统都 100% 学会并直呼爽快的心理与交互机制**：

1. **《剑与远征》式「黄金四拍闭环」（针对全部 `T1` 核心主干节点）**：
   - **第一拍 · 破雾解锁仪式（Unlock Ceremony）**：当关键关位/境界达成解锁一个新域或仙山建筑时，不是静默多出一个图标，而是给出克制而有仪式感的「云开见境」解锁横幅/飞光；若解锁的是仙山建筑（如筑基开五方洞府、2-15 开铸剑台、结丹开控火丹房、元婴开化身崖），切入仙山时**镜头自动平滑飞向该建筑（`focusBuildingId`）+ 仙雾散开高亮**！
   - **第二拍 · 白送首笔“必爽体验料”（Guaranteed Starter Grant）**：绝不把玩家拉进新系统后发现“材料不够点不动”！每次核心 `T1` 教学启动时，幂等发放一笔恰到好处的启动材料（例如：首强灵石、首十连请星令、筑基首建洞府水泉+灵田启动石、铸剑升 2★ 器魄、丹房首炉青灵草），保证玩家**进门就能亲手点出最核心的那一下**！
   - **第三拍 · 偏强硬的 3 步聚光手把手（Soft-Locked 3-Step Hand Coach）**：
     - 全屏暗化挖孔聚光（Spotlight Mask）只放行当前真实目标按钮，屏蔽无关区域的误触；
     - 搭配动画小手指（复用/增强 `HandCoach`）+ **每步 ≤ 16 字的大白话指令**（零散文、零规则墙）；
     - 第 3 步必须收束在一个**肉眼可见的即时正反馈**上（战力跳涨横幅 / 挂机产速跳涨 / 护道人震撼登场 / 洞府五行连线发光 / 上品丹成），让大脑在 15~25 秒内记住“点这里 → 我立刻变强了！”；
   - **第四拍 · 立刻放手 + 永不困死**：完成第 3 步立刻撤掉遮罩交还自由；右上角**永远保留清晰可点的「跳过本节」逃生键**；跳过不剥夺已得系统权限，也不再重复纠缠。

2. **请发挥深度探索能力，额外攻克以下 3 个高级体验命题**（写入你的设计文档并落入实现）：
   - **命题 A ·「痛点触发式教练（Friction-Triggered Coaching）」**：除了“解锁新系统时教”，当玩家在演武中**第一次遇到「越境道压」**（`majorGap >= 1`）或**第一次卡关战败**时，如何像《剑与远征》战败引导那样，不靠冷冰冰的“挑战失败”，而是精准把聚光/小手指指向当下性价比最高的一条破局动作（例如“可破境消道压 → 亮【修行】Tab”或“灵石够强兵 → 亮【器阵】Tab”）？
   - **命题 B · T1 / T2 / T3 教学分层与「零重复骚扰」**：
     - `T1`（强 3 步锁屏闭环）：聚焦最关键的 8~9 个里程碑（`1-1` 初战与首息吐纳、`1-10` 藏剑首次强化 + 请星台首十连护道人、`1-15` 机制神兵二选一与换装对比、`1-50` 筑基仙山开雾与五方洞府首组相生、`2-15` 铸剑台炼魄升 2★、`2-50` 镇世碑世界 BOSS 首战、`3-50` 结丹控火丹房开炉压丹、`4-50` 轮回天门神器殿、`5-50` 元婴分身首位托管）；
     - `T2`（首次主动进入的轻聚焦）：不锁屏，仅在主按钮挂 1 个小手指 + 1 句轻提示，点完即消（如万宝仙坊、论道台、天下名门、问剑牌局）；
     - `T3`（情境轻提示）：平时静默，满足特定条件时浮现一句（如黑市买不起提示锁货、满溢灵气提示淬体）；
     - **与旧引导和解**：优雅收敛旧的 `onboardingProgress` / `milestoneDirector` / `SceneIntroSheet`，避免同一时刻两套遮罩/弹窗互相撞车！
   - **命题 C · 绝对防卡死与跨刷新/老档安全架构**：
     - 目标 DOM 元素若因异步懒加载或状态变更未及时出现（如超时 2.5s），导演引擎必须有优雅的降级/自愈策略，**绝不允许出现全屏黑遮罩把玩家锁死的情况**；
     - 持久化进度**严禁修改 `src/types/game.ts` 与 `saveEngine.ts`**——可直接复用已持久化在 V21 存档中的 `storyJournal.seenBeats`（例如写入 `tut_done:<id>`、`tut_skip:<id>`、`tut_grant:<id>` 前缀标记，既随存档跨刷新、跨转生保留，又 100% 兼容 V21 存档与零合并冲突！）；
     - 老存档/高进度导入/二世轮回玩家：若玩家已越过某节点实际进度（例如已筑基、已拥有 2★ 武器、已有多位护道人），自动静默标为已掌握，绝不倒回去逼老玩家重走新手教学！

---

### 四、文件所有权边界与具体交付物

#### 你可以独占新建的文件
1. `docs/design/13a-afk-strong-onboarding-design.md` —— 你的探索性设计文档（拆解 AFK 引导原理、本游戏 9 个 T1 强引导剧本表、T2/T3 分层、痛点触发教练策略、防卡死状态机图）。
2. `src/data/strongTutorials.ts` —— 声明式强引导剧本配置表（步骤、目标选择器/域跳转路径、大白话短句、首笔体验料配置、完成判定真实状态谓词）。
3. `src/engine/tutorialDirector.ts` + `src/engine/tutorialDirector.test.ts` —— 纯 TypeScript 引导状态机引擎（触发判定、优先级排队、老档自动跳过、免费料幂等校验、痛点触发教练判定、步骤自动推进）。
4. `src/components/onboarding/StrongTutorialOverlay.tsx` + `UnlockCeremonyBanner.tsx` + `strongTutorial.css` + `src/components/onboarding/strongTutorial.test.tsx` —— 聚光挖孔遮罩、目标区域实时 `ResizeObserver`/`requestAnimationFrame` 追踪、点击穿透放行、跳过逃生键、第 3 步即时爽感反馈弹窗。

#### 允许最小化修改的文件（仅限接入引导与锚点）
- `src/App.tsx`（挂载 `StrongTutorialOverlay` 与 `UnlockCeremonyBanner`，协调旧 `openingBeat` 防撞车）
- `src/components/mountain/ImmortalMountainMap.tsx`（支持外部 `focusBuildingId` 触发平滑飞镜与散雾动画）
- `src/components/panels/CultivationHub.tsx`、`src/components/panels/ArmoryDomainHub.tsx`、`src/components/panels/tower/TowerThreshold.tsx`、`src/components/panels/CavePanel.tsx`、`src/components/panels/AlchemyPanel.tsx`、`src/components/panels/GearPanel.tsx`（仅补充稳定语义化的 `data-tutorial="..."` 锚点，**严禁改业务逻辑与数值**）
- `src/store/worldStore.ts`（仅追加轻量幂等 action：如 `claimTutorialStarterGrant(tutorialId)`、`markTutorialBeat(beatKey)`，借助既有 `storyJournal.seenBeats` 落盘，零 schema 改动！）

#### 绝对禁止修改（属于 13g2 数值线，触碰会制造合并冲突）
- `src/types/game.ts`、`src/data/fiveDomainsContract.ts`、`src/data/grandTower.ts`、`src/data/balance.ts`、`src/data/playerLoopContract.ts`
- `src/engine/disclosureEngine.ts`、`src/engine/realmSuppression.ts`、`src/engine/realmCapEngine.ts`、`src/engine/offlineEngine.ts`、`src/engine/saveEngine.ts`、`src/engine/balanceAudit.test.ts`

---

### 五、硬性验收标准
在本机 Node 24 环境下跑通并汇报结果：
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
```
并在单测中覆盖：
1. 新档从 `1-1` → `1-10` → `1-15` → `1-50` 筑基 → `2-15` → `2-50` → `3-50` 结丹 的完整 `T1` 触发链路与步骤真实推进；
2. 免费体验料 100% 幂等（反复触发/刷新/跳过绝不刷资源）；
3. 跳过与目标缺失超时自愈（永不锁死屏幕）；
4. 高进度老存档导入与二世轮回零低级教学骚扰；
5. 首次道压受阻触发痛点教练，破境或强化后自动消除。
