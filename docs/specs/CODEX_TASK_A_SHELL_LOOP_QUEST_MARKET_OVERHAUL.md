# Codex 任务 A：主循环 UI 治本 × 挂机宝箱与红点穿透 × 剧情精英事件流 × 万宝仙坊重塑

> **适用环境**：macOS 本机统一使用 Homebrew Node 24（`export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`）。提交前必须跑通 `npm run typecheck`、`npm run test`、`npm run build`，并在 `390×844` 与 `1280×800` 生产预览中核对 UI。
>
> **并行防冲突声明**：本任务与「Codex 任务 B（藏剑阁 / 战印 / 全资产背包 / 问剑牌局）」并行推进。请严格遵守下文「文件所有权边界」，**不要修改任务 B 的独占文件**。

---

## 0. 文件所有权边界（严格遵守，避免合并冲突）

### 本任务（Task A）拥有并修改的范围
- **仙山主界 & 顶栏 & 挂机宝箱 & 弹窗外壳**：
  - `src/components/hub/HubMountain.tsx`（注：保留 `<SwordPractice ... />` 挂载行不动，交由 Task B 在 `SwordDeck.tsx` 内部兼容）
  - `src/components/hub/GatheringCoffer.tsx`、`src/components/hub/gatheringCoffer.css`
  - `src/components/hub/LaterDock.tsx`
  - `src/components/modals/InkSheet.tsx`、`src/components/modals/InkDialog.tsx`
  - `src/engine/idleChestEngine.ts`（及 `src/store/useGameStore.ts` / `src/store/worldStore.ts` 中与挂机宝箱/任务结算相关的最小改动）
- **红点信号与内层穿透**：
  - `src/engine/uxSignals.ts`、`src/engine/attentionEngine.ts`
  - 内层红点挂载：`src/components/modals/QuestScrollSheet.tsx`、`src/components/panels/CavePanel.tsx`、`src/components/panels/MeridianPanel.tsx`
- **任务与剧情精英流**：
  - `src/components/modals/QuestScrollSheet.tsx`、`src/components/modals/questLeaf.css`
  - `src/components/modals/StoryTheatreModal.tsx`
  - `src/components/panels/CultivationDuel.tsx`（仅修改 `StoryDuel` 部分，勿动 `ClosedDaoDuel` 的 `SwordDeck` 调用）
  - `src/components/nextStep.ts`、`src/engine/questEngine.ts`、`src/engine/nextAction.ts`
- **万宝仙坊（商店）**：
  - `src/data/bazaar.ts`、`src/engine/bazaarEngine.ts`
  - `src/components/panels/market/marketProduct.ts`、`src/components/panels/market/CommonMarket.tsx`、`src/styles/scene-market.css`
- **全局暖宣纸弹窗与顶栏样式**：
  - `src/styles/afk-storybook.css`、`src/styles/scene-stamps.css`、`src/styles/mobile-craft.css`
  - `src/components/modals/SaveModal.css`、`src/components/modals/curated.css`、`src/components/modals/offlineBriefing.css`、`src/components/panels/daoPaths.css`、`src/components/panels/caveCraft.css`、`src/components/world/worldPanels.css`
- **对应单元测试**：更新并新增 `uxSignals.test.ts`、`bazaar` / `quest` / `idleChest` 等对应测试。

### 禁止修改（归属 Task B）
- `src/components/panels/GearPanel.tsx`、`src/components/panels/WeaponHall.tsx`、`src/components/relic/**`
- `src/components/panels/tower/BuildRibbon.tsx`、`src/components/panels/gearFlow.css`
- `src/components/modals/DaoBodySheet.tsx`
- `src/components/swordDeck/**`、`src/components/panels/SwordArtsSheet.tsx`、`src/engine/swordDeck/**`、`src/engine/swordDaoEngine.ts`、`src/data/swordDeck/**`
- `src/engine/modifierEngine.ts`、`src/components/layout/CombatLedger.tsx`

---

## 1. 全站弹窗“暗底暗字”根治 + 顶栏排版与返回条重塑

