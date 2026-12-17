# 原物、九场同行和归属：接口与复核

仅供开发接线。本目录没有产品浮层、玩家提示词、新货币或 V21 字段。基点 `619534ce44add5ab9bba6cecfd4fa71db82fb5f4`。依据工作书两项定案、H5、卷九及卷二十八：经历开出机会，并不自动炼雷；材料和法门决定这件原物能怎样动。九不是上限。其余价格、机会策略、重铸熄火、借用与显形身份均为实验，不修改既有权益。根 AGENTS.md 中的 V7/V19 是历史说明；本工作线按 V8 审查快照与 `src/engine/saveEngine.ts: SCHEMA_VERSION=21`。

## 两本账，不能互相冒名

| 可证事实 | 固定版读取 / 真正执行的位置 | 不能据此推出 |
|---|---|---|
| 49 个器种 | `RELICS`，`readV21OriginalFacts(state)`逐条输出，不另抄一份词库 | 不是 49 个带全局编号的物理实例 |
| 拥有、已穿、槽位开放 | `ownedRelics / equippedBySlot / effectiveRelics / gearSlots`；弟子代持再看 `sectTeaching` | 历史收藏不等于当前有；类型在槽不等于未登记的旧剑在槽 |
| 历史器谱、发现、近源 | `historicalRelics / discoveredCodex / lives.finds[id]`；最后一项有明确塔层/年份才返回 | 不从名字、灵性、累计层数、图录年份或掉率猜旧剑生平 |
| 真器、预留虚影、起手复品 | `phantomRelicIds / phantomStage / starterReplicaIds`；`equipmentTraining`区分复品星淬 | 四阶段的效果可用不等于证实旧物从弟子手里回归 |
| 题名、本命与祭炼 | 现行 `natalWeaponId / weaponForgeTier`、`setNatalWeapon / upgradeNatalWeapon` 均按器种；本实验另记物号及题名 | 只换主兵，不解旧物契；名称“青竹本命剑”也不等于初档已立本命 |
| 共修 | `swordVaultLevel / natalIdleResonanceCount` 直接读，现行共用增益继续生效 | 库中待命的器物不能冒领同行；共修不复制经历或题名 |
| 星淬、洗练、天劫铭文 | `relicStars / relicRefineLevels / relicAffixes / relicInscriptions`，另读 `activeRelicInscription` | `storm_etch` 是既有雷源，不是收了本实验机会 |
| 灵性、器灵 | `relicSpiritExp`、实际 `relicSpiritLevel`、`boundSwordSpirits`；无绑定返回 null | 不臆造有意志、记忆、是否愿同炼 |
| 历世归属、重入凡尘 | `packedInheritance / resetMortalLife / returnToMortalRealm`；`actLives('gift'/'visit')` 的实物转移及人物级 keepsake.uid | 预选传承不是交付；重逢不取回实物；V21 一般没有原物全局 ID、历劫 ID、是否取雷履历 |
| 已悟之法 | `observeMastery` 要求实装功法出现正向熟练变化；候选牵引须能定位正在使用的流莹原物、主修剑法、有效熟练及独立实战熟练增量 | 藏有流莹、查看其图鉴或其他人的器上炼物，不赋予牵引法 |

实验账只从显式的当下起点开始。普通 V21 的 `instanceFromV21 / stormHistoryFromV21` 都返回 null。已有特例见闻仍按原字段展示：例如 `lives.finds` 只证这一器种的已记塔层，`keepsake.uid` 只证指定徒弟的这件留物。初次直接观察不会追认此前九劫。只在真实新建角色动作上使用 starter；旧档即使数值看似初始也用 observed-now。调用 `registerV21Object` 要传稳定原物号和来源凭据；同一人同型有两种可能时不猜。跨档必须提供不同 scope；游戏现有 V21 内容没有全局帐号或可信事件序号，不能仅对存档内容做指纹而冒充它们。

## 真正接线的最小边界

`src/engine/natalCraft/identity/index.ts` 导出纯函数，不主动访问 Store 或浏览器存储。正式 Store 没有引入它们。

