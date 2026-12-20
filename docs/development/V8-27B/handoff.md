# A / C 接线和未接入事项

固定共同基点 `4bf127b3cf09f86664a554ac1fdfc987b624c88b`。本线不改正式 UI、文字、素材、塔奖资格或打包配置。护身实击、状态归属和试演可直接消费；开发验证台不是正式玩家入口。

## A：真战果和物权

- 仍调用真实权威 `awardOrigin23` / `collectWithOrigin`，不能只有显示状态或摘要。新补拿 `source='tower'`，`sourceId` 是实际层号的十进制字符串，批次为 `recover27-${species}`；同事件重放和旧携带物返还不能重掷。
- 按真实持有原件读取 `aspect27(original)`。零值不推断也不要求重鉴。代码意义的旧材性、原件异相、普通代表手法、九雷机会四者不能混用。7 类炉配方用 `isStock` 判，不硬写旧六条。未确认不要用报价猜结果。
- A 真联验输出来走 `node docs/development/V8-27B/bridge.mjs --consume /绝对目录 --require-coverage`。当前 B 自带 6 个真前沿、4 个真实胜后受控补拿、1 个旧档和篡改拒绝；不代表另一开发线已接完补拿。

## C：只在玩家主动展开后读

```ts
const choices = await import('./engine/treasures27/choice')
const pick = { sourceId: exactSourceUID, keeperId: exactWornUID }
const options = choices.readTreasureChoices27(getState(), pick)
const rival = choices.tryTreasureChoice27(getState(), pick, 'equip', {floor, plan, tape})
// rival 是同敌同输入的只读实算，不能据此发奖。
// 正式确认需重新报价及用户确定：
const action = await import('./store/natalCraft/treasureChoices27')
const quote = action.quoteTreasureChoice27(pick, 'equip')
// 使用现有 commitOriginalAction23(quote.ticket,{deliberate:true})。
```

- 保留不收费，不造支付票；直穿不收费但可能占合法装备槽。水镜在甲位，可与剑位青竹同时使用。展示 `displacedOriginals`、`keeperWorn` 和当前真身槽，不把佩镜误写成弃剑。
- 第一次借招实付 48 灵石 / 4 器魄，来源不会被吞；不能学走稀有本体、旧材、雷权或器灵。已学切换免费。未成功付款、被写拒或没可用栏位不能宣称已装。过期必须重报价。撤回只恢复原席／原手段，已付的知识不退；多席恢复不能宣传为原子操作。
- `readOriginalProtection27` 给出留存、锁定、仅精确原件的合法回收和保护原因。由 `readAspectRule27`、`readAspectCombat27` 显示持位、代价、目标、已造成的真实效果及失败。推力请求撞墙时不是实际位移。借用者与来源者永远分开。
- 塔内实击、真人操控、托管、长期自动离线、擂台与原生浏览器后台是不同证据。保留失败或未触发；不能把一种模式当所有模式。

发布之前基点、首轮、最终的原始冷闭包和真实双端审计分开验。任何仍不满足的硬门如实保留，分支不因此自动放行。
