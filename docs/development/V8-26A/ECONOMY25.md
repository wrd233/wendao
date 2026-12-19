# 压缩包可以换，交易不可以换
首修只动证据工具，不改 25A 的历史脚本、游戏奖励和旧断言。袋装大小是传输属性，不是经济身份。原脚本从未防止篡改者连同游戏或可信预期一起替换；本校验同样不作此承诺。

**来源**：取得已交付的 V8-25A-Audits-and-Transactions.zip 原件（SHA-256 `70f397f4f7190c62caeb48c6fc34d797fba277cb155792f210232f62004078e4`），直接读取 economy/ 的成对明细、逐笔 Store 行为和池汇总。不是根据汇总倒推交易。此外按历史两个精确提交（2aa5b7a → df3db3a）重新归档 src，调用旧经济探针真实计算。无任何期望自动刷新或在线取数。需 Git 对象齐全、Node 24 与原锁依赖；部分克隆第一次读取缺失 Git 对象可能需要联网。

| 报告对象 | 实测 |
|---|---|
| 连续未压缩 JSONL | 4,168,083 字节；24,576 行，世数自 0 到 12,287，每个先层 6 再层 26。SHA-256 `1559e9385e3909f086a6015136b62a7e2b973f44dd6352ce8c828b6dba46f03a` |
| 两池前沿命中 | 4,812→12,288；2,386→12,288；每池 2,288 个留验基点分别命中 900、468，候选各 2,288。窗口其余七门不变。 |
| 原生动作事实 | 基线 22 + 候选 28；79,578 字节 SHA-256 `ccb686b3f6c649e3b636fef9bd698af34d81eed8404565ad6ee8c4e9765d7ea5` |
| 相同原文、不同传输 | gzip 1/6/9 分别 518,541 / 252,701 / 218,771 字节，三种完整摘要不同，原文、所有交易和逐字段重算池统计完全相同。第 9 级与原附件 SHA-256 `b94ed33675c42560b703570b8ccd148a3fe0c82a3da0604654e2b70a0b3fdbce` 一致。 |

Linux x86-64 官方 Node 24.19.0（zlib 1.3.2.1-motley-3246f1b）和 24.24.0（1.4-02826db）本次都重现原件第 9 级字节，未复现维护方环境的**版本单因素**差异。仅改变压缩为第 1 级而更新正确的传输摘要，旧脚本在 `economy.fixed.raw-hash` 拒绝；新工具完整通过。不能据此断言某个操作系统的压缩器必然产生不同结果。

```sh
node docs/development/V8-26A/economy25-audit.mjs                         # 独立重跑，临时源在结束时清理，不写预期
node docs/development/V8-26A/economy25-audit.mjs --full /tmp/field-26A   # 仅写全新仓外目录
node docs/development/V8-26A/economy25-audit.mjs --check /tmp/field-26A --self-test
node docs/development/V8-26A/economy25-audit.mjs --check /tmp/field-26A --negative transaction   # 预期非零
```

对交易、输入行序、删行、改行、池统计、包尾破坏的六种反例分别命中 `economy25.transaction.facts`、`economy25.row.order.1`、`economy25.row.count`、`economy25.row.bytes`、`economy25.summary.pools`、`economy25.transport.gzip`。除故意破坏传输的一组，其余均重算包摘要以防只测到包装层。核对每行字段与次序；保留旧 25A 所有数值断言的可导入冻结副本，并核对它与未动历史脚本的原文一致；对 JSONL、交易表逐字节核对，独立从记录重算统计及所有固定预期，只把压缩 SHA 从经济事实分离。--check 也可直接读旧压缩证据原目录。
