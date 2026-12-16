# 隔溪一瞬 · 两轮实玩

本页只记浏览器里能复核的事。五种兵形的多种子分布见 [平衡审计](BALANCE_AUDIT.md)，规则与存档边界见 [设计](DESIGN.md)。两轮都从生产首页实进藏剑阁，不是给剧场、手牌和地图各挂一个样板页。

| 实测 | 输入动作 | 存档读取次数 | 可见控件中心命中 | 最小边长（像素） | 主流程截图 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 首轮 · 1280×800 | 171 | 89 | 182 / 182 | 44 | 25 |
| 首轮 · 390×844 | 131 | 90 | 182 / 182 | 44 | 25 |
| 二轮 · 1280×800 | 176 | 90 | 188 / 188 | 44 | 26 |
| 二轮 · 390×844 | 136 | 91 | 188 / 188 | 44 | 26 |

两轮主流程均无页面错误、控制台错误、失败响应或外层页面溢出。桌面常用两次点击，触屏可一次上滑，因此输入次数不同。中心检测按取证帧累加，未把卷轴视窗以外的选项算成命中，也不是不重复的按钮总数。

## 如何复跑

在干净检出根目录，使用 Node 24、原锁文件和仓库外的 Playwright。以下为 Linux x64 实测环境；已有可用 Chromium 时，直接把 `CHROME` 指向它，或安装对应 Playwright 的浏览器后省去该变量。

```sh
npm ci
npm run build
d="$(mktemp -d)"
npm install --prefix "$d" --no-audit --no-fund playwright@1.62.1 @sparticuz/chromium@143.0.4
export PW_PATH="$d/node_modules/playwright"
export CHROME="$(cd "$d" && node -e 'require("@sparticuz/chromium").executablePath().then(console.log)')"
node docs/development/V8-09A/browser.mjs final
node docs/development/V8-09A/hand-pressure.mjs
```

- 主脚本只在 127.0.0.1 的临时端口提供 `dist`（也可指定 `V8_DIST`）；每次打印新的临时证据目录。失败以非零退出；不刷新已存证据，不用已有浏览器或真实档。图像在 CSS 像素尺寸保存，未修图。手机为 390×844、双倍像素、真实触控事件；桌面为 1280×800、鼠标与键盘。
- 主脚本每端从完全空白的 V21 新档起步；仅在新的隔离上下文预置关卡准入材料。五试和浅潭设境界索引 6、剑道四阶、本命木剑、「饮血」剑格；考官另起三阶档、境界索引 4、已有承雷证明，但没有考官证或剑冢进度。检查主卷中的塔层、拓印、手动首通等记录不被写高。附加深冢卷轴检查用五阶档；非剑道回归另用洞天一道。
- 固定日历时刻以重现发牌，动作和逐字阅读采用浏览器真实时序。试题走指定线；实战用平衡审计的读招策略在浏览器外选下一步，靠点击、触摸上划与收剑推进。只读伴生局面核对结果，不在控制台调用应用内部的状态、战斗或结算函数，不注入胜负。战中刷新前将日期推进两秒，重新从藏剑阁选择续局。
- 本次浏览器是 Linux 无头 Chromium 143.0.7499.0；不代表实体手机、Safari 或低端设备的帧率。声景按需请求与交互可核，未作声压或听觉质量校准。图像会随动画取样时刻变化，不以截图字节相同作为复跑条件。

## 还原这一次落剑

