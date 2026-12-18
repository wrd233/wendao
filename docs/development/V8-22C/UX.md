# 山中第一日 · V8-22C 验收记录

基点 `619534ce44add5ab9bba6cecfd4fa71db82fb5f4`，V8，存档 V21。独立副本和空浏览器上下文。输入包、历史参考、影像、构造存档和日志放仓外。附件解压后从 `index.html` 看三轮对照，点图查看原尺寸。建议先看 `final/phone.webm` 的第五层，再看 `keep/phone-identity.jpg` 和 `undo/phone-undo.jpg`。

## 玩家第一眼

仙山保留丹田和一句「轻点丹田，吐纳一次」。灵气不足时可以再点，也可以等。足够后指向灵海穴，打开内经图就能看到消耗和聚气变化。归山后看敌人，登塔默认沿用真实托管设置。第五层破敌，地上两件兵器都有名字，先看推荐的一件，换上或保留都能当场再战。主线以外的入口放进游历山门，仙途录可改追踪或自由修行。没有改开锁条件。

### 最不满意的三处

1. 第一轮仙山仍同时喊玩家破境、吐纳、进塔，手机还有两个锁妖塔入口。收起初期旁支和重复捷径，往事从山门找回，真实来信保留提示。灵气变化和下一步分开显示。对照三列 home。
2. 第一轮经脉图指向已选穴位，玩家真正要点的是下面的冲穴。聚光移到已挂载且可用的冲穴键，暂收起旁边无关的修行入口。操作后显示真实消耗，回到自由探索。对照 node、opened。
3. 第一轮战果最亮的是进第六层，新掉的两件武器上下排，像两行战报。改成并排器物，推荐的一件下方写「试试新招」，另一件可看得失。下一段降为素边。试装内主次操作纵排，旧武器有名字，点图能查持有数、来源、用途，收起仍留在试装。对照 five、compare、decision。

### 可复核的观察

每格是快照／第一轮／精修轮。文字量取对应截图时 body.innerText 去空白后的 Unicode 字符数，数字和标点计入，包含卷内可滚内容及原生弹窗背后的文字，属于首屏状态的上界。全路径逐帧数值在附件首页。框按独立包住一组操作的面板手数，不计工具栏、小图标、场景画框或单键。主操作按能直接推进本步、同等强调的选择数手数，0 表示没有直达入口。两端结构相同。

|画面|桌面字符|手机字符|主要操作面板|同权重主操作与对象|
|---|---|---|---|---|
|初入仙山|74／81／53|74／81／53|0／0／0|1／1／1 吐纳，精修去掉旁侧山峰干扰|
|开穴|119／109／92|102／92／82|0／0／0|1／1／1 冲穴|
|塔门|124／91／76|120／87／72|1／0／0|1／1／1 入塔|
|第五层|183／162／163|146／125／126|1／1／1|0／2／1 推荐试装，仍可点另一件|
|比较|303／232／235|299／195／198|1／1／1|1／1／1 换上，保留是次操作|
|仙途录|204／99／112|204／99／112|1／1／1|2／1／1 原版两处前往，现为看破境印|

两轮自然旅程各端 11 次输入，包括最后打开仙途录。吐纳 1 次，提示到开穴键 1 次、执行再 1 次，归山 1 次，提示到塔门 1 次、入塔再 1 次，试装、确认、原敌再战各 1 次，归山开卷 2 次。保留路径多开合一次物品详情，撤回多按一次换回。旧版五层战果没有试装键，实玩经归山、回塔、备战和选兵绕行，自动进度已到十层。原版这段无直接同敌点击数。未用十层战况做第五层强弱对照。

