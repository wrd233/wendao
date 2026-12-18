# 生产游戏双端实录

**这是现行真实游戏，不是用新接口画出来的测试界面。** 本线不改 UI。运行的是 Vite 生产 `dist`，分别从空 Chromium 上下文进入；只在 `127.0.0.1` 的临时端口服务，禁用本轮服务工作线程以避免读到旧缓存，拒绝外部请求。没有访问任何玩家资料、线上存档或已有展台，没有通过浏览器注入 Store、胜负、装备或发奖。固定日历时刻只用来避免旧档导入产生额外离线结算，不加速游戏时间、不改战斗随机。桌面为鼠标 1280×800；手机为 Chromium 触控模拟 390×844、设备像素比 2，截图存为 CSS 尺寸；不声称实体手机实测。

## 究竟玩了什么

| 路径 | 起点 | 双端实际操作和落档结果 |
| --- | --- | --- |
| 新人真实入塔 | 未导入任何档；游戏自己建立 V21 炼气、75 石、一把青竹 | 靠正常入口、游戏内神识托管打完 1–2 层；2 层停查时 159 石，仍只拥有青竹，无择宝匣。不是把档改到金丹的演示。 |
| 第 5 层首胜 → 新物换装 → **同一关**再战 | 独立合成：金丹、此前前沿 4、只有青竹、未发第 5 层奖 | 首过真正得到 **玄铁重刀、流莹丝剑**。进藏剑看刚拿到的重刀，确认前仍是旧兵；实际佩上，刷新保留。塔图重选第 5 层再打赢，前沿仍 5、重刀仍 1 星，没再发装备/择宝。这是一条同档、同物、同对手的完整链。金丹对第5层是压倒性强档（终轮另测 1 个战斗 tick 即胜），只用于干净验证首获和同层不重发，不算自然养成或操作难度证据。 |
| 第 45 层败退 | 控制档：筑基、旧前沿 44、只有青竹；是压力条件，不是声称自然练到了此关 | 真战斗败退，刷新后仍是 44、青竹、无匣。未给失败塞一笔假收入。|
| 金丹陆青松首胜、留旧匣、换兵、刷新再胜 | 给定研究字段＋真实 `createInitialState`；金丹、39 层、26 件已持有、主兵流莹、1,127 石、0 令、78 魄、无陆胜记。关闭后台登塔以隔离钱包 | 奖励页预告 520 石、2 令、12 威望、择宝。实际首胜存为 1,647 石、2 令、首次陆胜和 `fortune_core`、1 个新头匣。暂缓 → 藏剑试选玄铁并撤回 → 再选后确认 → 刷新 → 同人普通复战再胜。钱包与同一头匣不变、无新排队；再开旧匣择定、刷新后头匣为空。实战首匣不强行固定为研究原图。|
| 研究原图三件实际领取 | 隔离金丹、筑基样例；生产 `queueCuratedPick` 使用 `sword` 后备和 `seededRandom(142922)`。**实际随机生成**「紫霄雷甲、神傀面、火浣霞衣」，不是手抄选项 | 三条独立档分别用原 UI 取宝，均 1 星且不自动佩。金丹雷甲、火浣分别进同一法衣格，确认后刷新保留；筑基获神傀面，佩饰按钮真实禁用，刷新后仍归档但未穿。终轮手机实际单指将第三张滑入可点区域再选。|

## 首轮问题与复验

1. 择宝图块仍写“法宝秘藏”，雷甲和霞衣沿用同种挂坠、神傀面沿用剑形。桌面三卡都可见；手机初开三张纵向边界约 `[217,501]`、`[512,798]`、`[809,1095]`，视口止于 844。首屏仅露第三张顶边。终轮增加真实触摸上滑、触点命中后择定与相应截图；**没有宣称替总控改了布局、物品原画或新详情已接在卡面**。
2. 持旧匣时普通复战的胜页仍可出现开启天机择宝按钮。终轮检查保存的**有序候选 ID、延后方向、物量和进度**，不是用弹窗有无判新奖。新接口在浏览器外读取同一份测试数据，可区分“胜场发新匣”和“开旧匣”。
3. 初次探索时手机导入含头匣的合成档后，自动弹窗和点击顶栏同时发生，曾令驱动等在被挡住的控件。改为导入后正常刷新，再用顶栏开同一匣；不强点、不隐藏覆盖层。规范样例清除初态欢迎日志的随机 ID，使原图输入跨次字节一致；实战结果的随机选项保持原样。
4. 首轮已有“首匣→留匣→换原有兵→复战”，尚不足以证明“本次新物马上有用”。终轮追加上述第 5 层同档新重刀→同层再胜；另把未导档的炼气入塔和控制档分成两列。未接入的新试装差异不能用旧页既有的属性小字冒充。
5. 收集同次浏览器导出的合成快照，用 `browser-postcheck.ts` 从**应用之外**比对首/复战必给数、星核、威望、是否新匣、双端各自四次真实选择的库存/星/器魄/碎片、预览部位与实际佩戴。它不替代原动作，也不会将跨场的钱包快照称为同步的服务回执。故意将期望库存加一必须非零并定位 `desktop-gold.stockAfter`。全部具体结果、浏览器版本、控制台、图片哈希见 [browser-evidence.json](browser-evidence.json) 与附件的 `browser/`。

