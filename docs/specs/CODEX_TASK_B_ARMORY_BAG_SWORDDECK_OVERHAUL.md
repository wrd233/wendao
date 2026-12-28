# Codex 任务 B：藏剑阁一级双切与大舞台重构 × 战印去网页化 × 全资产背包 × 问剑牌局初期全开与永久剑道加成

> **适用环境**：macOS 本机统一使用 Homebrew Node 24（`export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`）。提交前必须跑通 `npm run typecheck`、`npm run test`、`npm run build`，并在 `390×844` 与 `1280×800` 生产预览中核对 UI。
>
> **并行防冲突声明**：本任务与「Codex 任务 A（仙山顶栏 / 视觉治本 / 红点收菜 / 任务剧情精英 / 万宝仙坊）」并行推进。请严格遵守下文「文件所有权边界」，**不要修改任务 A 的独占文件**。

---

## 0. 文件所有权边界（严格遵守，避免合并冲突）

### 本任务（Task B）拥有并修改的范围
- **藏剑阁 & 武器大舞台 & 战印重塑**：
  - `src/components/panels/GearPanel.tsx`、`src/components/panels/WeaponHall.tsx`
  - `src/components/relic/Stage.tsx`、`src/components/relic/stage.css`（及 `src/components/relic/*` 相关辅助组件）
  - `src/components/panels/tower/BuildRibbon.tsx`、`src/components/panels/gearFlow.css`
  - **独立样式文件**：新建 `src/styles/gear-redesign.css`（并在 `GearPanel.tsx` / `DaoBodySheet.tsx` 引入），**不要编辑 `src/styles/afk-storybook.css`**，以彻底避免与 Task A 样式合并冲突！
- **全资产背包**：
  - `src/components/modals/DaoBodySheet.tsx`（及新建 `src/styles/bag-redesign.css` 或放进 `gear-redesign.css`）
- **问剑牌局初期全开 & 初见剧情 & 高价值永久剑道加成**：
  - `src/components/swordDeck/SwordDeck.tsx`、`src/components/swordDeck/SwordGate.tsx`、`src/components/swordDeck/entry.ts`、`src/components/swordDeck/disclosure.ts`、`src/components/swordDeck/world.ts`、`src/components/swordDeck/journey.ts`、`src/components/swordDeck/entry.css`、`src/components/swordDeck/desk.css`
  - `src/components/panels/SwordArtsSheet.tsx`
  - `src/data/swordDeck/stories.ts`（新增初期初见引子剧场文本）
  - `src/engine/swordDaoEngine.ts`（新增问剑牌局永久剑道加成计算函数）
  - `src/engine/modifierEngine.ts`（将永久剑道加成接入实战属性与战力）
  - `src/components/layout/CombatLedger.tsx`（在战力明细中展示「问剑剑意」永久加成来源）
  - `src/types/game.ts`、`src/engine/saveEngine.ts`（仅在现有 `swordTrials` 内扩展**向后兼容的可选/默认字段**，保持 `SCHEMA_VERSION = 19` 不变且往返测试全绿）
  - `src/engine/equipmentDisclosure.ts`（确保初期即可见问剑牌局入口）
- **对应单元测试**：更新并新增藏剑阁、背包、问剑牌局解锁与永久加成、V19 存档往返、`balanceAudit.test.ts` 验证。

### 禁止修改（归属 Task A）
- `src/styles/afk-storybook.css`、`src/styles/scene-stamps.css`、`src/styles/mobile-craft.css`
- `src/components/hub/HubMountain.tsx`、`src/components/hub/GatheringCoffer.tsx`、`src/components/hub/LaterDock.tsx`
- `src/components/modals/InkSheet.tsx`、`src/components/modals/QuestScrollSheet.tsx`、`src/components/modals/StoryTheatreModal.tsx`
- `src/components/panels/CultivationDuel.tsx`、`src/engine/uxSignals.ts`、`src/engine/questEngine.ts`
- `src/data/bazaar.ts`、`src/engine/bazaarEngine.ts`、`src/components/panels/market/**`

