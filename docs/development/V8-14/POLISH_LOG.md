# V8-14 · 实玩与精修

**先看一组对比：** [原版战场](screens/baseline/phone-battle.jpg) → [打磨后战场](screens/final/phone-battle.jpg) → [点开破定](screens/final/phone-posture-tip.jpg)。把“打空即破防，后续增伤”“本合费用”“轻点预演”等常驻讲义收起来。平时只读来势与牌，手指或鼠标去问时，才给一句解释。

## 三组真实画面

在干净的 Chromium 浏览器上下文，用设置页导入隔离合成 V21，走仙山 → 藏剑阁 → 问剑。分别以 1280×800 鼠标/键盘和 390×844 触控（DPR 2）跑生产包。截图取原生浏览器画面，按 CSS 像素输出 JPEG；用系统的减少动态效果设置验证静态分支，捕捉普通演出时不暂停、调慢或改写帧。

| 记录 | 对象 | 画面 |
| --- | --- | --- |
| [原版](browser-baseline.json) | 固定基点 `ca59c5ebdbf51c250d07572d20b1ef82446f04e3`，不计入精修两轮 | [桌面](screens/baseline/desktop-entry.jpg) · [手机](screens/baseline/phone-entry.jpg)，共 8 张 |
| [第一轮](browser-round1.json) | `SwordDeck-BpSuvGbh.js`，五个场景各双端走完 | [62 张](screens/round1/)，379 次输入，444/444 个可见控件中心可命中，仍有 2 个桌面小热区 |
| [第二轮](browser-final.json) | `SwordDeck-C6yVzsE3.js`，同场景，追加连击与退出压力 | [62 张](screens/final/)，391 次输入，444/444 个中心可命中，最短边 44 px |

第二轮 54 个布局采样点（含不重复存图的检查点）、28 个亮框采样、20 张演出中途帧。启用且可见的按钮、选择器等按中心实测；局部可滚动区域外的控件与教程刻意封住的背景不计入分母。双端无外层溢出、无控制台错误或异常响应。原版、首轮、终版均有 Chromium 关于媒体元素 `overflow:visible` 的既有警告，报告保留原文；它不是生产分包告警。

## 第一轮看到了什么，第二轮改了什么

1. **末剑没落完就换景。** 陆青松最后 34 血归零，第一轮桌面卸载前血条主层/残影还剩 40.30 / 279.91 px，手机 6.10 / 133.75 px，数字虽已归零，画面没追上。先仅加长末拍，压力预检仍残留 10.43 / 1.38 px。改为等收官量条完成再给两次真实绘制机会，不拖慢每一剑。终版两端读到 主层、残影、数字均为 0，然后才进[三选一](screens/final/phone-draft.jpg)。
2. **亮框准，手指却要追着提示跑。** 手机举牌后，气泡底边离「横舟」「叩石」亮框上缘分别 179.34 / 182.84 px。短句贴牌，兼顾斜角费用与数值，复量 16 / 16 px。桌面认牌库的气泡横向中心偏差由 285.64 收至 0 px，箭头不再指向手牌。手机读牌库留出 81.34 px，不盖住手牌文字。见 [横舟前](screens/round1/phone-select-guard.jpg) / [后](screens/final/phone-select-guard.jpg)、[叩石前](screens/round1/phone-select-sunder.jpg) / [后](screens/final/phone-select-sunder.jpg)、[牌堆前](screens/round1/desktop-look-piles.jpg) / [后](screens/final/desktop-look-piles.jpg)。
3. **第一张飞简还在掌边，下一拍已到。** 第一轮雅韵「横舟」三次抽样的中心都停在 (566.59, 545.44)，逼近击中时才跳帧。调整起速和图层，让真正移动的是副本，原按钮仍守住按压位置；每拍到达画面再启动下一拍的等待，不让繁忙帧吞并后续动作。[飞牌前](screens/round1/desktop-flying.jpg) / [后](screens/final/desktop-flying.jpg)；[护盾前](screens/round1/phone-shield.jpg) / [后](screens/final/phone-shield.jpg)。
4. **行装看起来贴在入口上。** 高阶档行装遮住引语，背后主卡仍像可点。二层对话框单独压暗，收起还焦；主屏仍只留一张主卡和切换签。[前](screens/round1/phone-loadout.jpg) / [后](screens/final/phone-loadout.jpg)。桌面剑评「蓄力」「金简」原本仅 36 × 38.64 px，实测最短边由 36 升至 44 px。[前](screens/round1/desktop-first-win.jpg) / [后](screens/final/desktop-first-win.jpg)。
5. **第一次收剑后连续再点，不能跨合重复结算。** 第一轮三击耗时 63 / 193 ms，都只有一次收剑；中间包在负载下，手机三次触摸总历时 458 ms，越过原先只从第一次算起的护窗，出现第二次收剑。仅加静默窗仍不够：一次桌面连点的第二次释放恰逢旧手收势（249 ms），按钮在计时前就截掉它，第 473 ms 的第三次被当成新合操作。手机另在第 302 / 550 ms 复现。改为核对旧手的同次按压、按钮边界与移动量，此时只能收束和续护，不能提交新动作。现在同一已结状态下的快速重复释放会把保护延后 320 ms，仍在演出时也受保护；打出新牌不受旧动作限制。终验主动拉长间隔再连点，桌面/手机释放时刻分别 0、209、421 / 0、374、619 ms，两边都仅追加一条收剑。反向试验：刷新续局后打牌，桌面 60 ms、手机 93 ms 紧跟收剑，各保留一次出牌和一次收剑，结果与同序真实结算一致。

