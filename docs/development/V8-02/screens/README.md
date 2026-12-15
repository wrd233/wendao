# 仙山、连战、接手：画面对照

分支 `codex/v8-02-flow-feel-and-perf`。点「手」看 390×844 触控模拟，点「桌」看 1280×800 键鼠。Chrome 使用独立空白配置，所有战斗来自生产构建。截图按 CSS 像素保存，手机不是实体设备。

| 场景 | 母本 | 首轮 | 精修后 |
| --- |  --- | --- | --- |
| 仙山首屏 | [手](before-phone-mountain.jpg) · [桌](before-desktop-mountain.jpg) | [手](round1-phone-mountain.jpg) · [桌](round1-desktop-mountain.jpg) | [手](after-phone-mountain.jpg) · [桌](after-desktop-mountain.jpg) |
| 闯塔引导与选式 | [手](before-phone-gate.jpg) · [桌](before-desktop-gate.jpg) | [手](round1-phone-gate.jpg) · [桌](round1-desktop-gate.jpg) | [手](after-phone-gate.jpg) · [桌](after-desktop-gate.jpg) |
| 斩岳起手 · 第一层 | [手](before-phone-early.jpg) · [桌](before-desktop-early.jpg) | [手](round1-phone-early.jpg) · [桌](round1-desktop-early.jpg) | [手](after-phone-early.jpg) · [桌](after-desktop-early.jpg) |
| 第一层接敌 | [手](before-phone-battle.jpg) · [桌](before-desktop-battle.jpg) | [手](round1-phone-battle.jpg) · [桌](round1-desktop-battle.jpg) | [手](after-phone-battle.jpg) · [桌](after-desktop-battle.jpg) |
| 第一层结算 / 无缝捷报 | [手](before-phone-passing.jpg) · [桌](before-desktop-passing.jpg) | [手](round1-phone-passing.jpg) · [桌](round1-desktop-passing.jpg) | [手](after-phone-passing.jpg) · [桌](after-desktop-passing.jpg) |
| 第二层捷报与主线 | — | [手](round1-phone-quest.jpg) · [桌](round1-desktop-quest.jpg) | [手](after-phone-quest.jpg) · [桌](after-desktop-quest.jpg) |
| 第五层 · 妖蟒冲锋与白尖 | [手](before-phone-boss.jpg) · [桌](before-desktop-boss.jpg) | [手](round1-phone-boss.jpg) · [桌](round1-desktop-boss.jpg) | [手](after-phone-boss.jpg) · [桌](after-desktop-boss.jpg) |
| 第五层 · 命中与气血缓冲 | — | [手](round1-phone-buffer.jpg) · [桌](round1-desktop-buffer.jpg) | [手](after-phone-buffer.jpg) · [桌](after-desktop-buffer.jpg) |
| 第五层 · 全段所得 | [手](before-phone-summit.jpg) · [桌](before-desktop-summit.jpg) | [手](round1-phone-summit.jpg) · [桌](round1-desktop-summit.jpg) | [手](after-phone-summit.jpg) · [桌](after-desktop-summit.jpg) |
| 第十层 · 赤煞虎王前失手 | — | [手](round1-phone-defeat.jpg) · [桌](round1-desktop-defeat.jpg) | [手](after-phone-defeat.jpg) · [桌](after-desktop-defeat.jpg) |
| 同一虎王前改用乙式 | — | [手](round1-phone-retry.jpg) · [桌](round1-desktop-retry.jpg) | [手](after-phone-retry.jpg) · [桌](after-desktop-retry.jpg) |
| 第十层 · 乙式获胜 | — | [手](round1-phone-treasure.jpg) · [桌](round1-desktop-treasure.jpg) | [手](after-phone-treasure.jpg) · [桌](after-desktop-treasure.jpg) |
| 减少动态 · 实战 | — | [手](round1-phone-reduced.jpg) · [桌](round1-desktop-reduced.jpg) | [手](after-phone-reduced.jpg) · [桌](after-desktop-reduced.jpg) |
| 第三层 · 刷新前 | — | [手](round1-phone-mid-third.jpg) · [桌](round1-desktop-mid-third.jpg) | [手](after-phone-mid-third.jpg) · [桌](after-desktop-mid-third.jpg) |
| 刷新后仍有前两层与原定式 | — | [手](round1-phone-restored.jpg) · [桌](round1-desktop-restored.jpg) | [手](after-phone-restored.jpg) · [桌](after-desktop-restored.jpg) |
| 备战卷 | — | [手](round1-phone-prepare.jpg) · [桌](round1-desktop-prepare.jpg) | [手](after-phone-prepare.jpg) · [桌](after-desktop-prepare.jpg) |
| 幻境亲控 | [手](before-phone-dream.jpg) · [桌](before-desktop-dream.jpg) | [手](round1-phone-dream.jpg) · [桌](round1-desktop-dream.jpg) | [手](after-phone-dream.jpg) · [桌](after-desktop-dream.jpg) |
| 左手不松、右手放神通 | — | [手](round1-phone-dream-art.jpg) | [手](after-phone-dream-art.jpg) |
| 登塔亲控与极闪 | — | [手](round1-phone-stick.jpg) · [桌](round1-desktop-stick.jpg) | [手](after-phone-stick.jpg) · [桌](after-desktop-stick.jpg) |
| 握住摇杆时副指点暂停 | — | [手](round1-phone-two-hand-pause.jpg) | [手](after-phone-two-hand-pause.jpg) |
| 暂停与收招 | — | [手](round1-phone-pause.jpg) · [桌](round1-desktop-pause.jpg) | [手](after-phone-pause.jpg) · [桌](after-desktop-pause.jpg) |
| 模拟写入失败 | — | [手](round1-phone-quota.jpg) · [桌](round1-desktop-quota.jpg) | [手](after-phone-quota.jpg) · [桌](after-desktop-quota.jpg) |
| 延迟到达的塔门 | — | [手](round1-phone-slow-arrival.jpg) · [桌](round1-desktop-slow-arrival.jpg) | [手](after-phone-slow-arrival.jpg) · [桌](after-desktop-slow-arrival.jpg) |
| 玩法速查 | — | [手](round1-phone-tower-help.jpg) · [桌](round1-desktop-tower-help.jpg) | [手](after-phone-tower-help.jpg) · [桌](after-desktop-tower-help.jpg) |

