# 夺脉 · 两轮实玩与精修

先看手机：[旧战场](screens/baseline/phone-fight.jpg) → [首轮布阵](screens/round1/phone-preview.jpg) → [终版军令](screens/final/phone-order-flank.jpg)。过去竖屏一开战就要找敌峰。现在己方在下，敌方在上，十六处落点开局同屏。可以先「暂歇」画出一条令，再点「继续」看它如何落地。

## 怎样打，而不把一张图当成一局

三套均为生产包，基点不算精修轮次。每条路径开独立 Chromium 上下文，只有站内回环请求。通过游戏存档页导入合成 V21，从仙山进山河、再进宗门；不读玩家数据，不注入游戏动作，不跳转开发沙盒。桌面 1280×800、鼠标；手机 390×844、DPR 2、单指触控模拟。截图按原视口 CSS 像素保存，浏览器直接压制 JPEG。帧动画、战局时钟和手势走实时时间；固定 Date 让合成档不因运行日期改变。

| 制品 | 实玩路径 | 输入次数 | 实拍布局采样 / 保留实图 | 可见控件中心命中 |
| --- | --- | ---: | ---: | ---: |
| [基点](browser-baseline.json)，11a3ac41 | 原入口、三阶存档、原战局 | 104 | 18 / 18 | 375 / 375 |
| [首轮](browser-round1.json) | 正式战、分阶、满配、演练、停表对照、极静各双端 | 330 | 88 / 36 | 1,210 / 1,210 |
| [终版](browser-final.json) | 同样六条路径，并加拖拽连点、行军中重温、预览位置与按需加载检查 | 334 | 88 / 36 | 1,210 / 1,210 |

所有采样保留 SHA‑256。报告内有 `name` 的对应 `screens/{baseline,round1,final}/` 下同名实图；只标 `capture` 的保留取样编号和测量记录，避免重复画面。头两组来自改动前、改动中的实测，不拿终版倒拍。弹层只检查最上层活动区域；有意可平移的画卷和堂内滚动区域以 `clipped` 单列被裁控件，不拿它们充命中数，仍检查控件尺寸。外层溢出、边缘越界、中心被遮、最小触控边小于 44px、所列技术词、页面异常、控制台错误和失败请求均使终验失败。Chromium 对既有图像元素 overflow 的一条警告在基点就出现，非控制台错误。

## 首轮实玩批评 → 二轮改动

1. **主峰要能读完名字。** 亮框第一轮中心对得上，最大误差 0.35px，但手机 90px 高的框底压住「青玉主峰」；预览「50% · 16兵」还被框顶穿过。现在按棋子、地名和当前军令分别留边，拖住时显示目的地和将派人数，提示也区分松手与第二次点选。对照：[首轮](screens/round1/phone-learn-preview.jpg) / [终版](screens/final/phone-learn-preview.jpg)。
2. **棋盘不跟着话多话少挪动。** 首轮从「我方」读到「中脉」时，手机真实棋子中心从 y=449.09 移至 461.43，桌面读到敌峰时也跳了一次。固定引导区高度后，三步认峰的我方 y 坐标手机为 456.49 / 456.49 / 456.49、桌面为 588.47 / 588.47 / 588.47。看[手机我方](screens/final/phone-learn-home.jpg)、[中脉](screens/final/phone-learn-center.jpg)、[敌峰与势头](screens/final/phone-learn-enemy.jpg)。
3. **不要给新掌门两个相同入口。** [第一轮](screens/round1/phone-novice-sect.jpg)页头和主行动都叫「夺脉演练」，左侧还有一截比字长许多的红条。[终版](screens/final/phone-novice-sect.jpg)只留眼前一步，近山缩为短签，之后从页头重温。首脉三句报捷后，[亮框](screens/final/phone-report-spotlight.jpg)与弟子堂按钮中心重合；返回不再重复读信。
4. **满配仍要看见最紧急的一座山。** [首轮](screens/round1/phone-peak-sect.jpg)图横跨三列，两侧地名各露半截。改作[分卷吸附](screens/final/phone-peak-sect.jpg)，按告急所在卷定位。青崖剑宗宗道七阶，16 脉、10 名真传、24 名外门，山河图和宗门显示同一处外宗来犯，四个次级堂口收在底边。[桌面](screens/final/desktop-peak-world.jpg) / [手机](screens/final/phone-peak-world.jpg)。
5. **只给下一令让路。** [首轮暂歇](screens/round1/phone-preview.jpg)敌将对白盖住上方朱砂主峰，拖线时五个长地名连成一行。窄屏为军令预留空间，布阵时收起开场对白，预览与简称避开投影。比较[手机首轮](screens/round1/phone-order-flank.jpg)与[手机终版](screens/final/phone-order-flank.jpg)，看[桌面发兵](screens/final/desktop-order-flank.jpg)。
6. **山涧不能像悬空两截管道。** [第一轮合围](screens/round1/desktop-learn-siege.jpg)中间两道矩形水纹抢过了兵线。演练专用地貌改薄雾，正式地图保留过桥关系、两端消隐。对照[终版合围](screens/final/desktop-learn-siege.jpg)、[占脉墨晕](screens/final/desktop-occupied.jpg)及[法相](screens/final/phone-avatar.jpg)。
7. **拖兵后那一下不能丢。** 调试时手机扫过两处兵源后立刻点常速，有一次停在常速 8 秒；隔一帧抓图后不能稳定复现，不能据此判断频率。终版顶栏用真实指针抬起确认。另在极静场景拖兵后不等动画、不抓图、不重新查按钮就直接点倍速，实际切到 1.5×，兵已离峰，暂停时间未变。看[暂停与疾行](screens/final/phone-fast.jpg)、[极静](screens/final/phone-still.jpg)。

