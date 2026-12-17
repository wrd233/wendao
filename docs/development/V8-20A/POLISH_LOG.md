# V8-20A ｜两轮实拍与回修

[口径、环境和复跑](CLARITY_AUDIT.md) · [原画面](screens/baseline/) · [首轮](screens/round1/) · [复拍](screens/final/)

每轮同样的四种合成档、两种视口和 43 个实景位置。先在完整生产页实点，再检查拍到的画面。`screens/probe/` 是不同时间点的局部试拍，不混入正式统计。下列路径名未加目录时，首轮、终版使用同名文件。

## 首轮发现与第二轮处理

1. **章节看起来多了一个「十」。** 桌面表头截掉「十二」的末字，手机则在卷边露出半个「八」。改为桌面十二章单排、手机两排各六章，保留每章直达。对比 [桌面原图](screens/round1/desktop-low-story.jpg) → [桌面复拍](screens/final/desktop-low-story.jpg)、[手机原图](screens/round1/phone-low-story.jpg) → [手机复拍](screens/final/phone-low-story.jpg)。
2. **高阶数一长，沙漏掉成孤行。** 初看是山头多了一块黑底。压缩的是资源条的留白，不能删资源或减少可点信息。对比 [高阶仙山](screens/round1/phone-high-hub.jpg) → [同档复拍](screens/final/phone-high-hub.jpg)。
3. **高阶剑道徽黑底黑字。** 命中区域正确仍看不见「剑道·7阶」。调整激活态文字与底色，不靠高亮框标身份。对比 [旧徽](screens/round1/phone-high-gear.jpg) → [修正](screens/final/phone-high-gear.jpg)。
4. **折云霜锋一件效果说了两遍。** 「命中分出三剑，暴击再追斩」出现在兵形和套装明细，抽屉又常驻未达成的淬锋刻度。把重复细则还给按需展开；试换时长数字先读数再读方向，红绿不独自承担升降。对比 [详情首轮](screens/round1/phone-high-weapon.jpg) → [详情复拍](screens/final/phone-high-weapon.jpg)、[试换首轮](screens/round1/phone-high-try.jpg) → [试换复拍](screens/final/phone-high-try.jpg)。
5. **星盘抬头拥挤，岁轮详情像说明书。** 悟道点与观星进度连读；改为数额与下一点的间隔，岁轮比较保留「现在 → 织入后」和代价，删掉重复描述。对比 [低阶星盘](screens/round1/phone-lowstar-star.jpg) → [复拍](screens/final/phone-lowstar-star.jpg)、[岁轮说明](screens/round1/phone-high-law-detail.jpg) → [复拍](screens/final/phone-high-law-detail.jpg)。
6. **周天切路重复读「行气」。** 四个选项的词尾与标题重复，先让剑脉、聚灵、霸体、雷神彼此容易区分，再保留短说明。对比 [周天图](screens/round1/phone-high-map.jpg) → [复拍](screens/final/phone-high-map.jpg)。

## 另抓到的局部问题

- **明明写了金色，实机却不亮。** 浮卡数量被父级样式压成青灰色；数字与增幅都测到 rgb(171,219,200)，不是要求的 rgb(240,196,117)。修掉覆盖，区分动作与增益。看 [试拍](screens/probe/phone-low-word.jpg) → [终版](screens/final/phone-low-word.jpg)。另做行囊查词热区抽查，双字词原先仅约 29.25×36，修后按 44×44 验证。见 [查词初拍](words/round1/) → [复拍](words/final/)。
- **低阶修习仍能看到两个高阶入口。** 行内排列覆盖了初版的隐藏规则；不要只读代码判断已收起。看 [试拍](screens/probe/phone-lowgear-arts.jpg) → [一阶终版](screens/final/phone-lowgear-arts.jpg)，再核 [七阶仍可见](screens/final/phone-high-arts.jpg)。
- **主线领奖压住刚冲穴的反馈。** 实点丹田、灵海穴后，禁用灰框与提示争一行。调整后奖励、已通与费用、下一穴缺口各归其位。见 [冲穴第一次](screens/probe/meridian-first.png) → [同一操作复拍](screens/probe/meridian-retake.png)。这两张来自另开的低阶手机专项，初值 150 灵气；不是拿静止图替代冲穴验证。
- **清空阶印但保留资产后，星孔只剩条件，已通穴位还提示「可冲」。** 星核目录现在按已有收藏只读展示，未到的操作等级仍显示；脉道明确区分已冲通和本世是否生效。对比 [核的名字不见了](screens/probe/phone-assets-cores.jpg) → [五核可查](screens/assets/phone-assets-cores.jpg)、[已通的旧提示](screens/probe/desktop-assets-meridian.jpg) → [复拍](screens/assets/desktop-assets-meridian.jpg)。
- **阶碑跳回经脉时，小屏顶栏挤占画面。** 引导与「返回阶碑」并为一行，320 竖向和 844 横向都给穴位还回 53 px 高度。见 [窄屏原图](screens/probe/third-320-guided-proof-regular.png) → [复拍](screens/probe/fourth-320-guided-proof-regular.png)、[横屏原图](screens/probe/third-844-guided-proof-extraordinary.png) → [复拍](screens/probe/fourth-844-guided-proof-extraordinary.png)。这些是脉道额外边缘视口，不计入 1280/390 正式样本。

## 复拍结论

- 首轮 → 复拍：86 个位置的可见字数 9,401 → 9,195；岁轮详情 156 → 126，周天图高阶 150 → 135，手机折云霜锋 232 → 190。主屏不增加矩形框；全部层级的方框 128 → 129，多出的是手机武器详情中提前显露的洗练按钮。
- 正式复拍 194 次操作、1,169 个可见控件中心全部命中；单独的无阶印旧权益档 40 次操作、246 个中心全部命中。补充试拍不并入正式主屏计数。[零散问题图指纹](probe-sha256.txt) 单列。
- 首次终拍与干净构建比对时，发现实拍脚本中的选择器被样式扫描器当成工具类，凭空增加了 196 字节规则。改用 Playwright 可见过滤，重新构建、逐文件核对全部 243 份产物，再重新实拍终版、旧权益与词典三组。这里保留的是重拍文件；相对第一次终拍，正式 86 个位置字数和框数逐处一致。
