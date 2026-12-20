import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const e=load('./evidence.json'),m=e.measured,old=e.baseMeasured,dr=e.changeAgainstOld;
const table=(heads,rr)=>'| '+heads.join(' | ')+' |\n|'+heads.map(()=>':--').join('|')+'|\n'+rr.map(r=>'| '+r.join(' | ')+' |').join('\n');
const t1=table(['敌序、可用资源和 16 次操作上限固定','翻盘','实际伤害↑/↓/同','双败时幸存↑/↓/同','伤害差 P10/P50/P90','双败幸存差 P10/P50/P90（tick）'],
 Object.entries(m.summary).map(([k,v])=>[k,v.winFlip,[v.damageUp,v.damageDown,v.damageSame].join('/'),[v.survivalUp,v.survivalDown,v.survivalSame].join('/'),v.dealtP10P50P90.join('/'),v.stillLostSurvivalTicksP10P50P90.join('/')]));
const t2=table(['分层','败局数','旧版采纳胜','本版采纳胜','相对旧版：多伤/少伤','相对旧版：双败多活/少活'],
 Object.entries(m.byStratum).map(([k,v])=>[k,v.adopt.pairs,old.byStratum[k].adopt.winFlip,v.adopt.winFlip,[e.driftByStratum[k].damageUp,e.driftByStratum[k].damageDown].join('/'),[e.driftByStratum[k].stillLostSurvivalUp,e.driftByStratum[k].stillLostSurvivalDown].join('/')]));
