# 自由炼器 · 从看招到改招

在同版独立生产构建上用隔离档走铭刻、取雷和旧编辑器。旧手机点接力后只有「条件有变」，点的对象与代价都不清楚。旧落点几乎与原敌重叠，折返也无法从摘要辨认。复核见 forgeLook 与 forge0。旧脚本及断言均保留。

## 先试两种操作

forgeProto 中 a 是点图改招，b 是按序在招谱里选一枚再嵌符。桌面和触屏均实际从原敌独锋定点改到敌群分枝折返。a 需三次点按，b 需六次，操作坐标与每次变动见四份 JSON。后者可读次序清楚，画面看不到剑意往哪去。最终把改落点、分枝、折返、引雷、蓄力、牵引放在图上。按序的选择留给细调。原型仅验证输入，未用于正式试演与结算，也未收入仓库。

## 操作与事实

- 一线直指险敌，剑类雁回用回锋、折返和一枝，藏锋可等对方起手。具体起式随载体变化。选招从不引雷开始。点目标，点或下拖分枝，点蓄力逐挡切换。往左拉切回锋，往右送切去势，点按或键盘操作也能切换。触屏拖动由分枝和回锋按钮捕获，其他区域保留页面滚动。键盘聚焦后 Enter 或空格操作，细调可直选分枝数。
- 接力需要牵引，近旁无活敌就可能落空。候招至少蓄一重，限去势、回锋、劈中或蓄满。折返与沿途只允许竹剑、丝剑。实际允许与否由 previewOriginalForge23 决定。弃选最后一道指定雷痕变为明确零雷。引雷或自动全取使用未指定来源，指定只传所选，零雷携空数组。刷新读回实际来源。枚举名由 Shape 的键约束，旧档缺省为定点、常拍。
- 青金弧线是草图。试演读取 forecastOriginalForgeTrial23，正式试战与付款沿用 Stage 的原票。没有命中证据时不把草图称为战果。没有携带真品或没有真实战斗条件时，显示拒绝或假定成器的前提。未落锤仍可改，报价取消或变更后由 Stage 原样交还 shape 与来源。同页可撤销最近五十次调整。离开炼器不收费。

## 复验

Node 24，在仓库根设置 PW_PATH 为外部 Playwright 目录，E 为证据目录。另选空目录 R 输出，BASE_DIST 是组合基点的独立构建。

```bash
D=docs/development/V8-25C
STILLS=1 node "$D/forge.mjs" "$BASE_DIST" "$R/seed" "$E/fixtures/sect0.v21.json" rite
STILLS=1 node "$D/forge.mjs" "$BASE_DIST" "$R/old" "$E/forgeLook/desktop-sample.json" old
node "$D/forge.mjs" dist "$R/new" "$E/forgeLook/desktop-sample.json" test
node "$D/forgeCheck.mjs" "$R/new"
STILLS=1 node "$D/forge.mjs" dist "$R/stale" "$E/forgeLook/desktop-sample.json" stale
```

受控起点为 sect0，给神识 2600、器魄 8，经正式 UI 开炉护持、立契、取雷，再给隔离副本牵引法、青灵草与蚀骨毒藤各 20。此处未验证自然领悟牵引。所有改招使用同一青竹剑，试演只观察；落锤时报价取消一次，再提交，重新进阁查看持久化。