三轮自然档都从空白开始，同一初始配置，操作时间、灵气溢出和战斗帧会变。定点比较另用 21A、21B 的同源输入，见各 actions.json 的 input 或 run.json 的 native-import。基线 A 用 probe，因输入快照已有 21A 修正，不能套用其远古版本应当误路的断言。实测基线持剑和五层已能正确定位。第一轮开穴指向已选节点为一次多余定位，双端相同。精修主路与定点用例未见误路，宗道零阶到分身差事，拓印在 5 层到登塔、10 层到拓印、完成后无重复按钮，持剑破境到仙山雷劫印。章节选定目标后一次跳转，主线历史需先切页展开。没有把手动打开历史的步骤算作直达。

## 接线和边界

- 首页使用主线首口的轻量判断和现成 meditationMastered，已有记录、明确追踪及后续决策按需读取 nextAction。仙途录明确点选用 chapter，出关用 offline。首页和出关都不凭持有一把兵器推定看过比较。opening 仅在内存记录本次操作，换档重置。比较、选择、撤回、实际起战、归山分开记录。第五项洞府邀请由引擎决定，确认中、已跳过或自由探索时收声。重载后无法证明的体验不补写。收卷、归山和问号重开不强迫操作。
- 任务奖励使用 previewChapterReward 和 settleQuestReward 重读。119 滴给出还缺 2 滴，另一项能选。消费至 117、刷新并领守仁，实收 3 滴及 120 灵石。120 与固定奖先占至 118 另测。选择后才可迎战宿敌。无吐纳跨筑基刷新仍为 4/5，保留亲手吐纳和明确确认的 8 灵石补结。原任务和章节奖励各自独立。出关首屏只提一次离开时长、重要收获与去向，展开才看收支和停炉记录。
- 锁妖塔从一次真实战斗的前后状态取得 readTowerSettlement 和分段回执，战利品按 ID 汇总。compareLootLoadouts 给候选，previewLoadout 展开实际属性与兵形，equipDecision 重读持有及槽位。原装青竹本命剑换流莹丝剑时本次一击 24 → 26，会心 16.6% → 8.5%，兵形仍为御剑。第五层重战前后灵石都是 405，双武器未再发。自然档灵气溢出会积累小数凝露，核对完整滴数，实际回执与固定输入另审。不能从单次胜负推断新装必强。
- 擂台取 arenaVictoryReceipt，首胜与复战各自给出已到账内容，旧匣排在前面。新匣来源随本次对象保留，旧档没有出处就只写待领。三件同时可见，可暂缓。神傀面用饰品面具，满星满炼再得实收器魄 80、天机碎片 5。没有引入实验经济。64 件素材走原有 ID 和按需加载，图鉴、装备与战果使用同一查询。素材探针只验证加载与解码，未声称逐件自然掉落。
- 场景独有样式移到 scene-stamps.css，随场景加载。没有新增重型模糊。关掉全新档空闲时批量猜测下一场景的预取。旧档可继续利用预取。保留剑道等专属教程与原舞台，战斗、存档、经济、依赖和构建配置均未改。

## 教学盘点

以空白档的实际动作带出前四项。其余按已阅记录和玩家进入的场景呈现，问号内容按需加载。主线指路不再同时盖首次说明。问号可收卷，选择「在画面上指给我看」才点亮已挂载区域。直接操作、关闭引导、Esc 或归山均可退出，再点问号重看。局部列表自行滚动。已打开的确认、剧情或出关优先。目标未挂载不会伪报成功，超时有返回提示。中断后可由当前目标或问号重开，未添加跨设备的逐步教学存档。

下表每行对应 `help-final/<标识>false-help.jpg` 和 `true-help.jpg`，false 是桌面、true 是手机。带定位的行另有 -spot 实拍。report.json 记录每次关闭和重看。输入由持剑档派生，终局境界、飞升、已阅与开放系统为构造值。仅证明终局入口和焦点，未以此证明自然通关。桌面用 Enter、手机轻触，两端减少动态效果，Esc 收起再开再关。30 次最终焦点均回问号，28 次通用聚光均有焦点且无并存弹窗。

