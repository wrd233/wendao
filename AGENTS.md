# AGENTS.md · 《问鼎长生录》接手开发指南

当前版本已实现 V1.5 体验修补与 V2 长线玩法，最高境界为炼虚初期。改动玩法前请先读 [GDD](docs/GDD.md)、[系统机制与数值平衡](docs/SYSTEMS_AND_BALANCE.md)、[技术架构与开发路线](docs/ARCHITECTURE.md)。[README](README.md) 记录当前实际门槛、结算规则和验收路径。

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
- `src/engine/` 保持纯 TypeScript。丹炉、分身和宗门由在线 10Hz 循环与 `offlineEngine.ts` 共用结算。离线前 12 小时满效，跨过黄金窗口也要按神识成本结算压炉。
- 洞府走 `evaluateGameCave` 读取实际五行规则。丹药、穿戴与继承须采用 `trialEngine.ts` 的限制和永久奖励。跨系统属性由 `modifierEngine.ts` 汇总并传入独立 Canvas 战斗引擎。
- 破境和引雷台共用九道落雷与护法逻辑。发起、扣费和后续结算保持同一份状态，承雷中的备份要能恢复原进度。
- `useGameStore.ts` 管理 UI 动作和存档。新增持久化字段时提升 `saveEngine.ts` 的 `SCHEMA_VERSION`，更新初始值、校验和旧档迁移测试。沿用既有 localStorage 键，保证 V1 版本 1、2 的 Base64 备份可导入。护道继承须同时带走所选法宝的器灵和天劫词条。
- `ink-theme.css` 沿用暗黑宣纸、鎏金、青玉、朱砂和幽紫。动画需兼容减少动态效果设置，弹窗与操作需支持键盘。

## V2 验收路径

- 筑基查看并穿戴古宝，金丹用两味灵草试出隐藏丹方。
- 元婴在多个岗位派遣分身，查游记、竞价或威压，并核对心魔和出关收益。
- 兵解时选择天道试炼，验证规则、完成条件、永久奖励及历世道果碑。
- 化神立宗、招徒灌顶、出征和法相降临，淬出词条后按多维门槛冲击炼虚。