### 1.1 现状根因
1. 此前暖宣纸化（`afk-storybook.css`）把 `dialog.ink-dialog` 改成浅暖宣纸并压深了全局文字色，但多处子容器仍保留旧版暗黑底色（`#111b21` / `#141f22` / `#172b2a` / `#181f28`），造成严重的**暗底暗字看不清**：
   - `地脉温养` / `剑匣蕴灵` / `星盘微悟`（`src/components/layout/RetreatActions.tsx` + `src/styles/scene-stamps.css` 的 `.sink-altar-head`、`.sink-delta-row`、`.sink-milestone-box`）
   - `先贤星影 · 支线机缘`（`src/components/modals/questLeaf.css` 的 `.sage-echo-section`、`.sage-echo-head`）
   - 同类遗留：`SaveModal.css`、`daoPaths.css`（破境总览）、`curated.css`（天机择宝）、`offlineBriefing.css`（出关简报）、`caveCraft.css`、`worldPanels.css`（分身来信 `.sink-preview`）、`scene-stamps.css`（`.v9-depth-card`）。
2. `src/components/modals/InkSheet.tsx` 第 18 行渲染了 `<button className="sheet-origin ink-action">↩ 返回{back.label}</button>`，在 iOS 上会渲染成突兀的蓝色系统方块 Emoji `↩️` 巨型按钮，极度“网页化”。
3. `src/components/hub/HubMountain.tsx` 中，`.hub-right-rail`（「来信」「故事」）在 `src/styles/afk-storybook.css` 被写死 `top: 66px; right: 10px`，在手机刘海屏下直接覆盖顶栏最右侧的「存档与设置」按钮；同时左上角 `.hub-resources` 在高数值下出现 `灵气 +XX/秒`、`灵石` 与 `3539秒`（加速露倒计时）重叠踩踏。

### 1.2 改造要求
1. **暖宣纸语义色统一**：
   - 凡位于 `dialog.ink-dialog[data-surface="paper"]` 内的面板（上述全部 CSS 文件），全部改用暖宣纸/浅木卡语义表面（如卡片浅底 `#fbf3e0 ~ #f2e3c3`、暖金/木褐边框、主文字 `#2f1b08`、辅文字 `#5d4329`、强调色深青玉 `#146652` / 暖金 `#9a5a0a` / 朱砂 `#a82b20`），保证所有文字对比度 ≥ 4.5:1（WCAG AA）。
   - 如果个别特殊展示区块确实需要保留深色舞台（例如破境山脊图或稀有度展台），必须显式声明浅色文字（`#f7ecd2` / `#c8ded5`），绝不允许“暗底配深字”。
2. **改造 `InkSheet.tsx` 返回条**：
   - 彻底移除系统字符 `↩`；改为使用 `lucide-react` 的 `ChevronLeft` / `CornerUpLeft` 图标 + 轻量文字链（如紧凑木纹胶囊或贴靠弹窗顶部的轻巧返回条，高度 ≤ 32px，非全宽块状按钮），保留键盘聚焦与返回路径逻辑。
3. **修复仙山顶部 HUD（390×844 与 1280×800 零重叠）**：
   - 重构 `.hub-right-rail` 定位：置于顶栏下方独立流或使用 `top: calc(env(safe-area-inset-top, 0px) + var(--hub-topbar-height, 102px))`（确保永远低于 `.hub-corner-right` 按钮底边至少 `10px`），在 390×844（含安全区）下「静音 / 消息记录 / 存档与设置」3 颗按钮 100% 完整露出、可点无遮挡。
   - 重构 `.hub-resources`：确保灵气（含 `/秒`）、灵石、加速露倒计时采用清晰的弹性换行或双胶囊分排（如第一行灵气，第二行灵石 + 加速露，或合理 `gap` + `flex-wrap` + `min-width: 0`），绝不发生文字与图标重叠。

---

## 2. 挂机宝箱真·收菜化 + 红点“降噪分层 & 父子穿透守恒”

### 2.1 挂机宝箱重做（解决“顶着感叹号但不知道怎么领”）
1. **现状问题**：
   - `GatheringCoffer.tsx` 中 `hasGoldReady = pendingTotal > 0 || (!quiet && smart?.tone === 'gold')`，导致哪怕待开宝箱为 0、进度条才 30%，按钮依然亮大红 `!`。
   - `idleChestEngine.ts` 在前台自动静默结算本金，导致玩家平时点开挂机宝箱几乎看不到“一键领取”按钮，只能看到产出速率、加速露与“推荐下一步”。
