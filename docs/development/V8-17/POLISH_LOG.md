# 玉壶浅脉 · 两轮实玩手记

第一轮最影响判断的不是颜色，而是**哪里能走、哪里能点**：两条山道在山腰交成了不存在的岔口，莲瓣又恰好吃掉敌宗祖庭的题字。第二轮先让路线和目标读得清，再收边、提亮和试手势。

- 起点 [旧点将](screens/baseline/phone-briefing.jpg) → [还要再确认](screens/baseline/phone-ready.jpg) → [旧战场](screens/baseline/desktop-fight.jpg)：固定基点 `7439fdd3e7099cbaa8518e01f854e14d8f8d23c6`。这 6 张是旧版对照，不算第一轮。
- 第一轮 [实测记录](browser-round1.json) 和第二轮 [实测记录](browser-final.json) 各 9 条路线 × 桌面、手机两个新环境。每轮 32 个场面 × 双端，全部同名配对；另有 2 张排障图。图为浏览器原视口，未拼图补画。实时时序不同，比较位置与可读性，不声称两次逐像素相同。

## 从画面里挑出来的事

| 首轮看到的问题 | 第二轮改动和复查 | 图对 |
|---|---|---|
| 亲临夺脉的金线压到敌旗上方；返回处露出不同画风的箭头。桌面左下营贴着人物。 | 为旗和山脚分别留出空隙；改为纯字回山河图。开局先能看清两军，再换人。 | [手机前](screens/round1/phone-briefing.jpg) / [后](screens/final/phone-briefing.jpg) · [桌面前](screens/round1/desktop-briefing.jpg) / [后](screens/final/desktop-briefing.jpg) |
| 六人点将一行只能见三人半，右边第四张断头，下半屏空着，反倒看不到沙盘。 | 手机换成下缘抽屉，三列两排，六人一次看全。收起后选中人和令印都还在。 | [前](screens/round1/phone-roster.jpg) / [后](screens/final/phone-roster.jpg) · [换帅](screens/final/phone-change.jpg) |
| 神坛下方两道看似相交，桌面西侧又挤成一条；河尾像被剪断，路肩太像铁轨。 | 从山脚就分开出路，碎石、苔色替代齐刷刷的双边线，两端收进浅潭。三桥仍是明确过江处。 | [手机前](screens/round1/phone-fight.jpg) / [后](screens/final/phone-fight.jpg) · [桌面前](screens/round1/desktop-fight.jpg) / [后](screens/final/desktop-fight.jpg) |
| 中脉营上方弹出的“集结”挡住了“敌宗祖庭”；改建子盘也有类似问题。 | 轮盘让开有名号的山头，改向河心展开。再点左下边峰，复查升阶前后所有可用印都在屏里。 | [前](screens/round1/phone-lotus.jpg) / [后](screens/final/phone-lotus.jpg) · [改建](screens/final/phone-reforge.jpg) · [边峰](screens/final/phone-border-lotus.jpg) |
| 剑塔截击的字、飞剑和塔尖争一处；三峰齐发时，中路营题字挨到祖庭金顶。 | 跳字给塔顶留空，铭牌提亮，拥挤时收起次要题字。保留预发数、旗色和兵数。 | [前](screens/round1/phone-intercept.jpg) / [后](screens/final/phone-intercept.jpg) · [出剑](screens/final/desktop-flight.jpg) · [连划前](screens/round1/phone-sweep.jpg) / [后](screens/final/phone-sweep.jpg) |
| 士气暗格和边缘雾气混在一起；底角按键贴边，宗印裸数像消耗。 | 士气纹不再被遮罩吃掉，战旗加金边；下沿向内收，宗印改百分比。确认 5 阶、法相、宗印各自可辨。 | [前](screens/round1/phone-morale.jpg) / [后](screens/final/phone-morale.jpg) · [法相](screens/final/desktop-avatar.jpg) · [宗印](screens/final/phone-seal.jpg) |
| 第一令把“松手”拆成两行，合围时文字和引线都抢视线。 | 按语意断句，金菱点出目标，收薄底色，金框留给手指；确认引导没有挡住莲瓣。 | [前](screens/round1/phone-learn-dispatch.jpg) / [后](screens/final/phone-learn-dispatch.jpg) · [集结](screens/final/phone-learn-rally.jpg) · [升阶](screens/final/phone-learn-upgrade.jpg) · [合围](screens/final/desktop-learn-sweep.jpg) |
| 集结瞄准时，指尖刚落下便写下西营，即便紧接取消或双指捏合。另有快速空地→山峰→空地误触发双击放大，主峰落到左下印下。 | 改成同一手指抬起才下令，捏合撤销瞄准；山峰和捏合打断双击记忆。两种取消目标都由 west 变为空；桌面 35 毫秒、手机 96 毫秒连点后主峰坐标不漂。随后正常集结、停援仍可用。 | [误放大排障图](screens/diagnostics/phone-doublezoom.jpg) · [正常选点](screens/final/phone-reach.jpg) · [补给](screens/final/phone-supply.jpg) · 两份记录的 supply 路线 |

