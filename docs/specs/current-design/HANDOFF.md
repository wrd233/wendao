# 接续同一份成熟版设计

> 以下保留接手时的说明。交付后请先用[总入口](README.md)和[复核记录](23-review.md)，勿按下方旧进度重复建卷。

**换会话只需交一次任务。** 先让原会话停笔，例如在原会话执行 `/goal pause` 并确认已经暂停。保留原工作区和原会话。新会话打开同一文件夹「游戏时间」，使用下面一段。无需重贴最初的长消息。只想保留当前会话也可沿用原目标。不要让两个会话同时写同一目录。[Goal 的会话范围](https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex)

```text
/goal 请接手《问鼎长生录》成熟版完整设计。先完整阅读 wendao/docs/specs/CURRENT_GDD_BRIEF.md，再读 wendao/docs/specs/current-design/ 内的 GOAL.md（原始全部要求）、HANDOFF.md 和 PROGRESS.md（从末尾看接续点）。在当前未提交工作树中复核实际文件与证据，延续已有成果，按原要求逐项补完、运行验证、多轮反审和修订，直到十四项交付及最终复核都完成。只写 wendao/docs/specs/current-design/，以 README.md 为总入口。不要修改正式游戏代码、原始文档或玩家存档，不提交、推送或发布。持续更新进度和验收，不在半成品停下。
```

若项目直接打开在仓库根，以上路径去掉开头的 `wendao/`。真实交接时以[进度最后一个小节](PROGRESS.md)和文件内容为准。此页的工作地图按依赖排列，未写的目标已在取舍表预留链接，**链接存在于表中不代表正文完成**。

## 怎样接而不用重做

1. [专项任务](../CURRENT_GDD_BRIEF.md)、[完整委托](GOAL.md)、[核心决议](../WENDAO_CORE_DESIGN_DECISIONS.md)定义边界。已核对的未提交内容、同类研究、[四十八卷反查](coverage.md)、[七道协调](coordination.md)、[历代差异](archive.md)、[154 个功能](continuity.md)、[现版运行证据](26-evidence.md)留在同一目录。自行检查工作树与文件日期，优先读正在处理章节的原卷、专题、相关源和现有结果，不要以当前版分支名判断规模。后续题九增量保留候选身份。
2. 仓库基线为 `feat/sect-rts-mvp`、`0816605`。19 项原修改及未跟踪任务书、合读、本目录均须保留。新会话不能只取 git 已提交版本。原来做过隔离 Chrome 访问及临时副本引擎检查，图与逐行输出见 [checks](checks/)。不操作正常浏览器里的游戏，不动用户存档。复查引擎使用临时副本；既有脚本从临时目录载入。外部审视、5A 等旧工作树位置可能变化，已有证据保留，缺原件不能假称刚复跑。
3. [总纲](00-vision.md)、[体验](01-journey.md)、[共用规则](02-rules.md)、[修为](03-cultivation.md)、[轮回](04-rebirth.md)、[七道与分篇](05-dao.md)是已经作出的相互约定。各章只定义自己的部分，其它处引用。先看目标章在 coverage、continuity、coordination、archive 中被哪些例子引用，再写规则与验收。体例是 `<a id="h2"></a>` 下一行 `## H2　小标题`，分篇使用如 `剑2`。以原题目编号为准，不能删链接来凑校验。
4. [工作索引](README.md)与[工作日志](PROGRESS.md)随每阶段更新。若进度有疑，查编号文件末尾、标题与样稿是否真能操作。交接时优先接未完的一章，再查缺口。持续写入新结果，并将已验证与未验证分开。交付结论只凭工作树、原文件、运行结果和真实验收，不凭完成计数。

## 章节与验证地图

| 编号 | 去向 | 关键交叉检查 |
|---|---|---|
| A–F 及 dao | 00–05 与七道人生 | 正常画像首局后固定回访，真实复境与看见复境分开，七道各有单独解和跨道代价 |
| G、H、I、J | 06-combat、07-treasures、08-tower、09-explore | 寒潭改一招重试，候潮赠徒，50 等待乘势与 63 真阻，旧 486 今 32 取莲。极境不挡飞升 |
| K、L、M | 10-home、11-crafts、12-economy | 接阵道泉力、真实炉时与材料、灵石收支和所有权；整段与拆段守恒。不能跳过原物来源 |
| N、O、P、Q | 13-people、14-sect、15-world、16-chronicle | 七道传人共同做过的事与分歧，真实人物、原 RTS、因果和事后留下来的文字与物 |
| R | 17-heaven | 九劫、现有飞升和回凡；未确议增量独列 |
| S、T、U | 18-interface、19-art、20-content 与 prototype | 正式游戏外的本地高保真可操作画面，桌面手机截图与焦点、滚动、刷新验证。内容分布、例外、组合与实际制作量 |
| V、W | 21-balance、22-migration、model 与 checks | 全程、同初值离线、市场与长跑、战斗差异、存档与性能。现有 217 字段去留复核。独立运行命令、参数、CSV、误差与不能代证的范围 |
| X、Y、Z、AA | 23-review、24-roadmap、25-decisions、26-evidence | 多轮反审修回源并重跑，验收和执行顺序、3–5 道产品决策、最终入口和完整逐项复核 |

## 快速确认本地材料

在仓库根可运行以下只读检查。最后两条在内存中验算，不向游戏读写。

```sh
git status --short --branch
git rev-parse --short HEAD
cd docs/specs/current-design
tail -n 15 PROGRESS.md
ls -1 model/results
cd model
python3 -B -c 'from fight import fight; print(fight()[0], fight(style=1)[0])'
python3 -B -c 'from relic import budget; print(budget()[-1])'
```

[实测与数值边界](21-balance.md)需和[现版证据](26-evidence.md)分开。各脚本使用 Python 3.9+ 标准库，重跑脚本主入口会在本设计目录 model/results 重建其结果。更改参数前记住原数，复跑后改所有被影响的叙述、样例与交互，不得把独立模拟当现版已达或真人愿望。

