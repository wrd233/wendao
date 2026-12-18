# 万物有缘 · 实玩与接线台

这里的工具不在游戏启动入口，不负责出物、报价、计费、战斗、改存档或保存票据。正式界面没有同型原物点名控件。审计页只薄接 `listOriginals23 / previewOriginalAction23 / beginOriginalTrial23 / commitOriginalAction23`；切回游戏使用原有进度、装备堂、塔台和渡口。关闭这些审计文件不影响游戏。所有浏览器档仅本机临时生成，无私人数据。

### 复验

从检出目录运行 Node 24；Mac 先执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。使用系统已有 Playwright 包、真实 Chromium 及简体中文系统字体，若非默认安装，设置 `PW_PATH` 为其包目录、`CHROME` 为浏览器可执行文件。浏览器端口由系统分配，限制在开发展台之外。单次产物写入**新建空目录**，不要作为游戏 dist 内容部署。

```sh
P=docs/development/V8-23B/browser; E=/tmp/wendao23-local-evidence
npm run build
node "$P/fixture.mjs" "$E/fixtures"
node "$P/audit-build.mjs" "$E/audit-only"
QA_AUDIT_DIST="$E/audit-only" node "$P/play.mjs" r1 "$PWD/dist" "$E/fixtures/near-frontier.v21.json" "$E/r1" fresh frontier lifetime
node "$P/inspect-output.mjs" "$E/r1"
QA_AUDIT_DIST="$E/audit-only" QA_VIDEO=1 QA_EXTENDED_LOSS=1 node "$P/play.mjs" r2 "$PWD/dist" "$E/fixtures/near-frontier.v21.json" "$E/r2" fresh frontier lifetime
node "$P/inspect-output.mjs" "$E/r2"
QA_AUDIT_DIST="$E/audit-only" QA_WITNESS_DIR="$E/r2" node "$P/play.mjs" r2 "$PWD/dist" "$E/fixtures/near-frontier.v21.json" "$E/gift" gift
node "$P/inspect-output.mjs" "$E/gift"
```

`inspect-output` 常规只读；输出目录内删掉任一图或改一字节即应失败，改用丢弃的未过尝试也应失败。航线读取 Chromium 导航/资源时间和 CDP 数据；游戏只允许同源本地 GET/HEAD，无云存档调用和部署。手机是 Chromium 原生触控模拟 390×844（不是实体机）；桌面鼠标 1280×800。浏览器命中测试和可信 pointerdown 贯穿换页留存。档案按可复算的工况分开：

- **fresh**：空存储，不导入、未改时钟、无注入。本人在仙山点吐纳、入塔，选择原有托管，真实结算一层。
- **frontier**：从游戏原有存档设置导入 `near-frontier.v21.json`（炼气、F4、旧竹未领重刀与丝剑）。原游戏 F5 首胜同时存入两件及其批次位置。用真正的主兵架试换、取消、确认佩戴，通过塔图点名 F5，结算后不重复拥有或升星，重新穿回旧竹并刷新。在固定比较档仅冻结日历时间使离线差值相同；实时帧/输入/录像不快进。较高既有 `frontier.v21.json` 另作反例：首战及换刀重打都 **1** 帧结束，只证领物，不证战斗差异。
- **lifetime**：合成的炼气圆满/小周天/F5、6800 石/80 魄/100 青草检查点，无任何原物附加账、已用或雷痕。一件逐步题名，从零正式锻出第二普通原物；在原游戏开筑基劫、中途真刷新并续护，只有随身旧竹得一次机会。定向寻双生，命名、单独升星、试战、撤换、旧契未断，暂缓再读、取雷、正式落锤，换请求和显式 sealed 不重扣。R2 补真实配戴/落锤后同敌回战、一次显式写盘失败和同票重按。跨世之前仅以 V21 真实导出为原件，另制“后期已够轮回资格”的公开合成检查点，代码逐字检查该检查点未改原物账，接着由游戏既有渡口真实确认兵解。不能将提供的境阶称作自然练到、将投影称为已重逢或将种类视为原物。
- 所有压缩包内的每次交易、完整合成存档、战斗输入输出、截图校验值与失败尝试给复算使用。正式前端仍须为额外原物点名、展示具体交易得失、提示已在借/已离身/不在正式可穿状态；大图仅候选。

### 另行验证的反例与录屏

- `QA_EXTENDED_LOSS=1` 的正式路径在原第五层收奖、换重刀和试装之后，从第六层逐场靠原有托管打到第十层，再以本人亲控且不给主动招式；真失败后在主兵堂穿回旧竹、同层显式重选托管并再打。前后输赢同时换了输入，不能说是“只因为新剑差/旧剑强”。
- **gift** 从另一动作流的真实炼化档分支，不声称同一物同时被带走又被赠出。原游戏拜师取得亲传 UID，再通过原物操作确认赠出；同型新得有另一 UID。实际渡口兵解、签定新世命格后在原有信灯走访持剑的清玄；看见旧剑不等于夺回。
- `QA_VIDEO=1` 从 Chromium CDP 实时取真正像素，原场景与审计入口分开。为可下载体积，桌面录像下采样到至多 900×600、手机至多 390×844、最多 850 帧；关键截屏保留完整 CSS 视口，完整过程见时序。无远程写入；由于 Playwright 禁用 Service Worker，控制台会保留相应告知；Chromium 自带 CSS overflow 警告也不隐藏，与页面脚本错误、404 分开。
- `measure-network.mjs BASE_WITH_FRESH FINAL_WITH_FRESH OUT` 复算冷导航两台机的 CDP 与 ResourceTiming 完整字节（无 HTTP 压缩）；不拿压缩估算或导航中途未到齐的数作为通过值。

完整的挑刺原因、不可过度解读的证据和前端补控件建议见同目录 [POLISH.md](POLISH.md)。

浏览器的筑基九击只计**一场**。另包正式规则的九场逐次样本含跨三世的开劫/81 道雷/六次镜像实战和每次前后档；不要把规则样本当作同一段屏幕录像，或把同一场九击当成九次炼化机会。

同机还有并行构建和全仓回归时，建议在命令前统一设置 `export QA_SERIAL=1`；它只让桌面与手机依次执行，不改变原游戏算法、控件、可见条件或验收断言。截图与视频的尺寸及实际请求按每份回执计算。计数按独立测试运行，各轮不能拼成同一人生时间线。
