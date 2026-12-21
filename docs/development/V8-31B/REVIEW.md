# V8-31B 体验修复验收

交付分支 `codex/v8-31b-greenlight-fixes`，基线 `b199ac637d4c5f19385d112fa47acbbd77385e2e`。独立完整克隆，核过远端分支、祖先关系与起点。Node 24.19.0，先执行 npm ci 和生产构建，基线副本放在仓库外。未改 V21、存档读写协议、战斗物理、牌局出牌规则、古剑冢资格或跨局交易。

## 先看实拍

[旧版](before/)与[新版](after/)按相同文件名配对。前缀 desktop 为 1280×800，phone 为 390×844 手机触控模拟。下表每行可直接打开对应原图，完整文件名见文末。四张新增问剑演练图没有旧版直达入口可配对。

|场景|手机旧版|手机新版|桌面旧版|桌面新版|
|---|---|---|---|---|
|cave|[查看](before/phone-cave.jpg)|[查看](after/phone-cave.jpg)|[查看](before/desktop-cave.jpg)|[查看](after/desktop-cave.jpg)|
|defend|[查看](before/phone-defend.jpg)|[查看](after/phone-defend.jpg)|[查看](before/desktop-defend.jpg)|[查看](after/desktop-defend.jpg)|
|drag-auto|[查看](before/phone-drag-auto.jpg)|[查看](after/phone-drag-auto.jpg)|[查看](before/desktop-drag-auto.jpg)|[查看](after/desktop-drag-auto.jpg)|
|drag|[查看](before/phone-drag.jpg)|[查看](after/phone-drag.jpg)|[查看](before/desktop-drag.jpg)|[查看](after/desktop-drag.jpg)|
|early|[查看](before/phone-early.jpg)|[查看](after/phone-early.jpg)|[查看](before/desktop-early.jpg)|[查看](after/desktop-early.jpg)|
|foundation-practice|—|[查看](after/phone-foundation-practice.jpg)|—|[查看](after/desktop-foundation-practice.jpg)|
|foundation|[查看](before/phone-foundation.jpg)|[查看](after/phone-foundation.jpg)|[查看](before/desktop-foundation.jpg)|[查看](after/desktop-foundation.jpg)|
|gear-bind|[查看](before/phone-gear-bind.jpg)|[查看](after/phone-gear-bind.jpg)|[查看](before/desktop-gear-bind.jpg)|[查看](after/desktop-gear-bind.jpg)|
|gear-book|[查看](before/phone-gear-book.jpg)|[查看](after/phone-gear-book.jpg)|[查看](before/desktop-gear-book.jpg)|[查看](after/desktop-gear-book.jpg)|
|gear-hub|[查看](before/phone-gear-hub.jpg)|[查看](after/phone-gear-hub.jpg)|[查看](before/desktop-gear-hub.jpg)|[查看](after/desktop-gear-hub.jpg)|
|gear-sword|—|[查看](after/phone-gear-sword.jpg)|—|[查看](after/desktop-gear-sword.jpg)|
|gear|[查看](before/phone-gear.jpg)|[查看](after/phone-gear.jpg)|[查看](before/desktop-gear.jpg)|[查看](after/desktop-gear.jpg)|
|guide-hub|[查看](before/phone-guide-hub.jpg)|[查看](after/phone-guide-hub.jpg)|[查看](before/desktop-guide-hub.jpg)|[查看](after/desktop-guide-hub.jpg)|
|guide|[查看](before/phone-guide.jpg)|[查看](after/phone-guide.jpg)|[查看](before/desktop-guide.jpg)|[查看](after/desktop-guide.jpg)|
|linked|[查看](before/phone-linked.jpg)|[查看](after/phone-linked.jpg)|[查看](before/desktop-linked.jpg)|[查看](after/desktop-linked.jpg)|
|market|[查看](before/phone-market.jpg)|[查看](after/phone-market.jpg)|[查看](before/desktop-market.jpg)|[查看](after/desktop-market.jpg)|
|meridian|[查看](before/phone-meridian.jpg)|[查看](after/phone-meridian.jpg)|[查看](before/desktop-meridian.jpg)|[查看](after/desktop-meridian.jpg)|
|night-hammer|[查看](before/phone-night-hammer.jpg)|[查看](after/phone-night-hammer.jpg)|[查看](before/desktop-night-hammer.jpg)|[查看](after/desktop-night-hammer.jpg)|
|night|[查看](before/phone-night.jpg)|[查看](after/phone-night.jpg)|[查看](before/desktop-night.jpg)|[查看](after/desktop-night.jpg)|
|oldCave|[查看](before/phone-oldCave.jpg)|[查看](after/phone-oldCave.jpg)|[查看](before/desktop-oldCave.jpg)|[查看](after/desktop-oldCave.jpg)|
|oldMarket|[查看](before/phone-oldMarket.jpg)|[查看](after/phone-oldMarket.jpg)|[查看](before/desktop-oldMarket.jpg)|[查看](after/desktop-oldMarket.jpg)|
|purse|[查看](before/phone-purse.jpg)|[查看](after/phone-purse.jpg)|[查看](before/desktop-purse.jpg)|[查看](after/desktop-purse.jpg)|
|siege-preview|[查看](before/phone-siege-preview.jpg)|[查看](after/phone-siege-preview.jpg)|[查看](before/desktop-siege-preview.jpg)|[查看](after/desktop-siege-preview.jpg)|
|siege-roster|[查看](before/phone-siege-roster.jpg)|[查看](after/phone-siege-roster.jpg)|[查看](before/desktop-siege-roster.jpg)|[查看](after/desktop-siege-roster.jpg)|
|siege|[查看](before/phone-siege.jpg)|[查看](after/phone-siege.jpg)|[查看](before/desktop-siege.jpg)|[查看](after/desktop-siege.jpg)|
|stance|[查看](before/phone-stance.jpg)|[查看](after/phone-stance.jpg)|[查看](before/desktop-stance.jpg)|[查看](after/desktop-stance.jpg)|
|tower|[查看](before/phone-tower.jpg)|[查看](after/phone-tower.jpg)|[查看](before/desktop-tower.jpg)|[查看](after/desktop-tower.jpg)|
|war-preview|[查看](before/phone-war-preview.jpg)|[查看](after/phone-war-preview.jpg)|[查看](before/desktop-war-preview.jpg)|[查看](after/desktop-war-preview.jpg)|
|war|[查看](before/phone-war.jpg)|[查看](after/phone-war.jpg)|[查看](before/desktop-war.jpg)|[查看](after/desktop-war.jpg)|
|win|[查看](before/phone-win.jpg)|[查看](after/phone-win.jpg)|[查看](before/desktop-win.jpg)|[查看](after/desktop-win.jpg)|

