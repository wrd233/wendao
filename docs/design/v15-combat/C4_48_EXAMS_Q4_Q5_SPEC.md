# C4｜48 个关口、真背刺与长线孤王

**给战斗主程：** 先接 [逐关配置](./c4-48-exams-and-fixes.json) 的 `exams` 和 `routes`，先验“真的碰到谁”，再做表现。及格门槛读取 `autoPass.anyOf`（Q2 封一源 **或** 同轮挡两箭）；`mastery.manualWitnessType` 只是可能出现的单窗事实，不以关终汇总倒推生成。48 关都沿用原战斗时限、胜负和奖励身份；Q4/Q5 的修复与新排班是**候选实现合同**，未宣称 V15 已有过关战绩。

## 1 · 读表与 48 位排班

从 `floor` 取 `questionId → WIN_Qn / AV_Qn` 和 `routeIds`。正席 12 王，另三位替换 45 槽表演，不加层、不加首次击杀键。辅助题仅用于观察，不是第二个通关条件。`TOWER_BEASTS` 六个目录基型与 `towerEcology` 的行为/关主 ID 分列；王绝不运行小怪 AI。程序按 `count` 和整组 `hpShareBps` 切本层原有预算（和 10000），不因增怪复制血池。

| 域 | 15 槽 | 30 槽 | 45 槽 | 50 槽 |
|---:|---|---|---|---|
| 1 | F15 Q1 三岔归群 | F30 Q2 盾后双弩 | F45 Q3 斜柱压盾 | F50 Q8 玄鳞妖蟒 |
| 2 | F65 Q4 双迹分锋 | F80 Q7 二灯喂巢 | F95 Q5 换面磨甲 | F100 Q4 赤煞虎王 |
| 3 | F115 Q1 炉桥纵列 | F130 Q8 稀扇留门 | F145 Q6 骨灯两阀 | F150 Q7 伏灯山魈 |
| 4 | F165 Q2 隔柱两点 | F180 Q4 错身换位 | F195 Q1 太古劫主（客座） | F200 Q6 赤炉骨君 |
| 5 | F215 Q7 饲蛊双灯 | F230 Q5 留力过重锤 | F245 Q8 双层弧隙 | F250 Q3 镇狱玄甲将 |
| 6 | F265 Q6 冻坛双枢 | F280 Q3 重门诱撞 | F295 Q1 回雪六影 | F300 Q2 镜海蜃仙 |
| 7 | F315 Q5 寒息两相 | F330 Q2 对岸续弩 | F345 Q4 后排双点名 | F350 Q7 九幽骨龙 |
| 8 | F365 Q3 护镜侧隙 | F380 Q1 三路碎玉 | F395 Q6 镇渊魔主（客座） | F400 Q8 琉璃鸦后 |
| 9 | F415 Q2 剑冢左右营 | F430 Q7 断葬灯 | F445 Q5 孤锋照背 | F450 Q4 吞铁古犀 |
| 10 | F465 Q8 迟到的第二扇 | F480 Q5 雷幕背隙 | F495 Q3 错位破铠 | F500 Q6 渡劫尸仙 |
| 11 | F515 Q1 双口合潮 | F530 Q6 分岔钟枢 | F545 Q8 环刃双尾 | F550 Q3 不动明王 |
| 12 | F565 Q4 天门影回 | F580 Q2 双哨错读 | F595 Q7 噬星蜮皇（客座） | F600 Q5 太古残帝 |

每行含**编组与局部坐标、独立导演指令、首个可发根时刻、重排间隔/上限/原关截止、伤害对象/副考/窗口、托管及格/精通、单句失败诊断和路线**。战斗逻辑 120 Hz；大塔世界半宽/半高 **15.6/9.6 wu**，经典场为 9.15/5.20 wu。800×480 是画面设计坐标，触控热区不参与碰撞。开局至少 120 刻不遮预告。读条未实际出现不开始考试；实根的 t0 才决定闭开区间 [t0+open, t0+close)。早杀仍按原层胜利，未出现的题记 NA，不补造第二相、免疫或奖励。

| 题 | 托管的真实及格事件 | 精通额外看什么 |
|---|---|---|
| Q1 合围 | 同批开场 360 刻内实际清掉 3 个标记者 | 同一动作命中 3 个不同活体，再以另一次动作于 240 刻内收尾 |
| Q2 远程 | 终结一个真射源，或一轮挡掉两枚真弹 | 两次不同射源分别被阻断，不按射线特效数记 |
| Q3 重盾 | 真盾/定力归零开门，或实撞柱开门 | 同一门内的两次独立本体接触，不能把侧绕直接当破防 |
| Q4 突袭 | 两独立袭中至少实际躲/挡/代承一次，主角活到结算 | 首道锁向后改变防线、第二次落地仍保住原目标；盾/血分账 |
| Q5 孤王 | 两个不同 phaseID 的露面均有真实正伤 | 不浪费主攻在闭相，首轮露面和下一交替露面各打正 |
| Q6 限时 | 真破/关一件，或可断的副唱词真的转为取消 | 同次两件全停且最后关闭早于截止至少 60 刻；本体不代替部件 |
| Q7 续命 | 真断一轮供给，或收完两名被标记者 | 两个不同唱词各断一次，不把自然消失当击杀 |
| Q8 弹幕 | 真弹列穿隙、实截、实擦任一 | 两轮真实应对；若声称返核，必须有派生弹的真实接触 |

