# 问剑二校：从一把木剑到一页列传

最值得改的不是把牌面做得更亮，而是让人知道：**这一剑，为什么会在我手里？** 塔前点兵形看佩器，入冢看铭与印，局中看刚刚悟到的招，出冢后再看列传。这几处说的是同一件事。

## 验证边界

- 生产包，Linux x64，Node 24.24.0，Playwright 1.62.1，Chromium 143.0.7499.0。桌面 1280×800、鼠标；手机 390×844、触屏、设备像素比 2。截图为 CSS 像素。是 Chromium 真输入通道与移动视口模拟，不是实体手机、Safari 或低端机帧率认证。
- 基线 `f89d79ffc09340ddbebe33b6c76af0446b8b1ad0` 先复现，再跑两轮候选。`browser-baseline.json`、`browser-round1.json`、`browser-final.json` 分列产物首页指纹、输入、读档、动作、截图 SHA-256。另保留四次额外失败探针 `browser-review.json`，不计入通过数。
- 只在临时回环预览、全新上下文测试。先由客户端真实空白启动获得 V21 新档，直接进塔；再独立装载两类合成初态：其一是剑道一阶、炼气圆满的木剑档，另预置两件实物及相应旧器谱，实际换装靠点按；其二是化神、剑道四阶、四件青冥、已锻且缚有剑灵的本命折云霜锋、四万石的入冢档，**不预写**余烬、牌局进度、胜负或列传。这里不声称测试了随机掉落、从零修到化神或真实玩家旧档。
- 固定 `Date.now` 为 `1798471800000` 保证牌序稳定，动画时钟、触摸、引雷战斗照常走。测试端只读保存结果，用同一套公开引擎和读势策略选合法手势，逐手核对活跃战斗；终局通过真实过关进度、剑评和荣光核验。没有直接改运行中的 Store、调用游戏动作、伪造事件、移除遮罩或写入中途进度。
- 截图目录为 `screens/baseline/`、`screens/round1/`、`screens/final/`。桌面与手机同名图分别以 `desktop-` 与 `phone-` 开头；极速触摸与额外负例仅手机。所有图片均为本轮浏览器直接取景。

## 第一校：根基、门路、拇指

| 亲手验证 | 原来怎样 | 改后怎样 |
| --- | --- | --- |
| 木剑档进塔 | [空手切斩岳乙式](screens/baseline/phone-old-empty-blade.jpg) | [只开游龙甲式](screens/round1/phone-start.jpg)。[点锁影看所需器物](screens/round1/phone-promise.jpg)，点四种兵形和乙式均不偷换现执。|
| 剑道一阶 | [器库里找不到](screens/baseline/phone-old-rank-one.jpg) | [阁底直达](screens/round1/phone-first-rank.jpg)，再点看 [古剑冢进度](screens/round1/phone-arts.jpg)。 |
| 高阶古剑冢 | [同一件事有两扇门](screens/baseline/phone-old-tomb.jpg) | [沉潭只保留一行](screens/round1/phone-one-door.jpg)，保留问剑五试、寒山试剑台和剑格入口。 |
| 上滑即收剑 | 第五试上滑护简，立即按收剑；24 次中只有 8 次来到第二合。另 16 次浏览器给了可信的按下和抬起，却没补发点击。 | 触摸以有效抬指为准；浏览器再补发点击不会多收一合。取消、拖走不算，鼠标与键盘仍能激活。 |

## 第二校：手中之物要有来有处

