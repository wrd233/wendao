# 跳层后取回第一只毒葫芦

独立入口使用真实 V21、塔图对应的 beginInk / launchInk / settleInk 与付费观器。追踪接口不保存授奖权。每次落盘之前重读资格；重新打开读同一原件，不发钱、材料、碑奖或第二份器物。缺凭据的旧档不是欠债。

```sh
# 仓库根目录，Node 24、npm ci。各输出目录必须尚不存在。
D=$(mktemp -d)
node docs/development/V8-26B/routes.mjs --seed 17 --route traditional --out "$D/route"
node docs/development/V8-27A/first/probe.mjs --route "$D/route" --out "$D/first"
node docs/development/V8-27A/first/controls.mjs "$D/route" "$D/controls"
# 单独安装了原锁的 4bf127b3 基点所在目录（候选脚本只读取它的旧 API）：
node docs/development/V8-27A/first/probe.mjs --baseline --source "$BASE_SRC" --route "$D/route" --out "$D/base"
# 应非零并指出 first.origin mismatch：
node docs/development/V8-27A/first/probe.mjs --negative --route "$D/route" --out "$D/negative"
```

- 传统 17 号自然大乘存档已到百层，基点去 23、26、29、31 层真胜分别 378、378、498、378 刻，皆无对应新原件。首笔只改变 23 层。其余层在后续提交展开。
- 用追踪选 23，接受我方实际 378 刻胜果，取得 r11。原件来源为 tower:23:0:0:tower:23:recover27-relic_venom_gourd:0。重载、付 48 石与 4 魄学一手、原生槽装卸、复战均保留同一原件；无额外固定整层奖励。
- 同一 17 号自然档第 5 分钟，手动不输入的对照 615 刻获胜；持续背向瞄准，3,574 刻战败；边走圈边反向瞄准，14,400 刻超时。三者均有原始按键、开场与可重放终局。真实战败和超时经 Store 接受，但不付首获。不是修改敌我属性制造输赢。
- 注入独立存档主键拒写：已付的入场保留，Store 订阅者从未获知未写的葫芦；同战重交、离场和换档旧回调不付。容量夹具用无关、已不在手的原物占位：511→512 成功，512 保持原样。256 近期记录已淘汰该笔、但售后的同号原件仍阻止重发。
- 31 次真前沿获胜的控制档已从 23 层领到葫芦，再战不领。去掉旧档所无原件履历并模拟已售后的另一控制导入，有历史但无法证明欠领时拒绝。后续目录可供前端显示有代价的其他路径；这里不凭空记新宝物。
- 脚本只写新的仓外合成目录，不接触游戏站点或浏览器用户资料。浏览器 UI、后续人生模拟和跨线验证详见总验收的独立证据，不能用这几场代替。
