# V15 Wave 3 · 战斗视听与试演交接

分支 `v15/w3-codex-combat-av`，基线 `origin/v15/integration@f869d521`。检查点 `0452df28`。
Node v24.24.0（本机 Homebrew 路径缺失，使用缓存的 Node 24），独立工作树。
限战斗白名单及交接文档。App、壳、离线弹窗、投资读数、Store、存档和云恢复均未改。

## 实装

- M1 `0302840b` · `src/components/towerInk/{examView,paint,ExamRail,InkDuel,hands}`。
  C5 八印按 120 Hz 首秒绘制，题窗跟随引擎 0.6–1.2 秒。轮廓、图标、时弧和文字共用上下文，减动显示静印与分段。
  独立 CSS 按钮与 T 键只发 currentExamResponse → queueInput。请求被受理与真正命中分开，Q8 在途仍等回执。
- M2 `9c2035b5` · `examScore.ts` 经 `src/audio/inkSynth.ts` 复用原混音器，前台、已解锁且未静音时才即时派发。
  未解锁、后台、静音直接丢弃，无题窗 pending。144 个干声检查与 Q4 同种子有声/静音逐刻对照通过。
  `src/engine/towerInk/examDirector.ts` 只透传威胁及接触证据，未改票据规则与战斗数值。
- M3 `6561d76a` · `InkDuel.tsx` 每场含续关首刻前经 `battleReport.ts` 挂 TicketLedger、observationWriter 与 EXAM_PRODUCER。
  `CombatPanel → GrandTowerWidgets` 回传本场 diagnoseCombatDefeat、实测余血和刻数。无有效记录时不推断败因。
  `TowerThreshold` 与败局均接 `panels/tower/PracticeEntry → PracticeRoom`，最多两位裸卡试借，临时兵形、甲乙式、亲控/托管。
  败局沿用敌关与种子，按当前整备预览。Store.previewPractice 与实时场共用 practiceArena.practiceSetup。
  终局用实际操作带复核，快照或终局不符则放弃比较。无正式结算、首通、消耗、存档调用或自动重开。

## 验证

- M4 npm run typecheck 与 npm run build 通过，0 循环分块警告。world-data、world-rules 仍有超过 500 kB 提示。
- npm run test -- --maxWorkers=2 首轮 377 文件，4497 通过、1 跳过、2 超时。原门槛串行重跑天机通过，塔战矩阵仍超时。
  src/engine/towerInk/matrix.test.ts:33 原限 30 秒，单跑该组 51.57 秒。用临时 Vite 加载器换回 f869d521 的
  examDirector 与 practiceArena 为 55.97 秒，六组 48 场胜负与结束刻数逐项相同。临时仅放宽本用例到 120 秒后该文件 3 项通过。
  仓库门槛未修改，全仓原时限未绿。合拢机请复跑 npm run test -- src/engine/towerInk/matrix.test.ts。
- 本地无 v15/integration 分支，git diff --stat origin/v15/integration..HEAD 使用同 SHA 远端跟踪引用核查范围。

- M3 相关 14 文件 248 项通过，试演测试修正类型后 9 项独立复跑通过，含八题败局和双人借卡。
- Playwright 1.58.2，显式指定本机 Chromium 160.0.8195.19。QA self-test 通过，仅验证校验器。
- 合成 Q4 档，生产预览 390×844 触屏与 1280×800 桌面。按钮 86×48 CSS px，中心可点，点按和 T 均可发意图。
  最新双端正式 F65 败局 5400 刻 → 试演 3756 刻 → 对比 → 退出焦点回入口。两端各 8 窗、2 份接触见证。
  手机静音 audio 0、暂停定格 634 刻。桌面减动 audio 18，T 在 651 刻受理。只验证派发，未做真人听感评审。
- 隔离挂载真实组件和 Store，武庸与凤九歌试借、乙式、暂停、打满 5400 刻后退出。订阅通知和存储写入均 0，主档字节、丹、灵石一致。

## Antigravity 合拢注意

1. 整页零写仍受宿主影响。App.tsx 的挂机与 15 秒保存继续运行。相同合成档各 18 秒，停留大厅和试演均写主档 1 次，
   灵石均从 75 到 141，丹未变。整页字节不相等。壳侧可用 [data-practice-active=true] 识别试演，需协调计时与保存后再验。
2. 本分支 strict 在 manifest.commit 校验处停止，仓库静态清单绑定 0b740acd。合拢后用同一 HEAD 重新生成，勿改清单冒充。
3. 现有八题档的引擎探针在首个可响应刻原地手动按一次，到 1100 刻仅 Q1、Q4 出现答题成功。
   需验证其余题的站位、出手与真实接触，以及 late 用例的自主命中。未强制命中、未改 QA。全量 strict 由合拢方执行。

## 复跑

常规构建关闭 trace。合拢后用干净工作树，指定可用的 CHROMIUM_PATH 或安装锁定浏览器，在两个终端运行预览与 QA。

```sh
bash scripts/research/v15-economy/generate-v22-fixtures.sh
VITE_EXAM_TRACE=1 VITE_EXAM_SHA=$(git rev-parse HEAD) VITE_EXAM_TREE=$(git rev-parse HEAD:src) npm run build
npm run preview -- --host 127.0.0.1 --port 46731 --strictPort
# 第二终端
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode strict --preview http://127.0.0.1:46731/ --manifest scripts/research/v15-economy/generated-v22-fixtures/current/manifest.json
```

试演终局读取 `[data-testid="exam-trace"]` 的 JSON 文本。examTrace.ts 输出 v15.exam-trace.v1，
含 frames、windows、audio、intents、observations、witnesses、lifecycle 和 consumptions。检查 complete 与 truncated。
