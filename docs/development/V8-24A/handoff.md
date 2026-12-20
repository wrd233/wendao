# V8-24A · 仙途有序

固定基点：`4ca73f8ef74a70dbdc642601342ebc9c16c48a4a`（树 `a81ed0aabcb22aad4faa6c8b0eecafe6c29a0d21`）。交付线：`codex/v8-24a-journey`。本线不改正式界面与玩家文字、V21 格式、依赖锁或 B/C 的域。

## 总控先看

见 [逐项验收](ACCEPTANCE.md)。区分三种状态：**正式**指基点游戏动作已直接调用；**待接**为经正式 Store 验证的可调用接口，但本线不接正式界面；**候选**不得当成另两线已经接通。起点受控的验收档不是自然玩出的进度。

接线时按 **玩家意图 → 读取可执行动作 → 真实操作 → 同档状态/权威回执 → 教学记证或展示**。不要把窗口打开、动画结束、绘图帧、离线发放、日志行或渲染后的数值当成教学完成证明。导航请求只能证明发出，抵达要观察实际节点、抽屉和可用控件。同一存档的下一步视图只应有一个主动建议；用户关闭后允许空。场景切换、挂起、关闭和换档使旧异步回调失效。剑道、宗道的原生教学仍由原宿主控制。

失败只展示本场确证原因。从同敌、同种子、同动作计划的反事实中选一个试法；推荐结果不是加成，不装备、不扣费、不自动重战。换过敌人、装备、资源、或存档会使一份比较失效。普通胜利使用权威结算差额和来源。满足新奖条件前，旧待领匣只作为独立权利；不把头匣展示成这场新给的匣。用准确的箱票处理选择，领取失败后重读当前状态，勿复用旧票。

出关先展示当次真实回执，再单列未领和主动解锁内容。展示、关闭、重新打开都不是再次结算；岁华匣的后续领取不写回夜间产出。换档或全新人生后重新绑读取会话。如果原件或证据缺失，显示未知，不猜为零。

## 独立运行

使用 Node 24、原锁。先在独立工作树以固定提交构建 `BASE_DIST`；不要拿现有 dist 当历史证据。

```sh
git worktree add --detach ../wendao-v824-base 4ca73f8ef74a70dbdc642601342ebc9c16c48a4a
(cd ../wendao-v824-base && npm ci && npm run build)
export BASE_DIST="$(cd ../wendao-v824-base/dist && pwd)"
npm ci
npm run typecheck
npm run test
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
node docs/development/V8-24A/verify.mjs --base-dist "$BASE_DIST"
git diff --check 4ca73f8ef74a70dbdc642601342ebc9c16c48a4a HEAD
python3 "$PACK/check-scope.py"
git status --short
```

`PACK` 指附件中包含 input.json 的仓外目录。校验器不更新期望值，报告、失败材料、大图只写仓外；更多场景的完整复跑见逐项验收。分支回退由总控执行，保留玩家原 V21 导出和已经入账的资产，不将新一期规则的资产从历史进度重算。

### 固定历史对象与环境差异

投影审计比较已冻结的 `c6dbd345cded8d2397bf81fa9c18830bd37101dc` 剑道模块，非 HEAD。部分克隆须先取得该树内 `src/{engine,data}/swordDeck/` 的对象；校验脚本有意禁止隐式懒取。不要移除这项比较。Linux 云端缓存目录如不可写，可用 `npm ci --cache /tmp/wendao-npm-cache`；不改锁、不改依赖。全仓并行测试与多路仿真同时执行可能触发上游默认超时；发布复验在仿真停稳后单独执行。
