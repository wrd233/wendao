# U1.6 · 八题视听接入、无障碍与限流验收门

面向 Wave 3：先保证玩家看懂正在发生的一件事，再加水墨与金石；**不让装饰、声音、输入设备或帧率改变战斗判决。** 本件只审计与给施工规则，不是已接入 V15 的前端。生产代码零改动。

- Dot2 审阅 HEAD `69732234bb686d26cdbc4a64a92b1c3a194ed603`，Dot1 冻结版本 `75d20056dd02ad269729336f8475342de2c3379c`；两者 `src` tree **同为** `93fc5a7866a4a99546632b511add0e28b537b74e`，下面源行号皆以此为准。
- 只读参照 Dot1 的 `docs/design/v15-combat/C3_INTERACTIVE_RED_CIRCLES_SPEC.md`、`C4_48_EXAMS_Q4_Q5_SPEC.md`、`C5_AUDIOVISUAL_LEXICON.md` 及三个 JSON；不复制进本分支，不用旧版塔判定替代它们。与 [U15 CSS 审计](U15_CSS_A11Y_RESPONSIVE_AUDIT.md)、[U15 QA](U15_PLAYWRIGHT_CHECKLIST.md) 联验。
- 证据分级：**真源**=现有源码及其函数实际执行；**夹具**=Chromium 147.0.7727.0、合成 DOM + 原 CSS + 只在夹具中的候选补丁、真源函数 + Dot1 数据；**待验**=Codex 2/Wave 3 实际权威事件与新 UI 尚不存在/未合拢的链路。夹具不读写存档、没有新模块进生产，不声称实玩通过。
- 本轮 Node 24.24.0；仓库 Playwright JS 1.58.2，隔离夹具用机器已有 Python Playwright 1.62.0、外置 `@sparticuz/chromium@147.0.2` 解压的 Chromium（原锁浏览器 CDN 403，不改 npm 锁）。无真实音频设备：OfflineAudioContext 检验合成和混音，不宣称真人听感或设备解锁时延。

## 1. 接入点与权威边界

### 1.1 对照表（48 关 × 三表精确 join）

C4 的 48 行均以 `questionId/windowId/cueId` 连接 C3/C5，窗口起止、前摇、长度逐值相等；8 题全部存在。具体每题不是 UI 自己计时，以下零点是**本次真威胁** t0，开场印则独立以遭遇 t=0。

| 题 | 48px 开场阵印 | 前摇刻→响应半开区间（120Hz） | 唯一响应动词 | 合法后件才给字 |
|---|---|---|---|---|
| Q1 / WIN_Q1 / AV_Q1 | 百川合 | 72→[72,192) | 合击 | 合中三敌（同一原生攻击对三活体皆正伤） |
| Q2 / WIN_Q2 / AV_Q2 | 断远弦 | 80→[80,176) | 切后列 | 远诀已断 |
| Q3 / WIN_Q3 / AV_Q3 | 破甲门 | 84→[84,192) | 击缝 | 空门已开 |
| Q4 / WIN_Q4 / AV_Q4 | 却影锋 | 72→[72,168) | 截影 | 真活施法者取消同一冲袭；影子与普通侧闪不算 |
| Q5 / WIN_Q5 / AV_Q5 | 候两相 | 96→[96,240) | 贴隙 | 本相已中 |
| Q6 / WIN_Q6 / AV_Q6 | 拆法柱 | 72→[72,168) | 拆柱截法 | 此处已拆（只指定柱；另读实证已拆 x/y） |
| Q7 / WIN_Q7 / AV_Q7 | 断灯芯 | 64→[64,148) | 断灯 | 灯诀已止（认原施法源） |
| Q8 / WIN_Q8 / AV_Q8 | 还珠入核 | 60→[60,132) | 截珠返核 | 还珠触核；在途不能叫失败或命中 |

接线只读来自 C3 锁定上下文 `attemptID,waveID,phaseID,castUID,rootEventID,windowId,targetUID,partUID`；C5 `Observation` 关联六键去掉 wave/window，waveID 来自威胁上下文，不要求另一条线为 AV 扩 Observation schema。按 C3 最近截止→实际距离→稳定 entityUID→castUID 锁定；锁到失效/结束前不换靶。所有阵纹、钉、动作字、实证音关联**同一目标**；屏外只给方向，不能偷换另一根。不存在有效观察时仅收窗；取消、离场、旧 attempt、错根/相/部件、缺证据均不给勾或假错过。确认发生合法威胁、权威终局明确未响应且无在途后件时才显示 missed。通过真实托管也给同一勾，手操模式本身不是分数。C5 不发根票、不奖赏、不回能、不写存档。

| 接入职责（非已落地） | 真源位置与问题 | Wave 3 修法 / 必验 |
|---|---|---|
| 读窗口、传准输入 | `src/components/towerInk/InkDuel.tsx:166-169,188-195` 阻断暂停、终局、失焦、隐藏等；`241-282` 先逐刻 step/score 后决定渲染，HUD 有 8 刻节律 | phase/lock 的改变即时发布读模型，非每 rAF 计算资格；pin 只发一条既定 C3 intent，服务器式权威核验保持在战斗核。至少开刻-1/开刻/闭刻-1/闭刻四边界加隙帧；终局、切波、幻影、失焦取消零命令 |
| 开场印、世界圈、人物保持 | `src/components/towerInk/view.ts:9-43` portrait 480×800、landscape 800×480 与投影/offset；`src/engine/towerInk/geometry.ts:11-12` 宽场 15.6/9.6；`src/components/towerInk/paint.ts:300-351` 现有 DPR/镜头/绘制 | 必须走同一 `projection(...).px/py + layout(scale,left,top)` 及当帧 camera，世界位置旋转而字/印/指针区域不旋转。锁定圈 hit-test 从 C3 几何，不从 Canvas 像素；DPR1/2 pin CSS尺寸相同。旧经典引擎图形仅可参考 |
| 原生危险优先、满额不抹字 | `src/components/towerInk/clock.ts:39-56` PaintBudget；`src/components/towerInk/paint.ts:130-150,169-174,218-236` LeanInk/危险预绘/标签与角色 | 只在 `take` 成功后画，每帧最多新增 swords/effects/labels/particles 0/2/1/0；所有预算不足优先省非功能装饰，原危险/弹体不能被 C5 抢额。钉和读数栏中的对象、动词、状态、截止不随 Canvas 额度消失。不新增第二池 |
| 动态时间 | `src/components/towerInk/clock.ts:8-35` freeze 放掉墙钟锚、不清逻辑欠债，每批最多120刻；`src/components/towerInk/InkDuel.tsx:200-239,258-282` 冻结/速度/帧节律 | 开场 [0,120)，首个强制威胁 t0≥120；0.5/1/1.8x、漏帧与暂停恢复均逻辑半开区间不变；不得因隐藏、漏画、过时键按或减动重新开窗。允许权威战斗偿还欠债，**不可补播过去音/闪字** |
| 触屏 + 桌面键盘 | `src/components/towerControls/ControlDeck.tsx:7-15` 旧 press 在 pointerdown 发命令；`src/components/towerControls/stick.ts:79-86` 全球键捕获过滤 IME/输入/对话层；`src/components/towerInk/hands.ts:5-7,24-38` Space 是 dash，无 KeyT | C5 pin 用 native button 单次完成 click，或有效 pointerup 而非按下即响应；pointercancel、blur、遮罩、离开热区无提交。KeyT 仅当前活动战场/合法窗口/非 repeat、非输入和 IME；旧 Space 在 pin 有焦点时让 native Space/Enter 处理、不得顺手 dash。响应钉与圈不双接。状态变化更新同一节点，窗口关闭仍保合理焦点；非可执行期 aria-disabled 和程序拒绝。Esc 现有暂停优先 |
| 静态与离场 | `src/components/towerInk/InkDuel.tsx:283-317,324-347` 结束/清理逻辑；`src/utils/powerProfile.ts:2-7,28-29,47-57` rich/eco/still+OS；`src/styles/ink-theme.css:595-605,618-625` CSS 全局范围 | 不以 CSS stop 代替逻辑停帧。装饰去动效、可读性与输入保留；退出/切 attempt 隔离 cue 读取游标、focus/listener/RAF，回看只读；重新读真正窗口不带旧响应或旧音 |

