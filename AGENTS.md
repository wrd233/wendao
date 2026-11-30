# AGENTS.md · Codex 接手开发指南

欢迎接手《**问鼎长生录**》！本仓库已完成 **暗黑水墨宣纸主题底座 + V1 全系统可玩框架骨架**，并配套完整设计文档，便于你直接迭代打磨视觉手感、数值曲线、肉鸽内容量与 V2/V3 扩展系统。

## 1. 先读文档（设计真理源）

在改动玩法或数值前，请先查阅：
- `docs/GDD.md`：核心设计支柱、实力的五大用途、六大境界逐步解锁路线、离线与肉鸽/收集理念、暗黑水墨宣纸视觉规范。
- `docs/SYSTEMS_AND_BALANCE.md`：经脉闭环、5×5 五行生克与大周天算法、丹毒反转公式、跨系统 `Modifier & Trigger` 模型、锁妖塔分段控速规则与离线/转生公式。
- `docs/ARCHITECTURE.md`：目录分层原则、60FPS 战斗与 10Hz 放置解耦规范、V1–V3 里程碑。

## 2. 本地运行与构建验证

> **环境提示（本机 macOS）**：默认 `/opt/homebrew/bin/node`（v25）存在 `libsimdjson` 动态库缺失，请统一前置 Node 24 路径运行 npm/vite 命令：

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck   # 严格 TypeScript 检查（必须 0 报错）
npm run build       # tsc -b + vite build 生产构建验证
npm run dev         # 启动本地预览（默认 http://localhost:5173）
```

## 3. 代码分层与扩展铁律

- **纯数据驱动（`src/data/*`）**：新增境界、灵草、丹药、功法、法宝、肉鸽机缘签、图鉴羁绊、先天命格，优先在 `src/data/` 扩展配置表，不要把游戏内容硬编码进 React 组件。
- **纯逻辑引擎（`src/engine/*`）**：无 React 依赖。
  - `caveGrid.ts`：5×5 五行相生/相克与大周天闭环检测。
  - `modifierEngine.ts`：分层乘区（`flat` / `additive` / `more`）与**跨系统黑科技桥接**（如丹毒→毒爆倍率、洞府灵气→星轨激光）。新增跨系统流派联动请在这里接入。
  - `offlineEngine.ts`：确定性离线结算与《出关简报》。顶栏内置「模拟睡 8h」按钮方便随时测试过夜体验。
  - `combat/CombatEngine.ts`：独立 60FPS HTML5 Canvas 2D 引擎（自动御剑为主 + 轻度鼠标走位躲 Boss 红圈 + 一键托管 + 空格大招）。
- **状态与存档（`src/store/useGameStore.ts`）**：Zustand 管理全局状态与 `localStorage` 持久化；若新增持久化字段，请同步更新 `createInitialState()`、`loadSavedState()` 与 `saveNow()`，并注意保持 `schemaVersion` 兼容。
- **视觉基调（`src/styles/ink-theme.css`）**：保持**暗黑水墨宣纸 + 鎏金/青玉/朱砂/幽紫语义化发光**的高级克制质感，避免花哨廉价渐变。

## 4. 推荐给 Codex 的优先打磨清单

1. **视觉与交互 Juice 升级**：
   - 在 `CombatEngine.ts` 中升级水墨飞剑剑形渲染（剑柄+剑光拖尾）、水墨晕染击杀烟雾、屏幕微震动开关、Boss 多形态弹幕与连击音效节奏。
   - 在 `MeridianPanel.tsx` 增加灵气沿经脉曲线流动的 SVG 粒子动画；在 `CavePanel.tsx` 悬停格子时高亮相生（绿/青）与相克（红）邻接连线。
   - 为大境界突破制作专属**【渡劫天雷演出弹窗】**（九道天雷倒计时 + 祭法宝挡雷交互）。
2. **肉鸽深度与内容扩充**：
   - 扩充 `src/data/roguelike.ts` 至 30+ 枚高联动肉鸽神通签，并加入秘境奇遇事件（赌石、古修遗骸、魔尊交易、黑市灵商）。
   - 在 `src/data/relicsAndTechniques.ts` 与 `src/data/codex.ts` 扩充至 40+ 图鉴条目与 10+ 套装羁绊。
   - 开放炼丹自由试药/发现隐藏丹方与丹炉危险波动时的手动即时【神识压炉】QTE 爽点。
3. **体验与数值精修**：
   - 补充存档导入/导出 UI 弹窗（Store 已内置 `exportSaveBase64` / `importSaveBase64`）。
   - 精调炼气 → 筑基 → 金丹 → 元婴的节奏曲线，并给 `caveGrid.ts`、`modifierEngine.ts`、`offlineEngine.ts` 补充单元测试（如 Vitest）。
4. **迈向 V2 系统**：
   - 按 `docs/ARCHITECTURE.md` 接入【元婴出窍多线分身】【奇遇游历/拍卖会】【开宗立派与弟子灌顶】【引雷台主动引天劫淬宝】。
