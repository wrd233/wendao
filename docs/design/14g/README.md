# V14 四线并行数值重构与两轮深度设计

本分支存放工作说明和 V13 基线证据。请从游戏基线单独创建开发工作树（或独立远端/云端副本），保留当前工作目录和其他会话的改动。

## 主干落地线（Codex A / B）

| 用途 | 执行体 | 入口 | 唯一交付分支 |
|---|---|---|---|
| 经济与长期成长（主干落地 + 总合拢） | Codex A | [14G1 经济与长期成长](14g1-codex-a.md) | `codex/14g1-progression-economy`（合拢另用 `codex/14g-integration`） |
| 战斗预算与流派实战（主干落地） | Codex B | [14G2 战斗预算与流派实战](14g2-codex-b.md) | `origin/codex/14g2-combat-budget-builds` |

## 深度调研与 V15 重构设计线（云端 Dot C / D · 两轮）

| 轮次 | 执行体 | 入口 | 唯一交付分支 | 状态 / 基线引用 |
|---|---|---|---|---|
| 第一轮 | Dot C | [14G3 纵向宏观数值骨架与乘区宪法重构](14g3-dot-c.md) | `origin/dot/14g3-macro-numerical-blueprint` | 已交付 `01baad0bd137049e746b111cd912eb5243067d86` |
| 第一轮 | Dot D | [14G4 横向抽卡经济、七大道生态与防崩坏](14g4-dot-d.md) | `origin/dot/14g4-daos-gacha-ecosystem` | 已交付 `d2314518422fb958b5a606eda9936bc9508a5b9f` |
| **第二轮** | **Dot C** | **[14G5 机制质变、标志性流派作业与多赛道战斗生态](14g5-dot-c.md)** | `origin/dot/14g5-combat-kits-archetypes-design` | 待执行（只读源码 + 120Hz 实测 + 拍板卡） |
| **第二轮** | **Dot D** | **[14G6 全周期留存节拍、系统减法与轮回减负演进](14g6-dot-d.md)** | `origin/dot/14g6-pacing-simplification-retention` | 待执行（只读源码 + 摩擦量化 + 拍板卡） |

## 共享基线与证据

| 用途 | 入口 |
|---|---|
| 数值问题和案例 | [战斗预算专题](wendao-combat-budget.html)，下载到本地浏览器打开 |
| 实验基线 | [复跑方法](A0-replay.md) 和 [120 场复战数据](v13-stage165.csv) |

## 共同基线与授权边界

- 仓库为 `wrd233/wendao`，所有主干线与研究线共同游戏基线为 `14891402409462bacffde61cc5507634e59dd128`（立项时对应 `origin/agy/v11-r2-integration`，已含 13G1、13G2）。
- **Codex B** 只执行 14G2，完成验证后已获授权正常推送至 `origin/codex/14g2-combat-budget-builds`，核对并报告远端完整 SHA。
- **Dot C** 第一轮交付 `origin/dot/14g3-macro-numerical-blueprint` 已完成；第二轮只执行 **14G5**（严禁修改 `src/**`、`package.json` 及非 `14g5` 路径），完成验证后已获授权正常推送至 `origin/dot/14g5-combat-kits-archetypes-design`，核对并报告远端完整 SHA。
- **Dot D** 第一轮交付 `origin/dot/14g4-daos-gacha-ecosystem` 已完成；第二轮只执行 **14G6**（严禁修改 `src/**`、`package.json` 及非 `14g6` 路径），完成验证后已获授权正常推送至 `origin/dot/14g6-pacing-simplification-retention`，核对并报告远端完整 SHA。
- 在另一台电脑或独立云端环境获取任务时，可用下列命令读取对应任务书，无须切换当前工作树：

```bash
git fetch origin refs/heads/codex/14g-design-contract
# 按角色选择读取对应任务书：
git show FETCH_HEAD:docs/design/14g/14g2-codex-b.md
git show FETCH_HEAD:docs/design/14g/14g5-dot-c.md
git show FETCH_HEAD:docs/design/14g/14g6-dot-d.md
```
