# 夜渡鬼市与雅集 · 两轮实玩记录

## 从一眼看不全，到一眼有取舍

首轮不拿旧版当作“未修版”：先留一份 [原基线](screens/baseline/) 常市、问剑参照，再在四境已经能完整成交的首轮生产包上取 [改前](screens/round1/) 图，最后换精修后的生产包从头走同一场。全部是视口原帧，不拼接、不重绘。尤其要看 **七席满架** 和 **次场私藏**，普通六席和首次拜访不足以暴露裁切。

复验两端各 92 次点击或触控、43 次存档读取、14 段核验、23 帧截图。终版共 46 帧，页面横纵溢出、局部横溢、词表命中、控制台错误均为 0。各帧合计 484 次按钮中心命中，最短边 44 CSS px（同一按钮可以出现在不同帧）。下表的 8 处都有首轮和终版对应实拍。

| 实玩处 | 首轮看到的问题 | 调整与复看 |
| --- | --- | --- |
| [手机 · 门派特供](screens/round1/phone-school.jpg) | 青云特供与黑市奇货同在时，货架纵向多出 20 px，刷新、预约两键下缘被裁。[六席](screens/round1/phone-common.jpg) 也横溢 2 px。仅看整页滚动条会漏判。 | [重排七席](screens/final/phone-school.jpg)：按实际席数收窄卡距，收回货架投影。[六席](screens/final/phone-common.jpg) 与七席均整排露出；再真买一次八折双份，扣 1,904 石、收两枚丹。 |
| [手机 · 青眼 3](screens/round1/phone-private.jpg) | 下场多一格私藏，选最后一项后心愿行横溢 26 px，最左“换”字出框。 | [私藏](screens/final/phone-private.jpg)：同一场景同时读清四项，不再靠横滑发现第一项，仍能一眼分清换、赠和藏。 |
| [手机 · 收灯](screens/round1/phone-lantern.jpg) | 距收灯的倒计时压住最亮的青灯，细字和灯纹抢眼。 | [灯下](screens/final/phone-lantern.jpg)：分开时辰和亮部，保留江面与古物的亮度。 |
| [手机 · 显真](screens/round1/phone-reveal.jpg) | “跳过演出”横字紧贴“灯下辨宝”竖题，临时操作像标题的一部分。 | [显真](screens/final/phone-reveal.jpg)：错开两处文字，实点跳过后仍能读来历和收获，再另看他物。 |
| [桌面 · 还价](screens/round1/desktop-haggle.jpg) | 同一价钱在座签、客商名旁、买断按钮反复出现，议价对白和收摊风险被分散。 | [还价](screens/final/desktop-haggle.jpg)：鉴照后以落手按钮为实价焦点；压轴品另标底价，不把底价当成已付价。 |
| [桌面 · 图纸](screens/round1/desktop-common.jpg) | 听风剑阁下方“奇观图 / 奇观”说了两次类别，却没回答是否已有。 | [常市](screens/final/desktop-common.jpg)：用实际持有情况取代重复类别。 |
| [桌面 · 赴约](screens/round1/desktop-offer-green.jpg) | 老翁的两盏茶像浮着的半月，茶壶底部截平，人物神情生硬。 | [落座](screens/final/desktop-offer-green.jpg)：补画茶沿、壶底、桌沿与投影，添眉眼和笑意；把“每席择一换宝，赠急另计”写在落手处。 |
| [手机 · 灯巷](screens/round1/phone-seeking.jpg) | 宽图居中裁窄，灯火全在屏外，问剑如浮在一整块黑色上。 | [问剑](screens/final/phone-seeking.jpg)：窄屏重新取景；右侧灯影延续常市氛围，不挡定轨与寻宝。 |

## 怎样复跑

在仓库根目录使用 Node 24 和原锁。Linux x64 本轮使用 Playwright 1.62.1、Chromium 143.0.7499.0。依赖、浏览器解压和每轮证据均在仓库外；有可运行的 Chromium 时也可直接指定其绝对路径。不接入个人浏览器。

```sh
npm ci
npm run build
D=$(mktemp -d)
npm install --prefix "$D" --no-audit --no-fund playwright@1.62.1 @sparticuz/chromium@143.0.4
(cd "$D" && TMPDIR="$D" node --input-type=module -e 'import chromium from "@sparticuz/chromium"; console.log(await chromium.executablePath())')
PW_PATH="$D/node_modules/playwright" CHROME="$D/chromium" node docs/development/V8-04B/browser.mjs final
```