const early=e.baselineRun,late=e.candidateRun;
const doc=`# 败后的一件事：有收据才说，有反证就停

**同样 ${m.pairs} 个真实结算的败局**，复演采纳旧版教练翻 ${old.summary.adopt.winFlip} 局，本版实际再战翻 ${m.summary.adopt.winFlip} 局。与原录像相比，另有 ${m.claims.improvement} 局确实改善但仍败，${m.claims.none} 局不建议动作，不是「已解决」。这不证明教练是最强打法：允许整场改为原生全托管时翻 ${m.summary.auto.winFlip} 局；保留玩家原来的手动/托管偏好，是另一项产品约束。

## 最重要的失败与修正

1. **误把胜局长短当存活收益。** 高阶 F92 原录像自己有 333.6608 HP，却在 14,400 tick 超时。换已持原物 \`r2\` 后同敌同操作 13,903 tick 真结算通关，不能宣称「少活 497 tick」。现在 \`elapsedTicksDelta\` 可正可负，只有双败才提供 \`survivedTicksDelta\`。F98 自己还剩 341.633 HP，敌剩 6,978,818.9289；没有已证实的廉价赢法，明确只记录输出窗口耗尽，不推防御。
2. **本来有帮助的建议被静默。** 第一次整批复核较旧版有 8 条损失；其中 6 条是被击相同（216 与 215.99999999999997）浮点累加的灰尘。F25 原录像 1,023 tick，避开眼前威胁后多活 309 tick、多打 399.7115，依然败。改为远低于伤害日志量化精度 1e-4 的 1e-7 容差；未改模拟器、以敌血差核验。修前样本见 [polish.json](polish.json)。仍保留 F36/F54 的负结果：+44/+50 tick 达不到预先规定的半秒门槛。
3. **会看见下一次保丹结果的旧估价不适合当便宜建议。** 对现有和结算后原档，先用已有备丹规则算最坏可能扣几颗，绝不根据未来随机结果选重试。一旦有潜在消耗，只返回药品和上限而不排下一次战斗；若从结算后改过备丹，同样不能凭新状态倒推旧随机结果。另在 F30：全托管、零输入，补 12 灵石才可能翻盘；即便手上恰有 12，支付会把 730 的破境储备缺口从 718 扩大到 730。两张卡都不消费、不强推。前端只可写“有条件成立”，不能写成“已经获胜”。

## 可复算的配对

${t1}

${t2}

场景发现组 ${m.bySplit.discovery.adopt.winFlip}/${m.bySplit.discovery.adopt.pairs} 翻盘，预分场景留出组 ${m.bySplit.holdout.adopt.winFlip}/${m.bySplit.holdout.adopt.pairs}；旧版分别 ${old.bySplit.discovery.adopt.winFlip}、${old.bySplit.holdout.adopt.winFlip}。与旧版采纳直接对照：新增 ${dr.oldLossNewVictory} 胜，旧胜转败 ${dr.oldVictoryNewLoss}，伤害上/下 ${dr.damageUp}/${dr.damageDown}，双败存活上/下 ${dr.stillLostSurvivalUp}/${dr.stillLostSurvivalDown}。分层全指标在 [evidence.json](evidence.json) 的 \`byStratum/bySplit/driftByStratum\`，不能把只收败局的 \`lossFlip=0\` 当作所有胜局都不受影响的证明。

- 固定基点 \`${e.base}\`。807 条候选按固定次序，231 条原先赢（未放进败局），${m.pairs} 场正式 Store 受理败局；${m.uniquePhysical} 个不同的 setup+敌人+逐接触日志指纹，${m.independentEnemyRosters} 个受理过败局的敌群。每一条都核验敌人、预算、原录像复原。首次 F1–5 赢到的 \`r1/r2\` 是真掉落；超过已开楼层、境界和钱包是有标识的 QA 条件。**不是 576 个独立随机世界，也不是自然推进 576 个新档**；世界/30 日统计由对应专项承担。
- 固定 Node/npm 依赖；冻结样本耗时 ${early.seconds.toFixed(1)} s，本版 ${late.seconds.toFixed(1)} s，墙钟时长不进事实指纹。课表是楼层 [5,10,15,20,22,24,25,27,30,32,35,36,40,45,50,54,55]、两套有限原物、最多 64 个预列输入种子。先按 rep→楼层→两套装备枚举，到 576 个互异的已受理败局即止。可复算种子见 \`arena.blind28\` 和 \`replay.mjs\`，未按采纳结果择优。以楼层可整除三预分留出；同一楼层的装备/输入反应并非统计学独立，未估人群概率。
- **六臂不用六个标签代替六种动作。** control 原录；manual 在可见威胁和真实蓄力中至多加八次反应；auto 原生全托管、零手按；blind 换预列盲按方向/次序；adopt 保留拒绝、采纳可转移的规定动作；reverse 故意错过窗口，或在「无须额外输入」时保留原录像。沉默与换装反向无新动作：前者复原控制，后者保留原物。每臂最多 16 次，实际命令数及原生 AI 决定数分别落盘，不假设托管“按了 16 次”。表内 assisted 是**开场托管、随后原录有手动接管**，不是纯托管；纯托管另有零操作 auto 臂和 F30/F92/F98 定点。
- 本版每一条采纳（包括沉默后按原录像的对照）都另走 beginInk→launchInk→settleInk；校验与模拟轨迹相同、第二次结算被拒。针对已持原物的 F20、F92 再走正式装备预览与确认后同敌重战。审阅、静默、导航本身不发动战斗、不预支实践战果、不改 V21，不给补偿掉落。
- 每行入档 \`outcome/ticks/dealt/taken/contacts/hp/enemyHp/casts/parries/inputs/autoDecisions/trace/roster\`。120 tick = 1 秒；实际伤害不是面板攻速。反向偶尔也会翻盘（${m.summary.reverse.winFlip}），不能把恰好能翻的一次演示当普适因果。全部初始败局为阵亡；超时、设备药价、保留站桩收益靠另列正式定点，未混入这 576 个。

## 给 C：什么可以展示，什么不能

用 \`create28(useGameStore)\` 的 \`view:'coach'\`。初读只返回本页本次已受理真败局的查看入口，不展开模拟；胜、刷新、局外伪造、切档没有该行。严格把返回的 revision/row.id/action.id 原样传给 act。查看成功只返回 ok，请**重读同一 view**；不是让 C 先跳进塔。重读后只有一个可执行动作或没有；retry 只交还现有 \`combat/tower-enter\`，原物比较只交还 \`gear/gear-inspect\` 和确切 objectId，玩家自己进入或换装。真实的 F10/F20 公开接口读/两次 act/并发/旧版拒绝/切换实例/刷新样例在 [public.json](public.json)，没有运行正式 C 页面或声称 C 已接线。

| 事实/原因枚举 | 边界 |
| :-- | :-- |
| execution / one-gesture-at-visible-cue、respond-to-visible-tell、hold-position-at-visible-threat、leave-visible-threat | 三个采样时刻（中点 ±9 tick），只认已出现、能命中的威胁和可用的招式；不承诺未采样时机。+60 tick 的双败改善不是翻盘。 |
| execution / retain-original-mode-no-extra-input | 原偏好保持不变；不给「切全自动」指令。原录像有额外手按、整场不追加手按在同敌同配置确实赢才给。 |
| loadout / owned-original-changes-outcome | 只比较实际可装备、自持、同一原件验证过的无需购买方案；包含 species/被换原物/slotCondition/新 objectId。不暗中脱旧武器。最多扫描 8 件，未检件数如实报告，不承诺全装备最优。 |
| output / enemy-remained-at-time-limit；survival / hurt-but-cause-unproven 或 would-lose-standing-contact | 区分活着超时和受击倒地。无法归因无动作，尤其不从「通关失败」擅推不够肉/不够强。 |
| resource / training-only-after-shortfall、would-displace-breakthrough、paid-alternative-not-an-instruction、retry-may-consume-prepared-dose | stones/essence、缺口、储备和可能药耗；不付费，不挑未来保丹结果，不谎称技能习得。 |
| insufficient / no-current-loss、prepared-dose-changed-since-loss、changed-or-unwitnessed-loadout、unchanged-retry-already-wins 等 | 没有当前受理记录就没有行；有记录但不能证明具体改变则仍无建议。遇到未知 reason 仅查看证据、不猜可执行参数。 |

## 复核命令（仓根）

\`\`\`sh
node docs/development/V8-28A/coach/replay.mjs                         # 快速：4 对原生实战 + 公共 API
node docs/development/V8-28A/coach/replay.mjs --check                 # 单独解压两份原始数据，重算每格/相对旧版；缺证拒绝
node docs/development/V8-28A/coach/replay.mjs --negative              # 11 个指定破坏只接受对应失败原因
node docs/development/V8-28A/coach/replay.mjs --full --out /tmp/v828-coach-new
node docs/development/V8-28A/coach/edges.mjs                          # 7 个额外实际败局，含 3 次受理重赛，以及无样本拒绝
node docs/development/V8-28A/coach/public.mjs                         # 真实 C 契约；不需要浏览器或用户存档
node docs/development/V8-27A/battle/audit.mjs                         # 原 F45/65/81/82 铁势与 F10 旧教练
\`\`\`

输出目录须不存在或为空。完整历史旧版复算：将冻结基点独立检出并 npm ci；**仍由候选仓根**执行 \`V828_COACH_TREE=/path/to/frozen node docs/development/V8-28A/coach/replay.mjs --baseline --full --out /tmp/v828-coach-old\`。默认/full/check/negative 都不篡改仓内证据；capture.mjs 仅供显式更新正式实验档。压缩行 [候选](matched-losses.ndjson.gz)、[冻结](baseline.ndjson.gz)，[代表性失败与原录](samples.json)、[附加定点](edges.json)。此专题覆盖锁妖塔已验证墨战败局；不把普通扫荡、未知败因、其它战斗模式、跨页战报或 C 未接入的新控件假装成已验收。
`;
const file=new URL('./README.md',import.meta.url);if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8'),doc);else writeFileSync(file,doc);