1. 由宿主生成不随刷新改变的**脱敏档域 + 修士号 + 原物号 + 本次启动号**。初次入册和正式动作边界记录事件，重播重用同一个启动号。独立实验余额只能在 `openV21Laboratory` 从可核对的实验档资产划一次；这是指定的试验预算，绝不动正式档。前端不要调用 `applyEvidence` 接收任意客户端自述；只把受控、同一档的原始动作前后送入 V21 观察器。
2. 从真实 Store 首次出现 trial 的空→非空边沿调用 `observeRiteStart`。从同一动作会话的前后状态发 `observeRiteStep`，中间换装、发出、还剑也要传，不能只观察最后弹出的结果。每个真实来源、同一劫多击及目标见下表。守物未接触的旧档、关掉页面后只剩一张简报、外部导入缺开始帧，都不得补发。原物/参与者不明或中途被换出，不会因换回来而补资格。
3. 温养、试演与读详情都没有确认权限。成器取舍用 `previewLiveChange` 先看完整受影响原物、持有人、契约、既有炼雷来源、机会损失和阶段代价，得到快照；手动发起才 `confirmLiveChange`。重读权威 V21 + 当前实验账 + 当世会话 epoch。报价过时、借物无权、换档、改装、发出或失败写回不动一分。想花掉机会必须点名哪一场、哪一件；一次选择仅能消费这一份。先试后选，借用的本来用法及保留不取都合法。
4. `confirmChange` / `confirmLiveChange` 未给写回函数时仅返回不可变的后继，适合推演。正式接入必须提供同步 compare-and-swap：成功时原子地替换独立实验账；失败/异常时不写或先撤销，函数返回原账。加载 `serializeIdentity` / `restoreIdentity(bytes, sameScope)` 重跑证据流，不接受把原物、余额、次数直接反序列化为事实。journal 并非防篡改签名，外部证据包用 SHA-256 清单核对；不要把任意来源提供的 JSON 当授权。
5. 给战斗层传 `readCraftFacts(ledger,id)` 与 `participantForBattle(ledger,state,id,actor)`。使用 `activeThunderSources`，不是 `scars.length`、天生技、培养等级或遭雷总数。后天性质留在原物，有资格的受借者可用原有能力但无权改炼。英雄 V21 槽不能证明是弟子上场。重铸为炉保留题名、旧史、已纳来源，原剑形态发动器熄灭，不能兼得两形；将炉雷温炉仍需新兼容试演。
6. `observeCarryProjection` 要求现行遗传选择及真实前后虚影保留，`observeRedemption` 要求真实 V21 虚影→真器的相邻变化。已追踪且明确携同原物的候选方案恢复原号；无旧原物凭据时只给新原物号、不移植他人履历。返生时未携、赠予与已携虚影互斥。过世后再次递送前世真实起点，即使用新启动号也被原生世次检查拒绝。以上“是否同一柄”的解释属于**实验候选**；V21 不自行证明。

```ts
const session = { scope, who: hero, epoch: store.getState().saveEpoch };
const quote = previewLiveChange(ledger, store.getState(), session, requestId,
  { kind: 'take', object: originalId, rite: realAttemptId });
// 人看过 quote.quote.involved / loses / gains / stones / essence 后：
const next = confirmLiveChange(readCurrentLedger(), store.getState(), currentSession(),
  quote, true, atomicallyReplaceExperimentalSidecar);
if (next.ok) inspect(readCraftFacts(next.ledger, originalId));
```

| 来源 | 开始、参与者 | 终局证据 | 本次复算 |
|---|---|---|---|
| 凡间渡劫 | 真实 `startTribulation`→`state.tribulation`；只有明确登记且在当前开放实际槽的原物才有资格。原版本的“祭宝”是合计次数，没有特定原物号，所以**不**把每次护法独立计功 | 九击终止、本境→正确目标境，且真实成功结果或大境结庆；失败结果只记失败 | 普通预备给充足灵气、已满足的无关进度等；全部经公共 Store.attemptBreakthrough 启动；六个高境先取得官方心魔对局并按固定指针、闪避、技能、格挡真的取胜，另三个筑基无需镜像。三世九个不同事件，81 击，合并前后各方同物唯一 |
| 引雷台 | 真 `startRefining` 验证可付并扣款；只登记明确送上台的器物，非泛指所有在位装备；化神紫霄固定种子 | 结果的目标、词条/强度及实际入账都匹配；剑道考试查 daoProof 而不要求词条；不把旧词条当新成 | 示例实扣 13,600 石，手护九击成铭；不护第八击败，仍付入台费，无炼雷机会。固定选到原有词条不凭名称加雷 |
| 九霄仙劫 | 大乘已过镜像且真满足引劫门槛，真实 Store.beginAscension；用开始及最后一帧的真原物，不看重置后默认装哪个 | 成功须下一实际纪元并有归属同一纪元的结果；失败纪元不变 | 真九击飞升；不护第六击败。中途导出、恢复官方 V21 与实验账后完成 |

