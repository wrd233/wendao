# 万物有灵 · 三处修行

2026-12-12 ｜ 开发分支 `feat/sect-rts-mvp` ｜ 同步基线 `466a4f8`

延续[仙途有相](PHASE_3A_REVIEW.md)的修士和仙山。3B 把手动炼丹的时机、星宫投入和经络状态放回场景中。渡劫演出、飞升、轮回与传记仍留在 3C。

## 本地试玩

Node 24，在项目根目录运行。已安装依赖可跳过 npm ci。打开[本机生产预览](http://127.0.0.1:5215/)。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run build -- --outDir /tmp/spirit3/dist
npm run preview -- --outDir /tmp/spirit3/dist --host 127.0.0.1 --port 5215 --strictPort
```

新档点山上的修士吐纳，跟任务签进入经脉，点灵海穴或按「冲开」，再去闯塔。想直接看三处场景，可用[独立试玩档生成器](../../scripts/spirit-preview.mjs)。在另一个终端执行下面一行，**只在独立无痕窗口**的「存档与设置」粘贴，选择「导入并替换当前进度」。导入会覆盖当前窗口的进度。试玩码自生成时起计算离线时间。

```sh
node scripts/spirit-preview.mjs mid | pbcopy
```

| 参数 | 初始条件 | 试玩建议 |
|---|---|---|
| mid | 元婴，50 青灵草，35 悟道点，3 万灵气，关闭续炉 | 从游历山门入丹房，武火手压。星盘点一炁开天，再进剑道点分光化影。经脉从百会反查灵海穴。 |
| high | 大乘，三道三阶，96 点经引擎分配，留存「一剑」方案，青莲地心火，灵纹五级 | 对照各宫亮线，比较方案，切奇经八脉和大周天路线，检查战备与异火。 |
| poor | 元婴，零悟道点，无青灵草 | 看星印缺口，从丹房去灵田再返回。灵气会自动恢复。 |
| auto | 元婴，开启续炉与前世道忆 | 进入经脉检查小周天，等文火温炉或转手炼。 |

四档使用游戏自身的序列化和解码，默认静音、自由修行，跳过已开放场景的首访。境界、库存、道阶、前置经历为合成条件，不代表自然成长。

## 同档同视口

左列为同步后本地开发版本，右列为生产预览。均用元婴配置、减少动态效果，时间差会影响资源读数。原尺寸可点击查看。

| 场景 | 之前 | 3B |
|---|---|---|
| 丹房 · 390 × 844 | ![原版](phase-3b/pre390brew.webp) | ![现版](phase-3b/mid390brew.webp) |
| 丹房 · 1280 × 800 | ![原版](phase-3b/pre1280brew.webp) | ![现版](phase-3b/mid1280brew.webp) |
| 星盘 · 390 × 844 | ![原版](phase-3b/pre390stars.webp) | ![现版](phase-3b/mid390stars.webp) |
| 星盘 · 1280 × 800 | ![原版](phase-3b/pre1280stars.webp) | ![现版](phase-3b/mid1280stars.webp) |
| 经脉 · 390 × 844 | ![原版](phase-3b/pre390pulse.webp) | ![现版](phase-3b/mid390pulse.webp) |
| 经脉 · 1280 × 800 | ![原版](phase-3b/pre1280pulse.webp) | ![现版](phase-3b/mid1280pulse.webp) |

## 操作实录

同一段操作按先后截取关键帧。炉火与星路分别保留窗口和点亮的瞬间，经脉保留连冲的阶段。截图未拼贴控件，动效时点受采样延迟影响。

| 武火升温 | 可压炉 | 已入玉瓶 |
|---|---|---|
| ![火](phase-3b/mid390fire.webp) | ![金](phase-3b/mid390gold.webp) | ![成](phase-3b/mid390result.webp) |

| 百脉筑基点亮 | 星光沿路传递 | 显出下一星 |
|---|---|---|
| ![起](phase-3b/mid390path1.webp) | ![承](phase-3b/mid390path2.webp) | ![定](phase-3b/mid390path3.webp) |

| 丹田吐纳 | 三穴贯通 | 小周天闭合 |
|---|---|---|
| ![吸](phase-3b/mid390inhale.webp) | ![通](phase-3b/mid390half.webp) | ![合](phase-3b/mid390cycle.webp) |

| 霜铃花与青灵草 | 异变丹劫 | 上品入瓶 | 切回「一剑」 |
|---|---|---|---|
| ![试药](phase-3b/high390trial.webp) | ![压炉](phase-3b/high390trialGold.webp) | ![成丹](phase-3b/high390trialDone.webp) | ![一剑](phase-3b/high390loaded.webp) |

### 新档与长期修行

| 灵气不足 | 主线定位 | 回车冲穴 | 接续闯塔 |
|---|---|---|---|
| ![不足](phase-3b/new390poor.webp) | ![指引](phase-3b/new390guide.webp) | ![灵海](phase-3b/new390open.webp) | ![备战](phase-3b/new390tower.webp) |

| 大乘丹房 | 星宫全景 | 剑道双轨 | 任督大周天 |
|---|---|---|---|
| ![丹房](phase-3b/high390brew.webp) | ![星路](phase-3b/high390stars.webp) | ![剑](phase-3b/high390apex.webp) | ![脉](phase-3b/high390great.webp) |
| ![桌面](phase-3b/high1280brew.webp) | ![桌面](phase-3b/high1280stars.webp) | ![桌面](phase-3b/high1280apex.webp) | ![桌面](phase-3b/high1280great.webp) |

| 缺药 | 从洞府返回 | 温炉 | 出关账本 |
|---|---|---|---|
| ![缺](phase-3b/poor390empty.webp) | ![回](phase-3b/poor390cave.webp) | ![温](phase-3b/mid390warm.webp) | ![账](phase-3b/auto390offline.webp) |

| 悟道点不足 | 洗点预览 | 方案比较 | 小屏全景 |
|---|---|---|---|
| ![不足](phase-3b/poor390nopoints.webp) | ![洗](phase-3b/mid390reset.webp) | ![比较](phase-3b/mid390compare.webp) | ![320](phase-3b/high320stars.webp) |

[文火读档续炼](phase-3b/mid1280resume.webp) · [自然开盖](phase-3b/mid1280normal.webp) · [横屏丹房](phase-3b/high844brew.webp) · [横屏经脉](phase-3b/high844pulse.webp) · [星宿](phase-3b/high1280constellation.webp) · [星孔](phase-3b/high390cores.webp) · [行气路线](phase-3b/high390routes.webp)

## 设计与替换约束

- **丹房看火。** [炉身](../../src/components/visuals/BronzeFurnace.tsx)的双龙、云鹤、兽足与圆窗共用中轴。炉膛中心在原画宽度 50%、高度 52%。替换时同时校准火焰裁切、真实按钮与时间弧。文火长焰缓起，武火短促，异火取本炉快照，金窗优先。外弧走时间，刻度按普通炉温或丹劫时间区间分别判定。神识不足可见，提前压炉与炉温达 74 的手压品级有区别。材料、双丹基础概率、丹毒和分身代管在炉务及丹方展开。成丹直接入库，没有新设领取步骤。
- **星盘看路。** [星图](../../src/components/visuals/StarChart.tsx)预计算横竖坐标及七宫缩图，缩图复用真实点亮关系。主干横贯天河，竖屏从下向上，旁列七宫。空环待悟、金心可学、亮星已入、菱形为关键星、斜杠为封缄。虚线显示未通联系，是否须满足全部、任选其一、跨宫投入或能否越线以详情为准。小屏密集分支局部滚动，保留当前宫、选择与同页详情下的视口。洗点显示执行后的余额，方案对照点数、节点增减、星宿、星核与派生属性。涉及具体触发规则时继续查星印全文。
- **经脉看流。** [内视图](../../src/components/panels/MeridianPanel.tsx)延续背影和红发带，金丹后添莲瓣，炼虚后展为九瓣。丹田在宽 50%、高 74%，正经和奇经单独排位。虚线与横闩表示未通，双圈表示可冲，亮线上的白光沿父穴流向子穴。整周闭合后保留回流。气海可直接吐纳，选中穴位后再点可冲开。「先通」反查至最早缺失的父穴。「经脉 · 行气」切图与选路，「细看」查前置、战力与聚气。自动冲穴遵循前世道忆或仙源天赋，保留命门和进阶穴位的主动选择。
- **共用习惯。** 沿用 SceneFrame、InkSheet、原有背包、归山、来源返回与引路。场景短淡入不阻塞输入，背景和实际对象分层。仅当前场景挂载图形，CSS 动画和 SVG 不做逐帧 React 写入。减少动态时保留光色、线型、读数和结果。切走卸载观察器和计时器。没有修改存档版本、经济、离线或战斗引擎。

## 原画制作

使用 OpenAI 内置 image_gen 生成原创原画，透明炉身与三个空间分别输出，使用 cwebp 质量 87 编码。[运行资产](../../public/art/spirit/)合计 1,247,608 字节。炉身与灵体各 1254 × 1254，丹房和星河各 1586 × 992。单场景按宽 × 高 × 4 估算完整解码约 6–12 MiB，未计浏览器缓存、图层和显存副本。炉火、蒸气、反光、金窗、星印、星轨、经络和行气为[程序绘制](../../src/styles/spirit.css)。生产环境无需生成工具。

<details><summary>制图提示词原文，四张均使用下列共同开头</summary>

Original premium xianxia game art. Chinese ink wash and mineral pigments, painterly realism, delicate gongbi brushwork, atmospheric chiaroscuro, no text, no UI, no border.

- **ding** Square transparent background. Single isolated ancient Chinese Taoist elixir furnace, perfectly centered frontal view, iconic very large squat spherical dark bronze belly with inset round dark fire aperture at center, exquisite aged gold inlaid relief of curling clouds and cranes, small perforations, two raised sculptural dragon handles, pierced mountain-shaped lidded top with finial, three separated beast feet. Dramatic warm amber rim highlights from below and cool jade patina, unlit interior, no fire, no smoke, no backdrop, no ground. Entire silhouette fits with 5% margin.
- **hall** Wide 16:10 panoramic interior of a Daoist apothecary in a mountain cave at dusk. Warm lanterns, wooden cabinets of tiny ceramic medicine jars, drying herbs in rafters, pale cool misty mountains through a large central round moon window with lattice edges. Dark empty central space for an object to be added later. Foreground lower third empty flat dark worn stone dais with subtle warm reflections, no furnace, no people.
- **sky** Wide 16:10 vast dark starry night sky over a tiny jagged Chinese mountain horizon in bottom tenth, ancient observatory pagoda far bottom left. Silver and violet billowing milky way sweeping diagonally like splashed ink, luminous gold flecks, tiny faint stars, immense depth, central negative space in deep midnight indigo. No large stars, no moon, no lines or diagrams.
- **soul** Square composition, perfectly centered symmetrical back view full body of one seated meditating adult Daoist cultivator in lotus posture, ethereal translucent dark teal flowing robes made of mist, intricate very fine luminous pale jade and gold silk strands following folds like energy currents, long black hair in high topknot with red ribbon flowing to left. Crown near 7% from top, crossed legs base at 90%, broad sleeves reach left and right edges. Serene silhouette outlined by turquoise backlight. Near black deep teal void background fading to pure black at all edges, subtle ripples of water beneath him. No circles or symbols.

</details>

## 验收记录与边界

macOS、Homebrew Node 24.19.0、无头 Chromium，独立上下文。开发阶段在 5213 记录基线，生产预览用 5215。没有使用玩家存档。下述截图来自同一轮生产验收的多次构建，期间继续修正了竖屏居中与末端星印间距。

**空存储实玩。** 点修士，再键盘吐纳，主线直达灵海穴，回车消耗 140 灵气并点亮连线，随后点击闯塔进入锁妖塔备战。另开新档直接进经脉测灵气不足与吐纳。没有从零挂机至元婴。

**合成档内真实操作。**

- 丹房通过丹方搜索聚气丹，选方、武火开炉、金窗压炉。50 青灵草先扣两份，手压得两枚上品，续炉再扣两份，温炉转手炼后仍余 46。神识消耗与自然回复同时发生。另一次文火中途刷新，回到炉中还有 4 秒，自然开盖得到 1 枚普通聚气丹。无药时跳灵田再返回。减少动态和静音下用键盘开炉、等到金窗、回车压炉，[静态火候](phase-3b/mid390stillGold.webp)仍有文字与刻度。
- 大乘档青莲在炉，选霜铃花和青灵草试药，在进度 51% 至 68% 之间亲压，得到上品霜华涤脉丹两枚，重开丹方簿可见霜华涤脉丹。随后取消覆盖旧方案，比较再切换到「一剑」，主干八重、剑道二十二重，悟道点余 57。
- 星盘先查百脉筑基，前置未通，从详情回到一炁开天。依次点亮两枚主干和剑道分光化影，35 点余 32。分光化影预览能同时看见飞剑数量增加和攻速变化。保存、免费洗点、比较再切回，刷新检查三枚各一重，余 32 点。Esc 退出星印后焦点归还。大乘另查双轨封缄、终极星印、星宿与星孔。
- 经脉从百会反查，点「先通」找到灵海穴，连冲七处至小周天，最后一处消耗 1280，归山刷新仍保留气海与七处记录。大乘切剑脉行气、奇经八脉并将灵纹 5 → 6，主脉显示 +138，辅脉各 +41。
- 独立自动档将离开时点回拨一小时，读取正式闭关结算。该次账本悟道点 +2，聚气丹 +27，丹房复核玉瓶 27，已缺药停炉，命门仍待亲开。随机双丹会改变实际数量。未把离线模拟视为一小时持续在线实测。

**多端检查。** 320 × 568、390 × 844、768 × 1024、844 × 390、1280 × 800。小屏和横屏保留局部滚动。复测主干、七宫、辅星和融合时，将目标滚入可视区后用 elementFromPoint 检查中心命中，并比较同图标签矩形。修复了炉心和穴位定位漂移、候火时禁用底色遮焰、主线奖励遮住冲穴按钮、小屏主干起点裁切和末端重叠。短横屏星宫须上下移动，手机顶栏的星域可横滑。测试中未见应用控制台错误。

**性能抽样。** 390 × 844 正常动效，元婴档依次进丹房、星盘、经脉，各停 10 秒后归山，走两遍。丹房含开炉，另两处观察静置。按 requestAnimationFrame 回调间隔取 P95，资源按 Resource Timing 记录。仅统计 3B 图片，不含原有仙山、脚本和字体。

| 场景 | 首次新增传输 | 第一轮采样数 / P95 | 第二轮采样数 / P95 |
|---|---|---|---|
| 丹房 | 800,816 B | 644 / 27.2 ms | 598 / 27.2 ms |
| 星盘 | 185,894 B | 678 / 27.1 ms | 657 / 27.1 ms |
| 经脉 | 262,098 B | 615 / 27.2 ms | 610 / 27.2 ms |

第二轮仅增加炉身 300 B 缓存校验。星盘 DOM 节点抽样约 560 个，七宫缩图包含独立星点与线段。用浏览器生命周期控制冻结约 3.2 秒，恢复后再次进入星盘成功。此样本不能推断真机帧率、显存峰值或多日挂机的内存稳定性。

**工程检查。** npm run typecheck、npm run test（55 文件，449 项）、npm run build 和差异空白检查通过。[本轮测试](../../src/engine/spiritScenes.test.ts)用相同随机输入比较逐秒温炉与十分钟闭关，验证读档转手炼、自动冲穴边界、洗点和方案恢复。原有测试继续覆盖三种火力、神识不足、重复压炉、星核前置、融合与离线结算。入口包约 1060 kB，gzip 约 372 kB，Vite 大包提醒仍在。

**留待真人与设备。** 需要在 iOS Safari 与低端安卓验证指腹遮挡、低帧率下压炉、系统回收与耗电。听感、辨识七宫的学习成本和多日疲劳仍需玩家反馈。其余隐藏丹方、异火组合、每一项天赋和跨世成长没有逐项手玩到终局。
