# V14 双线数值重构

本分支存放工作说明和 V13 基线证据。请从游戏基线单独创建开发工作树，保留当前工作目录和其他会话的改动。

| 用途 | 入口 |
|---|---|
| Codex B 执行任务 | [14G2 战斗预算与流派实战](14g2-codex-b.md) |
| Codex A 职责和联调计划 | [14G1 经济与长期成长](14g1-codex-a.md) |
| 数值问题和案例 | [战斗预算专题](wendao-combat-budget.html)，下载到本地浏览器打开 |
| 实验 | [复跑方法](A0-replay.md) 和 [120 场复战数据](v13-stage165.csv) |

- 仓库为 `wrd233/wendao`，游戏基线为 `14891402409462bacffde61cc5507634e59dd128`。
- Codex B 只执行 14G2，完成验证后已获授权正常推送至 `origin/codex/14g2-combat-budget-builds`，核对并报告远端完整 SHA。其余远端分支不在 B 的授权内。
- 在另一台电脑获取任务时，可用下列命令读取任务，无须切换当前工作树。若同名开发分支已经存在，先核实是否为续做。

```bash
git fetch origin refs/heads/codex/14g-design-contract
git show FETCH_HEAD:docs/design/14g/14g2-codex-b.md
```