> **关键防冲突技巧**：`HubMountain.tsx` 目前以 `<SwordPractice mode="tomb" startTutorial onExit={...} />` 挂载问剑牌局。Task B **不要修改 `HubMountain.tsx`**，直接在 `SwordDeck.tsx` 内部妥善重构 `startTutorial` 行为（见第 4 节），即可在不碰 `HubMountain.tsx` 的前提下同时治好「全部玩法」与「藏剑阁」两处入口！

---

## 1. 藏剑阁大重构：顶部一级双切 + 神兵大舞台减负 + 武器高阶阶梯

### 1.1 现状痛点
- 竖屏手机（390×844）下，藏剑阁纵向堆叠了 8 层横条：顶栏 → `[功法与图录 | 战力明细]` 大按钮条 → `游龙御剑 | 分剑穿阵 | 1印>` 丝带 → `[主兵 | 法器]` 槽位条 → 被压扁到仅 `82px` 高的武器立绘 → `飞剑伤害` 框 → 暖宣纸大标题卡 + 进度条 + 兵形三阶长文 + 灵石条 + 行囊格 → 底部强化栏。
- 信息上下重复（武器名、战力、收益、灵石多处重复），主舞台被上下夹扁；功法与其他部位法宝藏在二级开关「功法与图录」里，玩家感受不到从低阶到高阶武器的换代目标。

### 1.2 改造方案
1. **顶部固定两个干净的一级切换（`GearPanel.tsx`）**：
   - 在顶栏正下方设置简洁清晰的一级分段切换：**`[ 兵刃法宝 | 功法秘籍 ]`**。
   - 若功法页存在「可参悟的新功法 / 可推演」，在「功法秘籍」Tab 上挂醒目小红点；兵刃法宝页有「可换更强装备 / 可升星」时对应位置挂小红点。
   - **彻底取消**原来的 `[功法与图录] [战力明细]` 巨型双栏按钮，以及默认横贯全屏的笨重战印横条。

2. **「兵刃法宝」Tab：三段式游戏化神兵舞台（`Stage.tsx` + `gear-redesign.css`）**：
   - **第一段 · 神兵视觉大舞台（占可视区约 36%~40% 高度，绝不压扁）**：
     - 居中放大展示当前选中器物立绘（`124px ~ 156px` 级视觉焦点），配随品阶变色的水墨光环底座、星级徽标（`★`）、强化等级印章（`+20`）与**明确品阶称谓标签**（`凡兵 / 灵器 / 秘宝 / 仙器`）；
     - 舞台左右上角仅悬浮 3 个轻巧半透明圆角图标角标：**「流派特效（原战印）」**、**「战力明细」**、**「详情/兵器玉简 ⓘ」**（以及解锁剑道修习后的紧凑角标「剑道」或「剑匣」），不再用横向大条压画面；
     - 舞台底部轻叠单行核心数值预览（例如 `飞剑伤害 2,908 → 2,939 (+1.0%)` 或未穿戴时的替换对比），干净克制。
   - **第二段 · 全身装备槽位条（中腰横排 4~5 个紧凑小方格）**：
     - 横向并排展示 `主兵 / 法器 / 法衣 / 佩饰`（及解锁/临近时的 `本命`）：
       - 已解锁且已穿戴：显示器物缩略图 + 品阶边 + `+等级`，点击直接将该部位器物切上大舞台强化或换装；
       - 已解锁空槽：显示 `+`（若有包里可用该部位装备则带轻柔就绪点）；
       - 未解锁槽位：半透明小锁 + 短标（如 `金丹启` / `元婴启`），让玩家一眼建立全身配装成长预期。
   - **第三段 · 极简养成区 + 同部位替换行囊 + 底部固定主操作栏**：
     - 去掉重复的巨大暖宣纸武器名标题卡与冗长说明段落（把“兵形三阶进化”等长说明折叠进 `ⓘ` 玉简弹窗或紧凑单行三点徽章，默认不占大片高度）；
     - 保留精简的**单行强化进度条（`强化 20/20` + 距下一个小淬锋里程碑的短提示）**；
     - 下方横向滚动展示**当前选中槽位的已拥有备选器物**（带品阶色框、强化值、已佩印记）+**「全部法宝图录」切换入口**；
     - 最底部固定高质感主操作栏：`[ 强化 +1 ]` `[ 连强 +5 ]` / 满级自动变为 `[ 升星突破 ]` / 未穿戴时变为 `[ 换上此兵（勾选无损移渡锋芒） ]`。

