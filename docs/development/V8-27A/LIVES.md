# 追猎与不追猎：自然存档、八日同程和三十日账目

**问题。** 跨层以后再回头，是领了一张图鉴、刷了第二遍货币，还是得到一个能亲自使用的原件？忽略追猎的玩家会不会因此走慢？这些是合成玩家政策的实测，不推断真人偏好，不用生成的物品填补失败路线。

分项结果见 [LIFE_RESULTS.md](LIFE_RESULTS.md)，机器摘要见 [LIFE_SUMMARY.json](LIFE_SUMMARY.json)。下载原始证据包后，`report/` 内的 CSV、JSON 与逐路径原始账目可独立核查。

## 怎么重跑

Node 24，Python 3，原锁。以下命令从本线仓库根执行。先按总入口在仓库外准备独立共同基点源码与依赖；不要用移动的分支头代替。BASE 指向 `4bf127b3cf09f86664a554ac1fdfc987b624c88b`，完整三版本复核的 FIRST 指向只修复毒葫芦的第一笔提交。E 必须是仓库外新目录。

```sh
A="$PWD"; L="$A/docs/development/V8-27A/lives"; E=$(mktemp -d)
node "$L/engine.mjs" "$BASE" "$E/base.mjs"
LIFE27_EXPORTS="$L/candidate-exports.mjs" node "$L/engine.mjs" "$A" "$E/candidate.mjs"
python3 "$L/rebuild-old.py" "$BASE" "$E/old" --workers 2
node "$L/old.mjs" "$E/base.mjs" "$E/old" "$E/base-old.json" base
node "$L/old.mjs" "$E/candidate.mjs" "$E/old" "$E/candidate-old.json" candidate
LIFE27_EXPORTS="$L/candidate-exports.mjs" node "$L/engine.mjs" "$FIRST" "$E/first.mjs"
node "$L/old.mjs" "$E/first.mjs" "$E/old" "$E/first-old.json" first
python3 "$L/batch.py" "$BASE" "$E/base.mjs" "$E/base" base --workers 2
python3 "$L/batch.py" "$A" "$E/candidate.mjs" "$E/candidate" candidate --set train --workers 2
python3 "$L/batch.py" "$A" "$E/candidate.mjs" "$E/candidate" candidate --set held --workers 2
python3 "$L/negative.py" "$E/candidate/pair-17-mix-dedicated/row.json.gz"
node "$L/replay.mjs" "$A" "$E/candidate.mjs" "$E/candidate/pair-17-mix-dedicated/row.json.gz" "$E/replay-17"
LIFE27_EXPORTS="$L/supply-exports.mjs" node "$L/engine.mjs" "$A" "$E/pressure.mjs"
node "$L/pressure.mjs" "$E/pressure.mjs" "$E/old" "$E/paid.json.gz" --seeds 17 --policies directed,switch
node "$L/shortcut.mjs" "$E/pressure.mjs" "$E/old" "$E/shortcut.json"
node "$L/late-gates.mjs" "$E/candidate.mjs" "$E/candidate" "$E/late-gates.json" "$E/horizon-check.json"
python3 "$L/report.py" "$E" --check --out "$E/report"
node "$L/check.mjs" --quick
```

独立干净副本还可按相同 engine/replay 命令重打 17 号：将第二次的源码参数换为该干净副本、构建输出换新名字、回放目的地换空目录，使用相同真实行作为期望。交付证据的 clean-checkout.json 记录干净副本提交、生产输入指纹与独立逐字段回放结果。

单局可只跑最后的 replay；要核查所有数字，用随附原始档案跑 report。相同外部目录仅续跑已经完成且输入摘要相同的批次；不同构建或宿主必须新建目录。导出的代表档是隔离环境本轮正式动作保存的 V21，非玩家私档。

## 取样和判定