[脚本](browser.mjs) 自启停 Vite 生产预览，仅监听 127.0.0.1 动态端口，拒绝外部请求。首行 `Evidence:` 是新建的临时目录，内含 `final.json` 和 JPEG；异常非零退出，不覆盖评审图。可设 `V8_DIST` 指向另一份本地构建。参数 `baseline` 仅用于固定基点 `047e654f05911621931632e35ee0e7a976d7fdd1` 的旧版 dist，`round1` 为开发中间包采样模式，不是把终版切回旧代码的开关。

- [原版](browser-baseline.json)、[首轮](browser-round1.json)、[终版](browser-final.json) 分别记录入口文件摘要、桌面鼠标与手机触控、存档读回、资源请求、逐图 SHA-256 和检查结果。历史图仅留直接用于对照者，终版全留。证据不是期望表；脚本内独立断言金额、库存、场次和关键行为。旧式问剑抽到哪件物品并不固定，因此不比较跨轮像素哈希或要求两端整个背包字节相同。
- 1280×800 和 390×844 均为真实 Chromium 页面，后者使用移动视区、触屏和 tap，非物理手机、Safari 或低端机性能测试。取游戏自身新建的 V21 结构，填入 `realmIndex=8`、五百万灵石、藏剑楼与试验物资等条件，不预写鬼市、结果、交情或因果。只用浏览器时钟固定日期，保留动画与真实计时器；交易只经界面触发，读回实际 localStorage。旧版 V20 迁入等另见 [验收入口](VALIDATION.md)。
- 逐图检查页面横纵溢出、局部横溢、可见台词里的工程与财务词表。带仙坊操作标记的启用按钮另测短边和中心命中；不把未带标记的通用弹窗按钮算入覆盖率。检查页面异常、控制台错误与 HTTP 失败；浏览器关于图片 overflow 的一般提示在旧版也能复现，和构建块大小告警无关。

## 两端同场回放

以下给出手机近景，每张在 [终版目录](screens/final/) 另有同名 `desktop-` 版本。

1. [常市](screens/final/phone-common.jpg)：先看预约，再锁赤血参种子与 45 分钟奇货。免费刷新后关页，合成时钟过两小时，重新入山收闭关简报。锁定两席原样留存，实付 89,165 石得种一粒和极品洗练石两枚。四处主线锚点分别在常市、缺物预约、奇货详情和问剑实查。
2. [子时](screens/final/phone-opening.jpg)：模拟东八区 2026-12-28 23:30，场次 249788、种子 393082541。第一次实点跳过，再临新场用 DOM 插入到撤下计时，要求 1.5 至 2.2 秒。首页不请求仙坊具名资源，常市不请求夜渡、雅集、问剑子块，之后各自真实请求。
3. [鉴照](screens/final/phone-clues.jpg) → [议价](screens/final/phone-haggle.jpg) → 刷新 → [显真](screens/final/phone-reveal.jpg)：听雨残锋由 2,078 降至 1,767 石。三层线索中有剑道亲证。刷新后仍是原四席、原议价、同一场，不重播启市；成交得藏玉剑髓对应的灵韵温玉池图纸。下一席不还价，3,481 石买到 [酒家欠帖](screens/final/phone-direct.jpg)，实得赤血参种子一粒作为补偿。
4. [过客](screens/final/phone-rivals.jpg) → [威压确认](screens/final/phone-pressure.jpg) → [成怨](screens/final/phone-grudge.jpg)：确认前不扣，落槌花 101,150 石，得天钱星核，心魔 +12，记录一条旧事。另一隔离上下文取同一份未开市合成档，开减少动态效果，[正常竞价](screens/final/phone-auction.jpg) 254,898 石得 [同件珍品](screens/final/phone-auction-win.jpg)，无心魔、无结怨。
5. [以草换图](screens/final/phone-trade-green.jpg)、[给丹换种](screens/final/phone-trade-qi.jpg)：青灵草 200→176，听风剑阁图纸 +1；聚气丹 50→38，赤血参种子 +3，暖玉丹仍有 10 枚。两客商青眼各 +1，灵石不动。[法宝定轨](screens/final/phone-seeking.jpg) 后用一枚寻仙令 [开卷](screens/final/phone-gacha.jpg)。整页刷新逐字段比对场次、回执、结怨、青眼、已售、库存、定轨和灵石；旧席可回读不可再买，换过的同笔意愿也不重开。
6. 另赠急两株赤血参，青眼至 3，当场不提前发私藏。再关页两小时，场次进一，[旧怨仍在](screens/final/phone-memory.jpg)，私藏八株碧玉凝露兰换丹火星核；[松窗照雪](screens/final/phone-signed.jpg) 只扣暖玉题名丹八枚得异火残片，幽蝎草四株换天门劫书残卷，再刷新。独立支线以 [千年珍株](screens/final/phone-kept.jpg) 换太极造化池图纸，二次确认前不扣，采后留根、散草库存不动，另有两株凝露兰入囊。
