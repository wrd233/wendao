# 同敌试战与原层再战

## 如何复核

在分支根目录用 Node 24。E 指证据包解压后的绝对路径，PW_PATH 指仓外 Playwright 包目录。前两条命令只读，第三组另写新目录，避免覆盖实拍。两端分别是 1280×800 鼠标、390×844 触屏环境，录像按比缩小。WebM 只记录浏览器视口，截图保留原尺寸。脚本使用 Chromium 独立上下文，阻断外网，不导入个人数据。

```bash
D=docs/development/V8-25C
node "$D/duel-verify.mjs" "$E"
node "$D/duel-edge.mjs" "$E"
OUT=$(mktemp -d)
node "$D/duel-journey.mjs" dist "$OUT/fresh" equip
node "$D/duel-journey.mjs" dist "$OUT/s17" equip 17
node "$D/duel-journey.mjs" dist "$OUT/s42" keep 42
node "$D/duel-journey.mjs" dist "$OUT/s73" undo 73
```

- duel-24c-{desktop,phone}.json 摘自上一轮 V8-24C 隔离浏览器证据 s17，保留五个节点原始 V21。旧线青灵草与藤是 9/3，未改旧脚本。duel-old/ 是本次对组合基点 2aa5b7a2642f356beebad39e4a5ac1768a948130 另行构建的 Vite 生产包，用原 V8-24C/journey.mjs 和 SMALL_VIDEO=1 COMPARE=1、equip 17 实走。旧入口能换上丝剑，但连续三场 used 仍是 0。这里只留复现，不补写次数。
- duel-first-*、duel-final-* 中 fresh 是无预置的新档。17、42、73 均从 createInitialState 造新档，初始时钟为 1780056000000，页面随机数用同种子，从零开始实际操作。17 与 fresh 换上，42 点看详情后保留，73 换后撤回。每档均吐纳、开穴、入塔、试装、试演、切原装、慢放、切回试装、决定、正式再战、关托管后不出手失利、原式再战、归山、刷新。对照图看 five、compare、same、slow、decision、undo、result、manualOutcome、manualAgain、reloaded，各档操作与控制台错误记录在同名 JSON。
- 组合基点第五层为 405 灵石、青灵草 8、藤 4。正式战果回执第五层首胜灵石 325 → 405、藤 3 → 4，两件原物来源分别为第四层和第五层。再战与两次失利均无新增，bouts 从 5 依次走到 8。验证器从浏览器落盘内容重算 readGrowthBattle 的 carriers，另比对发起前界面从同一接口取得的参与者、佩位和每场 used，刷新后再核对。该读数不直接访问 Store 私有票。故意把 73 撤回前后的原物混淆，必须报 wrong original。
- duel-edge.mjs 另取三份手动再试的隔离落盘，由正式原物 API 复核双败、试装更差、同效、未执行的第 5000 刻输入、非法输入、写盘拒绝、切档过期和第一层未命中的免费草稿。该组是引擎复算，没有写入或发奖。拒写使用返回 false 的写入替身。

## 实装与取舍

旧版同屏出现「快 396 刻」「命中 11.3896」及「未用指令 0」，手机上战场只有小圆点。第一轮改为两个可切换结果和一处最重交锋，记录来自 hits 与 relicEvents。1280×800 和 390×844 都可看到原装 8.45 秒、试装 5.15 秒，以及余血与受击差。用 ARENA_HZ 换秒，按 facts.incomingContacts 统计受击。无路径时仅显示落点，有路径时虚线取 from、via、to，实际接触标记取 at，未命中为空心。回看按交锋次序，间隔压缩长空窗、延长极短连击供阅读，慢放将逐击展示间隔加倍。首轮普通攻击只看出一个高伤点，滑走后难找回。精修改为逐击实伤谱并增加关键击跳转，普通交锋同时给出该击时刻的双方余血。精确战录可展开。

确认绑定具体原物。Encounter 仅在唯一在手真品匹配时出具报价，同名歧义请去藏剑阁按印记选。beginOriginalTrial23 用该报价，确认前 recheckOriginalTrial23，commitOriginalAction23 后用同票 readOriginalDebit24 核对对象、零扣费与实位。撤回按原佩位 ID 单独报价。已装备走 after，保留及撤回走 before。玩家按再战时才调用 prepareOriginalRematch24，InkDuel 直接接正式 setup，TowerRun 将 launch、settle、cancel 交给原票。比较失败不会自动改走另一条结算。开局检查失效可退回战果重新比较，试演本身无实战权限。战果按正式回执区分一致、只执行前缀、操作变化或结果不同。其他入口的装备逻辑、存档、旧待领奖励仍由底层负责。

## 实测细节

两轮 16 组验收的原物、战果、资源与参与者检查已过。精修轮 17 双端切回原装后点慢放、重播、关键，再看试装。试装的 2.9 秒处记录实伤 170、己余 150、敌余 261。正式战果为 matched，丝剑 r1 同行 0 → 1 → 2 → 3，刷新仍为 3，旧藏仍为 5。不同于基点的旧入口，原物路径实测已可完成。两轮 42、73 的青竹剑为 5 → 6 → 7 → 8，丝剑保持 0。试战后回山的部分样本仍会显示比较法宝的引导，以 reloaded 的原图为准，不能把恢复导航当作完成新课。

录像尺寸随录制批次变化。第一轮及精修 17 为桌面 768×480、手机 294×634，后续精修录屏降至桌面 640×400、手机 194×422。操作视口、截图和游戏数据采集口径未变。
