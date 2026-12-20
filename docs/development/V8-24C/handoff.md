# 藏锋于山 · 接线与复跑

唯一分支 `codex/v8-24c-relic-ui`，直接父提交 `4ca73f8ef74a70dbdc642601342ebc9c16c48a4a`。结果用 `git rev-parse HEAD` 与证据包 revision.txt 核对。只交界面与本线验收资料。未改引擎、存档、结算、依赖、服务工作线程和其他线，未合并或部署。

## 正式生效

- 从原藏剑阁经 WeaponHall 按需挂载 relic/Stage。身份、佩位和本命来自 listOriginals23，换档时按 saveEpoch 重新挂载。装备页和战后页首次需要原物模块时才加载。老装备详情保留功法、组合、洗练和器灵，多个同型候选时返回原物选择。不要把器种当作印记。
- Stage 对原物操作先报价，在同页显示具体物件、替换、损失和账单。确认传回同一 ticket，取消、离开或换档释放，重复回执不再报新成功。成器草图和演练没有写权限。铭刻付款后仍走原护持界面。
- Forge 读 CARRIERS、forgeOccupancy23、previewOriginalForge23、forecastOriginalForgeTrial23。原招显式传空雷源，引雷未选痕交给基点自动选，落锤前显示实际雷源。Duel 读结果、逐击日志和原物轨迹。Encounter 给第五层现有对比增加按需试战，原层决定和撤回沿用 equipDecision。未拿推演代替正式再战。
- journeySession 单例由 createJourneyGuide 绑定正式 store。HubMountain、QuestScrollSheet、OfflineBriefingModal、战斗和器物共用。useOpening 保留原有首段观察和导航兼容，塔中按发起、战果、比较、决定回报。追踪关停和暂缓不写新存档字段。SceneLesson 使用剑道 SpotlightCoach，等待真实目标，保留弹窗定位和渡口等专门课程。非交互页面没有新增绘制循环。
- 证据包 index.html 按场景索引，视频为 Chromium 浏览器视口连续录屏，无音轨。截图和原始 JSON 以相同目录及设备名对应。fixtures 只含隔离合成档。仓内 observed.json 是冻结摘要，不是存档。

## 可调用待接与候选

本线未引用任何未来文件。A 仍掌握供给和旅程优先级，B 仍掌握原物事实、结算与历史。可选扩展待总控组合后复验。若原物已有同名兄弟，旧洗练或器灵动作仍只有器种参数，暂不开放有歧义的路径。应由 B 先提供能按原物确认的签名。无可信来源或重聚见证时器传留白。横剑仅为构图候选，未采用 Dot 候选图。

总控请对照 s17 和 fresh 的 decision、result 复核流莹丝剑 r1 的 used。两端佩位已换、再战通过、塔战次数增长，原物同行计数仍为零。保留或换回青竹剑时计数增长。不要靠前端补记。检查塔结算参与者与 lastHit 条件，并在 A/B 集成后重复三条路径。还应复核新增掉落下的同名试穿、新跨世故事字段、各流派供给及触屏真机安全区。

## 复跑

Node 24，在隔离副本执行。PACK 指附件解压后有 input.json 的绝对目录。BASE_DIST 指同机基点的 dist，已按同一锁文件独立构建。EVIDENCE 指解压证据目录。后台测试默认使用 macOS 已安装的 Google Chrome，也可用 CHROME_BIN 指定完整浏览器可执行文件。PW_PATH 为仓外 Playwright 包绝对路径，实测 1.66.0。浏览器脚本在 127.0.0.1 临时端口启 Vite preview，用独立上下文。输出请给新目录。

```bash
D=docs/development/V8-24C
BASE=4ca73f8ef74a70dbdc642601342ebc9c16c48a4a
npm ci
npm run typecheck
npm run test -- --maxWorkers=2 --testTimeout=60000
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
env -u EVIDENCE node "$D/verify.mjs"
EVIDENCE="$EVIDENCE" node "$D/verify.mjs"
npm run build
node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist
node docs/development/V8-22C/cold.mjs "$BASE_DIST" dist
git diff --check "$BASE" HEAD
python3 "$PACK/check-scope.py"
git status --short
```

默认校验只读六份摘要，并故意把换回后的原物改错，必须以 `wrong original after refresh` 拒绝。带 EVIDENCE 才会复算原始记录。显式 --print-observed 只打印，不写期望。重跑轨迹会受真实帧调度影响，校验对比身份和正式结果，不要求视频逐帧相同。

```bash
export PW_PATH
F="$EVIDENCE/fixtures"
R=$(mktemp -d)
node "$D/play.mjs" "$BASE_DIST" "$R/before" "$F/sword.v21.json" base
node "$D/play.mjs" dist "$R/composition" "$F/sword.v21.json" composition
node "$D/play.mjs" dist "$R/second" "$F/sword.v21.json"
node "$D/play.mjs" dist "$R/donor" "$F/sword.v21.json" donor
node "$D/play.mjs" dist "$R/riteFinal" "$F/sect0.v21.json" rite
node "$D/play.mjs" dist "$R/nine" "$F/sect0.v21.json" nine
STILLS=1 node "$D/play.mjs" dist "$R/silk" "$F/sect0.v21.json" silk
STILLS=1 node "$D/play.mjs" dist "$R/pupil" "$F/sect0.v21.json" pupil
COMPARE=1 node "$D/journey.mjs" dist "$R/fresh" equip
node "$D/journey.mjs" dist "$R/s17" equip 17
SMALL_VIDEO=1 node "$D/journey.mjs" dist "$R/s42" keep 42
SMALL_VIDEO=1 node "$D/journey.mjs" dist "$R/s73" undo 73
node "$D/edge.mjs" "$R" > "$R/duels.json"
STILLS=1 node "$D/play.mjs" dist "$R/controlledTrial" "$EVIDENCE/manual.json" trial
node "$D/quest-qa.mjs" final dist "$F" "$R/recheck" noBreath return8h sword tower5 tower10
node "$D/help.mjs" dist "$F" "$R/lessons"
node "$D/modes.mjs" dist "$R/verifiedOffline" "$F/sword.v21.json"
node "$D/background.mjs" dist "$F/sword.v21.json" > "$R/bg.log"
node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist > "$R/audit.json"
EVIDENCE="$R" node "$D/verify.mjs"
python3 "$D/gallery.py" "$R"
```