2. **改造要求**：
   - **剥离假红点**：挂机宝箱按钮的 `RedDotBadge` 与金色就绪态**只能**由真实可领收益驱动（`claimableIdle > 0 || pendingChests > 0 || pendingPicks > 0`），彻底移除 `smart?.tone === 'gold'` 对挂机宝箱红点的污染。
   - **真实可领的聚宝匣收菜体验**：
     - 无论是 `grandTowerScale === 600` 模式还是常规模式，让在线/离线挂机均在宝箱中持续蓄积可视化的**待收灵石/灵气（或聚宝匣奇遇单元）**（例如：保留自然流入防止卡新手，同时把聚宝匣积累的阶段灵石/器魄/长生宝匣/自选宝箱做成显式待领池，或允许满 60 秒即可一键收取阶段聚宝收益，满 5 分钟封存一个必出或高概率奇遇的金光单元）。
     - 点开「挂机宝箱」弹窗，**第一视觉位就是醒目的「一键收取」大按钮**（清晰列出当前可收的灵石 / 器魄 / 宝箱数量，点击后触发 `emitJuiceFly` 飞光 + 音效 + 清晰入账提示）。
     - 若当前无可领（刚收完），显示清晰的下一金光单元/宝箱倒计时进度条与「快速挂机（耗凝露）」入口，绝不亮红点误导。

### 2.2 红点体系重构（解决“外面有感叹号，进来找不到”）
1. **降噪分级规则（重构 `src/engine/uxSignals.ts` 与 `LaterDock.tsx`）**：
   - **外层红点/角标仅用于“高价值/可领/质变”动作**：
     - 主线/支线可领赏、先贤星影未拆阅、新来信/急报/求援；
     - 挂机宝箱/长生宝匣/天机择宝待开；
     - 破境条件已齐、道阶可升阶；
     - 灵草已成熟可收割、空田可免费/直接播种、未建造奇观图纸；
     - 藏剑阁：有更强装备可换、兵器强化满级可**升星突破**、有可参悟的新功法（**不再把“有灵石就能点强化+1”无限计入外层数字红点**，避免出现永远消不掉的 `藏剑阁 9`）；
     - 洞府：**不再把“有灵气就能点常规建筑升级”计入外层数字红点**（避免永远消不掉的 `洞府 3`），仅保留收草/空田/地脉重要节点/新图纸/洞天可封装。
   - **经脉**：只在有可冲新穴位或当前可突破时亮红点；如果只是仙山首页已显示的「突破小境」就绪，避免重复在「经脉」地标上制造无意义红点（或进入经脉后在「突破」按钮上同源高亮红点）。
2. **父子穿透守恒（强制约束）**：
   - **外层入口亮了红点，点进去第一屏必须直接看到至少 1 个对应的子红点**，逐级指引到真实操作控件：
     - `任务 (!)` → 若是「支线与故事（含先贤星影可拆阅）」触发，`QuestScrollSheet.tsx` 的「支线与故事」Tab 按钮本身必须挂 `RedDotBadge`；「大道阶途」可升阶时其 Tab 亦挂 `RedDotBadge`；
     - `洞府` → 内部「收草 / 播种 / 奇观图纸 / 地脉」对应按钮或格子必须有同源视觉提示；
     - `经脉` → 可冲穴节点在视野内高对比高亮，顶部/工具钮同步标示可冲数量与「直达可冲穴位」按钮。

---

## 3. 任务界面重构 + 宿敌改「非阻塞·剧情精英怪节点」

### 3.1 宿敌改版（产品对齐结论）
- **保留 12 章《碎天残纪》反派与剧场资产，但从“强制卡关擂台”降维为“非阻塞·剧情精英怪节点”**：
  1. **不阻塞主线推进**：在 `questEngine.ts` / `nextAction.ts` / `QuestScrollSheet.tsx` 中，当玩家完成本章行迹并做完第二幕抉择（领章赏）后，本章主线即可流转至下一已解锁章节（不再因为未打宿敌而把仙山主行动签死死锁在「迎战宿敌」上）。
  2. **剧情精英怪体验（改造 `StoryDuel` in `CultivationDuel.tsx`）**：
     - 从第二幕剧场抉择完毕后，直接呈现「剧情精英拦路」卡片（显示反派名号、一句台词、精英机制标签、首杀丰厚掉落：`悟道点 +2` + 灵石 + 解锁第三幕余波），提供 **「拔剑斩敌」** 与 **「稍后再战」**。
     - 点击「拔剑斩敌」**直接进入战斗（去掉 `run === 0` 那层多余的战前说明书弹窗）**，默认开启自动御剑战斗（玩家战力达标可 20~30 秒轻松爽快碾压，战力不足亦可手操闪避/战技/大招打断蓄力越级首杀），胜后一键展开第三幕余波剧场。
     - 暂缓未打的剧情精英，收纳在任务弹窗的轻巧「待斩剧情精英」条或「故事」卷轴中，随时可补打领首杀，不霸占主行动签。