## 改动与验证

1. **洞府与仙坊**。旧版空地和常市均直接露出小游戏。新版空洞府隐藏护山，灵泉与灵田相生后显露。沿用阵谱披露条件，兼顾二阶、扩建和历史证据。护山改为 44px 高的青色按钮。掌眼随夜渡显露。两处都读取所属旧册，指定引导或浮层也可显露。双端分别用空档、相生档、筑基常市、金丹及有旧册的低阶档验证。旧册档点入山图与牌桌成功。明确跳转的披露由单测覆盖。
2. **藏剑阁**。旧导航过滤当前页，移走立契后雷痕补到原位。新版固定高阶页签顺序，以 aria-pressed 标出当前页，双端逐个点击六页核对激活项。炼气无历史只留归鞘、温养两签，可点器身读传。筑基或已有契印、雷痕、炼器等证据时保留高级操作，仍按真品和载体限制。列表由仅印记改为器名加印记。手机把问道、详情移出页签行，器传从顶部显示，检查 scrollTop 为 0、页签无横溢。筑基及以上或已开剑道修习，可从阁中点一次问剑牌局进入聚光演练，正式玩法沿用原入口和资格。BridgeView、forge28、guide28 和 closedDaoTrial 保留。
3. **三局收益**。下表列出公式和实拍。灵气只填气海余量，掌眼按原回执入账，守脉沿用入侵编号。没有加新的货币、结算通道或存档字段。
4. **手机与桌面**。旧版同一触摸拖动后仍是神识托管，新版转为本人亲控且页面滚动量为 0。使用现有方向投影与移动事件，画布只接主触点，避开顶部和底部控制区，释放、取消、失焦和切换托管时清理。原画布已有 touch-action: none。桌面点地和键盘均走原路径。灵资窄屏改为单行局部滚动，六格坞标签禁折，落槌估价与余槌数分两行居中。新版实测手机灵资高 44px，锁妖塔正文一行，落槌两行各自不换行。
5. **山门与塔前**。开启锁妖塔后原本消失的经脉地标可直接进入经脉气海。主线任务签照常进入锁妖塔。展开备战后，引导与甲乙定式区交叠面积由手机 15,408、桌面 10,088 平方像素降至 0。第 5 层获胜后，新器入囊与手机层名交叠约 1,986 平方像素，现两端层名和胜利标题均为 0。收益栏区分“灵石与物品明细”和“此战所得”，保留原桥接内容。调装原按佩戴数给全部卡片计数，现显示“随身法宝 · 3 件（已佩 1）”，两端核对卡片均为 3 张。

