# V15 战斗线交接

## 交付版本

- `v15/codex-combat` 基于 `51d7993656ea3dc5174e6cc88e0febb79cbb471f`。验收的最终实现为 `ca2601bb74ff0534a4ffaa7412a15ef414ae63d2`，`src` 树为 `d6e74c1f896b2f646e0f45dc638e7f111b0d106f`。
- M1 `3d9be4c6a19b9728c7ec8645d36047fc5a55df6d` 实装方案 I，清除预算、报价和预算测试里的迁移保底。
- M2 `dd99ed607ee46e1bfc41cb323f72576ff71e4d59` 加入单场票据、只读观测、同敌试演及派生回能防护。
- M3 `ca2601bb74ff0534a4ffaa7412a15ef414ae63d2` 校准战斗曲线、修复龙卷击杀回怒、加速模拟并交付复跑脚本与结果。
- M4 仅增加本交接。用 `git log -1 --diff-filter=A --format=%H -- docs/design/v15-combat-handoff.md` 取得对应提交的完整 SHA。

## 验收证据

- M1 定向 59/59，另验凡人壁垒 7/7。解析式核到 13 位小数，12 域各轴单调、上限与两个连续移交窗口通过。主兵域内入 H，超额净差入 w，四族合池，负项保留，生存不回乘输出，旧王威压不进新前沿。
- M2 定向 248/248。384 个坏信封与 256 轮派生重试均拒绝。同一种子和输入下，开启与关闭观测的战斗状态逐刻一致。第 150 关试演终局匹配正式战，输入对象和序列化存档不变，无随机或时钟调用。
- 第 165 关报价逐次核对收益。清缓存 16 次，冷 P50/P95 为 429.82/553.29 ms，每次 9 场参考战。热 320 次为 5.15/7.86 ms，零参考战。Node v24.24.0，Intel i7-9750H，模块加载另计。
- 608 个坐标与敌方数值边界通过。68 场主测、48 场留出均满足血池守恒、`spread ≤ L` 和 `survival ≤ √L`。主测 64 胜，深渊 650、700、850、1250 阵亡，留出 48 胜。
- 域 2/4/6/8/10/11/12 依次实测。普通均 4 胜，精通未蓄势依次 24/29/14/14/14/29/29，精通蓄势均 29 胜。
- V13 → 14G2 的第二域 14 → 29 来自主兵超额 0.164361 转入预留。第 51 关 tick 12 首击分歧，tick 132 出手顺序改变。第 65 关同血池，tick 42 首击 132.9208 → 142.2462，前 713 次出手顺序一致。
- 第 65 关旁路 2.133751 → 2.283449。tick 5029「神」后余血 14.76% → 8.79%，「本命追锋」触发 10% 斩杀。只换回 V13 全队攻击复现 tick 5400 超时。去遭遇加成仍胜，去主兵预留超时。
- V15 第 65 关旁路 1.278993，敌血 31,509.65，tick 5029 斩杀。第 2～9 域槽 15、20、25 的血量从 56%、65%、65% 按上域预算恢复，第 10 域起全额。参考配置含金丹时，域王首通计算采用 22 秒窗口。
- 经典四潮原生金珠回怒 3 → 4，大塔及生态仍为 3，派生为 0。骨潮与双机制反制窗分别 +85%、+108%，与狂暴取高。第 101 关原回放恢复为 643 tick。
- 378 对中 24 对用 14G2 第 161～163 关入场档重放，含 5 对旧样本。旧 33 条消失 29 条，余第 5、6、8、32 条。连同新增 19 条，12 条提前击杀后改换目标或招式、9 条波次错拍、2 条提前召卫。最长多 255 tick，未见胜转败或异常对照中报价、快照攻击下降。
- [复跑说明](../../scripts/research/v15-combat/README.md)与[测量结果](../../scripts/research/v15-combat/results/)。在仓库根目录运行 `node scripts/research/v15-combat/reproduce.mjs`，需保留历史 Git 对象。
- M3 双进程与研究脚本并跑约 640 秒，4,157 通过、5 失败、1 项按默认配置跳过。M4 启用 Playwright，类型检查和构建通过。构建仍报 world-data 与 world-rules 循环分块、个别包大于 500 kB。浏览器测试打包时提示 GameIcons 的 IIFE 无法读 import.meta。
- M4 三进程 446.45 秒，4,157/4,163 通过。天机协议一例用时 5,249 ms 超时，原限时单独复测 11/11 通过，该例用时 3,979 ms。双进程全量复验 506.79 秒，355 个文件、4,158/4,163 通过，零跳过、零超时，退出码 1。
- 5 项经济失败均与基线同名同断言，见 `src/engine/progressionEconomy/settlement.test.ts` 的 300 秒和 8 小时外门、青瓶、手动淬体与轮回商册守阵。经济文件由 Codex 1 维护。
- 本机以同锁依赖运行。独立 `npm ci --offline` 后比对 210 个包的版本、完整性记录与 12,245 个安装文件，均一致。

### 16 个原超时用例