- 第一试在 40 伤蓄势前读来剑。手机按住 590 毫秒，松手前检查来剑笺已经浮起。先叩石，敌血 35 → 32，定力 11 → 0，来势 40 → 0；用掉一气又补回，剑气仍为 2，剑匣 1 → 0，手中仍有四简。隔溪一剑收尾。第二试亮满五灯，第三试手上余烬温养成零费招式，第四试易兵，第五试横舟收剑候残灯。五试全部留在伴生记录，主卷考证不变。
- 浅潭沿左径，实战种子 `526097080`。第一手后刷新，同一局重入核对整份战况和原手牌。12 个选择打完两合，破定、点齐五灯，主卷过剑门；从逐鱼、双燕还、横舟三简取逐鱼，剑匣 11 → 12。听完四拍[《松针落在剑背》](screens/final/phone-camp.jpg)，[选同磨一刃](screens/final/phone-choices.jpg)，亲选最后那枚逐鱼。第二关仍须实战，主卷不能因营火而多记一次过关。把新副本的伴生层数擅增一层，界面拒续，主卷仍是一关。
- 寒山第四剑，游龙御剑对丹蜕剑奴，种子 `2750118467`。战前六拍《药针与剑尖》，越两重境，六合共 31 个选择。战后五拍里，考官那句「你没有抢那半息，待他露出空门才落最后一剑。」直接进入复盘；另有「油尽还有灯芯，你把末一口气留给了破势。」写入主卷的是越境两重的考证，非直接升阶。重新打开才亲按「破壁晋阶」，确认剑道三升四，塔层 15、峰值 25、拓印 0、手动首通 5／10／15 均不变。
- 另开深冢，三幕、十五层、四十五处分岔。[手机](screens/final/phone-scroll.jpg)和[桌面](screens/final/desktop-scroll.jpg)都能在画卷内部滚到最末一径，翻卷不改主卷。浏览器只验证深冢展开与滚动，不把它算作十五关实战通关。
- 另测非剑道的洞天封闭考官仍起动作画布，剑道牌桌没有挂载。生产首页至剑道修习未取牌桌脚本或样式，点「破局」后才取两份分包。页面、控制台错误与失败请求单独收集；浏览器对替换元素 `overflow: visible` 的提示在原版检查也出现，保留原文，不等同构建分块告警。
- [八简压力记录](hand-pressure.json) 是补充的独立组件测试，不是玩家流程得来的手牌。它把长名精炼牌放进满手，并打开所有辅助动作。两端共 18 幅检测状态，逐张共 16 次举牌，均升 56.00 像素，最小点按边长 44 像素；牌名与数值行最近间距手机 9.08、桌面 3.15 像素，中心误遮、手牌额外横宽和外层溢出均为零。

## 首轮发现 → 二轮复测

| 亲手遇到的阻力 | 修改与复核 |
| --- | --- |
| 手机「剑道修习」的三项入口各占两行以上，按钮有的靠左，有的跟在题名后。 | 三个主入口各给一枚金边，动作与余下三项统一排在右手边；弹层顶沿从约 215 移到 345 像素，少遮住约 130 像素的阁中景。 |
| 桌面看清来剑后按一次 Escape，内页与整局同时退出，退到了剑道修习。 | 外层只处理自己的取消事件。第一轮留下[意外退出画面](screens/round1/desktop-escape.jpg)，随后用关闭钮完成首轮；二轮必须由 Escape 返回原局，局面与手牌不变。 |
| 手机点「叩石」时，牌面原本在扇形弧线上，选中后却按同一基线起算；第二张实测升 56.7 像素，边缘牌更偏。 | 选中保留原下沉量，中心相对抬升 56 像素。横拖松手不误出；同位再点与一笔上划各只出一招。 |
| 破定金字压着亮月，手机尤其难辨；原来的「收势」也未说清眼前四十伤究竟还在不在。 | 压低破定时的月纹亮度，让金字清楚落在墨底；来势直接说明伤害已归零，核实返气与抽牌。 |
| 桌面「百炼破劫斩」的「斩」和「伤 21／削定 18」重合，手机牌面下沿也太紧。 | 给长招式单独留排字区，牌名与效果数值分开；二轮逐张量牌名下沿到数值上沿的间距。 |
| 首关还没落下一枚足迹，却让人「循金线」；通关抓牌时也看不出取与不取的得失。 | 首关直接告诉玩家任选一径，再用沿途金线引路。气血不满时交代取简与空手的实得回复；本轮首战满血，抓牌处实见了分开的招式数值。 |
| 古剑冢后相已证但敌方还有 18 点气血，原提示「亲手收剑」和结束本回合的金钮同名。 | 指令改为亲手落最后一剑，把取证要求与当前能否出招分开说明。 |
| 390 宽的营火上一行硬塞六个简名，「隔溪一剑」越出右边缘，「万壑归龙」挤进「逐鱼」。 | 以实际文字宽度换行，长剑匣可局部滚动。复测选择最后一简，确认洗练进组而非跳过守关人。 |

首轮脚本曾在末字将显时抢点，漏记营火第二拍。改为逐句等字自然显齐，再按「下一句」，最后等抉择自行浮出；没有以跳过演出来冒充读完。首轮是当时的构建记录，不是提供一个开关复原已经修好的旧界面。

### 手机上划后接「收剑」的额外排查

