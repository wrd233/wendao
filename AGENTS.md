# AGENTS.md · 《问鼎长生录》接手开发指南

当前版本为 V2.5，最高境界为炼虚初期。改动玩法前请先读 [V2.5 精修设计](docs/POLISH_RESEARCH_AND_DESIGN.md)、[GDD](docs/GDD.md)、[系统机制与数值平衡](docs/SYSTEMS_AND_BALANCE.md) 和 [技术架构与开发路线](docs/ARCHITECTURE.md)。[README 的破境节奏](README.md#破境节奏)记录实际门槛、离线结算与实测曲线。

## 本地验证

本机 macOS 统一使用 Homebrew Node 24。默认 Node 安装可能缺少 libsimdjson。

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
npm run build
npm run dev
```

提交前跑齐类型检查、Vitest 和生产构建。验证 UI 时使用本地预览，或导入独立的测试档。开发模式的「存档与设置」可模拟离线 10 分钟、2 小时、8 小时与 24 小时。

## 模块约定

- 新境界、功法、法宝、草药、丹方、分身岗位与游历、试炼、弟子词条、灵脉和天劫词条优先写入 `src/data/`。
- `src/engine/` 保持纯 TypeScript。丹炉、分身、宗门和前世道忆由在线循环与闭关共用结算。离线满效基础 12 小时，可扩至 24 小时。自动压炉消耗实际神识。
- `src/data/navigation.ts` 将系统放入修行、历练、洞天和大道，由境界决定可见入口。罗盘和行动信号走 `attentionEngine.ts`，破境门槛与实际操作共用判定。保持鎏金焦点和青玉待办各自的触发层级。
- 洞府走 `evaluateGameCave` 读取实际五行规则。丹药、穿戴与继承须采用 `trialEngine.ts` 的限制和永久奖励。跨系统属性由 `modifierEngine.ts` 汇总并传入独立 Canvas 战斗引擎。
- 软上限集中在 `src/data/balance.ts` 与 `mathCurves.ts`。新增流派乘区接入实战派生数值和乘区玉简，改完用 `balanceAudit.test.ts` 检查普通相生、分段优势、过夜与高值增长。
- 破境和引雷台共用九道落雷与护法逻辑。发起、扣费和后续结算保持同一份状态，承雷中的备份要能恢复原进度。
- `useGameStore.ts` 管理 UI 动作和存档。当前版本 7 支持导入版本 1 至 6。新增持久化字段时提升 `saveEngine.ts` 的 `SCHEMA_VERSION`，更新初始值、校验和旧档迁移测试。阵图保存建筑位置，复原按当前财力支付。护道继承同时带走所选法宝的器灵和天劫词条。
- `ink-theme.css` 沿用暗黑宣纸、鎏金、青玉、朱砂和幽紫。动画需兼容减少动态效果设置，弹窗与操作需支持键盘。

## V2.5 验收路径

- 炼气检查三域和罗盘，筑基后从罗盘补洞府门槛，打通小周天后用键盘展开经脉图和乘区玉简。
- 筑基查看并穿戴古宝，金丹用两味灵草试出隐藏丹方。
- 元婴派遣分身，从八小时出关简报直接查游记或竞价，并核对心魔及产出。
- 兵解时选择天道试炼，核对永久奖励和历世道果碑。购买前世道忆与阵图铭心后验证自动冲穴与跨世复原。
- 化神立宗、招徒灌顶、出征和法相降临，淬出词条后按多维门槛冲击炼虚。
