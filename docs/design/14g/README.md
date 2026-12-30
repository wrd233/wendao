# V14 四线并行数值重构与深度设计

本分支存放工作说明和 V13 基线证据。请从游戏基线单独创建开发工作树（或独立远端/云端副本），保留当前工作目录和其他会话的改动。

| 用途 | 执行体 | 入口 | 唯一交付分支 |
|---|---|---|---|
| 经济与长期成长（主干落地 + 总合拢） | Codex A | [14G1 经济与长期成长](14g1-codex-a.md) | `codex/14g1-progression-economy`（合拢另用 `codex/14g-integration`） |
| 战斗预算与流派实战（主干落地） | Codex B | [14G2 战斗预算与流派实战](14g2-codex-b.md) | `origin/codex/14g2-combat-budget-builds` |
| 纵向宏观骨架与底层公式重构设计（只读源码 + 沙盒 + V15 合同草案） | Dot C | [14G3 宏观数值骨架与乘区宪法重构](14g3-dot-c.md) | `origin/dot/14g3-macro-numerical-blueprint` |
| 横向抽卡经济、七大道生态与防崩坏重构设计（只读源码 + 仿真 + 汇率红队） | Dot D | [14G4 抽卡经济、七大道生态与全货币防崩坏](14g4-dot-d.md) | `origin/dot/14g4-daos-gacha-ecosystem` |
| 数值问题和案例 | 共享参考 | [战斗预算专题](wendao-combat-budget.html)，下载到本地浏览器打开 | — |
| 实验基线 | 共享参考 | [复跑方法](A0-replay.md) 和 [120 场复战数据](v13-stage165.csv) | — |

## 共同基线与授权边界

- 仓库为 `wrd233/wendao`，四线共同游戏基线为 `14891402409462bacffde61cc5507634e59dd128`（立项时对应 `origin/agy/v11-r2-integration`，已含 13G1、13G2）。
- **Codex B** 只执行 14G2，完成验证后已获授权正常推送至 `origin/codex/14g2-combat-budget-builds`，核对并报告远端完整 SHA。其余远端分支不在 B 的授权内。
- **Dot C** 只执行 14G3（严禁修改 `src/**`、`package.json` 及 A/B/D 文件），完成验证后已获授权正常推送至 `origin/dot/14g3-macro-numerical-blueprint`，核对并报告远端完整 SHA。其余远端分支不在 C 的授权内。
- **Dot D** 只执行 14G4（严禁修改 `src/**`、`package.json` 及 A/B/C 文件），完成验证后已获授权正常推送至 `origin/dot/14g4-daos-gacha-ecosystem`，核对并报告远端完整 SHA。其余远端分支不在 D 的授权内。
- 在另一台电脑或独立云端环境获取任务时，可用下列命令读取对应任务书，无须切换当前工作树。若同名开发分支已经存在，先核实是否为续做。

```bash
git fetch origin refs/heads/codex/14g-design-contract
# 按角色选择读取对应任务书：
git show FETCH_HEAD:docs/design/14g/14g2-codex-b.md
git show FETCH_HEAD:docs/design/14g/14g3-dot-c.md
git show FETCH_HEAD:docs/design/14g/14g4-dot-d.md
```
