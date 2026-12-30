# 08a · 爬塔前七大道附身合一、阵商七阶引擎与战内机制规范（Worker 1）

> **所属总纲**：[08-dao-attachment-and-minigame-master-spec.md](08-dao-attachment-and-minigame-master-spec.md)  
> **目标**：把「爬塔前选一道附身」与现有「极境主印」彻底合二为一；把阵道、商道拉齐至 7 重阶梯并接入小游戏主导实证；在现役锁妖塔（`towerInk`）落地 7 套肉眼可见的三段式战内附身形态（并补通旧引擎漏接的 4 项极境特效）；同步完成 `daoLadder.ts`、`singularities.ts`、`DaoLadderSheet.tsx` 的大白话去古文化改造。

---

## 一、核心规则：极境主印 × 战前大道附身 二合一

### 1. 绑定与切换逻辑（`worldStore.ts` + `singularityEngine.ts`）
- 在 `TowerPlan` / `TowerInk` 新增可选字段 `attachedDao?: SingularityId | null`。
- 新增 Store 动作：`setAttachedDao(dao: SingularityId | null)`：
  1. 允许选择任意**本世已达 1 重及以上（`daoTier(state, dao) >= 1`）**的大道（或传 `null` 卸下附身）。
  2. **与主印自动联动**：若所选 `dao` 已觉醒极境（`awakenedSingularities.includes(dao)` 且 `daoTier >= 4`），自动把 `dao` 置顶到 `activeSingularities[0]`（首席主印位）；若当前 `activeSingularities` 已满席且不包含 `dao`，则替换掉原本的 `activeSingularities[0]`（保持席位合法且旧次印不乱丢）。
  3. 若所选 `dao` 尚在 **1~3 重（未觉醒极境）**：**照常允许附身入塔触发 1~2 阶战内附身机制**，此时不强占已觉醒的 `activeSingularities` 副印席位；但在 `singularityMultiplier` 计算中，只要玩家已觉醒至少一枚极境印并装在 `activeSingularities[0]`，仍保留原有主印乘区不倒退。
  4. 默认回退：若 `towerInk.attachedDao` 为 `undefined`（老档首次打开），自动解析为 `activeSingularities[0] ?? highestUnlockedDao(state)`（只做读取回退，不在读档时擅自写存档）。

### 2. 专精反哺系数 `daoMasteryScale(state, dao)`（每关小游戏进步都立刻反哺爬塔！）
在 `src/data/daoAttachment.ts` 提供纯函数 `daoMasteryScale(state, dao): number`，范围严格锁在 **`[1.00, 1.40]`**（防止击穿 `balanceAudit.test.ts`）：
- **`cave_world`（阵道）**：`1 + min(0.40, (caveTdStars * 0.004) + (caveTdHeroicClears + caveTdIronClears) * 0.003 + min(50, caveTdBestEndless) * 0.002)`（拿满 75 星 + 挑战/无尽正好贴近 `1.40×`）。
- **`market_tycoon`（商道）**：`1 + min(0.40, marketPokerDeckStamps * 0.004 + marketPokerChallenges * 0.008 + max(0, marketPokerBestEndless - 8) * 0.015)`（每刻 1 枚牌局印章或过 1 关特试立刻抬升金雨/聚财倍率）。
- **`gear_soul`（剑道）**：`1 + min(0.40, swordTrials.tombCleared * 0.03 + swordGrimoire.length * 0.04 + (swordTrials.nineThunderRelics.length > 0 ? 0.10 : 0))`。
- **`sect_court`（宗道）**：`1 + min(0.40, sectRts.firstClearedVeins.length * 0.015 + sectRts.clearedRivalSects.length * 0.02 + sectSteles.length * 0.02)`。
- **`talent_sovereign`（星道）**：`1 + min(0.40, starGuardians.chessCleared * 0.03 + Object.keys(starGuardians.owned).length * 0.012 + starGuardians.activeReflections.length * 0.04)`。
- **`alchemy_sage`（丹道）**：`1 + min(0.40, learnedHiddenRecipes * 0.05 + spiritFires.length * 0.03)`。
- **`meridian_innate`（脉道）**：`1 + min(0.40, meridianOverclockLevel * 0.02 + (bodyTemperExp > 0 ? Math.min(0.16, Math.sqrt(bodyTemperExp / 210000) * 0.16) : 0))`。

