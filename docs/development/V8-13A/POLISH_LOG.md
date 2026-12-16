# 问剑牌局 · 两次上桌

最有用的一次改动，不是把「破定」写得更长，而是让人读解释时仍能看见对手剩下多少定力。[初版浮签](screens/round1/phone-posture-tip.jpg)盖住了两边的数；[终版](screens/final/phone-posture-tip.jpg)把解释放在人物之间，量条留在眼前。

## 最快看完一局

- [旧版手机](screens/baseline/phone-battle.jpg) → [新版手机](screens/final/phone-battle.jpg)；[旧版桌面](screens/baseline/desktop-battle.jpg) → [新版桌面](screens/final/desktop-battle.jpg)。原版仍有「塔中甲乙皆通」「初相须亲手命中」「剑匣」「尘剑」。新版把要做的事放在中间，左边只管自己，右边看对手。手机开战左右起点为 10 / 202.41，桌面 120 / 796 像素；意图与敌方对齐。
- [首进邀约](screens/final/phone-entry.jpg) → [横舟预演](screens/final/phone-lesson-guard.jpg) → [挡下劈斩](screens/final/phone-lesson-blocked.jpg) → [叩石预演](screens/final/phone-lesson-sunder.jpg) → [截断蓄力](screens/final/phone-lesson-broken.jpg) → [收官](screens/final/phone-lesson-won.jpg)。可直接下浅潭；已有实战则只给回到原局与再练，不替换原局。
- [实战还差两点护盾](screens/final/phone-partial-guard.jpg) → [补足护盾](screens/final/phone-full-guard.jpg) → [挡下实伤](screens/final/phone-absorbed.jpg)。[实战破定前](screens/final/desktop-interrupt-1.jpg) → [破定后](screens/final/desktop-broken-1.jpg) → [已过两关](screens/final/desktop-two.jpg)。

## 哪些地方真卡住了

「首轮」是功能已经可玩的第一套生产包，并非用老版本冒充；另存了指定基点的 8 张对照图。两轮走同一条路，合成档均经游戏内「导入并替换当前进度」导入。首轮用来找错，终轮改为发现遮挡、热区不足、越界、存档变动、预演或实战数值不一致就失败。