二轮保留了两个**未计通过**的手机现场。[第二合](screens/preflight/phone-turn-2.jpg)等候 3 秒超时；将伴生记录改为每 50 毫秒观察一次，放宽到与其他步骤一致的 24 秒后，[第四合](screens/preflight/phone-turn-4.jpg)仍发生一次「收剑」后未见落笔的情况。没有补点或在半局上续跑。

- 在同一生产包另开两次第四剑，记录按下、抬起与点击事件；两局各 31 步，十次收剑都命中已启用的按钮并产生可信点击，最快距上划松手 122 毫秒。未捕获原失败时的事件链，不能断定是哪一层丢了输入。
- 独立无游戏脚本的双按钮页也能观察到类似现象。高速上划后立即轻点，50 次中 5 次在 400 毫秒内未见点击；将滑动分为四步、每步 30 毫秒，末步停 40 毫秒，松手后隔 450 毫秒再按 40 毫秒，12 次均有点击。两个条件不同，这不是手机丢触率，也不证明某个时长是必要阈值。
- [补充记录](browser-input.json)与主流程分开。最终在原生产包从两个空白上下文完整重跑，手机仅在按「收剑」前留 450 毫秒松指间隔；没有更改游戏响应时间，也没有加自动重试。其余上划仍直接发出。每个输入都要有相应落笔；本次两端过关，极快连续操作仍需在实体机专项复核。

## 取证路径

按「剑道修习 → 破局／探潭／试剑」择一路。每张图取自实际 Chromium 视口，未拼贴、没有手画状态。首轮对应 [browser-round1.json](browser-round1.json)，二轮对应 [browser-final.json](browser-final.json)，两份文件以 `profiles[].screens[].name` 和 `sha256` 逐张索引。两轮同名截图可逐一对照；首轮另附退局失败现场，二轮增查深冢卷轴。

| 片段 | 390 × 844 | 1280 × 800 |
| --- | --- | --- |
| 入阁选席 | [初](screens/round1/phone-entry.jpg) → [终](screens/final/phone-entry.jpg) | [初](screens/round1/desktop-entry.jpg) → [终](screens/final/desktop-entry.jpg) |
| 读简与拇指留白 | [初](screens/round1/phone-raised.jpg) → [终](screens/final/phone-raised.jpg) | [初](screens/round1/desktop-raised.jpg) → [终](screens/final/desktop-raised.jpg) |
| 叩石破定 | [初](screens/round1/phone-break.jpg) → [终](screens/final/phone-break.jpg) | [初](screens/round1/desktop-break.jpg) → [终](screens/final/desktop-break.jpg) |
| 温养余烬 | [初](screens/round1/phone-tempered.jpg) → [终](screens/final/phone-tempered.jpg) | [初](screens/round1/desktop-tempered.jpg) → [终](screens/final/desktop-tempered.jpg) |
| 沉潭六关 | [初](screens/round1/phone-route.jpg) → [终](screens/final/phone-route.jpg) | [初](screens/round1/desktop-route.jpg) → [终](screens/final/desktop-route.jpg) |
| 剑门五灯 | [初](screens/round1/phone-tomb-lights.jpg) → [终](screens/final/phone-tomb-lights.jpg) | [初](screens/round1/desktop-tomb-lights.jpg) → [终](screens/final/desktop-tomb-lights.jpg) |
| 三简择一 | [初](screens/round1/phone-reward.jpg) → [终](screens/final/phone-reward.jpg) | [初](screens/round1/desktop-reward.jpg) → [终](screens/final/desktop-reward.jpg) |
| 营火磨剑 | [初](screens/round1/phone-camp-select.jpg) → [终](screens/final/phone-camp-select.jpg) | [初](screens/round1/desktop-camp-select.jpg) → [终](screens/final/desktop-camp-select.jpg) |
| 寒山战前 | [初](screens/round1/phone-before.jpg) → [终](screens/final/phone-before.jpg) | [初](screens/round1/desktop-before.jpg) → [终](screens/final/desktop-before.jpg) |
| 初胜评语 | [初](screens/round1/phone-after.jpg) → [终](screens/final/phone-after.jpg) | [初](screens/round1/desktop-after.jpg) → [终](screens/final/desktop-after.jpg) |
| 剑评复盘 | [初](screens/round1/phone-diagnosis.jpg) → [终](screens/final/phone-diagnosis.jpg) | [初](screens/round1/desktop-diagnosis.jpg) → [终](screens/final/desktop-diagnosis.jpg) |
