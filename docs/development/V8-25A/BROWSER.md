# 浏览器复验：从吐纳，到第一次自己打输再回来

这条线不改正式界面。验收分两块：下文登塔、试穿、存盘、断网全部在正式生产构建上；新短练另有一个只用于接口验真的薄宿主，不把该宿主说成已发布的页面。

## 玩家实际做了什么

- 双端各三个独立 V21：用正式 `createInitialState` 和 `serializeSave` 建种子 17、42、73 新档，不预给灵石、经脉、权限或装备，不在操作中写入游戏状态。桌面用鼠标，390×844 用 Chromium 原生触摸。生产首页→点丹田→第一穴→入塔→手中原装按默认托管一路打到第五层→打开两件已入袋的原物，做零掉落的同敌试穿→选择换上/保留/换后撤回→同层再战→取消托管→失利→点重试→回仙山→刷新。另以真正空白上下文测冷启和三档战斗。
- 第 17 档佩戴流莹丝剑；42 查看原物再保留青竹；73 先佩流莹再撤回青竹。检查结果不是按钮颜色，而是操作后的真实原件槽、来源、第五层进账与同层复战、失败、重读均无第二份。两份器物为第四层、第五层各自的原件。组合基点按 8 青灵草/4 腐骨藤核对；独立 24C 旧线的 9/3 **不是**本版预期。普通镇妖碑字段也不是此处的原物收据。
- 赤血参另做正式首胜，而不是拿纯表格作证：从已录像的第 17 档第五层刚换好流莹的同一份原件起步，真正点“离塔暂歇”保住尚未跨过的第六层，亲自进塔并停在第六层的过关画面。首杀前、胜利后、刷新各存照片及主码。若晚至已经试装重战、离塔仍在续行，实际导航来时前沿已到第八层，并非可以回头冒领第六层；检测到的这次失败单列。
- 比较手动分两层：正式界面先保留“关托管、不输入、同敌再次落败”这个诚实反例；25A 短练则从上述第 17 档正式败后的原件，用新一场可信原生结算取得见证。鼠标/手指真实指令经新短练接口处理，与不出招对照；回放回到同一起点，正式原码在入练、练后、退出三处字节不变，迟交的旧正式结果也不能再次领奖。短练的终点不是又一次实际通关；完整败局、容错与获胜结果留给战斗专项。
- 重启测试从金丹合成档开始，**只有第一次**写入起始 V21，依次在 8、7、8、9 小时真正关闭并重开 Chromium 进程，只用各自临时 profile。7 小时另换时区。关闭前以真正的离页事件驱动游戏自己的写盘，不手改时间戳，不在重启间重新灌档。
- 单独追问一个相反的失败：同一页面已经从第八小时付到九，回拨七小时（另行复现：正好回到已用过的八点钟面）再暂停写盘，第十小时能否补领刚过去的一小时？不直接调用 Store，在同一生产文档保留五个真实主码。受控的可见性信号触发原本应用的暂停/恢复监听，末尾另以真实导航核对受信任的离页事件。当前云 Chromium 的返回缓存因 Web Locks 与宿主限制而拒绝复用旧文档，失败日志在证据中；不把控制信号描述为操作系统真切后台。同一次隐藏期间半小时普通写盘→回拨至四分之一小时→重新开到四分之三小时，以及零收益唤醒后再走完整前台一小时，走正式 Store/持久化专审，不计作此处的实机点击。正式界面隐藏会暂停定时写盘，不伪造用户在隐藏页点击。
- 断网先让原生 SW 取得控制并完成同源缓存，再切断网络重载。拒写只拦真实主键，抛系统的 `QuotaExceededError`；不是宣称测满了物理磁盘。拒绝期间主码未变，游戏显示“本地存储暂不可写”；保持故障到实际离页，用正式“读取最新存档”重读。新文档恢复正常存储后重新亲手吐纳、再断网重读，三档/两端同收益。另测同一空盘、同一种子与托管战斗在三档下结算相同；真实 Canvas 背景绘制在受控隐藏信号下约一秒停为零、在恢复可见后继续，另有真实导航隐藏事件佐证。不把它冒称实体手机耗电或系统级切后台。
- 每组默认只读验收。逐次截图包含 CSS 1280×800 或 390×844；连续录像保存原始摄录的 25 fps VP8 WebM（桌面 640×400、手机 194×422；编码器需要偶数宽度），不剪切，录像不是帧精度计时器。运行时间、动画和响应用浏览器实测，不用来估算新玩家理解速度。所有初态、输入、主码和数据均为隔离测试，未用任何账户或既有浏览器资料。