|现场|首轮所见|改动与终轮复核|
|---|---|---|
|入口|[手机](screens/round1/phone-entry.jpg)的《长生录》断作两行，行装折叠时内框仍多出 9 px。|短句交代浅潭取谱、深冢留名，缩紧邀约与行装间距；[终版](screens/final/phone-entry.jpg)两条路与行装同屏，内框多余高度 0。|
|行装|[桌面](screens/round1/desktop-kit.jpg)展开时标题上移 71.8 px，鼠标没动就弹出飞剑，遮住折叠键和两个词条。正常悬停最初等了 8 秒仍被挡，首轮补测按 Esc 关掉误弹才继续。[手机](screens/round1/phone-kit.jpg)详情底边在 1023.58 px，四处释义不完整。|[桌面](screens/final/desktop-kit.jpg)标题移动 0.23 px，展开不再误弹；[手机](screens/final/phone-kit.jpg)只让内部卷轴滚至需要的位置，详情底边 835.45 px。中间版本把签移到下方又挡住下一行「飞剑」，终版改在副兵形上方；[手机](screens/final/phone-kit-tip.jpg)与[桌面](screens/final/desktop-kit-tip.jpg)词条和折叠键均可点。|
|牌面释义|[飞剑](screens/round1/phone-card-tip.jpg)挡住要核对的牌名，破定解释盖住定力。|牌意向下，战场解释向上。[牌名和效果可见](screens/final/phone-card-tip.jpg)，两端实测浮签与词条或姓名边界各隔 8 px。|
|预演与生效|[原来的预演](screens/round1/phone-interrupt-1.jpg)在真正出牌前就写「本合无来袭」，像是已经安全了。|[选牌时](screens/final/phone-interrupt-1.jpg)明确写「出招后打断来袭」，仍显示手里现有剑气与出招后余量；[出招后](screens/final/phone-broken-1.jpg)才确认已断。|
|多手牌和溢出剑气|[第二关八张手牌](screens/round1/phone-full-hand.jpg)出现「剑气 4 / 3」，看不出缘由。|[终版](screens/final/phone-full-hand.jpg)明确「含额外 1 点」，八张牌仍可选，收剑键 94 × 52 px。另用隔离组件按每手八张扫 110 种牌，发现桌面「一篙停水」「北辰不移」「铁衣横溪」牌名与效果行重叠约 7–10 px；调整字距和排版后，1280×800、390×844 与 360×700 扫描未再见超过 2 px 相交。此项为额外组件排版抽查，不等于三套视口全部通关。|
|牌库与弃牌|[原版抽屉](screens/round1/phone-deck.jpg)「到。」独占一行，「隔溪一剑」拆到两行。|缩成「牌库空时，洗回弃牌。散意牌本战移出。」牌名整块换行。[牌库](screens/final/phone-deck.jpg)核对七张，含两张横舟；[弃牌](screens/final/phone-discard.jpg)核对一张叩石，折云分影单列本战移出。|
|陆青松收束|[手机「胜负」拆行](screens/round1/phone-lesson-won.jpg)，[桌面评语](screens/round1/desktop-lesson-won.jpg)句中断开，「再伤 34」像追加一笔。|分三句让人能停下来读，守、破两印各记一次关键出招。末句明确「叩石截下 18 伤，隔溪一剑打出 34 伤」。[手机](screens/final/phone-lesson-won.jpg) / [桌面](screens/final/desktop-lesson-won.jpg)。|

## 实际打了什么

1. **练习两合。** 横舟加 12 护，探溪打 6 伤、削 5 定，定力 13 → 8。收剑挡掉 10，己方气血仍 80。第二合对手蓄 18，叩石削定牌面为 11，实扣只剩的 **8**，并扣 3 血；隔溪一剑打掉最后 34。没有自动代打。两端均能谢绝后重开、由剑道修习直接进入；桌面另从实战中只用 Tab 与 Enter 走完整个操作链，第一合收剑一次，每张牌两次确认。
2. **不是另一套算式。** 每次预演对照同一份实际牌局输入调用 `stepBattle`，比对己方血、盾、气及敌方血、定五个值，再读量条的可见增减。出牌前检查真实牌局字节不变，出牌后把落盘的整份战斗状态与该步预期深比较。桌面另查悬停不选牌；手机折云分影选中上移 56 px。封顶、溢出与减伤均不拿牌面基础数代替实际变动。
3. **真实浅潭。** 剑道七阶，化神，五星折云霜锋、青冥四件、饮血剑格；游龙起手，种子 565331873。第一关「剑门·石阶」三合打出 12 张，中断 28 伤蓄力；第二合 9 护还差 2，补到 16 后收剑，实际挡 11。第二关「断桥·守索」一合打出 6 张，同样断蓄一次。两关均零失血；手机共 8 次上滑、10 次二次轻点，桌面按牌两次。各选一牌一剑谱；真实进度 0 → 1 → 2。刷新后续卷维持 27 条真实行动，未重写伴生档。
4. **不动真卷。** 首次完成只有 `wendao:sword-deck:intro:v1` 写入 `done`。实战先出器魂和折云分影，再由右上角进[演练](screens/final/phone-reentry.jpg)，中途退出[回原局](screens/final/phone-back-to-fight.jpg)。另起独立档切换五兵形，进[十五关深冢](screens/final/phone-deep-map.jpg)，局中完成演练、点[再练一遍](screens/final/phone-deep-won.jpg)后退出[回原局](screens/final/phone-deep-resumed.jpg)。均实读 localStorage；主档、真实牌局、其余键按原字节 SHA-256 核对，另以浏览器存储事件检查短暂写入。基于本地档的验证不代表云同步结论。
5. **区分存档与练习。** 预检时一次局中重入跨过全局 15 秒自动保存，主档与上一份备份发生写入，按字节断言因此失败。复测不关计时器、不忽略这两个键：先在**未进入演练**时观察同样的两次写入，再以真实新字节为起点做短窗口比较。见终版 `autosave-control` 与相邻的 `partial-rehearsal-in-fight`、`full-rehearsal-in-fight`、`deep-replay-and-exit`。长时间停留时全局世界仍会正常计时和保存，不承诺世界冻结。
6. **动效与手势。** 桌面雅韵、手机通过设置选择清简省电；中途模拟系统减少动态，均切到极静，舞台持续运行的无限动画计数为 0，恢复后分别回到雅韵和省电。演练与实战都读到了破定和挡伤提示；未测物理扬声器或电池续航。

