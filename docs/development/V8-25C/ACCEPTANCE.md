# V8-25C · 剑随我长，亲手入道

**分支**　`codex/v8-25c-relic-ui`

**组合父提交**　`2aa5b7a2642f356beebad39e4a5ac1768a948130`

**父树**　`84ba2e6c6645c14bf892b8e5c2cb36ebc4824e6a`

独立完整克隆，按 R2 脚本取 V8-24 A/B/C 的共同父与差异，复核树及确定性提交。Node 24.24.0。仓外保留了首次生产构建。在动手前用组合版看过旧阁、养成、炼器、试战与课程。分支不含大图、录像、浏览器依赖、真实用户档、合线或部署。提交绑定见随包 revision.txt。

**查看**　解压证据包后用 Chromium 打开 index.html，手机、桌面可切换，点击图放大，底部检索目录或动作名。多次录制的原始文件均保留，含挑刺、失败复现和补测。完整操作见 [handoff](handoff.md)，操作设计与复跑另见 [forge](forge.md)、[duel](duel.md)、[lessons](lessons.md)。

## 最影响使用的五处变化

|同一视口下的实拍|旧版与首轮发现|精修取舍|
|---|---|---|
|before、hall1、hall2 的 hall1 与 three|同形物难认，先要读几行状态。首轮手机上第三柄挤边，印章与剑穗太近|将印章移出剑身，缩短同名器选择，按印与结绳辨认。青竹剑直接给距离下一次分剑的星数和器灵阶数。佩剑主操作进温养，去重底部入口|
|forge0、forge1、forgeRelease 的 start 与 forecast|旧接力只报条件变化。原型按序嵌符六步，点图三步。首轮手机改招时看不到当前印记|以点图为主，手机留器名和印记。下拖分枝、左拉回锋、点敌换落点。精确设置留给细调，草图和实战分开|
|duel-old、duel-first-17、duel-final-17 的 same|常驻刻数和小数干扰比较。首轮切换后不容易找回关键一击|首屏看胜负、秒、余血与受击差。最重一击可跳回，实伤谱、普通接触时双方余血、慢放和逐击详情互相对应|
|lessonOld、lessonScenes、lessonScenes2 的 alchemy；lessonFirst、lessonFinal 的分课记录|旧指引没有追随炉况。首轮小境界成功后教学收起，验收也误等大境庆典|炉心依投药、接火、候火、金窗改变提示。小境界用动作证明与前后境界核对，显示已入炼气圆满。聚焦、取消、打开报价都不奖完成|
|tour0、tour1、tour2 同名截图|奖励文字与可按操作穿插，货币和灵材靠读整行区分|章赏紧随当前任务，后面再放稍后操作。出关、擂台、备战、战果和阁内沿用 ItemMark。可交互图标可查看来处与用途，奖励选项内图标静态，避免嵌套按钮误领|

## 样本与结论

