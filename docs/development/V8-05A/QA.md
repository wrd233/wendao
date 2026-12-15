# 天机阁 · 在游戏里重走一次

不是把测试函数当成玩家。正式验收只加载生产构建；按键、触摸、选文件、粘贴、翻卷、兵解和上擂台都由游戏自己的界面处理。脚本不导入游戏模块，不改游戏时钟，不向已打开页面写入存档，也不联系外站。测试正式版时使用本轮临时档，不借个人浏览器、真实玩家数据或开发面板。

## 实录 · 2026-12-15，UTC+8

macOS，Node 24.19.0，外置 Playwright 1.66.0，Chromium 引擎 159.0.8154.59。下表只算每轮的八条主线。逐档事件与完整构建清单摘要见 [首轮](screens/round1.json) / [终版](screens/final.json)。

|主线|时段|断言 / 控件操作 / 取帧|书中控件中心命中|复制后首卡位移（桌 / 手机）|重温可见抉择（桌 / 手机）|
|---|---|---|---|---|---|
|初稿|22:50:03–22:52:32|283 / 307 / 98|211 / 211|48.48 / 74.59 px|2 / 0|
|精修|23:00:57–23:03:26|302 / 319 / 98|223 / 223|0 / 0 px|3 / 3|

两轮主线均无页面错误、控制台警告或错误、意外外连、命中黑话、外层或局部横向溢出。终版另检折起原稿、回看、清空再贴及失焦，书中控件最小宽高 59.36 / 44 CSS 像素。补测分开列：终版飞鸿双入口等 6 组 258 项检查、202 次控件操作、66 帧；双端塔约 16 项检查、54 次控件操作、10 帧。各独立上下文，不算成 Vitest 用例。最终构建 139 文件，最大 JS 384266 字节。

## 四次入山

每轮各开一套 1280×800 桌面和 390×844 触屏浏览器，分别重走下面四条路。手机为 Chromium `isMobile + hasTouch`、DPR 2、真实浏览器触摸事件；不是手持设备，未验证系统软键盘、手机文件管理器和 iOS Safari。桌面 DPR 1；图片以 CSS 像素保存，无重绘、拼接或遮盖。

- **folio · 新人拆第一封。** 无前置新档。点复制，把浏览器实际写入的整段创作包与随后下载的原文件分别交给 CLI；取出其中底稿做结构全等比较。把越界动作藏在客卷第二幕另一条支线，再送入坏字节，均须拒收。用同一份《砚池听雨》走拖放、选入、粘贴三条入口，前两次取消，第三次确认。浏览器键盘粘贴必须产生可信的 `paste` 事件，文字须原样进入文本框。实读夜雨，跳演出不代选；首选后中途刷新，炉香一幕收两株。重收不能再得。再走《夜渡旧债》问船钱、掌篙、相邀吃茶，核对山河纪即时可见，整页重开仍只各写一次。
- **oath · 先做过，再写进故事。** 文件选入独立 v2 客卷《旧伞未还》。初时没有旧怨、青眼、胜迹。去夜渡鬼市辨宝并截拍，回山等信；再交出 24 株青灵草换得采药翁青眼，两事都成才可拆。接下试剑帖、刷新，尚无下一幕。去论道台由原生画布实战取胜陆青松，暂缓择宝，归山读信，才收六石。再读内置《夜渡旧债》，此前没做过的辨宝、旧怨两条路现可选。让座、听价、接帖，这次旧胜不能替新约作数。
- **legacy · 旧卷接续。** 先在固定基点上从新档选入 V8-04 原样本 `reed-letter.json`，亲点「留灯」，拿这次游戏真实写出的未完档直接交给新构建。接第二封，收两株；重收旧卷应拒绝。文件选入《砚池听雨》走另一条路，补瓦而不收草。减动、回焦、刷新一并复核。
- **later · 人换了，约还在。** 以题名方为凭走完《松炉假方》五幕，剑道不能冒充丹道。再读《隔世一灯》，借千年叶脉描鳞、许下半结。进轮回台托付珍株，确认兵解并择命。原生天地年跳过六十一年，重开续读门闩第四幕。历世塔峰不代判新约第五层；此处只验待战，不冒称这条路已破第五层。