## 不只拍到动画，还要看到结果

- **起手。** 从山河图点玉壶浅脉，换帅、开军情、收起、亲临。桌面和手机交接采样分别 30 / 28 帧，旧或新战场始终有可见画布，未出现二次确认；点下到首次观测新画布已绘制为 375 / 403 毫秒。这里检查画布尺寸、可见性和绘制调用，不是逐像素黑帧探测。
- **形与兵。** 土灵根林澜在中脉营 24→8，实扣 16 兵改建剑塔，双端分别录到两次“截击 −1”。另一局用 10、19 兵依次升阶，36 兵升[仙庭战营](screens/final/desktop-holy.jpg)；满士气时一笔扫三峰，松手首拨 52→46 / 41→35 / 33→27，之后分批出兵。预览 126 是待发总数，不是首拨人数。
- **规则边界。** 已在两端[夺下神坛](screens/final/phone-shrine.jpg)，并把另一座营[改成剑炉](screens/final/desktop-forge.jpg)。冻结的 `RTS_REFORGE_KINDS` 只有营、塔、炉；神坛是地图固有据点，不能从营改建，也不能靠改名把升圣殿当改神坛。神坛实测为占领、点选、无改建瓣，未增加引擎不支持的命令。宗印“山河镇岳”点主峰后 100→0。
- **集结和首胜。** 设置集结后约 8 秒，两端均观察到 3 次后营减兵，后营 23→19、前营 13→27（含自然产兵），随后停援。另起水灵根一局，双峰连划、疾行、放法相并合围；桌面 [18.34 秒](screens/final/desktop-won.jpg)、手机 [20.06 秒](screens/final/phone-won.jpg) 拿下首胜。结算香火 +120，灵石 600000→600400；回山再读 V21，首胜、持脉均只有玉壶浅脉，胜场 1。战斗时间不是脚本耗时。
- **画面与功耗。** 常驻部分按彩带包围盒、圆印、按矩形计的宗印及香火字框估算，临时提示、阴影与透明晕染不计。桌面约 48525 / 1024000、手机约 25566 / 329160 平方像素，余下 **95.26% / 92.23%**。若只算按钮热区矩形和，框外分别 96.60% / 92.42%；两种口径不同。手机雅韵、[清简](screens/final/phone-eco.jpg)、[极静](screens/final/phone-still.jpg) 实际绘图尺寸 780×1688、488×1055、390×844。清简 / 极静的桌面采样 29.56 / 30.85、手机 28.31 / 29.64 次绘制每秒；短窗实测，不代表真机帧率承诺。雅韵切系统减弱动效后跟随极静。两种节能档各模拟隐藏 1.2 秒，四次战钟、地形、战层和精灵绘制增量都为 0，恢复无追赶跳时。
- **引导与存档。** [夺脉演练](screens/final/desktop-learn-home.jpg) 从山河跳过后回宗门重入，双端走完“拖兵、集结、升阶、法相、合围、[回报](screens/final/phone-learn-reward.jpg)”；另跑点按路径。实时拖划桌面 31.36 秒、手机 31.56 秒，脚本不等人读字。四遍共 64 个亮框以画布真实绘字变换或控件中心交叉核对，误差最大 0.39 CSS 像素。实战中另开演练再退回，前后战场、暂停状态和战钟相同，观测间战层新增绘制 0。
- **区分两个“没写档”。** 保持挂机时，主档会正常自动保存；去掉弟子自然计时后，宗门、持脉、战绩、道证、灵石等对照摘要相同。另一组用页面生命周期暂停宿主挂机，演练本身只写一次本地完成标记 `wendao:sect-lesson:v1`，双端 V21 整串字节相同。记录中的 `:previous` 是随后恢复并再次离开页面时的备份，断言在恢复之前执行。