只使用 U1 一致的拟议 DOM 名：`[data-testid=exam-opening][data-exam]`、`[data-testid=exam-response][data-window][data-phase]`、`[data-testid=exam-result][data-result]`。统一测试 ID 不是新增游戏领域模型或正式文案。

## 2. 画质与可读性：不只看颜色

用 C5 真实 palette 做 WCAG 相对亮度：sRGB 各 x/255，x≤.04045 则 x/12.92、否则 ((x+.055)/1.055)^2.4，按 .2126/.7152/.0722 求和，(L亮+.05)/(L暗+.05)。灰度以同权重在编码 RGB 变换后再算。文本、关键状态字均 ≥4.5:1；焦点环和关键图形另要求 ≥3:1（此处同样尽量 ≥4.5）。

| 前景 | 纸 #092023 | 边 #04131A | 灰度-纸 | 整组 .65 叠亮底 #FFF9DE | 直接叠亮底（错误方案） |
|---|---:|---:|---:|---:|---:|
| 字 #FFF9DE | 15.9817 | 17.8374 | 16.2086 | 5.2032 | 1.0000 |
| 金 #F1CA83 | 10.8782 | 12.1414 | 10.8156 | 4.0662 | 1.4691 |
| 玉 #93FFDF | 14.1733 | 15.8190 | 13.7188 | 4.7577 | 1.1276 |
| 朱 #FF957B | 7.9172 | 8.8365 | 7.3595 | 3.3015 | 2.0186 |
| 紫 #D4A5E5 | 8.3002 | 9.2640 | 8.2430 | 3.4390 | 1.9255 |

**真设计坑而非已上线故障**：墨纸和边本身只有 1.1161:1，不能当焦点外框。若把 C5 [0,18,96,120] 的 alpha [.65,1,1,0] 套在整个 HUD 容器上，就连假设暗景也可能使朱、紫降到 3.9890/4.1957；淡出末端任一色接近 1。开场动画的 scale [.96,1,1,1] 同理不能缩小唯一操作钉。尊重 C5 已明确的不透明文字纸：背景、关键字、按钮、状态几何、焦点环保持不透明，只给墨印装饰层 smoothstep 淡入/退；必须保留 [0,120) 的可读内容/时序，不改威胁起点；0/18/96/119/120 刻取截图，淡出中功能信息不得掉到阈值。活动态金字/玉环不可在 hover、:active、disabled、:focus-visible、亮圈爆炸时被祖先透明度削弱；闭窗非交互结果仍应可读。既有 U15 实测的 Lv78 hover 1.0537/1.0632、候选修复 7.8768，AVG 投影边等须单独保持绿灯，不能说新 palette 自动修好旧页。

### 2.1 灰度验真（夹具实际 Canvas Path2D）

用 C5 八印的实际 `opening.primitives[].d,width` 在透明 48×48 画布，viewbox 64×64；不靠字型，DPR1，圆端圆角，单色，alpha≥128 的像素算 mask。线宽 3/2 个设计单位=2.25/1.5 CSS px，八印均未裁切、28对无重复。

| AV | 点亮像素 | x/y范围（0..47） |
|---|---:|---|
| Q1 | 283 | x2..42 / y7..40 |
| Q2 | 282 | x2..45 / y2..41 |
| Q3 | 388 | x8..38 / y2..41 |
| Q4 | 206 | x3..44 / y14..41 |
| Q5 | 363 | x5..43 / y5..41 |
| Q6 | 502 | x3..42 / y7..42 |
| Q7 | 331 | x6..41 / y6..42 |
| Q8 | 231 | x3..45 / y3..38 |

Jaccard 交集/并集 0.06439..0.20924（最高 Q3/Q6，仍形状不同），28/28 均不相同。这个数字只是图形区分度基线，**不是**人能在战斗中辨认的概率；实装仍须盲测不识字/低视力/灰度的阶段与目标识别。门禁：DPR1/2、灰度以及亮/暗对战背景均不得出现空印或裁切；预告虚线+空菱+将至，开口双实线缺口+实齿+动词，结束勾/断横+实证文字，至少三个通道相互独立。反馈仅停 36 逻辑刻并读权威后件，不准把 Canvas 颜色、动画结束或点击当实证。减动倒数改 3/2/1 格静短划，不靠旋转、震屏、闪烁或听音才懂。

## 3. 双端热区与占位：不再叠一块遮挡战场

