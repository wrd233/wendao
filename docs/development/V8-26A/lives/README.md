# 把选择放回同一条人生里

这是仓外研究工具，不在游戏运行时注册任何事件。基点及候选都从正式 `createInitialState` 出生；同一输入的三臂知道的只有眼下的门槛、报价、实有装备、上一次亲历的输赢。家庭作息、预算、宁静不战、是否接受建议属于主持实验的合成用户，不写进存档。策略既不读未来随机流，也不拿末局回放替真实玩家按键。

## 三种实验回答三种问题

1. 旧 153 条：保持 V8-25A 原始调度、种子、行为和支付判断不动。基点和候选分别生成引擎包、原始逐笔账和 V21，逐对验 SHA 和行动口径。旧脚本的内部 manifest.base 是它当时的 25A 基点，不用来代替这次独立检出的 26A 基点。被动保持相同**不是**新玩法更好。
2. 十类行为：新手漏读、传统养成、本命、佛系、操作、构筑、收集、分散投资、回归和熟悉轮回的玩家，每类十二枚起点，九枚训练、三枚预先封存。每个起点各跑基点、候选主动采纳、候选忽略。按先验作息预约同一批前台窗口，均到第八个日终。5/15/40 分钟按该用户的登录日分配；隔天回归者只有四次登录日，不能与连续八日的四十分钟样本直接比收益。没用来按键的窗口在正式 Store 中继续在线推进，另列可用但没操作的时长。付钱、得到的物品、印证的战斗变化和换回来是四种不同的事件。
3. 三条贯通人生：传统始终坚持第一把青竹，零取雷；自由仍是同一具真身，可择雷改式；换装路线敢用实得新器，手动和托管交替。通常两小时一访，固定上限。三条另用 17、42、73、1301、2903、5501。首世真实破境、镜魔、九雷飞升，再回凡开第二世；并独立记录十世长期成本。十世是一次飞升回凡加八次具备资格时自愿兵解，不是十次飞升。所有拒绝和没有重逢的尝试留账，不会把新世同种木剑冒充失散的原物。

“操作高手”只是固定 150ms 反应节奏、会看当前敌方危险区的策略，不代表人类高手极限。“传统/自由”会明确确认自己物品的报名和报价。训练对当前敌人有没有即时收益另用同一份实际引擎、相同对手与相同计划 / 空追加输入前后比较；比较结果只给事后审核，不送回策略。小场同胜不意味无长期价值；没有当场改善不能称一定白花。

## 复跑

仓库根，Node 24、原锁 `npm ci` 后：

~~~sh
node docs/development/V8-26A/routes.mjs --seed 17 --route traditional --out /tmp/wendao26-one-new
node docs/development/V8-26A/routes.mjs --seed 42 --route free --out /tmp/wendao26-free-new
node docs/development/V8-26A/routes.mjs --seed 73 --route adaptive --out /tmp/wendao26-adaptive-new
node docs/development/V8-26A/routes.mjs --seed 17 --route traditional --ten-lives --out /tmp/wendao26-ten-new
node docs/development/V8-26A/lives.mjs --smoke
node docs/development/V8-26A/lives.mjs --full --base-source "$BASE_SOURCE" --out /tmp/wendao26-all-new --workers 2
node docs/development/V8-26A/lives.mjs --check /tmp/wendao26-all-new
node docs/development/V8-26A/lives.mjs --negative /tmp/wendao26-all-new
~~~

`BASE_SOURCE` 是按任务书恢复且已装原锁的基点独立工作树。新目录若已存在，生成命令拒绝覆盖。`--check` 不改文件，重新从逐行事件与真实 V21 计算；`--negative` 只在内存改变终点灵石，必须非零并定位 `lives26.wallet.stones`。简版也会真的开局、战斗与回凡，而不是只打印固定摘要。两种时钟互不代替：是合成世界/合成前台耗费，不是人类试玩时长。

单策略留验可重跑（`--arm` 取 `base`、`adopt` 或 `ignore`，基点臂显式指定其 checkout）：

~~~sh
node docs/development/V8-26A/lives/batch.mjs --source "$PWD" --out /tmp/wendao26-held-new \
  --profile collector --seed 1301 --mode cohort --arm adopt --workers 1
~~~

`route.jsonl` 的 `seed/route/life/stage/worldMs/activeMs/floor/objectId/event/cost/delta/source` 分别指固定种子、本人路线、世次、境界/小阶索引、出生以来世界毫秒、累计出席毫秒、当世已通过楼层、实际武器 UID、观察动作、实际负数变化的绝对量、逐种资源净变化及事实来源；挑战的楼层另见 `requested`。`delta` 是该正式操作边界的净额，非引擎内部毛交易。记录原物 UID 与所处状态，投影/图录不是库存。`suggestion` 是一次可拒的邀请，`adoption` 的 `ok` 是动作返回与状态改变；迟发收益必须到随后真实入账另对，不能由邀请推出。阶段 `holdout` 表示决策冻结前未用于调参的种子，训练者未按结果更换种子。每个目录保存完整尝试，含最差情况；重制证据不能拿来宣称人类喜欢或能依靠某一打法通关。

## 怎么读对照，而不是把差异当结论

