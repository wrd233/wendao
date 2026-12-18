# 独立交叉复核

对象：固定 V21 审查快照及本线只读接口。以下全部是隔离合成档、真实引擎或 Store 动作；不替代双端产品实拍、不使用玩家存档。原始记录保存在仓外证据包的 `relay/`。

## 怎样复跑

在工作树根，Node 24 与已安装的锁定依赖。下例 `E` 是解压后的仓外证据根，输出请另选目录。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
node docs/development/V8-22B/receipts/audit.mjs --trace "$E/receipts/v21-witnessed-streams.json"
node docs/development/V8-22B/receipts/audit.mjs --trace "$E/receipts/should-reject.json" # 预期 exit 2
node docs/development/V8-22B/relay/crosscheck.mjs "$E/receipts/v21-witnessed-streams.json" --gate
node docs/development/V8-22B/relay/ninefold.mjs "$E/identity/sidecarBefore.json" "$E/combat/delivery/nine-after-v21.json" "$E/identity/matrix.json"
node docs/development/V8-22B/receipts/audit.mjs --abyss
node docs/development/V8-22B/items/audit.mjs --save "$E/identity/pupil-v21AfterVisit.json" --item relic relic_wooden_sword
```

## 证据能说明什么

- 17 条已记录的流内共有 40 个相邻边界。对每一条流的首状态，将生产实时枚举出的 569 项（13 类，含 49 个器种）逐件与批量结果对比，共 9,673 次。与每个回执的条目对账：40 个实体共 70 行，68 行净量与当时真实库存一致；两个训练变动行不算新获物。不能把“核过 569 个条目”说成“实际获得过 569 件物品”。
- 不传已观察动作时，各流中可见的 69 个净量/归属行都标为未知。三项外来错误申报分别因同一次重复、丢失边界、虚报来源被拒。正式画面不带实验的观察序列，不能仅靠旧档反推谁给了什么。
- 反例一：首入 101 层的太清天芒有自然采集与一次保底两条路。修前首次 +1 错署随机。独立复跑三对真正的 101 层结算，以同一原战票冻结已发参数、仅改变图鉴标记，依次得到 1/0、1/1、2/2；全部同对同参数同战果（488 tick）。所以仅 +1 不能分辨来路，+2 才排除“单份保底”。首入之外的规则不作推广。
- 反例二：当前世赠剑、隔世拜访、再得同型真器三份游戏存档可逐份查询。必须分别记录当世弟子实物、主角当前只是副本/已获真器，以及旧册明确记载的第三世赠物 UID；旧记载不能证明现在谁拿着它，也不能把旧 UID 贴给新剑。
- 反例三：不但“同长旧匣+未见动作”不得信用，上一笔完全有效的择宝回执也不能贴到另一条流的同种物与相同增量上。`crosscheck.mjs --gate` 直接把两种情况同时验证。
- 独立九劫试验没有调用作者的 `chooseNine`。每组按第五、九、一、七、三、六、二、八、四次的顺序自主确认，第三步还原 sidecar；512 局、4,608 次重复确认没有新收取，取 0 至 9 雷的分组数依次为 1、9、36、84、126、126、84、36、9、1。逐组核对准确的机会 ID、留痕、持有人和两个实验余额，成功与原矩阵一致。这证明可复算，不证明这些候选价格已获主创批准。
- 另在 41 层锁住同敌同输入，原 `makeHordeSetup + runInkDuel`、无实验复演及第 61 tick 断点恢复均为 1,887 tick 败退。仅采用已确认的第五劫回锋留雷后，2,178 tick 获胜。三档均产生同一条 71 项逻辑轨迹，静档实际显示 54 项；不把可见包数当战斗触发数。另一个第 5 层的联游样本中，非雷控场反而能胜，一雷与九雷都败；这些是固定遭遇反例，不是泛化的胜率。