### 怎样核对

1. 在此目录执行 `sha256sum -c SHA256SUMS`。清单覆盖下列原始 JSON 和 108 张 JPEG。每份 JSON 也逐图记录文件名、SHA-256、当前战局、画布位置和控件中心命中。横杠表示该阶段没有对应拍摄，不用其他阶段的图补位。
2. 主线一律空白新档：吐纳、开穴、闯塔，选斩岳甲交给神识。看 `profiles[].actions` 内「同一画布 · 全程」的层号、动作、逻辑刻、气血与已落档进度；过层时长是 `passing` 至下一次 `running` 的页面实测间隔。独立新档另测第三层刷新、暂停、主动退回、双手与键鼠接管。截图是瞬间旁证，连贯性由 DOM 引用和移除记录证明。
3. 合成旧形 V20/V21 只经“存档与设置”导入。满盘只对第一层胜后主存档写入抛出配额异常，开战和扣丹写入真实发生；不篡改战斗。加载焦点测试单独挂起首次战斗分包，不混入首屏测速。生命周期测试用新开的空白 Chromium，记录原生隐藏与恢复事件和逻辑刻。
4. 首轮桌面完成第十层乙式胜出后，检查发现第九至十层用时 1259 ms，高于 1200 ms 目标，脚本如实非零退出。原始失败保留在 [round1.json](round1.json)。其后未及执行的桌面刷新、手势、满盘、转场与后台冻结使用同一生产产物独立续测，详见 [round1-continuation.json](round1-continuation.json)。这不是将首轮判定为通过。
5. 母本与精修版分别比对两端的前五层。将母本「旧版小结」与精修版「同一画布 · 全程」中每个 passing / boss 的逻辑刻、己方和敌方气血转成同样的十进制文本，逐项一致。五层各用 504、348、744、624、1272 刻；己方分别剩 147.01、150、150、150、93.7611。每一层的存档摘录也一致（取 saves 第 3 至 7 条，略去采集时间 ms 与标签 reason），不是整份存档字节对比。

### 出处与记录

下表为记录的来源指纹，母本是提交，其他为测试时的 Git 树；最终提交还包含验证后生成的证据及文档。`index` 是浏览器所载生产 HTML 的 SHA-256。时间均为 UTC。

| 记录 | 开始时间 | 来源指纹 |
| --- | --- | --- |
| [before.json](before.json) | 2026-12-15T10:46:56.350Z | `eec2acdbcd8c36a5e38bb29343e0febb7053e666` |
| [round1.json](round1.json) | 2026-12-15T10:54:09.062Z | `a2fcb48ee907e36117755a79258ffeed0839cb7d` |
| [round1-continuation.json](round1-continuation.json) | 2026-12-15T10:58:07.558Z | `a2fcb48ee907e36117755a79258ffeed0839cb7d` |
| [after.json](after.json) | 2026-12-15T11:21:27.062Z | `308d64d41241b6adc3fc550a13c0e7485bd42ec2` |
| [after-reopen.json](after-reopen.json) | 2026-12-15T11:26:26.300Z | `308d64d41241b6adc3fc550a13c0e7485bd42ec2` |

最后一项为额外的关进程实验。仍从空白档开始，但直接点塔门，不领取引导奖励。第三层第 72 刻退出 Chromium，再以同一临时配置开启新进程，实际保留 159 石、已破两层和三次开战；按钮为「登第 3 层」。这与主路径刷新前后均为 193 石的角色不同。

运行时的控制台原文另留以下 SHA-256，便于对照临时原件。仓库提供结构化记录，不收入机器绝对路径和临时端口的控制台转储。

```text
f17dae5c0d70d93df8104640194fb26497bf2188e9fb1d8b534429768f54b43b  before.log
c7150d163971d22fb02fdb2635264814f19e15d3c696931a025dba80a77db200  round1.log
4e460a11dc479cbc9d2ed9fad006cbfe5f41b6e74a72a5e869a4997ea264a3ea  round1-continuation.log
d2e67ace2fcca6f5eb47ccaf74e6b6a8888c39691ea64cd6ca49f51b00456789  after.log
```