- 预调样本中的短时回归者又一次抢在已就绪的破境前重试，在前沿多败一次。第二版不会把一次邀请当多一次挑战配额；主动追踪者先看正式路标指出的缺口（如真正不足的塔层），可以选择去挑战/正常破境，但没有自动胜利或自动过劫。缺真实近期卡点时不鼓动赶进度者花钱。训练种子 17 的十类旧决策单列在 `pilot/`，不得用封存者反改种子。
- 完整原生事件 `received/known ≠ accepted ≠ committed ≠ improved`：`selected-goal` 是研究中的玩家主动选择，不是 V21 中伪造的已完成目标。审计另找第二目标在被替换之前的第一项实际相关行动，未做则空值。从真实落败记录发起的自愿再战单列，不算游戏教练已经保证获益。独立的正式短练、领物和目标收据分别见各专项。
- `unambiguous-benefit` 只记录有实际行动改变、日终境界/塔层/实有器物/败数均未倒退、石草均未减少，还至少达到一项可验证端点改善的轨迹。另列“同境里程碑净益”：同一首次破境更早，累计在线不多、石支出不多、失败不多，且截至该刻已有真实采纳成功。后者不冒充八日全局无代价；终局优势和代价逐项并列，不能把仓里草多了就叫进步。
- 同一真正第三世停档衍生普通等待 / 自愿改律，均真实过八小时。只在真实见证后另行确认镜战和九雷。两条是共享前缀的反事实，不声称是两位独立玩家。十世与“第二世主动改道”另跑。可用下列命令单验：
~~~sh
node docs/development/V8-26A/lives/law-control.mjs --source "$PWD" --out /tmp/wendao26-law-new
node docs/development/V8-26A/lives/law-control.mjs --check /tmp/wendao26-law-new
node docs/development/V8-26A/routes.mjs --seed 17 --route traditional --after-return-route adaptive --out /tmp/wendao26-new-choice
node docs/development/V8-26A/lives/verify-source.mjs "$PWD" /tmp/wendao26-all-new/cohort-adopt
~~~
- `--check` 从每个封存的引擎重建各真正初始 V21，逐行重加钱包、重算同敌改善与同境结果、核对每一次回凡和兵解前后实物，并与 `comparison.json` 完整深比；前代 153 条两侧只要一对行动账或 V21 不同即失败。输入指纹保留 Vite 的场景查询标签、绑定其真正物理文件的字节，同时核对实际运行的产物。不得混入不同候选的运行时。

原物还额外做一个**只改一次行囊勾选**的同档实验：`single-carry/` 两臂使用相同传统首世真飞升 V21，不动纪元选择；一方保持，一方通过物权接口明确确认取消原物携带，然后分别回凡。此处的真身、投影、缺席、同名新器逐个按 UID 比较；后来凭实际支付重逢另列，不能写成“回凡即免费拿回真身”。与之不同，`omitted-bag/` 是一整套早期策略的反例，不是单变量原因证明。

~~~sh
node docs/development/V8-26A/lives/carry-control.mjs --route-batch /tmp/wendao26-all-new/routes-adopt --out /tmp/wendao26-carry-new
node docs/development/V8-26A/lives/carry-control.mjs --route-batch /tmp/wendao26-all-new/routes-adopt --check /tmp/wendao26-carry-new
~~~

收藏者的延长观察在 `collector-continuation/`：对第八日的真实 V21 做两次同前缀离线。按玄铁重刀的原生来源看第十层，分别真守到点、提早下场并付出那轮镇守附带收益；结束核对背包和重读。**这是既有封存者的一次补充选择**，不属于 120 对的调参数据，也不把已有材料说成非打不可。可复跑：`node docs/development/V8-26A/lives/collector-hunt.mjs --cohort /absolute/lives/cohort-adopt --source "$PWD" --out /tmp/new-collector-choice`。

同档反事实把同一完整 V21 拿给两个**真正相互独立的新 Store**，并在两次重载中固定同一个重启随机输入（第三世、行囊用 17，收藏者用 1301）。它证明同档、同机会、只改一次选择会发生什么；V21 没有承诺保存宿主的 Math.random 游标，因此不把这种配对写成“真实设备重启必会抽到相同结果”。完整未重启主轨本身保留其连续随机流。终点按字段复验，浮点数容差为绝对 10⁻⁷ 加相对 10⁻¹²，V21 原字节和旧 153 的逐对比较不采用该容差。

**实测代码与提交版的唯一披露差异。** 三臂正式初测使用的 `run.mjs` SHA-256 为 `bbc965e8e3b1ad75ee055e2ff42ce477f5fa09995ae6a61138d5528a9bee2a1e`，提交版为 `7bc55b7d54a8a73a16aff07843e519296d1475bbf1f7b150e98399e5b9c84a18`。前者第 81 行在对象字面量两字段之间只有四个 ASCII 空格，后者该行为空。两边原字节保留在 `format-proof/policy-{original,clean}/run.mjs`。校验器只认前后这两个精确散列、固定行、固定相邻语句，逐字节还原，完全不接受通用 trim。另独立比较 TypeScript 词法流、语法树和 esbuild 转译，并对同一枚留验的三臂、另一组跨世和十世全部按两版运行、逐文件核对原始行动账与 V21。复核 `node docs/development/V8-26A/lives/format-replay.mjs --batches /绝对路径/lives --check /绝对路径/lives/format-proof`。未来从交付版重新跑完整实验时，本次三臂均使用交付版物理字节，历史精确采购输入只用于格式反事实。

[三笔最不利的账：什么被修好，什么仍是代价](../LIFE_TRADEOFFS.md)