以下均为毫秒。原值取 [14G2 交接全量](14g2/validation.md)，复测取 M3 最终版双 worker 全量。新合计是组内各项实际用时之和，最长列是单项耗时。原双进程全量为 499.43 秒、3,692 项。两版范围和负载不同，组内合计有升有降，全仓提速未在双进程复验中证实。
120 Hz 循环缓存常量，从参考战缓存键中移除不影响伤害的字段。按关位、兵形、构筑拆分，连续关沿用同一场，保留构筑间的比较断言和 200 关双路实战，未调高超时。

| 用例 | 原值 | 新合计 | 单项最长 |
|---|---:|---:|---:|
| 主线连闯 | 10482 | 7621 | 1004 |
| Store 连闯 | 13500 | 10631 | 1408 |
| 低功耗轨迹 | 6755 | 8304 | 2786 |
| 留出境界 1 | 6042 | 7673 | 2157 |
| 留出境界 3 | 7812 | 10982 | 2287 |
| 留出境界 4 | 5867 | 5555 | 1285 |
| 留出境界 5 | 7776 | 8204 | 2306 |
| 留出境界 7 | 7828 | 8275 | 2535 |
| 留出境界 8 | 8087 | 9390 | 2188 |
| 留出境界 9 | 7909 | 7372 | 2040 |
| 留出境界 10 | 7839 | 7296 | 1899 |
| 旧关 1～200 | 103367 | 74479 | 1396 |
| 前沿 582 | 32426 | 30839 | 2741 |
| 前沿 585 | 10443 | 10640 | 916 |
| 前沿 595 | 11202 | 10301 | 887 |
| 前沿 600 | 7877 | 7094 | 669 |
| 16 组共 409 项 | 255212 | 224654 | 2786 |

## Wave 2 接线

### 投资报价

- 从 `src/engine/combatBudget/quote.ts` 导入 `quoteCombatInvestment(before: GameState, after: GameState, plan: TowerPlan, floor: number): CombatInvestmentQuote`。`TowerPlan` 由 `src/engine/towerFusion.ts` 导出。
- 前后均为 600 关档，传同一自动方案和正整数关号。仅在选中详情或输入变化时读。保留备丹和旧关释放，目标值在道压、壁垒、旧王威压及遭遇节奏修正之前。
- `available` 为真时读 `before/after`、`reasons`、`targetDpsGain`、`targetEhpGain`。两项增幅保留负值，展示只乘一次 100。支付、等待和结算由经济层处理。
- 失败读取 `reason`，区分 `INVALID_FLOOR`、`UNSUPPORTED_MODE`、`AUTO_ONLY`、`GRAND_ONLY`。收起预测或解释原因，禁止填成零增益。

### 同敌试演

`src/engine/towerInk/practiceArena.ts` 导出 `runPracticeEncounter(state: GameState, overrides: PracticeOverrides, floor: number, options: PracticeOptions = {})`。
可临时覆盖 `guardians/form/stance/auto/attachedDao`，未持有者仅借用裸卡，人数受解锁位限制。复现时传同一 `seed` 和 `tape`，每场提供独立 `attemptID`。
返回 `encounterMode: 'practice'`、`summary`、`observations` 和尝试元数据。非法配置可抛出异常。直接展示结果，禁止走连闯、背包、战绩与写档动作。
下列 10 行供 `worldStore.ts` 后续接入，本轮未改该文件。由调用方传入实际构建版本和尝试标识。

```ts
import { runPracticeEncounter, type PracticeOptions, type PracticeOverrides } from '../engine/towerInk/practiceArena'
type PracticeMeta = Required<Pick<PracticeOptions, 'sourceSHA' | 'srcTree' | 'attemptID'>>
export function previewPractice(
  floor: number, overrides: PracticeOverrides, options: PracticeOptions & PracticeMeta,
) {
  const s = useWorldStore.getState()
  if (s.saveStatus !== 'ready' || s.grandTowerScale !== 600) return null
  const saveEpoch = String(s.saveEpoch)
  return runPracticeEncounter(s, overrides, floor, { ...options, saveEpoch })
}
```

### 票据与战报

- `src/engine/towerInk/ticketLedger.ts` 导出 `TicketLedger`、`FamilyRule`、`NativeEvent`、`TicketRequest`。每场 `new TicketLedger(attemptID, arenaPhase(arena), rules, writer)`。换相位用 `enterPhase(phaseID, tick)`，保留全队硬锁、次数及受控者恢复窗。
- `issueRootEvent(origin: 'native' | 'derived', sourceUID: string, tick: number, e: NativeEvent): string | null`。仅原生可开根。`consumeTicket(req: TicketRequest)` 检查 `[open, close)`，拒绝读 `rejection`，成功取 `targetUIDs/actionAt`。同根跨族也只核销一次，子事件能量为零。
- `src/engine/towerInk/observation.ts` 导出 `Observation`、`ObservationContext`、`ObservationSink`、`observationWriter`、`arenaPhase`、`attachAttempt`。先 `observationWriter(context, sink)` 构造 writer，再 `attachAttempt(arena, ledger)`。默认关闭，试演自动挂载。Wave 2 行动规则仍由各技能显式提供。
