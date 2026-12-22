# V8-34 · 破境仪式感、第 3 层择宝高光与前 30 分钟 UI 统一

基于 `origin/feat/v8-living-world`（`f2b078355d0b8d9a09a1f905b05ba718b7481aab`）拉出分支 `agy/v8-34-breakthrough-early-ui`。未改动 `src/engine/`、`src/store/`、`src/data/` 与 V19 存档结构。

## 核心改造要点

1. **境界阶段直观化 + 小/大破境仪式感升级**
   - **经脉气海（`MeridianPanel.tsx` & `scene-meridian.css`）**：顶部新增宣纸鎏金「境界阶段轨」（`.inner-realm-strip`），直出当前大境、小阶圆珠进度（初期/中期/圆满 或 一重/二重/极境）、气海充能条与「蓄势 / 临门一脚 / 可破境」状态；丹田与破境主键在临近/就绪时呈现克制鎏金蓄势（兼容 `prefers-reduced-motion`）。
   - **非阻断跃升玉印**：冲开穴位或小境界跃迁时，舞台上方弹出不打断操作节奏的水墨朱砂玉印（`通脉 / 周天 / 破境`）与真实攻势/聚气/神识增量跳字。清除 `MeridianPanel.tsx` 残留的 `<details>`，改以 `JadePopover` 呈现冲穴前后变化。
   - **大境界渡劫与破境封赏页（`TribulationModal.tsx` & `App.tsx`）**：升级为与 `VictoryLootTray` 一脉相承的「封赏级仪式页」（`.ui-ceremony`），包含朱砂双线篆印（`成境 / 破境`）、`StatDeltaRow` 真实前后数值对比（攻势 / 神识上限 / 战力 / 气海上限）、新境敕封卡（突出 `unlockHint`、金丹品阶、筑基二阶兵形演化与渡劫底蕴）以及渡劫败退复盘与一键补强入口。

2. **道体行囊（`DaoBodySheet`）与大道阶碑（`DaoLadderSheet`）去网页化**
   - 清零两处共 **7 个 `<details>`**，统一采用 `V8-33B` 卷轴金线页签（`.ui-tabs`）、随身灵资墨玉铭牌、灵草/丹药 84×84 柔光玉牌网格（`LootGrid`）与 `JadePopover` 玉简（查词、收支与去处、通才兼修旧路、阶位详解、大道线索、换极境印）。
   - `DaoLadderSheet` 直接摊开当前阶位证道条件清单与「前往」快捷入口，不再藏进折叠条。

3. **第 3 层机制武器二选一「高光择宝大卡」与塔内败退整备统一**
   - **`CuratedPickModal.tsx` & `curated.css`**：第 3 层首通「流莹丝剑」vs「玄铁重刀」升级为桌面左右双卷对峙（青玉剑意 vs 炙金重刃）、手机端垂直高光双卡，突出大器物水墨图、兵形定位玉签（「游龙御剑 · 多波清场」vs「重刃厚盾 · 硬撼强敌」）、筑基二阶进化预告卡与鎏金「择定此兵」主键；清除普通三选一中的 `<details>`，改用 `JadePopover`。
   - **`TowerOverlay.tsx` & `BattleLoot.tsx`**：败退界面重构为与 `VictoryLootTray` 同源的 `.ui-loot.ui-loot-defeat` 墨青双线「暂退」篆印托盘，明确展示敌余气血条、战局诊断、一键「去藏剑阁强化 / 原式再战 / 备战 / 归塔整备 / 换式再战」；清除 `BattleLoot.tsx` 中的 `<details>`。

4. **顶部轻盈回执玉签 + 手机端 HUD 可读性 + `RetreatActions` 统一**
   - 全局任务回执（`.quest-receipt`）重构为**顶部轻盈水墨鎏金玉签**，贴近顶栏下方安全区（经脉页自动避让阶段轨），彻底远离底部拇指操作区，带平滑入场与 `prefers-reduced-motion` 静态降级。
   - 强化仙山手机端（390×844）与桌面端顶栏境界铭牌、灵气流速与灵石数字的暗底细金对比度。
   - 清除 `RetreatActions.tsx` 中 `GreaterGatePreview` 的 `<details>`，统一为水墨鎏金卡片。

## 双端实拍验收（1280×800 与 390×844）

| 场景 | 手机 390 × 844 | 桌面 1280 × 800 |
| --- | --- | --- |
| 仙山主画卷 + 顶栏 + 新顶部回执玉签 | [仙山与回执](phone-hub-receipt.jpg) | [仙山与回执](desktop-hub-receipt.jpg) |
| 经脉气海（阶段轨 + 通脉跃升玉印） | [经脉气海](phone-meridian.jpg) | [经脉气海](desktop-meridian.jpg) |
| 破境封赏仪式页 | [破境封赏](phone-tribulation.jpg) | [破境封赏](desktop-tribulation.jpg) |
| 道体行囊（0 `<details>`） | [行囊与道体](phone-daobody.jpg) | [行囊与道体](desktop-daobody.jpg) |
| 大道阶碑（0 `<details>`） | [脉道阶碑](phone-daoladder.jpg) | [脉道阶碑](desktop-daoladder.jpg) |
| 第 3 层双剑对峙择宝大卡 | [二选一高光](phone-curated-pair.jpg) | [二选一高光](desktop-curated-pair.jpg) |
| 锁妖塔败退整备托盘 | [暂退整备](phone-tower-defeat.jpg) | [暂退整备](desktop-tower-defeat.jpg) |

## 全量校验

- `npm run typecheck`：通过
- `npm run test`：286 个测试文件全绿（14 个目标面板纳入 `gameUi.test.tsx` 源码守卫：0 `<details>`、0 `<select>`、0 系统彩色 Emoji，全项目 `<details>` 净减 11 个）
- `node scripts/audit-disclosure-budget.mjs`：通过
- `node tiandao/validate.mjs src/data/tiandaoArcs/*.json`：通过
- `node src/engine/meridianDao/audit.ts`：通过
- `node docs/development/V8-13A/projection-audit.mjs`：通过
- `npm run build`：通过
- 真实 Chromium 双端验收（1280×800 & 390×844）：14 张实拍全覆盖，0 Console/Page Error，0 横向溢出，0 DOM `<details>`，玉简 `Esc` 关闭与焦点归还正常。
