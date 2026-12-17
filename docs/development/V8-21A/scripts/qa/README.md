# V8-21A：可复用的实机回放

**对象和边界。** 在两个干净工作树中分别构建生产版本，固定基线为 `87c32321d17026593ebbfd51e6aaaccc77696480`。测试工具只读取目标树的构建产物、启动自己的回环静态文件服务器；不打开既有服务、展台或云端存档，不要求改动 React/路由/依赖。每个场景有独立无痕上下文，不使用用户浏览器资料夹。Playwright 和 Chromium 可使用机器上已有的版本，不需将它们装成游戏依赖。

**固定材料。** 12 个主要合成 V21 档、2 个额外的四项开局/领取顺序对照档及 1 个真正空存储开局。生成器真实调用基线 `createInitialState → serializeSave → parseSave` 并核对核心字段。游戏内日志可含随机时间戳，所以合成输入丢弃叙事日志，不改玩法。先生成一次，三轮使用同样的字节。固定时钟只固定浏览器 Date；游戏定时器、实际帧、按钮时窗和物理输入正常运行。归来档的上次存储时间刻意设在这个时间的 8 小时前，**不是实际等待 8 小时**。截图是已建游戏，不是夹具示意图。

以下命令中的所有变量均为本地路径；证据目录请置于仓库外。macOS 命令先导出任务书指定的 Node 24 PATH。

```bash
# 每棵树已使用 npm ci、npm run build，BASE 与 CAND 均指向项目根。
QA="$CAND/docs/development/V8-21A/scripts/qa"
node "$QA/make-fixtures.mjs" "$BASE" "$OUT/fixtures"
# 检查可重复生成的字节（两个独立目录应无差异）。
CHECK_DIR=$(mktemp -d)
node "$QA/make-fixtures.mjs" "$BASE" "$CHECK_DIR"
diff -qr "$OUT/fixtures" "$CHECK_DIR"

# PW_PATH 指 playwright 包的绝对目录；CHROME 指 Chromium 可执行文件。
export PW_PATH CHROME
node "$QA/browser.mjs" baseline "$BASE/dist" "$OUT/fixtures" "$OUT/baseline"
node "$QA/browser.mjs" round1   "$FIRST_DIST" "$OUT/fixtures" "$OUT/round1"
node "$QA/browser.mjs" final    "$FINAL_DIST" "$OUT/fixtures" "$OUT/final"
# 四项开局的额外对照：实际冲穴、试装保留/换上再复原；不算在每轮26档内。
node "$QA/browser.mjs" final "$FINAL_DIST" "$OUT/fixtures" "$OUT/final-opening" openingChoices
node "$QA/browser.mjs" final "$FINAL_DIST" "$OUT/fixtures" "$OUT/final-priority" fixedCompetition
# 仅诊断某个档（不替代整轮）：
QA_DEVICE=phone node "$QA/browser.mjs" probe "$FINAL_DIST" "$OUT/fixtures" "$OUT/debug" dew119
```

在三轮后运行 `node "$QA/index-evidence.mjs" "$OUT" baseline round1 final` 校验保存图像、输入哈希及认证手势。如有独立补验，将其目录名（例如 `round1-retake`）追加以分别统计。核对 `summary.json` 的 `complete`、逐 profile 的 `ok`、端口/清理、HTML 与 JS/CSS SHA-256。每次打开的是独立无痕上下文；手机采用 Chromium 的 390×844 触摸模拟（不是实体手机），桌面 1280×800；DPR 均为 1，截图没有裁切或拼接。每个 `actions.json` 含实际可信指针类型、已刷新存档摘要、页面目标/高亮、截图 SHA-256、未处理异常、资源 HTTP 错误和任何被拒请求。Playwright 的滚动定位不等同于测试物理手指滚动的手感。服务器拒绝非读静态文件请求；浏览器测试拦截跨站、云后端、非读请求，阻止 SW；关闭时释放上下文、浏览器和临时端口。

|代号|前置和真实操作|不应误读成|
|---|---|---|
|fresh|全空上下文；开第一章，实点前往、山上吐纳，查进度与重读|不是强制用户先玩该项|
|noBreath|直接装入筑基、其他四项已达且无吐纳记录的档；实点补吐纳，查看收据/重读|不是靠 realm 值补造真人点击|
|crossFoundation|从已满足渡劫条件的炼气末构造档开始；实际破境，实点护持，跨境后重读第一章 4/5|不能据此声称从空档全程手打到了筑基|
|sword|已达剑道实证、通才兼修未满；点第二章破金丹目标；检查可用破境门与实际心魔邀战|只核实可进入，没宣称赢得心魔或金丹|
|tower5 / tower10 / towerDone|最高/拓印 5/5、10/5、10/10；点名第二章拓印目标，分别检查入口、实点拓印并刷新、已完成无跳转|挂载与否是 DOM 实测，不是纯函数的承诺|
|sect0|宗道零阶、石足；查看立名项与其门槛；追踪到的门槛容器与可命名输入是两件事|看到立宗条件不是已能取名|
|dew117 / dew119 / dew120|三份第一章可领奖档，只点玩家选择的路径。记录露/石/器魄实收、是否锁选择及刷新；候选 119 腾两滴后重领，120 选另一支|旧页面尚未解释容量拒绝，不能算消息已接入|
|return8h|真实序列化的 8 小时前存档让生产页面自行结算、打开简报、查看收支并点击首选|不把后台增长当真人亲战/手点|
|fixedCompetition（增测）|V21 载入时117露，小周天固定奖 +1 先自动到账；随后在真实章赏页点守仁|旧版截断成 +2，新版应按点击时118露重新判断，不能锁选或发石|
|openingChoices（增测）|给炼气档一件已持有的可替换主兵；实际冲开首穴、比较而不换、保留旧剑、真的换上后换回、重读|玩家主动选择与仅有库存分开；不把现有藏剑阁冒充新指引面板|
|secondLife|构造转生且已记第一章选择和宿敌胜利的存档，切回历史章节、展开并验证两按钮不可领奖|并非浏览器从凡人打到兵解；真实转生规则另作自动化复核|

未接入的统一下一步查询、显式保留旧剑/看过比较的瞬时意图、结构化领取拒因、新出关分层，只由接口与用例证明，不在截图上补画。在总控完成消费替换后重跑本脚本；若总控修改控件 DOM，请对应技术身份更新选择器，不通过改写玩家文案让测试通过。

### 冷启动的实际网络读数
对 fresh 使用 Chrome DevTools Protocol 从导航前记录，在山门首次可见和无输入网络静稳时各采一次。原生 Performance Timeline 由隔离世界只读取得（不使用被测试时钟替换的页面门面）。逐个核对 CDP dataReceived、HTTP 状态、缓存/SW、编码、原生 encodedBodySize、decodedBodySize；CDP 的含响应头字节和 Performance 的估算传输字节另列。只数实际 index/JS/CSS，插图、交互后加载、SW 预取和公网时延不在该比较内；本地服务器不回 gzip/br。保留原实玩基线，另存冷启动基线即可：
```bash
node "$QA/browser.mjs" baseline "$BASE/dist" "$OUT/fixtures" "$OUT/baseline-cold" fresh
node "$QA/compare-cold.mjs" "$OUT" baseline-cold final
```