3. **武器低阶 → 高阶阶梯显性化**：
   - 统一品阶展示规范：`common → 凡兵`、`rare → 灵器`、`epic → 秘宝`、`mythic → 仙器`（含明显色彩区分与阶位角标）。
   - 在行囊末尾和法宝图录中，增加**「下一阶神兵预告卡」**：自动计算当前部位玩家尚未获得的下一把高阶器物（按 `dropWave` / `sweepMinWave` / 稀有度排序，例如筑基期拿着流光细剑时，末尾显示 `冰霜流云剑 · 秘宝 · 锁妖塔第 11 层掉落 · 飞剑+1` 或 `断山金剑 · 仙器 · 第 18 层`），以暗金剪影/半锁态呈现，点击可预览完整属性与掉落出处，给玩家清晰的打塔换装奔头。

4. **「功法秘籍」Tab（`GearPanel.tsx`）**：
   - 顶部干净展示当前已运转功法槽位（含主修标记、重数与已激活的「功法合击」高亮条）；
   - 下方为清晰网格浏览已学与待参悟功法（默认优先展示已学与当前可参悟/临近境界功法，提供「查看未得」轻开关），点击打开功法详情抽屉进行参悟、装配或推演。

---

## 2. 「此身战印」彻底去网页化 → 重塑为「实战流派与特效」

### 2.1 现状痛点
- 名称“此身战印”令人费解；打开后的 `gear:seals` 抽屉只有裸排文字段落、裸图标数字（`💎 54.54万 🔥 器魄 1,916`），像未排版的网页说明。

### 2.2 改造方案（`BuildRibbon.tsx` + `GearPanel.tsx`）
1. **更名与入口**：将「此身战印」更名为**「实战流派与特效」**（副标题 `锁妖塔 · 当前生效机制`），由藏剑阁大舞台角标（如 `游龙御剑 · 1特效`）打开。
2. **彻底游戏化的卡片结构（严禁裸奔段落）**：
   - **顶部主卡 · 当前兵形名牌**：醒目展示主兵形图标 + 名称（如 `游龙御剑`）+ 一句话战斗形态描述 + 当前全身已开槽位数 / 下一解锁部位胶囊；
   - **核心区 · 生效战斗特效列表**：每条特效做成独立暖宣纸/浅玉卡片——左侧带底框特效图标、右侧加粗特效名 + 一句话白话实战表现（如 `命中分出两剑，暴击再追斩`）+ 右上角小标签标明来源装备（如 `流光细剑`）；若尚无特效，给出一张清晰的「试换建议卡」并支持一键跳转查看推荐法宝；
   - **套装与合击区**：如有已穿戴套装件数或功法合击，用带进度条/件数胶囊的结构化卡片展示（如 `青冥剑套 1/2 件`），点击可查 2/4 件特效；
   - **规则收纳**：把“进塔时同部位装备共享最高星级、淬锋与器灵（铭文只跟原装备走）”和“养剑路线”收进紧凑的 `? 共修说明` 气泡或底部收纳区，**删除底部的裸奔灵石/器魄数字行**。

---