## 证据与计数

|产物|资料与截图|输入计数|控件中心命中|手机最小触控边|
|---|---|---:|---:|---:|
|指定基点|[记录](browser-baseline.json) · [8 图](screens/baseline/)|20|88/88|44 px|
|首轮生产|[浅潭](browser-round1.json) · [行装与深冢](browser-round1-deep.json) · [80 图](screens/round1/)|280|895/900|44 px|
|终轮生产|[浅潭](browser-final.json) · [行装与深冢](browser-final-deep.json) · [80 图](screens/final/)|279|906/906|44 px|

输入计数按脚本记录的操作累加，含点击、触控、上滑、键盘和实战选牌前的悬停，不是玩家手速或人类学习时长。终轮桌面 454/454、手机 452/452；普通控件最小 44 px，桌面精确指针的行内词条另设 24 px 下限。命中是各取证帧顶层对话框内可见控件的中心点，不是唯一控件数；手机展开行装的两帧各有一个中心已卷出内部滚动区，独记 `offScroll`，未计命中。两端外页无滚动溢出、无页面或控制台错误。三组生产包均有 Chromium 对图像等元素 `overflow:visible` 的既有提示，非分包告警。

## 怎样复跑

在仓库根、原锁装好并完成生产构建后执行。Linux 云环境为 Node 24.24.0、Playwright 1.62.1、Chromium 143.0.7499.0、中文字体；1280×800 鼠标键盘与 390×844 双倍像素触控模拟，各轮每端三个全新上下文，不接用户浏览器。手机截图按 CSS 像素输出。只用合成 V21 档；另有剑道四阶档核对深冢锁定。固定 `Date.now` 便于重演路线，动画、触摸、全局循环和保存仍按真实间隔执行。没有做真人三秒认知、九十秒阅读或实体手机性能试验。

```sh
# 仅核对随附 168 张图的散列、完整性和命中记录，无需浏览器
node docs/development/V8-13A/browser-evidence.mjs

# 若环境无 Playwright，可在仓库外临时准备；已有时可省略这四行
P="$(mktemp -d)"
npm install --prefix "$P" --no-audit --no-fund playwright@1.62.1
"$P/node_modules/.bin/playwright" install chromium
export PW_PATH="$P/node_modules/playwright"

# 默认用 Playwright 浏览器；也可用 CHROME 指定可执行文件
npm run build
node docs/development/V8-13A/browser.mjs final
node docs/development/V8-13A/browser.mjs final deep
```

两条入口各自启动并关闭独立回环预览，打印临时输出目录，断言失败非零，不改随附截图或预期。不在默认目录构建时用 `V8_DIST` 指定生产产物。每份 JSON 的 `html` 是入口字节摘要、`assets` 是有序文件名列表摘要，`screens` 给出各图字节摘要；机器路径、原档与个人资料均未收录。基点与首轮是历史对照，不拿终版代码重新生成它们。
