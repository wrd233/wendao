# 总控复跑：每项结论从哪里来

从[拍板卡](../README.md)选一个有争议的命题，在下表找原始资料。调查里有三种完全不同的“通过”：冻结代码在受控输入下跑到了结果、候选策略在研究脚本内尊重旧权益、玩家觉得它值得回来。前两者可在本地重现，第三种尚未验证。

|线|先看结论|核对数据|重跑方法（仓库根）|
|---|---|---|---|
|W1-A 披露与认知密度|[源点、7日与连续对照](../w1-a/README.md)|[0–600及自然轨迹](../w1-a/density.json)／[小时信号](../w1-a/signals.json)／[继续在线而不睡](../w1-a/continuous.json)|`bash scripts/research/14g6/w1-a/replay.sh` 与 `control.sh`；需真正跑多日模拟，不能用旧文件快放。|
|W1-B 每日摩擦|[逐画像动作树](../w1-b/README.md)|[18画像、可达控件及收成边界](../w1-b/friction.json)|`bash scripts/research/14g6/w1-b/replay.sh`|
|W1-C 40+7四维诊断|[方法与反例](../w1-c/README.md)／[逐项清册](../w1-c/FOLIO.md)|[anatomy.json](../w1-c/anatomy.json)|`bash scripts/research/14g6/w1-c/replay.sh`|
|W1-D 实际离线回归与重置|[15窗与跨世结果](../w1-d/README.md)|[return.json](../w1-d/return.json)|`bash scripts/research/14g6/w1-d/replay.sh`|
|W1-E 经典、启程、妮姬|[来源、时间、正反例](../w1-e/README.md)|[来源与8条规则](../w1-e/rules.json)|公开史料，不把抓网页假装成仿真；总控核来源标识、链接与引用关系。|
|W1-F 修仙、TT2、AD、Melvor、CHI|[首局与托管的可借经验](../w1-f/README.md)|[原始来源与7条可推翻规则](../w1-f/rules.json)／[本作真实锚点](../w1-f/anchors.json)|esbuild `w1-f/anchors.ts` 再与 anchors.json 逐字比。|
|W2-A 四分类收编|[裁决与老档](../w2-a/README.md)／[完整47行](../w2-a/VERDICTS.md)|[决策表与物权控制](../w2-a/decisions.json)|`bash scripts/research/14g6/w2-a/replay.sh`|
|W2-B 十一拍、交替短缺|[节拍解读](../w2-b/README.md)／[43项前后教学安排](../w2-b/beats.json)|[多画像、离线、错过三日对照](../w2-b/pacing-evidence.json)|`bash scripts/research/14g6/w2-b/replay.sh`|
|W2-C 日常硬预算|[18格、未达标轴与成本](../w2-c/README.md)|[budget.json](../w2-c/budget.json)|esbuild `w2-c/budget.ts`，再与 budget.json 逐字比。|
|W2-D 跨世免劳役|[六阶、九器、减负/机会成本](../w2-d/README.md)|[automation.json](../w2-d/automation.json)|`bash scripts/research/14g6/w2-d/replay.sh`|
|W2-E 三个决策面|[回归、败因与前路](../w2-e/README.md)|[候选纸面与真实对照](../w2-e/feedback.json)|`bash scripts/research/14g6/w2-e/replay.sh`|
|W2-F 离线工作台|[打开工作台](../wendao-pacing-simplification-workbench.html)／[使用与验证](../w2-f/README.md)|[浏览器验证记录](../w2-f/browser-verify.json)|`node scripts/research/14g6/w2-f/generate.mjs --check`；`verify.mjs --static-only`；再用真实 Chromium 运行 `verify.mjs`。|
|W3-A 体验红队|[逐条反审](../w3-a/README.md)|[独立反例与上线闸](../w3-a/evidence.json)|esbuild `w3-a/challenge.ts`，完整运行再与 evidence.json 逐字比。|
|W3-B 独立交叉复核|[反馈与缺口](../w3-b-review/README.md)|[工作台与合同对读](../w3-b-review/crosscheck.json)|最终HTML生成并验证后运行 `bash scripts/research/14g6/w3-b-review/replay.sh`。|
|W3-C 旧档、来源与越权反例|[守恒、身份、版本](../w3-c-review/README.md)|[独立复核](../w3-c-review/review.json)|`bash scripts/research/14g6/w3-c-review/replay.sh`|
|W3-B 跨线总约|[8卡](../README.md)／[分期、保护、联调](../V15_PACING_AND_SIMPLIFICATION_CONTRACT.md)|[完整路径清单工具](../../../../scripts/research/14g6/w3-b/inventory.mjs)／[跨报告交叉检查](../../../../scripts/research/14g6/w3-b/contract-check.ts)|[不刷新预期的一键脚本](../../../../scripts/research/14g6/w3-b/replay.sh)|

