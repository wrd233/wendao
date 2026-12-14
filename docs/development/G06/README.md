# G06 · 芦津归山，独立交互入口

这是《问鼎长生录》的**芦津演示**：景和五年初春，沈砚以元婴中期人的身份回看一场旧战。不是角色首局，不接正式运行时、账号、存档或奖励。仓库基点为 `70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31`；交付工作树为 `codex/g06-interface`。

## 先玩一晚

| 从仙山出发 | 要查到什么 | 关键验收值 |
| --- | --- | --- |
| 查四株青灵草 → 洞府 → 改水预览 | 两入炉，两交北岸的船；另从凝石拨两股入炉；确认才改变安排 | 首丹 580 → 520 秒，少凝 12 石/时；三炉 520 / 920 / 1,320 秒 |
| 寒潭败局 → 查冰痕 → 照水换迟归 → 试影 | 同敌同条件，只改回剑的时机。逐击、暂停或快进都读同一张表 | 原局 14.4 秒败；1.6 秒回剑 823.68；11.6 秒胜，余血 1,200 |
| 故人空鞘 → 长生录物篇 → 因果镜 | 先看实物与证据，再看选项；取消不动旧主，签后回书看回执 | 赠：候潮归清玄，新身 375 石。携：候潮仍归自身，新身 75 石 |

仙山随时可回；从详情关闭或按 Esc 回到刚才的选择，局部内容可滚而外壳不滚。签字后返回不是撤销；演示重置会明确恢复演示初态。战报播放只是读取固定记录，改水不会随现实时间产出。

### 设计与数据出处

