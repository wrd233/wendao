# 器随人道 · 钟、输入、原物与屏幕如何对账

## 四种证据不可混用

- **原版自然档**：全新的 Chromium context、真实产品入口、空 V21；只固定世界日历与仓内同一 LCG 种子 17/42/73。战斗实时运行，没有填胜负、喂快进帧、加资产、调境界或修改生产组件。真鼠标 1280×800、真触摸输入的 390×844 Chromium 视口（不是实体手机）。从山门入塔，展开“备战”，本人亲控但不给攻击指令，五层真败；只在正式原地备战改托管，重新打同敌；随后再次点原敌试招。两次胜利都走正式入塔与落盘，不采用调试台或旧托管推算。
- **来源预制样本**：仅在原存档设置中导入公开 V21。无亲手吐纳旧档、八小时出关、已具锻造资源的早期档分别有原件。九道真实见证以同行原物九场已发生的档为入口，晚期境阶、已学方法与供给是明确制造条件，不称自然从零练出九劫。三条比较共用 `nine-provenance.json` 的同一人、同一物、同九个开放选择。每道由独立操作取或舍，未改结果字段。
- **隔离接口**：报价、同型原物锻造、名指实物的传统养成、九条取舍、落锤、等效重复和同敌封存都由 `src/store/natalCraft/index.ts` 完成。仓外网页只发请求，原文记录回复并从主 V21 回读；不冒称正式前端已有三雷按钮。之后经原游戏塔图赴约 50 层，实际原敌、药、兵形、托管和输入一致才比双方余血、拍数、胜负。高层失败是真失败，不以伤害量折算成“过关”。
- **呈现与兼容**：云端 Chromium 143.0.7499.0，Playwright 1.57.0。断网组先在线打开确需的备战、塔图与同敌真战，再切浏览器断网、从真实 Service Worker 重开并复战；只承诺**已暖路线**，不宣称离线首次进入任意未缓存世界。高密度组装入拥有可信战斗前沿的档，在 F61 直接观察正式 Canvas 的原生绘制。帧耗从清屏底纸的第一次 blit 到该 rAF 回调返回，含读数/布局尾段，不是纯 GPU 时间或实体手机功耗。模型仿真与外观两类证据单列。

## 两轮挑刺与复测

1. 第一次按旧合成 F4 档经验写的比较器要求丝剑和重刀同时由五层首次通关颁发。三次空档实玩全部拒绝这项假设：亲控到五层败，**此时前沿4，丝剑已入袋，真实来源为 `tower:4:0:0:tower:4:frontier:0`**；重新托管打赢才添重刀，来源为同格式 `tower:5:…`。战果页罗列整段所获属实，但不能直接解释成“本节点奖励”。只修核验与交接，不改掉落或玩家文案。三个基点不通过原样留在 `base-natural`；正式同敌再战的新一轮才是完整通过的凭据。
2. R1 在未穿的同型原物上报强化价 12 石，预览前后战斗指纹确实**相同**。真触屏撤回后钱包和等级没动，R1 却签出“已办”的实战票（现场未启动就退票）。R2 以字节相同的公开档做同一组事；只有 `not-confirmed` 且毫无扣款才为通过。`different-opening` 不能代替这项测试。正式修正在开已办态的票前核对原报价确实提交；结算接口仍须回到真实 Store。三路测后额外故意复递同票、显式等效 sealed 与撤回后再按，不能再扣第二笔材料。
3. 首轮 R1 高密度战斗的精简 Chromium 会答应 CDP frozen，却继续绘制（77→90）；该失败不能用组件的 `if (document.hidden)` 源码抵消。另用浏览器原生最小化及恢复，保留可信 blur / focus，量显示同一保活文档中的真实画数和逻辑拍；精简壳在最小时 `visibilityState` 仍为 visible，所以不能宣称它提供了保活 hidden。另测正式导航离开时浏览器送达的真正 hidden，明确那一条会替换文档。同一份 R2（构建清单 `5cc58e6be406b227fa1e2045a3297267e1055175c852d2b5aeda9ea43ae415a6`）另上真正前台的 macOS Chrome 159，在断开自动化聚焦会话后真实切换同一窗口两个标签，收到可信 hidden 与 visible；rich/eco/still 分别隐藏 1665 / 1654 / 1653 毫秒，正式 F61 拍数 72 / 72 / 78 与底图实画 30 / 23 / 25 都不动，回来后分别推进到 82 / 77 / 79 拍。三档均零后台绘制。Mac 拍的是 Retina 实际窗口，不拿它替代两种规定视口，也不声称完成该战。本包 `mac-native/` 含原始事件、六张屏幕像素、逐图指纹与复跑脚本。
4. 原图三雷首版只修银线，32/48 像素与新剑几乎无别。三雷、九雷各用同一母剑二次生成，改为三处凸银环、三簇焦棘。两轮深浅底原尺寸实测与原稿都在独立美术包，参考 [ART.md](ART.md)。玩家界面与实际采用归 C。

