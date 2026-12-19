# 如何复验，不借用聊天记录

使用干净仓库、能读到共同基点与 25A 固定 Git 对象的完整历史，以及原锁 `npm ci` 的 Node 24。先照 ACCEPTANCE 中的工程门禁跑类型、全仓测试、CLI 与双构建；下面的专项检查是**额外证据**，不能替代这些门禁。

如是从远端接手，指定分支到位后可直接取完整提交历史（不能用只含一个提交的浅克隆）。在全新的目录中执行：

~~~sh
git clone --branch codex/v8-26a-journey --single-branch https://github.com/wrd233/wendao.git wendao-26a-review
cd wendao-26a-review
git cat-file -e '5fadb47ad9464a3531b5d9e5db7e52b7a120a13c^{commit}'
git rev-parse '5fadb47ad9464a3531b5d9e5db7e52b7a120a13c^{tree}'  # f69039f9973a2ca5ac6881c8bfce3295af1ece8d
npm ci
~~~

~~~sh
# 如果没有已安装原锁的基点，只需从下面所有命令省略 --base "$BASE"。
# 或自行准备：仅对没有同名目录的情形执行，不要覆盖已有树。
BASE="$(mktemp -d)/frozen"
git worktree add --detach "$BASE" 5fadb47ad9464a3531b5d9e5db7e52b7a120a13c
(cd "$BASE" && npm ci)
OUT=$(mktemp -d)/proof                                     # proof 自身必须不存在，位于仓外
node docs/development/V8-26A/verify.mjs
node docs/development/V8-26A/verify.mjs --full --out "$OUT" --workers 2 --base "$BASE"
node docs/development/V8-26A/verify.mjs --check "$OUT" --base "$BASE"
node docs/development/V8-26A/verify.mjs --check "$OUT" --base "$BASE" --browser /absolute/path/to/extracted-browser-evidence
node docs/development/V8-26A/verify.mjs --check "$OUT" --base "$BASE" --controls # 每域故意篡一项，分别查准确字段
node docs/development/V8-26A/verify.mjs --negative           # 应以 1 退出，命中 bridge.wood-55-star-2.observedAfter
python3 docs/development/V8-26A/scope.py                    # 提交后仅在指定分支的干净工作树执行
~~~

省略 `--base` 时先找当前仓库已检出的精确共同基点；如无，临时建立 detached worktree，先逐字节核对锁文件，再复制隔离的原锁安装模块运行（不借另一工作树的构建路径），结束即移走**自己创建的**工作树。已有基点不切分支、不写入跟踪文件。仓外目录可以有空格。不要指定真实存档、多人共用临时目录或旧证据目录为 `--out`。

- 默认实际跑关键故障、成长/回合、真实采集、在线/离线及小规模人生样本，只读预期；不把精简路径冒充全矩阵。没有安装必要依赖或缺少任何子模块会直接失败。
- `--full` 跑 25A 固定原始经济轨、一轮新的全量同预算对照、首修/成长/战斗/打宝/登录矩阵以及长人生。各域自行写入全新目录，随后从落盘记录再算一遍，才生成文件 SHA-256 索引。按两颗工作进程运行用于避免和浏览器争抢资源。`EVIDENCE=...` 输出新路径。中断会保留未完成数据但不会形成验收索引。
- `--check` 对实际游戏源码、原锁、运行器、契约夹具与预期的指纹、全部文件名与内容进行验证，逐一把每组人生成果中的原生模块输入与相应实际 checkout 的文件指纹（包括原锁模块）对照，再逐领域重算关键断言；损坏、换序、丢项或不匹配直接非零退出。清单的摘要只用来识别证据，不取代真实原生回放。独立并行生成时可先按下面结构汇齐，再用 `--seal <仓外目录>` 做相同复核，之后才添加索引；**此模式不声明重新生成**。
- Chromium 证据单独交付，`--browser` 直接验证其截图、录像、操作及合成存档。不带时明确报告未核验浏览器。已有真实 R1→挑刺→R2 历史不能用一次自动重录捏造；拍摄命令及环境见 BROWSER.md。
- 行为脚本默认逐字节相同。只允许已封存的旧版 `lives/run.mjs` 第81空行末尾四个 ASCII 空格这一处已知格式差：归档本身仍验原 SHA，交付本验新 SHA；精确还原四字节、比较全部词元/语法树/编译文本，并拒绝六种其他更改。实际改变“败得更快”的判断不在特例内，三组使用同一严格口径，首轮另存。
- 纯规则专项不访问网络；首次安装依赖或补回 Git 部分克隆的缺失对象可能需要联网。要离线从头运行，先备好完整历史以及原锁对应的 npm 缓存（可用 `npm ci --offline`）。重拍 Chromium 使用仓外 Playwright 和浏览器；核验已拍视频仍需本机有 `ffprobe`，缺失时会非零退出。
- 不会自动刷新期望或以超时/材料不足算通过。资产和模拟演出是本项目的，不证明真实人类偏好；双端为 Chromium 两种视口，不声称实机电量。每项子脚本都可单独运行定位错误。

证据结构：`equip.json`、`equip-base.json`、`bridge.jsonl`、`bridge-base.jsonl`、`receipt.json`、`idle.json`、`historical-economy/`、`guidance/`、`guidance-base/`、`battle/`、`hunt/`、`lives/`、`realm-window-comparison.json`、`manifest.json`。交付时还可含只读的首轮观测 `round-history/`。`realm-window-comparison.json` 逐条回读前后两版三条路线各六个种子的正式时间戳，不用某一条路线替代表达所有人生；没有日志动作仍保持为空，不换算为人的注意力。各份 System-Evidence ZIP 应解压到**同一个新空目录**，保留相对路径；用 `sha256sum -c V8-26A-System-SHA256SUMS.txt`（macOS 可替换为 `shasum -a 256 -c`）校验下载文件，再对解压目录运行 `--check`。重包用 `python3 docs/development/V8-26A/package-proof.py "$OUT" /absolute/new/attachment-dir`，不需要分卷软件。最后的 manifest 是通过事实复验之后才创建的；不是无需原始数据便可运行的绿灯。实测耗时在每次总验收末行的 `elapsedMs`，并行工作者时间有重叠，不代表推理计费。