## 原样重跑

在已装原锁依赖的项目根目录运行。Playwright 和 Chromium 使用已安装的本机二进制或放在仓库外。以下是 Linux 示例；Mac 改 `CHROME` 为 Chromium 可执行文件，先切 Node 24。

```sh
npm ci
npm run build
QA=$(mktemp -d)
npm install --prefix "$QA" playwright@1.57.0
export PW_PATH="$QA/node_modules/playwright"
export CHROME=/path/to/local/chromium
export V8_EVIDENCE="$(mktemp -d)"
V8_DIST=dist node docs/development/V8-21B/browser.mjs final
# 在浏览器打印出的新目录，以完整路径作为 RUN；不要复用任何人员真实资料。
# V8_EVIDENCE 是这一趟新建的空目录，只有一个匹配项。
for RUN in "$V8_EVIDENCE"/items-final-*; do break; done
./node_modules/.bin/esbuild docs/development/V8-21B/browser-postcheck.ts --bundle --platform=node --format=cjs --outfile="$QA/browser-postcheck.cjs"
node "$QA/browser-postcheck.cjs" "$RUN"
# 控制组：预期非零且指向 desktop-gold.stockAfter，而非悄悄通过。
node "$QA/browser-postcheck.cjs" "$RUN" --negative
```

也可用 `PLAYWRIGHT_BROWSERS_PATH="$QA/browsers" "$QA/node_modules/.bin/playwright" install chromium` 下载隔离浏览器；随后 `export PLAYWRIGHT_BROWSERS_PATH="$QA/browsers"; unset CHROME`。没有浏览器时整条验证非零退出。`V8_JOBS` 可设 1–6（默认 2）。单看一条，例如 `node docs/development/V8-21B/browser.mjs final tower-five`；基线、两轮用不同的输出目录，脚本不刷新预期。测试包内 `browser/final/fixtures/fixture-*.json` 是模拟 V21 导入档，可从游戏「存档与设置」本地页导入；二进制浏览器和依赖不进仓库。

**总控接线后：** 保留原有场景入口和可访问按钮，复跑以上命令。若要额外验新卡面与新旧匣：`V8_EXPECT_CONNECTED=1 node docs/development/V8-21B/browser.mjs final gold original-gold original-foundation original-fire`。可测试性约定在 `browser-hooks.mjs`：原 `.curated-card` 给真实 `data-item-id`、`data-item-slot`、`data-can-wear-if-claimed` 并加载实际图片；原 `.duel-result-overlay` 给 `data-new-curated-boxes`。脚本只读现有 DOM，不会补写属性；分支当前缺这些接线，用此开关负例确实非零命中 `integrated-original-cards`，不是上线验收通过。此约定不要求新增玩家文案。

## 三档画质正交对照

经原设置页分别选雅韵、清简、极静，再导入同一夹具。桌面/触控各跑第 5 层首次、同层佩新刀复战、第 45 层败退。共 12 个独立上下文、18 次结算和 54 张补充实拍。三档与双端的战斗 ticks、双方剩余血量、前沿、获得 ID、重刀星级无差：金丹对第 5 层为 1 tick，剩 282 血；第 45 层对照均在 **3,413 ticks** 败退，余敌血 **32,744.7306**。每个终端每一类结算的完整记录都作深比较并留 SHA-256，见 [六组对照](evidence/browser-power.json)。这不是实体设备功耗或帧率实测。

```sh
for mode in rich eco still; do
  mkdir -p "$V8_EVIDENCE/power-$mode"
  V8_POWER="$mode" V8_EVIDENCE="$V8_EVIDENCE/power-$mode" node docs/development/V8-21B/browser.mjs probe tower-five tower-45 || exit 1
done
node docs/development/V8-21B/browser-power-check.mjs "$V8_EVIDENCE"/power-*/items-probe-*
```

## 可下载证据目录

- `browser/INDEX.json` 与各轮 `manifest.json`：相对路径、文件字节和 SHA-256；`reports/` 有原始步骤与浏览器控制台。个别浏览器的既有 Canvas/SVG overflow 提醒和测试上下文阻止 SW 的提示属于浏览器警告，单独记录，**不计为 Vite 大块警告**。
- `browser/final/screenshots/phone-original-gold-three-originals.jpg`、`phone-original-fire-third-card-swiped.jpg`：同款头匣的手机首屏与滑动后；`desktop-original-gold-try-armor.jpg`、`phone-original-foundation-owned-but-locked.jpg` 是实际装备入口。
- `browser/final/screenshots/desktop-tower-five-new-blade-preview.jpg`、`phone-tower-five-old-floor-new-blade.jpg`、`phone-tower-five-old-floor-no-regrant.jpg`：同档拾刀、换刀、原关再胜。
- `browser/final/screenshots/{desktop,phone}-gold-{arena-prize,won-new-chest,weapon-preview,rematch-prize,repeat-old-claim}.jpg`：首胜、保有旧匣的二次战果。
- `browser/final/snapshots/` 只含本轮自己生成的测试状态；`reports/browser-contract-parity.json` 是外部新接口对照，不是实机已渲染该接口。本轮未做实体手机/人群识别率/真实玩家档验证。