- [总目：先用一晚](../../specs/current-design/README.md#先用一晚试这款游戏)、[界面 S1–S4](../../specs/current-design/18-interface.md)、[美术 T1–T3](../../specs/current-design/19-art.md)，以及同目录原型源码与验收截图，仅作只读对照。
- [寒潭逐击原表](../../specs/current-design/model/results/frost-events.csv)：「原局」与「单改迟归」；演示不调用战斗公式或任何正式规则引擎。
- 不使用截图拼页，不嵌入或运行原型，也不在经典版入口下打开演示。

## 分支与写入边界

`rebuild/index.html` 是唯一新增入口。演示、跑法和说明分别落在 `src/rebuild/ui/`、`tools/rebuild-ui/`、`docs/development/G06/`；基点中的文件不改动。本地工作树用于交付，未经本任务授权不提交、不推送、不合并、不部署。未来集成应以新的独立验收为准。

本地演示的页签状态不代表正式世界：刷新只恢复已签结果和已有试胜记录，未完成的预览不重发。浏览器不给页签存储时，可继续在内存中试玩；刷新回开篇。演示只访问自己的 `wendao.lujin.demo.g06.v1`，不扫描键，不读写旧档，不清其他内容。

## 本地复跑

Node 24，使用项目锁。macOS 使用 Homebrew 时可先执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。在仓库根执行：

```sh
npm ci
npm run typecheck
npm run test -- src/rebuild/ui
node tools/rebuild-ui/run.mjs build
node tools/rebuild-ui/verify.mjs
npm run test
npm run build
git status --short --untracked-files=all
git diff --check 70fbbf4fe1818a46bfda4edd3e7fbc11a6214a31
```

手动访问使用 `node tools/rebuild-ui/run.mjs dev --port 47061`（开发）或 `node tools/rebuild-ui/run.mjs preview --port 47062`（独立生产预览）。打开对应回环 URL `http://127.0.0.1:47061/rebuild/` 或 `http://127.0.0.1:47062/rebuild/`，也可直达 `/rebuild/index.html`。端口须空闲；命令用 Ctrl+C 停止。不要使用经典版的默认 Vite 服务试玩。

验收需要 Playwright 和本地 Chromium。下面是本次 Linux 云电脑实跑的备用安装方式，所有临时工具都在仓库外；没有改 `package.json`、锁或项目依赖：

```sh
D=$(mktemp -d)
npm install --prefix "$D" --no-save --no-package-lock --no-audit --no-fund \
  playwright@1.62.1 @sparticuz/chromium@158.0.1
mkdir -p "$D/browser"
export PLAYWRIGHT_PATH="$D/node_modules/playwright"
export CHROME=$(cd "$D" && TMPDIR="$D/browser" node --input-type=module \
  -e "import c from '@sparticuz/chromium'; console.log(await c.executablePath())")
node tools/rebuild-ui/verify.mjs
```

其他平台可将同版本的 Playwright 安装在仓库外，运行该安装目录下的 `node_modules/.bin/playwright install chromium`；有可用 Chrome/Chromium 时，可通过 `CHROME` 指向本机可执行文件。验收创建新的浏览器上下文，不复用用户浏览器资料。系统 Chromium 包装器缺失浏览器主体、Playwright 下载 CDN 返回 403，本次改用 npm 包提取的 Chromium 158.0.8127.0。环境为 Debian 13 x86_64 / Node 24.24.0 / npm 11.21.3 / Vite 6.4.6 / Playwright 1.62.1。

## 接口与未来替换点

独立 UI 读取结构化演示投影，不用展示文案推断资产或战果。战报、草药来去、洞府前后值、两种镜中选择由固定场景提供。适配器从查询、预览、发命令和回执边界换接未来 G05；界面不应从“点击成功”推断账已入，不应自己增加奖励。界面侧请求代号隔离切页，适配器的演示世代隔离重置。

```ts
import { EveningAdapter, ReadingDesk } from '../../../src/rebuild/ui/demo'

const desk = new ReadingDesk(new EveningAdapter()) // 不传存储，纯内存演示
await desk.read()
if (desk.open('water')) {            // 只生成带版本的预览
  const result = await desk.confirm() // 只在接受后才带回回执
  if (result) console.log(desk.snapshot().model.arranged, result.id)
}
```

`leave()` 取消未确认预览、让当前界面与已发送动作分离，但不撤回已发动作。过时先 `read()` 重取投影，并重做仍然成立的预览；重置只跨越当前演示世代。未来用 G05 的已提交结果和查询投影替换本地 `EveningAdapter`，保留“已接受事实 / 显示态”隔离；本接口提议不约束 G05，也不引入真实物权、时间、经济、战斗或存档规则。

## 验收证据与已知边界

- `run.mjs build` 打印的 `graph.json` 有专用和默认两棵解析模块图。独立构建仅输出 `rebuild/index.html` 与 `rebuild/assets/`；只引入 React、演示源码和经选择的原有画材。默认入口没有任何演示模块。即便误从默认 Vite 服务打开该 HTML，也只见专用入口提示，适配器不加载。
- 浏览器验收用真实生产预览、独立回环端口；脚本输出仓库外证据路径，失败非零退出并保留当时记录。未用真实存档。隔离上下文的旧键是合成哨兵；检查本地存储未访问，页签存储只读写本演示键。检查了动作前后、回执、请求次数、横纵外溢、控件中心、触控尺寸、来回焦点及 Console/页面错误。
- 首轮双击复现：第一下发出唯一请求，忙态收短弹纸，第二下落到遮罩而误关闭。修复后保持内容、按钮和弹纸几何，提交键禁用，明确关闭仍可离开并随后重读。保留首次失败，并在演示里用同样的实际双击再跑。
- 复验另发现窄屏开篇主按钮落在折叠外、短窄战报和页尾扫读不顺。收紧小屏布置而不压缩命中范围。经典版复算中，Tailwind 曾识别验收脚本一个多余滚动选项为工具类；移除冗余选项后再对比默认产物。
- 浏览器为 Chromium 桌面进程，窄屏用视口、触点和字号模拟。未验 iOS Safari/Android 真机、系统读屏、真实 G05 接线或正式持久化。音效与震动不是本演示内容。

### 查看图与实测

从同名证据压缩包解压后，先读 `final-browser/report.json`；`final-browser/graph.json` 可按两棵依赖图查任一模块。截图均在 `final-browser/`，以 `desktop-`、`phone-`、`narrow-`、`landscape-` 命名：

- 查草：`desktop-three-furnaces.jpg`、`phone-water-success.jpg`。
- 再战：`desktop-win.jpg`、`phone-second-strike.jpg`；逐次操作记录含自然播放、步进、暂停和直达结局。
- 赠／携：`desktop-gift-book.jpg`、`phone-gift-preview.jpg`、`phone-carry-book.jpg`。
- 专项：`reject-rejected.jpg`、`keyboard-focus-restored.jpg`、`enlarged-gift-200-bottom.jpg`。
- 初次失败输入与实际画面：`first-run-double-click/report.json`、`first-run-double-click/desktop-failure.jpg`。缺浏览器负例：`missing-browser/report.json`。原基线与最终命令：`independent-checks/`、`clean-replay/`。

字段证据：逐行重读固定表，原局 24 行、单改迟归 18 行，所用的时间、动作、接触、数值、敌方/己方余血共 252 个字段按原表顺序匹配。同刻事件不合并。模拟石数及回执仅属于芦津演示，不会写到正式世界。

人工抽看：桌面主景与纸面旁排，390×844 上景下纸；改水弹纸的标题、关闭、三炉和代价可区分；逐击保留出手秒数与两条气血；赠、携的持有人及新身盘缠在物篇首段可见。320×568 开篇主按钮与逐击关键数值在首个可见区；较长注释和大字号详情需按设计在纸内滚动。844×390 操作留在独立右纸。不以本次 Chromium 截图代替真机或真人可用性验收。

### 干净副本结果

`actual.json` 是此次最终产物的浏览器摘要。11 组、340 次实际操作、116 个画面、1,042 次控件检查、71 张截图、30 次存储哨兵检查。控件最小宽高 44 CSS 像素；中心漏点、滚动外溢、控制台和页面错误均为 0。200% 为真实 CSS 根字号（正文 17 → 34px），非截图放大。1280×800、390×844 完整三路，320×568、844×390 各复走三路关键场景。取消/拒绝不改变业务值，过时重读后重新确认，迟到不覆盖新画面，双击与模拟触屏双点都只发一笔。

原基点 58 个文件、488 项全过；新增专项 21 项，全量 59 个文件、509 项。构建保留基点既有的 Vite 大分包警告。按独立修复批计三轮返工：双击与窄屏开篇、窄屏战报与 200% 文字、默认扫描隔离。浏览器下载故障改用本地临时依赖，没有等待用户或改变项目依赖。源码与干净副本逐文件哈希核对；无 Git 提交，因此 HEAD 仍是固定基点。
