# 用生产包走一遍锁妖塔

从仓库根目录执行。Node 24，沿用项目原锁。浏览器工具只装到仓库外，已有 Playwright 和可运行的 Chromium 可直接设置两个绝对路径。此次 Linux 云电脑为 Node 24.24.0、npm 11.21.3、Playwright 1.62.1、Chromium 158.0.8127.0。需要系统中文字体。

```sh
npm ci
npm run typecheck
npm run test
npm run build

# Linux x64 可用以下独立环境；其他平台把 CHROME 换为本机 Chromium 可执行文件。
tools="$(mktemp -d)"
npm install --prefix "$tools" --no-save --ignore-scripts playwright@1.62.1 @sparticuz/chromium@158.0.1
export PW_PATH="$tools/node_modules/playwright"
export CHROME="$(cd "$tools" && node --input-type=module -e 'import chromium from "@sparticuz/chromium"; console.log(await chromium.executablePath())')"
V8_TREE="$(git rev-parse 'HEAD^{tree}')" node scripts/v8-01/play.mjs after
```

`V8_TREE` 是可选的来源标记，在干净树中使用；这里的值指实际受测代码树（补录照片与文档之前），不是提交编号。脚本默认预览 `dist`，也可指定独立生产构建的 `V8_DIST`。Vite 只在回环地址提供该目录，并在退出时关闭。每次新建临时输出目录，开头打印 `Evidence:`；保留完整 JSON、视口 JPG 与失败现场。缺少浏览器、页面错误、HTTP 错误、断言失败均非零退出。

## 行程和证据边界

- 390×844 开启移动端与触控模拟（DPR 2），1280×800 使用鼠标键盘（DPR 1）。两者均为真实无头 Chromium，不是实体手机或移动 GPU。截图按 CSS 像素输出，未拼接。分别新建空白上下文，逐个运行；主线只点公开控件、按键、触屏，读取存储作核验，不写游戏状态。
- 从仙山吐纳、开穴、经任务进入塔，走五兵形与定式、首战暂停和接管、第五层神识初胜与手动再战、双指摇杆与极闪或方向键加 Shift、白尖化解、战技与神通，再用熟路。关闭离场登塔，以便固定关卡。镇守第五层后继续打，十层同敌同血同托管，只改斩岳甲乙翻盘；查镇妖碑、换防、潭中五处发现、幻境换签实战与刷新。终版还查梦签 Esc 后焦点、任务浮字遮挡、战斗弹窗关闭尺寸、主控中心与尺寸、页面外溢和禁用文案。首轮模式记录旧缺陷，不把二轮才有的修复当作前置条件。
- 离线验算只在关页后按最后保存时刻模拟 +600 秒，不伪作等候十分钟；核对镇守产出、自然凝露、重复刷新。主线实战不用模拟时间。计时窗口不截图，RAF 间隔以毫秒计；终版另观察绘制后公开 `data-tick` 变化次数，计为不同画面的刷新下界，不是 GPU 性能或显示屏帧率。第五、十层来自新档；第五十层是独立减动样例，在全新、未设置日历的上下文测量。
- 附加导入均在新档验完后。V19 测试角色由原版 `2f81c72d322352e7aac6097e4ef91ec3f0f9afd3` 序列化，见 `fixtures/v19.json`；V20、V21 为构造的旧形状测试数据，不是真玩家档。V21 测试角色已有 49 层，用于战备双丹实耗、减动和战中刷新，不代表新档打到 50。另用隔离上下文预置历史原文及冒称 19 的新档，查冷启动、逐字备份、手动找回和拒读保护。
- `docs/development/V8-01/{before,round1,after}.json` 给出入库原图及 SHA-256。完整输出中的现场动作、战果、样本时刻会有微差；以规则断言而非截图字节作为复跑标准。

## 对比旧版

```sh
base=0594762c35dcd608847ddedffdb4f5aaa812ebb7
baseline="$(mktemp -d)"
git archive "$base" | tar -x -C "$baseline"
(cd "$baseline" && npm ci && npm run build)
V8_DIST="$baseline/dist" V8_TREE="$base" node scripts/v8-01/play.mjs before
```

`before` 从原版仙山进塔直到妖王；`round1` 用于首轮冻结生产包的完整路径与诊断；`after` 用于当前交付代码。首轮是施工中快照，未另建公开分支。首轮先探曾将在线凝露速率误用于离线，保留其瞬时反馈图并单列出处；改用蓄势破境倍率及镇妖威压独立推导后，整轮从新档重跑。
