# 11g3 · 第一轮大 Goal（会话 3 · Antigravity）：世界 BOSS 水墨大厅与 Canvas 渲染器 × 太古轮回神器殿 × 10 分钟首发护道人仪式 × 每日 15 分钟四拍与境界破限全套高审美 UI

> **三路跨电脑并行总览（2 轮收官 · 当前第 1 轮）**：
> - **电脑 1 · Codex A**（[11g1-codex-a-round1-goal.md](11g1-codex-a-round1-goal.md)）：分支 `codex/v11-r1-macro-caps-rebirth` —— 境界上限、大道自然经验、早期护道人、世界 BOSS 局外经济、轮回四印、9 件太古神器与 V21 存档。
> - **电脑 2 · Codex B**（[11g2-codex-b-round1-goal.md](11g2-codex-b-round1-goal.md)）：分支 `codex/v11-r1-worldboss-combat-artifacts` —— 5 尊世界 BOSS 实时战斗引擎、神器战内规则、凡胎界壁与防崩坏融合。
> - **会话 3 · Antigravity（本 Goal）**：分支 `agy/v11-r1-player-loop-ui-craft` —— 发挥 Antigravity 高审美视觉、Canvas 动效、剧情文案与组件化交互优势，基于预冻结契约 `src/data/playerLoopContract.ts` **一次做完 V11 全套独立高质感 UI、Canvas 墨画世界 BOSS 渲染器、文案词库与可视化预览验收**；第 2 轮零冲突合并 Codex A/B 后极速连线到主壳并完成双端实玩封关！
> - **共享只读契约已预提交冻结**：`src/types/game.ts` 与 `src/data/playerLoopContract.ts` 已提交，**第 1 轮严禁修改这两个文件、严禁修改 `src/store/**`、严禁修改现有旧面板文件**（100% 落入全新独立目录，确保三路跨电脑合并零冲突！）。

---

以下正文可直接完整发给 **Antigravity 会话（第 1 轮）** 执行：

---

请作为《问鼎长生录》**首席前端视觉导演、Canvas 渲染师与剧情文案设计师（Antigravity · 第 1 轮）**，围绕 [docs/design/11-player-loop-worldboss-and-dao-cap.md](docs/design/11-player-loop-worldboss-and-dao-cap.md) 交付 V11 全部全新用户界面模块、世界 BOSS 水墨 Canvas 渲染器、全套去古文化高燃中文文案，并完成 `1280×800` 与 `390×844` 双端视觉与交互验收。

### 一、跨电脑 Git 启动铁律（开工前必做）
```bash
git fetch origin
git checkout -B agy/v11-r1-player-loop-ui-craft origin/agy/v9-grand-tower-ui-and-integration
```
完成后全部改动必须提交至 `agy/v11-r1-player-loop-ui-craft` 并 **`git push -u origin agy/v11-r1-player-loop-ui-craft`**，供第 2 轮三分支合拢！

### 二、必读规范与设计审美红线
1. `docs/design/01-core-constitution.md`（反面板化、大白话、少方框墙、双端清爽）
2. `docs/design/06-game-ui-kit-spec.md`、`docs/UNIFIED_ART_BIBLE.md`（暖宣纸/漆木/青玉/鎏金/朱砂语义色，**绝不允许暗底暗字！**所有暖宣纸卡片对比度 ≥ 4.5:1）
3. `docs/design/11-player-loop-worldboss-and-dao-cap.md`（本轮玩法总纲）
4. **共享只读契约（只读导入，严禁修改）**：`src/data/playerLoopContract.ts`、`src/types/game.ts`、`src/data/starGuardians.ts`
5. 复用既有成熟原语：`InkSheet` / `InkDialog`、`GuardianPortrait`、`lucide-react` 图标、暖宣纸 CSS 变量、`prefers-reduced-motion` 静态兜底与键盘 `Esc` 支持。

