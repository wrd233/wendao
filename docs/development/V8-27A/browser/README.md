# 基点、第一次回猎、精修复测：怎样看证据

本目录不向游戏入口写代码。三臂分别服务**冻结生产文件**，不是把同一批截图换三个名称。桌面是 1280×800 鼠标、触屏是 390×844 触摸、DPR 2，均为隔离 Chromium。不是实体手机功耗或个人存档测量。

## 先看这一战

在下载（先核实分包清单并解到同一空目录）后的 `browser/<阶段>/hunt-desktop/` 或 `hunt-phone/` 打开 `hunt.webm`：从大乘仙山进入锁妖塔，点层数打开塔图，再选「寻一位旧敌」→ 23 →「赴约」→「再战此关」。看到「第 23 层再破」立即收招，不把第 24 层的奖计入。刷新回到仙山，以同一方法再胜。每次都留按钮名称、相对时间、真实落盘 V21、连续录像和与原始视口同尺寸的图。

- 发现问题的**共同基点**：17 号传统路线确实达到大乘、塔 100；保存时塔内已实战 27 场，有 11 件实物，没有葫芦。桌面和手机各两胜，27→28→29 场，仍是 11 件，0 葫芦。不是把进度设到 100。基点完整版 6 条新档主路另有 102 次点击/触摸、100 张图，初闯第 5 层的草/藤为 8/4。
- **第一轮生产候选**：同样的 V21、同样的两胜，各端第一胜得到 `r11`，刀口出生事实 `tower:23:0:0:tower:23:recover27-relic_venom_gourd:0`；刷新后可在**原有正式塔战整备页**预览、佩上、卸下同一实物，第二胜仍只有这一件。各端 23 个输入/读数、9 张图。真实界面里站了几秒也会正常增加灵石，不把整个钱包前后差额冒充本场掉落。仔细结算见首笔只读探针。首轮包在同机静态冷门禁仍增加 1,767 B，不算通过；修复与最终字节计数由整轮报告说明。
- **另外三处旧敌**同样是正式塔图，不是实验战斗入口。看 `hunt-26-<设备>`（坤元玉印）、`hunt-29-<设备>`（紫霄雷甲）、`hunt-31-<设备>`（玄水鉴）。每条都从同字节的百层旧档独立开始，实际赢、刷新、再赢；逐次登记有命中的鼠标/触摸事件，拒绝穿透蒙层。基点三层 × 两端共 12 胜，场次 27→28→29，仍各 0 件；6 条连续录像共 86.92 秒、96 步、36 张图。与上面的 23 层合计 16 胜，不能当成同一个世界连续获四件。`check.mjs --atlas-only /绝对/browser baseline` 可只重读这些额外路线。
- **整备着装**是现有玩家界面；新追踪、因果选择、逐件原生悟法的新入口由另一线做界面。为证明能接入，`study-<device>/` 只读取刚才该端真正落盘的 `first-settled.v21.json`。拿这个 V21 给**不含任何 27B 新代码**的组合基点原生接口，读 `r11` 来历，以原价 48 石/4 精学到「葫芦」的手段，原件持有未变，预演不发奖，再用同输入完成实际 23 层胜利并核对生效事实；卸法、复装、重读一致。这个消费者不是游戏按钮，不能写成前端已接入。
- 普通主路在 `<阶段>/desktop-17/` 等目录；17 穿上、42 保留、73 穿后撤回。三种子都实点吐纳、开穴、塔前五层、试装、原敌再战、本人亲控失败与重试、刷新。草/藤只按本次 8/4 口径。第一轮同时录两端、跑另一个压力套件时出现渲染进程崩溃；另一次等待开穴超过原驱动 15 秒。保留初始失败，不给它们记成功，不改游戏或降低旧断言，改为一个种子一种设备串行。
- 断网使用已经访问过存档页的独立离线缓存。拒写是新建匿名测试档的单键故障注入，不声称耗尽真实设备磁盘。恢复实点「读取最新存档」，前一笔未学不算学过，再吐纳并重开成功。8→7→8→9 小时是独立浏览器进程开闭，不创造倒拨收益。三档相同输入和后台画布独立测，真实导航与受控可见性分栏，不冒充实体设备切后台。

## 两轮实玩里容易读错的三处