真源 UI `src/components/towerInk/InkDuel.tsx:354-423` 同屏已有生命条、暂停、连战/收招、护道人、战术栏、读数与技能。样式实际锚：`src/components/towerInk/duel.css:45-59,107-126,195-203,277-331`，`src/components/towerControls/controls.css:3-49,123-169,205-257`，`src/components/panels/tower/grandTowerUi.css:257-279,383-407`。不能把开场新章简单叠在标称 top72：连战 HUD 顶 86/88，护道人在连战顶132；突入提示也在战场上缘。不可遮挡原读数、来弹或角色。旧战术按钮最小34/32、移动收招32为 U15 另有缺陷，不能把本 pin 合格等同全站触控达标。

**候选布局实测**（隔离 stage 壳，不是挂载 React）：把按钮放进既有技能 apron 的中列，在窄屏144高现用控制带内三行 44/48/44、gap4，宽屏中列 inline。开场小章固定上读数带内，非点击（pointer-events:none），避开护道者，非全屏遮罩；夹具特意演示连战/护道者/战术同时有。为不切过角色，把本次场域上沿候选固定到176px（整个遭遇固定，不随 phase 推拉），而非只覆画原场。以下 DPR1 针对 stage 本身测量，夹具字体/状态有限，不代替真实页面。

| stage (CSS px) | pin x/y/w/h | apron y/h | opening x/y/w/h | 旧→候选 field scale | pin中心命中/Tab焦点/相交 |
|---|---|---|---|---|---|
| 390×844 | 162.67/748/48/48 |700/144 |8/126/282/48 | .785→.655 | 是/是/0 |
| 1280×800 |616/720/48/48 |688/112 |8/126/1172/48 |1.2833→1.0667 | 是/是/0 |
| 452×800（桌面窄场） |216.88/704/48/48 |656/144 |8/126/344/48 |.730→.600 | 是/是/0 |
| 320×568 |126.11/472/48/48 |424/144 |8/126/212/48 |.440→.310 | 是/是/0 |
| 844×390 |398/310/48/48 |278/112 |8/126/736/48 |.4292→.2125 | 是/是/0 |

5/5 pin 原生 Tab 入焦点，3px 玉环内描边可见，页面 root 宽度等于 clientWidth，pin 与12个其他控制（及 opening 和三块读数覆盖区域）逐矩形相交面积0。夹具 opening 图形是空 Canvas，真实八形另做 2.1；**只说明占位/焦点候选可行**，不验实战轨迹、触屏手姿、对局换波、所有真实文案或 live 输入。固定176带会严重压缩短横屏，844×390 scale 减半，320×568 也不足，390 手机中常见短内容区（例如真实 stage 只有 380×432、旧 apron 118而非144）不能硬塞三行144。生产需针对实际壳高/宽和安全区计算，**短横屏优先把读数栏压成一行并合并旧 cue/守护标签、在可用 bank 内重新排**；不足时改用正常流内可见控制条、同位复用非战斗说明位；不能牺牲原主控、把 pin 变小、让玩家缩放或切页找窗。任何方案都保持固定场域几何、同一目标投影且不改模拟世界尺寸。若真实 stage 曾被压缩至不可辨角色/危险区，拒绝合入，不能拿5/5候选矩形通过搪塞。

对两端真实运行再测：完整关位上的开场、预告、开窗、接受、收窗，叠满连战/退场/护道/中断/长文案，方向键/摇杆+pin同用，字号200%、设备safe-area、旋转及触屏上下滑；所有关键控制可见、当前钉≥48×48、无跨读数或主角/摇杆/技能的相交，中心与内缩四角 `elementFromPoint` 命中，页面不横滚；焦点保持原位且可用 Tab/Esc，焦点框对比≥3:1；长文本放局部可滚容器并清楚标 `data-local-scroll`，禁止横向夹掉动作/截止。组件内不要用透明覆盖层或 Canvas 代理焦点。开场盖层不吞 pointer；按空格只发本次输入，不附带 dash。所有关卡中任何窗口不可因为显示问题被同行为地扩长。

## 4. 设备与运动：装饰退，题目在

- `src/utils/powerProfile.ts:2-7,28-29,47-57`：正常 rich 60fps/DPR≤2，eco 30fps/≤1.25，still 30fps/≤1；OS reduced-motion 具有优先。此处只减渲染负载，`ArenaClock` 固定120Hz 不变。CSS 全局 `src/styles/ink-theme.css:595-605,618-625` 不能覆盖所有 Canvas、WAAPI、伪遮罩（U15 已记录 AVG `::backdrop` 漏项）。C5 直接从 power/OS 取静态开关，切换即时，不重播或改观察。
- rich 普通：开场墨印动效按 C5 0/18/96/120，倒数弧明确；eco 普通：减轻装饰，保字、固定印、静短划；still 或 OS reduce：开场全形 alpha=1 scale=1、无位移/抖动/闪烁/旋转、无新增墨粒，预告/开窗还按逻辑进程显示三格短划和文字；结果一次勾或横加字。屏幕阅读只在阶段/对象变化读一句，不把 120Hz 倒数做 live region；同一键只读一次，不用冗长播报挡动作。
- 真实 `src/components/towerInk/paint.ts:130-150,312-351` still 关闭墨粒和摇晃；现有镜头位置平滑即使 quiet 仍有更新，故减动不应误测成世界静止。新增 C5 动画设备切换时取消当前装饰 RAF/WAAPI，保持角色/攻击、真实短划与控制有效。原 PaintBudget 实跑取额到满：普通112/40/32/96，窄112/40/32/32，quiet112/40/32/0，四种超额请求均拒；eco LeanInk 真源码还收紧粒子到窄16/宽48，C5 必须复用而非绕过。夹具 3×2 power/OS 六组合已确认候选 pin 始终48×48、焦点3px、无 CSS 动画、phase open；未测实装 Canvas 曲线，不宣称动效全过。
- QA 在打开响应窗前、中、后切 `rich→eco→still→rich` 与 OS reduce 动态翻转，录 actual animation/canvas calls、drawBudget/120Hz事件序列。所有六组合输入/观察/根票与存档哈希相同（同 seed/命令）；当效果额度=0、重绘同刻10次、120逻辑步被单帧收走，也保持唯一响应、终局；不得通过加一个透明 Canvas 或 CSS 粒池绕预算。

## 5. 音频：短击有证，没听到不补

### 5.1 真源接音审计（防止乐音抢占任务，不新增八种 API）