## 可核对的实玩路径

- 从[初临](screens/final/phone-entry.jpg)进入，依次辨[敌情](screens/final/phone-look-enemy.jpg)、[己身](screens/final/phone-look-player.jpg)、[剑气](screens/final/phone-look-energy.jpg)、[牌堆](screens/final/phone-look-piles.jpg)。遮罩外试点收剑没有推进；逐步核对遮罩开孔、亮框、工具区、数值和上浮牌面。双端亮框相对真实目标并集四边留量 4 px。桌面还只用 Tab / Enter 走完全段，Esc 退到原局，再两次重入退出，未关闭外层牌桌。
- 横舟护 12，探溪将对手从 43 / 13 打到 37 / 8；[来剑被挡下 10](screens/final/desktop-guarded.jpg)。次合叩石削尽 8 定力，[打断 18 伤蓄力](screens/final/phone-broken.jpg)，隔溪一剑收去余下 34 血。我方 80 血未损。取拨云鳞，牌库 11 → 12，佩上[分水佩](screens/final/phone-relic.jpg)，护盾 7 → 9；另一遍不取，仍 11 张，横舟 9 → 11。切过[营火、剑卫、精英](screens/final/phone-route.jpg)，逐个读回选中状态。
- 实战打出零费折云分影：我方 85 血、盾 4；对手 60 / 20 → 58 / 17。故意不打断，捕捉[亮意图](screens/final/desktop-intent.jpg) → [前冲](screens/final/desktop-lunge.jpg) → [挡 4 失 24](screens/final/phone-wounded.jpg) → [扇形发牌](screens/final/desktop-deal.jpg)。旧手 4 张弃去，新手 5 张的动画延时为 0 / 44 / 88 / 132 / 176 ms。三种画质对同种子首招的完整战局摘要均为 `d69510024e09eae42d7f0d04aaffdd11ddb845c857827937a74fe59dd9f65379`，与原引擎逐项比对。[极静](screens/final/phone-still.jpg)和系统减动分开验证，不拿静态截图冒充演出。
- 实战中途点[重温](screens/final/desktop-chapters.jpg)进入两合再中退，另从组牌或从头练到完成再返回。六次对照覆盖新演练、局中半途、局中完成各双端：V21 主档、真实旅程和其他本地键的前后指纹完全一致。完成只写 `wendao:sword-deck:intro:v1`；战斗中速度、见过引语等为不同的本机偏好。并未把真实游戏的自然挂机计时关掉。
- 另以剑道四阶、已过 5 关的隔离输入开战，生产页面真实过第六关，不直写胜利。种子 1312689240，4 合 21 张牌，含收剑共 24 个动作，逐步核对并回读 V21 变为 6。看[浅潭初捷三句](screens/final/phone-first-win.jpg) → [第二阶](screens/final/phone-second-gate.jpg) → [器魂提示](screens/final/phone-arts-cross.jpg)。另一隔离档剑道七阶已通浅潭，进入[深门](screens/final/phone-deep.jpg)，主推 15 关，抽屉内五兵形逐个选中，进战[提示易兵、器魂、补势](screens/final/phone-arts-advanced.jpg)，实际换兵，刷新恢复不重弹。提示观测为 5.138–5.236 秒。四阶有资格的器魂先开，五阶有不同副兵形才易兵，七阶才可补势。没有把界面披露当作直接授予。另附[中间构建的 4 / 5 / 7 阶交叉观察](browser-entry-extra.json)，不计入终版统计。

