# 双端实拍与二修记录

三份都是本地生产包的真实 Chromium 画面。基线是固定提交，第一轮是完成改版后、接受实拍反馈前的独立生产包；第二轮另行冻结并从全新环境走完同一组路线。不是拿基线充作第一轮。截图用浏览器视口原生输出的 JPEG，不裁剪、不拼图、不覆字。

## 肩上还是眼前？

先试一笔青灵草。原来刚进雅集，故人的话、另一句来由、交换量、当前库存和一条金色按钮同时出现。第一轮收进茶印后，默认四位故人均未再把闲话写入交易流。**但没裁边不等于放对地方。** 第一轮手机纸签从 (67,164) 起，宽 256、高约 102，四边都在屏内，却把陆青禾的眼睛遮住了。桌面起点 (597,287)，横跨姓名。点一下看人说话，反倒看不见人了。

第二轮按对象换落点。宽屏雅集将纸签上提 88 像素到 (597,199)，姓名完整留在下方。手机不再往帽檐压，改落在衣袖与茶案前，(54,343)，宽 256、高约 89。两端分别试首遇、旧友和换完后的谢语，纸内不截字，立绘和茶印都能再点。切人先收上一人的话。

| 观察 | 基线 | 首轮 | 二修 |
|---|---|---|---|
| 手机：默认是谈价，不是读对白 | [话与交易混排](screens/base/phone-veteran-gathering.jpg) | [交换签](screens/round1/phone-veteran-gathering.jpg) | [故人、青眼、交换](screens/final/phone-veteran-gathering.jpg) |
| 手机：点立绘 | 无独立纸签 | [遮住眉眼](screens/round1/phone-veteran-whisper.jpg) | [落在茶案上](screens/final/phone-veteran-whisper.jpg) |
| 桌面：点立绘 | [原貌](screens/base/desktop-veteran-gathering.jpg) | [压住姓名](screens/round1/desktop-veteran-whisper.jpg) | [落在姓名上方](screens/final/desktop-veteran-whisper.jpg) |
| 交割后再听一句 | 原版谢语常驻 | [桌面](screens/round1/desktop-veteran-thanks.jpg) | [手机](screens/final/phone-veteran-thanks.jpg) · [桌面](screens/final/desktop-veteran-thanks.jpg) |

## 货架短了，鉴词不能压住价签

- **常市**。首轮去掉五件货的框，却把「点物细看，点价购入」和五个效果一起摆上来。手机高阶 132 字反升到 147。二修保留辨物所需的短效果，去掉重复动词、分类和单次刷新数量，回到 132 字；低阶 124 → 127 → 112。高阶字数打平，代价是要学会区分点物与点价；好处是货架本身可以看出拿到什么，不靠逐一打开。
- **夜渡**。首轮黑色阅读区与左幅的接缝明显；二修把月色、水面和远楼延续到右侧，局部压暗衬字。[桌面原貌](screens/base/desktop-veteran-night.jpg) · [首轮](screens/round1/desktop-veteran-night.jpg) · [定稿](screens/final/desktop-veteran-night.jpg)。
- **二修中追加反例**。在 390×844 实测先鉴照「听雨残锋」再点「细看」，[中间版本](screens/r2b/phone-veteran-night-reading.jpg)的长签压住议价约 4,409、买断约 3,314 平方像素。虽然再次轻点和退出键都能关，但两个交易中心点都被签截获。[反例记录](night-r2b.json)的通过表示**复现成功**，不是认可遮挡。
- **处理**。鉴词改为向上展开，按可用宽度排字、极短屏限高。定稿同一件、同一档、同一触屏，纸签由 (31,485) 的 256×227 移到 (58,427) 的 322×158。打开时会暂盖上一排货签，不再盖「细看、议价、买断」；三处与纸签重叠面积均为零，中心全部命中。[桌面定稿](screens/final/desktop-veteran-night-reading.jpg) · [手机定稿](screens/final/phone-veteran-night-reading.jpg)。对照前一版，仅夜市惰性脚本增加 73 字节、局部样式增加 139 字节，首屏原始字节不变。
- **额外 320×568**。首件与压轴各再验一次，复点、键盘打开、退出、焦点归属均正常，灵石未变。两张签内都无需滚动；六个目标无覆盖。这个小尺寸的交易区仍可滚动，压轴风险副行靠近滚动边界，不把签内免滚动说成整页永不滚动。[听雨残锋](screens/r2c/phone-320-veteran-night-reading.jpg) · [隔岁莲子](screens/r2c/phone-320-veteran-night-reading-auction.jpg) · [补验数据](night-r2c.json)。