- `src/audio/inkSynth.ts:70-102`：可信活动手势才 unlock（触屏 pointerdown 不触发、首触 mute 不 fetch），监听 visibilitychange，绑定释放会 close；`105-150`：inactive pending 清空、已有 graph 淡出.035s 后60ms release、dispose graph/suspend 或 close；`159-190`：异步获取设备，context identity 检查防过期 load，已有 pending cue 会在 ready 后播放；`194-198,211-213`：`playInk(name,interval,notes)` 返回 void，默认在 opening 或 fadeTimer 期间保留最后一声。**不加门闩直接复用会补响已过窗**。Wave 3 允许向后兼容的通用 drop-if-unavailable 选项或等价即时入口门闩（非每题新方法、不是本轮已实现），必须检查 grant/active 当前 effect fader、engine ready、context running、fade 非活动、attempt/phase/当前候选 still valid，不得把 C5 进 pending；不能通过调用 playInk 的 void 推断实际播音。
- `src/audio/soundscape.ts:8-19,366-392`：普通/强调/背景各有限制，原 fighting 集合不含 ink；按 name 冷却（下限 .045），不提供 C5 跨名串流、每逻辑刻或每画帧择一。C5 原始参数3×8都是短声 `playInk`，最多2 tuple、单个 peak≤.03、总peak≤.045、同名≥.12秒，播音择一单独做。 `src/audio/voices.ts:33-57` 现有 triangle/sine/brush 转模态材质与气声，沿此通用合成，不加文件/外部歌曲。
- `src/components/towerInk/score.ts:31-54,64-95`：旧音监听实际 step，分别有招式、笔触、反应、领先 effect、连斩、连斩合鸣、拾珠。同 tick 并非一个声源！必须把 C5 同根同质旧声替换/择一，而非同时发同一真实命中两音，也不掐断其他独立危险警示。如果旧 summary 无 root/cast 归属则不能靠名称猜，Wave 2 暴露关联后再接；缺关联的可装饰旧声应保留或明确关闭互斥域，不把两条权威结果合为一。
- `src/audio/soundscape.ts:331-336,395-423`：effects=0 时仅对应 fader 下去（.026s），ambient/music 仍活动不应全局 dispose；音效本身和 C5 窗仍需停止。已有 graph dispose 包含节点/计划定时器，Voice 结构 `src/audio/soundscape.ts:59-65` 无 exam scope；若需 scoped pause tail，后续只加独立可撤 exam 归属和取消短尾（≤35ms 淡出、≤60ms释放），不改声音设置或全混音台。pause/blur/隐藏/切 attempt/卸载禁止新声、清 C5 候选并停其余音；背景声音符合原偏好，不把开暂停当全局 mute。
- 现有 `src/audio/inkSynth.test.ts:114-137,152-161,163-186,188-201,210-228,244-271,273-295,329-347` 验证未解锁、无设备、pending、解锁重试、mute/hide、零 fader、竞态。保护这些非旧档迁移的现成行为，增加专门即时 C5 路径测试。已有 pending 是其他玩法的正常共用 API 行为，不作全局删除。旧版本档不在本轮规格内保留。

### 5.2 C5 并发算法与可量化拒绝

以完成逻辑刻读 phase/Observation 边沿，按 session 的 attempt/phase/cast/root/part/stage 去重；同锁定上下文读取，不在渲染帧独立选靶。预告、真的开窗、真的 accepted 成候选，开场/错过/取消/撤招静默。按 **开窗 > 实证 > 预告**，同级最近截止、castUID 稳排；状态重绘不是边沿。每刻且每**实际呈现帧**最多1 C5 声，全局距上次≥12逻辑刻，每名实际播放秒间隔≥.12（.5/1/1.8x 不能用墙钟替代逻辑刻）。`InkDuel.tsx:241-282` 在一回调可能 step120 次，实际画以 cadence 选择，不能让旧逐刻 listen 直接发 C5；应先折叠本次 presentation 内尚有效的同目标边沿，再在确实呈现时带 frameID 选一，丢掉过时或被挤掉的，绝不把它们攒到下一帧补响。逻辑12刻在1x=0.1s、1.8x约0.0556s、.5x=0.2s；同名.12s另计 AudioContext 实际秒。非当前或失焦/暂停/隐藏/静音/effects0/无可信手势/输出未 ready 均消耗读取边沿而不排队，恢复只读当前真正新边沿。C5 不污染叙事、随机、存档。

真源夹具实测：

| 操作 | 实测 | 意义与限制 |
|---|---|---|
| 8题*3短声*2采样率(44.1/48k)*3种子(17,42,73)=144次 `cueScore.render` | 每个非空且 finite，首尾0，峰最大0.0359009579、绝对均值最大0.0000476366，最大声长0.16501134秒 | 干声基线；非助听器/真实音箱响度保证 |
| OfflineAudioContext 48k，.1秒 Q1:open → 同.1秒 Q2:open → .15秒 Q1:open → .225秒 Q1:open | [true,true,false,true]；mix峰 .06434870，finite；played3/dropped1/maxVoices2 | 旧限流只挡同名 .05 秒间隔，跨名同时能播！C5 必须另外挡。此处无真实扬声器 |
| 该 soundscape 离线 render 完毕并 dispose | activeNodes12→0，voices0→0、layers0、timers0；disposed=true | 非真实异步 hide/mute 的设备测试，生产须补 |
| 真实 `BattleScore.listen` 合成同tick10日志：起势、一次暴击去击、巨刃、kill+streak5、拾珠 | 7次 API 请求（style, stroke, crit, 4 playInk）；同 tick 重读仍总7次 | 必须区分请求和实际发声，不能宣称已有全局1声 |
| 真实 `ArenaClock` 0→16.667ms=2步，freeze 后50000ms=0，下一16.667ms=2；另0→2000ms=120步，freeze 后50000ms=120剩债 | 普通隐藏不积新墙钟时间，但恢复仍能偿还既有欠债 | 不得靠清逻辑债解决声音重复；C5 旧边沿无 catch-up |

