# 九州山河图 · 两轮实玩手记

两轮均从生产预览的仙山入画，不直开子页。桌面 1280×800 用鼠标，手机 390×844 用 Chromium 触控仿真（点按、单指拖移，非物理手机或 Safari）。首轮已能打、能领、能派，但有几处须靠滑动找按钮，甚至**点得到却看不见**。第二轮按相同开局重拍，把这些问题补进验收。

[首轮记录](browser-round1.json) · [终版记录](browser-final.json) · [终版整组照片](screens/final/) · [设计](DESIGN.md) · [工程复跑](VALIDATION.md)

## 从照片回到操作

| 实玩时卡在哪里 | 第二轮改了什么，如何确认 | 对照照片 |
| --- | --- | --- |
| 全览：朱印里的「山河」印到了框外；手机画面上下也要挪，月轮被削，地名像贴着黑底纸条。 | 朱文收回印内，山石、松影和字底改用不同深浅的墨；手机将纵向空间留给画面，不再上下找地标。初始各签纵向余量从 59 px 到 0，横向仍可拖。 | 桌面 [前](screens/round1/desktop-map-all.jpg) / [后](screens/final/desktop-map-all.jpg)；手机 [前](screens/round1/phone-map-all.jpg) / [后](screens/final/phone-map-all.jpg) |
| 分身：派出第一席立刻返图，灵石奖报正压着「看差事」。奖报不拦手指，仅检查点击会漏报。 | 将奖报托至画面下缘、操作区上方；行帖分清「赴何州」与「行至何处」。另查奖报和主按钮的实际矩形不相交，见 `map-journey`。 | [前](screens/round1/phone-map-journey.jpg) / [后](screens/final/phone-map-journey.jpg) |
| 宗门：六位真传同列，手机每张被压到 56.28 px，天赋行被下一人盖住。入详情，肖像撑到 339.94 px，差事名被挤成竖排。 | 名册按内容撑开，只在册内滚动；第一张约 83 px，肖像限宽 44 px。实际点开首人灌顶，再回招贤榜招人。 | 名册 [前](screens/round1/phone-roster.jpg) / [后](screens/final/phone-roster.jpg)；详情 [前](screens/round1/phone-disciple.jpg) / [后](screens/final/phone-disciple.jpg) |
| 名门：已领奖的两试仍显示 0/3、0/2，真正可领的第三试掉到首屏外。拓印后「择宝 ×1」断成三行。 | 已领的只留一行，未完成的才显示进度，第三试和领赏同屏。道印总数归入八门印列，守关进度独立显示；道印 1/8 不会误作已胜一关。 | 三试 [前](screens/round1/phone-school.jpg) / [后](screens/final/phone-school.jpg)；拓印 [前](screens/round1/phone-seal.jpg) / [后](screens/final/phone-seal.jpg) |
| 论道：榜单的境界和秘宝贴到下一行；看连斩只露三轮半，看不到迎战。 | 榜单行保住副标题，五轮改成横向并列的轮次、姓名与招式，整场对手、首通赏与「启五轮定鼎」一起入屏。 | 榜 [前](screens/round1/phone-arena.jpg) / [后](screens/final/phone-arena.jpg)；五轮 [前](screens/round1/phone-gauntlet.jpg) / [后](screens/final/phone-gauntlet.jpg) |
| 论道胜后：领奖和返回都藏在胜报下沿，首轮手机虽有两个足尺寸按钮，但操作中心露出 **0/2**。 | 胜报整幅居中，不再塞在狭窄战斗框里。手机两枚按钮均可直接点到，**2/2**；实点「返回论道榜」，再沿原路返图。 | [前](screens/round1/phone-victory.jpg) / [后](screens/final/phone-victory.jpg) |

## 两端分别走过的路