### 量条和时间怎么量

浏览器在每次真实点击或上滑前插入观察器，记录属性切换、逐帧主层与残影实际显示宽度、数字、飞牌坐标、墨效和出牌顺序。下表均为终版实测值；宽度为两层最大差（CSS px），时间从第一拍变化算到空闲（ms）。常速取实战折云分影，疾剑取次合第一张合法牌，两者不是同张牌跑分。拍长设定与具体计算见[演出审计](ANIMATION_AND_FLOW_AUDIT.md)。

| 视口 | 横舟加盾 | 探溪扣血 | 探溪削定 | 受创扣血 | 常速 / 疾剑 | 收剑到发牌 / 完成 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 桌面 | 197.61 | 45.93 | 126.61 | 83.91 | 418 / 196 | 589 / 920 |
| 手机 | 94.96 | 22.08 | 60.86 | 38.76 | 514 / 181 | 659 / 984 |

普通出牌设定为 132 + 208 ms，收剑起手到发牌前 150 + 120 + 205 ms；疾剑各自取约 0.45 倍。实时绘制、双端并跑、截图和机器负载会带来偏差；没有把设定的毫秒数写作性能实测。实测含抓图时常速两端均高于建议 360 ms，手机收剑至发牌也超过 600 ms，不能据此宣称达到无负载设备的耗时目标。每张动态帧的 `trigger` 为发起抓拍时的阶段，`after` 为收到截图后再读的阶段，短拍可能正好跨界；以完整阶段轨迹和像素对照判断，不用文件名推算精确命中时刻。

按住旧牌跨合、按住旧收剑跨合、按住切画质与混用键鼠/触控另见 [5 组独立触摸记录](held-touch.json)。

## 如何复查

在已用原锁安装并生产构建完成的仓库根目录执行。试跑只在独立临时目录写入结果，不自动更新这里的证据。

```sh
node docs/development/V8-14/browser-evidence.mjs

# 环境已有 Playwright / Chromium 时直接设对应路径；否则在仓库外临时安装
P=$(mktemp -d)
npm install --prefix "$P" --no-save --package-lock=false playwright@1.62.1
export PW_PATH="$P/node_modules/playwright"
"$P/node_modules/.bin/playwright" install chromium
node docs/development/V8-14/held-touch.mjs
node docs/development/V8-14/browser.mjs final seal  # 单独复核首合三连收剑
node docs/development/V8-14/browser.mjs final
# 用上条打印的 evidence 目录检查本次新结果
node docs/development/V8-14/browser-evidence.mjs /实测输出目录
```

实测为 Linux x64、Node 24.24.0、Playwright 1.62.1、Chromium 143.0.7499.0（仓库外 `@sparticuz/chromium@143.0.4`，显式 `CHROME` 指向其可执行文件）。可选 `V8_DIST` 指向构建目录。预览只监听回环，拒绝外站；复用上一轮 `V8-13A/browser-profile.mjs` 的新建上下文、V21 合成账号与真实导入路径。固定 Date 为 1798471800000 使挑战种子可复现，帧与计时器走真实时间。读档来自每个上下文自行创建的新档，挂机变化使输入档哈希不必跨运行相等。基点截图和首轮截图各使用当时的生产包，不用终版倒拍替代。

[首次诊断记录](browser-diagnostics.json)保留两类测量纠错和压力失败。初次桌面完整练习跨过全局每 15 秒的存档节点，备份与主档按序变化；脚本还误把弹窗中的内容区当成弹窗本身。正式复测先被动等到自动保存，记录变化字段与时间，再严格比较完整字节，未忽略任何自动备份；改用真实内容区验证弹层。若机器过载导致再次跨点或漏帧，脚本会失败，保留该轮结果再单独复跑。手机为 Chromium 触控模拟；没有实测实体手机、系统能耗、其他浏览器或真实玩家档。