| 首轮现场 | 返工与二拍 |
| --- | --- |
| [引雷亮了，下面仍介绍重刀](screens/round1/phone-thunder-form.jpg) | [选中的引雷先说噬雷引](screens/final/phone-thunder-form.jpg)，不改变实际剑匣顺序。双器备战签栏从[四字竖题](screens/round1/phone-thunder.jpg)收作[两字「问剑」](screens/final/phone-thunder.jpg)。 |
| [失手收回后，只有顶栏一个余烬数](screens/round1/phone-embers.jpg) | [付款前说清去向与上限](screens/final/phone-payment.jpg)，[收回后指向古剑冢](screens/final/phone-embers.jpg)。不靠玩家记住结算窗一瞬。 |
| [余烬底行「引雷1」](screens/round1/phone-seed.jpg)容易读成发动代价 | [「温1重」写修炼进度](screens/final/phone-seed.jpg)，费用留左上；[成剑后](screens/final/phone-tempered.jpg)仍在相同位置读出零费。 |
| [满血抓牌时说“剑匣已足”](screens/round1/phone-draft.jpg)，像是不能再拿 | [满血可轻装前行](screens/final/phone-draft.jpg)。不取不是禁止取；能歇息时另说实际回血。 |
| [手里忽然长出一张散意归风](screens/round1/phone-twig.jpg)，视线仍被旧伤害数字牵住 | [刚悟出的招随触发一起落字](screens/final/phone-twig.jpg)，直接点[器与心印](screens/final/phone-lore.jpg)查为何，分清本冢携带与只借一战。 |
| 额外探针发现“收剑”之外的手势断点：[第三关](screens/review/phone-soul-3.jpg)上滑破劫斩接器魂，对手气血仍 37 而非 32；[第四关](screens/review/phone-soul-4.jpg)折云接器魂则仍 67 而非 62。两次 `soulReady` 都未消费。 | 器魂也改为抬指确认，易兵、归宗及局内查看入口一起校正。首轮另走双点出牌（流风回雪用上滑）完整验收，终轮金简举牌演示与寒山末剑用二次轻点，入冢最后一剑及其余剑简用上滑。额外失败不因后来跑通而抹掉。 |
| 修器魂后又抓住[结算页第一点漏掉](screens/review/phone-draft.jpg)。飞剑收尾，松手后 1,279 毫秒才点「流风回雪」；命中目标的按下、抬起俱在，点击仍消失。等了 20 秒也没出现借式，未静默补点。 | 让奖励、借式、营火和牌桌抉择共用同一抬指判断。逐关验一次动作、一次牌数变化、一次借式；桌面第二关改用回车复核键盘路径。 |
| 刚解决漏点又暴露了反向问题：[点关口误开读招](screens/review/phone-intent.jpg)。入关时新按钮恰好落在旧地标下，浏览器将迟到的点击派给了下一幕。 | 只拦牌桌内同一触摸的回声，下一次真实按下或离席立即清除。复测[误开](screens/landing-red/phone-landing.jpg) → [入关不误开](screens/landing-green/phone-landing.jpg)；再点来势能正常打开一次。 |

## 一场实战，四处验真

1. 木剑之外加玄铁重刀与噬雷剑匣，塔中只多斩岳、引雷。[备战先换重刀](screens/final/phone-blade.jpg)见「铁衣横溪」，再装雷器，进[牌局选形](screens/final/phone-two-marks.jpg)仍见两道铭，千蛊、周天仍锁。
2. [紫霄失手](screens/final/phone-thunder-loss.jpg)未得铭文，40,000 石余 26,400，一烬。佩齐青冥，进[浅潭](screens/final/phone-kit.jpg)，第一关掌中有「折云分影」与带温余烬，战台先有「青冥御阵」。[举牌](screens/final/phone-gold.jpg)实测上浮 56px；先温一烬，随后打出零费折云，剑气 2→2，折云自唤两柄、青冥本合首剑再添一柄，合计三柄。
3. 第一关取「流风回雪」，第二关第一合打出，收剑后[第二合仍在](screens/final/phone-power.jpg)。温养为「百炼破劫斩」时一烬燃尽、仅一条燃印。当场刷新、重新入冢续局，完整断点和荣光逐字段相同。第三关[悬枝营火取枯木生枝](screens/final/phone-gift.jpg)，折云散意后新得临时招「散意归风」，实打出，战内三道心印并存。
4. 首闯走位从左起编号 0、1、2，取 `0 → 1 → 0 → 1 → 1 → 0`，主卷每关依次 1…6。看[六关剑评](screens/final/phone-six.jpg)、[寒山第一剑切磋](screens/final/phone-exam.jpg)，重新开卷，[列传](screens/final/phone-annals.jpg)三笔均在，实点[天道底稿导出](screens/final/phone-export.jpg)，核下载 JSON 的 `sword` 三段与正文逐字相同。寒山切磋不是正式道证；此浏览器样例是浅潭，不把深冢十五关说成手测。

## 双端实测结果

计数按「桌面 + 手机」列出；两轮非同一打法，不能用操作总数差当作节省点击数。基线取最短路径复现；首轮尚未增加付款取景、逐次器魂与借式的事件核对；终轮另验回车和每次抓牌、借式的变更数。手机含 24 局急收剑。桌面双击出简记两下，刷新未计作手势；读档为测试端读取三份原始记录的次数。

| 生产实测 | 手势及按键 | 读档 | 截图 | 中心命中 | 急收剑仅结一合 | 其中有点击 | 间隔中位（最小–最大），毫秒 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [基线](browser-baseline.json) | 9 + 198 = 207 | 8 + 56 = 64 | 4 + 5 = 9 | 仅观察 | 8/24 | 8 | 93（42–386） |
| [首轮](browser-round1.json) | 217 + 404 = 621 | 121 + 171 = 292 | 26 + 27 = 53 | 296/296 | 24/24 | 10 | 146（63–321） |
| [终版](browser-final.json) | 217 + 344 = 561 | 136 + 186 = 322 | 27 + 28 = 55 | 296/296 | 24/24 | 4 | 101（49–1148） |

