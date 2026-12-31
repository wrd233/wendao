# Wave 3 派发任务书 · Codex 1（界面大瘦身：3 钱包、游乐场/托管、6 邀约、回归卡与对比度）

> **执行模型**：Codex 6.3 Astra（**5 小时硬窗 & 跨机协作**：按 Milestone 1→4 推进，**每完一个 Milestone 立刻跑单测、`git commit` 并 `git push origin v15/w3-codex-ui-shell`**；临近限额先推送并写 20 行 `docs/design/v15-w3-ui-checkpoint.md`）  
> **工作分支**：`v15/w3-codex-ui-shell`（起点：已合拢全部 Wave 2 经济+战斗+Store 胶水的 `v15/integration`）  
> **Node 环境**：每条命令前执行 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`（须为 `v24.x`）。

---

## 0. 开工必读（Store 胶水与施工图纸已 100% 就位，直接照单接线！）

1. `docs/design/v15-w2-economy-handoff.md`（§2 列出了你在 Wave 2 刚刚落盘的全部 Store Action 与只读函数签名：`observeInvitation / presentInvitation / answerInvitation`、`previewDelegation / confirmDelegation / revokeWarmOrder / tendCave`、`planWorldBossBatch`、`buildHomecomingSingleAction`、`setFirstBond`）
2. Dot 2 施工规格与严格验收脚本（均已在当前分支 `docs/design/v15-ux-arch/` 内）：
   - `U1_WALLET_AND_RESOURCES_UI_SPEC.md` + `u1-resource-placement.json`
   - `U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md`
   - `U3_INVITES_HOMECOMING_DEFEAT_SPEC.md` + `u3-invitations-43-map.json`
   - `U15_COPYBOOK_AND_JARGON_AUDIT.md` + `U15_CSS_A11Y_RESPONSIVE_AUDIT.md`
   - `wave3-playwright-qa.mjs`（**务必核对脚本查验的 `data-testid` / DOM 结构 / `return-card` 选择器，确保 Wave 3 联调一次过 strict 门禁！**）
3. `docs/V15_DECISION_CHARTER.md`（铁律 5、7、8：严禁强行币种互兑、严禁自动扣款、严禁上 D5-B / D7-B / 抽卡 B）

---

## 1. Wave 3 文件写入白名单（与 Wave 3 Codex 2 严格零重叠）

- **Codex 1 独占可写**：
  - `src/App.tsx`、`src/components/shell/**`、`src/components/hub/**`、`src/components/mountain/**`
  - `src/components/modals/OfflineBriefingModal.tsx`、`src/components/layout/RetreatActions.tsx`、`src/components/onboarding/**`
  - `src/components/panels/{AlchemyPanel,CavePanel,SectPanel,PrestigePanel,CultivationHub,ArmoryDomainHub,GearPanel,MeridianPanel,ForgeHallPanel,AnnalsHallPanel,TalentsPanel}.tsx`、`src/components/panels/{cave,crafts,market,meridian,prestige,star}/**`、`src/components/worldBoss/WorldBossHall.tsx`
  - `src/components/relic/{InvestmentReading.tsx,investment.css,Stage.tsx}`
  - `src/styles/{ink-theme.css,game-shell.css,afk-storybook.css,gear-redesign.css,mobile-craft.css,scene-*.css}`
  - 对应组件单测 `*.test.tsx`（仅在如必须补 1–2 行 UI 状态 selector 时才微调 `worldStore.ts`，严禁改任何经济/存档/战斗内核规则）。
- **绝对禁止修改（Wave 3 Codex 2 独占）**：
  - `src/components/towerInk/**`、`src/components/panels/CombatPanel.tsx`、`src/components/panels/tower/**`、`src/components/combat/**`、`src/components/worldBoss/WorldBossStage.tsx`
  - `src/audio/inkSynth.ts`、`src/engine/combat/**`、`src/engine/towerInk/**`、`src/data/v15Combat/**`、`src/cloud/recovery.ts`。

---

## 2. 5 小时分阶段施工清单（逐 Milestone Commit + Push）

### Milestone 1（P0 · ≤75 min）：首页 3 钱包 + 1 缺口钉 & 40 资源按需收纳
按 `U1_WALLET_AND_RESOURCES_UI_SPEC.md` 与 `u1-resource-placement.json`：
1. 重构五域共用顶栏与首页钱包条：常驻上限严控为 **3 钱包（灵石独列破境留款 / 灵气为境界刻度 / 器魄仅在持有可养真器时占位）+ 1 个动态缺口钉**（不造第 41 种货币）。
2. 将其余 31 项按需资源收纳回各自消费/培养场景中按需浮出，点击可展开 1:1 原账户明细与来源（零销毁、严禁跨币种自动互兑）。
3. 按 `U15_CSS_A11Y_RESPONSIVE_AUDIT.md` 核查顶栏与五域壳在 `390×844` 移动端零横向溢出、长列表补全 `data-local-scroll`、`Esc` 与键盘焦点归还完好。

> Commit + Push：顶栏 3+1 钱包与资源收纳组件单测全绿。

---

### Milestone 2（P0 · ≤75 min）：5 座常开游乐场 + 2 处熟务托管 + 星池初缘 A + 七道分账 UI
按 `U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md` 与 `v15-w2-economy-handoff.md` §2：
1. **5 座常开游乐场**（塔防 / 牌局 / 宗门大战 / 剑匣 / 星战）：清理每日打卡红点/焦虑催促文案，改为常开入口与“不玩不扣底薪、随时续战”明确提示。
2. **2 处熟务托管 + 旧世界首领原价 90% 批扫显式授权 UI**：
   - 炼丹文火熟方托管：接入 `previewDelegation({kind:'warm',...})` → 报价确认弹窗 → `confirmDelegation(quote)` / `revokeWarmOrder()`，展示 `alchemy.stopped` 诚实暂停原因；新方/异火/黄金窗保留手操入口。
   - 洞府旧阵复原与轮收：接入 `previewDelegation({kind:'cave',...})` → `confirmDelegation` 及独立 `tendCave({type:'auto'})` 开关，保护珍株留养。
   - 世界首领（`WorldBossHall.tsx`）：接入 `previewDelegation({kind:'boss',...})` / `planWorldBossBatch` 实现原价 90% 批量一键扫荡确认弹窗（严禁 D5-B 抬价！）。
3. **星池双席初缘（方案 A）与七道分账 UI**：
   - 普通请星池接通 `worldStore.setFirstBond(ids)`，清晰显示可换/已锁/齐备后回归愿单（严禁出现方案 B 入口）；
   - 七道面板区分显示“已付经验 / 待日结共享学额 / 账号一次性首证”。

> Commit + Push：托管显式授权、游乐场无红点与初缘选人交互单测全绿。

---

### Milestone 3（P0 · ≤75 min）：6 次主动邀约 + 离线“今日一件事”卡片 + Lv78 对比度与去黑话
按 `U3_INVITES_HOMECOMING_DEFEAT_SPEC.md`、`U15_COPYBOOK_AND_JARGON_AUDIT.md` 与 `wave3-playwright-qa.mjs`：
1. **6 次公用主动邀约**：在 `App.tsx` / onboarding 层接通 `observeInvitation`、`presentInvitation`、`answerInvitation`，替换旧主动教学浮层（仅 F0/10/15/100/250/600 六次，一次单席，跳过跨世不追，43 项原权限照开）。
2. **离线回归第一屏「今日可亲手兑现的一件事」**：重构 `OfflineBriefingModal.tsx`（及 `RetreatActions.tsx`），直连 `buildHomecomingSingleAction(s, s.pendingOfflineSummary)`：
   - 严格对齐 `wave3-playwright-qa.mjs` 检查的 `return-card` 标识与只读验真结构；
   - 仅提供导航直达，**绝不自动扣款、绝不显示“漏了 X 件”**，无立即可兑现目标时诚实显示等待原因（同时露出已可领开炉备料提示但不代领）。
3. **修复 `InvestmentReading.tsx`（及 `investment.css`）Lv78 选中态对比度**：按 U3 实算 WCAG AA（≥4.5:1）水墨色值替换偏浅选中文字；遇 `combatQuote.available === false` 时明确解释原因而非写 0%。
4. 落地 `U15_COPYBOOK_AND_JARGON_AUDIT.md` 中主壳与常驻面板的去程序员黑话替换，核对 `prefers-reduced-motion` 静态提示。

> Commit + Push：邀约节流、离线回归卡片与 `InvestmentReading` 单测全绿。

---

### Milestone 4（收口 · ≤45 min）：全量门禁、本地双端预览抽检与极简交接
1. 执行全套仓库验证：
   ```bash
   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
   npm run typecheck
   npm run test
   npm run build   # 必须保持 0 循环分块警告！
   git diff --stat v15/integration..HEAD
   ```
2. 用生产预览（或现有 Playwright 辅助）自检 390×844 与 1280×800 下 F0 / F64 回归卡 / F165 `InvestmentReading` 零控制台报错、无横向溢出。
3. 推送 `origin/v15/w3-codex-ui-shell`，撰写 ≤100 行的 `docs/design/v15-w3-ui-handoff.md`，列清改动清单、DOM/选择器对照及实测结果，交 Antigravity 终验合拢。