### 3.2 任务与剧情交互重构（去工单化、事件流化）
1. **仙山主行动签（`HubMountain.tsx` + `nextStep.ts`）**：
   - 废除冰冷文案 `选一份章赏：只选一份，领取后迎战宿敌`；
   - 行迹齐备待抉择时，显示具体情境事件钩子，例如：`{script.acts.climax.title} · 赴约抉择`（副标题用一句简短冲突引子，如 `执律使携封条堵在塔前，去听他开价`）；
   - 点击主行动签直接打开 `StoryTheatreModal` 第二幕剧场（剧场右上角保留「跳过剧情直接抉择」按钮给速通玩家），在剧场冲突顶点完成二选一并当场入囊。
2. **「任务与故事」弹窗大瘦身（`QuestScrollSheet.tsx`）**：
   - **删除「当前任务」页中与「展开抉择剧情」并排的两个裸奔领赏按钮**——待抉择时只保留清晰的情境卡 + 主按钮「展开抉择剧情」（或次级文字按钮「跳过对话直选」），杜绝没看前因先领低保。
   - **版面减负**：
     - 「当前任务」页只保留：**① 顶部主事件卡（当前章名 + 当前最紧要目标 + 一句带世界观动机的短文案 + 进度条 + 唯一前往/领赏钮）** + **② 本章剩余步骤清单（最多 3~4 条，去掉杂乱多层嵌套）** + **③ 如有未斩剧情精英，挂一条精简首杀挑战条**。
     - 将厚重的《碎天残纪》寓言长文、三幕回看条、道心因果账本与历史章节归档，收拢到「支线与故事」或「长生录/故事」中查看（或收纳为底部折叠入口），让「任务」回归清爽、一眼看懂的行动面板。
   - 给「支线与故事」「大道阶途」Tab 正确挂上 `RedDotBadge`，确保先贤星影可拆阅或大道可升阶时一眼可见。

---

## 4. 万宝仙坊（商店）全贴图化 + 严格境界供货 + 货架结构化

### 4.1 全面补齐商品贴图（消灭通用六边形和小绿山）
- 审查 `src/data/unifiedArtManifest.ts`，项目已有完整的 `building`、`herb`、`seed`、`pill`、`star-core`、`curio`、`spirit-fire`、`resource`、`relic`、`technique`、`hud` 绘本贴图与 `resolveUnifiedItemArt`。
- 改造 `src/components/panels/market/marketProduct.ts` 与 `CommonMarket.tsx`：
  - 将货架图腾从旧 `InkGlyph` 切换为基于 `resolveUnifiedItemArt` / `ItemMark` 的高清绘本商品图 + 品阶框：
    - `seed` → 对应灵草/种子图
    - `blueprint` → `resolveBuildingArt(product.targetId)`（增幅灵碑等奇观直接显示对应精美建筑图，告别小绿山）
    - `pill` → 对应丹药图
    - `technique` / `scroll` → 对应功法秘籍/书卷图
    - `curio` / `star-core` / `spirit-fire` / `relic-blank` → 对应真品图
    - `codex` / `curated`（定向匣）→ 宝箱/定轨宝匣专属图（如 `UNIFIED_HUD_ICONS.chest_full` 或带流派色晕的宝匣徽图），不再用纯六边形 `sigil`
    - `reforge-stone` / `token` → 对应资源贴图（`reforgeStones` / `immortalSeekTokens`）
  - 确保商品详情弹窗 `InkSheet` 内同步展示对应高清商品图。