8. **不能为触控牺牲键盘。** 第二轮复核发现地图的空格快捷键会吞掉已获焦按钮的原生激活。修前双端都卡在暂停，等待 8 秒未恢复，错误保存在[诊断](browser-diagnostics.json)中；修后用同一个已获焦按钮连续两次按空格，分别继续、暂歇，焦点不移。

## 不是表演胜利

- [从正式战重温](screens/final/phone-reopen.jpg)：暂停时先下令；在命令已发、行军未动的时刻进入演练，再跳过。时间、倍率、兵力、16 处归属、香火与阵势逐项相等，覆盖期间原画布无重绘。另在进行中的战场中途重温，退出后继续，不补算演练时段。
- 真实玉壶浅脉：首令灵犀，拿下西侧营地，切锋矢、两路压敌峰、开启疾行、释放水系主帅大术，再处理渡口。首轮桌面 18.52 / 手机 18.36 战局秒；终版 18.52 / 18.26 战局秒。主档新得 `jade_spring`，亲征胜场加一，首胜香火 +120、灵石 +400；后续供奉单计。[桌面归山前](screens/final/desktop-won.jpg) / [手机归山前](screens/final/phone-won.jpg)。
- 学习路径：先从山河图点入跳过，不记完成；再从宗门三步识山势，以真实投影坐标派兵，反扑时放法相，再分两翼攻主峰，见到[每分钟供奉预览](screens/final/phone-learn-reward.jpg)。两设备首发翼相反，分别验证按住拖送和点两下。再次从宗门、山河图重入均可跳过。实际约 28.2–37.9 秒/局是脚本主动点读，不是玩家读完时长。
- 不靠自身坐标公式验证自身：在浏览器只读记录真实画笔绘制兵数时的变换矩阵，换算 CSS 像素，再与屏上亮框中心比。终版最大差 0.38px，气泡与三处兵力均未重叠。分辨率误差保留，不写成零。第一轮的中心本来就准，修的是**框边留白和切步稳定性**。
- 主档隔离双证：自然运行时，15 秒自动存档与被动成长仍在，主档及滚动备份会动，报告列出实变顶层键；逐项比对宗门权益，单独扣除随时间增长的弟子差事进度，不跳过产业、香火或战绩。另一路派发页面生命周期事件停住基础挂机计时，保留真实动画和操作；演练全程只出现 `wendao:sect-lesson:v1` 一次，恢复后立刻再次触发正常保存，前后完整 V21 的 SHA‑256 相等。整档对照见终版的两项 `save-held`，学习期间的独立写入见 `isolated-write-keys`。
- 画质：桌面雅韵、手机清简省电；极静在双端另跑。手机 DPR 2 的战场实测 488×1055，极静 390×844。页签隐藏通过真实浏览器内注入只读 `document.hidden` 状态和 `visibilitychange` 事件验证，持续至少 1.1 秒，前景与底画合计 0 次绘制，战局秒数不变，回来后恢复。不是物理手机待机、系统能耗或操作系统真实切后台实测。
- [脚本诊断](browser-diagnostics.json)：第一次脚本把 15 秒滚动备份当了异常写入，还把弟子差事自然推进的不足一秒当成导入不一致。已按保存逻辑分离备份和业务写入，导入只容许极短的被动进度与已占地供奉差；整档字节等价另用停表并强制重存验证。没有改动正式保存代码或关闭断言。终版预检时山河图开卷遮罩在自动化点击前自行退场，改为让 1.5 秒开卷自然播完再操作。这不替代演练的跳过与重入，两者仍真实点击。

## 复查

仓库根目录执行。第一条只校验已有证据，不改图；实玩要求已有原锁依赖和生产构建，缺浏览器或断言失败非零退出。

```sh
node docs/development/V8-15B/browser-evidence.mjs
p=$(mktemp -d)
npm install --prefix "$p" --no-save --package-lock=false playwright@1.62.1
export PW_PATH="$p/node_modules/playwright"
"$p/node_modules/.bin/playwright" install chromium
node docs/development/V8-15B/browser.mjs final
# 下行传入刚打印的 evidence 目录
evidence=上条命令打印的目录
node docs/development/V8-15B/browser-evidence.mjs "$evidence"
```

本次 Linux x64，Node 24.24.0，Playwright 1.62.1，Chromium 143.0.7499.0（仓库外 `@sparticuz/chromium@143.0.4`，设 `CHROME` 为解出的可执行文件）。可设 `V8_DIST` 指向构建产物。单跑任一路径可在 `final` 后加 `disclosure`、`peak`、`lesson`、`held`、`battle` 或 `quiet`；仅跑部分不能当完整验收。复用 V8-13A 的隔离上下文、触控、原生截图与存储观测。模拟触摸不等于实体手机，未用浏览器用户资料或玩家档。