### 三、严格文件所有权边界（100% 新建独立模块，与 Codex A/B 零重叠！）
* **你独占新建的目录与文件**：
  1. `src/data/v11StoryCopy.ts`（V11 全部精炼现代网文风剧情引子、BOSS 登场台词、神器揭幕文案与大道破限大白话模板）
  2. `src/engine/combat/worldBossRenderer.ts`（Canvas 2D 五尊世界 BOSS 水墨巨兽与四大割草核弹特效渲染器）
  3. `src/components/worldBoss/`：
     - `WorldBossHall.tsx`（镇世碑世界 BOSS 总殿：5 尊巨兽卷轴卡、3 日蓄积讨伐令槽、日常 75s 讨伐 / 90% 扫荡 / 120s 真身斩杀三态入口、镇世魂晶商店抽屉）
     - `WorldBossHud.tsx`（实战顶部极简多管血条 + 碎管爆闪动画 + 机制状态胶囊：冥壳护盾条 & 易伤倒计时 / 杀意沸腾叠层 / 3 座妖柱存活与涅槃读条 / 反噬星核充能环 + 手操/托管切换）
     - `WorldBossReport.tsx`（75s 讨伐 / 真身首杀水墨结算卷轴：碎管数对比昨日新高、魂晶与首破箱明细、一键再战或归山）
     - `worldBoss.css`、`worldBoss.test.tsx`
  4. `src/components/artifacts/`：
     - `ArtifactHallModal.tsx`（**太古轮回神器殿**：① 轮回触发时的 **3 选 1 史诗揭幕仪式**——墨金裂屏、三枚神器悬空卡、1★ vs 5★ 质变对比与“选定入魂”确认；② 常驻 **9 件神器收藏图鉴 + 3/6/9 羁绊条 + 镇世魂晶 1★→5★ 升星**）
     - `RebirthGateCard.tsx`（**轮回天门四印总览卡 + 紧凑主屏进度徽章**：直观展示破境印 / 登塔印 / 镇世印 / 天命印 4 枚朱砂金印的完成度，未成项支持一键跳转，四印齐备时亮起鎏金呼吸「推开轮回天门！」）
     - `artifacts.css`、`artifacts.test.tsx`
  5. `src/components/playerLoop/`：
     - `StarterGuardianModal.tsx`（**开局 10 分钟「星宿初降」首发护道人 3 选 1 仪式**：顶部 3 句干脆利落的初见短剧引子（可跳过）+ 龙公/武庸/薄青三张高辨识度立绘卡片——清晰用大白话标出「替你挡子弹 / 全屏风刃割草 / 一剑斩杀妖王」+ 首领即送 10 张请星令高亮徽章）
     - `DailyRoutineBar.tsx`（**每日 15 分钟四拍爽感条 + 3 日讨伐令蓄积胶囊**：极简折叠/展开式，一眼看清今日四拍完成度与耗时预估，绝不搞繁琐任务清单）
     - `FutureHorizonSheet.tsx`（**仙途前瞻 · 未来三站抽屉**：展示前方最近 2~3 个即将解锁的大系统/大事件、开启后的爽点白话、以及“现在就能提前囤什么”的可视化进度条）
     - `CapOverrideBadge.tsx`（**统一「境界上限 × 大道破限」高复用标牌组件**：直接嵌入藏剑阁、护道人、洞府练功阵、丹房四处，未破限提示升级路径，已破限用鎏金醒目展示 `金丹 Lv.100 + 剑道大宗师破限 +42 = Lv.142`）
     - `playerLoop.css`、`playerLoop.test.tsx`
  6. `src/components/playerLoop/V11ShowcaseHarness.tsx`（独立的开发态组件演播台 + Vitest/DOM 快照检查工具，用于在 Round 1 脱离 `worldStore` 独立预览并实拍所有 V11 界面！）
* **严禁修改（确保 Round 2 合并 0 冲突）**：
  * `src/types/game.ts`、`src/data/playerLoopContract.ts`、`src/store/**`
  * 所有既有面板与引擎文件（`HubMountain.tsx`、`CombatPanel.tsx`、`GearPanel.tsx`、`PrestigePanel.tsx`、`TalentsPanel.tsx`、`CavePanel.tsx`、`AlchemyPanel.tsx`、`src/engine/towerInk/**`、`src/engine/{prestige,save,modifier,domainBudget,daoLadder}Engine.ts` 等）

---

### 四、核心设计契约与高审美细化要求

#### 1. 纯 Props + 回调驱动（为 Round 2 十分钟无痛连线铺路）
- 所有新组件**不直接 import `useGameStore` 或 Codex A/B 尚未合入的引擎函数**，一律接收源自 `src/data/playerLoopContract.ts` 的只读数据类型（`WorldBossState`、`WorldBossLiveHud`、`WorldBossBattleOutcome`、`ReincarnationArtifactState`、`ReincarnationGateStatus`、`DailyRoutineSummary`、`FutureHorizonStation`、`EffectiveCapsSnapshot`）及清晰回调函数 props（如 `onStartRaid`、`onSweep`、`onStartTrueKill`、`onBuyShopItem`、`onPickArtifact`、`onUpgradeArtifact`、`onPickStarterGuardian`、`onJump`）。
- 这样第 1 轮在自己分支上 **100% 独立编译、单测、渲染预览通过**，第 2 轮合并后只需在主面板里把 Codex A/B 的真实计算结果与 store actions 塞进 props 即可 10 分钟全线贯通！