### 4.2 严格按进度解锁出货（彻底杜绝前期刷出后期货）
改造 `src/data/bazaar.ts` 与 `src/engine/bazaarEngine.ts`：
1. **增加显式商品准入判定 `isBazaarProductEligible(product, state)`**：
   - `pill`：仅在 `state.unlockedSystems.includes('alchemy')`（金丹期开启控火丹房）后出现；
   - `blueprint`：仅在 `state.unlockedSystems.includes('cave') && caveWondersUnlocked(state)`（洞府奇观已解锁，且该奇观符合当前境界）后出现，且已持有足量/重复无用时不优先污染；
   - `token`：仅在 `marketDisclosure(state).seeking && isResourceSinkUnlocked(state, 'immortalSeekTokens')` 后出现；
   - `technique` / `scroll`：仅出现当前境界或下一境界可读/可用的功法（尊重 `minRealmIndex` / `unlockWave` 梯度，不把上界/远后期功法塞进筑基常市）；
   - `seed`：仅出现玩家洞府当前可种或即将可种的灵草（如筑基期以基础/中阶灵草为主，高阶毒莲等按境界梯次放开）；
   - `codex`：只在 `state.unlockedSystems.includes('codex')` 后出现；
   - **黑市奇货池（`BLACK_MARKET_PRODUCTS`）严格门控**：
     - `reforge-stone`（极品洗炼石）：**仅在 `gearRefiningUnlocked(state)`（金丹起）或已解锁洗练后才可刷出**，严禁筑基圆满刷出 1.25 万灵石却无处可用的洗炼石；
     - `spirit-fire`（异火）：仅在 `alchemyFireUnlocked(state)` 后刷出；
     - `star-core`（星核）：仅在 `state.unlockedSystems.includes('talents')`（元婴）后刷出；
     - `curio`（奇珍）：仅在 `curioRackUnlocked(state)` 后刷出；
     - `relic-blank`（双天品铭器胚）：仅在 `state.realmIndex >= 4`（金丹起）后刷出；
     - 筑基期若开启黑市位，提供筑基期立即可用的高价值稀缺奇货（如当境极品灵草包、筑基特惠功法残卷、洞府基础稀缺图纸、器魄礼匣），或清晰将黑市高阶奇货延后至金丹解锁。
2. **常市 5 格改为结构化品类槽位**：
   - 刷新货架时不再全池盲随，而是尽量按槽位保底品类（例如：① 灵草种子/养成刚需位、② 功法残卷/剑诀位、③ 洞府基建/图纸位（未解奇观时退化为灵草或养成刚需）、④ 择宝/图鉴匣位、⑤ 惊喜折扣位），并自动兜底，确保每次刷新货架结构丰富、件件当下能用。
   - **兼容旧档**：读取存档或进入商店时，若历史货架上已有不符合当前解锁的未锁定旧商品，可自动过滤或于下次刷新平滑替换，不影响 V19 存档 schema。

---

## 5. 验收清单与测试要求

1. **自动化验证（必须全绿）**：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build
   ```
   - 补齐/更新单测覆盖：
     - 商店进度门控单测（验证筑基期绝不会刷出 `极品洗炼石`、未开丹房不刷丹药/异火、未开星盘不刷星核、未开奇观不刷奇观图纸）；
     - 红点降噪与穿透单测（常规 `+1` 强化 / 常规建筑升级不触发外层红点数字；挂机宝箱在无可领内容时不亮红点）；
     - 剧情精英节点不阻塞主线推进测试；
     - V19 存档往返测试全绿。
2. **双端可视化验证（`390×844` 手机竖屏 + `1280×800` 桌面）**：
   - 仙山主页：右上「来信/故事」与「静音/消息/存档设置」零遮挡；左上资源条高数值（如 `71.18万 +1.68万/秒`、`49.12万`、`3539秒`）零重叠；
   - 挂机宝箱：无待收时不亮红点；蓄积后亮红点，点开顶部直接有「一键收取」，点完红点消失；
   - 弹窗可读性：逐一核对「地脉温养」「任务与故事 → 当前任务 / 支线与故事（先贤星影）」「存档与设置」「破境总览」「天机择宝」，全站零暗底暗字、零蓝色 `↩` Emoji 按钮；
   - 万宝仙坊：全部 5~6 个商品均有高清绘本图，无通用六边形/小绿山占位；筑基测试档刷 20 次均无超前后期货；
   - 任务与剧情精英：主行动签触发情境抉择剧场，选完即可推进下一章，精英战直入战斗且支持自动过关；
   - 检查 `prefers-reduced-motion` 下静态提示完好，Console 零报错。
