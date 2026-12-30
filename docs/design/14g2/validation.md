# 交接提交验证记录

[回交接入口](README.md) · [实测账本](evidence.md) · [复跑手册](replay.md)

2026-12-30，Intel Core i7-9750H 2.60 GHz、16 GB 内存、Darwin 24.2.0 x64，Node v24.19.0，Vitest 5.1.2，Vite 6.4.6。以下时间为本机 UTC+8。交接提交 `7d777be6486bbd67fa6a680a6fcbe1723f24d3b7`，运行前记录的索引树与提交树同为 `e5fb83c4a39d89f7d1f278b522d87a0c1305a3db`。后续交接提交只增加文档与数据摘要。

## 可直接引用的结果

| 顺序 | 操作 | 完成时间 | 退出码 | 观测 |
|---|---|---|---:|---|
| 1 | `npm run typecheck` | 15:37:50 | 0 | `tsc -b --noEmit` 通过 |
| 2 | `VITEST_MAX_WORKERS=2 VITE_UI_PW=playwright npm run test` | 15:46:12 | 1 | 349 个文件，345 通过、4 失败。3,692 项中 3,676 通过、16 超时。Vitest 报 499.43 秒 |
| 3 | `npm run build` | 15:48:17 | 0 | `tsc -b && vite build` 完成。2,679 模块，Vite 构建部分 47.28 秒 |
| 4 | 单 worker，战斗预算目录和共鸣原测试 | 15:48:44 | 0 | 3 个文件 13/13 通过，6.95 秒。含最终改写的虚拟来源测试 |
| 5 | 单 worker，只筛境界 1 和 4，本版 | 15:48:59 | 1 | 两项均超 5 秒，5,926 / 5,612 ms。89 项由名称过滤未选中 |
| 6 | 同一过滤命令，固定 V13 基线 | 15:49:40 | 1 | 两项也均超 5 秒，6,950 / 6,710 ms。89 项由名称过滤未选中 |

生产构建提示 `world-data → world-rules → world-data` 循环分块、压缩后部分分块超过 500 kB。全量测试中看到 `GameIcons.tsx:25` 的 IIFE 与 `import.meta` 警告。没有改分块、断言、测试时限或依赖。正式全量结果仍为失败。超时会影响其余业务断言的可观察性，不能由缺少断言错误推导出业务通过。

## 16 个超时，逐个定位

下表值为 Vitest 列出的耗时，单位毫秒。第一列数据是固定 BASE 的 4 套件对照，单 worker，144 项中 130 通过、14 超时，286.98 秒。第二列是计价实装前的早期分支全量，3 workers，3,671 项通过、15 超时，317.68 秒。最后一列是交接代码正式全量，2 workers。横线只表示这次没有列为超时。三轮负载、范围及时间均有差异，不能据此计算性能回归比例。

| 测试与定位 | 原基线 4 套件 | 早期全量 | 交接全量 |
|---|---:|---:|---:|
| [domainBudget](../../../src/engine/domainBudget.test.ts) 无小游戏的主线连闯，关间时间单调 | 5,629 | 6,146 | 10,482 |
| [grandTowerIntegration](../../../src/store/grandTowerIntegration.test.ts) 连闯 1-1 至 1-15、收益、主兵、主动结算 | 8,746 | 10,083 | 13,500 |
| [natalCraft combat](../../../src/engine/natalCraft/combat/combat.test.ts) 低功耗轨迹、四潮、极值物理队列 | 5,823 | 5,613 | 6,755 |
| [balanceAudit](../../../src/engine/balanceAudit.test.ts) 留出关位的阵型、头目和重甲硬墙，境界 1 | — | — | 6,042 |
| 同组，境界 3 | 5,805 | 6,306 | 7,812 |
| 同组，境界 4 | — | 5,420 | 5,867 |
| 同组，境界 5 | 5,664 | 6,510 | 7,776 |
| 同组，境界 7 | 5,792 | 6,430 | 7,828 |
| 同组，境界 8 | 5,886 | 8,326 | 8,087 |
| 同组，境界 9 | 5,917 | 8,045 | 7,909 |
| 同组，境界 10 | 5,951 | 7,442 | 7,839 |
| balanceAudit，200 关实战计时，限 30,000 ms | 71,459 | 103,471 | 103,367 |
| 大乘新前沿 582，五兵形同域实战 | 22,145 | 25,319 | 32,426 |
| 同组，585 | 8,100 | 7,994 | 10,443 |
| 同组，595 | 7,770 | 8,092 | 11,202 |
| 同组，600 | 5,279 | 5,376 | 7,877 |

**如何解读。** 交接全量的 16 项中，14 个同名用例在第一轮基线对照已经超时。余下 2 个在同机、单 worker、相同过滤条件下，两版都超时。合并两次基线证据，每个失败项都曾在基线复现超时。没有跑过一次完整 V13 全量来证明全量表现一致，也没有排除新版变慢。特别是 200 关、582 关和主线连闯值得分段计时。

## 局部重放

在[环境准备](replay.md)之后执行。第二条在本版和单独的基线目录分别执行。原机基线是由固定对象导出的独立目录，复用同一套 node_modules。复跑前对过 `balanceAudit.test.ts`、`domainBudget.ts`、`towerFusion.ts`、`artifactCombat.ts`、`package.json` 和 `vite.config.ts` 与 BASE 内容一致。

```bash
export VITEST_MAX_WORKERS=1 VITE_UI_PW=playwright
npm run test -- src/engine/combatBudget src/engine/resonanceEngine.test.ts
npm run test -- src/engine/balanceAudit.test.ts -t '留出关位的阵型、头目和重甲硬墙，境界 (1|4)$'
```

若在另一台机器创建基线对照，可用工作树外的新目录，同一条命令在两边依次执行。目录专用，避免覆盖已有证据。

```bash
BASE=14891402409462bacffde61cc5507634e59dd128
CONTROL=$(mktemp -d ../14g2-v13-check-XXXXXX)
git archive "$BASE" src package.json vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json | tar -xf - -C "$CONTROL"
ln -s "$PWD/node_modules" "$CONTROL/node_modules"
(
  cd "$CONTROL" || exit 1
  VITEST_MAX_WORKERS=1 VITE_UI_PW=playwright npm run test -- src/engine/balanceAudit.test.ts -t '留出关位的阵型、头目和重甲硬墙，境界 (1|4)$'
)
```

原机 `../14g2-evidence/` 下 `baseline-vitest.log`、`early-test.log` 保存前两轮。子目录 `handoff-20261230-153634/` 保存 `status`、`typecheck.log`、`test.log`、`build.log`、`targeted.log`、`extra.log`、`extra-base.log`，以及最初的树和第一次推送的核验值。大日志留在树外。新机器不需原机器目录即可按命令重建实验。

后续调优可在同一机器、同等 worker 和负载下分开计量准备快照、实际步进和测试模块开销，核对缓存命中、冷调用次数和事件轨迹。保留原有测试与预算约束。`bundled.mjs` 的替代打包诊断尚未执行，不能当作本次通过的依据。
