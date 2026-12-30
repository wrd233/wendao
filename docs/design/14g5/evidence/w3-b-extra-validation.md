# W3 补充验收｜生产构建与仓库全量回归

这是 AGENTS.md 的额外验收，不代替任务书第6节的白名单、diff、类型检查、逐研究脚本与 HTML 门禁。首轮 14G3 的历史日志没有算入本轮统计。云环境 Linux x86_64，Node v24.24.0，npm 11.21.3，Vitest v5.1.2。未改时间阈值、测试断言、工作树生产代码或任何用户存档。

|通道|方法与结果|
|---|---|
|源码与环境|隔离克隆冻结提交 `14891402409462bacffde61cc5507634e59dd128`，源树 `674da38719df3b6849aa80889c913075cdf021db`。仅覆盖当时的 14G5 两个研究目录（其他生产文件未改）；构建和测试运行于该副本，使用此次锁定 npm ci 的独立依赖副本。完整验收由主控在最终交付快照另跑。|
|生产构建| `npm run build`（`tsc -b && vite build`）exit **0**；2,677 modules transformed，Vite 阶段 1m03s。保留 world-data → world-rules → world-data 的循环分块提醒与压缩前单块 >500 kB 提示；没有把警告记作新的 UI 回归，也没有改构建配置。[原日志摘要和哈希](w3-b-build-excerpt.txt)。|
|独立纯 V13 基线控制|全量历史版本从当地 Git 对象库独立导出，验证没有任何 14G5 文件，使用同锁独立依赖。未改断言/原超时，单选 `200 关实战计时`：exit **1**，`src/engine/balanceAudit.test.ts:1340:3` 的单例运行 **98,921 ms**，报告 `TestTimeoutError: Test timed out in 30000ms`。该套有91例，其中90例被本次 `-t` 正常排除。全程109.38秒，不能以这一例为所有测试失败归因。[本轮独立控制的真实日志](w3-b-vitest-control.txt)。|
|全量候选 Vitest|首次重型套件产出终态后 SIGINT，终端包装返回 **1**，没有 Vitest 全仓最终退出摘要；不改写为自然跑完/exit 130。明确已见：`balanceAudit.test.ts` **91例、14失败**，用时405,511 ms，余77未标失败。Vitest `list --filesOnly` 成功列出347个测试文件；依本次日志，另346文件没有公布终态。未统计其应用例数，不得声称全仓通过。[完整已见记录](w3-b-vitest-interrupted.txt)。|
|第二个纯 V13 定向控制|同冻结树单选「九幽万骨皇 两种战法」，exit **1**，`balanceAudit.test.ts:1283:27`：5,153 ms，超过原 5,000 ms，实际为 **TestTimeoutError** 而非已证战法断言不符。三种 seed 的 RAID 数列同全量快照，仍不把碰巧相同的数值当作所有12个未单查失败的归因。[该用例真实日志](w3-b-vitest-bone-control.txt)。|

**14 个已见失败**：①「留出关位的阵型、头目和重甲硬墙」境界 1/3/4/5/7/8/9/10（8例）；②「九幽万骨皇 两种战法」（1）；③「200 关实战计时」（1）；④「大乘新前沿 · 五兵形同域实战」582/585/595/600（4例）。候选完整命令在首套报告之后中断，因而没有候选各例的详细失败栈；只对上述两例另取纯基线精确栈。两例都能在未放任何14G5文件时重现，其他12例原因不明。不把14例全归结于性能，也不把旧版整套已全绿当作前提。

**原日志 SHA256**（测试附件仅将临时绝对位置改为标签并移除末尾空行，未改数字/错误）：构建 `48541995bab9b62df46cfab01af8edd18628f41dd0fcb9701f8763b176485024`；全量已见4,513字节 `8448370daf6b4ae906a44b88ceae69045a32d76b9b1971207f5b7d2d2a5b4680`；纯基线200关 `b5ca6991e93c3be49bb18f3ac908e1e9b7c2b31f7f0340d970f8b7600c89309a`；纯基线骨皇 `744a6432b5a043cce3d9eefdd38455bb42b3a0fbe4b7b7d69d4c760e4acdf11b`。

复现命令（从项目根，依赖已 `npm ci`）：

```sh
npm run build
npm test -- --maxWorkers=1
# 另在纯冻结 V13 源树中复跑同一个对照
npm test -- --maxWorkers=1 src/engine/balanceAudit.test.ts -t '200 关实战计时'
npm test -- --maxWorkers=1 src/engine/balanceAudit.test.ts -t '九幽万骨皇 两种战法'
./node_modules/.bin/vitest list --filesOnly
```