|标识|触发与目标|看到的变化或下一动作|
|---|---|---|
|meridian|首次开穴直达灵海穴冲穴键，问号定位丹田或可开穴|吐纳、冲穴看产速|
|combat|首次登塔及问号，塔门或结算|看敌人、登塔，自动和亲控可切换|
|gear|战利品实物或问号的月窗|对照原装，确认或保留|
|arena|问号定位登台键|按风险选对手，台词点开|
|school|入门或问号定位门派牌|先看门规与所长|
|alchemy|炉心|看火候，保留丹道专属流程|
|clones|分身差事|查看当下去向|
|sect|立宗条件或地图|检查归属，保留宗道专属教学|
|cave|洞府地格|查看邻接影响，保留阵道教学|
|market|道心偏好|查偏好或物价，鬼市沿用原流程|
|codex|藏品区|点藏品查资料|
|refining|祭坛上法宝|换承雷物，确认才开炼|
|talents|星宫|选宫查连接|
|laws|法则开启键|查需要的道韵|
|prestige|原有轮回说明|收卷重开，不引导不可逆确认|

仙山吐纳的提示直接可按。仙途录通过当前动作、缺口和可展开行迹解释，出关用收支明细，战果用入袋明细与试装得失，择宝用「如何选？」和每件实收预览。这些入口随页面恢复，不增加轮播。独立的剑道 SpotlightCoach、SwordTutorial 继续原流程。专属玩法内部的每一分支未逐条重玩。

## 现场证据

|目录或日志|输入及观察|
|---|---|
|before、round1、final|基线浏览器人工逐步指令和两轮生产构建。桌面 1280×800、手机 390×844。每步有原图和 localStorage，后两轮另含点击序列和 WebM|
|keep、undo|保留原装、详情收起和撤回。撤回来自精修过程中的构建，最终构建另用 quest-extra 验证藏剑阁换回重载|
|quest-before、quest-first、quest-final、fixed、quest-extra|原 A 浏览器主套 13×2，另加固定奖励竞争和换回 2×2。初版对照抓取五个重点样本。输入与断言见同目录 adapter 及 quest-fixtures|
|makeup、reward-browser|补结用无吐纳档预先标记五笔后续固定奖已领，以隔离补结，双端 75 → 83、archived、章赏未动、刷新不再显示。写入失败用浏览器临时拒绝含选项的保存，弹出本地存储不可写提示，未入账。恢复后连点再刷新只入账一次。失效和换档竞争由原 questActions.test 覆盖|
|beforeB、arena-runs、tower-one、items-final|B 接线模式，最终 14 个场景、58 张图。首胜、旧匣、复战、三个原件、未解槽位、换刀原层和第 45 层败退。post.log 的 12 项独立重算通过。negative.log 故意使库存错一件，在 desktop-gold.stockAfter 拒绝。唯一浏览器警告为隔离环境阻止服务工作线程|
|edge4、recovery|满炼导入后领取再重载。亲控点极闪，模拟 hidden 和 visibilitychange，暂停 1.3 秒画布调用 3286 → 3286，恢复至 5435。双端中止经脉模块加载，出现山雾未散，解除拦截后可重试或重载、进入经脉并归山。脚本允许重新入山兜底|
|power-rich、power-eco、power-still|共 12 个构造档场景。前沿五层胜、换刀原敌、45 层败退，双端六组记录跨三档逐项相等，详见 power.log|
|art、item-catalog、loadout、reward、loot|原 B 的资源解码、目录、配装、抽样和回执审计。独立探针与游戏实拍分列|
|arcs、dao、projection|天道校验、经脉审计和投影回归。后者 280 局、5425 步，系引擎仿真|