## 小游戏回报

境界索引以 src/data/realms.ts 为准。3 是筑基圆满，4 才是金丹。下表按气海有余量、尚有领取资格计算。

|玩法与条件|旧值|新值|
|---|---:|---:|
|护山旧演阵，首次六波|气海 0.2% 与 2,000 × (境界索引 + 1)² 取小|气海 2%，向下取整|
|旧演阵，炼虚首次六波|162,000|24,524,778|
|五关战役，一、二、三星首通|5、5、8 阵印分别按每印气海 0.05% 与 500 × (索引 + 1)² 取小|分别给气海 2.5%、3%、4%，向上取整，阵印不变|
|筑基初期首关三星，实拍|36,000 灵气|658,905 灵气|
|筑基初期一星补三星 / 二星补三星|13,500 / 13,500|247,090 / 164,727 灵气|
|掌眼，筑基圆满三个难度每胜|24 / 32 / 40|84 / 112 / 140 灵石|
|掌眼，金丹三个难度每胜|30 / 40 / 50|360 / 540 / 720 灵石|
|金丹普通场含宝匣，实拍|50 灵石、天机铜权|380 灵石、天机铜权、玉筹问财|
|守脉每阶|1,400|2,800 灵石|
|三阶守脉越阶胜|5,040|10,080 灵石|

旧演阵非首满沿用旧额，同一局不能重复领。战役只发超过原最高星的差额，二星也有增量，重打同星不发，无尽潮仍按新高、最多 32 潮。掌眼胜局原为 (索引 + 1) × (4 + 2 × 难度)。新值取破境灵石价，金丹前按 3% / 4% / 5%，金丹起按 1% / 1.5% / 2%，向下取整，单胜封顶 4,500。每境每场仍限三胜一匣，宝匣灵石不变。胜局额外从难度加一与境界许可范围内取首件未拥有奇珍，旧匣规则、商印上限和铜钥境界不变。

### 夺脉首通灵石

|灵脉 ID|旧|新|
|---|---:|---:|
|jade_spring|400|1,200|
|ember_valley|650|1,950|
|bamboo_glen|650|1,950|
|misty_ford|600|1,800|
|dragon_crown|0|3,000|
|eastern_tide|1,200|3,600|
|western_gold|1,400|4,200|
|vermilion_steppe|1,250|3,750|
|cloud_seat|0|3,000|
|thunder_ridge|2,600|7,800|
|nine_horizons|0|3,000|
|emerald_abyss|2,750|8,250|
|broken_tide|0|3,000|
|sword_grave_rift|3,800|11,400|
|nether_crossroads|3,900|11,700|
|taixuan_apex|4,200|12,600|

首通香火、悟道点、奇珍和越阶额外 20% 灵石不变。实拍玉壶浅脉首次夺脉和一级守脉，前者香火仍为 120，后者悟道点仍为 1。

## 自动化与复现

