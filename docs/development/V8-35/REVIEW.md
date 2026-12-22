# V8-35 · 筑基金丹三大养成场水墨手游化（洞府阵盘 · 青铜丹房 · 万宝仙坊）

基于 `origin/feat/v8-living-world`（`7a6ac8941c1436e6b38cdeca05f497c072bae9cd`）拉出分支 `agy/v8-35-midgame-scenes-ui`。未改动 `src/engine/`、`src/store/`、`src/data/` 与 V19 存档结构，完整保留全部 `data-guide` 聚光埋点与内置小游戏引擎。

## 核心改造要点

1. **五方洞府与护山大阵外壳（`CavePanel.tsx`、`scene-cave.css`、`caveCraft.css`、`cave/Campaign.tsx`、`Campaign.css`）**
   - **阵盘聚焦与层级收束**：强化 5×5 / 6×6 五行阵盘暗墨细金盘缘、相生连辉、寻龙交汇高亮环与奇观占格层次；底部工具坞收束为一体式暗墨鎏金胶囊坞（`营造 / 观阵 / 护山大阵 / 阵谱 / 府藏`），顶部灵田操作升级为轻盈药丸控键，手机端（390×844）与桌面端均无压迫感与换行溢出。
   - **抽屉手游化与 0 `<details>`**：建筑页签改用卷轴金线页签、建筑/灵种/奇观抽屉统一 84×84 柔光玉牌与温润鎏金主键，藏卷入口改为墨玉铭牌卡；清零 `CavePanel.tsx`（3 处）与 `cave/Campaign.tsx`（1 处）的 `<details>`，阵位生克、阵谱图录、生克与产出及旧阵拓本收进 `JadePopover` 玉简。

2. **青铜丹房与引雷台同步（`AlchemyPanel.tsx`、`scene-alchemy.css`、`alchemyCraft.css`、`RefiningPanel.tsx`、`gearFlow.css`）**
   - **三色火候呼应与黄金压炉窗**：为 `.kiln` 接入 `data-fire` 联动文火（青玉）/ 武火（炽琥珀）/ 魔火（幽紫）炉周灵韵；黄金压炉窗（`data-window="true"`）开启时叠加鎏金火环脉冲与高对比度炉心高亮，同时在 `prefers-reduced-motion: reduce` 下提供清晰静态双金环提示；优化火尺、炉旁异火/丹位墨玉签、底栏印章与成丹浮签。
   - **丹方与试药抽屉升级 + 0 `<details>`**：丹方簿、玉瓶、异火匣、战备丹槽与两味试药统一柔光玉牌；搜索框（`.ink-input`）与独门方名输入框打磨为宣纸暗底细金线样式；清零 `AlchemyPanel.tsx` 的 `<details className="kiln-rule">` 与 `RefiningPanel.tsx` 的 `<details className="gf-etch-page">`，改为 `JadePopover` 玉简。

3. **万宝仙坊、夜渡鬼市与问剑寻宝（`MarketPanel.tsx`、`CommonMarket.tsx`、`TargetPicker.tsx`、`marketHall.css`、`marketStage.css`）**
   - **卷轴金线导航 + 珍宝玉牌货架**：分馆导航统一为 `V8-33B` 卷轴金线页签，掌眼乘局保留克制朱砂「渡」印入口；货架每件货品升级为带品阶柔光、自定义 SVG 灵石铭牌的珍宝玉牌。
   - **黑市朱砂「已锁」印**：货品锁定态右上角锁钮与左上角朱砂双线「已锁」小篆印联动呈现，跨刷新与闭关留宝状态一目了然。
   - **祭坛、定轨与抽屉统一**：问剑寻宝祭坛升级为暗金宣纸墨玉祭坛与清晰保底进度卡；定轨筛选搜索框与前世器谱网格、碎片兑换与货品详情抽屉全部回归 84×84 柔光玉牌与温润鎏金主键（同步统一 `NightMarket` 主键）。

## 双端实拍验收（1280×800 与 390×844）

| 场景 | 手机 390 × 844 | 桌面 1280 × 800 |
| --- | --- | --- |
| 五方洞府主阵盘（相生连辉 + 寻龙交汇 + 胶囊工具坞） | [五方洞府](phone-cave.jpg) | [五方洞府](desktop-cave.jpg) |
| 洞府阵法参谋抽屉（0 `<details>` + 玉简入口） | [阵法参谋](phone-cave-drawer.jpg) | [阵法参谋](desktop-cave-drawer.jpg) |
| 青铜丹房（武火灵韵 + 黄金压炉窗脉冲） | [青铜丹房](phone-alchemy.jpg) | [青铜丹房](desktop-alchemy.jpg) |
| 丹方簿抽屉（宣纸细金搜索框 + 84×84 柔光玉牌） | [丹方簿](phone-alchemy-drawer.jpg) | [丹方簿](desktop-alchemy-drawer.jpg) |
| 万宝仙坊货架（SVG 灵石铭牌 + 朱砂「已锁」印） | [万宝仙坊](phone-market.jpg) | [万宝仙坊](desktop-market.jpg) |
| 问剑寻宝祭坛（定轨 + 双保底卡 + 鎏金十连键） | [问剑寻宝](phone-market-seeking.jpg) | [问剑寻宝](desktop-market-seeking.jpg) |

## 全量校验

- `npm run typecheck`：通过
- `npm run test`：286 个测试文件全绿（22 个核心面板纳入 `gameUi.test.tsx` 源码守卫：0 `<details>`、0 `<select>`、0 系统彩色 Emoji，本轮全项目 `<details>` 净减 6 个）
- `node scripts/audit-disclosure-budget.mjs`：通过
- `node tiandao/validate.mjs src/data/tiandaoArcs/*.json`：通过
- `node src/engine/meridianDao/audit.ts`：通过
- `node docs/development/V8-13A/projection-audit.mjs`：通过
- `npm run build`：通过
- 真实 Chromium 双端验收（1280×800 & 390×844）：12 张实拍全覆盖，0 Console/Page Error，0 横向溢出，0 DOM `<details>` / `<select>`，玉简 `Esc` 关闭与焦点归还正常。