---

## 二、阵道 & 商道升级 7 重阶梯规范（小游戏主导）

更新 `src/data/daoLadder.ts`、`DAO_MIN_REALMS`、`DAO_POWER_BENEFITS` 与 `src/engine/daoLadderEngine.ts`。

### 1. 阵道（`cave_world`，`maxTier: 7`，`DAO_MIN_REALMS: [2, 2, 4, 5, 6, 8, 8]`）
| 阶位 | 建议境界 | 新白话称号 | 晋阶核心条件（小游戏主导，保留必要基础洞府衔接） | 解锁权益与附身质变 |
|---:|---|---|---|---|
| **1 重** | 筑基初期(2) | 阵道入门 | 洞府摆出 2 种相生阵，或护山大阵通过第 1 关 | 解锁【阵道附身 · 1阶随身阵眼】、多格奇观图纸 |
| **2 重** | 金丹大道(4) | 寻脉布阵 | 护山大阵累计拿满 **15 星**（通关第 1 章），并解锁 2 种四阶仙塔 | 洞府扩建至 6×6、开放铁律试炼与阵道 2 阶阵柱预览 |
| **3 重** | 元婴出窍(5) | 五行连环 | 护山大阵通关 **第 2 章（第 10 关）**且累计 **30 星**，洞府开启五行大周天 | **附身升 2 阶【五行阵柱】**（锁妖塔内落实体柱拉雷火杀线） |
| **4 重** | 化神尊者(6) | 洞天阵师 | 护山大阵通关 **第 3 章（第 15 关）**、累计 **45 星**，且打通任意 **3 关铁律/禁阵** | **觉醒阵道极境主印**、开放分域无尽与阵法长老/玄甲护法 |
| **5 重** | 炼虚初期(8) | 掌中封界 | 护山大阵通关 **第 4 章（第 20 关）**、无尽御潮破 **20 波**，并封装嵌回一代洞天核 | 解锁二代洞天升炼、阵柱上限 +1、连线伤害大幅提升 |
| **6 重** | 合体初期(9) | 化界宗师 | 护山大阵全通 **第 5 章（25 关）**、累计 **65 星**且通过 **10 关铁律/禁阵** | **附身升 3 阶【掌中天降】**（放神通天降洞府剑雨强滞敌） |
| **7 重** | 大乘圆满(10) | 阵道尊者 | 护山大阵无尽破 **35 波**、5 章妖尊全斩、持二代洞天核，并打赢阵道考官 | 阵道尊者权柄：掌中天降覆盖全场、大乘 100 层单道尊印凭据 |

### 2. 商道（`market_tycoon`，`maxTier: 7`，`DAO_MIN_REALMS: [3, 3, 4, 5, 6, 7, 8]`）
| 阶位 | 建议境界 | 新白话称号 | 晋阶核心条件（小游戏主导，保留必要仙坊/仙录衔接） | 解锁权益与附身质变 |
|---:|---|---|---|---|
| **1 重** | 筑基圆满(3) | 商道入门 | 锁定买入 1 件黑市货品或法宝，且掌眼乘局赢下首局（白注 8 坊） | 解锁【商道附身 · 1阶击杀爆钱】、博古架与 2 号灵牌匣 |
| **2 重** | 金丹大道(4) | 掌眼识珍 | 掌眼乘局通关 **2 档注码（墨注）**，并集齐 2 套不同牌匣胜绩 | 解锁奇珍合炼、缺物预约、奇局特试与 4 号灵牌匣 |
| **3 重** | 元婴出窍(5) | 奇局纵横 | 掌眼乘局通关 **4 档注码（青玉注）**或通过 **5 关奇局特试**，且博古共鸣 ≥ 2 | **附身升 2 阶【万钱金雨】**（锁妖塔内周期天降无视护甲金雨真伤） |
| **4 重** | 化神尊者(6) | 万宝巨贾 | 掌眼乘局通关 **5 档注码（鎏金注）**、累计刻下 **12 枚牌局印章**、仙录 ≥ 50 条 | **觉醒商道极境主印**、黑市常驻半价、寻仙令收益提升 |
| **5 重** | 炼虚初期(8) | 血契豪商 | 掌眼乘局通关 **6 档注码（血契注）**、通过 **10 关特试**且九幽无尽破 **第 10 坊** | 金雨触发加速、聚财叠层上限翻倍、解锁第 7/8 套牌匣 |
| **6 重** | 合体初期(9) | 财通九幽 | 掌眼乘局通关 **7 档注码（幽冥注）**、累计 **24 枚印章**且通过 **15 关特试** | **附身升 3 阶【鎏金千钧】**（放神通引爆聚财砸满屏金雨+掉宝翻倍+客卿虚影） |
| **7 重** | 大乘圆满(10) | 商道尊者 | 掌眼乘局打通 **8 档天道注**、无尽破 **第 12 坊**、仙录 ≥ 80 条，并打赢商道考官 | 商道尊者权柄：开局自带半满聚财、大乘 100 层单道尊印凭据 |