## 边界

* `folio` 从未写过档的上下文开局；`legacy` 只移交旧程序写成的测试档。`oath`、`later` 从本次浏览器生成的新档拷贝出发，复用 [V8-04 的合成前置](../V8-04/support/seed.mjs)。开局化神、剑道、历世塔峰 25、解锁场景、题名聚气丹、佩剑与洞府陈设；再将灵石设为五百万、神识 12000、青灵草 200 株、一株留养 600000 秒（游戏千年）。不预种本轮卷目、答语、鬼市、雅集或胜绩。没有在现实里等千年；六十一年由游戏兵解触发。
* 浏览器实例无常用资料；仅给本次回环地址授予剪贴板权限，读取前先写入测试用空白标记。文件走文件选择事件。拖入用 DOM 的 `File` 和 `DataTransfer` 模拟，不宣称 OS 级拖拽真机验收。原始稿件、原始存档、临时下载与完整日志只留在临时目录。导入文稿的源文本不是玩家界面旁白。
* 每次操作记下方式、中心命中、触控尺寸；关键帧量外层纵横溢出、局部横向溢出、焦点与叠层。记录错误、警告和意外外连；首轮容许记录体验问题，终轮出现体验问题同样非零退出。每轮计算整个构建逐文件 SHA-256 清单，开场与退出必须完全一致。


## 证据怎么读

[首轮](screens/round1.json) 和 [终版](screens/final.json) 以同名截图相对照。桌面前缀 `desktop-`，手机前缀 `phone-`。可从这几对开始：

- [首轮粘贴](screens/round1/phone-folio-paste.jpg) / [再贴一卷](screens/final/phone-folio-paste.jpg)；[短窗预览](screens/final/phone-folio-compact-cover.jpg)。另把手机可视区缩到 390×540 后重新粘贴、预览、确认，模拟输入法挤占高度，但没有调用系统软键盘。
- [初次重温](screens/round1/phone-folio-archive.jpg) / [精修后重温](screens/final/phone-folio-archive.jpg)；[原位抄录](screens/final/desktop-folio-copy.jpg) / [续在第二幕](screens/final/desktop-folio-thread.jpg)。
- [等青眼](screens/final/phone-oath-one-gate.jpg) → [应战前](screens/final/phone-oath-locked.jpg) → [实战](screens/final/phone-oath-fight.jpg) → [胜出](screens/final/phone-oath-victory.jpg) → [胜后才读到的信](screens/final/phone-oath-blade.jpg) → [旧胜不能代替更难的约战](screens/final/phone-oath-prior-victory.jpg)。
- [认出题名方](screens/final/desktop-later-recipe.jpg) / [留养千年](screens/final/desktop-later-leaf.jpg) / [来世门闩](screens/final/desktop-later-door.jpg) / [山河纪复读](screens/final/desktop-folio-reload.jpg)。

`checks` 是显式验收断言，不把等待、定位、全等比较、请求拦截或截图当作额外测试数。`actions` 只数经过控件记录器的操作，不把快捷键粘贴、刷新和拖放事件拆开凑数。`shelfProbe` 在同一生产物上量首张剧集卡复制前后顶边的纵坐标差，以及点开旧卷后标题完整位于局部可见区内的抉择数（共三项）。首轮是在指出问题之后回用冻结版补量，时间单列；终版随完整复验测量。`manifest` 为构建目录逐文件 SHA-256 清单的 SHA-256，不是提交号。

### 同一封信，从两个地方读