## 盘要透，按钮要分开

基线高阶手机有两排矩形按钮，阵盘又被四角金线圈进方框。首轮底沿变成四印夹一面护山旗，间隔其实已经够：手机四印各 46×46，最窄间隔约 8.97；桌面各 60×60，间隔约 29.44。实拍没有发现按钮互相挤压，没必要硬挤出更多留白。

真正的问题是「待成熟」仍像没擦干净的黑方块，桌面高阶的地块底色也把连线端点压成一片。改成「已长 87%」之类的进度墨记或待播提示，试摆留发芽剪影，让微光更贴合器物，去掉七块重复的底色。手机状态行居中，阶碑印补足触区。二修在四张配对图上比首轮多 6 字，换来「还要等多久」「哪块未播」的判断，不回退成裸禁用态。

- [手机初入：原](screens/base/phone-foundation-cave.jpg) · [初](screens/round1/phone-foundation-cave.jpg) · [定](screens/final/phone-foundation-cave.jpg)
- [桌面全开：原](screens/base/desktop-veteran-cave.jpg) · [初](screens/round1/desktop-veteran-cave.jpg) · [定](screens/final/desktop-veteran-cave.jpg)
- [府藏只两项](screens/final/phone-foundation-archive.jpg) · [零阶持图四项](screens/final/phone-heir-archive.jpg) · [全开六项](screens/final/phone-veteran-archive.jpg)
- [碑签寻奇观：旧版未落到抽屉](screens/base/phone-foundation-guide-cave-wonders.jpg) · [定稿落焦](screens/final/phone-foundation-guide-cave-wonders.jpg)

## 炉在燃，先给我看这一炉

首轮「青灵草 72/2」虽短，却容易把现有和所需看反。二修分成「×2」「存 72」，控火切换时短暂显示自然出炉风险，火尺从 7 增到 9 像素。入窗时不再挂着下一炉的库存和去灵田的动作，给神识代价与本炉上品药效留位置。金窗不是主屏减字样本：倒计时中刻意把关键后果写清，不能拿常驻字数指标压掉风险。末轮金窗四次均按成上品聚气丹两枚，真实过秒而非修改炉温。

- [桌面低阶](screens/final/desktop-gold-alchemy.jpg) · [手机高阶](screens/final/phone-veteran-alchemy.jpg)
- [低阶残方空白](screens/base/phone-gold-guide-alchemy-clues.jpg) · [改后有下一步](screens/final/phone-gold-guide-alchemy-clues.jpg)
- [手机金窗：原](screens/base/phone-gold-gold-window.jpg) · [初](screens/round1/phone-gold-gold-window.jpg) · [定](screens/final/phone-gold-gold-window.jpg)
- [桌面金窗：原](screens/base/desktop-veteran-gold-window.jpg) · [初](screens/round1/desktop-veteran-gold-window.jpg) · [定](screens/final/desktop-veteran-gold-window.jpg)

## 哪些试跑没拿来算

早期基线有一路在开档后导入原串摘要不同，疑似启动耗时带来的差异。作废该组，重新实拍八路，而不是只挑一张替换。二修中机器并发负载高时也遇过冷启等待 9 秒超时；且补验发现夜渡长签遮挡，于是停用中间包。把通用等待上限改为 25 秒，不改游戏循环、火尺或金窗；重新冻结定稿，再走完整八路。基线、首轮和定稿三个归档的四个样本都跨端、跨轮原串一致。两个夜市补验记录是额外的反例与短屏检查，不挪用到主屏数据里。

[计数口径、明细和复核命令](CRAFTS_CLARITY_AUDIT.md)
