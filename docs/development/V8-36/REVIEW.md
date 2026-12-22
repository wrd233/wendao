# V8-36 验收报告 · 藏剑阁极简手游化、每星 20 级长线咬合与仙山独立养成殿堂

- **分支**：`agy/v8-36-gear-workshops-and-curve`（起点基线：`origin/feat/v8-living-world` `9717bbd`）
- **设计稿同步**：[`docs/design/07-gear-simplification-and-workshops.md`](../../design/07-gear-simplification-and-workshops.md)

---

## 一、核心交付总结

### 1. 每星 20 级强化↔升星强咬合曲线（零 V19 存档破坏）
- 新增纯函数 `enhanceCapFor(original, state)`、`enhanceBonusFor(level)`、`enhanceStepDelta(next)`（`src/engine/natalCraft/growth/training.ts`）：
  - `1★ → 20` 级、`2★ → 40` 级、`3★ → 60` 级、`4★ → 80` 级、`5★ → 100` 级；
  - `5★` 且化神期（`realmIndex >= 5`）破限至 `150` 级；
  - `5★` 且大乘/飞升（`realmIndex >= 7 || ascensionCount > 0`）开仙阶破限至 `200` 级。
- `Lv.1` 保持 `12 灵石` 兼容前期节奏与老单测，`Lv.1 → Lv.200` 采用分段平滑纯灵石消耗与分段递减增幅，经 `balanceAudit.test.ts` 与 `temper25` 验证不击穿软上限。
- `validate.ts` 与 `trail28.ts` 放宽强化上限至 `200`，V19 存档字段零新增，老档 `enhance: 0..5` 无损承接。

### 2. 藏剑阁极简手游化（语义驱动主钮变形）
- 彻底清场 `Stage.tsx` 与 `GearPanel.tsx`：移除 `入塔试剑`、`闲置炼魄`、`另铸青竹剑`、`选材另铸`、`铭纹与器灵`、`器传/立契`、`问剑牌局`、`养成花费与出处` 等框框按钮。
- 仅留：已启装备槽位条、水墨孤品大立绘展台 + 右上角 `ⓘ` 玉简、星级玉星与强化进度条、攻势/守势跳变预览、兵形三阶进化条、极简行囊格、底部唯一随状态变形的主成长区（`换上此兵` ↔ `强化` / `连强 +5` ↔ `升星突破 · N★ → N+1★` ↔ 破限圆满状态签）。

### 3. 仙山主画卷三大独立殿堂 + 引路小剧情 + 问剑牌局归位
- **铸剑炉**（`ForgeHallPanel.tsx`）：独立场景，设 `炼魄`（一键炼化闲置旧兵/素坯回炉）与 `铸兵`（选材平锻/寻质铸兵）。
- **铭纹殿**（`RefiningPanel.tsx` 升级）：整合 `引雷淬纹`、`词条洗练` 与 `器灵共鸣`。
- **器传阁**（`AnnalsHallPanel.tsx`）：独立场景，设 `前尘履历`（亲笔题名/历劫旧影）、`本命立契`（结契/祭炼）与 `传家器谱`（珍品锁印/历世见证）。
- **首次开门引路小剧情**：在 `src/data/lore.ts` 与 `SceneIntroSheet.tsx` 为三大殿堂写入 4 句修仙韵味开卷对白，首次进入自动落档（并修复 `worldStore.ts` `setActiveTab` 以支持动态披露殿堂的初见记录）。
- **问剑牌局归位**：从藏剑阁顶栏移出，归入「游历山门」（`MountainRoutes.tsx`）的「剑道雅戏」区。

### 4. 运行时渐进披露真源与素材零剧透
- 新增 `src/engine/equipmentDisclosure.ts` 统一驱动 `showForgeHall`、`showInscribeHall`、`showAnnalsHall`、`showStarBreakthrough`、`showEssenceCurrency`、`visibleCurrencies(state)`。
- 炼气开局新档：藏剑阁、仙山与行囊彻底隐藏 `器魄 0`、`器灵修为 0`、`炼魄`、`另铸`、`铭纹`、`器传`、`入塔试剑`、`问剑牌局`；所有已展示素材均带 `JadePopover` 一句话「来源 → 唯一经典用途」。

---

## 二、全量工程检验结果

| 校验项 | 结果 |
| --- | --- |
| `npm run typecheck` (`tsc -b --noEmit`) | ✅ 通过（0 错误） |
| `npm run test` (Vitest 全量 287 文件，含新增 `equipmentDisclosure.test.tsx`) | ✅ 全绿 |
| `node scripts/audit-disclosure-budget.mjs` | ✅ R1–R5 全通过 |
| `node tiandao/validate.mjs src/data/tiandaoArcs/*.json` | ✅ 通过 |
| `node src/engine/meridianDao/audit.ts` | ✅ 通过 |
| `node docs/development/V8-13A/projection-audit.mjs` | ✅ 通过 |
| `npm run build` | ✅ 通过 |
| Chromium 1280×800 & 390×844 实拍与控制台检查 | ✅ 0 Console Error / 0 Page Error |

---

## 三、真实 Chromium 双端实拍截图索引

### 桌面端（1280×800）
- 炼气开局极简藏剑阁（零剧透）：[`desktop-01-gear-fresh.jpg`](./desktop-01-gear-fresh.jpg)
- Lv.20 满重自动变形【升星突破 1★→2★】：[`desktop-02-gear-lv20-star.jpg`](./desktop-02-gear-lv20-star.jpg)
- 仙山主画卷三大独立殿堂地标：[`desktop-03-hub-workshops.jpg`](./desktop-03-hub-workshops.jpg)
- 游历山门（殿堂 + 问剑牌局归位）：[`desktop-03b-gates-sword-deck.jpg`](./desktop-03b-gates-sword-deck.jpg)
- 铸剑炉首次开门引路小剧情：[`desktop-04a-forge-intro.jpg`](./desktop-04a-forge-intro.jpg)
- 铸剑炉主界面（炼魄 / 铸兵）：[`desktop-04-forge-hall.jpg`](./desktop-04-forge-hall.jpg)
- 铭纹殿主界面（引雷淬纹 / 词条洗练 / 器灵共鸣）：[`desktop-05a-inscribe-hall.jpg`](./desktop-05a-inscribe-hall.jpg)
- 器传阁主界面（前尘履历 / 本命立契 / 传家器谱）：[`desktop-05-annals-hall.jpg`](./desktop-05-annals-hall.jpg)
- 飞升态 5★ 破限强化（Lv.128 / 200）：[`desktop-06-gear-immortal-200.jpg`](./desktop-06-gear-immortal-200.jpg)

### 手机端（390×844）
- 炼气开局极简藏剑阁：[`phone-01-gear-fresh.jpg`](./phone-01-gear-fresh.jpg)
- Lv.20 升星突破变形：[`phone-02-gear-lv20-star.jpg`](./phone-02-gear-lv20-star.jpg)
- 仙山主画卷三大殿堂防重叠布局：[`phone-03-hub-workshops.jpg`](./phone-03-hub-workshops.jpg)
- 铸剑炉手机端：[`phone-04-forge-hall.jpg`](./phone-04-forge-hall.jpg)
- 器传阁手机端：[`phone-05-annals-hall.jpg`](./phone-05-annals-hall.jpg)
- 飞升态 200 级破限手机端：[`phone-06-gear-immortal-200.jpg`](./phone-06-gear-immortal-200.jpg)
