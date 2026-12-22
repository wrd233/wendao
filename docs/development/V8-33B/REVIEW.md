# V8-33B · 水墨手游面板审美统一与减法精修

基于 `origin/codex/v8-33a-game-ui-kit-batch1`（`1b7d05a0dc285a66d142f636a4e183ec6fb8ac0b`）拉出分支 `agy/v8-33b-ink-ui-polish`。未改动 `src/engine/`、`src/store/`、`src/data/` 与 V19 存档结构。

## 视觉与交互重塑要点

1. **视觉体系彻底融入 `ink-theme.css`（消除“两张皮”）**
   - 废除 `V8-33A` 机械青绿实线框、硬朗直角角标 `┌ ┐` 与实心暗红方块页签；统一为**暗黑宣纸墨底 + 温润细鎏金描边 + 柔光品阶玉牌 + 卷轴金线页签**。
   - 清除按钮内原生彩色 Emoji（`💎`），改用自定义 SVG 灵石图标（`ItemMark`），并在 `gameUi.test.tsx` 中补齐源码守卫。
   - 正向主操作（藏剑阁「强化」、入塔备战「入塔斩妖」、仙途录主指引「前往 / 领赏」、首胜结算「再登下层」）统一回归**温润鎏金**；朱砂仅作「首胜」篆印与敌情细边点睛。
   - 玉简弹窗（`JadePopover` / `JadeCard`）去掉刺眼默认青绿粗焦环，改为温润鎏金细焦环与段落细金分隔线。

2. **藏剑阁痛快减法 + 常规灵石强化一按落锤**
   - **一按即落锤**：常规灵石强化由 `Stage.tsx` 同步执行 `previewOriginalAction23` → `commitOriginalAction23(ticket, { deliberate: true })` → `readOriginalDebit24`，不再跳转全屏黑底报价单；按下即触发剑身鎏金闪光、攻势飘字与强化重数跳变，支持连点爽升；换装、升星、炼魄、立契、自由炼器等重决策仍由居中玉简确认。
   - **减法重组**：拆除「锋芒」页与底栏重复的旧版强化卡片；器匣收束为单行横滑（含右缘渐隐），释放大块纵向呼吸空间；桌面与手机在 `锋芒 / 形态 / 铭纹 / 器传` 下零截断、零半截残留格，`V8-32C` 三阶兵形进化卡完整呈现在「形态」页。
   - **手机端释放主视觉**：顶部收束为单一轻质工具行，将孤品飞剑圆框展台置顶并扩至 36% 视口高度，隐藏重复的四器位条，四柱页签移至剑下拇指区。

3. **入塔备战重构为一屏战术板**
   - 顶部紧凑整合敌情提示、战力对照与五兵形/甲乙定式切换；中段「法宝 / 功法 / 战备丹」桌面 6 列单行呈现、手机单行横滑渐隐；底部固定停靠「去藏剑阁 / 换层 / 镇妖碑」快捷入口与温润鎏金「入塔斩妖」主键，双端零裁切、1 秒开打。

4. **仙途录恢复首屏聚焦 + 平滑卷章导轨**
   - 将当前主线指引卡片置顶并突出鎏金主行动键，下方承接本章进度、平滑右缘渐隐（支持滚轮横滑）的卷章序号导轨与其余行迹。

5. **锁妖塔首胜结算托盘收尾抛光**
   - 强化朱砂双线篆印与落印动效（兼容 `prefers-reduced-motion`），奖励玉牌融入品阶柔光，保留 `归山` + `再登下层` 底部双键与 `战后请教` 玉简。

## 双端实拍对照（1280×800 与 390×844）

| 场景 | 手机 390 × 844 | 桌面 1280 × 800 |
| --- | --- | --- |
| 藏剑阁 · 锋芒 | [锋芒](phone-gear.jpg) · [一按落锤](phone-gear-enhanced.jpg) | [锋芒](desktop-gear.jpg) · [一按落锤](desktop-gear-enhanced.jpg) |
| 藏剑阁 · 形态与玉简 | [进化卡](phone-gear-evolution.jpg) · [玉简](phone-gear-jade.jpg) | [进化卡](desktop-gear-evolution.jpg) · [玉简](desktop-gear-jade.jpg) |
| 入塔备战 | [备战](phone-combat.jpg) | [备战](desktop-combat.jpg) |
| 第 5 层首胜结算 | [首胜](phone-combat-result.jpg) | [首胜](desktop-combat-result.jpg) |
| 仙途录 | [当前卷章](phone-quest.jpg) · [支线领赏](phone-quest-side.jpg) | [当前卷章](desktop-quest.jpg) · [支线领赏](desktop-quest-side.jpg) |

## 全量校验

- `npm run typecheck`：通过
- `npm run test`：286 个测试文件全绿（目标 7 面板 0 `<details>`、0 `<select>`、0 系统彩色 Emoji）
- `node scripts/audit-disclosure-budget.mjs`：通过
- `node tiandao/validate.mjs src/data/tiandaoArcs/*.json`：通过
- `node src/engine/meridianDao/audit.ts`：通过
- `node docs/development/V8-13A/projection-audit.mjs`：通过
- `npm run build`：通过
- 真实 Chromium 双端验收（`node docs/development/V8-33B/browser.mjs`）：6 条桌面/手机主链路全绿，零横向溢出、触控格 ≥ 44×44、减动效静态描边、键盘 `Tab / Enter / Esc` 与遮罩焦点归还、Console 0 报错。
