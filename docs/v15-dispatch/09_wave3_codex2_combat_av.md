# Wave 3 派发任务书 · Codex 2（战斗视听、交互红圈、免费试演 UI 与战败诊断）

> **执行模型**：Codex 6.3 Astra（**5 小时硬窗 & 跨机协作**：按 Milestone 1→4 推进，**每完一个 Milestone 立刻跑单测、`git commit` 并 `git push origin v15/w3-codex-combat-av`**；临近限额先推送并写 20 行 `docs/design/v15-w3-combat-av-checkpoint.md`）  
> **工作分支**：`v15/w3-codex-combat-av`（起点：已合拢全部 Wave 2 经济+战斗+Store 胶水的 `v15/integration`）  
> **Node 环境**：每条命令前执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（须为 `v24.x`）。

---

## 0. 开工必读（引擎 API 与视听/QA 门禁已 100% 写明！）

1. `docs/design/v15-w2-combat-handoff.md`（“Wave 3 接线”章节列出了你刚交付的全部精确导出：`createArena, stepArena, currentExamResponse, queueInput, configureCombat, ExamHud, RedCircle, ExamResponse, diagnoseCombatDefeat, EXAM_PRODUCER`）
2. `docs/design/v15-w2-economy-handoff.md`（`useWorldStore.getState().previewPractice(floor, overrides, options)` 签名）
3. 视听与验收规格（均在当前分支内）：
   - `docs/design/v15-combat/C5_AUDIOVISUAL_LEXICON.md` + `c5-audiovisual-lexicon.json`
   - `docs/design/v15-ux-arch/U16_COMBAT_AV_UI_WIRING_SPEC.md` + `u16-av-wiring.json`
   - `docs/design/v15-ux-arch/U16_AV_ACCESSIBILITY_GATES.md` + `U16_Q1_Q8_COPY_DIAGNOSIS_HANDOFF.md` + `u16-q-copy-map.json`
   - `docs/design/v15-ux-arch/wave3-playwright-qa.mjs`（**务必对齐其中的 `frames / audio / intents` 只读 trace 结构与 DOM/HUD 选择器，确保 Wave 3 终验 strict 模式一次全绿！**）

---

## 1. Wave 3 文件写入白名单（与 Wave 3 Codex 1 严格零重叠）

- **Codex 2 独占可写**：
  - `src/components/towerInk/**`、`src/components/panels/CombatPanel.tsx`、`src/components/panels/tower/**`、`src/components/combat/**`、`src/components/worldBoss/WorldBossStage.tsx`
  - `src/engine/combat/{InkRenderer,bossHazards}.ts`（及战斗渲染辅助）
  - `src/audio/inkSynth.ts`（仅增 Q1–Q8 短音与无手势/后台丢弃策略，不建第二混音器）
  - `src/engine/towerInk/**`（仅当渲染/trace 透传需最小只读辅助时可微调，严禁改变 Wave 2 已验战斗数值与票据规则）
  - 对应战斗 UI / 渲染 / 音频 / 试演单测 `*.test.ts(x)`。
- **绝对禁止修改（Wave 3 Codex 1 独占）**：
  - `src/App.tsx`、`src/components/shell/**`、`src/components/hub/**`、`src/components/mountain/**`、`src/components/modals/OfflineBriefingModal.tsx`、`src/components/layout/RetreatActions.tsx`、`src/components/onboarding/**`、`src/components/relic/**`、所有非战斗面板、`src/styles/{ink-theme,game-shell,afk-storybook}.css`、`src/store/worldStore.ts`、`src/engine/saveEngine.ts`、`src/cloud/recovery.ts`。

---

## 2. 5 小时分阶段施工清单（逐 Milestone Commit + Push）

### Milestone 1（P0 · ≤80 min）：战斗内 Q1–Q8 开场 1 秒水墨阵纹 + 0.6–1.2s 可交互红圈渲染与输入
按 `C5_AUDIOVISUAL_LEXICON.md`、`U16_COMBAT_AV_UI_WIRING_SPEC.md` 与 `v15-w2-combat-handoff.md`：
1. **开场 1 秒水墨阵纹**：
   - 当 `arena.exam?.questionId` 存在且 `arena.tick < arena.exam.formationUntil` 时，在 800×480 逻辑画布绘制对应 `Q1–Q8` 水墨阵纹 + 2–4 字印章篆文；严格守住绘图预算（112 剑体 / 40 特效 / 32 跳字 / 96 墨粒）；
   - 开启 `prefers-reduced-motion` 时切换为清晰静态印章与边界轮廓，无高频闪烁。