## 2 · Q4：刀锁了后排，旧结算却只问主角

**历史边界**：14G5 `52a33daaef041134ff3ff5bc217b0f213c8bc243` 的 `docs/design/14g5/w1-d-q4.json` 记录 F293 24 场、55 次背刺预警，主角真正被该招扣红血 0 次。没有逐预警归因，不能说 55 次全是漏判，或背刺从来不会伤人。当前冻结源 **51d7993656ea3dc5174e6cc88e0febb79cbb471f** 上三臂对照：

| 同一敌攻 100、主角 100 HP、零盾/闪避/减伤；1t 起，79t 到期 | 主角在线 | 后排在线 | 主角 HP | 后排 HP |
|---|---:|---:|---:|---:|
| 偶序点主角，原地 | 是 | 否 | **100→76** | 100→100 |
| 同样点主角，落地前横离 | 否 | 否 | 100→100 | 100→100 |
| 奇序点后排，后排不动 | 否 | **是** | 100→100 | **100→100** |

证据链：`towerInk/ecology.ts:794–810` 已经真瞬移至目标背后 **1.35wu** 并生成长 2.8、半径 0.45 的冻结白线，却没留 victim UID；`exchange.ts:390–435` 只对 `player` 扫最后一刻轨迹/结算。`guardians.ts:1083–1091` 是另一个每 48 刻的贴身伤，不是此 cast。故修的是**真实突进与被点实体的结算链**，不是把旧线涂宽或削笨托管。

**候选改法。** t0 一次锁人/锁向/示线，0–71 刻预告，[72,168) 可横撤、预备代承或在可断真身上抢断，168 刻按固定方向作一次 **2.8 wu** 真位移扫掠；半径 **0.42 wu**，主角碰撞半径 0.28，后排受击代理 0.32。夹在界内，先按碰撞沿程，再按 UID 解平局。可用柱或已合法付券的队友代承；不扫任意旁人，不追踪闪开的目标，不复活已被击倒的发起者。实位移、实际目标、盾与红血差分单列。若玩家只侧闪，记录未相交，不虚报手操打断。

每次以**该层固定参考** EHP 的 18–24% 来袭预算调校，名义 21%；不是按实际玩家升级后的 EHP 追涨。常规减伤/盾只算一次，入盾前单目标伤害封顶实际 maxHP 的 30%，不穿盾或强制掉血。两根相隔 360 刻，受压者同族恢复 240 刻，不受冷缩或换波重置；一路两根满血预算 ≤60%（不代表其他同时来伤被免疫）。保留无需疾闪的走廊，薄血连续失误仍可死。可断/格挡/离线/柱阻/代承/无合法目标/实受伤必须互斥，死人不补票。虎印、犀冲复用 Q4 窗口，但用本王几何，不复制影刺假身。第二枚虎印半径1.0 + 主角半径0.28，F100 净距留1.5wu（其他关1.15）；要查被点者的位置，不是只查主角。 新托管从**可见锁向/开刻**择位；在无障碍步速0.03 wu/刻样本，即使开刻后等38刻才决策，余58刻×0.03×cos(22.5°)≈1.61wu，可走出1.50wu。旧 `motion.ts:98–106` 仅筛剩余32/54刻的危险，不能当作这项新托管已实现。

## 3 · Q5：没有薄青、楚度或指定兵形也能打一面、换位、再打一面

六关 **F95/230/315/445/480/600** 只上一个孤体。每轮首先封侧 96 刻，露面 [96,240)，每 960 刻换下一面；两次**不同**原生 phaseID 各有一次对本体有效的命中才算及格。高面板直接真杀不阻胜，但不得凭首相发给第二相分。**不需要反复削定，不需要付费丹、满蛊九窍或尊者。**

示例采用原生 `frequency=100`、首轮 t0=战斗刻 240（原生 20 拍周期对齐）。下表时刻均相对首轮 t0；按 `towerInk/forms.ts:17–23` 的 `nextMove` 重算不同攻速，不能按表硬造伤害。低配在实战必须拥有所选主形；不是按“试演借来”冒充正式拥有。

