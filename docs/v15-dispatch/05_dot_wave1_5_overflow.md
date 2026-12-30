# Wave 1.5 续跑任务书 · Dot 1 & Dot 2 无缝接力队列（防空转指南）

> **启用时机**：当 **Dot 1** 或 **Dot 2** 提前跑完 Wave 1 全部 6 路任务并推送远端后，若 **Codex 1 / Codex 2** 仍在施工或已触及 5 小时额度冷却期，**不要停机等待！** 立即在各自原分支/原 worktree 顺序启动本文件的 **Round 1.5（6 路并行）**（乃至 Round 1.6），全程继续严守 **`src/` 全量只读** 铁律，产出全部直供 Wave 2 编码加速与 Wave 3 一次验收，**零阻塞、零冲突**。

---

## 一、Dot 1 · Round 1.5 接力包（`v15/dot-combat-design` · 6 路并发）

> **写入白名单不变**：仅写 `docs/design/v15-combat/**` 与 `scripts/research/v15-combat/**`。

### Track C1.5-1 · 5 尊世界首领 + 15 关主 120Hz 交互红圈与双态细化表
- **输出**：`docs/design/v15-combat/r15-worldboss-15kings.json` + `R15_WORLDBOSS_15KINGS_SPEC.md`
- **任务**：对齐 `src/data/playerLoopContract.ts`（`WORLD_BOSS_SPECS`）与 `src/engine/towerInk/worldBossArena.ts`，为 5 尊世界首领（赤炉/骨皇/朱雀/鲲/混沌）的 `daily_raid (75s)` 与 `true_kill (120s)` 双态，以及 12 正席 + 3 客座关主，补全完整 0.6–1.2s（72–144 tick）可交互红圈/拆柱/断法参数、托管及格路径、手操抢秒收益与 `Observation` 验收事件。

### Track C1.5-2 · 离线战斗设计沙盘 HTML（含 WebAudio `inkSynth` 试听）
- **输出**：`docs/design/v15-combat/v15-combat-sandbox.html`（单文件自包含，双击浏览器即可离线打开）
- **任务**：可视化呈现 C1–C5 全部配置：15 人 0 蛊机制检索、5×6 兵形×作业化学联动矩阵、48 关八题排班、0.6–1.2s 红圈时序动画演示，并内置 WebAudio 按钮让制作人直接试听 C5 设计的 `Q1–Q8` 金石音效与开场 1 秒水墨阵纹。

### Track C1.5-3 · Wave 2 Codex 2 直通车：强类型 TypeScript 数据草案 + 80+ 单元测试清单
- **输出**：`docs/design/v15-combat/wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md` + `WAVE2_TEST_CASES.md`
- **任务**：按当前 `src/engine/towerInk/` 与契约类型，把 C1–C4 的 JSON 整理为**可直接复制进 `src/data/` 的强类型 TS 数据结构模板**，并写出 ≥80 条可直接翻译为 `vitest` 的边界用例（覆盖 15 人 0 蛊生效、30 格联动触发与拒触、Q4 真背刺扣血、Q5 双禁平民解、防永动红队），**把 Wave 2 Codex 2 的手写建表耗时压减 50%+**。

### Track C1.5-4 · 上界深渊（601–800）四带词缀 + T4 塔签与 K1–K6 协同/反制表
- **输出**：`docs/design/v15-combat/r15-abyss-boons.json` + `R15_ABYSS_BOONS_SPEC.md`
- **任务**：读取 `src/data/towerBoons.ts`、`src/data/towerEvents.ts`，设计 601–800 深渊四带的战前词缀轮换与 T4 塔签配合表，确保不靠数值膨胀也能让 6 套作业在深渊轮流高光且无单一通吃队。

### Track C1.5-5 · `Observation[] → 战败一句话诊断` 确定性规则引擎表
- **输出**：`docs/design/v15-combat/r15-defeat-diagnosis-rules.json` + `R15_DEFEAT_DIAGNOSIS_RULES.md`
- **任务**：写出完整的确定性优先级决策树：输入一场败局的 `Observation[]` 汇总字段 + 关口考题 `Q1–Q8` + 报价原因码，严格输出唯一的诊断 ID、可核验数字占位符（如“右下柱截止时剩 18% HP”）与推荐试演动作，供 Wave 3 前端零猜测直连。

### Track C1.5-6 · 远端 `v15/codex-combat` 增量兼容预检（动态感知）
- **输出**：`docs/design/v15-combat/R15_CODEX2_SYNC_AUDIT.md` + 扩展 `scripts/research/v15-combat/validate-v15-combat-specs.ts`
- **任务**：执行 `git fetch origin` 检查 `origin/v15/codex-combat` 相对 `v15/base` 是否有新提交：
  - **若有新提交**：只读检查 Codex 2 已落地的 `ticketLedger.ts`、`observation.ts`、`practiceArena.ts`、`pricing.ts` 精确导出签名，立即修正 C1–C5 JSON 字段命名使其与 Codex 2 真实 TypeScript 接口 **100% 字节级对齐**，并输出《Wave 2 无缝衔接对照表》。
  - **若尚无新提交**：对 C1–C5 + R1.5 新增表跑 1,000 组随机模糊边界校验（极端冷却、同刻冲突、全双禁组合）并更新校验报告。

---

## 二、Dot 2 · Round 1.5 接力包（`v15/dot-ux-audit` · 6 路并发）

> **写入白名单不变**：仅写 `docs/design/v15-ux-arch/**`。