#### 2. `src/engine/combat/worldBossRenderer.ts` · 高辨识度水墨巨兽与四大割草特效
定义一个与 Codex B 天然对齐的轻量只读绘制输入结构 `WorldBossVisualFrame`（涵盖 BOSS 坐标/半径/ID/护盾比/易伤态/涅槃读条/阶段、妖柱列表、追踪煞火列表、地面魂火与满怒球列表、星核位置与充能比、碎管震屏与斩杀爆墨时间戳），实现 **60 FPS 严控粒子预算（≤ 96 墨粒）** 的 Canvas 2D 绘制层：
- **5 尊巨兽差异化水墨剪影与法相气场**：赤炉冥渊主（赤金炼炉裂纹巨影 + 旋转冥火壳）、九幽万骨皇（幽紫白骨王座虚影 + 碧绿鬼火冠）、焚天朱雀残灵（展开双翼的朱砂流火凤影）、太古噬界鲲（星渊深蓝鲸影 + 周身旋转星环）、混沌原初魔神（紫金双相轮盘法相）；
- **四大割草核弹视觉正反馈（一眼看懂机制！）**：
  - 割草炸盾：小怪死处飞出高亮拖尾「噬主煞火」砸在 BOSS 护盾上爆出金红裂纹，盾碎瞬间全屏一圈青金冲击波 + 巨字「破壳 · 2.8× 易伤」；
  - 魂火滚雪球：主角周身随杀意层数逐级扩张流金气圈，碧绿魂火磁吸进体发出清脆连射轨；
  - 火羽妖柱：3 座柱子与空中的朱雀之间连着明显的朱砂灵气锁链（引导玩家一眼就知道先去割掉柱子！），拆柱瞬间爆出金青满怒球雨；
  - 反噬星核：场地中央悬浮星轨法球，吸弹幕/幼鲲时逐渐充盈发光，满 100% 炸出全屏吞噬水墨环！
- 严格遵循 `STAR_DAO_GUARDIANS_AND_COMBAT_SPEC` 的 6 层防糊眼规范：友方与底面特效降透明度，敌方红圈与危险弹幕永远白心粗描边置顶；支持 `reducedMotion` 静态降级。

#### 3. 去古文化高燃网文文案（`src/data/v11StoryCopy.ts`）
- 严禁堆砌晦涩文言！所有文案短促、利落、直指爽点（贴近《蛊真人》质感）：
  - **首发护道人 3 选 1**：3 句开场引子 + 三位大能的一句话选人推荐（如龙公：“**手残懒人首选**——自动卡在你前面用气墙硬吃弹幕，站他身后安心输出”；武庸：“**极致割草爽感**——大龙卷一卷清半屏小怪，连闯最省心”；薄青：“**专砍厚血妖王**——五指拳心剑专破重甲，残血一刀直接斩首”）；
  - **5 尊世界 BOSS**：登场 1 行霸气横幅 + 1 句核心破局口诀（例：“**别硬刮铁壳！先割小妖用煞火把盾炸碎！**”）；
  - **9 件太古神器**：首转揭幕台词 + 1★/5★ 具象爽感对比 + 3/6/9 件收藏羁绊名与效果说明。

#### 4. 双端一屏与无障碍质量红线
- 桌面 `1280×800` 与手机竖屏 `390×844` 全套布局零横滚、零顶栏遮挡、长列表严格用局部容器并标记 `data-local-scroll`；
- 暖宣纸底面 `#fbf3e0 ~ #f2e3c3` + 深墨主字 `#2f1b08` / 辅字 `#5d4329` / 深青玉 `#146652` / 暖金 `#9a5a0a` / 朱砂 `#a82b20`，深色舞台区显式声明暖白亮字 `#f7ecd2`；
- 弹窗支持遮罩点击、`Esc` 关闭与键盘导航，`prefers-reduced-motion` 下所有鎏金呼吸平滑退化为静态高亮描边。

### 五、验证与推送红线
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test -- --maxWorkers=4 --testTimeout=30000
npm run build
```
- 为 `worldBoss.test.tsx`、`artifacts.test.tsx`、`playerLoop.test.tsx` 补齐真实交互测试（3 选 1 领首发护道人、75s 讨伐与 90% 扫荡态切换、太古神器 3 选 1 选定与升星、四印齐备亮金、境界+大道破限标牌渲染）；
- 全部通过后提交并推送：
```bash
git add -A
git commit -m "feat(v11-r1-ui): craft world boss hall & canvas renderer, primordial artifact hall, starter guardian ceremony, daily routine & cap override UI"
git push -u origin agy/v11-r1-player-loop-ui-craft
```
汇报清单须包含：全部新建组件与 Props 接口速查表、Canvas 渲染帧预算核对、`typecheck / test / build` 实测结果，以及第 2 轮合拢连线检查清单。
