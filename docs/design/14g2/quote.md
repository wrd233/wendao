# 给 A 的战前报价接线单

仅在合拢后导入 [quote.ts](../../../src/engine/combatBudget/quote.ts)。B 持有实现与 [契约测试](../../../src/engine/combatBudget/quote.test.ts)。接口节点先在 V13 定价上锁住读数，最终集成须取完成版。不要在两条线上复制公式。

```ts
import { quoteCombatInvestment } from '../../engine/combatBudget/quote'

// after 已在隔离副本上用正式购买操作产生。floor 是全局关号。
const q = quoteCombatInvestment(before, after, { form: 'sword', stance: 'A', auto: true }, 165)
if (q.available) {
  const percent = (100 * q.targetDpsGain).toFixed(2)
  const text = `本关目标秒伤 ${q.targetDpsGain >= 0 ? '+' : ''}${percent}%`
}
```

**取数时机**　在选中一件主兵和一个购买目标后读取。依照实际购买后的原件等级刷新，包括可能的连跳、消耗后的现金词条和其它状态变化。不要按价格表猜最终等级，不要在渲染、列表、每帧或排队轮询中调用。价格、破境等待、神识并行补足和购买授权由 A 决定。不能把倍率差标作全队实伤或胜率。推荐并列展示淬锋名义变化、本关目标秒伤和破境等待变化，负值保留符号。不可用时隐藏收益并保留训练信息。

**边界**　同一全局关号的 600 关模式或深渊、首场托管入阵，按 Store 的 `buildGrandStageSetup` 强制生态、保留已经备好的丹，双方均独立调用 `makeHordeSetup`。连闯后续、无药后台、手操带、世界首领、节拍和心魔乱入都不属于此接口。传入合法 GameState 和 TowerPlan，调用方负责解锁、可付、同一目标对象与玩法分流。函数不扣款、不落档、不消费丹药、不调用随机、不创建实战。底层同用有界参考战缓存。模块初始化预备固定底稿，排除新档日志 ID 对每次查询的影响。冷调用仍有参考战成本。

| 字段 | 口径 |
|---|---|
| domain | 己方战斗域。165 关的筑基角色这里是 3，敌人为第 4 域。 |
| mainLevel / fullCreditLevel / excessLevel | 有效装备的真实原件等级 / 其中按基础线计入的等级 / 差额。迁移保底不算购买，借星和试剑不改原件。 |
| baseDps | 含境界小段、必修、基础等级和星级。可能受迁移保底影响。 |
| spread / spreadLimit | 预算内 P × B 及封顶 L，均为倍数。排除旧关释放、威压、道压和临战倍率。 |
| targetDps / targetEhp | 冻结目标值。DPS 含符合资格的旧关释放和剑匣倍率。均在道压、屏障、旧王威压、实战走位及命中之前。 |
| targetDpsGain / targetEhpGain | after / before − 1。0.0174 表示正 1.74%，负值有意义。 |
| reasons | 两侧原因的并集，枚举顺序不代表优先级。先后状态由两个 point 区分。 |

`INVALID_FLOOR` 非正安全整数，`AUTO_ONLY` 非法战术或未托管，`GRAND_ONLY` 有一侧为老塔。这三项返回 unavailable。可用时主兵分别为 `NO_MAIN`、`DOMAIN` 或 `EXCESS`。另可能有 `MIGRATION`、`RESONANCE`、`PREPARED_DOSE`、`DOMAIN_CHANGE`。历世峰值覆盖为 `OLD_STAGE`，不保证一定存在释放源。当世已通且落后于己方战斗域的妖王为 `KING_AWE`。`BARRIER` 是额外阻隔。境界关系为 `EVEN`、`DOMINANCE`、`CROSS_ONE`、`CROSS_TWO_PLUS`。

V13 接口回归样本取自本机第 120 分钟档。60 → 70 时 fullCreditLevel 均为 60，excessLevel 从 0 到 10，原因含 DOMAIN、CROSS_ONE、EXCESS。原队甲式 255502.812614 → 259952.066705，targetDpsGain 为 0.017413718641，targetEhpGain 为 0。完成版样本及性能由 `current-quotes.json`、`current-quote-benchmark.json` 和 `v13-setup-pair-benchmark.json` 复核。