首屏和战斗手势均为桌面 Chromium 与触摸模拟，没有实体手机、真人留存、真实操作系统睡眠或线上环境数据。检查旅程各帧根尺寸与 B 组全部截图，无外层滚动。文字宽度扫描标出的吐纳百分比和穴位浮签位于小型锚点之外，回看原尺寸图可见完整文字。geometry.log 又检查了初入和开穴前后的文字矩形与视口、各级裁剪容器，双端没有越界。抽查小屏三选一、战果、拒领、当前目标与出关，未见关键文字被截断。未覆盖任意字体放大和任意宽高。未测多人主观偏好，未接实验经济，没有合并或部署。

## 冷启动

Node 24.24.0，同锁文件，同环境。每项独立压缩，gzip 9，Brotli 默认。单位为字节。

|范围|原始|gzip|Brotli|
|---|---|---|---|
|21A 含 HTML 快照|1,098,719|384,255|319,172|
|21A 含 HTML 精修|1,093,973|381,178|316,580|
|同步脚本和样式快照|1,092,399|381,651|317,034|
|同步脚本和样式精修|1,086,927|378,409|314,289|

构建清单中 18.14 kB 的 index 分块仍为 18.14 kB，HTML 的引导脚本 2.19 → 2.25 kB。最大脚本 387,422 字节，零超 500 kB 警告。空上下文、禁止服务工作线程、无操作，仙山挂载后再等 5 秒。桌面和手机请求都从 53 到 16。Resource Timing 的 transferSize 总和桌面 1,142,608 → 773,765，手机 1,049,854 → 681,011。见 cold.log 的请求、时刻与字节，未立即拉取 mountainGuide 或整套物品。只反映本机预览，未推算线上首屏时间。

## 复验

在独立副本中使用原锁文件。下例 OUT 放仓外，BASE 指输入快照的独立生产构建所在副本。PW_PATH 指仓外 Playwright 1.66.0 包目录，带配套 Chromium 和录像器。CHROME 可指本机 Chrome 可执行文件。脚本只在本机随机端口预览。第一轮为中间构建留证，交付分支可重跑精修版本。A、B 适配仅读取原脚本，对新入口、禁用选项、候选加载和等待时限做适配，原结算断言保留。

```bash
export PATH="/opt/homebrew/opt/node@24/bin:/Applications/ChatGPT.app/Contents/Resources:$PATH"
node -v
npm ci
npm run typecheck
npm run test
VITEST_MAX_WORKERS=2 npm run test
VITEST_MAX_WORKERS=1 npm run test
npm run test -- --maxWorkers=2 --testTimeout=60000
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
git diff --check 619534ce44add5ab9bba6cecfd4fa71db82fb5f4 HEAD
git status --short
C=docs/development/V8-22C
B=docs/development/V8-21B
A=docs/development/V8-21A
OUT=$(mktemp -d)
export PW_PATH CHROME
node "$A/scripts/qa/make-fixtures.mjs" "$BASE" "$OUT/quest-fixtures"
F="$OUT/quest-fixtures"
node "$C/quest-qa.mjs" probe "$BASE/dist" "$F" "$OUT/quest-before" noBreath sword tower5 dew119 return8h
node "$C/quest-qa.mjs" final dist "$F" "$OUT/quest-final"
node "$C/quest-qa.mjs" final dist "$F" "$OUT/quest-extra" openingChoices
node "$C/quest-qa.mjs" final dist "$F" "$OUT/fixed" fixedCompetition
node "$C/journey.mjs" dist "$OUT/final"
node "$C/journey.mjs" dist "$OUT/keep" keep
node "$C/journey.mjs" dist "$OUT/undo" undo
node "$C/check-journey.mjs" "$OUT" final keep undo
node "$C/help.mjs" dist "$F" "$OUT/help-final"
node "$C/edge.mjs" dist "$OUT/edge4"
node "$C/reward.mjs" dist "$F" "$OUT/reward-browser"
node "$C/optional.mjs" dist "$F" "$OUT/makeup"
node "$C/recovery.mjs" dist "$OUT/recovery"
node "$C/geometry.mjs" dist
node "$A/audit-cold.mjs" "$BASE/dist" dist
node "$C/cold.mjs" "$BASE/dist" dist
export V8_JOBS=2
V8_DIST="$BASE/dist" V8_EVIDENCE="$OUT/beforeB" node "$C/browser.mjs" baseline
export V8_DIST=dist V8_EXPECT_CONNECTED=1
V8_EVIDENCE="$OUT/items-final" node "$C/browser.mjs" final
node_modules/.bin/esbuild "$B/browser-postcheck.ts" --bundle --platform=node --format=cjs --outfile="$OUT/post.cjs"
node "$OUT/post.cjs" "$OUT"/items-final/items-final-*
# 以下负对照应非零退出并点名 desktop-gold.stockAfter
! node "$OUT/post.cjs" "$OUT"/items-final/items-final-* --negative
for mode in rich eco still; do
  V8_POWER=$mode V8_EVIDENCE="$OUT/power-$mode" node "$C/browser.mjs" probe tower-five tower-45
done
node "$B/browser-power-check.mjs" "$OUT"/power-*/items-probe-*
for audit in item-catalog loot loadout reward art-lazy; do
  V8_EVIDENCE="$OUT/art" node "$B/$audit-audit.mjs"
done
# 对已解压的三轮完整附件重建索引，并独立重读操作前后存档
python3 "$C/check-evidence.py" "$EVIDENCE"
python3 "$C/gallery.py" "$EVIDENCE"
node "$C/check-journey.mjs" "$EVIDENCE" round1 final keep undo
```

