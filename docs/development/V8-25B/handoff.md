# V8-25B · 给 A 与 C 的已验证接线

唯一 B 分支 `codex/v8-25b-craft`，共同基点 `2aa5b7a2642f356beebad39e4a5ac1768a948130`。已有主线、组件、槽位名单、输入协议与工作台兼容入口仍在。不要让 C 预先引用未来文件，也不要在页面重做支付、化身逻辑或授予经历。

| 主题 | 当前已生效 | 接入建议 |
|---|---|---|
| 第五层装备 | 战果选择现在持相同原物；旧物种入口和 UID 写同一补丁，祖传歧义不得猜。输入、结果和结算依原规则，经验证票才增加实际出战。 | 现有 `previewLoadout(...).action` → `equipDecision(action, read)`，用户选择 confirm/keep/cancel。不模拟“已换”提示；失败或选项失效时重新读存档与报价。旧 `reason` 之外可读 `originalCause`，它提供歧义等结构化原因，不替换旧 reason。 |
| 器传、九权与外观事实 | 真实胜局、同行、可决定次数、真实个人首斩各有来源。原来第十次及以上已发或有效待决权不剥夺。 | `readOriginalJourney24(state,id)` 的 `encounterFacts`、`rights`、`firstKill`；`readOriginalAppearance25` 组合材料、真身、当下契、装入和实际生效、质变报价。没有原物或证据返回 null；不要合成虚构外观级别。 |
| 传统装备 `+3` 与传承 | 养成在正确实体上生效；练过并真正晋品、佩用、立契和铭文的具名普通本命可真携上界。原先种类入口高稀有遗产条件保留。 | 用 UID 路线的 `previewOriginalAction23` 与明确确认；`readTraditionalProgress25` 只算被查看的一件。普通原物未获说明不能称一定会随飞升。复生投影不能当真身。 |
| 普通同型与回收 | 合格平锻、已识别无投资的副本可按 ID 手动回收；不能自动，不能卖受托、有归宿/战斗经历/关键来历的原物。 | 只在明确选择后发 `{type:'growth',action:{kind:'reclaim',objectId}}`，呈现被消耗对象与真实收料；不要扩大掉落或自动发赏。 |
| 新造型与同敌 | 楔锋可在真实相容构筑中换定势，用到才改变风险／输出。对比报价不改现有备战；同敌试演与实战同源。 | `recordEvents25:true` 才要逐拍数据；选层不动，推荐只看明确候选。通过正式重战结算后才用 `readAcceptedTurn25()`，临时改手法只播实际那场。 |

## 实际动作（零额外依赖）

1. 弹出不同原物时，`readOriginalAppearance25(state, selectedId)` 只读；显示当前阶段、可读历史、`progression.next?.price` 和是否满足。未确认不扣费、不发藏品、不补修旧佩位。
2. 玩家决定试招，先按既有 `previewOriginalAction23` 获取票，保留玩家选层。调用 `beginOriginalTrial23({ floor, plan, tape, recordEvents25:true }, ticket)`。按真实 `trace`、`impact`、`windup` 分栏，时间 120 拍/秒，坐标为场内单位。
3. 需要正式换装或改炼，先让玩家确认。旧接口 `commitOriginalAction23` 只有写盘成功算扣料，随后 `readOriginalDebit24(ticket)` 取净变动。发 after 实战用已有 `prepareOriginalRematch24`、真实 `launch()` 与 `settle()`，取消会释放未启动保留。收到 `different-input` 则不能把旧模拟动效接到实战：从该次响应的 `readAcceptedTurn25()` 取已获认证的事件。
4. 单招按 `(objectId,lane,root)` 定位；命不中也保留路径。阵列引用只有被实际使用时才能说生效。已有 UI 不用加选项也能玩的路线（含正常第五层）不依赖新增未来文件。更详细的函数签名和默认行为见 [API 接线](api/README.md)。

A 原本的普通背包直调采用先改会话再写；遇故障可能暂显，`saveStatus` 非 ready 时禁止开塔及记经历，重读仍是旧证。这一并行边界没有在 B 代改。读档保留 V21 旧备份和既得权，升级后不要用旧脚本覆盖新存档；虚构来源不降级成真实。新数据和报告用匿名实证，不读私人存档。