## 3. 全资产「背包与角色」升级（让玩家一眼看到自己全部家当）

### 3.1 现状痛点
- `src/components/modals/DaoBodySheet.tsx` 的「背包」Tab 目前仅展示 `随身灵资`、`灵草`、`丹药`；玩家拥有的武器法宝、功法残卷、洞府种子、奇观图纸、洗炼石、星核、奇珍、宝箱全散落在不同场景里，没有统一盘点处。

### 3.2 改造方案（`DaoBodySheet.tsx`）
1. 保持顶层 3 大 Tab：`[ 背包 | 六维属性 | 战力明细 ]`，把「背包」升级为真正的**全资产总仓**。
2. 在「背包」内增加轻巧的**二级分类筛选胶囊**：`全部 | 灵资 | 装备功法 | 丹草种子 | 奇珍图纸`（默认 `全部`，按顺序分组展示，空组自动折叠不占版面）：
   - **① 随身灵资**：沿用当前清晰暖宣纸货币卡（点击看效率与去处）；如有待开长生宝匣 / 天机择宝 / 奇遇秘匣，也在顶部给清晰徽标卡并支持直达开启。
   - **② 兵刃与法宝**：展示 `state.ownedRelics`（或真品实例列表）全量格子，显示品阶边框、高清贴图、星级、`+强化`、`已佩` 徽章；点击弹出简洁详情（属性、来源）并提供**「前往藏剑阁」**按钮直达该器物。
   - **③ 功法与残卷**：展示已参悟功法（带 `运转中` 标记与星级/重数）以及 `state.bazaar.scrolls` 中正在攒的残卷（标明 `x/3 卷`）；点击可查看并直达藏剑阁功法页。
   - **④ 丹草、种子与杂物**：整合展示 `灵草`（保留筑基汲灵/换石入口）、`丹药`、`洞府种子袋（state.bazaar.seeds）`、`洗炼石（state.reforgeStones）`、`奇观图纸（state.bazaar.blueprints）`、`奇珍（state.ownedCurios）`、`星核（state.ownedStarCores）`、`古宝碎片（state.clones.fragments）`；所有格子统一使用 `ItemMark` / `resolveUnifiedItemArt` 高清贴图，彻底消灭无图项。
3. 顶部工具钮保留「查词 · 来源与用法」「收支与去处」，并确保弹窗内所有卡片严格遵循暖宣纸高可读规范（零暗底暗字）。

---

## 4. 问剑牌局：初期全面开放 + 初见剧情 + 高价值永久剑道加成

### 4.1 现状痛点与根因
1. `HubMountain.tsx` 第 675 行以 `startTutorial` 挂载 `SwordPractice`，`SwordDeck.tsx` 因此将 `fromShelf` 设为 `true`，导致完成或退出演练后 `leaveTutorial()` 直接 `onExit()` 关闭整个牌局，玩家永远进不去大厅和任何关卡！
2. `openTomb(world)`（`world.ts` 第 71 行）与 `canEnterSwordTomb`（`swordDaoEngine.ts` 第 56 行）硬锁在 **化神初期（realmIndex >= 6）+ 剑道四阶 + 本命剑格**，而牌局底层 100+ 张牌、5 关残局、7 位带剧场的考官、浅潭 6 关肉鸽早已做完，初期玩家完全摸不到。
3. 初次进入直奔演练教学，没有开场剧情铺垫。

### 4.2 改造方案
1. **彻底修复 `startTutorial` 死循环与双入口统一（不碰 `HubMountain.tsx`）**：
   - 在 `SwordDeck.tsx` 中：
     - **即使外部传入 `startTutorial={true}`，也不再把“退出教学”绑定为关闭整个牌局**！
     - 逻辑改为：首次进入（本地/存档尚未完成初见引子与演练）→ 先展示**初见剧场引子** → 玩家可选择「开始 2 分钟聚光演练」或「我已熟悉，直入牌局」；无论是演练通关还是点击跳过/返回，**一律平稳落入牌局主殿 `SwordGate`**！后续再次打开则直接进入 `SwordGate`（不再重复强制演练，右上角仍随时保留「重温演练」）。
   - 统一入口：`equipmentDisclosure.ts` 中 `showSwordDeckInGates` 从**炼气圆满（`realmIndex >= 1`）**起即开放可见；藏剑阁内的 `SwordArtsSheet.tsx` 也同步在早期可进入同一个牌局主殿，不再两套体验。

