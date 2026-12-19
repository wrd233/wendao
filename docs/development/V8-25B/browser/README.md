# 第五层亲历：一次开局、两套账本、三张试样

这里是锁妖塔生产页的外置验收，不进正式首包。启动私有回环服务，桌面为 1280×800 原生鼠标，触屏为 390×844 原生 touch。均为 Chromium，不冒充实体手机。没有修改前端、注入游戏操作、替换战果或使用用户真实存档；只观察 Chromium 已经加载的正式 worldStore。完整录像按原始时间连续录制，桌面录像编码至 800×500、手机 390×844；每个关键节点另附未经裁切的原视口截图。每笔实际触控记 pointerType、isTrusted、坐标和命中对象。所有“败”按正式结算页读数，不以超时或关闭页面推断。

**不要在刷新后倒推刚才手里是哪把剑。** 同一帧分别读正式 Store 当前态（*.live.json）与 localStorage 既有 V21（*.v21.json）。第一组在丝剑（r1）已落盘却未真正参战的原版留证，后两组复核真正修复。用源代码的 readGrowthBattle 直接读当前态，不先 parseSave/serializeSave。正式画面的同敌试演不增加场次、材料或同行。只有正式塔战最后一击已被核实并结算才增加次数；手动失利也可以是有真实攻击的败局；无命中、重传、试演由专项 Store 负对照另证。这条浏览器手动对照使用玩家在正式备战关掉托管、主动发动战斗、无继续施招的操作策略，**并非**有人用摇杆或进行了一场高水平手操。

外置包目录约定：
- `r1`：固定合并基点，不是修复后第一轮；`identity-r1`：仅封装原物位/实付修正的第一轮候选；`r2`：包含其余 B 域变更、精修后的终轮候选。三个版本的已构建文件名、SHA-256 和脚本均可核。修复后的两轮都从完全相同的正式新档输入重新游玩，不把旧录像复制成第二轮。
- 各有 17 / 42 / 73 公布随机种源 × 2 种设备，沿正式生产入口走吐纳、开气穴、1–5 层、战果装备、同敌试演、原层真战、主动手控失利、重试、归山、只在最后刷新。17 换丝剑；42 拒绝换装；73 换上再撤回。种源样本**预置正式 createInitialState 生成的不带进度的 V21**（无修改资源、装备、资格），固定日期和随机数，不等于无初始注入。
- `base-natural` / `final-natural`：额外真正没有任何起始存档、没有替换时钟或随机数的一桌面一触屏，两端各亲走完整流程。触屏是 Chromium 的触摸视口；不把这些合成旅程声称为真实玩家。时差与画面位置不限，但结算与身份核对不减。
- 每个样本 `00-home` 到 `19-reloaded` 的 .jpg 为真实截图；`continuous.webm` 是浏览器连续视频，不是截图合成；`input-trace.zip` 是 Playwright trace（不录个人信息）；`observations.json` 含逐笔输入、DOM 战果、真实 Console、网络清单与每份证据的摘要。
- A/C 工作边界：原有战果试装、保留、换回、试演和重战为**已经可点**；B 的外观、新事件事实或新故事字段没有正式入口时只能称“API 可调用”。第 4 层丝剑确实归己，第 5 层另一次奖励才是重刀；不把“两件在同一段战果内列出”说成第五层发两次。
- 这里按总控冻结的 **本次组合基点** 验证：本轮固定第五层余额 405 石、青灵草 8、蚀骨藤 4，三次原敌战全部零重复发放。上一版 C 的物资基线 9/3 保留原样，绝不改旧断言让新测试过关。
- 默认验收 `node docs/development/V8-25B/browser/verify.mjs` 再根据 compact 记录逐场复算；`V825_BROWSER_EVIDENCE=/外置证据 node docs/development/V8-25B/browser/verify.mjs` 还校验逐阶段两份源数据、每张图 SHA、连续视频和 trace。复核错误路径：上述命令加 `--negative` 必须返回非零并指出 `wrong beneficiary`，绝不让零增量或把旧剑的次数记到新件成功过关。

## 复跑

需要 Node24、仓外 Playwright 和它的 ffmpeg、可运行的 Chromium，以及独立冻结的生产打包 `dist`。在新目录生成证据（已有同名样本就拒绝覆盖）。`INPUT_TREE` 用于从**对应根**编译正式初始输入与只读参战解释器。正确性不依赖把任何新代码注入游戏页面。脚本区分已完成的真实流程和未完成的失败抓图，后者不计入成功样本。仅用于测试者的本机隔离存档。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export PW_PATH=/path/to/playwright CHROME=/path/to/chromium INPUT_TREE=/path/to/exact-source
node docs/development/V8-25B/browser/journey.mjs /path/to/immutable-dist /tmp/new-proof 17,42,73 desktop,phone identity-first
node docs/development/V8-25B/browser/journey.mjs /path/to/immutable-dist /tmp/new-natural 0 desktop,phone natural
V825_WRITE_FAILURE=1 node docs/development/V8-25B/browser/journey.mjs /path/to/immutable-dist /tmp/new-write-failure 17 desktop,phone isolated-quota
```

写盘负对照只在一份隔离的浏览器上下文内拒绝主键写入；从真实战果按钮提交，检测数据未发布与未扣款。原页面恢复后经正式 Store 明确重试，不把测试者的 Store 重试误写成第二个前端按钮操作。全域胜负/培养/传承由各专册实测，不能由三张短程新档推测。

功耗与联网沿 frozen V8-24B 真实 UI 脚本独立运行，照片及 `actions.json` 保存全部实际场次。使用归档中的正常第五层存档导入独立上下文，经过真实入口热载后明确断网重载，再次指定同一层、相同托管与装备；比较收益、生命、拍数。没有访问过的页面不宣称首次离线可达。冷首屏采用浏览器安静后、任何用户输入及观测器动态加载前的原生网络，另记同步构建 raw、gzip、Brotli；资源头在不同压缩协议下不混比。

原生后台观测请参见 `native-hidden.cjs`：另启新的独立 Mac Chrome 临时资料（本轮使用原生 Chrome 的新版无头模式）和只监听 127.0.0.1 的临时服务，正式控制入战后让测试控制窗口断开聚焦仿真，再切到同一真实窗口的空白标签，实读 `document.hidden`/可信可见性事件/正式战斗拍/Canvas 底图绘制。脚本只移走它自己创建的临时资料夹，不读日常 Chrome。不同于人工 `document.hidden`、CDP freeze、游戏内暂停或窗口失焦。运行方法：将本脚本放在新临时目录，`payload/dist` 放对应终版构建、`payload/fifth.json` 放本轮第五层匿名导出，运行 `node native-hidden.cjs rich eco still`。

补充的 `lab.mjs` 与 `lab.ts` 是**独立证据台**而非产品 UI。在两个真实尺寸的 Chromium 中亲点：同一 r1 的零、三、九雷实际造型 → 固定第 59 层同敌试演 → 选择一条尚待决定的雷痕。记录 120 Hz 正式引擎的整局时间、全部轨迹，分别问第一招（即使打空）、首个有实伤的根（若存在）与不存在的持有者；不把抬手动画算成伤害。试战前后 V21 逐字节不变；点取雷后正式事务只增加一次，重提交无新增，未装入的雷不自动加入已付形体。至于晚期培养，所用领域样本有受控资金、境界与既定掉落，**不是**这批桌面/手机八场产生的自然晚期。可用同一构建的源目录和领域样本复跑：

```sh
node docs/development/V8-25B/browser/lab.mjs /absolute/final-source /absolute/api-fixtures /absolute/new-proof
```