- **展开、找路、回来。** 首次展卷样式 1.5 秒（脚本另记观察时长，含截图及等待），再测点击跳过、减少动态直接显示。进入前没有请求画卷资源，入图后才有。全览、战事、名门、分身分别有 17 / 5 / 9 / 3 个亮点；手机单指平移不改变所选席位，桌面全幅无需横移。另试前后切换、风闻定位、未解锁星穹古阁可读诗句和所需境界但不能进入。各子场景返图复核筛签、地标和卷轴位置（受画边限制时容差 2 px），不重播展卷。
- **战事与宗庭。** 玉壶浅脉从[简报](screens/final/phone-briefing.jpg)上阵，点开战后[倒计时实际推进](screens/final/phone-rts-fight.jpg)，再归山返图；另以在守灵脉遇袭的开局核对[烽烟优先](screens/final/phone-map-beacon.jpg)与[护宗入口可用](screens/final/phone-defense.jpg)。宗庭可直通弟子堂和香火殿，实读灌顶 3→4、门人 6→7。这里验开战与退场，不把它记作夺脉胜利。
- **一份档，三件事。** 百草丹谷从前两试已领、持三枚丹、无印起，实际领第三试拓印；分身首访说明关闭后落在第一席，实派游历；再登台击败陆青松，刷新回读三项同时仍在（`reload`）。另从未拜师开局经原「游历山门 → 天下名门」拜入百草，终版实打[首关](screens/final/phone-school-victory.jpg)，门内位次 1→2。不是预填印记或胜场；没有声称打完八门全部守关者或连斩五轮。
- **信札。** 另开一档让分身在途，墙钟跨 2161 秒，经实际离线结算取得三封信。风闻直达[信札](screens/final/phone-letters.jpg)，查看[拍卖](screens/final/phone-auction.jpg)不出价；回信选「护船闯关」后只少首封，其余两封编号、内容标识和次序不变。
- **原路不截流。** 仙途录实点[分身](screens/final/phone-guide-clones.jpg)与[宗门](screens/final/phone-guide-sect.jpg)，分别命中原位 `clone-job-0` 和 `sect-node-jade_spring`，没有绕转大图。固定基点没有独立名门主线聚光，故实测原[天下名门入口](screens/final/phone-school-directory.jpg)与山河图两路。另实开仙山故事灯、长生录及宗门来信。

## 复拍

在仓库根目录、Node 24、系统有中文字体的环境运行。浏览器工具装在独立临时目录，不改变项目依赖。以下使用本次 Linux x64 实测组合；已有可用 Chromium 时可直接指定 `CHROME` 执行文件，或在临时目录安装 Playwright 管理的 Chromium 后省去 `CHROME`。

```sh
npm ci
npm run build
D=$(mktemp -d)
npm install --prefix "$D" --no-audit --no-fund playwright@1.62.1 @sparticuz/chromium@143.0.4
BIN=$(cd "$D" && TMPDIR="$D" node --input-type=module -e 'import c from "@sparticuz/chromium"; console.log(await c.executablePath())')
PW_PATH="$D/node_modules/playwright" CHROME="$BIN" node docs/development/V8-05B/browser.mjs final
```

[脚本](browser.mjs)只启动本地随机回环端口，禁外连，用全新的浏览器上下文生成 V21 初档，按场景构造境界、资源、门人、前置任务等条件；不读取个人浏览器或真实档，不修改页面来摆拍。只固定日期，动画与计时照常。输出到新建临时目录，首行 `Evidence:` 给出位置，内有 `final.json` 和两组原尺寸照片。可用 `V8_DIST` 指向另一份生产目录。首轮保留 12 张对照原图及整轮照片摘要，终版每个视口均以同名前缀 `desktop-`、`phone-` 对应。照片哈希用于核对留存文件，不要求不同机器的动画帧逐字节相同。

**判读口径。** 检查当前弹层或场景，仙山只查新入口；展卷过渡帧单独留影。尺寸统计 `tested` 包含内部滚动区域的可用控件，`hit` 仅计中心已露出且确实能命中的控件，不拿屏外地标当作遮挡。稳定帧要求触控至少 44×44、外层横纵溢出为 0、无地标实质交叠、无遮挡、无命中词表的工程或账务用语，另逐图核对。无页面异常和控制台错误；Chromium 对图片等元素的 `overflow: visible` 提示在基点同样存在，保留于 `warnings`，与生产构建分块告警分开看。