**生产验收音频**：
1. 固定 `attempt/phase/cast/root/part` 事件流同tick三种、同frame相邻逻辑刻、12刻前后边界、同名 .119/.120s，混乱到达与120 tick 欠债，必须只出现优先项且不迟播；相同 OBS 10次重复无额外声。同根旧命中+C5 ok 共1个，另一独立威胁旧预警不消失；同一 cast 过期开窗不得抢当下 accepted。
2. 注入真正 AudioContext ready 滞后（设备握手/import 200ms、窗已过），零排队回放；合成 untrusted click / touch pointerdown / on mute 首击不能 fetch DSP 或开 AudioCtx；真实触屏释放/鼠键单手势只解一次，失败不轮询。失焦、暂停、visibilitychange、静音/effects0 在边沿前后各测，静音/无权限/隐藏不拉新 DSP、不播放、不补过去音。Scoped 余音关闭期限按 C5 短尾 fade ≤35ms，活动节点/voices/timers≤60ms 归零（后台节流需以 audio 时轴判定淡出完成并在可运行时清 timer）；effect0 不应关闭其他合法声景。unmount 后 late promise 不复活 graph；新 attempt 不接受旧音。
3. 144 干声持续回归：每声参数限制、24唯一名、有限幅且首尾0；名义峰≤.1、绝对 DC≤1e-4（本样本实测余量如表），混音负对照再加高压场景真实门禁 0削波/NaN，保证开窗与旧危险声可区分，不用听力判断硬背书；真实 WebAudio 一次有效 gesture 后在 390/1280 试听，记录首声延迟、设备状态、声部重叠/尾音，无声也能做相同响应，且不新增依赖不拖冷首屏。节点/定时器仅可从实际 mixer 标记和 audio spy 验，不以 DOM 静音图标当依据。

## 6. Wave 3 接入拒绝矩阵（交给 U2 Playwright 及 U3 败因验收）

所有表列为**待验**；本轮只演示已有函数与候选夹具。产品必须以合拢真实 V22 合成测试档、同 seed/既有命令/权威记录实际驱动，生产 preview 1280×800 与 390×844；不得加只在测试中必过的伪接口或读取旧迁移档。传时间/权限只用于本域可回放合法测试夹具。

| Gate | 必须采集 | 明确拒绝 |
|---|---|---|
| AV01 词典 | 48/48 exams 关联实窗与 8/8 cue；开场0..119显示、120移除；首次必答威胁≥120 | 自建另一时钟、旧秒数、误画 Q4影子、Q6部件借错、Q8仅擦弹就判成 |
| AV02 时间/边缘 | 48 对关键窗四边界测试；同一已录 intent 在.5/1/1.8x、30/60fps及120步欠债的权威事件结果一致；暂停/后台不增加墙时逻辑 | rAF 边沿补时、动画延迟落字导致有效词不实、缺观测强写失败 |
| AV03 锁 | 多威胁同刻、最早截止/距离/稳定UID排序；pin/cue/文字/声音 target key 一致；锁保持至失效 | 自动换近敌，UI重新选择目标或在手指按下后偷换、按圈叠发 |
| AV04 色/形 | C5 五前景色暗纸≥4.5、关键边/焦点≥3；实际 computed+背景叠层、hover/pressed/disabled、黑白；8 masks 非空无裁，预告/开口/成败形字各异 | 裸色圈、只有红绿或音效才能答、弱对比、0.65组 alpha 形成低对比、焦点不可见 |
| AV05 双端 | 双端五phase、横/窄/短stage及叠满读数，真实 pin>=48×48全部可命中、无遮挡、无横向滚动，DPR1/2相同 | 只检查 viewport 不是 stage、压缩pin、遮挡角色技能和关键数值，局部溢出裁掉动作 |
| AV06 单操 | 鼠/触/键各 native完成输入1次；Esc 暂停、PointerCancel/blur/modal/IME无输入、Tab焦点稳定 | 按下取消仍发命令，键重复、Space 同时 dash，读屏每tick打断 |
| AV07 省电 | 3×2设备/OS组合，边沿切档、静印无装饰旋转或跳闪，保持真实窗口及测试序列、零额外粒池，预算112/40/32/96 | 以低帧率少算步、停 UI 不停画、满额抹现有危险、改存档偏好 |
| AV08 金石 | 144 PCM + 高压混音；同刻/呈现帧<=1 C5、全局12tick、per-name≥.12s，禁用状态/ready延迟/切后台旧边沿无补播；同根旧新音互斥 | pending 迟响、同窗口多击叠音、恢复旧声、mute/effects0新cue、画面不一致金石 |
| AV09 只读 | 自动/手动同实证；结果 UI只读、回看不提交，预告/过期/取消/影子/在途负对照，关闭无新增奖励/根票/存档写入；真实 Q4/Q6/Q8 后件验证 | 将按钮、HUD状态、听到响或动画播完当成功；试演变奖励页 |
| AV10 退场 | 截图+逐状态动作/观察/焦点/console/未注入的真存档字节差异；所有 listener/定时器/图层/媒体分支卸载，重进非旧 attempt | 仅断言有元素、不核因果/时钟、用此静态候选当实玩或宣称完整合拢 |

建议 U2 把 AV01/02/03/09 的断言接真正权威 test fixtures，浏览器端测 AV04/05/06/07/08/10。逐计数时分开“新 C5 声请求”与“实际 start 生效”，不将旧战斗独立声音计入 C5 预算来制造假失败。失败截保存精简数据与复现命令，报告真实阶段，不用改 C3 规则换绿灯。

## 7. 冻结证据与复跑（仅 docs 中的参考脚本）

在仓库根运行：三 JSON 从冻结对象只读取到 /tmp，不切分支、不写源码。下面附录即本次隔离验收脚本（移动层是候选，仅配真源 CSS 和函数）。不需要安装生产依赖；已从原锁 npm ci。Chromium可填已安装可执行路径，Python Playwright 1.62.0 为隔离工具，不要求在仓库中增加。原锁 Chromium 下载403时使用仓库外 npm 临时安装 `@sparticuz/chromium@147.0.2`，`node --input-type=module -e 'import chromium from "@sparticuz/chromium"; console.log(await chromium.executablePath())'`；本次实际 /tmp/chromium SHA-256 `bf7d8699042e0e1768ee136c19cf666371f74a39c8b6cfb246d15b3aa18c30ce`。若浏览器缺失需报阻塞，由 Wave 3 在原 1.58.2 Chrome 版本另复跑。可直接抽取本文 3 段附录。

