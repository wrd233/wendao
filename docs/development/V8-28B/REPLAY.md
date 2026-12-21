# V8-28B 复现入口

固定基点 `7b56af1abd1c46eb0532b5cd1229b96af355169a`；专用分支 `codex/v8-28b-heirloom`。只在独立工作树运行，不载入真实存档，不复用正式展台端口。Mac 上先 `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"`。

```sh
D=docs/development/V8-28B
npm ci
npm run typecheck
npm run test -- --maxWorkers=2
npm run build
python3 "$D/scope.py" --clean
node "$D/verify.mjs" --quick /absolute/fresh-smoke
```

`--full` 使用新建的外部目录进行真实引擎重算；其中战斗和长线模拟用时较长。Chromium 需要单独按 [browser/README.md](browser/README.md) 从基点和候选各自的构建重拍，需要真实 Chrome 以及 Playwright Core。此测试只动隔离档，不替换正式前端。完整包的目录映射：

| 汇总验证期望目录 | 原始内容 |
| --- | --- |
| `vault/` | 满仓 512：原始档与正式第五层结算/拒付回执 |
| `bridge/` | 与 A 分支的已发布档兼容并核验来源；独立生成的 B 档也可单独核验 |
| `combat/` | 同敌三臂、自然临界、去异相和操控隔离 |
| `life/` | 分组的基点/候选生涯、原始交易和定点档案 |
| `rites/` | 正式受控十世历史、九张单独权利、选择组合与新适配器拒绝凭证 |
| `browser/` | Chromium 原件包根目录；包含 `pressure/` 与 `r2-*/` |

`--check` 读证和复算，`--negative` 破坏专用副本验证检查器真能拒绝。资源冷门禁是**独立绝对条件**：

```sh
node "$D/verify.mjs" --cold-gate /absolute/evidence
```

若冷门禁返回非零，即使功能、双端或回归已绿也不可宣称可发布。见 [PERFORMANCE.md](PERFORMANCE.md)。