## 两轮挑刺

1. 首次把第五层来源误读为旧镇妖碑的层数。现场实际已有两件原物，而旧字段为零；改用原物 ID、来源、试装前后佩位和真实付款对证。另有一次误会：写盘失败后的恢复不是继续点被遮住的丹田，而是正式导出/重读弹窗。补验重读前旧页的离页写盘仍会被阻止；及早撤掉注入故障会允许那次真实离页写盘，不能拿它当作失败期间已经写成功。
2. 组合基点在回拨的七小时重启写下较小时间戳，第二次八小时真的多收了一小时。第一轮验证守住已付八小时，第九小时仍正常新增；最终净构建再次跑同样的四次关进程。为了识别脚本虚假通过，负对照只把第 73 档手机实拍的 8/4 篡改为旧 9/3，验收器必须指向 `browser.round2.phone.73.fifth.materials`。
3. 只固定游戏种子还不够：原生新档的第一条开场记录会给自己分配当前时间与随机 ID。初次对比发现仅这一条的时间和 ID 不同，仍不把它认作严格同输入。把基准每组第一次真实生成的 V21 原字节按 SHA 封存，候选两轮各自从同一个文件开始。正式核对器跨三轮核验同设备同种子的完整原始 SHA。两种设备的独立原档之间，另逐字段检查：除开场日志自己的时间和 ID 外，所有值（包括日志内容与随机布局）必须相等。第六层定向首胜与短练更直接使用双端完全相同的一份 V21。
4. 早期简化的诊断构建没纳入全部 Tailwind 扫描输入，故不用作任一正式取证轮或体积结论；机器高负荷下的 Renderer 退出和单个五层等待超时也不计通过。保留失败原因，独立重走有问题的设备。不是调整角色能力、改判胜负或删掉困难的种子。

## 证据与复跑

`browser-results.json` 为已接受的精简核对记录。首轮未提交的中间构建可用分卷内 round1/diagnostics/HOW-TO-REBUILD-ROUND1.md 与 37 个增量输入从共同基点独立重建。下载原始证据分卷，解到**同一空目录**。每阶段 `{baseline,round1,round2}/{desktop,phone}-{17,42,73}/` 有一段连续录像、选择与重试前后原图、每镜 V21、输入、相对时间、控件位置与控制台。比如 `round2/phone-73/undo.jpg`、`round2/phone-73/journey.webm`；`round2/desktop-restart/boot-2-8h.v21.json` 是第二次八小时；`round2/phone-practice/record.json` 是触摸短练。发布不是自动刷新期望：无参只读精简数据；给原始目录从数据、录像与照片哈希重新计算并与已接受记录比对。原始复算用外部 ffprobe 读实际视频流、分辨率与时长；可用 FFPROBE 指向已有工具。