```sh
D=$(mktemp -d)
REF=75d20056dd02ad269729336f8475342de2c3379c
BASE=docs/design/v15-ux-arch/U16_AV_ACCESSIBILITY_GATES.md
for x in c3-interactive-windows c4-48-exams-and-fixes c5-audiovisual-lexicon; do
  git show "$REF:docs/design/v15-combat/$x.json" > "$D/${x%%-*}.json"
done
sha256sum "$D"/c?.json
# c3 d95ad1756bbc6c25e6b0890f9c184ba4c9ccf69710c9793462312efe70fa16cf
# c4 66b0f9a0073787b9b6f41ce423b7967758e9097860c26fd501664ce15337da68
# c5 ab0f26f1c9fc15a14b79ef5bed0a2746d7672a3f80a4cc09246e364627a9fc52
awk '/^<!-- BEGIN ENTRY -->$/{p=1;next}/^<!-- END ENTRY -->$/{p=0}p && !/^~~~/ {print}' "$BASE" > "$D/entry.txt"
awk '/^<!-- BEGIN CHECK -->$/{p=1;next}/^<!-- END CHECK -->$/{p=0}p && !/^~~~/ {print}' "$BASE" > "$D/check.py"
awk '/^<!-- BEGIN ASSERT -->$/{p=1;next}/^<!-- END ASSERT -->$/{p=0}p && !/^~~~/ {print}' "$BASE" > "$D/assert.py"
./node_modules/.bin/esbuild --bundle --loader=ts --format=iife --platform=browser --outfile="$D/bundle.js" < "$D/entry.txt"
AUDIT_CHROMIUM=/tmp/chromium python "$D/check.py" > "$D/result.json"
python "$D/assert.py" "$D/result.json"
```

源代码的兼容性基线、色值灰度、坐标、dry/mixer 与 48 joins 可重复；夹具没有接 C5 生产组件，无真实开关声音设备、战斗手操、终局或真实存档写入。实机/真人灰度辨认、触控短场与功放响度、完整各态收尾、真正指令/观察、真实 WAV 设备与新交互尚待 Wave 3。验收时拒绝用此报告覆盖这些未验项。

<details><summary>附录 A · 真实源码 bundle 入口（6 import）</summary>

<!-- BEGIN ENTRY -->
~~~ts
import { cueScore } from './src/audio/voices.ts';
import { createSoundscape } from './src/audio/soundscape.ts';
import { BattleScore } from './src/components/towerInk/score.ts';
import { inkSynth } from './src/audio/inkSynth.ts';
import { ArenaClock, PaintBudget, DRAW_CAPS } from './src/components/towerInk/clock.ts';
import { layout, projection } from './src/components/towerInk/view.ts';
window.avAudit={cueScore,createSoundscape,BattleScore,inkSynth,ArenaClock,PaintBudget,DRAW_CAPS,layout,projection};
~~~
<!-- END ENTRY -->

</details>

<details><summary>附录 B · Chromium 隔离夹具与计算（Python）</summary>

<!-- BEGIN CHECK -->
~~~python
import json,os,re,sys,math
from pathlib import Path
from playwright.sync_api import sync_playwright
D=Path(__file__).parent;root=Path.cwd()
c5=json.loads((D/'c5.json').read_text());c3=json.loads((D/'c3.json').read_text());c4=json.loads((D/'c4.json').read_text())
cw={c['windowId']:c for c in c3['windows']};cv={c['cueId']:c for c in c5['cues']}
assert len(cw)==len(cv)==8 and len({e['floor'] for e in c4['exams']})==48
join=[]
for e in c4['exams']:
 v=cv[e['cueId']];w=cw[e['windowId']]
 assert e['questionId']==v['examId']==w['examId'] and e['windowId']==v['windowId'] and all(v[k]==w[k] for k in ['openTick','closeTick','windowTicks','telegraphTicks'])
 join.append([e['floor'],v['cueId'],w['windowId'],w['openTick'],w['closeTick']])
def rgb(h):return tuple(int(h[i:i+2],16) for i in (1,3,5))
def lum(c):
 x=[a/255 for a in c];return sum((a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4)*w for a,w in zip(x,[.2126,.7152,.0722]))
def ratio(a,b):
 lo,hi=sorted([lum(a),lum(b)]);return round((hi+.05)/(lo+.05),4)
