# 真实试装与确认接口

本文件是 [CONTRACT.md](CONTRACT.md) 的试装附页。生产玩家界面、文案与交互仍在总控线。接口仅在相应场景按需导入；不应从应用入口导入。

## 一个战利品入口、一个定向试装入口

```ts
import { compareLootLoadouts, previewLoadout, equipDecision }
  from './src/engine/loadoutPreview'; // 此处及下例路径均相对仓库根

// settleInk 成功后，以读出的新 Store 快照和这一次真实回执调用。
// leg 可替换为单笔 LootReceipt；不会搜索“背包里第一件看起来好一点的”。
const world = useGameStore.getState();
const context = { floor, plan, saveEpoch: world.saveEpoch,
  arena: { masterId: 'lu_qingsong' as const } };
const choices = compareLootLoadouts(world, leg, context, {
  relic_silk_sword: { firstEncounter: true, tried: false }, // 仅在宿主有这份证据时传
});
const chosen = choices.recommended?.preview;
if (chosen?.status === 'ready' && chosen.action) {
  const decide = equipDecision(chosen.action, useGameStore.getState);
  // 保存这个临时回调，按钮点击时调用；不要在渲染或托管循环里自动确认。
  // decide('confirm') / decide('keep') / decide('cancel')
}

// 行囊、藏剑阁、塔前准备：id 为真实法宝 ID，不以器名辨认。
const equipped = previewLoadout(world, { kind: 'owned', id: 'relic_iron_cleaver' }, context);
// 择宝浮层：optionId 是当前 pendingCuratedPick 里的原始选项 ID，不是显示名称。
const pending = previewLoadout(world, { kind: 'pending', optionId }, context);
```

- `rows` 为原回执去重后的稳定顺序；含每件的已试/初见三态（缺证用 null）、筛选原因、实际可行的槽位比较。优先本位；可用的独立本命位另列。只有当本位不可行或不能产生新打法时才优先取可行的本命位。已穿、弟子持有、原形未恢复、未开位、已试、纯基础数值升降等均不造成强行中断。`candidates` 先排真有新招/兵形/触发的，再排节奏/会心等变化；不比较稀有度、不保证泛用提升。`recommended` 可为空，`canContinue` 恒为真。已试是可选的调用者记录；不能从曾经收藏推断它。此接口处理的是新法宝；重复升星/精炼/器魄/其他种类要继续读原回执。
- `previewLoadout` 返回 `blocked`（含有结构的原因，空 action）或 `ready`。给槽位默认为法宝数据的真实原生位；也可显式传 `slot:'natal'`。不因本命已认主就说独立槽已开，不因同属剑系就互换部位。
- `before/after.tower` 是完整开战快照，和 `store/towerActions.ts::beginInk` 调用同一个 `makeHordeSetup`；`tower.player.attack` 是该层抵抗下的一击而非面板剑伤，speed 为每秒出手，crit 为比例，critDamage 为倍率，hp 为气血。给出原值与有符号变化，不用界面舍入后的数字算差。若当前不满足开层，`floorOpen=false`；快照仍是演算，不代表能开战。药物预报使用游戏原本的局部种子，不消耗药和全局 RNG。`entry:{kind:'flow',carry}` 只适用于宿主已经取得的上一场有效交接（去战备药），`{kind:'sprint'}` 对应 `autoHordeSetup`（去药、去破敌预叠层），不是离线防线模型，也不赋予冲层权限。
- `favoredForm` 是装备契合形态；`tower.form/stance/auto` 仍是玩家选定的打法。若可学且有不同形态，`alternative` 是另行切招才得到的第二个快照，绝不实际切换。`changes.stats/mechanisms/gained/lost/reactions` 用同一方案对照。套装计件数与两件/四件激活分列，效果包含现有触发和传奇效果 ID；反应行引用原文，不创作玩家文案。各机制保留 `{key,kind,id}` 来源；阶数可能不动而来源改变。
- 认主、实际佩在身上、祭炼储存/当前生效阶、独立本命槽开启/占位、槽本身与剑渊的额外效果、器灵上阵相互独立。`loans` 指明战前临时共修的接收者、维度、自有值、借用值与全部并列合格供者：每位可疑供者分别送回现成共修算法判真。只借当世合格闲器，不改借出者或接收者存档；升星、淬锋、灵性可以来自不同物件。`arena` 默认不算，给出具体对手及可选 `pacts` 时才走 `activeArenaPacts → duelPlayerStats(未借用的原状态) → applyArenaPacts`，并另列该对手是否可打。不计攻防输入、人类操作、开战后药/临战结果，不预测必胜。
- 等待择宝的物品仅对真实当前待选法宝用 `grantTreasure` 做内存试算。区分尚未领取的 `before`、假设仅领取的 `acquisition`（闲器甚至可能立即成为共修来源）、再试装的 `after`；`equipOnlyChanges` 排除领取本身带来的影响。绝不推进队列，也不给确认动作。真正领取后以最新状态和 `kind:'owned'` 重新出具动作。虚影、仿品与已是真器分别返回；界面不应以“可穿”当成“新且可穿”。
- `action.args` 是现有 `equipRelicSlot(slot,id)` 参数。没有明确 `saveEpoch`、尚未领取、已经穿在目标位，均无动作。确认包装器同步重读 Store：保存状态/世代、打开时实际备战的兵形/招式/托管方案、实际持有、目标位和移动源位、赠徒/封印/孤剑限制及需解释的开战与借用状态都仍相符，才调用 **原 Store** 一次。无关时钟/钱包变化不废票。取消/保留关闭此票；自动托管不确认；竞争票命中已穿则不重复写；战斗锁交原 Store 拒绝；若 Store 报存储异常，返回 `save-unconfirmed`，不是持久化成功。动作仅限当前界面内存闭包，不可序列化后复用；即使新页重复使用相同数值世代，旧票 JSON 也会被拒。刷新后必须重新计算。不提供写存档或擅自重试接口。

