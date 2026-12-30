# W2-E｜单文件离线战法图谱

打开 [wendao-combat-archetypes-sandbox.html](wendao-combat-archetypes-sandbox.html) 即可；浏览器地址栏可为 file://，不需要服务器、联网、CDN、字体下载、账号或玩家存档。

**四个入口：**
1. **护道人图鉴**：按阵营／图鉴职业／候选机制原语组合筛选；选人后逐一对比 G10/G20/G30、A3/A9、E30/E60 的文案与实装，再看候选触发、效果、上限、天敌与战报指标。塔内角色与图鉴角色分开标记。无命中显示空结果；“清除筛选”不改变其余页签。
2. **实测战报**：点「实测阵容 × 真实场景」格，读 120Hz 数据。格子的分母随甲乙、蛊/窍、种子和结局一起变化；若只筛败场，格内 0/N 是所选样本的算术而非完整胜率。样本为预设、共享条件，不是玩家分布。相邻断点正/负翻、F293 留出、F601 压缩反例及 F606 同预算按键翻盘各自标示，不把窗口试验和角色胜场混算。
3. **流派对策**：选队或选题，或直接点六队 × 八题的相性格。分为 -2 克星、-1 吃亏、0 中性、+1 能解、+2 专长，全是 V15 **候选**。角色第一本、R4、蛊20及真正双核心能力不可互换。W2-C 的实测轴可能对应多个题，候选四赛道的联合去人/去形留有具体失解。
4. **拍板卡**：卡号、命题、V13 实测、竞品、A/B 利弊、推荐和改动面均来自 W3-B 唯一数据源。鼠标、键盘和触屏均可勾选 A、B 或待定；再次点同项或清空即撤回。下面的只读文本可自行复制，无上传、没有游戏状态写入，也不替老板自动批准。关闭/刷新后选择清空。

**复现**（仓库根，完成项目原有 npm ci，项目的 esbuild 和 Playwright，不增项目依赖）：

```bash
./node_modules/.bin/esbuild scripts/research/14g5/w2-e-build.ts --bundle --platform=node --format=cjs --outfile=/tmp/14g5-w2-e-build.cjs
node /tmp/14g5-w2-e-build.cjs > /tmp/wendao-combat-archetypes-sandbox.html
cmp /tmp/wendao-combat-archetypes-sandbox.html docs/design/14g5/wendao-combat-archetypes-sandbox.html
./node_modules/.bin/esbuild scripts/research/14g5/w2-e-verify.ts --bundle --platform=node --format=cjs --outfile=/tmp/14g5-w2-e-verify.cjs
node /tmp/14g5-w2-e-verify.cjs
```

最后一行默认用当前 Playwright 的 Chromium。若已有外置兼容 Chromium，可显式设 `WENDAO_CHROMIUM=/绝对路径/chromium`；浏览器二进制是 QA 工具，**不是**浏览离线图谱所需的额外运行依赖。若想留截图，预建仓库外的目录并设置 `WENDAO_QA_SHOTS`。首个构建步骤直接导入冻结源的阵营/职业、兵形/道名与引擎节拍；嵌入原始机读来源 SHA。生成时拒绝缺输入、漏7节点、漏格子或格子合计与逐局不一致，绝不伪造占位。验证脚本在两个真正的浏览器上下文加载同一个本地文件（1280×800 桌面、390×844 模拟触屏），逐一验证角色断点、双向矩阵、筛选分母、决策勾选与清空、无外部请求、无页面错误。模拟触屏不是实机用户体验研究。