- **正式新档**　duel-first-fresh、duel-final-fresh 使用空存储。另用正式 createInitialState 的种子 17、42、73，在隔离上下文固定起时与随机序列。每轮每端均走吐纳、冲穴、登塔、第五层选择、同敌试战、原层再战、取消托管、手动不出招失利、重试、归山和重载。两轮共 16 条链。桌面 1280×800，手机 390×844、isMobile、触摸。手机模拟与缩小录像不能代表真机性能。
- **首胜与同行**　旧 V8-24C 留样是草 9、藤 3。组合基点及本线都是灵石 405、草 8、藤 4。第五层回执灵石 325 → 405、藤 3 → 4，丝剑和重刀来自第四与第五层。试演前后原物账一致。正式再战、两次失利各增加一局，均无首胜增量。17 换丝剑 r1，同行 0 → 1 → 2 → 3；42 保留、73 先换再撤回，旧藏同行 5 → 6 → 7 → 8。按持久化原物、佩位、readGrowthBattle 和战前参与者读数交叉查验。历史入口缺陷和分工见 handoff。
- **受控 V21**　portrait1、portrait2 用合成 V21、正式 collectRelics 与 crossLife23 生成材料、器型和投影条件。温养取消仍有 4000 灵石，确认后为 3988，安静回看账本不变。hall2 锁第一印、化去第二印，旧藏升到二星。pupil 以 actLives 收徒，操作题名听潮、借出、收回、赠予，刷新确认所有权。赠予确认后不再佩戴。跨世投影保持 carryWitness，无原物强化按钮。
- **渡劫**　rites 只提高起始供给，实点九次银纹、护持、收回，第一劫立契。劫痕数与当前入器雷数依次为 0/0、1/0、1/1、4/1、4/4、9/4、9/9。用实际 installed.sources 对照已取的 scars.id。刷新仍为九雷，重看结契、渡劫不收费。录像是同一原物在一世内的连续操作。
- **炼器**　forgeProto 仅验证两种操作原型。forgeLook 的样本由正式取雷后给隔离副本补牵引与灵材得到。forge1 是挑刺版，forge2、forgeRelease 依次补齐操作与回拉。对接力、折返、沿途回锋候招和零雷分别记录编辑、取消、确认、重开、所付草藤以及来源。stale 用同源第二页在报价后改写隔离副本，旧页确认被拒，另一页的落盘没有被覆盖，当前页还可看原草稿。主动重读存档后草稿不会跨档带入。
- **试战边界**　duel-edge.json 由三份战败落盘通过正式 API 复算。包含换后更差、同效、双败、提前结束的未执行输入、非法指令、未命中、拒写及切档过期。录像里的回看用实战见证，建议交给神识仅表示同敌推演曾取胜。独立的战败短练习仍待 A。
- **教学**　lessonScenes 与 lessonScenes2 为全部 15 场景，包含七道逐项重看及首步。首轮手机天赋超时仅由 lessonRetry 对应行补测。lessonFirst 缺首次破境档的两行以 firstBreak 对应端真实前后境界补证。lessonFinal 有 8 组 × 2 端完整操作、结果和仅聚焦的未完成对照。空炉开炉和已有药续炉分别验证。懒加载、按键、可见性、滚动后的单处聚光与返回问号见场景记录。recovery 记录手改追踪并重开。换档、旧导航与会话失效也有正式 lessonSession.test.ts 引擎测试。未将首次手势当作全系统通关。
- **资源与场景**　catalog.json 由正式目录取 569 项及基点 369 处匹配的组件行，行数按脚本关键字计，不等于 369 个交互入口。plate 是独立加载生产 ItemMark 的尺寸样张，18 个代表物各有 20、32、48 像素与两种底色，检查 108 个图和 18 个详情。游戏实拍见 tour0/1/2，每轮同两份档、两端，按仙途录、出关、擂台、备战、战果、藏剑阁取 24 张。分别为较早的筑基档和 sect0，高阶场景补解锁，出关另加八小时。没有要求新手自然解锁全站。
- **拒写与恢复**　recovery 中仅拦截隔离页的主存档写入。真实存档与设置弹窗提示暂不可写。读取最新存档后再确认，强化 0 → 1，石 4000 → 3988，重载一致。receipt.mjs 另验证拒付、切档、造票、同票重复提交与回执失效。未改 saveSession、解析器或历史待领权益。

## 设备、体积与异常

Playwright 通过仓外 PW_PATH 加载，使用 Chromium 160.0.8195.19，生产资源从回环地址提供。首屏审计用同机同锁文件的组合版生产产物。V8-22B 计算同步 HTML、JS、CSS，V8-22C 另外从进入仙山到静置五秒保留请求清单和 Resource Timing。三项压缩口径均逐文件求和。

|口径|组合版|交付版|
|---|---:|---:|
|同步文件|10|10|
|原始字节|1,090,889|1,090,691|
|gzip 字节|404,109|404,106|
|Brotli 字节|337,175|337,103|
|最大 JS 字节|402,464|402,482|
|超过 500 kB 的 JS|0|0|
|桌面 / 手机请求数|16 / 16|16 / 16|
|两端各自实际请求的 HTML、JS、CSS 解码字节|1,095,811|1,095,613|

真实请求含图片等资源，互查 cold.json 中的 requests、data 与 transfer。专属场景样式回到按需加载的已有场景文件，没有添加首屏后台拉取或移动端重度背景模糊。最终原始字节减少 198，gzip 减少 3，Brotli 减少 72，见 audit.json。

- **断网**　原 V8-24C/modes.mjs 通过。先访问存入本机缓存，切断网络，刷新后继续强化。两端各 rich、eco、still，六组同输入、原物及佩位一致。没有宣称未访问过的页面可以首次离线打开。
- **后台**　原背景脚本在这台机器的初次运行未等到可见页帧计数，冷启课程还受到过期时间的离线弹窗影响。新 background.mjs 使用临时独立 Chrome 配置、刚保存的同一合成档，先将待测页切入前台。再用 CDP 激活另一个页签，实查 document.hidden，等 320 ms 后再观察 1100 ms。藏剑阁本步引导桌面 5 → 5、手机 12 → 12，温养课程桌面 4 → 4、手机 11 → 11。切回帧数继续增加，短课撤销。见 bg.log 与 guidedBG.log。测量对象是 requestAnimationFrame 与指导现场，未测电池耗电。
- **负对照**　把 73 撤回后的原物改回 r1 被 wrong original 拒绝。把折返改为定点被“折返丢失”拒绝。8 种短课分别注入“仅聚焦就已完成”均被拒绝。另把渡后未取的雷改成入器，摘要校验会拒绝。所有篡改仅对内存副本。V8-24C 的 9/3 旧断言保持原样。

## 门禁与重测