终轮两端均无页面、控制台或网络错误，截图中无外层溢出；受测控件短边最小 44px。手机 7 次器魂、5 次选简均一次生效；松手后即时采样中分别有 7 次、5 次尚无相应点击。两端每关仅产生一份选简结果，借式数从 0 逐关到 5。24 局收剑中 20 局未观察到兼容点击，仍逐局得到一手出牌、一次收剑，没有多跳一合。

## 取样口径

- 穿透专项另用合成档预置已过一关、借一式，只点第二关中路。前景捕获在修前 (195, 387)、修后 (195, 393) 记录到：按下、抬起都落在守索，兼容点击却落在下一幕的「回守 · 听水」。[修前](browser-landing-red.json)迟 707ms，意外弹窗 1；[修后](browser-landing-green.json)仍产生同类点击，迟 188ms，意外弹窗 0；两边都只记录一次进关。修后再点来势，桌面、手机均开一层。与从零进度的正线分开。
- [第五试实测](browser-rapid.mjs)：每轮 24 局，每局回到同一残局；从横舟中央向上滑 105–135px，放手后紧接收剑，之间不插入等待、断言、位置重测或重试。只在两段输入完成之后读状态。必须记录 `play, end` 各一次，且只到第二合。末次松手约 110 毫秒后观察事件与断点。事件取自浏览器捕获阶段，以 `isTrusted` 和实际存档共同判定；手势间隔是浏览器观察到的松手至下一次按下，并机负载会改变延时分布，不把少量样本解释为所有设备上的失效率。终版有些按钮会在松手时立即换幕或失活，单凭未观测到点击也不能反推漏点。
- [组件补测](gesture-pressure.json)另计，**不能**与整条路线相加。另一组 60 局，旧版 48 次、修后 60 次恰好生效一次；七阶器魂、归宗、易兵各 12/12；移出和取消不收剑，鼠标和回车各一次。八简满手另测 16/16 处上浮 56px。另有[入关抬指专项](choice-pressure.mjs)，与生产实测分开。
- 几何复核只计当前前景的牌桌与剑道弹层、塔前兵形定式、备战换装及剑道入口等可操作控件。按钮重复出现在不同截图时重复计样本，不是全游戏去重控件数。查中心遮挡、短边、外层溢出、牌名与数值是否相叠。基线已有 Chromium 关于图像 `overflow: visible` 的提示，保留在 `warnings`，它不是 Vite 大块警告。
- 第一轮 `SwordDeck-Cc-GNhcI.js` SHA-256 `2b0047867fd08d802b1f80284966e75830d607d9fcb3a4a1b2ae89cb6b0dc486`。终轮 `SwordDeck-DHEiBCYP.js` SHA-256 `f1e32d5a2e5a0750395372c0e9c2a7165f8dc3766a6370992b2827624217fef7`。额外负例均由真实候选产物触发，未套用到父版。

## 怎样复跑

在仓库根目录，先用原锁安装、构建。可直接指定本机 Chromium 的绝对路径给 `CHROME`；下例为 Linux x64 的临时工具安装，不改项目清单或锁。浏览器须有中文字体。

```sh
npm ci
npm run build
aux="$(mktemp -d)"
npm install --prefix "$aux" --no-save --package-lock=false playwright@1.62.1 @sparticuz/chromium@143.0.4
export PW_PATH="$aux/node_modules/playwright"
export CHROME="$(cd "$aux" && node --input-type=module -e 'import c from "@sparticuz/chromium"; console.log(await c.executablePath())')"
node docs/development/V8-10/browser.mjs landing
node docs/development/V8-10/browser.mjs final
```

默认用 `dist/`，可用 `V8_DIST` 指向另一份同源构建。命令自启停回环预览；证据随每次运行新建在开头打印的临时目录，断言错误非零退出，不回写仓库。基线可在另一工作树构建固定父 SHA，再在这里运行 `V8_DIST=/absolute/path/to/baseline/dist node docs/development/V8-10/browser.mjs baseline`；基线只观察旧问题，不要求它通过修后断言。`round1` 用于首轮候选的双点路径；今天对修后版重跑该模式不会还原历史界面。历史两轮以留存的截图与报告为准。脚本在第二轮增加了取景和逐步核验，重跑并不会复刻旧报告的手势、读档和截图总数。