在仓库根用原锁、Node 24；浏览器工具可在仓外安装。本轮 Chromium 143.0.7499.0、Playwright 1.57.0。方法：
```sh
# 新机器可在仓外准备工具；生产依赖与原锁不变。
QA="$(mktemp -d)"; npm install --prefix "$QA" playwright@1.57.0
export PLAYWRIGHT_BROWSERS_PATH="$QA/browsers"
"$QA/node_modules/.bin/playwright" install chromium ffmpeg
export PW_PATH="$QA/node_modules/playwright-core"
# 若已有独立 Chromium（本轮 143.0.7499.0），可覆盖 CHROME=/absolute/path/to/chromium。
# 录像使用上面的 Playwright ffmpeg；解包复验另需系统 ffprobe 或设置 FFPROBE=/path/to/ffprobe。
EVIDENCE="$(mktemp -d)"; export V8_EVIDENCE="$EVIDENCE"
# baseline / round1 / round2 须分别指向各自真实生产构建，不能同一份重贴标签；
# 下列示例完成一个阶段。多个命令只在同一静态 dist 上执行。
PHASE=round2
DIST=/absolute/path/to/clean/dist
# 候选两轮原样读取基准输入，连开场日志的本机时间与随机 ID 也保持同一字节。
export V825_BASE_INPUTS="$EVIDENCE/baseline"
node docs/development/V8-25A/browser-runs.mjs "$PHASE" "$DIST" "$EVIDENCE"
node docs/development/V8-25A/browser-restart.mjs "$PHASE" "$DIST" "$EVIDENCE"
node docs/development/V8-25A/browser-same-tab.mjs "$PHASE" "$DIST" "$EVIDENCE"
V825_PAUSE_HOUR=8 node docs/development/V8-25A/browser-same-tab.mjs "$PHASE" "$DIST" "$EVIDENCE"
node docs/development/V8-25A/browser-target.mjs "$PHASE" "$DIST" "$EVIDENCE" "$EVIDENCE/baseline/desktop-17/decision.v21.json"
V8_EVIDENCE="$EVIDENCE/$PHASE/diagnostics" V8_JOBS=1 node docs/development/V8-24A/browser-journey.mjs "$PHASE" "$DIST" power
# 建立基准时省去最后一项；候选传基准冷请求的实测文件。
V8_EVIDENCE="$EVIDENCE/$PHASE/diagnostics" node docs/development/V8-23A/browser-network.mjs "$DIST" "$BASE_NETWORK_JSON"
node docs/development/V8-25A/browser-practice.mjs round2 "$DIST" "$EVIDENCE" "$EVIDENCE/round2/desktop-17/manual-loss.v21.json"
node docs/development/V8-25A/browser-verify.mjs
node docs/development/V8-25A/browser-verify.mjs /absolute/path/to/extracted-delivered-evidence
```
`browser-runs.mjs` 支持只指定待复查的 `V8_SEEDS=42 V8_DEVICES=desktop`，默认两端三档，拒绝覆盖已存在的测试目录。生成一次独立审计时可用 `browser-verify.mjs --capture RAW /outside/new.json`，只有全规则通过才在仓外新文件记录当次输出，不修改已接受期望。`browser-package.py RAW NEW_DIR` 将原始输出分为每份不超过 19 MiB 的独立 ZIP。重新实拍时图像、耗时、影片哈希会变；用 --capture 在仓外核验新实验的行为。旧证据复算才要求影片逐字节匹配。浏览器会保留基点已有的媒体溢出样式提示；禁用 SW 的自然路线也有 Playwright 提示，这些不是页面异常。受控学习场景、设备耗电和真人意愿不作等价声明。

## 三轮实测结果

| 范围 | 新档完整路线 / 鼠标与触摸操作 | 截图 | 真实六层首杀（赤参 / 藤 / 灵石） | 第二次回到八小时：扫荡 / 石 | 已付九后再以同个八点暂停，到十点：扫荡 / 石 |
|:--|:--|--:|:--|:--|:--|
| 组合基点 | 6 / 102 | 146 | +0 / +1 / +90 | 135 / 633 | 135 / 633 |
| 首轮完整构建 | 6 / 102 | 146 | +1 / +1 / +90 | 120 / 571 | 135 / 633 |
| 终轮封存构建 | 6 / 102 | 150 | +1 / +1 / +90 | 120 / 571 | 150 / 695 |

三轮 18 段未剪原始录像，合计 1,645.2 秒（并行场景时长相加，不是人或机器的工时）；442 张已核验截图，不含未通过/中间构建的诊断图。每轮两端各取 16 个冷请求，无额外首屏请求。三档同种子同操作：第五层均 1,098 拍、自身余血 27.3549；终轮受控隐藏 1058–1083 毫秒区间内均无 Canvas 绘制。
第 17 档短练，从「截云扇斩」前回放，在第 521 拍用一次神通；直到同一第 641 拍，不出招 / 亲手输入分别余血 38.7933 / 86.4533，敌余血 298.5778 / 145.9367，受击 2 / 1。两端结果一致；练习前后和退出原码散列不变。

最终生产包全部文件指纹：c731a82cdbf98dc7e2e1ba0634e357ce1665ab842fd7e1de8424ad4f59d6ed40。它是按相对文件名与逐文件 SHA-256 拼接的构建指纹，不是 Git 提交。