所有试验护持均读取原倒计时并在合法窗口调用正式动作。自动/后台不替人定夺；若只见到离线结果而不能证明器物持续在场，就记原游戏结果、不补原物机会。失败也能记审计事件但不是“共渡成功”。正常 V21 序列化会清掉结果弹窗；**要在清理前捕获真实结算边界**。若此前已捕获，再读档或重发同一个结算不增记。否则留未知。没有替换在线、离线、正式淬铭或正式战斗。

## 两个可运行的机会方案

| 候选 | 暂缓/积存 | 明确放弃、反悔 | 跨世或赠出 |
|---|---|---|---|
| archive | 可累积，无强弹窗、无九次封顶。关闭画面/重载不改选择 | 明确取或放弃后封存；可先返回，不耗 | 明确携原物才保留未决，赠出或不携前完整列出会终止的未决 |
| life-vow | 同世积存，保持原物和来源 | 到本世下一场已结仪式前，可明确撤回当窗口内的取/弃；若已炼，返还两石一魄并移去该来源；之后不隐式退回 | 明确跨世时列出未决并终止；不把继续游玩或在后台的时间当作同意 |

炼入一场仅花其机会加两石一器魄（**候选实验账**）；不取不收费。每个来源独立，九次都取不授分枝、牵引、固定倍率或九倍伤害。重铸候选价五石两魄，明示丧失的旧形发动。运行两套规则结果详见证据包 `identity/policies.json`，不把任一项当产品定案。

## 可复算与接力

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npx --no-install vitest run src/engine/natalCraft/identity/identity.test.ts
node docs/development/V8-22B/identity/audit.mjs /tmp/v822b-identity-proof
node docs/development/V8-22B/identity/audit.mjs --snapshot /tmp/approved-anonymous-V21.json
```

全量输入在 `recordedInputs.json`，每场的正式来源、颗数、实操护雷指令、参加者、终局以及构造边界都分列；`matrix.json` 是 512 行，正序运算、反序运算、恢复后重放均验，支出与来源严格守恒。九次暂缓再取中间一次所得与直接取该次相同。第五次取雷样本、零取、全取的完整事件账独立交；相同输入同样选择可逐条复算。额外真第十场也仅开一份机会。未取雷的原物可以仍有其自身的既有技；在实验身份账中零纳雷严格返回零来源。

只读 `splitThunderSources` 分开列出现行功法/铭文触发、塔战现行机制、加成倍率及原物实验取雷。实算 `independentSources.json`：完全静默对照的原有雷倍率 1、塔雷阶 0、炼化来源空；加入青云御剑诀及原生霆鸣，现行两条暴击雷注册、塔雷阶 1，实验仍空；隔绝这两者只炼第五劫，原有雷倍率仍为 1，实验来源仅 storm-5。注册本身不表示实战触发。塔战/擂台对照请见 DUEL，不拿画面上任何天雷冒称炼化。

九场主复核的输入指纹 `b7dfbdabb201f4b5fc8fd24268fdca9d73a3195bbf2d1836a648591828082404`，512 行 `9d4be5632db37b2c22a9d41bcfa9ec7dfc4bd8bda3963fb0c363390b6428fbbd`。这三世都用真实重开/原有虚影/指定固定候选的真实发放；中间省略的修炼条件是**构造基线**，不是自然游玩或随机命中率。原物上的取舍是外置实验，非正式 V21 新机能。

联通样本可以直接用 `createNineStormRun(actualGameState, registeredLedger, originalId)`。此前可在实得第四层流莹和第五层重刀的同一人档上运行 `practiceSilk`：固定陆青松的真实擂台照常结算熟练，录得胜利 1,116 步，剑诀与独立实战熟练均 62→140，才给实验参悟来源。`giftAcrossLives` 真正解掉传承预选、收徒、授物、兵解并来世拜会，验证既有 keepsake.uid。示例徒弟保存 `3:qingxuan:relic_wooden_sword`，原物上的第五次雷仍在徒处，新发同型无一条；V21 旧来源没有记，清楚返回“早年所得，来处未记”。附前/后 V21 与并行实验账；真正给留物没有给英雄补发一件。接入的人不需要重新编造一套经历或来源。