> **向后兼容校验要求**：
> - `singularityStatus(state, 'cave_world' | 'market_tycoon')` 在 `daoLadderEngine.ts` 的 4 重判定直接读取 `daoEvidence.caveTd*` / `daoEvidence.marketPoker*`；若老档 `awakenedSingularities` 里已有 `cave_world` 或 `market_tycoon`（4 重），保持已觉醒状态不被剥夺。
> - `daoExamEngine.ts` 保持对 `targetTier === 7` 自动发起 `DuelEngine` 终极考官战（阵道考官名「天阵古尊」，商道考官名「万宝财尊」）。

---

## 三、现役锁妖塔（`towerInk`）七大道附身战内实现规范

新建纯逻辑模块 **`src/engine/towerInk/daoAspect.ts`**（固定 120Hz 确定性步进，**绝不使用 `Math.random()`，全部走 `ArenaState.fractions` 或 `tick` 确定性节拍，确保录像回放 100% 一致**），并在 `src/engine/towerInk/index.ts`、`exchange.ts`、`skills.ts` 做极小侵入式挂载：

### 1. 挂载点（仅 4 处，不破坏旧逻辑）
- `createArena(setup)`：初始化 `s.daoState`（附身运行时状态：如 `stacks: 0`, `pillars: []`, `rainCd: 0`, `phantomUntil: 0`, `elderIdx: 0`, `stanceMode: 'offense'`）。
- `advance(s)`：每 tick 调用 `stepDaoAspect(s)`（在 `advanceSupport(s)` 之后、`receive(s)` 之前）。
- `impact(s, e, ...)`：击杀/破定/主招命中时调用 `onDaoAspectHit(s, e, hit)`；处理剑道残血斩杀线（把旧引擎漏掉的 `swordExecution` 正式接入）。
- `castArt(s, ...)`：释放大招/神通时调用 `onDaoAspectUltimate(s)`（触发各道 6~7 重尊者法相爆发）。

### 2. 七条大道战内精确逻辑与视觉原语
1. **`cave_world`（阵道）**：
   - **Stage 1（1~2 重）**：开局在主角脚下生成半径 `2.3` 的 `ArenaZone`（`kind: 'dao_array'`）；主角站在圈内时最终出招增伤 `+15% * release * masteryScale`、承伤 `-12%`；离开圈外超过 `360 ticks`（3 秒）自动在主角新位置重铺。
   - **Stage 2（3~5 重）**：每 `600 ticks`（5 秒）在战场两侧落下最多 `2` 根（5 重起 `3` 根）`ArenaObstacle`（`kind: 'dao_pillar'`, `hp: 4`, 拦截经过的敌方弹幕），并与主角之间拉出 `ArenaTether` 实体五行杀线；每 `30 ticks` 对碰线敌怪造成 `38% * formationPower * masteryScale` 伤害并附加 `slowUntil = tick + 48`。
   - **Stage 3（6~7 重）**：施放神通时触发 **「掌中天降」**：开启持续 `720 ticks`（6 秒）的半屏灵海法阵，每 `60 ticks` 天降 4 道范围剑雨（半径 `1.9`，`65% * formationPower * masteryScale` 伤害 + 强减速 + 削定 `0.6`）。

