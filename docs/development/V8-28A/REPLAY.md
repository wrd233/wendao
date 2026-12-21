# 复现入口

从独立完整克隆取固定基线 `7b56af1abd1c46eb0532b5cd1229b96af355169a`。在 Mac 使用 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`，云机确认 `node -v` 为 24.x。不要将任何真实玩家存档放入这些脚本。

```bash
# 在独立的基线克隆根目录：
git switch --detach 7b56af1abd1c46eb0532b5cd1229b96af355169a
npm ci && npm run build
cp -a dist /绝对路径/28a-base-dist

# 在交付分支的另一个独立克隆根目录：
npm ci
node docs/development/V8-28A/verify.mjs
export V828_BASE_DIST=/绝对路径/28a-base-dist
export V828_R1_DIST=/绝对路径/28a-round1-dist
export V828_R2_DIST=/绝对路径/28a-round2-dist
export CHROME=/绝对路径/Chromium
export PW_PATH=/绝对路径/node_modules/playwright-core
node docs/development/V8-28A/verify.mjs --full /新的绝对路径/28a-evidence
node docs/development/V8-28A/verify.mjs --check /已有的绝对路径/28a-evidence
node docs/development/V8-28A/verify.mjs --negative /已有的绝对路径/28a-evidence
bash docs/development/V8-28A/gate.sh /绝对路径/28a-base-dist /尚未存在的绝对路径/28a-gates
```

核对跨线的原件归属只用桥接清单，不信文件名、不以同物种代替同一原件：

```bash
node docs/development/V8-28A/bridge.mjs --emit /新建的绝对路径/28a-bridge
node docs/development/V8-28A/bridge.mjs --check /已有的绝对路径/28a-bridge
node docs/development/V8-28A/bridge.mjs --negative /已有的绝对路径/28a-bridge
```

首轮冻结 `8dd410ffd553ad166c790de6d1a9c9102b3a037b`；第二轮实拍冻结 `4b6d8592585cd1c756f9ed315938d6f63bc8194b`。均单独构建，禁止把早期截图改名为最终。最后报告注明发布树相对实拍的字节平等检查和未接 C 的引擎结果。

浏览器用隔离的 Chromium 桌面 1280×800、触控 390×844。生产入口的点击与单独的正式 Store 回执均须保留；开发验证台不是已合体的正式页面。浏览器证据见 [browser/README.md](browser/README.md)。基线、首轮、第二轮各保留独立产物和输入，不要覆盖旧证据。验证首屏时既看审计静态闭包，又看真实浏览器无操作保持的请求清单。机器需可通过实际 Chromium 桌面切签测后台；另备 ffprobe / ffmpeg。无此能力应报告未通过，不能以无头定时器代替。