### Track U1.5-1 · 双端离线可交互 UI 线框工作台 HTML（水墨暗黑宣纸风）
- **输出**：`docs/design/v15-ux-arch/v15-ui-workbench.html`（单文件自包含，支持一键切换 `390×844` 手机与 `1280×800` 桌面视图）
- **任务**：高保真可交互演示 U1–U3 全部核心重构面：① 首页 3 钱包 + 1 缺口钉（含展开明细抽屉）；② 5 座游乐场收纳 + 2 处托管显式授权弹窗；③ 离线回归“今日可亲手兑现的一件事”只读卡片；④ 战败一句话诊断 + 免费同敌试演按钮 + `InvestmentReading` Lv78 修正后对比度；⑤ 6 次主动邀约节流演示。方便制作人在 Wave 3 动工前直观确认。

### Track U1.5-2 · Wave 3 Playwright 双端自动化验收脚本参考实现
- **输出**：`docs/design/v15-ux-arch/wave3-playwright-qa.mjs` + `U15_PLAYWRIGHT_CHECKLIST.md`
- **任务**：按仓库现有 `playwright`（`1.58.2`）API 写出可直接运行于 `npm run preview` 的端到端验收脚本草案，覆盖：`390×844` & `1280×800` 截屏、首页常驻钱包数 `<= 3 + 1` DOM 断言、5/15/45min 点击次数统计、`Esc` 关闭与焦点归还、`prefers-reduced-motion: reduce` 静态态校验、Console 零报错检查。Wave 3 Antigravity 直接拷入即可跑，大幅节省额度。

### Track U1.5-3 · 玩家面去黑话与水墨文案总词典（Copybook）
- **输出**：`docs/design/v15-ux-arch/U15_COPYBOOK_AND_JARGON_AUDIT.md` + `u15-copy-table.json`
- **任务**：全仓扫描 `src/components/**` 与 `src/data/**`，揪出所有泄露到界面的工程术语/数值黑话（如 `spread / cap / schema / legacy / tick / DPS / EHP / 溢出率` 未翻译文案及误导性“漏了 X 件 / 战力不足”文案），逐行给出 `file:line` 与暗黑水墨修仙口吻 1:1 替换文案。

### Track U1.5-4 · 全仓响应式溢出、滚动容器与 WCAG AA 对比度体检
- **输出**：`docs/design/v15-ux-arch/U15_CSS_A11Y_RESPONSIVE_AUDIT.md`
- **任务**：系统扫描 `src/styles/**` 与 `src/components/**/*.css`：列出在 `390×844` 下存在横向溢出风险的固定宽度、缺少 `data-local-scroll` 的长列表容器、暗黑宣纸底色上对比度 `< 4.5:1` 的文本/选中态色值（含 `InvestmentReading.tsx` Lv78 之外的同源隐患）及无减弱动效兜底的 `@keyframes` 动画清单。

### Track U1.5-5 · V22 合成测试存档夹具集 + 远端 Codex 1/2 增量合规审计
- **输出**：`docs/design/v15-ux-arch/v22-fixtures/`（6 份标准测试档规格 JSON）+ `U15_CODEX_SYNC_AUDIT.md`
- **任务**：
  1. 设计 6 份覆盖全验收路径的纯净 V22 测试档构造配方（新档 F0 / 筑基 F64 睡醒 / 99→100 断崖验证档 / 元婴 4-15 60→70 淬锋档 / 首次轮回跨世重领验证档 / 大乘 F600 飞升档）；
  2. 执行 `git fetch origin` 检查 `origin/v15/codex-economy` 与 `origin/v15/codex-combat` 已推提交：若有新提交，逐项核查文件白名单越界、四张共享表列冲突、V22 清理遗漏项，并输出《Wave 2 串行合拢预检单》直接交 Antigravity。

### Track U1.5-6 · 首 30 分钟逐分钟心智压测与点击预算防爆审计
- **输出**：`docs/design/v15-ux-arch/U15_FIRST_30MIN_PACING_STRESS.md`
- **任务**：以“完全不懂规则的新玩家”视角，按 0 / 3 / 5 / 10 / 15 / 20 / 30 分钟切片模拟 U1–U3 + C1–C5 联立后的完整体验：逐拍统计入口数与输入次数（强制卡死 5/15/45 min ≤ 3/4/6 入口、10/18/34 输入），排查 6 次邀约撞车、首抽选人迷茫、首次战败无路可试等断点并给出修补补丁。

---

## 三、Round 1.6 自动续跑触发条件（若 Codex 仍未合拢）

若 Round 1.5 亦已完成而 Codex 仍在冷却或收尾：
- **Dot 1** 自动进入 **Round 1.6**：① 交叉读取 `origin/v15/dot-ux-audit` 的 U3 战败诊断与 U6 盲测脚本，把 C4 的 48 关诊断 key 与 U3 的 12 套文案 100% 联表对齐；② 补齐 `docs/design/v15-combat/R16_BALANCE_SENSITIVITY.md`（对方案 I 下 F15/F65/F165/F300/F600 五大锚点的 0 蛊裸卡 vs G20 容错敏感性分析）。
- **Dot 2** 自动进入 **Round 1.6**：① 交叉读取 `origin/v15/dot-combat-design` 的 C5 视听词典，把开场阵纹/红圈/音效接入点补充进 Wave 3 施工清单与 Playwright 断言；② 按 `origin/v15/codex-economy` 与 `origin/v15/codex-combat` 最新 SHA 更新 `U5_LIVING_DOCS_DIFF_PROPOSAL.md` 至准终稿，让 Wave 2 Antigravity 合拢后 5 分钟内即可更新全部活文档。