## 固定版消费点交接

| 现有调用者 | 固定版的读法 | 总控接入时替换 |
| --- | --- | --- |
| `components/panels/tower/BuildRibbon.tsx::firstTry` | 遍历全部库存，取首个有效战印 | 战后只用本段 `compareLootLoadouts(state, leg, context)`，不要拿整包推荐充作新物。 |
| `components/panels/CombatPanel.tsx`、`panels/tower/towerRun.ts` | `settleInk` 成功后调用 `spoils/haul` | 先 `readTowerSettlement(before,after,{floor,won},prior)`，其 `leg` 直接传比较入口；败退可直接继续。 |
| `components/panels/tower/TowerPreparation.tsx::Relics/Kit` | 原位先试 patch，派生两次快照，另算契合招式 | `previewLoadout(state,{kind:'owned',id,slot},context)`；同一输出给双栏和备选兵形，不替玩家切招。 |
| `components/panels/WeaponHall.tsx::WeaponHall`、`GearPanel.tsx::GearPanel` | 面板派生数、当前选物、同位与本命位比较 | 用真实槽位、认主、套装与两种战场的证据；点击才调用一次对应决策回调。非战斗产出读原有属性，不能以塔内共修冒充长期增长。 |
| `components/modals/CuratedPickModal.tsx` | 当前未领三项和 Store resolve | 先用择宝接口读入库预报，想试穿的法宝再传原 `optionId`；真正领取仍走旧 Store，随后重读。 |
| `components/panels/ArenaPanel.tsx`、`store/worldStore.ts::createMasterDuel` | 对手、条件与杜战参数 | 进入对手详情传 `context.arena={masterId,pacts}`；没有可对照的对手就省略。原领奖和开战不改。 |

## 复验

```sh
npm run test -- src/engine/loadoutPreview.test.ts src/engine/lootReceipt.test.ts
node docs/development/V8-21B/loadout-audit.mjs
node docs/development/V8-21B/loadout-audit.mjs --negative # 刻意失败：loan-only.tower.player.attack，92.714 ≠ 93.714
```

输入 [fixtures/natal-probe.json](fixtures/natal-probe.json)，实测 [loadout-results.json](loadout-results.json)。筑基构造态用固定时间和真实创建/收器/立本命/祭炼动作，基线固定 10 层御剑甲托管；这不是一份真实玩家通关档。六个条件的一击三位小数为 **87.727、87.727、89.607、92.714、94.701、94.701**，分剑档为 **0、0、0、1、1、1**。仅立本命在此档不改一击；首次祭炼时真实扣 1,000 灵石和 80 器魄。闲置流莹三阶和青竹自有三阶在此塔层可同伤，擂台普通剑伤仍不同。另用 26 器/39 层的金丹导入夹具，逐一交叉验证三器对陆青松、唐落衣的实际开场参数；只对照快照，不以研究摘要的平均击杀时间冒充本轮重演结果。

枚举两个境界中全部 49 器 × 五位，共 490 个可穿/不可穿判断，每个可穿项再核开战参数。专测孤剑试炼、弟子受赠、虚影与仿品不能借出、V20 旧权益、借用并列/多源、锁位、药/续段、带约擂台、取消/重载/自动/连点及真实 Store 再入塔。三件原图的穿戴门槛按真实部位：紫霄雷甲与火浣霞衣是法衣位，神傀面是饰品位，金丹能穿前两件，不因面具属剑系而解锁饰品位。负例修正记录：首次测试构造了高境界却未给炼丹二阶的备战档，断言正确报没有服药；补齐真实准入条件后通过，未放宽断言。

双端浏览器验证现有界面的真实行为与导出档；本附页接口与产物未接入现有 UI，最终界面呈现和决策交互需总控接线后复跑。禁止测试页替代实际游戏。