- 18 个旧档：共同基点 26B 自然路线，6 个种子 × 传统/自由/适应，各自达到大乘，直接取原始序列化字节。各档四次独立重挂，同一 V21、时钟与随机位置分别返 23/26/29/31。每次走真实 beginInk、launchInk、runInkDuel、settleInk；断言重交被拒；从实际主存储重新加载再胜一次，检查新器 UID 和来源仍在，且不再发奖。
- 新档成对样本：32 固定种子 × 四种节奏 × 追/不追，每臂八日；另有六个种子实飞、上界实战、回凡、再飞再战。逐层玩家用正式按钮关闭默认已开启的托管；破境等流程重新开启时再次关停，逐个离线区间断言层数不变，并要求 1 到终点每一层有实际获胜记录；混合、跨层和长离线玩家由真实回归和授权的委托推进，间隔和主动战斗次数分别固定。每条从普通 createInitialState 开始；不同选择消耗本次拜访的实战名额，不预知结果。不为补齐报表伪造失败或成仙。
- 30 天比较：6 个校准种子、8 个封存种子 × 自然、专追、换目标、只养老器和挂机。换目标每两天地印/雷甲/水镜/葫芦轮替；只养旧器不换签名器；挂机只在固定回访时主动点手动关口。专追先试原件，不强制重复锻造。三十日组首飞后不把“继续爬上界”当作默认选择；专追与换目标仍会尝试合法返场。另六条跨世组才明确出手打上界。另从同一批付得起材料的真档做 30 日高频锻造压力实验，区分一次欣赏与主动寻珍。
- “可达”只给建设性证据：同种子、同节奏两个真实选择至少一路达成；“已达”指该路径实际在 Store 观察到境界跃迁。未走到不是证明人类不可能走到。分钟切片在正好 5/15/30/60 分钟、该次访问出手前读取。首见指地图到达该层门前，不冒称人已经看到弹窗；首得须有本人实物原件；首用须原件使用计数增加；首次实益须同一敌人、同输入、换装后实际交手复现对照的剩余气血/耗时/胜负。某一维实际改善（也可以是胜负翻转）不保证全维更优；对照留存双方气血、耗时与胜负。只有数值预览或穿上衣服不计。
- 有效操作时间是游戏决定和战斗实际耗去的模型时长，不是 CPU 时间或真人停留时间。干等到下一次回访不算主动操作。返工统计的是普通前沿的败后重打，以及同一世同一追猎目标在上次败北后的重战；同号重复结算的拒绝不当作重新开战。库存是净额，不能把已有草药或挂机收入当成回猎奖励。gross/sinks 是记录点之间按资源分别汇总的正/负变化，不把同一结算内抵消的几笔收支冒称逐笔毛流水。高频压力实验则单独记下每次锻前、锻后实际材料扣款。没有首得时持续记为右删失；少于九成取得时，无条件 P90 不报具体时长。观器、领到图鉴和图纸不是首获。
- 导出物：report/metrics.json（分组统计）、openings.csv（分钟样本）、milestones.csv（逐境界、可达与实达）、unreached.json（逐条未达与真实剩余门槛）、inventory.csv（三十日库存）、nonhunters.csv（基点与终版不追逐档比对）。base-old.json/first-old.json/candidate-old.json 给三种实现下全部 216 个独立结果及重打。每个子目录的 row.json.gz 是可逐项重放的账本，含主动耗时、失败、重打、材料流、独立敌人对照与档案摘要。

## 已重建的旧版反例

18 个大乘档在原先观器接口里都只看到四、五层两项来源；各自的 23/26/29/31 返打 **72 战全胜，指定新原件 0**。首笔修复范围只有毒葫芦，四层仍是 72 胜，其中 18 个葫芦全部到账，另 54 个候选不冒称完成。最终共享树、成对人生、长期原始数据和冷复跑以交付报告结论为准。

## 两项反对照

早期试跑只拒绝未来点“托管”，忽略了新档默认已经开启。第二次仅出生时关闭，实测晋阶会重新启用。两份均不得计为“逐层”。修正后 17 号不追猎玩家 1–100 层均有实胜，53 段检查无一次离线暗跳；第一次自然前沿拿到的是原有第 23 层的葫芦，不是回猎补拿。

拿到首件后，不把反复参战包装成唯一刷法。官方原工坊的旧野锻和再战后野锻，从同一真实 V21 分叉：六个旧档各有 25 腐藤，均得到 25 份，耗 1,000 石与 25 藤，没有换一条路就重抽词条。原工坊不打敌人，逐次再战累计 9,828 个战斗刻（含材料用尽后最后的空战）。旧工坊重交返回幂等成功，追猎票重交则拒绝，两者都没有再改变磁盘/原件序号。玩家愿意回来的首要价值是追回错过的真物及亲测，不是强加一层战斗税。
