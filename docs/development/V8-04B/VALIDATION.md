# V8-04B · 复验入口

固定基点：`047e654f05911621931632e35ee0e7a976d7fdd1`。只以本分支相对于该提交的单线差异为交付范围。遵循原锁，不安装额外项目依赖；生产预览仅绑定回环的临时端口。浏览器断言读取测试上下文的真实存档，不接触个人档或现有浏览器配置。

```sh
npm ci
npm run typecheck
npm run test -- src/engine/market.test.ts src/engine/ghostMarket.test.ts src/engine/gathering.test.ts src/engine/marketActions.test.ts
npm run test
npm run build
node docs/development/V8-04B/build-audit.mjs dist
git diff --check 047e654f05911621931632e35ee0e7a976d7fdd1 HEAD
```

使用 Node 24。双端命令与截图路径见 [POLISH_LOG.md](POLISH_LOG.md)；脚本用项目依赖里的 Vite 启停生产预览。浏览器另装到临时目录，指定 `PW_PATH` 与 `CHROME`，不写项目锁。实际浏览器为 Chromium，手机尺寸使用真实 Chromium 的移动触控仿真，不等于物理手机、Safari 或 iOS WebKit。基线已存在的 Chromium 元素 overflow 建议不算页面异常或 Vite 块警告。

## 独立核对

- 基线在固定提交跑得 689 个测试（80 个测试文件）。验证新增文件清单、原锁和主线文件边界。
- 生产依赖审计从 HTML 和 save preflight 后必载的 mount 两个入口遍历所有静态 JS 边；再用真正页面的资源加载证明首屏不拉仙坊、常市不拉夜渡与雅集。比较固定基点生产目录可将其路径作为脚本第三个参数。
- 旧档验证是既有 V20 迁入路径的可重建样例及原基线生产 V21 结构／付费炉合成档，不是私人旧档抽样。保留锁货、材料、在制炉和定轨；新字段缺失不影响载入，已有可选账册损坏不会当成一场新的可重复领取货架。
- 回拨保护只针对已入档场次，历史备份恢复仍回到当时。保留原始存档和隔离职责，不宣称客户端存档支持跨设备或防任意文件篡改。

数值化正式验收结果见同目录 `validation.json`。
