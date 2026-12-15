# V8-03B · 复跑与交接

开发基点 `ffb420690315ddf92703d814316b91c78752f046`，独立分支 `codex/v8-03b-dao-cave-alchemy-offline`。

## 常规与构建块审计

Node 24，使用原锁，不改变原 Vite 分块规则。用没有运行浏览器或其它 CPU 密集验证的独立工作树依次执行：

```sh
npm ci
npm run typecheck
npm run test
tmp=$(mktemp -d)
npm run build > "$tmp/build.log" 2>&1
node docs/development/V8-03B/verify-scope.mjs --build-log "$tmp/build.log"
git diff --check ffb420690315ddf92703d814316b91c78752f046 HEAD
```

范围脚本同时检查未跟踪文件，审计的 500 kB 是产物原始字节，不是压缩体积。已确认的旧基点为 69 个测试文件、576 项，最大 JS 块 340,589 字节，0 条块超限告警。

旧版真实在制炉、V20 迁入及 V21 往返见 [旧卷兼容](SAVE_COMPAT.md)。

## 生产预览复验

浏览依赖仅安装至仓库外。运行器自启停环回 Vite 生产预览，为两种尺寸分场景创建全新的 Chromium 上下文，不接触现实玩家档。

```sh
b=$(mktemp -d)
npm install --prefix "$b" --no-save --no-audit --no-fund playwright@1.62.1 @sparticuz/chromium@143.0.4
chrome=$(cd "$b" && TMPDIR="$b" node --input-type=module -e 'import chromium from "@sparticuz/chromium"; console.log(await chromium.executablePath())')
PW_PATH="$b/node_modules/playwright" CHROME="$chrome" node docs/development/V8-03B/browser.mjs final
```

截图与机器报告写在新临时目录。测试档从游戏真实序列化输出派生，预设进场资源，不预授熟路或丹道签名；操作均对生产预览交互。离线测试关闭页面再回到同一临时档，仅让新页墙钟比原落档时刻晚 8 小时。

发布证据：[浏览器逐步结果](browser-final.json)、[终版截图](screens/final/)、[离线实测](OFFLINE_AUDIT.md)。Chromium 会打印基点已有的图像 overflow 建议；这是浏览器的诊断提示，不是 Vite 告警。脚本逐图检查实际页面没有溢出，并把任何页面错误算作失败。

最终测得：75 个测试文件、632 项全部通过（保留基点 576 项）；最大块 360,002 字节，超限告警 0。提交前另用固定基点的分离工作树安装原锁复跑，并在该工作树构建上重复生产浏览器流程。