2. **补齐精炼的初见剧情引子（`src/data/swordDeck/stories.ts` + `SwordDeck.tsx`）**：
   - 新增一段 4~6 句的高质感国风初见开场剧场（如 **「寒潭初问剑」**：陆青松 / 沈迟在水畔点破“锁妖塔靠灵气与兵刃，但剑客破境还须识破对手起手与破定断蓄，且借这方寒潭牌局演练万千剑势”），使用现有 `InkAvgTheatre` 或牌局轻剧场卡片呈现，提供「跳过」键，看毕落档（不再重复弹窗）。

3. **初期即开放完整关卡梯度（`SwordGate.tsx`、`world.ts`、`disclosure.ts`、`SwordDeck.tsx`）**：
   - **第一阶 · 炼气圆满 / 筑基初期（`realmIndex >= 1`）立即可玩**：
     - **`问剑五试`（5 关战术解谜残局）**：无数值门槛，随时可挑战，逐关破局；
     - **`浅潭试剑`（6 关 Roguelike 选路抓牌闯关）**：**解除化神+剑道四阶硬锁**！初期即可携带当前主兵形入潭体验完整 6 关抓牌、古器、营地与破定爽感（注：保留原有后期 `closedDaoTrial` 剑道四阶正式考核证逻辑，不影响 `daoExamEngine` 既有规则与测试；初期入潭作为「浅潭历练/首破」正常记录通关进度并颁发永久剑道加成！）。
   - **第二阶 · 金丹期起（`realmIndex >= 4`）开放**：
     - **`寒山试剑台`（7 位带前后剧情小剧场的考官）**：随时可按阶切磋拿首胜永久加成；若满足剑道升阶条件则同步颁发正式升阶道证。
   - **第三阶 · 化神期 + 浅潭全通（或剑道五阶）开放**：
     - **`深冢远征`（15 关高难肉鸽）**：完整双兵形临阵易兵、器魂助阵、剑域爆发、拓印兵形残卷。
   - 改造 `SwordGate.tsx` 布局：让主殿清晰展示「永久剑道加成总览条」+「问剑五试」「浅潭试剑（6关）」「寒山试剑台」「深冢远征（15关）」四块卡片（未达境界的明确显示解锁境界，已解锁的一点即玩），不再把五试和寒山藏在不起眼的“更多试炼”二级抽屉里！

