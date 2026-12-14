# 独立复算

在 current-design 目录用 Python 3.9+ 标准库执行。无联网、正式代码或存档依赖。[跨模块结果](../21-balance.md)与[迁移](../22-migration.md)。运行会覆盖本目录 results 和 checks 中的重放记录。

```sh
python3 -B checks/replay.py
python3 -B checks/cross.py
python3 -B checks/verify.py
```

[旁算](../checks/cross.py)不导入生成器，逐行核算气石、两案战斗、携带、雷劫、排班与留母变体。[旁算结果](../checks/cross.json)按独立断言重建。

重放脚本按依赖串行调用，标准输出见[日志](../checks/replay.txt)，文件 SHA-256 见[重算清单](../checks/replay.json)。改值前复制对照表；首次改值后 changed 应包含受影响表，第二次应为空。平台浮点与压缩库版本可能影响末位，先看对应行。若实验只要某一组，用 python3 -B model/fight.py 等。common 为时钟与稳定散列，life 被画像脚本调用。

|问题|运行入口（.py）|先看哪张|
|---|---|---|
|时钟、预留、天地雷|params、order、thunder|[参数](results/params.csv)、[次序](results/order.json)、[雷](results/thunder.csv)|
|七道、极端和生涯|proof、mastery、measure、cohort、pathway、study、stars|[画像](results/players.json)、[逐关](results/standard-gates.csv)、[不同策略](results/life-stat.csv)、[逐题](results/proof.csv)、[星](results/stars.csv)|
|招式、同敌、契与器|fight、crowd、vows、gear、relic、loadout、kits|[原局](results/frost-events.csv)、[同预算](results/kits-summary.csv)、[器价](results/relic-cost.csv)|
|赶路与生产、后续、内容|tower、market、legacy、content、audit|[供货](results/supply.csv)、[深渊](results/abyss.csv)、[全塔](results/encounters.csv)、[旧购](results/migration.csv)、[开放压力](results/shock.csv)|

这些是可相互反证的分模型。人生不调用每帧战斗，战斗不生成来往人物，市镇不替每一户生成谱系。旧版浏览器观测与另需项目依赖的旧引擎脚本见[证据](../26-evidence.md)。