`bridges.mjs` 另接一卷专为测试写的《灯下六封》，每一幕先从天机阁拆、按 Esc 返回，再从仙山飞鸿灯拆同一封、只寄一次。普通与减动各走桌面和手机，逐封比对题名、正文、选项、演出、退回焦点及最终山河纪。独立开两档再走清玄拜师、学青云御剑诀、值夜、拆亲传回信，确认本人的故事仍记在弟子身上。

首轮八条主线已通过，但**补测发现**第二次连续返回时，四组都把长生录一起关了。保留 [首轮误关](screens/round1/desktop-inks-key-2-book.jpg) / [终版同一步](screens/final/desktop-inks-key-2-book.jpg) 和各轮 `keyboard` 的独立时间、失败断言或实测对话框状态。键盘补测和八路验收分别计数，没有把首轮失败算作通过。

### 另问一次：让神识代打，能不能领到下一封？

独立客卷《塔檐铃》只用初始物品。将隔离新档设为境界序号 2、已过第四层、开经脉/战斗/装备/洞府，关自动爬塔，无任何手斩记录。神识托管胜第五层后，回山仍见 [需亲手斩王](screens/final/phone-tower-gate.jpg)。再经塔图选第五层、切本人亲控、[实按战技](screens/final/phone-tower-move.jpg)。二战完结，手斩列表只多第五层。重开才读到 [东南檐](screens/final/phone-tower-bell.jpg)。这不是给《隔世一灯》伪造的后续；两条路是两个独立档。

**复跑时遇到的脚本问题。** 首次并行构建时未写完的类型检查没过，等修复后才冻结。旧版留档放久会出现「出关简报」，首次被遮挡，现按真实关闭键，不改旧时间。清玄回信的已读值是年份而非布尔，改查元年。塔约最初沿用化神档，0.2 息自动普攻就已胜出，战技没有按到；改用普通装备低境开局。回山再入塔默认站在第六层，不能直接假设仍在第五层，须经塔图重选。这些探路失败都不算成功样本。

## 复跑

从仓库根使用 Node 24。先装原锁依赖，Playwright 仅装在仓库外。无需改动本仓库的清单与锁文件。固定底本另建临时副本构建，旧档必须由它的 UI 生成；若已有同一底本生产物，可以直接使用。

```sh
set -eu
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export V8_TMP="$(mktemp -d)"
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export PW_PATH="$V8_TMP/tools/node_modules/playwright"
S=docs/development/V8-05A/support
npm ci
npm install --prefix "$V8_TMP/tools" --no-save --no-package-lock playwright@1.66.0
mkdir "$V8_TMP/base"
git archive 05f7c7cfc89ec0c0bad62118d30414868ed09881 | tar -x -C "$V8_TMP/base"
(cd "$V8_TMP/base" && npm ci && npm run build)
V8_DIST="$V8_TMP/base/dist" node "$S/baseline.mjs"
export V8_LEGACY="$(ls -dt "$V8_TMP"/v805a-base-* | head -1)"
node "$S/freeze.mjs" final
export V8_DIST="$(ls -dt "$V8_TMP"/v805a-build-final-* | head -1)/dist"
node "$S/verify.mjs" final
node "$S/bridges.mjs"
node "$S/tower.mjs"
(cd docs/development/V8-05A/screens && LC_ALL=C LANG=C LC_CTYPE=C shasum -a 256 -c SHA256SUMS)
```

`CHROME` 指定全新无头 Chromium 可执行文件，脚本不会连上一枚已有标签。每次运行打印独立证据目录并释放回环预览。若只排查一条：`ONE=phone ONLY=oath node "$S/verify.mjs" probe`。探针不能替代正式双端全程。首轮是改前真实运行，不是让终版回填；`archive.mjs` 只把选定的原图及缩减后的观察记录写入全新目录，不覆盖现有截图。带齐两轮原始记录时按顺序传入「首轮目录、终轮目录、全新输出目录、首轮两端 folio 复测目录、首轮 bridges 目录、终轮 bridges 目录、终轮 tower 目录」。
