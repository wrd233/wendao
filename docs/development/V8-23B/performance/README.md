# 冷首屏与典册维护

不改 Vite 配置、启动路径、离线调用次序、正式画面，也不增加网络请求。为给同步使用的原物判定留空间，白名单内做三类无语义变化的缩减：把重复拼写的静态字段、基础原语与标识归并到共享常量；把只供晚开纪年的纯投影分出；把原有器物/套装/养成/铭文的原数据打成一个同步可读的典册。后者只包含可检查的纯数据，不保存或执行任何 JavaScript 代码，无外部解压依赖。既有文案、字段顺序、共享引用和 undefined 均与四份可读底稿相同。

底稿在 `src/data/natalCraft/catalog/` 的四个同名数据文件。编辑底稿后，可用仓库已有 esbuild、Node 24 和 Python 3 标准库重建：

```sh
D=docs/development/V8-23B/performance
C=src/data/natalCraft/catalog
mkdir -p /tmp/wendao-catalog-check
node "$D/catalog-generate.mjs" . "$C" "$D/inflate-template.ts" /tmp/wendao-catalog-check
node "$D/verify-catalog.mjs"
cmp "$C/inflate.ts" /tmp/wendao-catalog-check/inflate.ts
```

确认自然首屏、旧档离线与既有行为回归前不要更新包。不同版本压缩库可能生成不同字节流。审核独立解码仓内包与重建包，逐一对照底稿，并逐字节检查解码器。生成器会从底稿读取全部 17 张表，将真实字段类型、空值、按值顺序及共用引用逐一核对。解压及初始化只读本地已生成数据。若以后新增 GB18030 无法逐码位往返的值，生成会拒绝；不得改成不可逆替换。

原始硬线是实际冷同步闭包字节，另需报同机 HTTP 请求/首屏有效载荷、gzip 与 Brotli。压缩数据自身的熵更高，原始字节减少不表示整个站点的 gzip/Brotli 减少，不可将三种口径混报。