2. **0.6–1.2s 可交互破法/拆柱/断法红圈与手操响应**：
   - 消费 `arena.exam.redCircle`（`tell / open / answered / missed` 四态、世界坐标转 800×480 逻辑坐标），采用**形状 + 图标 + 倒计时弧**三重可读编码（绝不单靠颜色）；
   - 在触屏与桌面叠加独立的真 CSS 响应热区（**390×844 下物理尺寸 ≥44×44px，不随 Canvas DPR 或世界半径缩小**）+ 键盘快捷键（如 `Space`/`E`，不与弹窗 `Esc` 冲突），点击/按键调用 `const input = currentExamResponse(arena); if (input) queueInput(arena, input)`；
   - 严格保证 UI 只发输入意图，由战斗权威引擎裁决受理/拒绝（画布与文案绝不反向裁决命中或篡改血量）。

> Commit + Push：阵纹/红圈渲染、44×44 热区与键盘输入单测全绿。

---

### Milestone 2（P0 · ≤60 min）：`inkSynth` 金石音效接入与严格无补播/静音等价策略
按 `C5_AUDIOVISUAL_LEXICON.md` 与 `U16_INTEGRATION_READINESS_REVIEW.md` 阻断项要求：
1. 在 `src/audio/inkSynth.ts` 接入 `Q1–Q8` 预告 / 窗口开启 / 命中或错过金石短音（复用既有音频管线，不建第二混音器，同帧去重防爆音）。
2. **解决 U16 明确标红的阻断项**：为题窗短音实现**专用丢弃策略**——未获得用户手势解锁 AudioContext、页面处于 `document.hidden` 后台或已静音时**直接丢弃该短音、绝不进 pending 队列在恢复后补播**；确保有声与静音下同种子战斗逐 tick 终局 100% 相同。
3. 补齐只读观测 trace 投影（严格对齐 `wave3-playwright-qa.mjs` 的 `frames / audio / intents` 字段名，默认零开销、按需可读）。

> Commit + Push：音频无补播丢弃与静音等价单测全绿。

---

### Milestone 3（P0 · ≤90 min）：免费无奖同敌试演 UI + 战败一句话诊断（直连 `diagnoseCombatDefeat`）
按 `U3_INVITES_HOMECOMING_DEFEAT_SPEC.md`、`U16_Q1_Q8_COPY_DIAGNOSIS_HANDOFF.md` 与 `v15-w2-combat-handoff.md`：
1. **塔战挂接权威观测旁路**：在正式塔战首刻前按 Wave 2 交接单调用 `attachAttempt(arena, new TicketLedger(context.attemptID, arenaPhase(arena), combatRules, observationWriter(context, sink)))`（传入真实 `EXAM_PRODUCER` 与当场 `context`），使每场败局均可产出权威 `observations`。
2. **战败一句话诊断面板**：在战败结算视图直连 `diagnoseCombatDefeat(observations, floor, quote, options)`，展示唯一可读一句话诊断、具体实测参数（如残血/未破柱/未断条）与可尝试阵容/兵形建议（不自动重开、无观测时诚实回顾、严禁写“战力不足”或编造败因）。
3. **免费无奖同敌试演 UI**：
   - 在备战与战败面板提供清晰隔离的「免费同敌试演」入口（支持临时替换 2 位护道人含裸卡试借 / 切换兵形与甲乙式），点击直接调用 `useWorldStore.getState().previewPractice(floor, overrides, options)`；
   - 明确打上“试演（零消耗·零首通·不落档）”视觉徽标，展示同敌试演胜负/击杀刻数与诊断对比；退场后验证战备丹、灵石、存档字节零变化。

> Commit + Push：试演零副作用 UI 测试与 8 题战败诊断展示单测全绿。

---

### Milestone 4（收口 · ≤50 min）：全量门禁与交接
1. 执行全套仓库验证：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build   # 必须保持 0 循环分块警告！
   git diff --stat v15/integration..HEAD
   ```
2. 推送 `origin/v15/w3-codex-combat-av`，撰写 ≤100 行的 `docs/design/v15-w3-combat-av-handoff.md`，列清阵纹/红圈/音效/试演/诊断接入位点、trace 投影入口与测试结果，交 Antigravity 执行最终合拢与双端 Playwright strict 实拍验收。