| 路线 | 第一面 | 第二面 | 代价/失败 |
|---|---|---|---|
| 无护道人·斩岳甲 错肩 | 0 读侧面→72 横移→144 近劈 | 960 换肩→1104 击中 B | 不打高价破定；远劈/打壳不算 |
| 无护道人·周天甲 留环 | 0 落2.45wu环带→96 沿切向微移→132 实中 A | 960 换侧→1092 第二相实中 | 内圈/外圈失去多目标环带，并非站圈就得分 |
| 无护道人·御剑甲 归剑 | 36 铺线→108 回剑穿出 A | 960 重瞄→1068 新的回剑穿 B | 不把去剑击中闭面或旧剑视觉作第二相 |
| 普通陆畏因 G0·引雷乙 借墙 | 来向有活墙 ≤2.4wu 且预计实际扣血≥25%自身maxHP时，96只花1墙耐久挡独立来袭→132 本体中雷 | 960 弃墙换侧→1092 本体再中雷 | 全路线只预算1张 `LW_WALL`；没有墙或压力不够便不扣票，改原生错肩；从不靠墙伤计分 |

| 红队条件 | 仍能实际尝试的路线（名字对应可机读时间轴） |
|---|---|
| 禁薄青 + 禁千蛊 | 错肩、留环、归剑、借墙留云 |
| 禁楚度 + 禁御剑 | 错肩、留环、借墙留云 |
| 单禁楚度且薄青**不能**重复破定 | 错肩、留环、归剑、借墙留云，四条均不依赖重复破定 |

**放行边界：** 当前只证**规则可达**。Node 24 枚举 48 关 × (15+1) 人禁态 × (5+1) 形禁态 = **4,608** 个关口条件块（含各类空白控制）；以不同 tacticId 计数，每格至少 **2 条**、至少 **2 条无指定护道人**。不是 4,608 场 V15 胜局。总控须在真实新引擎跑原生低配/托管同预算和同种配对，分别看两相实击与过关，另测错相、终局抢先、假柱、扫掠擦边、两演员共线、伪双根、旧票、跨波和失去所有权。不能凑齐试法或不能复现后排实伤，保留阻断，不上生产。

<details><summary>冻结源历史诊断复跑（Node 24，无第三方依赖）</summary>

仓库根运行。受控调用**真实施术与伤害函数**；中间冻结实体、直接跳至结算刻是为了隔开原生走位、主输出和后台接触伤，不是完整战斗。预期输出三行：`still 1 79 true false 76 100`、`leave 1 79 false false 100 100`、`backline 1 79 false true 100 100`。

```sh
node --no-warnings --experimental-transform-types --input-type=module <<'JS'
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({resolve(id, ctx, next) {
  try { return next(id, ctx); } catch (error) {
    if (id.startsWith('.') && ctx.parentURL) for (const ext of ['.ts','/index.ts']) {
      const u = new URL(id + ext, ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    throw error;
  }
}});
const {createInitialState}=await import('./src/engine/saveEngine.ts');
const {makeHordeSetup}=await import('./src/engine/towerFusion.ts');
const {createArena}=await import('./src/engine/towerInk/index.ts');
const {stepEcologyEnemies}=await import('./src/engine/towerInk/ecology.ts');
const {receive}=await import('./src/engine/towerInk/exchange.ts');
const {touches}=await import('./src/engine/towerInk/geometry.ts');
const base=makeHordeSetup(createInitialState(77),{form:'sword',stance:'A',auto:false},293);
for (const arm of ['still','leave','backline']) {
 const s=createArena({...base,barrier:undefined,starSquad:undefined,
   enemy:{...base.enemy,speed:1,attack:100},player:{...base.player,hp:100,defense:0,dodge:0}});
 const g={id:'chen_yi',role:'healer',alive:true,hp:100,x:0,y:4,shield:0};
 Object.assign(s.player,{x:0,y:0,hp:100,shield:0});
 Object.assign(s,{tick:1,blueShield:0,guardians:[g],obstacles:[],hazards:[],shots:[]});
 const e=s.enemies[0]; s.enemies=[e];
 Object.assign(e,{role:'追',archetype:'blink_assassin',hp:1e6,openUntil:0,stunUntil:0,
   spawnTick:0,abilityCd:1,sequence:arm==='backline'?1:0,affix:undefined,x:-5,y:4});
 stepEcologyEnemies(s); const h=s.hazards.find(x=>x.name==='鬼影背刺');
 if(!h) throw Error('no original cast');
 if(arm==='leave')s.player.y=3;
 s.tick=h.end;
 const heroInside=touches(h,s.player,s.player,s.player.radius),guardInside=touches(h,g,g,.32);
 receive(s,{x:s.player.x,y:s.player.y});
 console.log([arm,h.start,h.end,heroInside,guardInside,s.player.hp,g.hp].join('\t'));
}
JS
```

</details>
