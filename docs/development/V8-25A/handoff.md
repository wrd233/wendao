# V8-25A · 一世修仙，步步有得

唯一交付线：`codex/v8-25a-journey`。共同基点 `2aa5b7a2642f356beebad39e4a5ac1768a948130`，树 `84ba2e6c6645c14bf892b8e5c2cb36ebc4824e6a`。基点是 24A/B/C 同父候选的确定性组装，不是远端主线分支头。基点中的 Forge 兼容替换已计入基准；本次不改它。先看[逐项验收](ACCEPTANCE.md)。

## 先保留纯基点

在空的独立克隆按 R2 原任务书的确定性脚本，或取得包含该基点的交付分支。不要把移动分支头、单独 24A、独立 24C 或旧生产站点用作本轮基准。组合第五层为 8/4，不是 24C 单线 9/3。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
BASE=2aa5b7a2642f356beebad39e4a5ac1768a948130
git worktree add --detach ../wendao-v825-base "$BASE"
(cd ../wendao-v825-base && npm ci && npm run build)
export BASE_DIST="$(cd ../wendao-v825-base/dist && pwd)"
npm ci
bash docs/development/V8-25A/release-gates.sh
```

仍使用原锁；仓外可写 npm 缓存适用于受限环境（例 `npm ci --cache /tmp/wendao-npm-cache`）。冻结剑道对照读 `c6dbd345cded8d2397bf81fa9c18830bd37101dc` 下的 `src/{engine,data}/swordDeck`，部分克隆先把相应 Git 对象取齐。独立基点默认全测确认 240 文件、2,264 项全过。全量门禁与长仿真/浏览器错峰，避免把算力争用误判为机械回归。脚本只写仓外取证目录，不改预期。

```sh
node docs/development/V8-25A/compare-hour.mjs ../wendao-v825-base
node docs/development/V8-25A/compare-hour.mjs --check "$HOUR_EVIDENCE"
node docs/development/V8-25A/compare-hour.mjs --negative "$HOUR_EVIDENCE"
```

负对照在内存删除第六层的真实目标材料记录，预期以 `hour.active.floor6.crimson_ginseng` 非零退出，不会改原始文件。对照脚本从真实初态准备同样的五层、拓印及五层镇守，再比较相同一小时里按计划挂机、持续在线和中途往返。在线时长是前台世界时间，不是人手每分钟都在操作；另记动作数。重复实验对象均为合成档，禁止挂真实玩家资料。

## 消费顺序

1. **先读现状。** 当前场景读取已有的 `createJourneyGuide`，可不显示建议。用户主动选定养成目标时才加载详细目标模块；它返回可验证依据和失效域，不颁发奖励，也不替玩家选器物。
2. **原游戏动作说了算。** 需要开穴、实际打赢、挂起巡山或核对器物成本，只调用各自正式入口。来源接口的“现在可以去”并非“到手了”。本线保留 B 的实际计价、写盘验证、原物身份和战斗规则。
3. **练习和领奖分离。** 败局短练习不调用正式 `launchInk`／`settleInk`。正式重试仍从正式开战入口重新获取票据。会话撤销、换档、换装或敌手改变后重新评估，不拿旧建议当胜利。
4. **回访用当次落档。** 展示只读状态及本次回执；配额或旧页签冲突时，以当前主码复读恢复为准。导入及新档按自己的时间起点判断，不借旧局的时间。旧匣不并入新战利品。

## 边界

- 仅在本线白名单内改动并复跑 `check-scope.py`。正式前端、美术、玩家文字、依赖、配置、V21 格式与 B 的持久化解析器不改；不把待跨线接入 API 当成已上线入口。
- 不发明第二套战斗、离线或锻造账。脚本中的上限、作息和停手条件是固定测试意图，不是玩家留存或操作耗时预测。
- 个别研发重跑要恢复原始样本而非刷新预期。实拍、录像和长程账本在交付证据包中，不入仓。独立工作树可丢弃，玩家备份不可随意删除；撤销本线规则不是回收已经合法入袋的实物。