def blend(a,b,o):return tuple(x*o+y*(1-o) for x,y in zip(a,b))
def gray(a):v=sum(x*w for x,w in zip(a,[.2126,.7152,.0722]));return (v,v,v)
pal=c5['palette'];paper=rgb(pal['paper']);edge=rgb(pal['paperEdge']);bright=(255,249,222)
ratios={k:{'paper':ratio(rgb(v),paper),'edge':ratio(rgb(v),edge),'grayPaper':ratio(gray(rgb(v)),gray(paper)),'alpha65OnLight':ratio(blend(rgb(v),bright,.65),blend(paper,bright,.65)),'alpha65OnDark':ratio(blend(rgb(v),edge,.65),blend(paper,edge,.65)),'brightCanvasBare':ratio(rgb(v),bright)} for k,v in pal.items() if k not in ['paper','paperEdge']}
base=['node_modules/tailwindcss/preflight.css','src/styles/ink-theme.css','src/components/towerInk/duel.css','src/components/towerControls/controls.css','src/components/panels/tower/grandTowerUi.css']
def css(p):return re.sub(r'@import[^;]+;|@source[^;]+;','',(root/p).read_text())
skills=''.join(f'<button type="button" class="ink-skill" data-ink="{k}" data-ready="true" style="--energy:100%"><strong>{n}</strong></button>' for k,n in [('dash','闪×2'),('guard','化解'),('q','战技'),('art','神通')])
html='''<!doctype html><html data-ink-power="rich" lang="zh-CN"><meta charset="utf8"><body><div id="root"><div class="ti-stage" data-grand-chain="true" data-ink-duel><div class="ti-paper"><canvas data-ink="canvas" tabindex="0" aria-label="战场"></canvas><div class="ti-health"><div class="ti-vital"><div><strong>自身</strong><span>9000/9000</span></div><div class="ti-line"><i></i></div><span class="ti-verse">剑势</span></div><button type="button" data-ink="pause" aria-label="暂停">停</button><div class="ti-vital" data-enemy="true"><div><strong>妖王</strong><span>80000</span></div><div class="ti-line"><i></i></div><span class="ti-tide">妖潮</span></div></div><div class="gt-chain-hud"><div class="gt-chain-left"><span class="gt-chain-chip">第65关</span><span class="gt-chain-chip">战意×3</span><span class="gt-chain-chip">心魔躁动</span></div><button type="button" class="gt-withdraw-btn" data-v9="withdraw-chain">见好就收</button></div><div class="ti-squad-bar"><span class="ti-guardian-pill">护道者甲</span><span class="ti-guardian-pill">护道者乙</span><span class="ti-guardian-pill">护道者丙</span></div><section class="u16-reading" data-testid="exam-opening" data-exam="Q4"><canvas width="48" height="48" aria-hidden="true"></canvas><div><b>却影锋</b><span>截影 · 读清锁线</span></div></section><div class="ti-tactics-rail"><button data-ink="order">集火(1)</button><button data-ink="star-shift">星移(F)</button><button data-ink="switch-form">御剑(C)</button></div><div class="ink-pad" data-pad="duel"><button type="button" class="ink-stick" data-ink="stick"><span class="ink-plate"><span class="ink-thumb">移</span></span></button><span class="ink-keys">WASD/方向键</span><div class="ink-switches" data-exam-window><button type="button" data-ink="mode"><strong>神识托管</strong><small>轻推接手</small></button><button type="button" data-ink="exam-response" data-testid="exam-response" data-window="WIN_Q4" data-phase="open" aria-label="截影" aria-keyshortcuts="T">截影</button><button type="button" data-ink="hold">留住神通</button></div><div class="ink-arc">'''+skills+'''</div></div></div></div></div></body></html>'''
patch='''
html,body,#root{height:100%;margin:0;overflow:clip}
.ti-stage{height:100dvh;width:100%;border-radius:0}
.u16-reading{position:absolute;top:126px;left:8px;right:100px;height:48px;display:grid;grid-template-columns:48px minmax(0,1fr);align-items:center;gap:5px;background:#092023;color:#fff9de;border:1px solid #f1ca83;pointer-events:none;overflow:hidden}
.u16-reading canvas{width:48px;height:48px;pointer-events:none}
.u16-reading div{min-width:0;display:grid;line-height:1.3}
.u16-reading span{font-size:12px}
.ink-pad .ink-switches button[data-ink="exam-response"]{width:48px;height:48px;min-width:48px;min-height:48px;box-sizing:border-box;white-space:normal;border:2px solid #ff957b;background:#092023;color:#fff9de;font-size:13px;line-height:1.2}
.ink-pad .ink-switches button[data-ink="exam-response"]:focus-visible{outline:3px solid #93ffdf;outline-offset:-4px}
@container (width < 550px) or ((width < 620px) and (height > 370px)){
 .ink-switches[data-exam-window]{display:grid;grid-template-rows:44px 48px 44px;gap:4px;justify-items:center}
 .ink-switches[data-exam-window] button:not([data-ink="exam-response"]){min-height:44px;height:44px;padding-block:0}
}
'''
out={'join':join,'palette':ratios,'paperEdgeVsPaper':ratio(edge,paper),'layout':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['AUDIT_CHROMIUM'],args=['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 out['browser']=b.version
 for size in [[390,844],[1280,800],[452,800],[320,568],[844,390]]:
  ctx=b.new_context(viewport={'width':size[0],'height':size[1]},device_scale_factor=1)
  p=ctx.new_page();p.set_content(html)
  for f in base:p.add_style_tag(content=css(f))
  p.add_style_tag(content=patch);p.add_script_tag(content=(D/'bundle.js').read_text())
  p.evaluate('document.fonts.ready')
  p.locator('[data-ink=mode]').focus();p.keyboard.press('Tab')
  r=p.evaluate('''()=>{
    const pin=document.querySelector('[data-testid=exam-response]'),r=pin.getBoundingClientRect(),s=getComputedStyle(pin),stage=document.querySelector('.ti-stage').getBoundingClientRect(),opening=document.querySelector('.u16-reading').getBoundingClientRect();
    const geo=e=>{let a=e.getBoundingClientRect();return [a.left,a.top,a.width,a.height].map(x=>Math.round(x*100)/100)};
    const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    let controls=[...document.querySelectorAll('button')].filter(e=>e!==pin).map(e=>({name:e.dataset.ink||e.dataset.v9,rect:geo(e),overlap:overlap(e.getBoundingClientRect(),r)}));
    let overlays=[...document.querySelectorAll('.ti-health,.gt-chain-hud,.ti-squad-bar')].map(e=>({name:e.className,rect:geo(e),overlap:overlap(e.getBoundingClientRect(),opening)}));
    const w=stage.width,h=stage.height,raw=avAudit.layout(w,h),apron=h<=370&&w>=550?76:h<=460&&w<550?118:w<620?144:112,cont=Math.min(apron,h*.37),reserve=176,space=h-reserve-cont,scale=Math.min(w/raw.view.width,space/raw.view.height);
    return {stage:geo(document.querySelector('.ti-stage')),pin:geo(pin),bank:geo(document.querySelector('.ink-pad')),opening:geo(document.querySelector('.u16-reading')),controls,overlays,pinHit:pin.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),focused:document.activeElement===pin&&pin.matches(':focus-visible'),outline:[s.outlineColor,s.outlineStyle,s.outlineWidth],stampPointer:getComputedStyle(document.querySelector('.u16-reading')).pointerEvents,root:[document.documentElement.clientWidth,document.documentElement.scrollWidth],oldField:{scale:raw.scale,top:raw.top,bottom:raw.top+raw.view.height*raw.scale},designField:{scale,top:reserve+(space-raw.view.height*scale)/2,bottom:reserve+(space+raw.view.height*scale)/2}};
  }''');r['viewport']=size;out['layout'].append(r)
  if size==[390,844]:
   out['masks']=p.evaluate('''cues=>{let masks=[],hits=[];for(let c of cues){let cv=document.createElement('canvas');cv.width=cv.height=48;let x=cv.getContext('2d');x.scale(.75,.75);x.strokeStyle='#fff';x.lineJoin='round';x.lineCap='round';for(let path of c.opening.primitives){x.lineWidth=path.width;x.stroke(new Path2D(path.d))}let d=x.getImageData(0,0,48,48).data,m=[];for(let i=3;i<d.length;i+=4)if(d[i]>=128)m.push((i-3)/4);masks.push(m);hits.push({id:c.cueId,lit:m.length,minX:Math.min(...m.map(v=>v%48)),maxX:Math.max(...m.map(v=>v%48)),minY:Math.min(...m.map(v=>Math.floor(v/48))),maxY:Math.max(...m.map(v=>Math.floor(v/48)))});}let pairs=[];for(let i=0;i<masks.length;i++)for(let j=i+1;j<masks.length;j++){let a=new Set(masks[i]),b=new Set(masks[j]),same=[...a].filter(x=>b.has(x)).length;pairs.push({a:cues[i].cueId,b:cues[j].cueId,jaccard:same/(a.size+b.size-same)})}return {hits,pairs};}''',c5['cues'])
   out['engine']=p.evaluate('''async lex=>{
    const {cueScore,createSoundscape,BattleScore,inkSynth,ArenaClock,PaintBudget,DRAW_CAPS}=avAudit;
    let n=0,peak=0,maxDC=0,finite=true,endsZero=true,maxSec=0;
    for(let c of lex.cues)for(let k of ['telegraph','open','accepted'])for(let rate of [44100,48000])for(let seed of [17,42,73]){let a=c.audio[k],x=cueScore({kind:'ink',name:a.name,interval:a.intervalSeconds,notes:a.notes}).render(rate,seed),top=0,sum=0;n++;for(let v of x){finite&&=Number.isFinite(v);top=Math.max(top,Math.abs(v));sum+=v;}peak=Math.max(peak,top);maxDC=Math.max(maxDC,Math.abs(sum/x.length));maxSec=Math.max(maxSec,x.length/rate);endsZero&&=x.length>0&&x[0]===0&&x.at(-1)===0;}
    let caps=[];for(let [small,quiet] of [[false,false],[true,false],[false,true]]){let p=new PaintBudget(small,quiet);for(let k of Object.keys(DRAW_CAPS))for(let i=0;i<DRAW_CAPS[k]+5;i++)p.take(k);caps.push({small,quiet,used:p.used,refused:Object.keys(DRAW_CAPS).every(k=>!p.take(k))})}
    let clock=new ArenaClock();clock.sample(0,1);let a=clock.sample(1000/60,1);clock.freeze();let b=clock.sample(50000,1),c=clock.sample(50000+1000/60,1);let slow=new ArenaClock();slow.sample(0,1);let stalled=slow.sample(2000,1);slow.freeze();let debt=slow.sample(50000,1);
    let ac=new OfflineAudioContext(1,48000,48000),snd=createSoundscape(ac);snd.sync('battle',false,{ambient:0,music:0,effects:.8});let cue=e=>({kind:'ink',name:e.name,interval:e.intervalSeconds,notes:e.notes}),aa=cue(lex.cues[0].audio.open),bb=cue(lex.cues[1].audio.open);let limiter=[snd.play(aa,.1),snd.play(bb,.1),snd.play(aa,.15),snd.play(aa,.225)];snd.planUntil(1);let pcm=(await ac.startRendering()).getChannelData(0),mixPeak=0,mixFinite=true;for(let z of pcm){mixFinite&&=Number.isFinite(z);mixPeak=Math.max(mixPeak,Math.abs(z))}let before=snd.snapshot();snd.dispose();let after=snd.snapshot();
    let calls=[],orig={};for(let k of ['play','playInk','playStyleSkill','playCrit','playParry','playPerfectDodge','playPoiseBreak','playThunder','playClash']){orig[k]=inkSynth[k];inkSynth[k]=(...args)=>calls.push([k,args[0]])}
    try{let score=new BattleScore(),s={tick:10,log:[{kind:'起势'},{kind:'去',critical:true}],setup:{form:'sword'},flow:{bellAt:0,kills:1,streak:5,picked:1},effects:[{kind:'巨刃',start:10,windup:false}]};score.listen(s);let first=calls.length;score.listen(s);return {dry:{n,peak,maxDC,maxSec,finite,endsZero},caps,clock:{a,b,c,stalled,debt},limiter:{result:limiter,mixPeak,mixFinite,before,after},battleScore:{sameTickCalls:first,afterRepeat:calls.length,methods:calls.map(i=>i[0])}}}finally{for(let k of Object.keys(orig))inkSynth[k]=orig[k]}
   }''',c5)
   out['motion']=[]
   for mode in ['rich','eco','still']:
    for reduced in ['no-preference','reduce']:
     p.emulate_media(reduced_motion=reduced);p.evaluate('m=>document.documentElement.dataset.inkPower=m',mode)
     out['motion'].append(p.evaluate('''({mode,reduced})=>{let e=document.querySelector('[data-testid=exam-response]'),s=getComputedStyle(e),r=e.getBoundingClientRect();return {mode,reduced,rect:[r.width,r.height],animation:s.animationName,focus:s.outlineWidth,phase:e.dataset.phase};}''',{'mode':mode,'reduced':reduced}))
  ctx.close()
 b.close()
print(json.dumps(out,ensure_ascii=False,indent=2))
~~~
<!-- END CHECK -->

</details>

<details><summary>附录 C · 隔离实测硬断言（正常夹具；非生产门禁）</summary>

<!-- BEGIN ASSERT -->
~~~python
import json,sys
r=json.load(open(sys.argv[1]))
assert len(r['join']) == 48 and len({j[0] for j in r['join']}) == 48
assert all(v['paper'] >= 4.5 and v['edge'] >= 4.5 and v['grayPaper'] >= 4.5 for v in r['palette'].values())
assert r['palette']['cinnabar']['alpha65OnLight'] < 4.5
assert r['paperEdgeVsPaper'] < 3
assert len(r['layout']) == 5
for l in r['layout']:
    assert l['pin'][2:] == [48,48] and l['pinHit'] and l['focused']
    assert l['outline'] == ['rgb(147, 255, 223)','solid','3px'] and l['stampPointer']=='none'
    assert l['root'][0]==l['root'][1] and all(x['overlap']==0 for x in l['controls']+l['overlays'])
assert len(r['masks']['hits'])==8 and len(r['masks']['pairs'])==28
for h in r['masks']['hits']:
    assert h['lit']>0 and min(h['minX'],h['minY'])>0 and max(h['maxX'],h['maxY'])<47
assert max(p['jaccard'] for p in r['masks']['pairs'])<.22
e=r['engine'];d=e['dry']
assert d['n']==144 and d['finite'] and d['endsZero'] and 0<d['peak']<.1 and d['maxDC']<1e-4
assert [x['used']['particles'] for x in e['caps']] == [96,32,0] and all(x['refused'] for x in e['caps'])
assert e['limiter']['result']==[True,True,False,True] and e['limiter']['mixFinite'] and e['limiter']['mixPeak']<1
assert e['limiter']['after']['disposed'] and all(e['limiter']['after'][k]==0 for k in ['activeNodes','voices','layers','timers'])
assert e['battleScore']['sameTickCalls']==e['battleScore']['afterRepeat']==7
assert [e['clock'][k]['ticks'] for k in ['a','b','c','stalled','debt']]==[2,0,2,120,120]
assert len(r['motion'])==6 and all(m['rect']==[48,48] and m['focus']=='3px' and m['phase']=='open' and m['animation']=='none' for m in r['motion'])
print('U16 fixture PASS: 48 joins, 5 layouts, 28 grayscale pairs, 144 dry cues, source limiter/score/clock counterexamples, 6 motion settings. Production AV01–10 remain pending.')
~~~
<!-- END ASSERT -->

</details>