4. **奖励绑定高价值永久剑道加成（跨世保留，真实进战力与战力明细）**：
   - **存档数据结构（100% 兼容 V19）**：
     - 在 `src/types/game.ts` 的 `SwordTrials` 接口及 `src/engine/saveEngine.ts` 的 `swordTrials` 默认值与归一化逻辑中，新增向后兼容的可选/默认字段（**绝不修改 `SCHEMA_VERSION = 19`**，旧 V19 存档缺省时自动补空默认值，跨世兵解/重入凡尘时**保留永久剑道进境**）：
       - `puzzlesCleared?: number[]`（已破的问剑五试编号 `1..5`）
       - `shallowBestStage?: number`（浅潭试剑历史最高突破关数 `0..6`）
       - `examinersCleared?: number[]`（寒山试剑台历史击败的考官阶数 `1..7`）
       - `deepClearedCount?: number`（深冢 15 关历史通关次数）
   - **永久剑道加成数值设计（新增 `swordDeckPermanentBonuses(state)` 于 `src/engine/swordDaoEngine.ts`）**：
     - **问剑五试（最多 5 关）**：每首破 1 关，永久获得 **飞剑伤害 `+6%`（独立乘区，5 关满 `×1.30`）** + **暴击率 `+1.5%`（5 关满 `+7.5%`）**；每关首通另即时发放灵石与器魄奖励。
     - **浅潭试剑（最多 6 关）**：每首破 1 关，永久获得 **飞剑攻速 `+4%`（6 关满 `+24%`）** + **无视护甲真伤穿透 `+1%`（6 关满 `+6%`）**；全通浅潭 6 关额外永久解锁 **飞剑数量 `+1`**！
     - **寒山试剑台（最多 7 位考官）**：每首胜 1 位，永久获得 **暴击倍率 `+0.08`（7 位满 `+0.56`）**。
     - **深冢远征（15 关）**：首通永久获得 **飞剑伤害 `×1.15` + 剑道破定/全技能底蕴提升**。
   - **接入实战与战力明细**：
     - 在 `src/engine/modifierEngine.ts` 中调用 `swordDeckPermanentBonuses(state)`，将上述加成注入 `swordDamage`、`critChance`、`swordAttackSpeed`、`swordTrueFraction`、`swordCount`、`critMultiplier`（当玩家未通关任何牌局关卡时所有加成为 0 / `×1.0`，确保 `balanceAudit.test.ts` 既有基准数值测试 100% 稳定通过！）。
     - 在 `src/components/layout/CombatLedger.tsx`（战力明细）新增「问剑剑意（永久）」乘区行，并在 `SwordGate` 顶部展示当前已解锁与下一关可拿的永久剑道加成，让每一盘牌局都有肉眼可见的战力跃升正反馈！
   - **胜利结算落档**：在 `SwordDeck.tsx` / `world.ts` 胜利结算时，通过安全的 store action 将首通进度与首通物资写入持久化存档并弹清晰结算奖励条（展示本次新解锁的永久剑道属性变化）。

---

## 5. 验收清单与测试要求

1. **自动化验证（必须全绿）**：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build
   ```
   - 必须通过 `saveEngine.test.ts`（V19 往返兼容）、`balanceAudit.test.ts`、全部现有 `swordDeck` 测试；
   - 新增/更新单测覆盖：
     - 问剑牌局初期（`realmIndex = 1` / `2`）即可进入五试与浅潭 6 关，通关后永久剑道加成正确写入 `swordTrials` 并显著抬升 `computeDerivedStats` 与 `battlePower`；
     - 跨世轮回（`resetMortalLife`）保留问剑牌局永久进度与加成；
     - 传入 `startTutorial={true}` 时完成或跳过演练正确进入主殿而非退出；
     - 背包全资产视图正确读取并展示已拥有法宝、功法、残卷、种子、图纸、洗炼石、奇珍与星核。
2. **双端可视化验证（`390×844` 手机竖屏 + `1280×800` 桌面）**：
   - 藏剑阁：顶部干净的 `[ 兵刃法宝 | 功法秘籍 ]` 双切；神兵舞台高大舒展（不再压成窄缝），全身槽位小格清晰可切，下一阶神兵掉落预告直观可见，底部强化/升星单行利落；
   - 实战流派与特效（原此身战印）：卡片化清晰排版，零网页感裸奔段落与裸资源行；
   - 背包与角色：4 分类全资产行囊完整展示所有已得物品，贴图齐全，点击法宝可直达藏剑阁；
   - 问剑牌局：从「全部玩法」首次点击进入 → 播「寒潭初问剑」引子 → 演练完/跳过直接进牌局主殿 → 筑基档即可直接开打「问剑五试」与「浅潭试剑 6 关」→ 赢完回看主殿顶部与战力明细，永久剑道加成实时生效；
   - 检查 `prefers-reduced-motion` 下静态提示完好，Console 零报错。