## 审计记录与限制

- 本次交付从指定基点单独计差异。类型检查、天道校验、经脉审计、投影审计及生产构建通过。最后重新构建的 388 个文件按相对路径及 SHA-256 排序核算，摘要为 `85248c30eeb9369cb2f865334513fb7b71540dc6cdd0a0c72c0ff5cc5ecb86aa`，与 B 正式实拍及三个功耗组的 productionTree 相同。A 组 HTML 摘要也一致。
- 基线两次全仓各有 6、4 个超时。精修默认并发 5 项超时，涉及天道命令行、天机协议、宗门和洞府。保留默认超时时，双进程曾有天机协议 1 项超时，单进程曾有天道命令行 1 项超时。将这 4 个文件用默认时限单独复跑，71/71 通过。双进程且将全局等待时间设为 60 秒的完整复跑，204 组、1,846 项通过。没有删测、跳测、改业务断言或改项目配置。详见 suite、suite2 至 suite4 和 retry-default 日志。
- 附件保留验证时发现的错误假设。edge.log 把紫霄甲的 36／3 套到神傀面，经核实天品应为 80／5。edge3.log 为导入后择宝自动打开与脚本同时点击的竞争，改为等待已弹出的择宝页，edge4.log 通过。optional.log 首次用无吐纳原档量得总额 75 → 154，其中含其他自动奖励，不能归因于补结。makeup.log 用已结清后续五项的独立输入复核。negative.log 是有意损坏断言的反例。以上均未更改经济或存档算法。
- 录像用 Chromium 打开并跳转至第 3 秒验证尺寸，见 video.log。附件索引为本地 HTML，解压后相对路径可用。SHA256SUMS 覆盖索引、录像、截图、存档、日志及相对输入的 Git bundle。可先在包含基点的独立仓库运行 `git bundle verify /绝对路径/V8-22C.bundle`，再用 `git fetch /绝对路径/V8-22C.bundle refs/heads/codex/v8-22c-first-play-ui` 取回，并将 FETCH_HEAD 与 revision.txt 对照。
- 最后清空其他自建构建和预览任务后，用 `VITEST_MAX_WORKERS=2 npm run test` 保持默认超时完整复跑，204/204 组、1,846/1,846 项通过，耗时 123.29 秒。见 default-final.log。