|检查|结果|
|---|---|
|npm run typecheck、npm run build|通过，基线已有 world-data 与 world-rules 循环分块提示|
|npm run test|281 文件、2,562 用例全部通过|
|洞府、商道、宗道桥接、披露、塔画布与引擎专项|27 文件、407 用例全部通过|
|天道、经脉、投影|3 卷通过 0 拒收，8 个策略与 6 组扫描，280 局、519 次试招、5,425 步|
|V8-28C --combined|通过。两端覆盖寻宝、保管、取消、付费温养、刷新及任务签|
|冷启动|原始 1,067,400 → 1,067,130 字节，gzip 394,970 → 394,916，Brotli 330,664 → 330,513。最大 JS 422,642 字节，无超 500 kB 块|
|生产实拍|Chromium 145.0.7632.6，56 张基线、60 张新版。两端独立上下文，Console error、pageerror、HTTP ≥400 均为 0|

从交付根目录执行。BASE_DIST 指向以同一 Node 版本在冻结基线执行 npm ci 和 npm run build 后保存的 dist 副本。PW_PATH 指向外置 Playwright 1.58.2 模块目录，需已安装对应 Chromium。脚本使用本地临时端口、禁用 Service Worker，不访问玩家浏览器配置。可在 before 或 after 之后追加场景名分批执行。

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export PW_PATH=/tmp/pw31/node_modules/playwright
export BASE_DIST=/tmp/31bdist
npm run typecheck
npm run test
npm run test -- src/engine/caveDao/ src/engine/marketDao/ src/engine/sectRtsBridge.test.ts src/engine/craftDisclosure.test.ts src/components/towerInk/ src/engine/towerInk/
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
node docs/development/V8-28C/verify.mjs --combined dist
node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist
node docs/development/V8-31B/check.mjs "$BASE_DIST" before
node docs/development/V8-31B/check.mjs dist after
```

新档以初始状态及固定种子构造相应主线节点。其他测试档来自 V8-28C 的 lessonUsed 和 V8-15B 的 war，用独立上下文切换境界。护山从第一关布塔实守六潮，RTS 以鼠标与触控分别完成夺脉、守脉。掌眼用 V8-19A 合法操作序列生成末槌前的商册，在生产页面选牌、落槌并检查主档和商册，未把前面各槌当作浏览器实玩。调装和立契以点击切换核对，备战用 Enter 展开以免旧版气泡拦截鼠标。

## 边界与遗留

- 本机默认字体下，旧版灵资、锁妖塔标签、落槌估价以及器传首行未稳定复现任务书的折行或裁切。保留原始截图，按新版布局尺寸和可见内容验收。手机为 Chromium 触控模拟，未声称实体手机验收。
- 守脉实际结算与胜利战报已翻倍。阵容与军情中的出战前预览仍由白名单外 SectPanel.tsx 读取原基础额，一级预览显示 1,400，实得 2,800。见 siege-roster 与 siege。
- 原任务白名单外仅用户明确授权的 world.test.ts 与 pokerWorld.test.ts 各两处数值，逐文件对比只允许 24 改 84、188 改 368，防重复、回执和权限断言保留。

## 修改文件清单

以下为全部源码与测试。验收材料另含本报告、[主脚本](check.mjs)、[收益实操](rewards.mjs)及上方逐张列出的截图。

- `src/components/hub/HubMountain.tsx`
- `src/components/panels/CavePanel.tsx`
- `src/components/panels/GearPanel.tsx`
- `src/components/panels/MarketPanel.tsx`
- `src/components/panels/market/appraisal.css`
- `src/components/panels/tower/BattleLoot.tsx`
- `src/components/panels/tower/TowerPreparation.tsx`
- `src/components/relic/Stage.tsx`
- `src/components/relic/stage.css`
- `src/components/swordDeck/SpotlightCoach.tsx`
- `src/components/towerInk/hands.ts`
- `src/engine/caveDao/archive.test.ts`
- `src/engine/caveDao/archive.ts`
- `src/engine/caveDao/campaignBook.test.ts`
- `src/engine/caveDao/campaignBook.ts`
- `src/engine/craftDisclosure.test.ts`
- `src/engine/craftDisclosure.ts`
- `src/engine/marketDao/pokerWorld.test.ts`
- `src/engine/marketDao/world.test.ts`
- `src/engine/marketDao/worldRules.test.ts`
- `src/engine/marketDao/worldRules.ts`
- `src/engine/sectRtsBridge.test.ts`
- `src/engine/sectRtsBridge.ts`
- `src/styles/frame.css`
- `src/styles/scene-cave.css`
- `src/styles/wave1-polish.css`