2. **`market_tycoon`（商道）**：
   - **Stage 1（1~2 重）**：每次击杀或破定在敌怪落点生成 `ArenaPickup`（`kind: 'gold_drop'`），主角靠近 `1.8` 自动吸取（或 3 秒后自动磁吸飞向主角，保证托管也能吃满），每枚叠 `1` 层「聚财」（上限 `20` 层，5 重起 `40` 层），每层 `+1.2%` 伤害与 `+0.6%` 攻速；战斗胜利时按 `stacks` 结算小额额外灵石赏（封顶，防刷钱）。
   - **Stage 2（3~5 重）**：正式接通旧引擎漏掉的 **`goldRain`**：每 `480 ticks`（4 秒，5 重 `360 ticks`）以最密集敌群为中心降下「万钱金雨」（半径 `2.6`），造成 **无视敌方护甲/塔层抗性** 的真伤：`attack * goldRainScale * (1 + stacks * 0.03) * masteryScale`，配鎏金铜钱雨视觉。
   - **Stage 3（6~7 重）**：施放神通时触发 **「鎏金千钧」**：消耗一半聚财层数砸下全屏大金雨（`180% * goldRainScale * masteryScale` 真伤），并召唤一道「客卿剑影」持续 `960 ticks`（8 秒）每 `60 ticks` 自动追斩妖王/精英；本场战利品掉落倍率在结算时按附身尊者位给一次明确加成。

3. **`gear_soul`（剑道）**：
   - **Stage 1（1~2 重）**：主招每第 `2` 次命中自动补射 1 道「本命追锋剑气」（`32% * masteryScale`，额外削定 `0.45`）。
   - **Stage 2（3~5 重）**：正式接通旧引擎漏掉的 **`swordExecution`**（残血直接斩杀：小怪 `12%~18%`、妖王 `6%~10%`，随阶位与 `masteryScale` 增长）；每次破定立刻触发水墨「断墨一闪」（`140% * masteryScale` 真伤并回 `10` 点神通充能）。
   - **Stage 3（6~7 重）**：施放神通触发 **「万兵剑域」** 持续 `720 ticks`：悬于身周的 `3 + min(5, idlePhantomCount)` 柄神兵虚影每 `48 ticks` 轮流齐射穿刺飞剑，7 重破定期间额外施加 `15%` 易伤。

4. **`alchemy_sage`（丹道）**：
   - **Stage 1（1~2 重）**：开场附加 `12%` 血量丹火护盾（叠加在 `toxinShield` 上），近身敌怪每 `48 ticks` 吃一跳灼烧（`24% * masteryScale`）。
   - **Stage 2（3~5 重）**：每 `600 ticks`（5 秒）把当前 `toxinFuel` 引爆为范围毒焰（半径 `2.8`，`55% * masteryScale` + 挂毒），主角受到治疗溢出时 `50%` 转为临时护盾（上限 `25% maxHp`）。
   - **Stage 3（6~7 重）**：每累计触发 `3` 次毒爆或施放神通，劈落金色 **「九转丹雷劫」**，无视毒抗造成 `220% * masteryScale` 范围雷毒真伤并引爆场上所有挂毒敌怪。

5. **`meridian_innate`（脉道）**：
   - **Stage 1（1~2 重）**：实时「三脉换档」——气血 `> 70%` 切【伐脉】（伤害 `+14% * masteryScale`）；`40%~70%` 切【平衡】（减伤 `+8%` + 秒回 `1.5%`）；`< 40%` 切【铁骨】（减伤 `+18%` + 秒回 `3.2%`）。
   - **Stage 2（3~5 重）**：每秒把当前总回血量折算为对半径 `2.6` 内敌怪的「震脉真伤」；主角承伤时自动向攻击者反震 `35% * masteryScale` 韧性削减与 `45%` 反伤。
   - **Stage 3（6~7 重）**：施放神通或完美闪避/化解时触发 **「霸体归元」**：震碎半径 `3.8` 内全部敌方弹幕、瞬间回复 `15%` 血盾并获得 `240 ticks`（2 秒）霸体减伤 `40%`。

6. **`talent_sovereign`（星道）**：
   - **Stage 1（1~2 重）**：每 `960 ticks`（8 秒）在主目标处唤落「星宿虚影」（半径 `2.2`，把非妖王敌怪向中心微聚拢 `0.7` 单位，造成 `85% * masteryScale` 伤害并削定 `0.8`）。
   - **Stage 2（3~5 重）**：正式接通旧引擎漏掉的 **`styleSkill`**（战技 Q 伤害与破定 `×(1 + 0.25 * release * masteryScale)`）；主角每次暴击使星宿落影冷却缩短 `48 ticks`（0.4 秒）。
   - **Stage 3（6~7 重）**：施放神通触发 **「独断万古」**：连续唤落 3 颗帝星轰击（间隔 `24 ticks`，每次 `110% * masteryScale`），并瞬间给场上所有护道人回 `25` 怒气、将「斗转星移」冷却减半。