需要脚本的完整相对路径、文件数量、字节数与内容指纹时，在根目录执行 `node scripts/research/14g6/w3-b/inventory.mjs`。它列出文档/JSON/HTML、试验指挥脚本、模块、数据读取器与校验脚本，覆盖首次未追踪文件与提交后的文件，拒绝非白名单、空文件、链接替身和未跟踪新增行的空白错误，并在总验前后比较内容指纹，而非只查相同大小。命令不读玩家资料。

### 实际协作，不把尝试启动算工作量

第一批约在 2026-12-30 13:20（UTC+8）启动，最多同时六名 **Dot 原生子代理**。先尝试的 GPT‑6.3 Astra · Persistent / Max 没有成功启动，不计作执行人员。实际六人全部使用 **GPT‑6.2 Astra · Max**。每条线交付局部成果后可承接下一波，不表示必须由全组同时会合才继续。

|原始席位|实际连续承担的工作|
|---|---|
|W1-A|披露与七天路径 → W2-B 十一节拍、交替短缺与权益不变对照。|
|W1-B|页面与每日摩擦 → W2-E 回归/战败/前路三面 → W3-B-review 反馈、摩擦与工作台交叉验证。|
|W1-C|40+7 解剖 → W2-A 四分类与旧档 → W3-C-review 物权、跨线负控与独立末轮验收。|
|W1-D|离线回归与跨世断点 → W2-D 自动化阶梯 → W3-B 八卡、跨线合同与总控复跑入口。|
|W1-E|三款对标作品 → W2-C 画像与预算 → W3-A 体验红队。|
|W1-F|修仙开箱、转生与 CHI → W2-F 单文件工作台 → DOM、离线与双视口 Chromium 终验。|

总负责人独立复查、核基线与远端。此处是派工记录，不把开放区间当活跃计算时间，不推算每人 token；完成时间与交付提交以最终远端核验为准。

### 环境与顺序

使用原锁，Node 24，仓库自带 esbuild；研究环境 Linux x86_64 / Node 24.24.0 / esbuild 0.25.12。验证需已有 Chromium，默认优先环境中 `chromium`；Mac 可显式 `export CHROMIUM_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`，如果既不设置也没有 `chromium`，将用 Playwright 安装的 Chromium，缺了即失败，不悄悄跳过。请在干净的本任务工作树运行；已有其他工作时不要清理或覆盖它们，改用独立克隆。先在仓库取齐四个只读Git对象：

```sh
git fetch origin refs/heads/codex/14g-design-contract
git fetch origin refs/heads/dot/14g3-macro-numerical-blueprint
git fetch origin refs/heads/dot/14g4-daos-gacha-ecosystem
git cat-file -e '14891402409462bacffde61cc5507634e59dd128^{commit}'
git cat-file -e '16ffa8c01428220c970376b94f568203072560a8^{commit}'
git cat-file -e '01baad0bd137049e746b111cd912eb5243067d86^{commit}'
git cat-file -e 'd2314518422fb958b5a606eda9936bc9508a5b9f^{commit}'
npm ci
bash scripts/research/14g6/w3-b/replay.sh
```

若仓库太浅，只定向取缺的完整SHA，不抄上游文档进交付目录。总命令复跑两路长轨模拟，并验白名单、`git diff --check`、类型检查、有向依赖中的审计、旧档/回归/四印/经济候选、HTML内联语法与双端Chromium，随后与完整HTML独立交叉反审（模拟视口不是两部真机）。编译与中间结果都在仓库外新临时目录；一个失败即非零退出。全量也可在同一份未变更源码与证据上拆为 `--long`、`--except-long` 两段，只有两段均通过才是全量，无论何种模式都不覆盖预期。使用时可任选单行叶子命令定位差异，但不可把单项成功称作全量通过。报告更新数学或文案后如果工作台指纹不匹配，查明原因、复审后再由工作台作者生成；验收命令本身不重写答案。

### 未证明的事

无玩家遥测、无人手机物理实玩、无自然D8–D30多人样本。当天上线是愿望还是负担，需要面访；新经济给付是否顶得住28天、低频者是否为省币被迫变重度、七种自选场能否在弱设备上快速回到断点，都须后续生产环境与真人验证。仅基线相同的确定性轨迹可作逐字对照；A/B/C合龙后长时结果正常也可能不同，必须检查资格、物权、回报和成败的来源，不可刷新原金样来消除失败。
