# 双机复演与交付包校验

正式基线和候选的 1,280 条轨迹全部在同一台 Mac、Node 24.19.0、相同既定四臂运行（纯数值核算，没有本地模型）。云端在 Linux x64 Node 24.24.0 独立编译源，重新穿过原生 Store，以解压后的逐字节原账及当日 V21 比对；未复跑的行不算通过。

|版本 / 时程|独立原账完整相同|分日档完整相同|云端未保留|准入/价格旧原型排除|
|---|---:|---:|---:|---:|
|base/short|115|0|309|88|
|base/long|20|100|101|7|
|candidate/short|128|0|384|0|
|candidate/long|32|160|96|0|

跨机逐行明细 `sealed/cross-platform.json.gz`；解压原始字节 SHA-256：`e65b2344f37ca270463f0093a9397ad7b46bb7f1dda46232c381b0c9840d2e71`。两台电脑的复制不是额外的独立世界。

|下载文件|字节|SHA-256|
|---|---:|---|
|V8-28A-base-matched-lifetimes.zip|12,973,676|`11312a57e3c4365254206f1d5b7ba16bdfde1d165a56eb621425c95f5eb1a0bf`|
|V8-28A-R3-matched-lifetimes.zip|13,007,543|`dafa963573a6ddbeeae82426d0d7954b551bc20bd4fa88463f46a35a75464611`|
|V8-28A-lifetime-proof-support.zip|1,461,766|`5cccb4d3f1919b2464c1bf1ba51f7a51f36d3a406460b19773aed132c4ff8ae9`|

用 [README 的三包命令](README.md#直接恢复三份下载物) 恢复进新目录，再跑 `--check`。三包不含 npm 依赖或用户的现有存档。第五层修前样本和修后正式分母不混算。