1. 第 23 层胜利退回塔前，画面右侧已是下一关「24」。不能拿这张塔门图反推奖励层；先保存录像中的「第 23 层再破」，另以落盘的场次、该层征服事实及物件出生来源交叉核对。`round1/hunt-phone/first-settled.jpg` 直观展示这个误区。
2. 自然档刷新后从仙山打开整备，手机抽屉默认仍显示「回第 100 层」，其中的试装对照也以百层为准。它能证明来自原塔的物件可以穿卸，**不是**用第 23 层同敌证明手段增效。对照看 `round2/hunt-phone/kit-preview.jpg`、`round2/hunt-31-phone/worn.jpg`。同敌结果另由绑定原器和实际输入的既有 B 接口验。后续接前端时须显式保留猎场，不能把默认最高层当成此次目标。

3. 普通新档第 5 层的既有试装卡会同时列「可从登塔掉落、寻宝获得」（`round2/desktop-42/identity.jpg`）。这是物种的泛称，不是当前手中这一把的出处，也不能证明某日某席必定有货。本次原档证明流萤丝剑出生在第 4 层，重刀在第 5 层；未来物品页要把来自哪一战同现在还能去哪找分开读。

## 复跑

若已有原始证据分包，无需重跑即可审查。将 `V8-27A-browser-bridge-*.zip` 与对应的 `V8-27A-browser-bridge-SHA256.txt` 放在同一目录，用 Python 3.11+ 一次核验并解出（省略末参数则只验、不解压）：

~~~sh
python3 docs/development/V8-27A/browser/unpack.py /绝对/下载目录 /绝对/新的复验目录
node docs/development/V8-27A/browser/check.mjs --check /绝对/新的复验目录/browser
node docs/development/V8-27A/bridge.mjs --check /绝对/新的复验目录/bridge
~~~

Node 24、项目原锁 `npm ci`，仓外 Playwright/Core、Chromium、ffmpeg/ffprobe；本轮实测 Playwright Core 1.57.0、Chromium 158.0.8127.0、FFmpeg 7.1.6。若系统 Chromium 只有启动脚本而无二进制，可以在**仓外** npm 安装固定 `@sparticuz/chromium@158.0.1`，用其 `executablePath()` 解包到独立临时目录，或使用现成 Chrome for Testing。不可修改项目依赖。Playwright 录像需要相应版本的 FFmpeg 组件，或可执行的系统 FFmpeg（本轮置于仓外 `PLAYWRIGHT_BROWSERS_PATH/ffmpeg-1011/ffmpeg-linux`）。

第一轮没有用最终提交顶替。完整下载包的 `browser/round1/first-round.patch` 只改首轮候选的三个生产文件。可执行 `git worktree add --detach "$R1_SOURCE" 4bf127b3cf09f86664a554ac1fdfc987b624c88b`，再 `git -C "$R1_SOURCE" apply "$EXTRACTED/browser/round1/first-round.patch"`，于该工作树 `npm ci && npm run build`。须保留完整基点中的文档等构建输入：独立复建先漏了天道文本，随后只取 `src/` 虽能产出游戏，也会改变 Tailwind 收集的样式。改用完整基点后 403 份产物与 R1 实拍逐字节一致，见 `browser/round1/first-round-build.json`。

~~~sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export PW_PATH=/absolute/external/node_modules/playwright-core
export CHROME=/absolute/isolated/chromium
export PLAYWRIGHT_BROWSERS_PATH=/absolute/external/browsers
# BASE_CHECKOUT 是按任务书精确还原的共同基点；KIT 在当前交付仓。
KIT="$PWD/docs/development/V8-27A/browser"
EVIDENCE="$(mktemp -d)"
node "$BASE_CHECKOUT/docs/development/V8-26B/routes.mjs" --seed 17 --route traditional --out "$EVIDENCE/earned17"
NATIVE="$EVIDENCE/earned17/checkpoint-realm-10.json"
# 三个 dist 都不可在运行中重编译；已归档第一轮构建清单，绝不把它当最终版。
(cd "$BASE_CHECKOUT" && bash "$KIT/run.sh" baseline "$BASE_DIST" "$EVIDENCE/browser" "$NATIVE" "$BASE_CHECKOUT")
(cd "$R1_SOURCE" && bash "$KIT/run.sh" round1 "$R1_DIST" "$EVIDENCE/browser" "$NATIVE" "$BASE_CHECKOUT")
(cd "$FINAL_SOURCE" && bash "$KIT/run.sh" round2 "$FINAL_DIST" "$EVIDENCE/browser" "$NATIVE" "$BASE_CHECKOUT")
node "$KIT/check.mjs" --check "$EVIDENCE/browser"
node "$KIT/check.mjs" --negative "$EVIDENCE/browser" round2  # 必须非零：假冒的出生层
~~~