## 复跑（Node 24；独立非生产目录）

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
P=docs/development/V8-24B/visual
# 外部独立目录；WITNESS 是 forge 审计的 nine-witnesses.json；BASE_DIST / FINAL_DIST 为真正独立构建
node "$P/prepare.mjs" "$PWD" "$E/prep-r2" "$WITNESS"
export PW_PATH=/absolute/path/to/playwright CHROME=/absolute/path/to/chromium
export QA24_AUDIT="$E/prep-r2/sources" QA24_FIXTURES="$E/prep-r2/fixtures"
# 跨版本比较已封存的输入时，用发放包里的相同 fixtures：特别是 two-smith.json；不要重编开局日志当字节等同。
export QA24_NATURAL="$E/base-natural/desktop-17-world/05-rematched-first-win.v21.json"
export QA24_WITHDRAWN=after QA24_NATIVE=1
node "$P/browser.mjs" "$FINAL_DIST" "$E/r2-formal" desktop:17:world phone:42:world desktop:73:world desktop:17:wood phone:42:three phone:73:nine phone:73:twins desktop:17:profile-rich phone:42:profile-eco desktop:73:profile-still desktop:17:offline-rich phone:42:offline-eco desktop:73:offline-still phone:42:old desktop:73:away phone:42:gear
# 最终发布复核需指向最终微调密集内核后的 RELEASE_DIST，使用同一封存 F5 输入。
node "$P/browser.mjs" "$RELEASE_DIST" "$E/release-final" desktop:17:release phone:42:release desktop:17:profile-rich
QA24_PAID="$E/r2-formal" node "$P/browser.mjs" "$RELEASE_DIST" "$E/release-cues" desktop:17:cue-wood phone:42:cue-three phone:73:cue-nine
node "$P/verify-output.mjs" "$E" --complete
```

每个运行目录固定所服生产目录全部文件的 SHA 汇总，独立接线台另列源码哈希。前述 `QA24_NATIVE=1` 仅取消通用浏览器自动化工具的后台节流例外，不能替代真实文档事件。屏幕是原生像素，可信 pointerdown、宽高和 SHA 均复核；每笔存档是公开生成的原始 V21。冷启动在任何玩家输入前读真实同源 Chromium CDP 与 ResourceTiming，以收到完成的 HTML/JS/CSS body 对账。压缩估算请以性能专册为准，不充当 HTTP 实传。验收脚本仅在显式 `--out 路径` 时写一个全新文件；不会覆盖黄金结果。

下载包从 `gallery.html` 开始，场景内 `actions.json` 保存完整断言、控制台告警、点击、每份档与截屏，`transactions.json` 保存报价，`sealed-same-opponent.json` 保存逐拍实际命中与不同敌情结果。真正不可能从本轮证据确认的东西包括实体设备耗电、真人无提示识图概率、所有未暖路线的离线可达与所有敌情胜率。

R2 同一把 `old:relic_wooden_sword`、同一已遇原敌 F50：木守、三次、九次三场都败。木守 4,847 拍，敌余 73,891.0194，6 次真实拦招、0 雷伤；三取回锋 3,413 拍，敌余 74,980.0676，28 次留雷共 1,849.1522；九取分枝 3,413 拍，敌余 74,955.4555，29 次共 1,886.1206。同次倒下不表示打法等效，也不表示九雷总是最优。这不是人控高手或全地图胜率的证据。九次逐道选择、能否复按、原物 ID、此前背包和实战后余血均有原始交易。R2 的自然三种子均完整经历真正的 784 拍败、1,014 拍首胜、1,014 拍重战，不从受控晚期档倒推开荒表现。

最终发布候选另作双端短阶回放，构建清单 `d40b11e902d2aa6a49f69bbf82cb78bc25d16c694dfb2a7b16274df2ebe37e60`。用基点自然首胜原档再次实际 F5，两端均在 1,014 拍、余血75.0149结束，没有再发器物。真实冷请求 10 个，1,091,795 B identity body、1,093,614 B wire；独立基点同样 10 个、body 1,093,635 B，故发布脂重净少 1,840 B。无需因这次浮点等价内核提速而伪称旧的大回归发生在新二进制；格式 `RESULTS.json` 将阶段分别列出。

比较器 `negative.mjs` 在仓外临时副本只翻一个实拍字节，须报 `shot-sha`，不修改原件。`fixture-provenance.json` 分别列出基点重建与发放输入：金丹、无亲手吐纳两个样本逐字节相同；双原物养成的起点仅初始化日志载有当时的时钟和随机号，玩法字段相等。做撤回前后对照时仍严格使用同一份原始两锻档（不是重建档）。

最终版本另载入实战里落锤的零／三／九取三份原始 V21 各次，在正式 F50 各取两张交手过程原始屏幕（`release-cues/`）。每张给出屏前与屏后实读 HUD 拍数；截图并非指定事件恰好发生的唯一帧，别拿刀光像素证明雷伤。伤害、缘由仍由封存逐拍事件与实战终局核对。