## 验收口径、失败与复跑

| 生产包 | 记录的输入 | 可操作层中心命中 | 滚动层外的半截控件 | 最短热区边 | 金框 | 双端截图 |
|---|---:|---:|---:|---:|---:|---:|
| 首轮 | 534 | 1301 / 1301 | 5（阵容抽屉） | 44 px | 64 | 64 |
| 定版 | 532 | 1302 / 1302 | 0 | 44 px | 64 | 64 |

点按、一次完整拖动或按键等计一项，不是底层事件总数。命中按每张截图当前可操作层的可见控件中心计，非去重人数；滚动区半截项和被上层莲瓣挡住的后景点单记，不混入命中数。终轮含 672 个山头与 38 枚莲瓣采样，0 越界、0 整页溢出、0 画面禁词命中。三包均有 Chromium 对 `overflow: visible` 的既有提示，与生产分包告警不同。

首轮水灵根在约 11.6 秒改塔要用 22 兵，手机第一波守军太少，4.9 秒内没观察到开火，[失败现场](screens/diagnostics/phone-water-timeout.jpg) 留存，不能凭改建成功就判定截击成功。改为土灵根按相同步骤重走双端，数值仍由原战局给出，验证真实开火与两次跳字。首轮记录汇合了**同一生产包**的走查、这次改塔复测与取消集结专项，只统计九条对应路线。急攻也不能假定夺主峰就结束，故依实际占领状态决定是否清掉侧营。中间版多路额外烟测并跑曾出现一次页面崩溃；定版停止其他重负载、按路线依次跑，桌面与手机每组并行，一次全过。这里只验证 Linux 无头 Chromium 的鼠标和触屏输入，不声称物理手机续航、操作系统真切后台或听感通过。合成档关闭音效。

环境为 Node 24.24.0、Playwright 1.62.1、Chromium 143.0.7499.0。原锁安装游戏依赖，浏览器工具另放临时目录。仓库根执行：

```sh
npm ci
npm run build
PW_TMP=$(mktemp -d)
npm install --prefix "$PW_TMP" --no-save --no-package-lock playwright@1.62.1
export PW_PATH="$PW_TMP/node_modules/playwright"
"$PW_TMP/node_modules/.bin/playwright" install chromium
node docs/development/V8-17/browser.mjs final
node docs/development/V8-17/browser-proof.mjs dist
```

- 已有浏览器可跳过下载，设 `CHROME` 为可执行文件。可用 `V8_DIST` 指向独立构建目录，或在 `final` 后跟 `tower campaign` 等路线单独诊断。实玩脚本只开回环预览，打印新建的临时证据目录，不刷新仓库记录。复用 V8-13A / V8-15B 的输入及合成档工具；全新上下文，经“存档与设置”导入六弟子化神宗门，演练另用初开宗门。只固定日期时间，不替换动画时钟或写战斗状态。
- `browser-proof.mjs` 不依赖浏览器；无参数核对已交付的截图摘要、图对、尺寸和测量记录，带目录再比对候选首页、资源文件名表和 11 个宗门 / 山河相关产物的 SHA-256。它不把一次新跑的战斗时刻和随机初档字节当作固定预期。构建环境改变引起内容哈希变化时，先核对环境再复测，不要覆盖旧记录。