额外的独立首笔实拍标为 `first`（不同于 `round1` 初稿及整轮 `round2`）。可用 `--hunt-only /绝对/browser first` 复核首笔。若只看 23 层回猎，可用 `--hunt-only <解出的绝对 browser 目录> round1` 单独验。每轮所有静态构建文件都由 `dist.mjs` 登记 SHA-256。`check.mjs` 不刷新预期，从原始存档重新读 27/28/29、所得 UID/出处、持用、前五层来源、试装与已付悟法，逐张核图和视口、用 ffprobe 检查视频可读、对照三臂输入。场次按落盘战数计，步骤按每条 `record.json` 的实际输入计。见同目录 `stages.json` 的实测清单。

## A→B 交接（独立于浏览器）

~~~sh
V827_NATURAL_CHECKPOINT="$NATIVE" node docs/development/V8-27A/bridge.mjs --emit "$EVIDENCE/bridge"
node docs/development/V8-27A/bridge.mjs --check "$EVIDENCE/bridge"
for k in source swap save summary; do
  if node docs/development/V8-27A/bridge.mjs --negative "$EVIDENCE/bridge" "$k"; then exit 1; fi
done
~~~

未指定 `V827_NATURAL_CHECKPOINT` 时自动运行固定版 26B 自然路线。11 行含 id / species / floor / objectId / source / save / sha256，文件内是真实 V21，路径根在输出目录。前沿六件来自受控起始境界/钱包后**连续 31 次真实首战**，没有直接赋物；四层补拿分别从**同一个自然到达大乘的字节快照**分叉，每条物品序号都从该档自己的下一个号开始，不能当成一张世界同时获得四个 r11。第 11 份是确切历史版本 `5fadb47…` 的 V21 编解码器读写真实合成物的样本，不是个人历史档，也不是改版本号。另有明确标示、主动删去证据的旧档压力负例，不冒充自然掉落。

`--check` 只读，会从原始证人与生产代码重建 11 行、来源、落盘与既有 B 悟法真付款/同敌实战。对照成功不代表每种手段都在这份轨迹触发：防守型若无命中就如实记录 0。`bouts/<样本>.json` 保留实际交手的输入带、真胜负、命中和器物事件，可与提交回证逐条回放；普通出手不充作悟法特效。词条同名不证明 UID 同物；故意将另一轮原生首获的 r7 指为本次 r11，必须命中 `bridge.recovery-23.objectId` 拒绝。另三种负例定位 `.source`、`.save.sha256`、`bridge.summary`。最终总控仍须在实际 **B 候选**独立调用其 `--consume`；本线不宣称两线已经联合验收。

## 三个阶段的完整原始量

| 阶段 | 正式回猎：路线 / 真胜 / 步 / 图 | 普通新档：路线 / 步 / 图 | 单端冷请求 / 解码字节 |
| --- | --- | --- | --- |
| 共同基点 | 8 / 16 / 128 / 48 | 6 / 102 / 100 | 14 / 1089775 |
| 第一轮试行 | 8 / 16 / 142 / 54 | 6 / 102 / 100 | 14 / 1091542 |
| 最终生产候选 | 8 / 16 / 184 / 72 | 6 / 102 / 100 | 14 / 1089519 |

每个阶段的 6 份断网拒写/恢复和 2 份独立进程回拨重启均单列；额外首笔提交另有两条 23 层实拍，不重复计入表中的三臂。最终每端、每档后台检查起止之间都未新增画布绘制或战斗推进。时长与 UID、全部原片和分包校验值见下载包。本线驱动拒绝未完成记录；第一轮额外三层通过对冻结旧产物回放而取得，没有打时光戳冒充当时已审查。
