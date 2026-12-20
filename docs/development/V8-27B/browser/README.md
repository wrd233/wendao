# V8-27B 浏览器证据：怎样从原件复验

这些脚本与素材只在审查目录和本机随机回环端口工作，不写正式站点、真实玩家存档或产品前端。每个设备、场景都是全新浏览器上下文。桌面为原生鼠标 1280×800，录像编为 800×500；手机为同一 Chromium 的原生 touch/mobile 模式 390×844，录像保留全尺寸，**不是物理手机**。原生后台观察另启浏览器进程与临时数据目录，先让 Playwright 断开，再切换真正的浏览器标签。

## 输入与三个不可混的面

- **正式游戏实玩**：`V8-25B/browser/journey.mjs` 对固定 dist 的实际页面操作。不注入战斗、领奖或穿戴动作。固定新档 17 换装、42 保留、73 换后撤回；0 没有初始存档、随机数或时钟干预，不能把自然档两次玩出的随机结果当作固定种子回放。步进包含吐纳、冲穴、第五层、试战、同层再战、手动败退、确认重试和刷新。
- **独立开发复验台**：`mirror.mjs/field.mjs` 的按钮经该源码的真实 Store 和战斗引擎；不是面向玩家的新 UI。镜台分开未入账的五选试演、实际配置、正式结算和学习支付；“学习”不让供方镜子获得参战经历。另用自然二世衣和普通实付锻造毒葫做同一 UID、仅移除异相的反事实；这种删除不是游戏动作。
- **宿主与运输**：后台观察、PWA 与拒写是独立测试。预热后再战和从未入塔时断网是两种条件。后者观察了实际可用的首页提示、首次塔门/战斗、实际送出字节、联网恢复后真实点击到塔门。传输包记录原生 Accept-Encoding 与每个响应的 Content-Length、解码大小和哈希；不要把响应正文当作包含协议头的总线流量。

## 从原件复算（只读）

先将基点、R1、候选资料的 `browser/` 合并到一个仓外目录（保留原始分期目录）；从本目录所在仓的根执行。运行需要 Node 24，媒体证据需要系统 `ffprobe`。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
D=docs/development/V8-27B/browser
node "$D/verify.mjs" --check "$RAW" --phase base,r1,final --json > /tmp/v827-observed.json
node "$D/verify.mjs" --check "$RAW" --phase r1 --negative
node "$D/field-raw.mjs" "$RAW/final-field"
node "$D/field-raw.mjs" "$RAW/final-field" --negative-wall
```

功能逐条校验后，如果任一**要求绿色的**候选的同步正文或 12 秒实际页面+SW＋缓存资源集合超过同机基点，则严格验证退出 1，而非“通过”。原始记录表先输出，方便看到已经独立复算了哪些品项。历史 R1 专门作为已经被否决的红灯首轮，验证其如实再现红灯不等于批准发布；如另有独立的门禁全绿首笔，请在传入的分期中加入 `first`，不能把 R1 红灯冒充为其通过。

错误样本的预期结果是分别退出 1、输出 `EXPECTED REJECTION`：“F45 普通白镜也赢”和“五次推请求意味着五次真位移”。未知原物、免费试演被计为实际支付/参与、供方获错误结算、错误命中/负余额、双端账本或战斗日志偏离均不能被确认为成功样本。

## 重新生成（必须在仓外给真实目录，不接触实际存档）

冻结每个版本的 `src` 与同机独立的生产 `dist`；依赖和锁文件保持一致。准备独立的 Playwright、可用的 Chrome/Chromium、ffmpeg/ffprobe。固定种子输入由正式构造函数生成；镜台和葫/衣样本来自实付或塔中结算（原始包各自含 `inputs.json`，不使用真实存档）。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export PW_PATH=/absolute/external/playwright-core
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export MIRROR_INPUT=/absolute/prior-raw/r1-mirror/inputs.json
export FIELD_INPUT=/absolute/prior-raw/final-field/inputs.json
# RAW 是全新的绝对路径；固定版本的输入树还须能找到原仓 V8-22B、25B、26B 的受版本管理 QA 脚本。
bash "$D/run.sh" base "$BASE_TREE" "$BASE_DIST" "$RAW"
bash "$D/run.sh" r1 "$R1_TREE" "$R1_DIST" "$RAW"
# 仅在确有独立绿色首笔时，额外运行：
# bash "$D/run.sh" first "$FIRST_TREE" "$FIRST_DIST" "$RAW"
bash "$D/run.sh" final "$CANDIDATE_TREE" "$CANDIDATE_DIST" "$RAW"
```

每场保留原始 JPG、WebM（不剪辑）、输入 trace、实际 V21 与即时 Store、控制台。临界输局和断网请求错误照实入档。与只验证摘要相比，`--check` 会检查哈希、录像编码与时长、输入是否为可信触控/鼠标、真实出战原物及旧档、镜子试演和结算一致性、每笔实际命中的同 tick/同目标战斗扣血、每次推的前后坐标、真正切断传输后的供给量、未经预热时资源是否确实从未发过。`transport.mjs` 使用单独服务控制压缩，不替代本机原始 HTML/JS/CSS 和冷尾验收。

原图打包命令：`python3 "$D/bundle-evidence.py" "$RAW" final OUT.zip --source "$SHA" --status '填真实门禁结果'`。小型对照集：`python3 "$D/quick-evidence.py" "$RAW" QUICK.zip --source "$SHA" --status '填真实门禁结果'`。两者保留原始媒体，带逐文件 SHA 与离线 HTML。