7. **`sect_court`（宗道）**：
   - **Stage 1（1~2 重）**：即使尚未任命亲传首席，也会召唤 1 名水墨「护法门徒」虚影随行，每 `360 ticks`（3 秒）补一次剑气（`60% * masteryScale`）或为主角套 `6%` 护盾。
   - **Stage 2（3~5 重）**：每击杀 `5` 名敌人叠 1 层「宗门士气」（上限 10 层，每层全伤 `+2.5% * masteryScale`）；「护宗合击」进化为三向扇形齐射。
   - **Stage 3（6~7 重）**：正式接通旧引擎漏掉的 **`elders`（历世祖庭长老轮番助战）**——每 `720 ticks`（6 秒）或施放神通时，轮番唤出 1 位祖庭长老虚影入场横扫（`165% * force * masteryScale` + 全场士气振奋 + 破定 `1.2`），顶部弹出水墨横幅提示。

### 3. 画布渲染（`src/components/towerInk/daoAspectPaint.ts`）
- 新增独立绘制模块，在主画布 `InkDuel` 渲染循环中调用（复用现有绘制预算，遵守 `prefers-reduced-motion`）：
  - 阵道：青玉五行地阵光环 + 实体石柱 + 雷火连线 + 掌中天降剑雨；
  - 商道：鎏金铜钱拾取光点 + 万钱金雨竖线与落点金环 + 聚财层数角标；
  - 剑/丹/脉/星/宗：各自使用暗黑宣纸对应色（鎏金 / 朱砂 / 青玉 / 幽紫）的清晰剪影特效，绝不糊屏。

---

## 四、爬塔门前与备战 UI 规范

- **`TowerPreparation.tsx`**：在备战顶部兵形旁新增 **「大道附身」** 横排玉印条（展示所有已达 1 重的大道；未入门的大道折叠在「查看未入门大道」弹窗中，遵循零剧透原则）。
  - 点击任一玉印立即切换 `setAttachedDao(id)`，下方用 2 行**大白话**直接写明当前生效的「阶段名称 + 战内效果 + 专精加成（如 `护山大阵 38★ → 威能 +15%`）」。
  - 在「入塔斩妖」确认区旁显示当前附身标签（如 `附身：阵道 · 3重 五行阵柱`）。
- **`TowerThreshold.tsx`**：展开「备战」时同步展示简洁的当前附身芯片，支持一键弹出切换。
- **`DaoLadderSheet.tsx`**：
  - 顶部增加「当前已附身 / 一键设为爬塔附身」操作按钮（1 重起可用）；
  - 原「换极境印」抽屉标题改为「管理副印（4 重以上自动联动主印）」，清楚说明「爬塔前选中的大道自动占主印首席，其余已觉醒大道可装入副印继续叠收益」。

---

## 五、Worker 1 专属验收清单

1. **类型与存档**：`npm run typecheck` 通过；`saveEngine.test.ts` 通过且新增 V21 老档读取兼容测试（无 `attachedDao`、阵/商 4→7 重边界均安全通过）。
2. **数值与平衡**：`singularityEngine.test.ts` 与 `balanceAudit.test.ts` 全绿（阵/商升级 7 重后自动满足 `value(7)/value(6) ∈ [1.10, 1.18]` 且不击穿软上限）。
3. **实战确定性测试**：新增 `src/engine/towerInk/daoAspect.test.ts`，覆盖全部 7 条大道的 1 阶 / 2 阶 / 3 阶触发、回放录像一致、`goldRain` 真伤、`swordExecution` 斩杀、`elders` 助战、`dao_pillar` 挡弹幕拉线。
4. **同步接口测试**：验证 `syncCaveDaoProgress` 与 `syncMarketDaoProgress` 单调取高且里程碑奖励 100% 幂等（重复调用零重复发奖）。
5. **全套通过**：`npm run typecheck && npm run test && npm run build`。