- 类型检查及生产构建通过。最终构建输出到独立 confirmBuild，回放使用同一产物。天道通过 3 卷、拒收 0 卷，经脉审计通过，投影审计 280 局、519 次试演动作、5,425 步。详细结果见 typecheck-final.log、confirmBuild.log、tiandao.log、meridian.log、projection.log。
- 串行全仓回归通过 **240 组，2,264 项**。regression.log 对应 `VITEST_MAX_WORKERS=1 npm run test -- --pool=threads --testTimeout=60000`。测试、源码和断言随仓可核。test.log 留有早期经脉渲染替身缺少 getState 的报错和 9 项超时。替身补上同一状态读口，保留全部旧断言，4 项单测见 meridianPanel.log。regression-heavy.log 是并行录屏时两项 30 秒数值用例超时的记录。复跑保持这两项各自写明的时限。
- 额外复跑保持默认 5 秒超时。进程池版 default-test.log 在出现三项数值超时后中断。单线程版 `VITEST_MAX_WORKERS=1 npm run test -- --pool=threads` 完整结束，threads-default.log 记录 2,263 通过、1 超时。唯一失败为 natalCraft/combat/combat.test.ts 的四潮队列极值用例，6,178 ms，报 TestTimeoutError。随后 `VITEST_MAX_WORKERS=1 npm run test -- src/engine/natalCraft/combat/combat.test.ts` 按默认超时复跑，该文件 18 项全部通过，见 combat-default.log。全仓单次全绿依据是上面的串行 60 秒运行。未修改任何游戏断言或仓库测试时限。
- 证据包有 34 段 WebM。画廊开头可切换初见、初劫、四雷与九雷，点局部查看原图。重点录像区可播放 9 组双端操作，全部文件可在索引按名称过滤。全量截图也含调试和失败复现。目录名用于区分批次，不按文件时间推断版本。

## 复跑

在独立克隆根目录，使用 Node 24 和原锁文件。BASE_DIST 是本机首次构建保留的绝对路径，E 指解压后的目录，R 指另一个新的空目录。PW_PATH 是仓外安装的 playwright 包目录。不传 EVIDENCE 时读取随分支提交的 observed.json，核对各项数值关系并运行负对照。传 EVIDENCE 时从原始记录复算，调用正式引擎重读、检查素材和日志，再与摘要比较。两种校验均不改档、不写文件。重新采样会得到新的时间和帧数，应用各专题脚本独立核验新记录。维护时可用 EVIDENCE 配合 --print 输出新摘要到标准输出。

```bash
D=docs/development/V8-25C
O=docs/development/V8-24C
npm ci
npm run typecheck
npm run test
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist
node docs/development/V8-22C/cold.mjs "$BASE_DIST" dist
node "$D/verify.mjs"
EVIDENCE="$E" node "$D/verify.mjs"
git diff --check 2aa5b7a2642f356beebad39e4a5ac1768a948130 HEAD
git status --short
```

四组开局和改招的录制命令见 duel.md 与 forge.md，场景与短课见 lessons.md。其余采集可照下列运行。后台复跑时需将合成档 lastSavedAt 对准本次采集，避免跨天离线简报抢占输入。

```bash
F="$E/fixtures"
VIDEO=1 node "$D/portraits.mjs" dist "$R/portrait2" "$F" gallery sword after
VIDEO=1 node "$D/portraits.mjs" dist "$R/rites" "$F" rites
node "$O/play.mjs" dist "$R/hall2" "$F/sword.v21.json" donor
STILLS=1 node "$O/play.mjs" dist "$R/pupil" "$F/sect0.v21.json" pupil
node "$D/tour.mjs" dist "$R/tour2" "$F"
node "$D/lifecycle.mjs" dist "$F" "$R/recovery"
node "$D/catalog.mjs"
node "$D/marks.mjs" dist "$R/plate"
node "$O/modes.mjs" dist "$R/offline" "$F/sword.v21.json"
node -e 'const s=require(process.argv[1]); s.lastSavedAt=Date.now(); console.log(JSON.stringify(s))' "$F/sword.v21.json" > "$R/now.json"
node "$D/background.mjs" dist "$R/now.json"
node "$D/background.mjs" dist "$R/now.json" native
node "$D/checkGallery.mjs" "$E"
```

gallery.py 以证据根目录为唯一参数，在该目录重建 index.html。仅在需要重建时对证据副本运行。checkGallery.mjs 直接以 file 协议打开画廊，校验索引、筛选、原图尺寸与视频播放。

## 复核时要区分的版本

1. duel-old 是组合基点；duel-24c 两份 JSON 是上一轮历史摘录。duel-first 与 duel-final 是两轮。repeat 再走种子 17 并点开回顾。对照时不把旧入口同行缺陷当作新票的预期。
2. forge1 的首轮脚本在切换指定雷源时把已选项又点掉，原始失败图保留。forge2 先选自动全取再指定。forgeFinal 加入回拉后发现格式化吞掉了灵材名和数量间的全角间隔；数额正确，精确文案检查失败。最终显式输出全角空格，在 forgeRelease 重新录屏并核对，旧断言不放宽。核账间距是本轮最后一次生产源码修改。此前采集的其它功能录像、画面和动作为分阶段实测。
3. 课内重看短课与本步重看是两个入口，前者点场景问号，后者点问道。两种后台测试均用临时用户目录。原版超时与复测分开存放，旧审计脚本保持不变。
